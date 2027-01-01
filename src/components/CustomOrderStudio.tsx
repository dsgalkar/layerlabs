import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckCircle2,
  Eye,
  FileBox,
  Grid3x3,
  Layers,
  Pause,
  Play,
  Ruler,
  ShoppingBag,
  Sparkles,
  Upload,
} from 'lucide-react';
import type * as THREE from 'three';
import {
  FILAMENT_SWATCHES,
  LAYER_OPTIONS,
  MATERIALS,
  formatINR,
} from './data/catalog';
import { parseStlArrayBuffer, type ParsedStlMetrics } from '../utils/stlParser';
import { calculateCustomQuote, EMAIL_REGEX } from '../utils/pricing';
import { PhoneInput, isValidPhoneNumber } from './PhoneInput';
import { CUSTOM_STUDIO_ENABLED } from '../utils/featureFlags';
import type { PresetShape } from './PrintViewer3D';
import { useCart } from './CartContext';

const PrintViewer3D = lazy(() => import('./PrintViewer3D'));

type StudioMode = 'upload' | 'design';

const PRESET_SHAPES: { id: PresetShape; label: string; defaultMm: [number, number, number]; baseVol: number }[] = [
  { id: 'vase', label: 'Spiral Vase', defaultMm: [110, 110, 210], baseVol: 145 },
  { id: 'planter', label: 'Ribbed Planter', defaultMm: [110, 110, 95], baseVol: 98 },
  { id: 'stand', label: 'Desk Dock', defaultMm: [95, 110, 105], baseVol: 82 },
  { id: 'gear', label: 'Mechanical Part', defaultMm: [90, 90, 32], baseVol: 54 },
];

