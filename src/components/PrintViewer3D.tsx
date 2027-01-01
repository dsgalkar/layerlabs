import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

export type PresetShape = 'vase' | 'planter' | 'stand' | 'gear';

interface PrintViewer3DProps {
  colorHex: string;
  presetShape: PresetShape;
  customGeometry: THREE.BufferGeometry | null;
  wireframe: boolean;
  showLayerLines: boolean;
  autoRotate: boolean;
  dimensionsLabel: string;
  scaleRatio?: { x: number; y: number; z: number };
}

function buildPresetGeometry(shape: PresetShape): THREE.BufferGeometry {
  if (shape === 'vase') {
    // Solid thick-walled vase profile (outer + rim + inner floor) so it renders solid from every angle
    const pts: THREE.Vector2[] = [];
    // Bottom outer center
    pts.push(new THREE.Vector2(0.01, 0));
    // Outer wall ascending
    for (let i = 0; i <= 28; i++) {
      const t = i / 28;
      const y = t * 2.15;
      const r =
        0.54 +
        Math.sin(t * Math.PI * 1.15) * 0.28 +
        Math.sin(t * Math.PI * 3.0) * 0.04;
      pts.push(new THREE.Vector2(Math.max(0.32, r), y));
    }
    // Rounded rim lip -> inner cavity wall
    const topOuter = pts[pts.length - 1];
    pts.push(new THREE.Vector2(topOuter.x - 0.07, topOuter.y + 0.03));
    pts.push(new THREE.Vector2(topOuter.x - 0.13, topOuter.y));
    pts.push(new THREE.Vector2(0.32, 0.14));
    pts.push(new THREE.Vector2(0.01, 0.14));
    const geo = new THREE.LatheGeometry(pts, 56);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const dist = Math.hypot(x, z);
      if (dist > 0.36 && y > 0.04) {
        const angle = (y / 2.15) * 1.05;
        const flute = 1 + 0.048 * Math.sin(Math.atan2(z, x) * 14 + angle * 4);
        pos.setXYZ(i, x * flute, y, z * flute);
      }
    }
    geo.computeVertexNormals();
    return geo;
  }

  if (shape === 'planter') {
    const geo = new THREE.CylinderGeometry(0.95, 0.72, 1.35, 36, 16, false);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x, z);
      if (r > 0.3) {
        const theta = Math.atan2(z, x);
        const rib = 1 + 0.06 * Math.sin(theta * 24);
        pos.setX(i, x * rib);
        pos.setZ(i, z * rib);
      }
      pos.setY(i, y + 0.675);
    }
    geo.computeVertexNormals();
    return geo;
  }

  if (shape === 'gear') {
    const shapePath = new THREE.Shape();
    const teeth = 14;
    const outerR = 0.96;
    const innerR = 0.78;
    const step = (Math.PI * 2) / teeth;
    for (let i = 0; i < teeth; i++) {
      const a0 = i * step;
      const a1 = a0 + step * 0.22;
      const a2 = a0 + step * 0.5;
      const a3 = a0 + step * 0.72;
      if (i === 0) {
        shapePath.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
      } else {
        shapePath.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
      }
      shapePath.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
      shapePath.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
      shapePath.lineTo(Math.cos(a3) * innerR, Math.sin(a3) * innerR);
    }
    shapePath.closePath();

    const hole = new THREE.Path();
    hole.absarc(0, 0, 0.32, 0, Math.PI * 2, true);
    shapePath.holes.push(hole);

    const geo = new THREE.ExtrudeGeometry(shapePath, {
      depth: 0.42,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.03,
      bevelSegments: 3,
      curveSegments: 24,
    });
    geo.center();
    geo.rotateX(-Math.PI / 4);
    geo.computeBoundingBox();
    const minY = geo.boundingBox!.min.y;
    geo.translate(0, -minY + 0.05, 0);
    return geo;
  }

  // 'stand' — sleek angular phone/desk dock
  const profile = new THREE.Shape();
  profile.moveTo(-0.95, 0);
  profile.lineTo(0.95, 0);
  profile.lineTo(0.95, 0.28);
  profile.lineTo(0.28, 0.28);
  profile.lineTo(-0.18, 1.48);
  profile.lineTo(-0.46, 1.48);
  profile.lineTo(-0.08, 0.35);
  profile.lineTo(-0.48, 0.35);
  profile.lineTo(-0.62, 0.72);
  profile.lineTo(-0.95, 0.72);
  profile.closePath();
  const geo = new THREE.ExtrudeGeometry(profile, {
    depth: 1.0,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 3,
  });
  geo.center();
  geo.computeBoundingBox();
  geo.translate(0, -geo.boundingBox!.min.y, 0);
  return geo;
}

function createLayerBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  for (let y = 0; y < 128; y++) {
    const shade = Math.round(128 + Math.sin((y / 4) * Math.PI * 2) * 58);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, 64, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 6);
  return tex;
}

