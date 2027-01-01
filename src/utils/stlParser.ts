import type * as THREE from 'three';

export interface RawStlMetrics {
  triangleCount: number;
  widthMm: number;
  depthMm: number;
  heightMm: number;
  volumeCm3: number;
  positions: Float32Array;
}

export interface ParsedStlMetrics {
  triangleCount: number;
  widthMm: number;
  depthMm: number;
  heightMm: number;
  volumeCm3: number;
  geometry: THREE.BufferGeometry;
}

const MAX_TRIANGLES = 2_000_000;

/**
 * Pure STL binary/ASCII parser with strict bounds, finiteness, and corruption checks.
 * Can run in both browser and Node unit tests without WebGL.
 */
export function parseStlRawData(buffer: ArrayBuffer): RawStlMetrics {
  if (!buffer || buffer.byteLength === 0) {
    throw new Error('The uploaded file is empty. Please choose a valid STL file.');
  }

  const view = new DataView(buffer);
  const isBinary = checkIsBinaryStl(buffer, view);

  let positions: Float32Array;
  let triangleCount = 0;

  if (isBinary) {
    if (buffer.byteLength < 84) {
      throw new Error('This binary STL file is truncated or incomplete (shorter than 84 bytes).');
    }
    triangleCount = view.getUint32(80, true);
    if (triangleCount === 0) {
      throw new Error('This STL file contains 0 triangles. Please export a solid mesh.');
    }
    if (triangleCount > MAX_TRIANGLES) {
      throw new Error(
        `This mesh has ${triangleCount.toLocaleString('en-IN')} triangles (limit 2,000,000 in browser). Please send it via the CAD Quote form.`
      );
    }
    const expectedLength = 84 + triangleCount * 50;
    if (buffer.byteLength < expectedLength) {
      throw new Error(
        `This binary STL appears truncated (expected ${expectedLength.toLocaleString('en-IN')} bytes, got ${buffer.byteLength.toLocaleString('en-IN')}).`
      );
    }

    positions = new Float32Array(triangleCount * 9);
    let offset = 84;
    let pIdx = 0;
    for (let i = 0; i < triangleCount; i++) {
      // Skip 12-byte facet normal
      offset += 12;
      for (let v = 0; v < 3; v++) {
        const x = view.getFloat32(offset, true);
        const y = view.getFloat32(offset + 4, true);
        const z = view.getFloat32(offset + 8, true);
        if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
          throw new Error('This STL contains invalid (NaN/Infinity) vertex coordinates.');
        }
        positions[pIdx++] = x;
        positions[pIdx++] = y;
        positions[pIdx++] = z;
        offset += 12;
      }
      // Skip 2-byte attribute byte count
      offset += 2;
    }
  } else {
    const decoder = new TextDecoder('utf-8');
    const text = decoder.decode(buffer);
    const vertexRegex =
      /vertex\s+([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)\s+([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)\s+([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)/g;
    const list: number[] = [];
    let match: RegExpExecArray | null;
    while ((match = vertexRegex.exec(text)) !== null) {
      const x = parseFloat(match[1]);
      const y = parseFloat(match[2]);
      const z = parseFloat(match[3]);
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
        throw new Error('This ASCII STL contains invalid vertex coordinates.');
      }
      list.push(x, y, z);
      if (list.length / 9 > MAX_TRIANGLES) {
        throw new Error('This ASCII STL exceeds the 2,000,000 triangle browser limit.');
      }
    }
    triangleCount = Math.floor(list.length / 9);
    if (triangleCount === 0 || list.length < 9) {
      throw new Error('Could not find valid 3D triangles in this file. Please upload a valid STL model.');
    }
    positions = new Float32Array(list.slice(0, triangleCount * 9));
  }

  // Compute bounding box (in original STL Z-up coordinates) and signed volume
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;
  let volumeMm3 = 0;

  for (let i = 0; i < positions.length; i += 9) {
    const ax = positions[i], ay = positions[i + 1], az = positions[i + 2];
    const bx = positions[i + 3], by = positions[i + 4], bz = positions[i + 5];
    const cx = positions[i + 6], cy = positions[i + 7], cz = positions[i + 8];

    minX = Math.min(minX, ax, bx, cx);
    maxX = Math.max(maxX, ax, bx, cx);
    minY = Math.min(minY, ay, by, cy);
    maxY = Math.max(maxY, ay, by, cy);
    minZ = Math.min(minZ, az, bz, cz);
    maxZ = Math.max(maxZ, az, bz, cz);

    const v321 = cx * by * az;
    const v231 = bx * cy * az;
    const v312 = cx * ay * bz;
    const v132 = ax * cy * bz;
    const v213 = bx * ay * cz;
    const v123 = ax * by * cz;
    volumeMm3 += (1 / 6) * (-v321 + v231 + v312 - v132 - v213 + v123);
  }

  const widthRaw = maxX - minX;
  const depthRaw = maxY - minY;
  const heightRaw = maxZ - minZ;

  if (!Number.isFinite(volumeMm3)) {
    throw new Error('Model coordinates overflowed volume calculation. Please check STL export units (mm).');
  }
  if (widthRaw < 0.001 && depthRaw < 0.001 && heightRaw < 0.001) {
    throw new Error('All vertices in this STL collapse to a single point.');
  }

  const absVolCm3 = Math.max(1, Math.abs(volumeMm3) / 1000);

  return {
    triangleCount,
    widthMm: Math.max(0.1, Math.round(widthRaw * 10) / 10),
    depthMm: Math.max(0.1, Math.round(depthRaw * 10) / 10),
    heightMm: Math.max(0.1, Math.round(heightRaw * 10) / 10),
    volumeCm3: Math.round(absVolCm3 * 10) / 10,
    positions,
  };
}

/**
 * Parses binary or ASCII STL files in-browser and returns Three.js BufferGeometry centered on Y=0.
 */
export async function parseStlArrayBuffer(buffer: ArrayBuffer): Promise<ParsedStlMetrics> {
  const raw = parseStlRawData(buffer);
  const THREE = await import('three');

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(raw.positions, 3));
  // STL is commonly Z-up; rotate to Y-up for Three.js display
  geometry.rotateX(-Math.PI / 2);
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();

  const box = geometry.boundingBox!;
  const center = new THREE.Vector3();
  box.getCenter(center);
  geometry.translate(-center.x, -box.min.y, -center.z);

  return {
    triangleCount: raw.triangleCount,
    widthMm: raw.widthMm,
    depthMm: raw.depthMm,
    heightMm: raw.heightMm,
    volumeCm3: raw.volumeCm3,
    geometry,
  };
}

function checkIsBinaryStl(buffer: ArrayBuffer, view: DataView): boolean {
  if (buffer.byteLength < 84) return false;
  const numTriangles = view.getUint32(80, true);
  const expectedLength = 84 + numTriangles * 50;
  if (expectedLength === buffer.byteLength) return true;
  // Sniff ASCII header carefully (note: some binary STLs start with "solid ")
  const headerSlice = new Uint8Array(buffer, 0, Math.min(512, buffer.byteLength));
  const headerText = new TextDecoder('ascii', { fatal: false }).decode(headerSlice).trim().toLowerCase();
  if (headerText.startsWith('solid') && (headerText.includes('facet normal') || headerText.includes('endsolid'))) {
    return false;
  }
  return true;
}
