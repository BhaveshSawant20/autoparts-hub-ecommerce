import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../api/axios';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const CartContext = createContext(null);
const GUEST_CART_KEY = 'aph_guest_cart';

function readGuestCart() {
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeGuestCart(items) {
  localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
}

export function CartProvider({ children }) {
  const { user, loading: authLoading } = useAuth();
  const { showToast } = useToast();
  const [items, setItems] = useState(() => readGuestCart());
  const [cartLoading, setCartLoading] = useState(false);

  const syncAuthenticatedCart = useCallback(async () => {
    setCartLoading(true);
    try {
      const guestItems = readGuestCart();
      if (guestItems.length > 0) {
        const res = await api.post('/cart/merge', {
          items: guestItems.map((i) => ({
            productId: i.product_id,
            quantity: i.quantity,
          })),
        });
        localStorage.removeItem(GUEST_CART_KEY);
        setItems(res.data.items || []);
        if (Array.isArray(res.data.adjustments) && res.data.adjustments.length > 0) {
          showToast(res.data.adjustments[0], 'info', 4500);
        } else {
          showToast('Guest cart items merged into your account.', 'info');
        }
      } else {
        const res = await api.get('/cart');
        setItems(res.data.items || []);
      }
    } catch (err) {
      console.error('Cart sync error:', err);
    } finally {
      setCartLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (authLoading) return;
    if (user) {
      syncAuthenticatedCart();
    } else {
      setItems(readGuestCart());
    }
  }, [user, authLoading, syncAuthenticatedCart]);

  const addToCart = async (product, quantity = 1) => {
    if (product.stock <= 0) {
      showToast(`${product.name} is currently out of stock.`, 'error');
      return false;
    }

    if (user) {
      try {
        const res = await api.post('/cart', { productId: product.id, quantity });
        setItems(res.data.items || []);
        showToast(`Added ${product.name} to cart.`);
        return true;
      } catch (err) {
        showToast(err.response?.data?.error || 'Could not add item to cart.', 'error');
        return false;
      }
    }

    // Guest cart (localStorage)
    const existing = readGuestCart();
    const idx = existing.findIndex((item) => item.product_id === product.id);
    const currentQty = idx >= 0 ? existing[idx].quantity : 0;
    const nextQty = currentQty + quantity;

    if (nextQty > product.stock) {
      showToast(`Only ${product.stock} unit(s) available in stock.`, 'error');
      return false;
    }

    const updated = [...existing];
    if (idx >= 0) {
      updated[idx] = { ...updated[idx], quantity: nextQty, stock: product.stock };
    } else {
      updated.push({
        product_id: product.id,
        sku: product.sku,
        oem_number: product.oem_number,
        name: product.name,
        brand: product.brand,
        category: product.category,
        price: Number(product.price),
        mrp: product.mrp ? Number(product.mrp) : null,
        stock: product.stock,
        image_url: product.image_url,
        quantity,
      });
    }

    writeGuestCart(updated);
    setItems(updated);
    showToast(`Added ${product.name} to cart.`);
    return true;
  };

  const updateQuantity = async (productId, quantity) => {
    if (user) {
      try {
        const res = await api.put(`/cart/${productId}`, { quantity });
        setItems(res.data.items || []);
      } catch (err) {
        showToast(err.response?.data?.error || 'Failed to update quantity.', 'error');
      }
      return;
    }

    const existing = readGuestCart();
    if (quantity <= 0) {
      const filtered = existing.filter((i) => i.product_id !== productId);
      writeGuestCart(filtered);
      setItems(filtered);
      return;
    }

    const target = existing.find((i) => i.product_id === productId);
    if (target && quantity > target.stock) {
      showToast(`Only ${target.stock} unit(s) available in stock.`, 'error');
      return;
    }

    const updated = existing.map((i) =>
      i.product_id === productId ? { ...i, quantity } : i
    );
    writeGuestCart(updated);
    setItems(updated);
  };

  const removeFromCart = async (productId) => {
    if (user) {
      try {
        const res = await api.delete(`/cart/${productId}`);
        setItems(res.data.items || []);
        showToast('Item removed from cart.', 'info');
      } catch (err) {
        showToast(err.response?.data?.error || 'Failed to remove item.', 'error');
      }
      return;
    }

    const filtered = readGuestCart().filter((i) => i.product_id !== productId);
    writeGuestCart(filtered);
    setItems(filtered);
    showToast('Item removed from cart.', 'info');
  };

  const clearCart = async () => {
    if (user) {
      try {
        await api.delete('/cart');
      } catch {
        // Ignore if already cleared during checkout
      }
    }
    localStorage.removeItem(GUEST_CART_KEY);
    setItems([]);
  };

  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);
  const taxAmount = Number((subtotal * 0.18).toFixed(2));
  const shippingCost = subtotal === 0 ? 0 : subtotal >= 2999 ? 0 : 149;
  const totalAmount = Number((subtotal + taxAmount + shippingCost).toFixed(2));

  return (
    <CartContext.Provider
      value={{
        items,
        cartLoading,
        itemCount,
        subtotal,
        taxAmount,
        shippingCost,
        totalAmount,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        refreshCart: syncAuthenticatedCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
