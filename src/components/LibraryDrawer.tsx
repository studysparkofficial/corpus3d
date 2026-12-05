import { Search, Sparkles, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { AnatomySpecimen, AnatomySystem } from '../types/anatomy';

interface LibraryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  specimens: AnatomySpecimen[];
  activeSpecimenId: string;
  onSelectSpecimen: (specimen: AnatomySpecimen) => void;
  onDeleteCustomSpecimen?: (id: string) => void;
}

const SYSTEM_TABS: Array<'All' | AnatomySystem> = [
  'All',
  'Cardiovascular',
  'Nervous',
  'Skeletal',
  'Respiratory',
  'Digestive',
  'Sensory',
  'Renal & Endocrine',
  'Musculoskeletal',
];

function getSystemAccentColor(system: AnatomySystem): string {
  switch (system) {
    case 'Cardiovascular':
      return '#e11d48';
    case 'Nervous':
      return '#f59e0b';
    case 'Skeletal':
      return '#e5dcc8';
    case 'Respiratory':
      return '#fb7185';
    case 'Digestive':
      return '#10b981';
    case 'Sensory':
      return '#38bdf8';
    case 'Renal & Endocrine':
      return '#a855f7';
    case 'Musculoskeletal':
      return '#f97316';
    default:
      return '#38bdf8';
  }
}

export default function LibraryDrawer({
  isOpen,
  onClose,
  specimens,
  activeSpecimenId,
  onSelectSpecimen,
  onDeleteCustomSpecimen,
}: LibraryDrawerProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSystem, setSelectedSystem] = useState<'All' | AnatomySystem>('All');

  const filteredSpecimens = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return specimens.filter((item) => {
      const matchesSystem = selectedSystem === 'All' || item.system === selectedSystem;
      if (!matchesSystem) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.latinName.toLowerCase().includes(q) ||
        item.system.toLowerCase().includes(q) ||
        item.parts.some((p) => p.name.toLowerCase().includes(q))
      );
    });
  }, [specimens, searchQuery, selectedSystem]);

  return (
    <aside
      aria-label="Anatomical Specimen Library"
      className={`fixed top-14 left-0 bottom-0 z-30 w-[352px] max-w-[92vw] bg-[#0e141d] border-r border-white/10 flex flex-col transition-transform duration-200 ease-out ${
        isOpen ? 'translate-x-0' : '-translate-x-full pointer-events-none'
      }`}
    >
      <div className="px-4 pt-4 pb-3 border-b border-white/10 flex items-center justify-between gap-3">
        <div>
          <h2 className="font-[var(--font-display)] text-base font-semibold text-slate-100">
            Anatomical Library
          </h2>
          <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
            {specimens.length} specimens available
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close library"
          className="h-9 w-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-100 hover:bg-white/5 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Search bar */}
      <div className="px-4 pt-3 pb-2">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter organs, bones, or systems..."
            className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#151d29] border border-white/10 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400/60"
          />
        </div>
      </div>

      {/* System filter tabs */}
      <div className="px-4 pb-3 border-b border-white/10 flex items-center gap-1.5 overflow-x-auto corpus-scroll">
        {SYSTEM_TABS.map((sys) => {
          const active = selectedSystem === sys;
          return (
            <button
              key={sys}
              type="button"
              onClick={() => setSelectedSystem(sys)}
              className={`px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-sky-500/20 text-sky-300 border border-sky-400/40'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/5 border border-transparent'
              }`}
            >
              {sys}
            </button>
          );
        })}
      </div>

      {/* Specimen list */}
      <div className="flex-1 overflow-y-auto corpus-scroll p-3 space-y-2">
        {filteredSpecimens.length === 0 ? (
          <div className="py-10 px-4 text-center">
            <p className="text-sm text-slate-300 font-medium">No matching specimens</p>
            <p className="text-xs text-slate-500 mt-1">
              Use the top prompt bar to render any custom human part in 3D.
            </p>
          </div>
        ) : (
          filteredSpecimens.map((item) => {
            const isActive = item.id === activeSpecimenId;
            const accent = getSystemAccentColor(item.system);
            return (
              <div
                key={item.id}
                className={`group rounded-xl border transition-colors ${
                  isActive
                    ? 'bg-[#16202e] border-sky-400/45'
                    : 'bg-[#121924] border-white/8 hover:border-white/20 hover:bg-[#151e2b]'
                }`}
              >
                <div className="flex items-start gap-3 p-3">
                  <button
                    type="button"
                    onClick={() => onSelectSpecimen(item)}
                    className="flex-1 text-left flex items-start gap-3 min-w-0 cursor-pointer"
                  >
                    <div
                      className="w-9 h-9 rounded-lg shrink-0 flex items-center justify-center border border-white/10 bg-[#0d121a] mt-0.5"
                      aria-hidden="true"
                    >
                      <span
                        className="w-3 h-3 rounded-sm"
                        style={{ backgroundColor: accent }}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-semibold text-slate-100 truncate">
                          {item.name}
                        </span>
                        {item.source === 'prompt' && (
                          <Sparkles className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                        )}
                      </div>
                      <p className="text-xs italic text-slate-400 truncate mt-0.5">
                        {item.latinName}
                      </p>
                      <div className="flex items-center gap-1.5 text-xs text-slate-400 mt-1.5 tabular-nums">
                        <span className="truncate">{item.system}</span>
                        <span aria-hidden="true">·</span>
                        <span className="whitespace-nowrap shrink-0">
                          {item.parts.length} parts
                        </span>
                      </div>
                    </div>
                  </button>

                  {item.source === 'prompt' && onDeleteCustomSpecimen && (
                    <button
                      type="button"
                      onClick={() => onDeleteCustomSpecimen(item.id)}
                      aria-label={`Remove ${item.name}`}
                      className="h-8 w-8 rounded-md flex items-center justify-center text-slate-500 hover:text-rose-400 hover:bg-white/5 transition-colors shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
