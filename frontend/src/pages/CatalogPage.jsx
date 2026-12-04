import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SlidersHorizontal, PackageX } from 'lucide-react';
import api from '../api/axios';
import VehicleFitmentBar from '../components/VehicleFitmentBar';
import ProductCard from '../components/ProductCard';
import { CATEGORIES } from '../utils/formatters';

export default function CatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  const category = searchParams.get('category') || 'All';
  const make = searchParams.get('make') || '';
  const model = searchParams.get('model') || '';
  const year = searchParams.get('year') || '';
  const search = searchParams.get('search') || '';
  const sort = searchParams.get('sort') || '';

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (category && category !== 'All') params.set('category', category);
    if (make) params.set('make', make);
    if (model) params.set('model', model);
    if (year) params.set('year', year);
    if (search) params.set('search', search);
    if (sort) params.set('sort', sort);

    api
      .get(`/products?${params.toString()}`)
      .then((res) => setProducts(res.data.products || []))
      .catch((err) => console.error('Catalog fetch error:', err))
      .finally(() => setLoading(false));
  }, [category, make, model, year, search, sort]);

  const updateParams = (updates) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([key, value]) => {
      if (value && value !== 'All') {
        next.set(key, value);
      } else {
        next.delete(key);
      }
    });
    setSearchParams(next);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900">
            Automotive Parts Catalog
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Filter by category, vehicle make/model/year, or search by SKU and OEM number.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-slate-500" />
          <select
            value={sort}
            onChange={(e) => updateParams({ sort: e.target.value })}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-industrial-orange focus:outline-none"
            aria-label="Sort products"
          >
            <option value="">Featured First</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating">Highest Rated</option>
            <option value="name">Name (A-Z)</option>
          </select>
        </div>
      </div>

      {/* Vehicle Fitment Bar */}
      <VehicleFitmentBar
        compact
        filters={{ make, model, year, search }}
        onApply={({ make: mk, model: md, year: yr, search: q }) =>
          updateParams({ make: mk, model: md, year: yr, search: q })
        }
      />

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {['All', ...CATEGORIES].map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => updateParams({ category: cat })}
              className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wide transition-colors ${
                active
                  ? 'bg-industrial-dark text-white shadow-sm'
                  : 'bg-white text-slate-600 border border-slate-200 hover:border-industrial-orange hover:text-industrial-orange'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Results Count */}
      <div className="text-sm text-slate-600 font-medium">
        Showing <span className="font-bold text-slate-900">{products.length}</span> matching part
        {products.length === 1 ? '' : 's'}
        {make ? ` for ${make}${model ? ` ${model}` : ''}${year ? ` (${year})` : ''}` : ''}
      </div>

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <div key={n} className="h-80 rounded-xl bg-slate-200 animate-pulse" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
          <PackageX className="h-12 w-12 text-slate-400 mx-auto" />
          <h3 className="font-display font-bold text-lg text-slate-900">
            No matching parts found
          </h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Try clearing one of your vehicle fitment filters or searching with a broader keyword.
          </p>
          <button
            type="button"
            onClick={() => setSearchParams({})}
            className="inline-flex items-center px-5 py-2.5 rounded-lg bg-industrial-orange text-white text-sm font-bold hover:bg-industrial-orangeHover"
          >
            Clear All Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
