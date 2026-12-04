import { Link } from 'react-router-dom';
import { Wrench, ShieldCheck, Truck, Headphones } from 'lucide-react';
import { CATEGORIES } from '../utils/formatters';

export default function Footer() {
  return (
    <footer className="bg-industrial-dark text-slate-300 border-t border-slate-800 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-lg bg-industrial-orange flex items-center justify-center">
                <Wrench className="h-5 w-5 text-white" />
              </div>
              <span className="font-display font-bold text-lg text-white">
                AutoParts <span className="text-industrial-orange">Hub</span>
              </span>
            </div>
            <p className="text-sm text-slate-400 leading-relaxed">
              Precision-verified OEM and performance automotive parts with exact vehicle fitment matching across India&apos;s leading car makes.
            </p>
            <div className="flex items-center gap-2 text-xs text-slate-400 pt-1">
              <ShieldCheck className="h-4 w-4 text-industrial-orange shrink-0" />
              <span>Developed for Upskill Campus &amp; UCT Internship</span>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-white mb-3">
              Categories
            </h3>
            <ul className="space-y-2 text-sm">
              {CATEGORIES.map((cat) => (
                <li key={cat}>
                  <Link
                    to={`/catalog?category=${encodeURIComponent(cat)}`}
                    className="text-slate-400 hover:text-industrial-orange transition-colors"
                  >
                    {cat}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-white mb-3">
              Customer Portal
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to="/catalog" className="text-slate-400 hover:text-industrial-orange">
                  Vehicle Fitment Finder
                </Link>
              </li>
              <li>
                <Link to="/cart" className="text-slate-400 hover:text-industrial-orange">
                  Shopping Cart
                </Link>
              </li>
              <li>
                <Link to="/orders" className="text-slate-400 hover:text-industrial-orange">
                  Track My Orders
                </Link>
              </li>
              <li>
                <Link to="/login" className="text-slate-400 hover:text-industrial-orange">
                  Account Sign In
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-white mb-3">
              Fulfillment &amp; Support
            </h3>
            <div className="flex items-start gap-2.5 text-sm text-slate-400">
              <Truck className="h-4 w-4 text-industrial-orange mt-0.5 shrink-0" />
              <span>Same-day dispatch from Mumbai, Pune &amp; Delhi hubs.</span>
            </div>
            <div className="flex items-start gap-2.5 text-sm text-slate-400">
              <Headphones className="h-4 w-4 text-industrial-orange mt-0.5 shrink-0" />
              <span>Fitment Desk: support@autopartshub.com</span>
            </div>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>© {new Date().getFullYear()} AutoParts Hub. Built by Bhavesh Sawant (UCT &amp; Upskill Campus).</p>
          <p>React • Vite • Tailwind CSS • Node.js • Express • PostgreSQL</p>
        </div>
      </div>
    </footer>
  );
}
