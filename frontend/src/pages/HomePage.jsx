import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Disc,
  BatteryCharging,
  CircleDot,
  Cog,
  Lightbulb,
  Cpu,
  Wrench,
  ShieldCheck,
  Truck,
  CheckCircle2,
} from 'lucide-react';
import api from '../api/axios';
import VehicleFitmentBar from '../components/VehicleFitmentBar';
import ProductCard from '../components/ProductCard';

const CATEGORY_CARDS = [
  { name: 'Brake Pads', icon: Disc, desc: 'Ceramic & Semi-Metallic' },
  { name: 'Batteries', icon: BatteryCharging, desc: 'AGM & Maintenance-Free' },
  { name: 'Tires', icon: CircleDot, desc: 'Radial & SUV All-Season' },
  { name: 'Engine Parts', icon: Cog, desc: 'Filters, Plugs & Intakes' },
  { name: 'Lights', icon: Lightbulb, desc: 'LED Headlights & Fogs' },
  { name: 'Electronics', icon: Cpu, desc: 'OBD-II & Dual Dashcams' },
  { name: 'Tools', icon: Wrench, desc: 'Torque & Socket Kits' },
];

export default function HomePage() {
  const [featuredProducts, setFeaturedProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    api
      .get('/products?featured=true')
      .then((res) => setFeaturedProducts(res.data.products || []))
      .catch((err) => console.error('Failed to load featured parts:', err))
      .finally(() => setLoading(false));
  }, []);

  const handleFitmentSearch = ({ make, model, year, search }) => {
    const params = new URLSearchParams();
    if (make) params.set('make', make);
    if (model) params.set('model', model);
    if (year) params.set('year', year);
    if (search) params.set('search', search);
    navigate(`/catalog?${params.toString()}`);
  };

  return (
    <div className="space-y-14 pb-16">
      {/* Hero Banner */}
      <section className="relative bg-industrial-dark text-white overflow-hidden">
        <div className="absolute inset-0 industrial-grid-bg opacity-60" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-24 sm:pt-16 sm:pb-28">
          <div className="grid lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-industrial-orange/15 border border-industrial-orange/40 text-industrial-orange text-xs font-bold uppercase tracking-wider">
                <ShieldCheck className="h-4 w-4" />
                100% OEM Fitment Verified
              </div>
              <h1 className="font-display font-extrabold text-3xl sm:text-5xl leading-tight tracking-tight">
                Precision Automotive Parts Built for{' '}
                <span className="text-industrial-orange">Peak Performance</span>
              </h1>
              <p className="text-slate-300 text-base sm:text-lg max-w-2xl leading-relaxed">
                Shop genuine brake pads, AGM batteries, radial tires, engine components, LED lighting, OBD-II diagnostics, and workshop tools matched directly to your vehicle.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  to="/catalog"
                  className="inline-flex items-center gap-2 bg-industrial-orange hover:bg-industrial-orangeHover text-white font-bold px-6 py-3.5 rounded-xl transition-colors shadow-lg shadow-orange-950/40"
                >
                  Browse Full Catalog
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/catalog?category=Brake+Pads"
                  className="inline-flex items-center gap-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-semibold px-6 py-3.5 rounded-xl transition-colors"
                >
                  Shop Brake Systems
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5 hidden lg:block">
              <div className="relative rounded-2xl overflow-hidden border border-slate-700/80 shadow-2xl">
                <img
                  src="https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?auto=format&fit=crop&w=1000&q=80"
                  alt="Automotive performance components"
                  className="w-full h-80 object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-industrial-dark/90 via-transparent to-transparent flex items-end p-5">
                  <div className="flex items-center justify-between w-full text-xs text-slate-200">
                    <span className="font-semibold">Maruti • Hyundai • Tata • Honda • Mahindra</span>
                    <span className="px-2.5 py-1 bg-industrial-orange rounded font-bold text-white">
                      LIVE STOCK
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Overlapping Vehicle Fitment Bar */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-20 relative z-10">
        <VehicleFitmentBar filters={{}} onApply={handleFitmentSearch} />
      </section>

      {/* Shop by Category */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between mb-6">
          <div>
            <h2 className="font-display font-bold text-2xl sm:text-3xl text-slate-900">
              Shop by Category
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Explore 7 specialized automotive component departments
            </p>
          </div>
          <Link
            to="/catalog"
            className="text-sm font-bold text-industrial-orange hover:text-industrial-orangeHover inline-flex items-center gap-1"
          >
            View All <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {CATEGORY_CARDS.map((cat) => {
            const Icon = cat.icon;
            return (
              <Link
                key={cat.name}
                to={`/catalog?category=${encodeURIComponent(cat.name)}`}
                className="group bg-white rounded-xl border border-slate-200 hover:border-industrial-orange p-4 text-center shadow-sm hover:shadow-md transition-all"
              >
                <div className="h-11 w-11 mx-auto rounded-xl bg-slate-100 group-hover:bg-orange-50 text-slate-700 group-hover:text-industrial-orange flex items-center justify-center mb-3 transition-colors">
                  <Icon className="h-5 w-5" />
                </div>
                <div className="font-display font-bold text-sm text-slate-900 group-hover:text-industrial-orange">
                  {cat.name}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">{cat.desc}</div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Featured Parts */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between mb-6">
          <div>
            <h2 className="font-display font-bold text-2xl sm:text-3xl text-slate-900">
              Featured Workshop Picks
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Top-rated OEM replacements &amp; performance upgrades ready to ship
            </p>
          </div>
          <Link
            to="/catalog"
            className="text-sm font-bold text-industrial-orange hover:text-industrial-orangeHover inline-flex items-center gap-1"
          >
            Explore Catalog <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-80 rounded-xl bg-slate-200 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {featuredProducts.slice(0, 8).map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* Industrial Value Props */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-industrial-dark text-white rounded-2xl p-8 sm:p-10 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="flex items-start gap-4">
            <div className="h-11 w-11 rounded-xl bg-industrial-orange/20 text-industrial-orange flex items-center justify-center shrink-0">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <h3 className="font-display font-bold text-base">Exact Fitment Guarantee</h3>
              <p className="text-sm text-slate-400 mt-1">
                Every SKU is cross-referenced against OEM part numbers for Indian &amp; global vehicles.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-4">
            <div className="h-11 w-11 rounded-xl bg-industrial-orange/20 text-industrial-orange flex items-center justify-center shrink-0">
              <Truck className="h-6 w-6" />
            </div>
            <div>
              <h3 className="font-display font-bold text-base">Tracked Express Dispatch</h3>
              <p className="text-sm text-slate-400 mt-1">
                Instant <code className="text-industrial-orange">TRK-XXXX</code> shipment tracking &amp; live delivery milestones.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-4">
            <div className="h-11 w-11 rounded-xl bg-industrial-orange/20 text-industrial-orange flex items-center justify-center shrink-0">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h3 className="font-display font-bold text-base">Atomic Stock Assurance</h3>
              <p className="text-sm text-slate-400 mt-1">
                Real-time PostgreSQL transactional inventory locking ensures confirmed parts always ship.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
