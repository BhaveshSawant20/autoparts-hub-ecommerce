import { Link, useNavigate } from 'react-router-dom';
import { Trash2, ShoppingBag, ArrowRight, ShieldCheck } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { FALLBACK_IMAGE, formatINR } from '../utils/formatters';

export default function CartPage() {
  const {
    items,
    subtotal,
    taxAmount,
    shippingCost,
    totalAmount,
    updateQuantity,
    removeFromCart,
  } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();

  if (items.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="h-16 w-16 mx-auto rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
          <ShoppingBag className="h-8 w-8" />
        </div>
        <h1 className="font-display font-bold text-2xl text-slate-900">
          Your AutoParts Cart is Empty
        </h1>
        <p className="text-sm text-slate-500 max-w-md mx-auto">
          Browse our OEM &amp; performance catalog or select your vehicle in the fitment finder to add parts.
        </p>
        <Link
          to="/catalog"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-industrial-orange hover:bg-industrial-orangeHover text-white font-bold text-sm transition-colors"
        >
          Browse Automotive Parts
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900">
        Shopping Cart ({items.reduce((s, i) => s + i.quantity, 0)} items)
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Items */}
        <div className="lg:col-span-8 space-y-4">
          {items.map((item) => (
            <div
              key={item.product_id}
              className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row items-start sm:items-center gap-4 shadow-sm"
            >
              <Link
                to={`/products/${item.product_id}`}
                className="w-full sm:w-24 h-24 rounded-lg overflow-hidden bg-slate-100 shrink-0"
              >
                <img
                  src={item.image_url || FALLBACK_IMAGE}
                  alt={item.name}
                  onError={(e) => {
                    e.currentTarget.src = FALLBACK_IMAGE;
                  }}
                  className="w-full h-full object-cover"
                />
              </Link>

              <div className="flex-1 min-w-0">
                <div className="text-xs text-slate-500 font-mono">
                  {item.brand} • {item.sku}
                </div>
                <Link
                  to={`/products/${item.product_id}`}
                  className="font-display font-bold text-base text-slate-900 hover:text-industrial-orange line-clamp-1"
                >
                  {item.name}
                </Link>
                <div className="text-xs text-emerald-600 font-medium mt-1">
                  {item.stock} available in warehouse
                </div>
              </div>

              <div className="flex items-center justify-between w-full sm:w-auto gap-4">
                <div className="inline-flex items-center border border-slate-300 rounded-lg bg-slate-50">
                  <button
                    type="button"
                    onClick={() => updateQuantity(item.product_id, item.quantity - 1)}
                    className="px-2.5 py-1.5 text-sm font-bold hover:text-industrial-orange"
                  >
                    −
                  </button>
                  <span className="px-3 py-1.5 text-sm font-bold">{item.quantity}</span>
                  <button
                    type="button"
                    onClick={() => updateQuantity(item.product_id, item.quantity + 1)}
                    disabled={item.quantity >= item.stock}
                    className="px-2.5 py-1.5 text-sm font-bold hover:text-industrial-orange disabled:opacity-40"
                  >
                    +
                  </button>
                </div>

                <div className="text-right min-w-[90px]">
                  <div className="font-extrabold text-slate-900">
                    {formatINR(Number(item.price) * item.quantity)}
                  </div>
                  <div className="text-xs text-slate-400">
                    {formatINR(item.price)} each
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => removeFromCart(item.product_id)}
                  className="p-2 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors"
                  aria-label={`Remove ${item.name}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Summary */}
        <div className="lg:col-span-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4 sticky top-24">
            <h2 className="font-display font-bold text-lg text-slate-900">
              Order Summary
            </h2>
            <div className="space-y-2.5 text-sm border-b border-slate-100 pb-4">
              <div className="flex justify-between text-slate-600">
                <span>Parts Subtotal</span>
                <span className="font-semibold text-slate-900">{formatINR(subtotal)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Estimated GST (18%)</span>
                <span className="font-semibold text-slate-900">{formatINR(taxAmount)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Shipping</span>
                <span className="font-semibold text-emerald-600">
                  {shippingCost === 0 ? 'FREE' : formatINR(shippingCost)}
                </span>
              </div>
            </div>

            <div className="flex justify-between items-baseline">
              <span className="font-bold text-slate-900">Total Payable</span>
              <span className="font-extrabold text-2xl text-industrial-orange">
                {formatINR(totalAmount)}
              </span>
            </div>

            {user ? (
              <button
                type="button"
                onClick={() => navigate('/checkout')}
                className="w-full bg-industrial-orange hover:bg-industrial-orangeHover text-white font-bold py-3.5 rounded-xl flex items-center justify-center gap-2 transition-colors shadow-md"
              >
                Proceed to Checkout
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <div className="space-y-2.5">
                <Link
                  to="/login"
                  state={{ from: '/checkout' }}
                  className="w-full bg-industrial-orange hover:bg-industrial-orangeHover text-white font-bold py-3.5 rounded-xl flex items-center justify-center gap-2 transition-colors shadow-md"
                >
                  Login to Checkout
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <p className="text-xs text-slate-500 text-center">
                  Your guest cart will automatically merge into your account on sign in.
                </p>
              </div>
            )}

            <div className="flex items-center gap-2 text-xs text-slate-500 pt-2">
              <ShieldCheck className="h-4 w-4 text-industrial-orange shrink-0" />
              <span>Atomic stock lock &amp; instant tracking number on confirmation.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
