import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  MapPin,
  CreditCard,
  CheckCircle2,
  Package,
  Mail,
  ArrowRight,
  Truck,
} from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import PaymentModal from '../components/PaymentModal';
import { formatINR } from '../utils/formatters';

export default function CheckoutPage() {
  const { user } = useAuth();
  const { items, subtotal, taxAmount, shippingCost, totalAmount, clearCart, refreshCart } = useCart();
  const { showToast } = useToast();

  const [shipping, setShipping] = useState({
    fullName: user?.name || '',
    phone: user?.phone || '',
    line1: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'India',
  });
  const [sameAsShipping, setSameAsShipping] = useState(true);
  const [billing, setBilling] = useState({
    fullName: user?.name || '',
    phone: user?.phone || '',
    line1: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'India',
  });

  const [paymentOpen, setPaymentOpen] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState(null);
  const [emailInfo, setEmailInfo] = useState(null);

  useEffect(() => {
    if (!confirmedOrder) {
      refreshCart();
    }
  }, [confirmedOrder, refreshCart]);

  if (items.length === 0 && !confirmedOrder) {
    return <Navigate to="/cart" replace />;
  }

  const handleContinueToPayment = (e) => {
    e.preventDefault();
    const required = ['fullName', 'phone', 'line1', 'city', 'state', 'postalCode'];
    for (const key of required) {
      if (!String(shipping[key] || '').trim()) {
        showToast('Please complete all required shipping address fields.', 'error');
        return;
      }
      if (!sameAsShipping && !String(billing[key] || '').trim()) {
        showToast('Please complete all required billing address fields.', 'error');
        return;
      }
    }
    setPaymentOpen(true);
  };

  const handlePaymentConfirmed = async ({ paymentMethod, paymentRef }) => {
    try {
      const res = await api.post('/orders', {
        shippingAddress: shipping,
        billingAddress: sameAsShipping ? shipping : billing,
        paymentMethod,
        paymentRef,
      });

      setConfirmedOrder(res.data.order);
      setEmailInfo(res.data.emailReceipt);
      setPaymentOpen(false);
      await clearCart();
      showToast(`Order confirmed! Tracking: ${res.data.order.tracking_code}`);
    } catch (err) {
      const status = err.response?.status;
      const serverMsg = err.response?.data?.error;
      // Resync React cart state with PostgreSQL so header badge & checkout never show stale items
      await refreshCart();
      if (status === 400 && serverMsg === 'Your cart is empty.') {
        setPaymentOpen(false);
        const friendly = 'Your cart is empty. If your previous payment completed, check My Orders.';
        showToast(friendly, 'info', 5000);
        return;
      }
      const msg = serverMsg || err.message || 'Order placement failed.';
      showToast(msg, 'error');
      throw new Error(msg);
    }
  };

  if (confirmedOrder) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-lg overflow-hidden">
          <div className="bg-industrial-dark text-white p-8 text-center space-y-3">
            <div className="h-14 w-14 mx-auto rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl">
              Order Confirmed!
            </h1>
            <p className="text-slate-300 text-sm">
              Your automotive parts are queued for dispatch. Stock has been reserved atomically.
            </p>
            <div className="inline-flex items-center gap-2 bg-slate-800 border border-slate-700 px-4 py-2 rounded-xl text-sm">
              <Truck className="h-4 w-4 text-industrial-orange" />
              <span>Tracking Code:</span>
              <strong className="font-mono text-industrial-orange text-base">
                {confirmedOrder.tracking_code}
              </strong>
            </div>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            {emailInfo && (
              <div className="flex items-start gap-3 bg-orange-50 border border-orange-200 rounded-xl p-4 text-xs sm:text-sm text-slate-700">
                <Mail className="h-5 w-5 text-industrial-orange shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-slate-900">
                    Order Confirmation Email Receipt Triggered
                  </div>
                  <p className="text-slate-600 mt-0.5">
                    Sent via <span className="font-mono">{emailInfo.mode}</span> to{' '}
                    <strong>{user?.email}</strong>.
                    {emailInfo.previewUrl && (
                      <>
                        {' '}
                        <a
                          href={emailInfo.previewUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-industrial-orange font-bold underline"
                        >
                          Open Ethereal Email Preview
                        </a>
                      </>
                    )}
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
                <div className="text-xs font-bold uppercase text-slate-500 mb-1">
                  Shipping To
                </div>
                <div className="font-semibold text-slate-900">
                  {confirmedOrder.shipping_address.fullName}
                </div>
                <div className="text-slate-600">
                  {confirmedOrder.shipping_address.line1}, {confirmedOrder.shipping_address.city},{' '}
                  {confirmedOrder.shipping_address.state} - {confirmedOrder.shipping_address.postalCode}
                </div>
                <div className="text-slate-500 text-xs mt-1">
                  Phone: {confirmedOrder.shipping_address.phone}
                </div>
              </div>

              <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
                <div className="text-xs font-bold uppercase text-slate-500 mb-1">
                  Payment Details
                </div>
                <div className="font-semibold text-slate-900">
                  {confirmedOrder.payment_method} ({confirmedOrder.payment_status})
                </div>
                <div className="font-mono text-xs text-slate-600 mt-1">
                  Ref: {confirmedOrder.payment_ref}
                </div>
                <div className="font-bold text-industrial-orange text-lg mt-2">
                  Total Paid: {formatINR(confirmedOrder.total_amount)}
                </div>
              </div>
            </div>

            <div className="border-t border-slate-200 pt-4">
              <h3 className="font-display font-bold text-sm uppercase tracking-wider text-slate-500 mb-3">
                Ordered Items
              </h3>
              <div className="space-y-2">
                {confirmedOrder.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between text-sm py-2 border-b border-slate-100"
                  >
                    <div>
                      <span className="font-semibold text-slate-900">{item.product_name}</span>
                      <span className="text-xs text-slate-500 ml-2 font-mono">
                        ({item.product_sku}) × {item.quantity}
                      </span>
                    </div>
                    <span className="font-bold text-slate-900">
                      {formatINR(item.unit_price * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to="/orders"
                className="flex-1 inline-flex items-center justify-center gap-2 bg-industrial-orange hover:bg-industrial-orangeHover text-white font-bold py-3 px-5 rounded-xl transition-colors"
              >
                <Package className="h-4 w-4" />
                View My Orders
              </Link>
              <Link
                to="/catalog"
                className="flex-1 inline-flex items-center justify-center gap-2 border border-slate-300 hover:border-slate-400 text-slate-800 font-bold py-3 px-5 rounded-xl transition-colors"
              >
                Continue Shopping
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900">
        Secure Checkout
      </h1>

      <form onSubmit={handleContinueToPayment} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Address Forms */}
        <div className="lg:col-span-8 space-y-6">
          {/* Shipping Address */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <MapPin className="h-5 w-5 text-industrial-orange" />
              <h2 className="font-display font-bold text-lg text-slate-900">
                Shipping Address
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={shipping.fullName}
                  onChange={(e) => setShipping({ ...shipping, fullName: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-industrial-orange focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Phone Number *
                </label>
                <input
                  type="tel"
                  required
                  value={shipping.phone}
                  onChange={(e) => setShipping({ ...shipping, phone: e.target.value })}
                  placeholder="+91-9876543210"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-industrial-orange focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Street Address / Garage / Landmark *
                </label>
                <input
                  type="text"
                  required
                  value={shipping.line1}
                  onChange={(e) => setShipping({ ...shipping, line1: e.target.value })}
                  placeholder="Plot 42, Industrial Estate, Link Road"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-industrial-orange focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">City *</label>
                <input
                  type="text"
                  required
                  value={shipping.city}
                  onChange={(e) => setShipping({ ...shipping, city: e.target.value })}
                  placeholder="Mumbai"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-industrial-orange focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">State *</label>
                <input
                  type="text"
                  required
                  value={shipping.state}
                  onChange={(e) => setShipping({ ...shipping, state: e.target.value })}
                  placeholder="Maharashtra"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-industrial-orange focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  PIN / Postal Code *
                </label>
                <input
                  type="text"
                  required
                  value={shipping.postalCode}
                  onChange={(e) => setShipping({ ...shipping, postalCode: e.target.value })}
                  placeholder="400053"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-industrial-orange focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Country
                </label>
                <input
                  type="text"
                  value={shipping.country}
                  onChange={(e) => setShipping({ ...shipping, country: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm bg-slate-50 focus:border-industrial-orange focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Billing Address */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <label className="flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={sameAsShipping}
                onChange={(e) => setSameAsShipping(e.target.checked)}
                className="h-4 w-4 accent-industrial-orange rounded"
              />
              <span className="text-sm font-semibold text-slate-800">
                Billing address is the same as shipping address
              </span>
            </label>

            {!sameAsShipping && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Billing Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={billing.fullName}
                    onChange={(e) => setBilling({ ...billing, fullName: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Billing Phone *
                  </label>
                  <input
                    type="tel"
                    required
                    value={billing.phone}
                    onChange={(e) => setBilling({ ...billing, phone: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Billing Street Address *
                  </label>
                  <input
                    type="text"
                    required
                    value={billing.line1}
                    onChange={(e) => setBilling({ ...billing, line1: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">City *</label>
                  <input
                    type="text"
                    required
                    value={billing.city}
                    onChange={(e) => setBilling({ ...billing, city: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">State *</label>
                  <input
                    type="text"
                    required
                    value={billing.state}
                    onChange={(e) => setBilling({ ...billing, state: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Postal Code *
                  </label>
                  <input
                    type="text"
                    required
                    value={billing.postalCode}
                    onChange={(e) => setBilling({ ...billing, postalCode: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Summary & CTA */}
        <div className="lg:col-span-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4 sticky top-24">
            <h2 className="font-display font-bold text-lg text-slate-900">
              Checkout Summary
            </h2>
            <div className="space-y-2 max-h-52 overflow-y-auto pr-1 divide-y divide-slate-100">
              {items.map((item) => (
                <div key={item.product_id} className="pt-2 flex justify-between gap-2 text-xs">
                  <span className="text-slate-700 font-medium line-clamp-1">
                    {item.name} × {item.quantity}
                  </span>
                  <span className="font-bold text-slate-900 shrink-0">
                    {formatINR(item.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-2 text-sm border-t border-b border-slate-100 py-3">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{formatINR(subtotal)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>GST (18%)</span>
                <span>{formatINR(taxAmount)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Shipping</span>
                <span>{shippingCost === 0 ? 'FREE' : formatINR(shippingCost)}</span>
              </div>
            </div>

            <div className="flex justify-between items-baseline">
              <span className="font-bold text-slate-900">Grand Total</span>
              <span className="font-extrabold text-2xl text-industrial-orange">
                {formatINR(totalAmount)}
              </span>
            </div>

            <button
              type="submit"
              className="w-full bg-industrial-orange hover:bg-industrial-orangeHover text-white font-bold py-3.5 rounded-xl flex items-center justify-center gap-2 transition-colors shadow-md"
            >
              <CreditCard className="h-4 w-4" />
              Proceed to Payment
            </button>
          </div>
        </div>
      </form>

      <PaymentModal
        isOpen={paymentOpen}
        totalAmount={totalAmount}
        onClose={() => setPaymentOpen(false)}
        onConfirm={handlePaymentConfirmed}
      />
    </div>
  );
}
