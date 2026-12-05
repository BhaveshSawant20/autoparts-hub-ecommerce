import { useCallback, useEffect, useState } from 'react';
import {
  IndianRupee,
  ShoppingBag,
  AlertTriangle,
  Boxes,
  Plus,
  Pencil,
  Trash2,
  X,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import api from '../api/axios';
import { useToast } from '../context/ToastContext';
import { CATEGORIES, FALLBACK_IMAGE, formatDate, formatINR } from '../utils/formatters';

const EMPTY_FORM = {
  sku: '',
  oem_number: '',
  name: '',
  brand: '',
  category: 'Brake Pads',
  description: '',
  price: '',
  mrp: '',
  stock: '',
  image_url: '',
  warranty: '12 Months Manufacturer Warranty',
  is_featured: false,
  fitmentMake: 'Maruti Suzuki',
  fitmentModel: 'Swift',
  fitmentYearFrom: '2018',
  fitmentYearTo: '2026',
};

export default function AdminDashboardPage() {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState('inventory');
  const [stats, setStats] = useState(null);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    try {
      const [statsRes, prodRes, ordRes] = await Promise.all([
        api.get('/admin/stats'),
        api.get('/admin/products'),
        api.get('/admin/orders'),
      ]);
      setStats(statsRes.data);
      setProducts(prodRes.data.products || []);
      setOrders(ordRes.data.orders || []);
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to load admin data.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const openAddModal = () => {
    setEditingProduct(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (product) => {
    const firstFitment = Array.isArray(product.fitments) && product.fitments[0];
    setEditingProduct(product);
    setForm({
      sku: product.sku || '',
      oem_number: product.oem_number || '',
      name: product.name || '',
      brand: product.brand || '',
      category: product.category || 'Brake Pads',
      description: product.description || '',
      price: String(product.price ?? ''),
      mrp: product.mrp ? String(product.mrp) : '',
      stock: String(product.stock ?? ''),
      image_url: product.image_url || '',
      warranty: product.warranty || '12 Months Manufacturer Warranty',
      is_featured: Boolean(product.is_featured),
      fitmentMake: firstFitment?.make || '',
      fitmentModel: firstFitment?.model || '',
      fitmentYearFrom: firstFitment?.year_from ? String(firstFitment.year_from) : '2018',
      fitmentYearTo: firstFitment?.year_to ? String(firstFitment.year_to) : '2026',
    });
    setModalOpen(true);
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    setSaving(true);

    const payload = {
      sku: form.sku,
      oem_number: form.oem_number,
      name: form.name,
      brand: form.brand,
      category: form.category,
      description: form.description,
      price: Number(form.price),
      mrp: form.mrp ? Number(form.mrp) : null,
      stock: Number(form.stock),
      image_url: form.image_url,
      warranty: form.warranty,
      is_featured: form.is_featured,
      fitments:
        form.fitmentMake && form.fitmentModel
          ? [
              {
                make: form.fitmentMake,
                model: form.fitmentModel,
                year_from: Number(form.fitmentYearFrom) || 2015,
                year_to: Number(form.fitmentYearTo) || 2026,
              },
            ]
          : editingProduct?.fitments || [],
    };

    try {
      if (editingProduct) {
        await api.put(`/admin/products/${editingProduct.id}`, payload);
        showToast(`Updated ${form.name}`);
      } else {
        await api.post('/admin/products', payload);
        showToast(`Added ${form.name} to catalog`);
      }
      setModalOpen(false);
      await fetchDashboardData();
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not save product.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProduct = async (product) => {
    if (!window.confirm(`Delete "${product.name}" (${product.sku}) from catalog?`)) return;
    try {
      await api.delete(`/admin/products/${product.id}`);
      showToast(`Deleted ${product.name}`, 'info');
      await fetchDashboardData();
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to delete product.', 'error');
    }
  };

  const handleOrderStatusChange = async (orderId, nextStatus) => {
    try {
      await api.patch(`/admin/orders/${orderId}/status`, { status: nextStatus });
      showToast(`Order #${orderId} updated to ${nextStatus}`);
      await fetchDashboardData();
    } catch (err) {
      showToast(err.response?.data?.error || 'Status update failed.', 'error');
    }
  };

  const handleApproveRefund = async (ord) => {
    if (
      !window.confirm(
        `Approve & process refund of ${formatINR(ord.total_amount)} for Order #${ord.id}?`
      )
    ) {
      return;
    }
    try {
      await api.post(`/admin/orders/${ord.id}/refund`);
      showToast(`Refund approved for Order #${ord.id}!`);
      await fetchDashboardData();
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to approve refund.', 'error');
    }
  };

  const handleDeleteOrder = async (ord) => {
    if (!window.confirm(`Permanently delete Order #${ord.id} (${ord.tracking_code})?`)) {
      return;
    }
    try {
      await api.delete(`/admin/orders/${ord.id}`);
      showToast(`Deleted Order #${ord.id}`, 'info');
      await fetchDashboardData();
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to delete order.', 'error');
    }
  };

  if (loading && !stats) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-industrial-orange" />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-industrial-orange">
            <ShieldCheck className="h-4 w-4" />
            Admin Operations Console
          </div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 mt-0.5">
            Store &amp; Inventory Dashboard
          </h1>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-2 bg-industrial-orange hover:bg-industrial-orangeHover text-white font-bold px-4 py-2.5 rounded-xl shadow-sm transition-colors text-sm"
        >
          <Plus className="h-4 w-4" />
          Add New Part
        </button>
      </div>

      {/* Overview KPI Cards */}
      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex items-center gap-4">
            <div className="h-12 w-12 rounded-xl bg-orange-50 text-industrial-orange flex items-center justify-center shrink-0">
              <IndianRupee className="h-6 w-6" />
            </div>
            <div>
              <div className="text-xs font-semibold uppercase text-slate-500">
                Total Revenue
              </div>
              <div className="font-display font-extrabold text-2xl text-slate-900">
                {formatINR(stats.totalRevenue)}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex items-center gap-4">
            <div className="h-12 w-12 rounded-xl bg-slate-100 text-slate-800 flex items-center justify-center shrink-0">
              <ShoppingBag className="h-6 w-6" />
            </div>
            <div>
              <div className="text-xs font-semibold uppercase text-slate-500">
                Total Orders
              </div>
              <div className="font-display font-extrabold text-2xl text-slate-900">
                {stats.totalOrders}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex items-center gap-4">
            <div className="h-12 w-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div>
              <div className="text-xs font-semibold uppercase text-slate-500">
                Low Stock Alerts (≤ 8)
              </div>
              <div className="font-display font-extrabold text-2xl text-amber-600">
                {stats.lowStockCount}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex items-center gap-4">
            <div className="h-12 w-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <Boxes className="h-6 w-6" />
            </div>
            <div>
              <div className="text-xs font-semibold uppercase text-slate-500">
                Total Parts ({stats.totalUnits} units)
              </div>
              <div className="font-display font-extrabold text-2xl text-slate-900">
                {stats.totalParts}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Low Stock Alert Strip */}
      {stats && stats.lowStockProducts.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-wrap items-center gap-2 text-xs sm:text-sm text-amber-900">
          <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
          <span className="font-bold">Restock Attention:</span>
          {stats.lowStockProducts.map((p) => (
            <span
              key={p.id}
              className="px-2.5 py-0.5 rounded-full bg-white border border-amber-300 font-medium text-xs"
            >
              {p.sku} ({p.stock} left)
            </span>
          ))}
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab('inventory')}
          className={`px-5 py-3 text-sm font-bold border-b-2 transition-colors ${
            activeTab === 'inventory'
              ? 'border-industrial-orange text-industrial-orange'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          Product Inventory ({products.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('orders')}
          className={`px-5 py-3 text-sm font-bold border-b-2 transition-colors ${
            activeTab === 'orders'
              ? 'border-industrial-orange text-industrial-orange'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          Order Management ({orders.length})
        </button>
      </div>

      {/* Inventory Table */}
      {activeTab === 'inventory' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-industrial-dark text-slate-200 text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3.5">Part</th>
                  <th className="px-4 py-3.5">SKU / OEM</th>
                  <th className="px-4 py-3.5">Category</th>
                  <th className="px-4 py-3.5">Price</th>
                  <th className="px-4 py-3.5">Stock</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={p.image_url || FALLBACK_IMAGE}
                          alt={p.name}
                          onError={(e) => {
                            e.currentTarget.src = FALLBACK_IMAGE;
                          }}
                          className="h-10 w-10 rounded-lg object-cover bg-slate-100 shrink-0"
                        />
                        <div>
                          <div className="font-bold text-slate-900">{p.name}</div>
                          <div className="text-xs text-slate-500">{p.brand}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">
                      <div className="font-semibold text-slate-800">{p.sku}</div>
                      {p.oem_number && (
                        <div className="text-slate-400">OEM: {p.oem_number}</div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2.5 py-1 rounded-md bg-slate-100 text-xs font-semibold text-slate-700">
                        {p.category}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-900">
                      {formatINR(p.price)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                          p.stock === 0
                            ? 'bg-red-100 text-red-700'
                            : p.stock <= 8
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {p.stock} units
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 hover:border-industrial-orange text-xs font-semibold text-slate-700"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteProduct(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 hover:bg-red-50 text-xs font-semibold text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Order Management Table */}
      {activeTab === 'orders' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-industrial-dark text-slate-200 text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3.5">Order / Tracking</th>
                  <th className="px-4 py-3.5">Customer</th>
                  <th className="px-4 py-3.5">Date</th>
                  <th className="px-4 py-3.5">Items</th>
                  <th className="px-4 py-3.5">Total</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">Order #{ord.id}</div>
                      <div className="font-mono text-xs text-industrial-orange font-bold">
                        {ord.tracking_code}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{ord.customer_name}</div>
                      <div className="text-xs text-slate-500">{ord.customer_email}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {formatDate(ord.created_at)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <div>{ord.items.length} line item(s) • {ord.payment_method}</div>
                      <span
                        className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          ord.payment_status === 'Refunded'
                            ? 'bg-emerald-100 text-emerald-700'
                            : ord.payment_status === 'Refund Pending'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {ord.payment_status}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-900">
                      {formatINR(ord.total_amount)}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={ord.status}
                        onChange={(e) => handleOrderStatusChange(ord.id, e.target.value)}
                        aria-label={`Update status for Order ${ord.id}`}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 focus:border-industrial-orange focus:outline-none"
                      >
                        <option value="Processing">Processing</option>
                        <option value="Shipped">Shipped</option>
                        <option value="Delivered">Delivered</option>
                        <option value="Cancelled">Cancelled</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                      {ord.status === 'Cancelled' && ord.payment_status === 'Refund Pending' && (
                        <button
                          type="button"
                          onClick={() => handleApproveRefund(ord)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-bold text-white"
                        >
                          Approve Refund
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteOrder(ord)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 hover:bg-red-50 text-xs font-semibold text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Product Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-200 my-8 overflow-hidden">
            <div className="bg-industrial-dark text-white px-6 py-4 flex items-center justify-between">
              <h2 className="font-display font-bold text-lg">
                {editingProduct ? `Edit Part: ${editingProduct.sku}` : 'Add New Automotive Part'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">SKU *</label>
                  <input
                    type="text"
                    required
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    placeholder="APH-BRK-109"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    OEM Part Number
                  </label>
                  <input
                    type="text"
                    value={form.oem_number}
                    onChange={(e) => setForm({ ...form, oem_number: e.target.value })}
                    placeholder="55810M75J01"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Part Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Brand *</label>
                  <input
                    type="text"
                    required
                    value={form.brand}
                    onChange={(e) => setForm({ ...form, brand: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Category *
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Selling Price (₹) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    MRP (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.mrp}
                    onChange={(e) => setForm({ ...form, mrp: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Stock Quantity *
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Warranty
                  </label>
                  <input
                    type="text"
                    value={form.warranty}
                    onChange={(e) => setForm({ ...form, warranty: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Image URL (Unsplash / CDN)
                  </label>
                  <input
                    type="url"
                    value={form.image_url}
                    onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                    placeholder="https://images.unsplash.com/..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Description *
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                {/* Primary Fitment */}
                <div className="sm:col-span-2 bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
                  <div className="text-xs font-bold uppercase text-slate-600">
                    Primary Vehicle Fitment
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <input
                      type="text"
                      value={form.fitmentMake}
                      onChange={(e) => setForm({ ...form, fitmentMake: e.target.value })}
                      placeholder="Make (e.g. Maruti Suzuki)"
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                    />
                    <input
                      type="text"
                      value={form.fitmentModel}
                      onChange={(e) => setForm({ ...form, fitmentModel: e.target.value })}
                      placeholder="Model (e.g. Swift)"
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                    />
                    <input
                      type="number"
                      value={form.fitmentYearFrom}
                      onChange={(e) => setForm({ ...form, fitmentYearFrom: e.target.value })}
                      placeholder="Year From"
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                    />
                    <input
                      type="number"
                      value={form.fitmentYearTo}
                      onChange={(e) => setForm({ ...form, fitmentYearTo: e.target.value })}
                      placeholder="Year To"
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                    />
                  </div>
                </div>

                <label className="sm:col-span-2 flex items-center gap-2 text-sm font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={form.is_featured}
                    onChange={(e) => setForm({ ...form, is_featured: e.target.checked })}
                    className="h-4 w-4 accent-industrial-orange"
                  />
                  Feature this part on the Home Page
                </label>
              </div>

              <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2 rounded-lg bg-industrial-orange hover:bg-industrial-orangeHover text-white text-sm font-bold"
                >
                  {saving ? 'Saving...' : editingProduct ? 'Update Part' : 'Create Part'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
