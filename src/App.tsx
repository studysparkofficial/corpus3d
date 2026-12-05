import {
  AlertCircle,
  BookOpen,
  Info,
  Loader2,
  Send,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AnatomyViewport from './components/AnatomyViewport';
import ControlDock from './components/ControlDock';
import LibraryDrawer from './components/LibraryDrawer';
import SpecimenInspector from './components/SpecimenInspector';
import { CURATED_ANATOMY_LIBRARY } from './data/anatomyLibrary';
import type { AnatomySpecimen, CameraPreset, ViewMode } from './types/anatomy';

const CUSTOM_STORAGE_KEY = 'corpus3d_custom_specimens_v1';

function loadCustomSpecimens(): AnatomySpecimen[] {
  try {
    const raw = localStorage.getItem(CUSTOM_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [customSpecimens, setCustomSpecimens] = useState<AnatomySpecimen[]>(() =>
    loadCustomSpecimens()
  );
  const allSpecimens = useMemo(
    () => [...customSpecimens, ...CURATED_ANATOMY_LIBRARY],
    [customSpecimens]
  );

  const [activeSpecimen, setActiveSpecimen] = useState<AnatomySpecimen>(
    () => CURATED_ANATOMY_LIBRARY[0]
  );
  const [selectedPartId, setSelectedPartId] = useState<string | null>(null);

  const [libraryOpen, setLibraryOpen] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);

  const [explodeAmount, setExplodeAmount] = useState(0);
  const [viewMode, setViewMode] = useState<ViewMode>('standard');
  const [autoRotate, setAutoRotate] = useState(false);
  const [vitalMotion, setVitalMotion] = useState(true);
  const [cameraPresetRequest, setCameraPresetRequest] = useState<{
    preset: CameraPreset;
    nonce: number;
  } | null>(null);

  const [promptInput, setPromptInput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const snapshotFnRef = useRef<() => string | null>(() => null);

  // Persist custom prompted specimens to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_STORAGE_KEY, JSON.stringify(customSpecimens));
    } catch {
      // Ignore storage quota errors
    }
  }, [customSpecimens]);

  // Keyboard shortcut 'H' to toggle bottom dock (when not typing)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleSelectSpecimen = useCallback((specimen: AnatomySpecimen) => {
    setActiveSpecimen(specimen);
    setSelectedPartId(null);
    setExplodeAmount(0);
    setErrorMessage(null);
    if (window.innerWidth < 1024) {
      setLibraryOpen(false);
    }
  }, []);

  const handleDeleteCustomSpecimen = useCallback(
    (id: string) => {
      setCustomSpecimens((prev) => prev.filter((item) => item.id !== id));
      if (activeSpecimen.id === id) {
        setActiveSpecimen(CURATED_ANATOMY_LIBRARY[0]);
        setSelectedPartId(null);
      }
    },
    [activeSpecimen.id]
  );

  const handleSelectPart = useCallback((partId: string | null) => {
    setSelectedPartId(partId);
    if (partId && window.innerWidth >= 1024) {
      setInspectorOpen(true);
    }
  }, []);

  const handlePromptSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = promptInput.trim();
    if (!trimmed || isGenerating) return;

    // Quick match if exact library item is requested? Still allow Gemini to generate fresh if custom,
    // or if user explicitly asks, always synthesize fresh via Gemini so any nuance/detail works!
    setIsGenerating(true);
    setErrorMessage(null);

    try {
      const res = await fetch('/api/anatomy/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Failed to generate 3D anatomical structure.');
      }
      if (!data?.specimen) {
        throw new Error('Server returned an invalid anatomical blueprint.');
      }

      const generated: AnatomySpecimen = data.specimen;
      setCustomSpecimens((prev) => [generated, ...prev]);
      setActiveSpecimen(generated);
      setSelectedPartId(null);
      setExplodeAmount(0);
      setPromptInput('');
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Unable to generate 3D human anatomy.';
      setErrorMessage(msg);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSnapshot = useCallback(() => {
    const dataUrl = snapshotFnRef.current();
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    const slug = activeSpecimen.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    link.download = `corpus-3d-${slug}.png`;
    link.click();
  }, [activeSpecimen.name]);

  const selectedPart = useMemo(
    () => activeSpecimen.parts.find((p) => p.id === selectedPartId) ?? null,
    [activeSpecimen.parts, selectedPartId]
  );

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0b0f15] text-slate-100 select-none">
      {/* Full-bleed 3D WebGL Viewport */}
      <div className="absolute inset-0 z-0">
        <AnatomyViewport
          specimen={activeSpecimen}
          selectedPartId={selectedPartId}
          onSelectPart={handleSelectPart}
          explodeAmount={explodeAmount}
          viewMode={viewMode}
          autoRotate={autoRotate}
          vitalMotion={vitalMotion}
          cameraPresetRequest={cameraPresetRequest}
          onRegisterSnapshot={(fn) => {
            snapshotFnRef.current = fn;
          }}
        />
      </div>

      {/* Top Navigation & Prompt Bar */}
      <header className="fixed top-0 left-0 right-0 h-14 z-30 bg-[#0d121a]/95 border-b border-white/10 px-3 sm:px-5 flex items-center justify-between gap-3 sm:gap-6">
        {/* Left: Brand & Library Drawer Trigger */}
        <div className="flex items-center gap-3 shrink-0">
          <span className="font-[var(--font-display)] text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap">
            Corpus 3D
          </span>
          <button
            type="button"
            onClick={() => setLibraryOpen((v) => !v)}
            className={`h-9 px-3 rounded-lg text-xs font-medium flex items-center gap-2 border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              libraryOpen
                ? 'bg-sky-500/20 text-sky-300 border-sky-400/40'
                : 'bg-[#141c27] text-slate-200 border-white/10 hover:border-white/25'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Library</span>
            <span className="font-[var(--font-mono)] tabular-nums text-slate-400">
              {allSpecimens.length}
            </span>
          </button>
        </div>

        {/* Center: Natural-Language Human Part Prompt */}
        <form
          onSubmit={handlePromptSubmit}
          className="flex-1 max-w-xl flex items-center gap-2"
        >
          <div className="relative flex-1 min-w-0">
            <input
              type="text"
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              disabled={isGenerating}
              placeholder="Prompt any human part (e.g., cochlea, pancreas, pelvis, thyroid)..."
              className="w-full h-9 px-3.5 rounded-lg bg-[#141c27] border border-white/12 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400/70 disabled:opacity-60"
            />
          </div>
          <button
            type="submit"
            disabled={isGenerating || promptInput.trim().length < 2}
            className="h-9 px-3.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span className="hidden sm:inline">Synthesizing</span>
              </>
            ) : (
              <>
                <Send className="w-3.5 h-3.5" />
                <span>Render 3D</span>
              </>
            )}
          </button>
        </form>

        {/* Right: Anatomy Details Drawer Trigger */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => setInspectorOpen((v) => !v)}
            className={`h-9 px-3 rounded-lg text-xs font-medium flex items-center gap-1.5 border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              inspectorOpen
                ? 'bg-sky-500/20 text-sky-300 border-sky-400/40'
                : 'bg-[#141c27] text-slate-200 border-white/10 hover:border-white/25'
            }`}
          >
            <Info className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Details</span>
          </button>
        </div>
      </header>

      {/* Minimal Top-Left Specimen Title Overlay (moves smoothly if library drawer opens) */}
      <div
        className={`fixed top-18 z-10 pointer-events-none transition-all duration-200 ${
          libraryOpen ? 'left-[368px] hidden md:block' : 'left-5'
        }`}
      >
        <div className="max-w-xs">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>{activeSpecimen.system}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{activeSpecimen.parts.length} parts</span>
          </div>
          <h1 className="font-[var(--font-display)] text-xl sm:text-2xl font-semibold text-white tracking-tight mt-0.5">
            {activeSpecimen.name}
          </h1>
          <p className="text-xs italic text-slate-400">{activeSpecimen.latinName}</p>

          {selectedPart && !inspectorOpen && (
            <div className="mt-3 pointer-events-auto rounded-lg bg-[#0e141d]/95 border border-sky-400/35 px-3 py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-sky-300">
                  {selectedPart.name}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedPartId(null)}
                  aria-label="Dismiss selection"
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-[11px] text-slate-300 mt-1 leading-snug">
                {selectedPart.description}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Error Banner */}
      {errorMessage && (
        <div className="fixed top-18 left-1/2 -translate-x-1/2 z-40 max-w-md w-[92vw] rounded-xl bg-[#1f1215] border border-rose-500/40 px-4 py-3 flex items-start gap-3 shadow-xl">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-rose-200">
              Anatomical Synthesis Notice
            </p>
            <p className="text-xs text-rose-300/90 mt-0.5">{errorMessage}</p>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            aria-label="Dismiss error"
            className="text-rose-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Generating Overlay Badge */}
      {isGenerating && (
        <div className="fixed top-18 left-1/2 -translate-x-1/2 z-30 rounded-lg bg-[#0e141d]/95 border border-sky-400/40 px-4 py-2 flex items-center gap-2.5 shadow-lg">
          <Loader2 className="w-4 h-4 text-sky-400 animate-spin" />
          <span className="text-xs font-medium text-slate-200">
            Sculpting 3D anatomical assembly for &ldquo;{promptInput.trim()}&rdquo;...
          </span>
        </div>
      )}

      {/* Collapsible Library Drawer */}
      <LibraryDrawer
        isOpen={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        specimens={allSpecimens}
        activeSpecimenId={activeSpecimen.id}
        onSelectSpecimen={handleSelectSpecimen}
        onDeleteCustomSpecimen={handleDeleteCustomSpecimen}
      />

      {/* Collapsible Specimen Details & Part Inspector */}
      <SpecimenInspector
        isOpen={inspectorOpen}
        onClose={() => setInspectorOpen(false)}
        specimen={activeSpecimen}
        selectedPartId={selectedPartId}
        onSelectPart={setSelectedPartId}
      />

      {/* Unified Collapsible Bottom Control Dock */}
      <ControlDock
        collapsed={dockCollapsed}
        onToggleCollapsed={() => setDockCollapsed((c) => !c)}
        explodeAmount={explodeAmount}
        onChangeExplode={setExplodeAmount}
        viewMode={viewMode}
        onChangeViewMode={setViewMode}
        autoRotate={autoRotate}
        onToggleAutoRotate={() => setAutoRotate((r) => !r)}
        vitalMotion={vitalMotion}
        onToggleVitalMotion={() => setVitalMotion((v) => !v)}
        onSelectPreset={(preset) =>
          setCameraPresetRequest({ preset, nonce: Date.now() })
        }
        onSnapshot={handleSnapshot}
      />
    </div>
  );
}
