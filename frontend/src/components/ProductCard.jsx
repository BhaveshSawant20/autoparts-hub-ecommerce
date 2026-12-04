import { Link } from 'react-router-dom';
import { ShoppingCart, Star, CheckCircle2, AlertCircle } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { FALLBACK_IMAGE, formatINR } from '../utils/formatters';

export default function ProductCard({ product }) {
  const { addToCart } = useCart();
  const inStock = product.stock > 0;
  const lowStock = product.stock > 0 && product.stock <= 8;
  const discount =
    product.mrp && product.mrp > product.price
      ? Math.round(((product.mrp - product.price) / product.mrp) * 100)
      : 0;

  return (
    <div className="group bg-white rounded-xl border border-slate-200 hover:border-industrial-orange/60 shadow-sm hover:shadow-lg transition-all duration-200 flex flex-col overflow-hidden">
      {/* Image Container */}
      <Link to={`/products/${product.id}`} className="relative h-48 bg-slate-100 overflow-hidden">
        <img
          src={product.image_url || FALLBACK_IMAGE}
          alt={product.name}
          onError={(e) => {
            e.currentTarget.src = FALLBACK_IMAGE;
          }}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          <span className="px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider bg-industrial-dark/90 text-white rounded-md backdrop-blur-sm">
            {product.category}
          </span>
          {discount > 0 && (
            <span className="px-2 py-1 text-[11px] font-bold bg-industrial-orange text-white rounded-md">
              {discount}% OFF
            </span>
          )}
        </div>
      </Link>

      {/* Body */}
      <div className="p-4 flex flex-col flex-1">
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1">
          <span className="font-semibold text-slate-700">{product.brand}</span>
          <span className="font-mono bg-slate-100 px-2 py-0.5 rounded text-[11px]">
            {product.sku}
          </span>
        </div>

        <Link
          to={`/products/${product.id}`}
          className="font-display font-bold text-base text-slate-900 group-hover:text-industrial-orange transition-colors line-clamp-2 mb-2"
        >
          {product.name}
        </Link>

        {/* Rating & Stock */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-1 text-xs">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            <span className="font-semibold text-slate-800">
              {product.avg_rating > 0 ? product.avg_rating.toFixed(1) : 'New'}
            </span>
            {product.review_count > 0 && (
              <span className="text-slate-400">({product.review_count})</span>
            )}
          </div>

          {inStock ? (
            <span
              className={`inline-flex items-center gap-1 text-xs font-medium ${
                lowStock ? 'text-amber-600' : 'text-emerald-600'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {lowStock ? `Only ${product.stock} left` : 'In Stock'}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-red-600">
              <AlertCircle className="h-3.5 w-3.5" />
              Out of Stock
            </span>
          )}
        </div>

        {/* Fitment preview pills */}
        {Array.isArray(product.fitments) && product.fitments.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-4">
            {product.fitments.slice(0, 2).map((f, idx) => (
              <span
                key={`${f.make}-${f.model}-${idx}`}
                className="text-[11px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded border border-slate-200"
              >
                {f.make} {f.model}
              </span>
            ))}
            {product.fitments.length > 2 && (
              <span className="text-[11px] text-slate-400 px-1 py-0.5">
                +{product.fitments.length - 2} more
              </span>
            )}
          </div>
        )}

        {/* Footer price + CTA */}
        <div className="mt-auto pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <div>
            <div className="text-lg font-extrabold text-slate-900">
              {formatINR(product.price)}
            </div>
            {product.mrp && product.mrp > product.price && (
              <div className="text-xs text-slate-400 line-through">
                {formatINR(product.mrp)}
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={!inStock}
            onClick={() => addToCart(product, 1)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold uppercase tracking-wide bg-industrial-orange hover:bg-industrial-orangeHover disabled:bg-slate-200 disabled:text-slate-400 text-white transition-colors shadow-sm"
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            {inStock ? 'Add' : 'Sold Out'}
          </button>
        </div>
      </div>
    </div>
  );
}
