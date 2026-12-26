import test from 'node:test';
import assert from 'node:assert/strict';
import { parseStlRawData } from '../src/utils/stlParser.ts';
import {
  calculateCustomQuote,
  EMAIL_REGEX,
  GSTIN_REGEX,
  PINCODE_REGEX,
  isValidIndianPhone,
} from '../src/utils/pricing.ts';

function buildBinaryCubeStl(w = 10, d = 20, h = 30) {
  const triangles = [
    // Bottom (z=0)
    [[0, 0, 0], [w, d, 0], [w, 0, 0]],
    [[0, 0, 0], [0, d, 0], [w, d, 0]],
    // Top (z=h)
    [[0, 0, h], [w, 0, h], [w, d, h]],
    [[0, 0, h], [w, d, h], [0, d, h]],
    // Front (y=0)
    [[0, 0, 0], [w, 0, 0], [w, 0, h]],
    [[0, 0, 0], [w, 0, h], [0, 0, h]],
    // Back (y=d)
    [[0, d, 0], [w, d, h], [w, d, 0]],
    [[0, d, 0], [0, d, h], [w, d, h]],
    // Left (x=0)
    [[0, 0, 0], [0, 0, h], [0, d, h]],
    [[0, 0, 0], [0, d, h], [0, d, 0]],
    // Right (x=w)
    [[w, 0, 0], [w, d, 0], [w, d, h]],
    [[w, 0, 0], [w, d, h], [w, 0, h]],
  ];

  const buf = new ArrayBuffer(84 + triangles.length * 50);
  const view = new DataView(buf);
  view.setUint32(80, triangles.length, true);
  let offset = 84;
  for (const tri of triangles) {
    // normal = 0,0,0
    offset += 12;
    for (const [x, y, z] of tri) {
      view.setFloat32(offset, x, true);
      view.setFloat32(offset + 4, y, true);
      view.setFloat32(offset + 8, z, true);
      offset += 12;
    }
    offset += 2;
  }
  return buf;
}

test('STL parser: valid binary rectangular prism dimensions and volume', () => {
  const buf = buildBinaryCubeStl(10, 20, 30);
  const res = parseStlRawData(buf);
  assert.equal(res.triangleCount, 12);
  assert.equal(res.widthMm, 10);
  assert.equal(res.depthMm, 20);
  assert.equal(res.heightMm, 30);
  assert.equal(res.volumeCm3, 6);
});

test('STL parser: valid ASCII STL with scientific notation', () => {
  const ascii = `solid box
  facet normal 0 0 1
    outer loop
      vertex 0 0 0
      vertex 1.5e1 0 0
      vertex 0 2.0e1 1.0e1
    endloop
  endfacet
endsolid box`;
  const buf = new TextEncoder().encode(ascii).buffer;
  const res = parseStlRawData(buf);
  assert.equal(res.triangleCount, 1);
  assert.equal(res.widthMm, 15);
  assert.equal(res.depthMm, 20);
  assert.equal(res.heightMm, 10);
});

test('STL parser: rejects empty buffer cleanly', () => {
  assert.throws(() => parseStlRawData(new ArrayBuffer(0)), /empty/i);
});

test('STL parser: rejects truncated binary STL cleanly', () => {
  const buf = new ArrayBuffer(120);
  const view = new DataView(buf);
  view.setUint32(80, 10, true); // claims 10 tris (needs 584 bytes)
  assert.throws(() => parseStlRawData(buf), /truncated/i);
});

test('STL parser: rejects zero-triangle binary STL', () => {
  const buf = new ArrayBuffer(84);
  assert.throws(() => parseStlRawData(buf), /0 triangles/i);
});

test('STL parser: rejects absurd triangle count header (DoS guard)', () => {
  const buf = new ArrayBuffer(100);
  const view = new DataView(buf);
  view.setUint32(80, 50_000_000, true);
  assert.throws(() => parseStlRawData(buf), /2,000,000/);
});

test('STL parser: rejects NaN vertices cleanly', () => {
  const buf = buildBinaryCubeStl(10, 10, 10);
  const view = new DataView(buf);
  view.setFloat32(84 + 12, Number.NaN, true);
  assert.throws(() => parseStlRawData(buf), /NaN|invalid/i);
});

test('STL parser: rejects single-point degenerate mesh', () => {
  const buf = buildBinaryCubeStl(0, 0, 0);
  assert.throws(() => parseStlRawData(buf), /single point/i);
});

test('Pricing: minimum ₹299 floor and bulk discount tiers', () => {
  const tiny = calculateCustomQuote({ volumeCm3: 2, materialId: 'pla-plus', layerId: '0.28', infillPct: 15, quantity: 1 });
  assert.equal(tiny.unitPrice, 299);
  assert.equal(tiny.discountPct, 0);

  const q4 = calculateCustomQuote({ volumeCm3: 100, materialId: 'pla-plus', layerId: '0.20', infillPct: 25, quantity: 4 });
  assert.equal(q4.discountPct, 0);

  const q5 = calculateCustomQuote({ volumeCm3: 100, materialId: 'pla-plus', layerId: '0.20', infillPct: 25, quantity: 5 });
  assert.equal(q5.discountPct, 10);

  const q20 = calculateCustomQuote({ volumeCm3: 100, materialId: 'petg', layerId: '0.20', infillPct: 40, quantity: 20 });
  assert.equal(q20.discountPct, 18);

  const q50 = calculateCustomQuote({ volumeCm3: 100, materialId: 'tough-resin', layerId: '0.12', infillPct: 100, quantity: 50 });
  assert.equal(q50.discountPct, 25);
  assert.equal(q50.lineTotal, q50.discountedUnit * 50);
});

test('Pricing: handles NaN / negative / extreme inputs gracefully', () => {
  const bad = calculateCustomQuote({ volumeCm3: -50, materialId: 'unknown', layerId: 'invalid', infillPct: Number.NaN, quantity: 0 });
  assert.ok(Number.isFinite(bad.lineTotal));
  assert.ok(bad.unitPrice >= 299);
});

test('Validation regexes: email, phone, PIN, GSTIN', () => {
  assert.equal(EMAIL_REGEX.test('founder@layerlabs.in'), true);
  assert.equal(EMAIL_REGEX.test('bad-email'), false);
  assert.equal(EMAIL_REGEX.test('a@b.c'), false);

  assert.equal(isValidIndianPhone('9876543210'), true);
  assert.equal(isValidIndianPhone('+91 98765-43210'), true);
  assert.equal(isValidIndianPhone('12345'), false);

  assert.equal(PINCODE_REGEX.test('400001'), true);
  assert.equal(PINCODE_REGEX.test('000001'), false);
  assert.equal(PINCODE_REGEX.test('40001'), false);

  assert.equal(GSTIN_REGEX.test('27AABCU9603R1ZM'), true);
  assert.equal(GSTIN_REGEX.test('INVALID123'), false);
});
