import { ChevronRight, Layers, X } from 'lucide-react';
import type { AnatomyPartSpec, AnatomySpecimen } from '../types/anatomy';

interface SpecimenInspectorProps {
  isOpen: boolean;
  onClose: () => void;
  specimen: AnatomySpecimen;
  selectedPartId: string | null;
  onSelectPart: (partId: string | null) => void;
}

function formatTissueLabel(tissue: string): string {
  return tissue
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export default function SpecimenInspector({
  isOpen,
  onClose,
  specimen,
  selectedPartId,
  onSelectPart,
}: SpecimenInspectorProps) {
  const selectedPart: AnatomyPartSpec | undefined = specimen.parts.find(
    (p) => p.id === selectedPartId
  );

  return (
    <aside
      aria-label="Specimen Anatomy Inspector"
      className={`fixed top-14 right-0 bottom-0 z-20 w-[336px] max-w-[92vw] bg-[#0e141d] border-l border-white/10 flex flex-col transition-transform duration-200 ease-out ${
        isOpen ? 'translate-x-0' : 'translate-x-full pointer-events-none'
      }`}
    >
      <div className="px-4 pt-4 pb-3 border-b border-white/10 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-sky-400">
            <span>{specimen.system}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{specimen.parts.length} sub-structures</span>
          </div>
          <h2 className="font-[var(--font-display)] text-lg font-semibold text-slate-100 mt-0.5 truncate">
            {specimen.name}
          </h2>
          <p className="text-xs italic text-slate-400 truncate">{specimen.latinName}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close anatomy details"
          className="h-9 w-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-100 hover:bg-white/5 transition-colors shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto corpus-scroll p-4 space-y-5">
        {/* Selected Sub-Part Card */}
        {selectedPart && (
          <section className="rounded-xl bg-[#151e2b] border border-sky-400/40 p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[11px] font-medium text-sky-300">
                  Selected Sub-Structure
                </span>
                <h3 className="text-sm font-semibold text-slate-100 mt-0.5">
                  {selectedPart.name}
                </h3>
                <p className="text-xs italic text-slate-400">{selectedPart.latinName}</p>
              </div>
              <button
                type="button"
                onClick={() => onSelectPart(null)}
                aria-label="Clear part selection"
                className="text-xs text-slate-400 hover:text-slate-200 px-2 py-1 rounded hover:bg-white/5 cursor-pointer"
              >
                Clear
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed mt-2.5">
              {selectedPart.description}
            </p>
            <div className="mt-2.5 pt-2.5 border-t border-white/10 flex items-center gap-2 text-xs text-slate-400">
              <span>Tissue: {formatTissueLabel(selectedPart.tissueType)}</span>
              <span aria-hidden="true">·</span>
              <span className="capitalize">{selectedPart.role}</span>
            </div>
          </section>
        )}

        {/* Overview & Measurements */}
        <section>
          <p className="text-sm text-slate-300 leading-relaxed">{specimen.summary}</p>
          <dl className="mt-3.5 grid grid-cols-1 gap-2 rounded-xl bg-[#121924] border border-white/8 p-3">
            <div className="flex items-baseline justify-between gap-3 text-xs">
              <dt className="text-slate-400 shrink-0">Dimensions</dt>
              <dd className="font-[var(--font-mono)] tabular-nums text-slate-200 text-right">
                {specimen.dimensions.lengthCm}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3 text-xs">
              <dt className="text-slate-400 shrink-0">Adult Mass</dt>
              <dd className="font-[var(--font-mono)] tabular-nums text-slate-200 text-right">
                {specimen.dimensions.massGrams}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3 text-xs">
              <dt className="text-slate-400 shrink-0">Perfusion</dt>
              <dd className="text-slate-200 text-right">{specimen.dimensions.vascularity}</dd>
            </div>
          </dl>
        </section>

        {/* Sub-Structures List */}
        <section>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-sky-400" />
              3D Sub-Structures
            </h3>
            <span className="text-[11px] text-slate-500">Click in 3D or list</span>
          </div>
          <div className="space-y-1">
            {specimen.parts.map((part) => {
              const active = part.id === selectedPartId;
              return (
                <button
                  key={part.id}
                  type="button"
                  onClick={() => onSelectPart(active ? null : part.id)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-500/20 text-sky-200 border border-sky-400/40'
                      : 'text-slate-300 hover:bg-white/5 border border-transparent'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-medium truncate">{part.name}</div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {formatTissueLabel(part.tissueType)}
                    </div>
                  </div>
                  <ChevronRight
                    className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                      active ? 'text-sky-300 translate-x-0.5' : 'text-slate-500'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </section>

        {/* Clinical & Physiological Notes */}
        <section>
          <h3 className="text-xs font-semibold text-slate-300 mb-2">
            Anatomical Notes
          </h3>
          <ul className="space-y-2">
            {specimen.clinicalFacts.map((fact, idx) => (
              <li
                key={idx}
                className="text-xs text-slate-400 leading-relaxed pl-3 border-l border-white/15"
              >
                {fact}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </aside>
  );
}
