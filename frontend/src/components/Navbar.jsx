import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Wrench,
  Search,
  ShoppingCart,
  User,
  LogOut,
  ShieldCheck,
  Package,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

export default function Navbar() {
  const { user, isAdmin, logout } = useAuth();
  const { itemCount } = useCart();
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSearch = (e) => {
    e.preventDefault();
    const q = searchTerm.trim();
    navigate(q ? `/catalog?search=${encodeURIComponent(q)}` : '/catalog');
    setMobileOpen(false);
  };

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate('/');
  };

  const navLinkClass = ({ isActive }) =>
    `text-sm font-medium transition-colors ${
      isActive ? 'text-industrial-orange' : 'text-slate-300 hover:text-white'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-industrial-dark text-white border-b border-slate-800 shadow-lg">
      {/* Top Industrial Banner */}
      <div className="bg-slate-950 text-xs text-slate-300 py-1.5 px-4 border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <span>
            Free Pan-India Express Shipping on orders above{' '}
            <strong className="text-industrial-orange">₹2,999</strong>
          </span>
          <span className="hidden sm:inline text-slate-400">
            OEM Fitment Guarantee • UCT & Upskill Campus Full Stack Project
          </span>
        </div>
      </div>

      {/* Main Navigation Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2.5 shrink-0 group">
            <div className="h-10 w-10 rounded-lg bg-industrial-orange flex items-center justify-center shadow-md group-hover:bg-industrial-orangeHover transition-colors">
              <Wrench className="h-5 w-5 text-white" />
            </div>
            <div>
              <span className="font-display font-bold text-lg tracking-tight text-white block leading-none">
                AutoParts <span className="text-industrial-orange">Hub</span>
              </span>
              <span className="text-[10px] uppercase tracking-widest text-slate-400">
                OEM &amp; Performance
              </span>
            </div>
          </Link>

          {/* Desktop Search Bar */}
          <form onSubmit={handleSearch} className="hidden md:flex flex-1 max-w-md relative">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search part name, SKU (APH-BRK-101), or OEM #..."
              className="w-full bg-slate-800/90 border border-slate-700 text-sm text-white placeholder-slate-400 rounded-lg pl-4 pr-11 py-2 focus:outline-none focus:border-industrial-orange focus:ring-1 focus:ring-industrial-orange"
            />
            <button
              type="submit"
              aria-label="Search parts"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 bg-industrial-orange hover:bg-industrial-orangeHover text-white rounded-md transition-colors"
            >
              <Search className="h-4 w-4" />
            </button>
          </form>

          {/* Desktop Nav Links & Actions */}
          <nav className="hidden md:flex items-center gap-6">
            <NavLink to="/" className={navLinkClass} end>
              Home
            </NavLink>
            <NavLink to="/catalog" className={navLinkClass}>
              Catalog
            </NavLink>
            {user && (
              <NavLink to="/orders" className={navLinkClass}>
                My Orders
              </NavLink>
            )}
            {isAdmin && (
              <NavLink
                to="/admin"
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 text-sm font-semibold px-3 py-1.5 rounded-lg border transition-colors ${
                    isActive
                      ? 'bg-industrial-orange text-white border-industrial-orange'
                      : 'border-amber-500/40 text-amber-300 hover:bg-amber-500/10'
                  }`
                }
              >
                <ShieldCheck className="h-4 w-4" />
                Admin
              </NavLink>
            )}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-3">
            <Link
              to="/cart"
              className="relative inline-flex items-center gap-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors"
            >
              <ShoppingCart className="h-4 w-4 text-industrial-orange" />
              <span className="hidden sm:inline">Cart</span>
              {itemCount > 0 && (
                <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 text-xs font-bold bg-industrial-orange text-white rounded-full">
                  {itemCount}
                </span>
              )}
            </Link>

            {user ? (
              <div className="hidden md:flex items-center gap-2 pl-2 border-l border-slate-700">
                <div className="text-right leading-tight">
                  <div className="text-xs font-semibold text-white">{user.name}</div>
                  <div className="text-[11px] uppercase tracking-wider text-slate-400">
                    {user.role}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Log out"
                  className="p-2 rounded-lg bg-slate-800 hover:bg-red-900/60 text-slate-300 hover:text-white border border-slate-700 transition-colors"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="hidden md:flex items-center gap-2">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-200 hover:text-white px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors"
                >
                  <User className="h-4 w-4" />
                  Login
                </Link>
                <Link
                  to="/register"
                  className="text-sm font-semibold bg-industrial-orange hover:bg-industrial-orangeHover text-white px-4 py-2 rounded-lg transition-colors shadow-sm"
                >
                  Register
                </Link>
              </div>
            )}

            {/* Mobile menu toggle */}
            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              className="md:hidden p-2 rounded-lg bg-slate-800 text-slate-200 hover:text-white"
              aria-label="Toggle Menu"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-slate-900 border-t border-slate-800 px-4 py-4 space-y-3">
          <form onSubmit={handleSearch} className="relative">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search part, SKU, OEM #..."
              className="w-full bg-slate-800 border border-slate-700 text-sm text-white rounded-lg pl-3 pr-10 py-2"
            />
            <button
              type="submit"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 bg-industrial-orange rounded-md"
            >
              <Search className="h-4 w-4 text-white" />
            </button>
          </form>

          <div className="flex flex-col gap-2 pt-1">
            <Link
              to="/"
              onClick={() => setMobileOpen(false)}
              className="px-3 py-2 rounded-lg hover:bg-slate-800 text-sm font-medium"
            >
              Home
            </Link>
            <Link
              to="/catalog"
              onClick={() => setMobileOpen(false)}
              className="px-3 py-2 rounded-lg hover:bg-slate-800 text-sm font-medium"
            >
              Catalog
            </Link>
            {user && (
              <Link
                to="/orders"
                onClick={() => setMobileOpen(false)}
                className="px-3 py-2 rounded-lg hover:bg-slate-800 text-sm font-medium flex items-center gap-2"
              >
                <Package className="h-4 w-4 text-industrial-orange" />
                My Orders
              </Link>
            )}
            {isAdmin && (
              <Link
                to="/admin"
                onClick={() => setMobileOpen(false)}
                className="px-3 py-2 rounded-lg bg-amber-500/10 text-amber-300 text-sm font-semibold flex items-center gap-2"
              >
                <ShieldCheck className="h-4 w-4" />
                Admin Dashboard
              </Link>
            )}
            {user ? (
              <button
                type="button"
                onClick={handleLogout}
                className="px-3 py-2 rounded-lg bg-red-950/60 text-red-200 text-sm font-semibold text-left flex items-center gap-2"
              >
                <LogOut className="h-4 w-4" />
                Log Out ({user.name})
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-2 pt-2">
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="text-center py-2 rounded-lg border border-slate-700 text-sm font-semibold"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="text-center py-2 rounded-lg bg-industrial-orange text-sm font-semibold text-white"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
