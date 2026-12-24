import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Box, Download, Eye, Layers, RotateCcw, Upload } from 'lucide-react';
import {
  generateMotorBracketStl,
  generateTestCouponStl,
  parseStl,
  type ParsedStl,
} from '../core/stl';

interface StlViewerProps {
  revABoreMm?: number;
  revBBoreMm?: number;
  dark?: boolean;
}

function downloadArrayBuffer(buffer: ArrayBuffer, filename: string) {
  const blob = new Blob([buffer], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function StlViewer({ revABoreMm = 5.0, revBBoreMm = 6.0, dark = false }: StlViewerProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [mode, setMode] = useState<'compare' | 'revA' | 'revB' | 'coupon' | 'custom'>('compare');
  const [wireframe, setWireframe] = useState(false);
  const [customStl, setCustomStl] = useState<{ name: string; parsed: ParsedStl } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const resetCamRef = useRef<(() => void) | null>(null);

  const buffers = useMemo(() => {
    const revA = generateMotorBracketStl({ label: 'Motor Bracket Rev A', boreDiameterMm: revABoreMm });
    const revB = generateMotorBracketStl({ label: 'Motor Bracket Rev B', boreDiameterMm: revBBoreMm });
    const coupon = generateTestCouponStl(revBBoreMm);
    return {
      revA,
      revB,
      coupon,
      parsedA: parseStl(revA),
      parsedB: parseStl(revB),
      parsedCoupon: parseStl(coupon),
    };
  }, [revABoreMm, revBBoreMm]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 360;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'default' });
    } catch {
      setError('WebGL is unavailable in this browser context. You can still inspect exact dimensions and download the STL files below.');
      return;
    }

    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const glRendererStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    const isSoftwareGl = /swiftshader|llvmpipe|software|mesa/i.test(glRendererStr);

    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(dark ? 0x16191e : 0xe9e7e0);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 1000);
    camera.position.set(62, 48, 86);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 24;
    controls.maxDistance = 240;
    controls.target.set(0, 14, 12);

    const grid = new THREE.GridHelper(160, 16, dark ? 0x454b54 : 0xa8a29e, dark ? 0x262a31 : 0xd6d3cb);
    scene.add(grid);

    const keyLight = new THREE.DirectionalLight(0xfffaf2, 1.8);
    keyLight.position.set(60, 90, 70);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xc2d4f0, 0.7);
    rimLight.position.set(-70, 40, -50);
    scene.add(rimLight);

    const hemi = new THREE.HemisphereLight(0xffffff, dark ? 0x1d2026 : 0xb8b2a6, 0.55);
    scene.add(hemi);

    const disposables: { dispose: () => void }[] = [envTarget];

    const addParsedMesh = (parsed: ParsedStl, xOffset: number, colorHex: number) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(parsed.positions, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(parsed.normals, 3));
      geo.computeBoundingBox();

      const mat = new THREE.MeshStandardMaterial({
        color: colorHex,
        metalness: 0.25,
        roughness: 0.42,
        wireframe,
      });
      const mesh = new THREE.Mesh(geo, mat);
      const box = geo.boundingBox!;
      const cx = (box.min.x + box.max.x) / 2;
      mesh.position.set(xOffset - cx, -box.min.y, 0);
      scene.add(mesh);

      // Subtle edge helper for CAD readability
      const edges = new THREE.EdgesGeometry(geo, 32);
      const lineMat = new THREE.LineBasicMaterial({ color: dark ? 0x111317 : 0x2c2f36, transparent: true, opacity: 0.28 });
      const lines = new THREE.LineSegments(edges, lineMat);
      lines.position.copy(mesh.position);
      if (!wireframe) scene.add(lines);

      disposables.push(geo, mat, edges, lineMat);
    };

    if (mode === 'compare') {
      addParsedMesh(buffers.parsedA, -28, 0x7c828c); // Rev A neutral matte steel
      addParsedMesh(buffers.parsedB, 28, 0xc25e32); // Rev B copper highlight
      camera.position.set(0, 56, 128);
      controls.target.set(0, 14, 12);
    } else if (mode === 'revA') {
      addParsedMesh(buffers.parsedA, 0, 0x7c828c);
      camera.position.set(48, 36, 70);
      controls.target.set(0, 14, 12);
    } else if (mode === 'revB') {
      addParsedMesh(buffers.parsedB, 0, 0xc25e32);
      camera.position.set(48, 36, 70);
      controls.target.set(0, 14, 12);
    } else if (mode === 'coupon') {
      addParsedMesh(buffers.parsedCoupon, 0, 0xc25e32);
      camera.position.set(22, 18, 34);
      controls.target.set(0, 8, 2);
    } else if (mode === 'custom' && customStl) {
      addParsedMesh(customStl.parsed, 0, 0xc25e32);
      const maxDim = Math.max(
        customStl.parsed.bounds.sizeX,
        customStl.parsed.bounds.sizeY,
        customStl.parsed.bounds.sizeZ,
        20,
      );
      camera.position.set(maxDim * 1.4, maxDim * 1.1, maxDim * 1.8);
      controls.target.set(0, customStl.parsed.bounds.sizeY * 0.4, 0);
    }

    let rafId = 0;
    const renderNow = () => {
      rafId = 0;
      renderer.render(scene, camera);
    };
    const requestRender = () => {
      if (!rafId) rafId = window.requestAnimationFrame(renderNow);
    };

    controls.addEventListener('change', requestRender);
    resetCamRef.current = () => {
      if (mode === 'compare') {
        camera.position.set(0, 56, 128);
        controls.target.set(0, 14, 12);
      } else {
        camera.position.set(48, 36, 70);
        controls.target.set(0, 14, 12);
      }
      controls.update();
      requestRender();
    };

    controls.update();
    renderer.render(scene, camera);

    const onResize = () => {
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 360;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    return () => {
      ro.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
      controls.removeEventListener('change', requestRender);
      controls.dispose();
      for (const d of disposables) d.dispose();
      renderer.dispose();
      container.innerHTML = '';
    };
  }, [buffers, customStl, dark, mode, wireframe]);

  const handleFile = async (file: File) => {
    setError(null);
    try {
      const buf = await file.arrayBuffer();
      const parsed = parseStl(buf);
      if (parsed.triangleCount === 0) {
        setError('Could not read triangles from this STL file.');
        return;
      }
      setCustomStl({ name: file.name, parsed });
      setMode('custom');
    } catch {
      setError('Unsupported or corrupt STL file.');
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-black/10 bg-[var(--wb-surface)] dark:border-white/10">
      {/* Top Viewer Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/10 px-4 py-2.5 dark:border-white/10">
        <div className="flex flex-wrap items-center gap-1.5">
          {([
            ['compare', 'Side-by-Side (A vs B)'],
            ['revA', `Rev A (${revABoreMm.toFixed(1)} mm)`],
            ['revB', `Rev B (${revBBoreMm.toFixed(1)} mm)`],
            ['coupon', 'Test Coupon'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setMode(key)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                mode === key
                  ? 'bg-[#a34923] text-white'
                  : 'text-neutral-600 hover:bg-black/5 dark:text-neutral-300 dark:hover:bg-white/10'
              }`}
            >
              {label}
            </button>
          ))}
          {customStl && (
            <button
              type="button"
              onClick={() => setMode('custom')}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                mode === 'custom'
                  ? 'bg-[#a34923] text-white'
                  : 'text-neutral-600 hover:bg-black/5 dark:text-neutral-300'
              }`}
            >
              {customStl.name}
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setWireframe((w) => !w)}
            className="inline-flex items-center gap-1 rounded-lg border border-black/10 px-2.5 py-1 text-xs font-medium hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
            title="Toggle wireframe"
          >
            <Layers className="h-3.5 w-3.5" />
            {wireframe ? 'Solid' : 'Wire'}
          </button>
          <button
            type="button"
            onClick={() => resetCamRef.current?.()}
            className="inline-flex items-center gap-1 rounded-lg border border-black/10 px-2.5 py-1 text-xs font-medium hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
            title="Reset camera"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-lg border border-black/10 px-2.5 py-1 text-xs font-medium hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
          >
            <Upload className="h-3.5 w-3.5" />
            Load .STL
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".stl"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFile(f);
            }}
          />
        </div>
      </div>

      {/* Isolated WebGL Viewport (no backdrop-filter overlays) */}
      <div
        className="relative h-[340px] w-full"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const f = e.dataTransfer.files?.[0];
          if (f && f.name.toLowerCase().endsWith('.stl')) void handleFile(f);
        }}
      >
        <div ref={mountRef} className="h-full w-full" />
        {error && (
          <div className="absolute inset-0 flex items-center justify-center bg-[var(--wb-surface)] p-6 text-center text-sm text-neutral-600 dark:text-neutral-300">
            <div>
              <Box className="mx-auto mb-2 h-6 w-6 text-[#a34923]" />
              {error}
            </div>
          </div>
        )}
      </div>

      {/* Dimension Comparison & Export Bar */}
      <div className="grid grid-cols-1 gap-3 border-t border-black/10 p-4 text-xs sm:grid-cols-3 dark:border-white/10">
        <div className="rounded-lg border border-black/10 p-3 dark:border-white/10">
          <div className="flex items-center justify-between font-medium">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#7c828c]" />
              Rev A (Original)
            </span>
            <button
              type="button"
              onClick={() => downloadArrayBuffer(buffers.revA, 'motor_bracket_revA.stl')}
              className="text-[#a34923] hover:underline dark:text-[#e08a5a]"
            >
              <Download className="inline h-3 w-3" /> STL
            </button>
          </div>
          <div className="mt-1.5 font-mono text-[11px] text-neutral-600 dark:text-neutral-400">
            {buffers.parsedA.bounds.sizeX} × {buffers.parsedA.bounds.sizeY} × {buffers.parsedA.bounds.sizeZ} mm · Bore Ø{revABoreMm.toFixed(1)} mm
          </div>
          <div className="mt-0.5 font-mono text-[11px] text-neutral-500">
            {buffers.parsedA.triangleCount} tris · {buffers.parsedA.estimatedVolumeCm3} cm³
          </div>
        </div>

        <div className="rounded-lg border border-[#a34923]/30 bg-[#a34923]/5 p-3">
          <div className="flex items-center justify-between font-medium">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#c25e32]" />
              Rev B (Enlarged Bore)
            </span>
            <button
              type="button"
              onClick={() => downloadArrayBuffer(buffers.revB, 'motor_bracket_revB.stl')}
              className="text-[#a34923] hover:underline dark:text-[#e08a5a]"
            >
              <Download className="inline h-3 w-3" /> STL
            </button>
          </div>
          <div className="mt-1.5 font-mono text-[11px] text-neutral-700 dark:text-neutral-300">
            {buffers.parsedB.bounds.sizeX} × {buffers.parsedB.bounds.sizeY} × {buffers.parsedB.bounds.sizeZ} mm · Bore Ø{revBBoreMm.toFixed(1)} mm (+{(revBBoreMm - revABoreMm).toFixed(1)} mm)
          </div>
          <div className="mt-0.5 font-mono text-[11px] text-neutral-500">
            {buffers.parsedB.triangleCount} tris · {buffers.parsedB.estimatedVolumeCm3} cm³
          </div>
        </div>

        <div className="rounded-lg border border-black/10 p-3 dark:border-white/10">
          <div className="flex items-center justify-between font-medium">
            <span className="inline-flex items-center gap-1.5">
              <Eye className="h-3.5 w-3.5 text-[#a34923]" />
              Tolerance Test Coupon
            </span>
            <button
              type="button"
              onClick={() => downloadArrayBuffer(buffers.coupon, `bore_coupon_${revBBoreMm.toFixed(1)}mm.stl`)}
              className="text-[#a34923] hover:underline dark:text-[#e08a5a]"
            >
              <Download className="inline h-3 w-3" /> STL
            </button>
          </div>
          <div className="mt-1.5 font-mono text-[11px] text-neutral-600 dark:text-neutral-400">
            {buffers.parsedCoupon.bounds.sizeX} × {buffers.parsedCoupon.bounds.sizeY} × {buffers.parsedCoupon.bounds.sizeZ} mm · Bore Ø{revBBoreMm.toFixed(1)} mm
          </div>
          <div className="mt-0.5 text-[11px] text-neutral-500">
            Print ~10 min before full bracket.
          </div>
        </div>
      </div>
    </div>
  );
}
