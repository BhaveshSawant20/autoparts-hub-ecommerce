import { useState } from 'react';
import {
  CreditCard,
  Smartphone,
  Building2,
  Lock,
  X,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { formatINR } from '../utils/formatters';

export default function PaymentModal({ isOpen, totalAmount, onClose, onConfirm }) {
  const [method, setMethod] = useState('Card');
  const [cardNumber, setCardNumber] = useState('4532 •••• •••• 8842');
  const [expiry, setExpiry] = useState('08/29');
  const [cvv, setCvv] = useState('424');
  const [upiId, setUpiId] = useState('bhavesh@okicici');
  const [bankName, setBankName] = useState('HDFC Bank');
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handlePay = async (e) => {
    e.preventDefault();
    setError('');

    if (method === 'Card' && (!cardNumber.trim() || !expiry.trim() || cvv.trim().length < 3)) {
      setError('Please enter valid test card details.');
      return;
    }
    if (method === 'UPI' && !upiId.includes('@')) {
      setError('Please enter a valid UPI ID (e.g., name@okaxis).');
      return;
    }

    setProcessing(true);
    try {
      await new Promise((r) => setTimeout(r, 900));
      const paymentRef = `TEST-${method.toUpperCase()}-${Math.floor(100000 + Math.random() * 900000)}`;
      await onConfirm({ paymentMethod: method, paymentRef });
    } catch (err) {
      setError(err.message || 'Payment confirmation failed.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="bg-industrial-dark text-white px-6 py-4 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-industrial-orange">
              <Lock className="h-3.5 w-3.5" />
              Test-Mode Payment Gateway
            </div>
            <h3 className="font-display font-bold text-lg mt-0.5">
              Pay {formatINR(totalAmount)}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={processing}
            className="text-slate-400 hover:text-white p-1"
            aria-label="Close payment modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handlePay} className="p-6 space-y-5">
          {/* Payment Method Tabs */}
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'Card', label: 'Card', icon: CreditCard },
              { id: 'UPI', label: 'UPI', icon: Smartphone },
              { id: 'NetBanking', label: 'NetBanking', icon: Building2 },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = method === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setMethod(tab.id);
                    setError('');
                  }}
                  className={`flex flex-col items-center gap-1 py-2.5 px-2 rounded-xl border text-xs font-semibold transition-all ${
                    active
                      ? 'border-industrial-orange bg-orange-50 text-industrial-orange'
                      : 'border-slate-200 text-slate-600 hover:border-slate-300'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {method === 'Card' && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Card Number (Test Mode)
                </label>
                <input
                  type="text"
                  value={cardNumber}
                  onChange={(e) => setCardNumber(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-industrial-orange focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Expiry (MM/YY)
                  </label>
                  <input
                    type="text"
                    value={expiry}
                    onChange={(e) => setExpiry(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-industrial-orange focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    CVV
                  </label>
                  <input
                    type="password"
                    value={cvv}
                    onChange={(e) => setCvv(e.target.value)}
                    maxLength={4}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-industrial-orange focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {method === 'UPI' && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-600">
                UPI ID / VPA
              </label>
              <input
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="yourname@okicici"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-industrial-orange focus:outline-none"
              />
              <p className="text-xs text-slate-500">
                Instant UPI test approval simulated — no real funds are debited.
              </p>
            </div>
          )}

          {method === 'NetBanking' && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-600">
                Select Bank
              </label>
              <select
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-industrial-orange focus:outline-none"
              >
                <option>HDFC Bank</option>
                <option>ICICI Bank</option>
                <option>State Bank of India</option>
                <option>Axis Bank</option>
                <option>Kotak Mahindra Bank</option>
              </select>
              <p className="text-xs text-slate-500">
                Simulated NetBanking handshake for instant order confirmation.
              </p>
            </div>
          )}

          {error && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={processing}
            className="w-full bg-industrial-orange hover:bg-industrial-orangeHover disabled:opacity-60 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 transition-colors shadow-md"
          >
            {processing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Authorizing Payment...
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" />
                Confirm &amp; Pay {formatINR(totalAmount)}
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
