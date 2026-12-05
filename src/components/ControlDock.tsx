import {
  Activity,
  Camera,
  ChevronDown,
  ChevronUp,
  RotateCw,
} from 'lucide-react';
import type { CameraPreset, ViewMode } from '../types/anatomy';

interface ControlDockProps {
  collapsed: boolean;
  onToggleCollapsed: () => void;
  explodeAmount: number;
  onChangeExplode: (value: number) => void;
  viewMode: ViewMode;
  onChangeViewMode: (mode: ViewMode) => void;
  autoRotate: boolean;
  onToggleAutoRotate: () => void;
  vitalMotion: boolean;
  onToggleVitalMotion: () => void;
  onSelectPreset: (preset: CameraPreset) => void;
  onSnapshot: () => void;
}

const VIEW_MODES: Array<{ id: ViewMode; label: string }> = [
  { id: 'standard', label: 'Standard' },
  { id: 'xray', label: 'X-Ray' },
  { id: 'wireframe', label: 'Mesh' },
];

const CAMERA_PRESETS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'isometric', label: 'Iso' },
  { id: 'anterior', label: 'Front' },
  { id: 'lateral', label: 'Side' },
  { id: 'superior', label: 'Top' },
];

export default function ControlDock({
  collapsed,
  onToggleCollapsed,
  explodeAmount,
  onChangeExplode,
  viewMode,
  onChangeViewMode,
  autoRotate,
  onToggleAutoRotate,
  vitalMotion,
  onToggleVitalMotion,
  onSelectPreset,
  onSnapshot,
}: ControlDockProps) {
  return (
    <div
      className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-20 w-[min(880px,94vw)] transition-transform duration-200 ease-out ${
        collapsed ? 'translate-y-[calc(100%-30px)]' : 'translate-y-0'
      }`}
    >
      {/* Top-edge collapse/expand handle */}
      <div className="flex justify-center">
        <button
          type="button"
          onClick={onToggleCollapsed}
          aria-label={collapsed ? 'Show 3D controls' : 'Hide 3D controls'}
          className="h-7 px-3.5 rounded-t-lg bg-[#0e141d] border border-b-0 border-white/12 text-[11px] font-medium text-slate-300 hover:text-white flex items-center gap-1.5 cursor-pointer"
        >
          {collapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5 text-sky-400" />
              <span>Show Controls (H)</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              <span>Hide Controls</span>
            </>
          )}
        </button>
      </div>

      {/* Unified Bottom Control Bar (solid/rgba dark, no backdrop-filter over WebGL) */}
      <div className="rounded-xl bg-[#0e141d]/95 border border-white/12 px-4 py-2.5 shadow-2xl flex flex-wrap items-center justify-between gap-3">
        {/* Exploded View Slider */}
        <div className="flex items-center gap-2.5 min-w-[165px]">
          <label
            htmlFor="explode-slider"
            className="text-xs font-medium text-slate-300 whitespace-nowrap"
          >
            Explode
          </label>
          <input
            id="explode-slider"
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={explodeAmount}
            onChange={(e) => onChangeExplode( parseFloat(e.target.value) )}
            className="corpus-slider w-24 sm:w-28"
          />
          <span className="font-[var(--font-mono)] text-xs tabular-nums text-sky-300 w-9 text-right">
            {Math.round(explodeAmount * 100)}%
          </span>
        </div>

        {/* View Mode Segmented Switch */}
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#151e2b] border border-white/8">
          {VIEW_MODES.map((m) => {
            const active = viewMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onChangeViewMode(m.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-sky-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>

        {/* Camera Presets */}
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#151e2b] border border-white/8">
          {CAMERA_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectPreset(p.id)}
              className="px-2.5 py-1 rounded-md text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Toggles & Capture */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleAutoRotate}
            title="Toggle Auto-Orbit"
            className={`h-8 px-2.5 rounded-lg text-xs font-medium flex items-center gap-1.5 border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              autoRotate
                ? 'bg-sky-500/20 text-sky-300 border-sky-400/40'
                : 'bg-[#151e2b] text-slate-300 border-white/10 hover:text-white'
            }`}
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Orbit</span>
          </button>

          <button
            type="button"
            onClick={onToggleVitalMotion}
            title="Toggle Physiological Motion"
            className={`h-8 px-2.5 rounded-lg text-xs font-medium flex items-center gap-1.5 border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              vitalMotion
                ? 'bg-rose-500/20 text-rose-300 border-rose-400/40'
                : 'bg-[#151e2b] text-slate-300 border-white/10 hover:text-white'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Vital</span>
          </button>

          <button
            type="button"
            onClick={onSnapshot}
            title="Export PNG Snapshot"
            className="h-8 px-2.5 rounded-lg text-xs font-medium flex items-center gap-1.5 bg-[#151e2b] text-slate-300 border border-white/10 hover:text-white hover:border-white/25 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Snapshot</span>
          </button>
        </div>
      </div>
    </div>
  );
}
