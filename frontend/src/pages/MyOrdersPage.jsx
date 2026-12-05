import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Package, Truck, CheckCircle2, Clock, XCircle, Loader2 } from 'lucide-react';
import api from '../api/axios';
import { useToast } from '../context/ToastContext';
import { FALLBACK_IMAGE, formatDate, formatINR } from '../utils/formatters';

const STATUS_STEPS = ['Processing', 'Shipped', 'Delivered'];

function StatusBadge({ status }) {
  const styles =
    status === 'Delivered'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : status === 'Shipped'
      ? 'bg-blue-50 text-blue-700 border-blue-200'
      : status === 'Cancelled'
      ? 'bg-red-50 text-red-700 border-red-200'
      : 'bg-amber-50 text-amber-700 border-amber-200';

  const Icon =
    status === 'Delivered'
      ? CheckCircle2
      : status === 'Shipped'
      ? Truck
      : status === 'Cancelled'
      ? XCircle
      : Clock;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${styles}`}
    >
      <Icon className="h-3.5 w-3.5" />
      {status}
    </span>
  );
}

export default function MyOrdersPage() {
  const { showToast } = useToast();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState(null);

  useEffect(() => {
    api
      .get('/orders/my')
      .then((res) => setOrders(res.data.orders || []))
      .catch((err) => console.error('Failed to load orders:', err))
      .finally(() => setLoading(false));
  }, []);

  const handleCancelOrder = async (order) => {
    if (
      !window.confirm(
        `Cancel Order #${order.id} (${order.tracking_code})? Items will be returned to stock and payment refunded.`
      )
    ) {
      return;
    }

    setCancellingId(order.id);
    try {
      const res = await api.post(`/orders/${order.id}/cancel`);
      setOrders((prev) =>
        prev.map((o) =>
          o.id === order.id
            ? {
                ...o,
                status: res.data.order.status,
                payment_status: res.data.order.payment_status,
              }
            : o
        )
      );
      showToast(
        `Order #${order.id} cancelled — Refund request submitted for Admin approval.`,
        'info'
      );
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not cancel order.', 'error');
    } finally {
      setCancellingId(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-industrial-orange" />
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900">
            My Orders
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Track shipment codes, payment receipts, and delivery milestones
          </p>
        </div>
        <Link
          to="/catalog"
          className="px-4 py-2 rounded-lg bg-industrial-dark text-white text-sm font-semibold hover:bg-slate-800"
        >
          Order More Parts
        </Link>
      </div>

      {orders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
          <Package className="h-12 w-12 text-slate-400 mx-auto" />
          <h2 className="font-display font-bold text-lg text-slate-900">
            No orders placed yet
          </h2>
          <p className="text-sm text-slate-500">
            Once you complete a checkout, your tracking code and order summary will appear here.
          </p>
          <Link
            to="/catalog"
            className="inline-block px-5 py-2.5 rounded-lg bg-industrial-orange text-white text-sm font-bold"
          >
            Explore Parts Catalog
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {orders.map((order) => {
            const currentStepIdx = STATUS_STEPS.indexOf(order.status);

            return (
              <div
                key={order.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
              >
                {/* Header */}
                <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-6 text-sm">
                    <div>
                      <span className="text-xs text-slate-500 block">Order ID</span>
                      <span className="font-bold text-slate-900">#{order.id}</span>
                    </div>
                    <div>
                      <span className="text-xs text-slate-500 block">Placed On</span>
                      <span className="font-semibold text-slate-800">
                        {formatDate(order.created_at)}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs text-slate-500 block">Tracking Code</span>
                      <span className="font-mono font-bold text-industrial-orange">
                        {order.tracking_code}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs text-slate-500 block">Payment</span>
                      <span className="font-semibold text-slate-800">
                        {order.payment_method} • {order.payment_status}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <StatusBadge status={order.status} />
                    {order.status === 'Processing' && (
                      <button
                        type="button"
                        disabled={cancellingId === order.id}
                        onClick={() => handleCancelOrder(order)}
                        className="px-3 py-1.5 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-xs font-bold text-red-600 disabled:opacity-50 transition-colors"
                      >
                        {cancellingId === order.id ? 'Cancelling...' : 'Cancel Order'}
                      </button>
                    )}
                    <div className="text-right">
                      <span className="text-xs text-slate-500 block">Total</span>
                      <span className="font-extrabold text-lg text-slate-900">
                        {formatINR(order.total_amount)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Delivery Progress Bar */}
                <div className="px-6 pt-5 pb-2">
                  {order.status === 'Cancelled' ? (
                    order.payment_status === 'Refunded' ? (
                      <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs font-semibold text-red-700 flex flex-wrap items-center justify-between gap-2">
                        <span className="flex items-center gap-2">
                          <XCircle className="h-4 w-4 shrink-0" />
                          Order Cancelled — Stock restored &amp; Refund Successful ({formatINR(order.total_amount)} refunded via {order.payment_method}).
                        </span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Refund Successful
                        </span>
                      </div>
                    ) : (
                      <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-xs font-semibold text-amber-800 flex flex-wrap items-center justify-between gap-2">
                        <span className="flex items-center gap-2">
                          <Clock className="h-4 w-4 shrink-0 text-amber-600" />
                          Order Cancelled — Stock restored. Refund is pending admin approval ({formatINR(order.total_amount)}).
                        </span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 font-bold">
                          <Clock className="h-3.5 w-3.5" />
                          Refund Pending
                        </span>
                      </div>
                    )
                  ) : (
                    <div className="grid grid-cols-3 gap-2">
                      {STATUS_STEPS.map((step, idx) => {
                        const active = idx <= currentStepIdx;
                        return (
                          <div key={step} className="space-y-1.5">
                            <div
                              className={`h-1.5 rounded-full ${
                                active ? 'bg-industrial-orange' : 'bg-slate-200'
                              }`}
                            />
                            <div
                              className={`text-xs font-semibold ${
                                active ? 'text-slate-900' : 'text-slate-400'
                              }`}
                            >
                              {step}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Items */}
                <div className="p-6 divide-y divide-slate-100">
                  {order.items.map((item) => (
                    <div
                      key={item.id}
                      className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <img
                          src={item.product_image || FALLBACK_IMAGE}
                          alt={item.product_name}
                          onError={(e) => {
                            e.currentTarget.src = FALLBACK_IMAGE;
                          }}
                          className="h-14 w-14 rounded-lg object-cover bg-slate-100 border border-slate-200 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-slate-900 truncate">
                            {item.product_name}
                          </div>
                          <div className="text-xs text-slate-500 font-mono">
                            SKU: {item.product_sku} • Qty: {item.quantity}
                          </div>
                        </div>
                      </div>
                      <div className="text-sm font-bold text-slate-900 shrink-0">
                        {formatINR(item.unit_price * item.quantity)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