export function PrintViewer3D({
  colorHex,
  presetShape,
  customGeometry,
  wireframe,
  showLayerLines,
  autoRotate,
  dimensionsLabel,
  scaleRatio,
}: PrintViewer3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const meshRef = useRef<THREE.Mesh | null>(null);
  const matRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const bumpRef = useRef<THREE.CanvasTexture | null>(null);
  const autoRotateRef = useRef(autoRotate);
  const dragRef = useRef({ active: false, lastX: 0, lastY: 0, rotY: 0.55, rotX: 0.35 });
  const [webglError, setWebglError] = useState(false);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    const width = container.clientWidth || 480;
    const height = container.clientHeight || 380;
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    renderer.domElement.setAttribute('aria-label', 'Interactive 3D print preview canvas');

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    camera.position.set(0, 2.55, 5.75);
    camera.lookAt(0, 0.92, 0);

    const hemi = new THREE.HemisphereLight('#ffffff', '#102d63', 0.95);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#f8fbff', 1.65);
    keyLight.position.set(4, 6, 4);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.radius = 4;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#4ba3ff', 0.9);
    rimLight.position.set(-4.5, 3, -3.5);
    scene.add(rimLight);

    const group = new THREE.Group();
    scene.add(group);

    const plateGeo = new THREE.BoxGeometry(3.2, 0.08, 3.2);
    const plateMat = new THREE.MeshStandardMaterial({
      color: '#0b2554',
      metalness: 0.35,
      roughness: 0.65,
    });
    const plate = new THREE.Mesh(plateGeo, plateMat);
    plate.position.y = -0.04;
    plate.receiveShadow = true;
    group.add(plate);

    const grid = new THREE.GridHelper(3.0, 12, '#2d7ff9', '#1e4280');
    grid.position.y = 0.005;
    group.add(grid);

    const bump = createLayerBumpTexture();
    bumpRef.current = bump;
    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.36,
      metalness: 0.1,
      side: THREE.DoubleSide,
      bumpMap: showLayerLines ? bump : null,
      bumpScale: 0.025,
      wireframe,
    });
    matRef.current = mat;

    const initialGeo = buildPresetGeometry(presetShape);
    const mesh = new THREE.Mesh(initialGeo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    meshRef.current = mesh;

    const dom = renderer.domElement;
    dom.style.cursor = 'grab';
    dom.style.touchAction = 'none';

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    const onContextRestored = () => {
      setWebglError(false);
      onResize();
      renderer.render(scene, camera);
    };
    dom.addEventListener('webglcontextlost', onContextLost, false);
    dom.addEventListener('webglcontextrestored', onContextRestored, false);

    const onDown = (e: PointerEvent) => {
      dragRef.current.active = true;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
      dom.style.cursor = 'grabbing';
    };
    const onMove = (e: PointerEvent) => {
      if (!dragRef.current.active) return;
      const dx = e.clientX - dragRef.current.lastX;
      const dy = e.clientY - dragRef.current.lastY;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
      dragRef.current.rotY += dx * 0.01;
      dragRef.current.rotX = Math.max(-0.25, Math.min(0.85, dragRef.current.rotX + dy * 0.008));
    };
    const onUp = () => {
      dragRef.current.active = false;
      dom.style.cursor = 'grab';
    };

    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 480;
      const h = container.clientHeight || 380;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        setWebglError(false);
        onResize();
        renderer.render(scene, camera);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (autoRotateRef.current && !dragRef.current.active && !reducedMotion) {
        dragRef.current.rotY += 0.0055;
      }
      group.rotation.y = dragRef.current.rotY;
      group.rotation.x = dragRef.current.rotX;
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      dom.removeEventListener('webglcontextlost', onContextLost);
      dom.removeEventListener('webglcontextrestored', onContextRestored);
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      plateGeo.dispose();
      plateMat.dispose();
      grid.geometry.dispose();
      if (Array.isArray(grid.material)) {
        grid.material.forEach((m) => m.dispose());
      } else {
        grid.material.dispose();
      }
      bump.dispose();
      mat.dispose();
      mesh.geometry.dispose();
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    let newGeo: THREE.BufferGeometry;
    if (customGeometry) {
      newGeo = customGeometry.clone();
      newGeo.computeBoundingBox();
      const box = newGeo.boundingBox!;
      const size = new THREE.Vector3();
      box.getSize(size);
      const maxDim = Math.max(size.x, size.y, size.z, 1);
      const normScale = 2.0 / maxDim;
      newGeo.scale(normScale, normScale, normScale);
      newGeo.computeBoundingBox();
      const center = new THREE.Vector3();
      newGeo.boundingBox!.getCenter(center);
      newGeo.translate(-center.x, -newGeo.boundingBox!.min.y, -center.z);
    } else {
      newGeo = buildPresetGeometry(presetShape);
    }
    const oldGeo = mesh.geometry;
    mesh.geometry = newGeo;
    oldGeo.dispose();
  }, [presetShape, customGeometry]);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    if (customGeometry || !scaleRatio) {
      mesh.scale.set(1, 1, 1);
    } else {
      mesh.scale.set(scaleRatio.x, scaleRatio.y, scaleRatio.z);
    }
  }, [scaleRatio, customGeometry]);

  useEffect(() => {
    const mat = matRef.current;
    if (!mat) return;
    mat.color.set(colorHex);
    mat.wireframe = wireframe;
    mat.bumpMap = showLayerLines ? bumpRef.current : null;
    mat.needsUpdate = true;
  }, [colorHex, wireframe, showLayerLines]);

  return (
    <div className="relative h-full w-full select-none">
      <div ref={mountRef} className={webglError ? 'hidden' : 'h-full w-full'} />
      {webglError && (
        <div className="flex h-full w-full flex-col items-center justify-center rounded-xl bg-[#06204d] p-6 text-center text-white">
          <p className="text-sm font-medium text-sky-200">
            3D preview is unavailable on this graphics driver. Your dimensions, material choices, and INR quote remain active.
          </p>
        </div>
      )}
      <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-2">
        <span className="font-mono-spec rounded-md bg-[#031533]/85 px-2.5 py-1 text-[11px] font-medium text-sky-100 backdrop-blur-sm">
          {dimensionsLabel}
        </span>
        {!webglError && (
          <span className="rounded-md bg-[#031533]/75 px-2.5 py-1 text-[11px] text-slate-300 backdrop-blur-sm">
            Drag to orbit
          </span>
        )}
      </div>
    </div>
  );
}
export default PrintViewer3D;
