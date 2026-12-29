import { FILTERS, getFilterLayers } from '../utils/filters';

// Lapisan warna di atas video/foto; induknya harus `relative isolate`
export const FilterLayers = ({ filter }) => getFilterLayers(filter).map(([mode, color], i) => (
  <div key={i} className="absolute inset-0 pointer-events-none" style={{ mixBlendMode: mode, background: color }} aria-hidden="true" />
));

export const FilterPicker = ({ value, onChange }) => (
  <div className="flex p-1 gap-0.5 rounded-full bg-white shadow-[0_4px_14px_rgba(48,21,14,0.12)]" role="group" aria-label="Photo filter">
    {FILTERS.map(({ id, name, swatch }) => (
      <button
        key={id}
        type="button"
        onClick={() => onChange(id)}
        aria-pressed={value === id}
        className={`inline-flex items-center gap-1.5 h-9 px-3 sm:px-3.5 rounded-full text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${value === id ? 'bg-denim text-white' : 'text-wood/75 hover:bg-flax/60'}`}
      >
        <span className="hidden sm:block w-3.5 h-3.5 rounded-full border border-white/70" style={{ background: swatch }} />
        {name}
      </button>
    ))}
  </div>
);
