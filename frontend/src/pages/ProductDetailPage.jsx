import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ShoppingCart,
  Star,
  CheckCircle2,
  AlertCircle,
  Shield,
  Car,
  ArrowLeft,
  BadgeCheck,
  Loader2,
} from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import ProductCard from '../components/ProductCard';
import { FALLBACK_IMAGE, formatDate, formatINR } from '../utils/formatters';

export default function ProductDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { addToCart } = useCart();
  const { showToast } = useToast();

  const [product, setProduct] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [related, setRelated] = useState([]);
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);

  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadProductData = useCallback(async () => {
    setLoading(true);
    try {
      const [detailRes, relatedRes] = await Promise.all([
        api.get(`/products/${id}`),
        api.get(`/products/${id}/related`),
      ]);
      setProduct(detailRes.data.product);
      setReviews(detailRes.data.reviews || []);
      setRelated(relatedRes.data.related || []);
      setQty(1);
    } catch (err) {
      console.error('Product detail error:', err);
      setProduct(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadProductData();
  }, [loadProductData]);

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!reviewComment.trim()) {
      showToast('Please write a review comment.', 'error');
      return;
    }
    setSubmittingReview(true);
    try {
      await api.post(`/products/${id}/reviews`, {
        rating,
        title: reviewTitle,
        comment: reviewComment,
      });
      showToast('Your review has been published.');
      setReviewTitle('');
      setReviewComment('');
      await loadProductData();
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not submit review.', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-industrial-orange" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h2 className="font-display font-bold text-2xl text-slate-900">Part Not Found</h2>
        <Link
          to="/catalog"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-industrial-orange text-white rounded-lg font-bold"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Catalog
        </Link>
      </div>
    );
  }

  const specEntries = Object.entries(product.specs || {});
  const inStock = product.stock > 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-12">
      <Link
        to="/catalog"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-industrial-orange"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Catalog
      </Link>

      {/* Main Product Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm">
        <div className="lg:col-span-5">
          <div className="rounded-xl overflow-hidden bg-slate-100 border border-slate-200 aspect-[4/3]">
            <img
              src={product.image_url || FALLBACK_IMAGE}
              alt={product.name}
              onError={(e) => {
                e.currentTarget.src = FALLBACK_IMAGE;
              }}
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        <div className="lg:col-span-7 flex flex-col space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-md bg-industrial-dark text-white text-xs font-bold uppercase tracking-wider">
              {product.category}
            </span>
            <span className="px-3 py-1 rounded-md bg-slate-100 text-slate-700 text-xs font-mono font-semibold">
              SKU: {product.sku}
            </span>
            {product.oem_number && (
              <span className="px-3 py-1 rounded-md bg-orange-50 text-industrial-orange text-xs font-mono font-semibold border border-orange-200">
                OEM #: {product.oem_number}
              </span>
            )}
          </div>

          <div>
            <div className="text-sm font-bold text-slate-500 uppercase tracking-wide">
              {product.brand}
            </div>
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-slate-900 mt-1">
              {product.name}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-1.5">
              <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
              <span className="font-bold text-slate-900">
                {product.avg_rating > 0 ? product.avg_rating.toFixed(1) : 'No ratings yet'}
              </span>
              <span className="text-sm text-slate-500">
                ({reviews.length} review{reviews.length === 1 ? '' : 's'})
              </span>
            </div>

            {inStock ? (
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-600">
                <CheckCircle2 className="h-4 w-4" />
                In Stock ({product.stock} units ready to ship)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-600">
                <AlertCircle className="h-4 w-4" />
                Currently Out of Stock
              </span>
            )}
          </div>

          <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
            {product.description}
          </p>

          <div className="flex items-baseline gap-3 pt-1">
            <span className="text-3xl font-extrabold text-slate-900">
              {formatINR(product.price)}
            </span>
            {product.mrp && product.mrp > product.price && (
              <span className="text-base text-slate-400 line-through">
                {formatINR(product.mrp)}
              </span>
            )}
            <span className="text-xs text-slate-500">+ 18% GST calculated at checkout</span>
          </div>

          {/* Quantity + Add to Cart */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <div className="inline-flex items-center border border-slate-300 rounded-xl bg-slate-50">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="px-3.5 py-2.5 text-slate-700 font-bold hover:text-industrial-orange"
              >
                −
              </button>
              <span className="px-4 py-2.5 text-sm font-bold text-slate-900">{qty}</span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(product.stock || 1, q + 1))}
                className="px-3.5 py-2.5 text-slate-700 font-bold hover:text-industrial-orange"
              >
                +
              </button>
            </div>

            <button
              type="button"
              disabled={!inStock}
              onClick={() => addToCart(product, qty)}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-8 py-3 rounded-xl bg-industrial-orange hover:bg-industrial-orangeHover disabled:bg-slate-300 text-white font-bold transition-colors shadow-md"
            >
              <ShoppingCart className="h-4 w-4" />
              {inStock ? 'Add to Cart' : 'Out of Stock'}
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500 pt-2 border-t border-slate-100">
            <Shield className="h-4 w-4 text-industrial-orange" />
            <span>Warranty: {product.warranty}</span>
          </div>
        </div>
      </div>

      {/* Specifications & OEM Vehicle Fitment Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Technical Specifications */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h2 className="font-display font-bold text-lg text-slate-900 mb-4">
            Technical Specifications
          </h2>
          {specEntries.length === 0 ? (
            <p className="text-sm text-slate-500">Standard OEM specification.</p>
          ) : (
            <dl className="divide-y divide-slate-100">
              {specEntries.map(([key, val]) => (
                <div key={key} className="py-2.5 flex items-center justify-between gap-4 text-sm">
                  <dt className="font-medium text-slate-500">{key}</dt>
                  <dd className="font-semibold text-slate-900 text-right">{String(val)}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>

        {/* OEM Vehicle Fitment Matrix */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <Car className="h-5 w-5 text-industrial-orange" />
            <h2 className="font-display font-bold text-lg text-slate-900">
              Verified Vehicle Fitment
            </h2>
          </div>
          {Array.isArray(product.fitments) && product.fitments.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-2 rounded-l-lg">Make</th>
                    <th className="px-3 py-2">Model</th>
                    <th className="px-3 py-2 rounded-r-lg">Model Years</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {product.fitments.map((f, idx) => (
                    <tr key={`${f.make}-${f.model}-${idx}`}>
                      <td className="px-3 py-2.5 font-semibold text-slate-800">{f.make}</td>
                      <td className="px-3 py-2.5 text-slate-600">{f.model}</td>
                      <td className="px-3 py-2.5 font-mono text-xs text-slate-600">
                        {f.year_from} – {f.year_to}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-slate-500">Universal fitment across standard passenger vehicles.</p>
          )}
        </div>
      </div>

      {/* Verified Buyer Ratings & Reviews */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display font-bold text-xl text-slate-900">
              Customer Ratings &amp; Reviews
            </h2>
            <p className="text-sm text-slate-500">
              Real fitment feedback from motorists and workshop technicians
            </p>
          </div>
          <div className="flex items-center gap-2 bg-slate-50 px-4 py-2 rounded-xl border border-slate-200">
            <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
            <span className="font-extrabold text-lg text-slate-900">
              {product.avg_rating > 0 ? product.avg_rating.toFixed(1) : '—'}
            </span>
            <span className="text-xs text-slate-500">/ 5.0</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Review Form */}
          <div className="lg:col-span-5">
            {user ? (
              <form
                onSubmit={handleReviewSubmit}
                className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4"
              >
                <h3 className="font-display font-bold text-base text-slate-900">
                  Write a Review
                </h3>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Rating
                  </label>
                  <div className="flex gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRating(star)}
                        className="p-1"
                        aria-label={`Rate ${star} stars`}
                      >
                        <Star
                          className={`h-6 w-6 ${
                            star <= rating
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-slate-300'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Headline (optional)
                  </label>
                  <input
                    type="text"
                    value={reviewTitle}
                    onChange={(e) => setReviewTitle(e.target.value)}
                    placeholder="e.g., Exact OEM fit on Swift ZXi"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-industrial-orange focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Your Experience
                  </label>
                  <textarea
                    rows={3}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Share installation quality, durability, and vehicle model..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-industrial-orange focus:outline-none"
                    required
                  />
                </div>
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="w-full bg-industrial-dark hover:bg-slate-800 text-white font-bold text-sm py-2.5 rounded-lg transition-colors"
                >
                  {submittingReview ? 'Submitting...' : 'Publish Review'}
                </button>
              </form>
            ) : (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 text-sm text-slate-600 space-y-3">
                <p>Sign in to share your installation review and rating for this part.</p>
                <Link
                  to="/login"
                  className="inline-block px-4 py-2 rounded-lg bg-industrial-orange text-white font-bold text-xs"
                >
                  Login to Review
                </Link>
              </div>
            )}
          </div>

          {/* Reviews List */}
          <div className="lg:col-span-7 space-y-4">
            {reviews.length === 0 ? (
              <p className="text-sm text-slate-500">
                No reviews yet. Be the first verified driver to review this part!
              </p>
            ) : (
              reviews.map((r) => (
                <div
                  key={r.id}
                  className="border border-slate-200 rounded-xl p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-900">{r.user_name}</span>
                      {r.verified_purchase && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                          <BadgeCheck className="h-3.5 w-3.5" />
                          Verified Buyer
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-slate-400">{formatDate(r.created_at)}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={`h-3.5 w-3.5 ${
                          s <= r.rating
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-200'
                        }`}
                      />
                    ))}
                    {r.title && (
                      <span className="ml-2 font-semibold text-sm text-slate-800">
                        {r.title}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-600">{r.comment}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Related & Alternate Parts */}
      {related.length > 0 && (
        <section className="space-y-5">
          <div>
            <h2 className="font-display font-bold text-2xl text-slate-900">
              Related &amp; Alternate Parts
            </h2>
            <p className="text-sm text-slate-500">
              Compatible alternatives and companion maintenance components
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
