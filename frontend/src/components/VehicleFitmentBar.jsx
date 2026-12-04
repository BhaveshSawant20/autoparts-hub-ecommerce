import { useEffect, useState } from 'react';
import { Car, Search, RotateCcw } from 'lucide-react';
import api from '../api/axios';

export default function VehicleFitmentBar({
  filters,
  onApply,
  compact = false,
}) {
  const [meta, setMeta] = useState({ makes: [], modelsByMake: {}, years: [] });
  const [make, setMake] = useState(filters.make || '');
  const [model, setModel] = useState(filters.model || '');
  const [year, setYear] = useState(filters.year || '');
  const [search, setSearch] = useState(filters.search || '');

  useEffect(() => {
    setMake(filters.make || '');
    setModel(filters.model || '');
    setYear(filters.year || '');
    setSearch(filters.search || '');
  }, [filters.make, filters.model, filters.year, filters.search]);

  useEffect(() => {
    api
      .get('/products/filters')
      .then((res) => setMeta(res.data))
      .catch((err) => console.error('Failed to load vehicle filters:', err));
  }, []);

  const availableModels = make ? meta.modelsByMake[make] || [] : [];

  const handleMakeChange = (newMake) => {
    setMake(newMake);
    setModel('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onApply({ make, model, year, search });
  };

  const handleReset = () => {
    setMake('');
    setModel('');
    setYear('');
    setSearch('');
    onApply({ make: '', model: '', year: '', search: '' });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={`bg-white rounded-2xl border border-slate-200 shadow-lg ${
        compact ? 'p-4' : 'p-5 sm:p-6'
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <span className="h-8 w-8 rounded-lg bg-orange-50 text-industrial-orange flex items-center justify-center">
            <Car className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-display font-bold text-sm sm:text-base text-slate-900">
              Vehicle Fitment Finder
            </h2>
            <p className="text-xs text-slate-500">
              Select your vehicle Make, Model &amp; Year to match guaranteed-fit parts
            </p>
          </div>
        </div>
        {(make || model || year || search) && (
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-industrial-orange"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <select
          value={make}
          onChange={(e) => handleMakeChange(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm text-slate-800 focus:border-industrial-orange focus:bg-white focus:outline-none"
          aria-label="Vehicle Make"
        >
          <option value="">All Vehicle Makes</option>
          {meta.makes.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>

        <select
          value={model}
          onChange={(e) => setModel(e.target.value)}
          disabled={!make}
          className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm text-slate-800 disabled:opacity-50 focus:border-industrial-orange focus:bg-white focus:outline-none"
          aria-label="Vehicle Model"
        >
          <option value="">{make ? 'All Models' : 'Select Make First'}</option>
          {availableModels.map((mod) => (
            <option key={mod} value={mod}>
              {mod}
            </option>
          ))}
        </select>

        <select
          value={year}
          onChange={(e) => setYear(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm text-slate-800 focus:border-industrial-orange focus:bg-white focus:outline-none"
          aria-label="Model Year"
        >
          <option value="">Any Year</option>
          {meta.years.map((yr) => (
            <option key={yr} value={yr}>
              {yr}
            </option>
          ))}
        </select>

        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Keyword, SKU, OEM #"
            className="w-full rounded-lg border border-slate-300 bg-slate-50 pl-9 pr-3 py-2.5 text-sm text-slate-800 focus:border-industrial-orange focus:bg-white focus:outline-none"
          />
        </div>

        <button
          type="submit"
          className="w-full bg-industrial-orange hover:bg-industrial-orangeHover text-white font-bold text-sm rounded-lg px-4 py-2.5 transition-colors shadow-sm"
        >
          Find Parts
        </button>
      </div>
    </form>
  );
}