export function CustomOrderStudio() {
  const { addItem, openCart, notify } = useCart();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [mode, setMode] = useState<StudioMode>('upload');
  const [preset, setPreset] = useState<PresetShape>('vase');
  const [dragActive, setDragActive] = useState(false);

  // Uploaded model state
  const [fileName, setFileName] = useState<string>('');
  const [fileError, setFileError] = useState<string>('');
  const [parsedMetrics, setParsedMetrics] = useState<ParsedStlMetrics | null>(null);
  const [nonStlNote, setNonStlNote] = useState<string>('');

  // Manual design-from-brief dimensions (mm)
  const [widthMm, setWidthMm] = useState(110);
  const [depthMm, setDepthMm] = useState(110);
  const [heightMm, setHeightMm] = useState(180);
  const [customTitle, setCustomTitle] = useState('');
  const [designNotes, setDesignNotes] = useState('');
  const [studioError, setStudioError] = useState('');

  // Print parameters
  const [materialId, setMaterialId] = useState(MATERIALS[0].id);
  const [layerId, setLayerId] = useState<string>('0.20');
  const [infill, setInfill] = useState(25);
  const [swatchId, setSwatchId] = useState(FILAMENT_SWATCHES[0].id);
  const [quantity, setQuantity] = useState(1);

  // 3D viewport toggles
  const [wireframe, setWireframe] = useState(false);
  const [showLayerLines, setShowLayerLines] = useState(true);
  const [autoRotate, setAutoRotate] = useState(true);

  // Quote submission confirmation state
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [quoteName, setQuoteName] = useState('');
  const [quoteEmail, setQuoteEmail] = useState('');
  const [quotePhone, setQuotePhone] = useState('');
  const [quoteSubmitted, setQuoteSubmitted] = useState(false);
  const [quoteRef, setQuoteRef] = useState('');
  const [quoteError, setQuoteError] = useState('');

  const selectedMaterial = useMemo(
    () => MATERIALS.find((m) => m.id === materialId) ?? MATERIALS[0],
    [materialId]
  );
  const selectedLayer = useMemo(
    () => LAYER_OPTIONS.find((l) => l.id === layerId) ?? LAYER_OPTIONS[1],
    [layerId]
  );
  const selectedSwatch = useMemo(
    () => FILAMENT_SWATCHES.find((s) => s.id === swatchId) ?? FILAMENT_SWATCHES[0],
    [swatchId]
  );

  // Compute active bounding box & volume
  const activeMetrics = useMemo(() => {
    if (mode === 'upload' && parsedMetrics) {
      return {
        width: parsedMetrics.widthMm,
        depth: parsedMetrics.depthMm,
        height: parsedMetrics.heightMm,
        volumeCm3: parsedMetrics.volumeCm3,
        triangles: parsedMetrics.triangleCount,
      };
    }
    const presetMeta = PRESET_SHAPES.find((p) => p.id === preset) ?? PRESET_SHAPES[0];
    const [bw, bd, bh] = presetMeta.defaultMm;
    const scaleFactor = (widthMm / bw) * (depthMm / bd) * (heightMm / bh);
    const estVol = Math.max(12, Math.round(presetMeta.baseVol * scaleFactor));
    return {
      width: widthMm,
      depth: depthMm,
      height: heightMm,
      volumeCm3: estVol,
      triangles: null as number | null,
    };
  }, [mode, parsedMetrics, preset, widthMm, depthMm, heightMm]);

  // Live pricing engine (INR)
  const pricing = useMemo(
    () =>
      calculateCustomQuote({
        volumeCm3: activeMetrics.volumeCm3,
        materialId,
        layerId,
        infillPct: infill,
        quantity,
      }),
    [activeMetrics.volumeCm3, materialId, layerId, infill, quantity]
  );

  // Clean up GPU geometry when replaced or unmounted
  const parsedMetricsRef = useRef<ParsedStlMetrics | null>(null);
  parsedMetricsRef.current = parsedMetrics;
  useEffect(() => {
    return () => {
      parsedMetricsRef.current?.geometry.dispose();
    };
  }, []);

  const replaceParsedMetrics = useCallback((next: ParsedStlMetrics | null) => {
    setParsedMetrics((prev) => {
      if (prev && prev !== next) {
        prev.geometry.dispose();
      }
      return next;
    });
  }, []);

  const handleFile = useCallback(async (file: File) => {
    if (!CUSTOM_STUDIO_ENABLED) return;
    setFileError('');
    setNonStlNote('');
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (!['stl', 'obj', '3mf', 'step', 'stp'].includes(ext)) {
      setFileError('Unsupported file format. Please upload .STL, .OBJ, .3MF, or .STEP.');
      return;
    }
    if (file.size === 0) {
      setFileError('The selected file is empty (0 bytes). Please choose a valid 3D model.');
      return;
    }
    if (file.size > 40 * 1024 * 1024) {
      setFileError('File exceeds 40 MB browser limit. Email it via our quote request below.');
      return;
    }

    setFileName(file.name);
    setStudioError('');
    if (ext === 'stl') {
      try {
        const buffer = await file.arrayBuffer();
        const metrics = await parseStlArrayBuffer(buffer);
        replaceParsedMetrics(metrics);
        notify(`Loaded ${file.name} — ${metrics.triangleCount.toLocaleString('en-IN')} triangles`);
      } catch (err) {
        replaceParsedMetrics(null);
        setFileName('');
        setFileError(err instanceof Error ? err.message : 'Unable to parse this STL file.');
      }
    } else {
      replaceParsedMetrics(null);
      setNonStlNote(
        `Uploaded ${file.name} (.${ext.toUpperCase()}). In-browser preview supports STL directly; adjust approximate dimensions below for an instant estimate and MRS Solutions will verify the exact mesh.`
      );
      notify(`Attached ${file.name} for custom quote`);
    }
  }, [notify, replaceParsedMetrics]);

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    if (!CUSTOM_STUDIO_ENABLED) return;
    const f = e.dataTransfer.files?.[0];
    if (f) void handleFile(f);
  };

  const onFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (!CUSTOM_STUDIO_ENABLED) {
      e.target.value = '';
      return;
    }
    const f = e.target.files?.[0];
    if (f) void handleFile(f);
    // Reset input value so re-uploading the exact same filename triggers onChange
    e.target.value = '';
  };

  const handlePresetPick = (id: PresetShape) => {
    if (!CUSTOM_STUDIO_ENABLED) return;
    setPreset(id);
    replaceParsedMetrics(null);
    setFileName('');
    setFileError('');
    setNonStlNote('');
    const meta = PRESET_SHAPES.find((p) => p.id === id);
    if (meta) {
      setWidthMm(meta.defaultMm[0]);
      setDepthMm(meta.defaultMm[1]);
      setHeightMm(meta.defaultMm[2]);
    }
  };

  const handleAddCustomToCart = () => {
    if (!CUSTOM_STUDIO_ENABLED) return;
    const hasUploadedFile = mode === 'upload' && Boolean(fileName);
    const hasBrief = designNotes.trim().length >= 10;
    const hasNamedBrief = mode === 'design' && customTitle.trim().length >= 3 && designNotes.trim().length >= 5;

    if (!hasUploadedFile && !hasBrief && !hasNamedBrief) {
      setStudioError(
        mode === 'upload'
          ? 'Please upload a 3D file (.STL/.OBJ/.3MF/.STEP) or add a design brief (at least 10 characters) before adding to cart.'
          : 'Please describe your custom article in Design notes (at least 10 characters) before adding to cart.'
      );
      return;
    }

    setStudioError('');
    const activeSource = hasUploadedFile ? fileName : '';
    const presetLabel = PRESET_SHAPES.find((p) => p.id === preset)?.label ?? 'Article';
    const labelName =
      customTitle.trim() ||
      (activeSource ? `Custom Print: ${activeSource.replace(/\.[^/.]+$/, '')}` : `Custom ${presetLabel}`);

    addItem({
      id: `custom-${preset}`,
      name: labelName,
      price: pricing.discountedUnit,
      quantity,
      swatchName: selectedSwatch.name,
      swatchHex: selectedSwatch.hex,
      isCustomPrint: true,
      customSpecs: {
        sourceLabel: activeSource || `Design Brief (${presetLabel})`,
        material: selectedMaterial.name,
        dimensions: `${activeMetrics.width} × ${activeMetrics.depth} × ${activeMetrics.height} mm`,
        layerHeight: selectedLayer.label,
        infill,
        leadTime: pricing.leadTimeLabel,
        notes: designNotes.trim() || undefined,
      },
    });
    openCart();
  };

  const handleQuoteSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!CUSTOM_STUDIO_ENABLED) return;
    if (!quoteName.trim()) {
      setQuoteError('Please enter your full name so we can address your quote.');
      return;
    }
    if (!EMAIL_REGEX.test(quoteEmail.trim())) {
      setQuoteError('Please enter a valid email address (for example, name@company.com).');
      return;
    }
    if (quotePhone.trim() && !isValidPhoneNumber(quotePhone.trim())) {
      setQuoteError('Please enter a valid phone/WhatsApp number with country code, or leave it blank.');
      return;
    }
    setQuoteError('');
    const refId = `LL-Q${Math.floor(10000 + Math.random() * 89999)}`;
    setQuoteRef(refId);
    setQuoteSubmitted(true);
    notify(`Custom engineering quote ${refId} logged`);
  };

  const activePresetDefault = PRESET_SHAPES.find((p) => p.id === preset)?.defaultMm ?? [110, 110, 180];
  const scaleRatio = {
    x: Math.max(0.5, Math.min(1.5, widthMm / activePresetDefault[0])),
    y: Math.max(0.5, Math.min(1.5, heightMm / activePresetDefault[2])),
    z: Math.max(0.5, Math.min(1.5, depthMm / activePresetDefault[1])),
  };

  const customGeometry: THREE.BufferGeometry | null = mode === 'upload' ? parsedMetrics?.geometry ?? null : null;

  return (
    <section
      id="custom-studio"
      className="blueprint-grid-dark relative overflow-x-clip bg-[#031533] py-20 text-white lg:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Heading */}
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-[clamp(2rem,3.6vw,3.1rem)] font-bold leading-[1.08] tracking-[-0.03em] text-white">
                Custom 3D Print Studio
              </h2>
              {!CUSTOM_STUDIO_ENABLED && (
                <span className="inline-flex items-center rounded-full border border-amber-300/40 bg-amber-400/15 px-3.5 py-1 text-[12.5px] font-bold tracking-wide text-amber-200 uppercase">
                  Coming Soon
                </span>
              )}
            </div>
            <p className="mt-3 text-[16.5px] leading-[1.6] text-sky-100/85">
              Upload your own STL, OBJ, or 3MF file for real-time geometry inspection and instant
              INR pricing—or share dimensions and a brief for custom CAD design by MRS Solutions.
            </p>
            {!CUSTOM_STUDIO_ENABLED && (
              <p className="mt-2.5 text-[13.5px] font-medium text-amber-200/90">
                Custom uploads and interactive ordering are currently disabled while we prepare this feature for launch.
              </p>
            )}
          </div>

          {/* Mode Switcher */}
          <fieldset
            disabled={!CUSTOM_STUDIO_ENABLED}
            aria-disabled={!CUSTOM_STUDIO_ENABLED || undefined}
            className={`m-0 min-w-0 border-0 p-0 ${!CUSTOM_STUDIO_ENABLED ? 'cursor-not-allowed opacity-60' : ''}`}
          >
          <div
            role="tablist"
            aria-label="Custom order mode"
            className="inline-flex rounded-full border border-sky-400/25 bg-[#08204A] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'upload'}
              onClick={() => setMode('upload')}
              className={`inline-flex min-h-[42px] items-center gap-2 rounded-full px-5 text-[14px] font-semibold transition-colors ${mode === 'upload'
                  ? 'bg-[#0367D9] text-white shadow-sm'
                  : 'text-sky-100/80 hover:text-white'
                } disabled:cursor-not-allowed`}
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              Upload 3D File
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'design'}
              onClick={() => setMode('design')}
              className={`inline-flex min-h-[42px] items-center gap-2 rounded-full px-5 text-[14px] font-semibold transition-colors ${mode === 'design'
                  ? 'bg-[#0367D9] text-white shadow-sm'
                  : 'text-sky-100/80 hover:text-white'
                } disabled:cursor-not-allowed`}
            >
              <Ruler className="h-4 w-4" aria-hidden="true" />
              Custom Article Brief
            </button>
          </div>
          </fieldset>
        </div>

        {/* Main Studio Grid — native disabled fieldset disables all inputs, sliders, selects, and buttons */}
        <fieldset
          disabled={!CUSTOM_STUDIO_ENABLED}
          aria-disabled={!CUSTOM_STUDIO_ENABLED || undefined}
          className={`m-0 min-w-0 border-0 p-0 ${!CUSTOM_STUDIO_ENABLED ? 'opacity-70 [&_button]:cursor-not-allowed [&_input]:cursor-not-allowed [&_select]:cursor-not-allowed' : ''}`}
        >
        <div className="mt-10 grid gap-8 lg:grid-cols-12">
          {/* Left: Interactive 3D Viewport + File Upload (sticky on desktop so preview stays visible) */}
          <div className="flex flex-col gap-5 lg:sticky lg:top-28 lg:col-span-6 lg:self-start">
            {/* Live Three.js Build Plate Preview */}
            <div className="relative overflow-hidden rounded-2xl border border-sky-400/20 bg-gradient-to-b from-[#072048] to-[#041430] shadow-[0_24px_60px_-20px_rgba(0,0,0,0.65)]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-300/15 px-4 py-3">
                <div className="flex items-center gap-2 text-[13px] font-semibold text-sky-100">
                  <FileBox className="h-4 w-4 text-[#3A9BFF]" aria-hidden="true" />
                  <span className="max-w-[200px] truncate">
                    {(mode === 'upload' && fileName) || `${PRESET_SHAPES.find((p) => p.id === preset)?.label} Preview`}
                  </span>
                  {mode === 'upload' && activeMetrics.triangles && (
                    <span className="font-mono-spec rounded bg-[#0367D9]/25 px-2 py-0.5 text-[11px] text-sky-200">
                      {activeMetrics.triangles.toLocaleString('en-IN')} tris
                    </span>
                  )}
                </div>

                {/* Viewport Controls */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowLayerLines((v) => !v)}
                    aria-pressed={showLayerLines}
                    title="Toggle FDM layer lines"
                    className={`inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-[11.5px] font-medium transition-colors ${showLayerLines
                        ? 'bg-[#0367D9] text-white'
                        : 'bg-[#0C2B61] text-sky-200 hover:bg-[#14397A]'
                      }`}
                  >
                    <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                    Layers
                  </button>
                  <button
                    type="button"
                    onClick={() => setWireframe((v) => !v)}
                    aria-pressed={wireframe}
                    title="Toggle mesh wireframe"
                    className={`inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-[11.5px] font-medium transition-colors ${wireframe
                        ? 'bg-[#0367D9] text-white'
                        : 'bg-[#0C2B61] text-sky-200 hover:bg-[#14397A]'
                      }`}
                  >
                    <Grid3x3 className="h-3.5 w-3.5" aria-hidden="true" />
                    Mesh
                  </button>
                  <button
                    type="button"
                    onClick={() => setAutoRotate((v) => !v)}
                    aria-pressed={autoRotate}
                    aria-label={autoRotate ? 'Pause model rotation' : 'Resume model rotation'}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-[#0C2B61] text-sky-100 transition-colors hover:bg-[#14397A]"
                  >
                    {autoRotate ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>

              <div className="h-[340px] w-full sm:h-[380px]">
                <Suspense
                  fallback={
                    <div className="flex h-full w-full items-center justify-center bg-[#06204d] text-sm font-medium text-sky-200">
                      Loading interactive 3D build plate…
                    </div>
                  }
                >
                  <PrintViewer3D
                    colorHex={selectedSwatch.hex}
                    presetShape={preset}
                    customGeometry={customGeometry}
                    wireframe={wireframe}
                    showLayerLines={showLayerLines}
                    autoRotate={autoRotate}
                    dimensionsLabel={`${activeMetrics.width} × ${activeMetrics.depth} × ${activeMetrics.height} mm`}
                    scaleRatio={scaleRatio}
                  />
                </Suspense>
              </div>

              {/* Sample Shape Switcher Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-sky-300/15 bg-[#051839]/80 px-4 py-3">
                <span className="text-[12px] font-medium text-sky-200/80">Sample geometry:</span>
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_SHAPES.map((shape) => (
                    <button
                      key={shape.id}
                      type="button"
                      onClick={() => handlePresetPick(shape.id)}
                      className={`rounded-full px-3 py-1 text-[12px] font-semibold transition-colors ${!parsedMetrics && preset === shape.id
                          ? 'bg-white text-[#011B42]'
                          : 'bg-[#0C2B61] text-sky-100 hover:bg-[#14397A]'
                        }`}
                    >
                      {shape.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Drag-and-Drop STL Uploader */}
            {mode === 'upload' && (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={onDrop}
                className={`rounded-2xl border-2 border-dashed p-5 text-center transition-colors ${dragActive
                    ? 'border-[#3A9BFF] bg-[#0B2D66]'
                    : 'border-sky-300/30 bg-[#071D44] hover:border-sky-300/60'
                  }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".stl,.obj,.3mf,.step,.stp"
                  onChange={onFileChange}
                  className="sr-only"
                  id="custom-stl-upload"
                />
                <Upload className="mx-auto h-7 w-7 text-[#49A3FF]" aria-hidden="true" />
                <p className="mt-2.5 text-[15px] font-semibold text-white">
                  Drop your .STL, .OBJ, or .3MF file here
                </p>
                <p className="mt-1 text-[13px] text-sky-200/75">
                  Instant in-browser triangle &amp; volume analysis for .STL files (max 40&nbsp;MB).
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-4 inline-flex min-h-[42px] items-center gap-2 rounded-full bg-white px-5 text-[13.5px] font-semibold text-[#011B42] transition-colors hover:bg-sky-100"
                >
                  Choose 3D File
                </button>
                {fileError && (
                  <p role="alert" className="mt-3 text-[13px] font-medium text-rose-300">
                    {fileError}
                  </p>
                )}
                {nonStlNote && (
                  <p className="mt-3 rounded-lg bg-[#0C2B61] p-2.5 text-[12.5px] text-sky-100">
                    {nonStlNote}
                  </p>
                )}
              </div>
            )}

            {/* Quick Summary Metrics Row */}
            <div className="grid grid-cols-3 gap-3 rounded-2xl border border-sky-300/15 bg-[#071D44] p-4">
              <div>
                <p className="text-[11.5px] text-sky-200/75">Est. Volume</p>
                <p className="font-mono-spec mt-0.5 text-[17px] font-bold text-white">
                  {`${activeMetrics.volumeCm3} cm³`}
                </p>
              </div>
              <div>
                <p className="text-[11.5px] text-sky-200/75">Est. Weight</p>
                <p className="font-mono-spec mt-0.5 text-[17px] font-bold text-white">
                  {`${pricing.estWeightGrams} g`}
                </p>
              </div>
              <div>
                <p className="text-[11.5px] text-sky-200/75">Dispatch ETA</p>
                <p className="mt-0.5 text-[14px] font-bold text-sky-200">
                  {pricing.leadTimeLabel}
                </p>
              </div>
            </div>
          </div>

          {/* Right: Configuration & Instant Pricing Engine */}
          <div className="rounded-2xl border border-sky-300/20 bg-white p-6 text-[#011B42] shadow-[0_24px_60px_-20px_rgba(0,0,0,0.45)] sm:p-7 lg:col-span-6">
            <div className="flex flex-col gap-5">
              {/* Custom Title / Brief */}
              <div>
                <label htmlFor="custom-article-name" className="block text-[13.5px] font-semibold text-[#062758]">
                  Article name or reference (optional)
                </label>
                <input
                  id="custom-article-name"
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="e.g., Custom desk nameplate, prototype enclosure…"
                  className="mt-1.5 w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 py-2.5 text-[14.5px] text-[#011B42] placeholder:text-[#5C7394] focus:border-[#0367D9] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0367D9]/20"
                />
              </div>

              {/* Dimension Sliders (when in design mode or non-STL upload) */}
              {(mode === 'design' || !parsedMetrics) && (
                <div className="rounded-xl border border-[#DCE5F2] bg-[#F7F9FC] p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-[13px] font-semibold text-[#062758]">
                      Approximate Dimensions (mm)
                    </span>
                    <span className="font-mono-spec text-[12px] font-semibold text-[#0367D9]">
                      {`${widthMm} × ${depthMm} × ${heightMm} mm`}
                    </span>
                  </div>
                  <div className="grid gap-3.5 sm:grid-cols-3">
                    <label className="block text-[12px] font-medium text-[#334A6B]">
                      <span className="flex justify-between">
                        <span>Width</span>
                        <span className="font-mono-spec font-semibold text-[#011B42]">{widthMm}</span>
                      </span>
                      <input
                        type="range"
                        min={30}
                        max={250}
                        step={5}
                        value={widthMm}
                        onChange={(e) => setWidthMm(Number(e.target.value))}
                        className="studio-slider mt-2"
                      />
                    </label>
                    <label className="block text-[12px] font-medium text-[#334A6B]">
                      <span className="flex justify-between">
                        <span>Depth</span>
                        <span className="font-mono-spec font-semibold text-[#011B42]">{depthMm}</span>
                      </span>
                      <input
                        type="range"
                        min={30}
                        max={250}
                        step={5}
                        value={depthMm}
                        onChange={(e) => setDepthMm(Number(e.target.value))}
                        className="studio-slider mt-2"
                      />
                    </label>
                    <label className="block text-[12px] font-medium text-[#334A6B]">
                      <span className="flex justify-between">
                        <span>Height</span>
                        <span className="font-mono-spec font-semibold text-[#011B42]">{heightMm}</span>
                      </span>
                      <input
                        type="range"
                        min={20}
                        max={280}
                        step={5}
                        value={heightMm}
                        onChange={(e) => setHeightMm(Number(e.target.value))}
                        className="studio-slider mt-2"
                      />
                    </label>
                  </div>
                </div>
              )}

              {/* Material Selection */}
              <div>
                <span className="block text-[13.5px] font-semibold text-[#062758]">
                  Material
                </span>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {MATERIALS.map((mat) => {
                    const active = mat.id === materialId;
                    return (
                      <button
                        key={mat.id}
                        type="button"
                        onClick={() => setMaterialId(mat.id)}
                        className={`rounded-xl border px-3 py-2.5 text-left transition-colors ${active
                            ? 'border-[#0367D9] bg-[#EDF5FF] text-[#011B42] ring-1 ring-[#0367D9]'
                            : 'border-[#D5E0EE] bg-white text-[#334A6B] hover:border-[#9EB7D8]'
                          }`}
                      >
                        <p className="text-[13.5px] font-bold leading-tight text-[#011B42]">
                          {mat.shortLabel}
                        </p>
                        <p className="font-mono-spec mt-0.5 text-[11.5px] text-[#0367D9]">
                          {`₹${mat.pricePerGram}/g`}
                        </p>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1.5 text-[12.5px] text-[#4C6485]">
                  {`${selectedMaterial.bestFor} • Heat limit ${selectedMaterial.maxTempC}`}
                </p>
              </div>

              {/* Layer Resolution */}
              <div>
                <span className="block text-[13.5px] font-semibold text-[#062758]">
                  Layer Resolution
                </span>
                <div className="mt-2 grid gap-2 sm:grid-cols-3">
                  {LAYER_OPTIONS.map((opt) => {
                    const active = opt.id === layerId;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setLayerId(opt.id)}
                        className={`rounded-xl border px-3 py-2 text-left transition-colors ${active
                            ? 'border-[#0367D9] bg-[#EDF5FF] ring-1 ring-[#0367D9]'
                            : 'border-[#D5E0EE] bg-white hover:border-[#9EB7D8]'
                          }`}
                      >
                        <p className="font-mono-spec text-[12.5px] font-bold text-[#011B42]">
                          {`${opt.id} mm`}
                        </p>
                        <p className="mt-0.5 text-[11.5px] leading-snug text-[#4C6485]">
                          {opt.id === '0.12' ? 'Ultra fine' : opt.id === '0.20' ? 'Balanced' : 'Strong & fast'}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Filament Color Swatches + Infill */}
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <span className="block text-[13.5px] font-semibold text-[#062758]">
                    {`Color: ${selectedSwatch.name}`}
                  </span>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {FILAMENT_SWATCHES.map((sw) => {
                      const active = sw.id === swatchId;
                      return (
                        <button
                          key={sw.id}
                          type="button"
                          onClick={() => setSwatchId(sw.id)}
                          aria-label={`Select color ${sw.name}`}
                          aria-pressed={active}
                          title={sw.name}
                          className={`h-8 w-8 rounded-full transition-transform hover:scale-110 ${active ? 'ring-2 ring-[#0367D9] ring-offset-2' : ''
                            }`}
                          style={{
                            backgroundColor: sw.hex,
                            border: sw.ring ? `1.5px solid ${sw.ring}` : '1.5px solid rgba(1,27,66,0.12)',
                          }}
                        />
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label htmlFor="custom-infill-slider" className="flex justify-between text-[13.5px] font-semibold text-[#062758]">
                    <span>Internal Infill</span>
                    <span className="font-mono-spec text-[#0367D9]">{infill}%</span>
                  </label>
                  <input
                    id="custom-infill-slider"
                    type="range"
                    min={15}
                    max={100}
                    step={5}
                    value={infill}
                    onChange={(e) => setInfill(Number(e.target.value))}
                    className="studio-slider mt-3.5"
                  />
                  <div className="mt-1.5 flex justify-between gap-2 text-[11px] text-[#52698A]">
                    <span>Decor (15%)</span>{' '}
                    <span>Functional (40%)</span>{' '}
                    <span>Solid (100%)</span>
                  </div>
                </div>
              </div>

              {/* Quantity & Design Notes */}
              <div className="grid gap-4 sm:grid-cols-12">
                <div className="sm:col-span-4">
                  <label htmlFor="custom-qty" className="block text-[13.5px] font-semibold text-[#062758]">
                    Quantity
                  </label>
                  <div className="mt-1.5 flex h-[44px] items-center justify-between rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-2 focus-within:border-[#0367D9] focus-within:ring-2 focus-within:ring-[#0367D9]/25">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-lg font-bold text-[#062758] hover:bg-[#E2EBF7]"
                    >
                      −
                    </button>
                    <input
                      id="custom-qty"
                      type="number"
                      min={1}
                      max={500}
                      value={quantity}
                      onChange={(e) => setQuantity(Math.max(1, Math.min(500, Number(e.target.value) || 1)))}
                      className="font-mono-spec w-14 bg-transparent text-center text-[15px] font-bold text-[#011B42] focus-visible:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(500, q + 1))}
                      aria-label="Increase quantity"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-lg font-bold text-[#062758] hover:bg-[#E2EBF7]"
                    >
                      +
                    </button>
                  </div>
                </div>
                <div className="sm:col-span-8">
                  <label htmlFor="custom-notes" className="block text-[13.5px] font-semibold text-[#062758]">
                    Design notes / embossing text
                  </label>
                  <input
                    id="custom-notes"
                    type="text"
                    value={designNotes}
                    onChange={(e) => {
                      setDesignNotes(e.target.value);
                      if (studioError) setStudioError('');
                    }}
                    placeholder="Add tolerance needs, name text, logo placement…"
                    className="mt-1.5 h-[44px] w-full rounded-xl border border-[#CBD8EA] bg-[#F7F9FC] px-3.5 text-[14px] text-[#011B42] placeholder:text-[#5C7394] focus:border-[#0367D9] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0367D9]/20"
                  />
                </div>
              </div>

              {/* Bulk Pricing Pill */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#EEF4FC] px-3.5 py-2.5 text-[12px] text-[#284266]">
                <span className="flex items-center gap-1.5 font-medium">
                  <Sparkles className="h-3.5 w-3.5 text-[#0367D9]" aria-hidden="true" />
                  Volume discounts auto-apply:
                </span>
                <div className="font-mono-spec flex gap-2 font-semibold">
                  <span className={quantity >= 5 && quantity < 20 ? 'text-[#0367D9]' : ''}>5+: -10%</span>
                  <span className={quantity >= 20 && quantity < 50 ? 'text-[#0367D9]' : ''}>20+: -18%</span>
                  <span className={quantity >= 50 ? 'text-[#0367D9]' : ''}>50+: -25%</span>
                </div>
              </div>

              {/* Live Price Summary & CTA */}
              <div className="border-t border-[#DCE5F2] pt-4">
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <div>
                    <p className="text-[12.5px] font-medium text-[#52698A]">
                      Estimated total (incl. setup)
                    </p>
                    <div className="flex items-baseline gap-2.5">
                      <span className="font-mono-spec text-[30px] font-bold tracking-tight text-[#011B42]">
                        {formatINR(pricing.lineTotal)}
                      </span>
                      {pricing.discountPct > 0 && (
                        <span className="rounded-full bg-[#0D7A5F]/12 px-2.5 py-0.5 text-[12px] font-bold text-[#0D7A5F]">
                          {`Saved ${pricing.discountPct}%`}
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="font-mono-spec text-[13px] font-medium text-[#334A6B]">
                    {`${formatINR(pricing.discountedUnit)} / unit`}
                  </p>
                </div>
                <p className="mt-2 text-[12px] leading-[1.5] text-[#52698A]">
                  Final price depends on total filament consumed (including supports and printing
                  waste), not the final net weight of the finished article.
                </p>

                {studioError && (
                  <p role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] font-medium text-[#B91C1C]">
                    {studioError}
                  </p>
                )}

                <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                  <button
                    type="button"
                    onClick={handleAddCustomToCart}
                    className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-full bg-[#0367D9] px-6 text-[15px] font-semibold text-white shadow-[0_10px_22px_-10px_rgba(3,103,217,0.65)] transition-[background-color,transform] hover:-translate-y-0.5 hover:bg-[#0252B0]"
                  >
                    <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                    Add Custom Print to Cart
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setQuoteSubmitted(false);
                      setQuoteOpen((v) => !v);
                    }}
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-[#B4C6DF] bg-white px-5 text-[14px] font-semibold text-[#062758] transition-colors hover:border-[#0367D9] hover:text-[#0367D9]"
                  >
                    <Eye className="h-4 w-4" aria-hidden="true" />
                    CAD Quote
                  </button>
                </div>
              </div>

              {/* Inline CAD / Bulk Quote Request Form */}
              <AnimatePresence>
                {quoteOpen && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="mt-2 rounded-xl border border-[#CBD8EA] bg-[#F4F8FD] p-4">
                      {quoteSubmitted ? (
                        <div className="flex items-start gap-3">
                          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#0D7A5F]" aria-hidden="true" />
                          <div>
                            <p className="text-[14.5px] font-bold text-[#011B42]">
                              Quote request {quoteRef} received
                            </p>
                            <p className="mt-1 text-[13px] text-[#334A6B]">
                              MRS Solutions will review your dimensions ({activeMetrics.width}×{activeMetrics.depth}×{activeMetrics.height}&nbsp;mm in {selectedMaterial.shortLabel}) and reply to <strong>{quoteEmail}</strong> with a formal quotation.
                            </p>
                          </div>
                        </div>
                      ) : (
                        <form onSubmit={handleQuoteSubmit} className="space-y-3" noValidate>
                          <p className="text-[13.5px] font-semibold text-[#011B42]">
                            Request formal DFM review &amp; quotation
                          </p>
                          <div className="grid gap-2.5 sm:grid-cols-2">
                            <div>
                              <label htmlFor="q-name" className="sr-only">Full name</label>
                              <input
                                id="q-name"
                                type="text"
                                autoComplete="name"
                                value={quoteName}
                                onChange={(e) => setQuoteName(e.target.value)}
                                placeholder="Your full name…"
                                className="w-full rounded-lg border border-[#CBD8EA] bg-white px-3 py-2 text-[13.5px] focus-visible:border-[#0367D9] focus-visible:ring-2 focus-visible:ring-[#0367D9]/25 focus-visible:outline-none"
                              />
                            </div>
                            <div>
                              <label htmlFor="q-email" className="sr-only">Email address</label>
                              <input
                                id="q-email"
                                type="email"
                                autoComplete="email"
                                spellCheck={false}
                                value={quoteEmail}
                                onChange={(e) => setQuoteEmail(e.target.value)}
                                placeholder="you@company.com…"
                                className="w-full rounded-lg border border-[#CBD8EA] bg-white px-3 py-2 text-[13.5px] focus-visible:border-[#0367D9] focus-visible:ring-2 focus-visible:ring-[#0367D9]/25 focus-visible:outline-none"
                              />
                            </div>
                          </div>
                          <div>
                            <label htmlFor="q-phone" className="sr-only">Phone or WhatsApp (optional)</label>
                            <PhoneInput
                              id="q-phone"
                              value={quotePhone}
                              onChange={setQuotePhone}
                              placeholder="WhatsApp number (optional)"
                              className="bg-white"
                            />
                          </div>
                          {quoteError && (
                            <p role="alert" className="text-[12.5px] font-medium text-[#B91C1C]">
                              {quoteError}
                            </p>
                          )}
                          <button
                            type="submit"
                            className="inline-flex min-h-[40px] items-center rounded-full bg-[#062758] px-5 text-[13px] font-semibold text-white transition-colors hover:bg-[#0367D9]"
                          >
                            Submit Quote Request
                          </button>
                        </form>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
        </fieldset>
      </div>
    </section>
  );
}
