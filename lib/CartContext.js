import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { getStoredStore, STORE_CHANGED_EVENT } from "@/lib/stores";
import { useToast } from "@/lib/ToastContext";

// Client-side cart state, backed by mk-backend's /cart via the
// pages/api/cart/*.js proxies (the backend isn't browser-reachable
// directly - see lib/serverApiProxy.js). Wraps the app in _app.js so
// Navbar's cart badge and every ProductCard's quick-add share one cart.

const CartContext = createContext(null);

async function apiCall(path, { method = "GET", body } = {}) {
  const res = await fetch(path, {
    method,
    headers: { "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const detail = await res.json().catch(() => ({}));
    throw new Error(detail.detail || `Request failed (${res.status})`);
  }
  return res.json();
}

export function CartProvider({ children }) {
  const [cart, setCart] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { showToast } = useToast();

  const refresh = useCallback(async () => {
    const store = getStoredStore();
    setLoading(true);
    try {
      const data = await apiCall(`/api/cart?store=${store.id}`);
      setCart(data);
      setError(null);
      return data;
    } catch (e) {
      setError(e.message);
      throw e;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh().catch(() => {});
  }, [refresh]);

  // Re-fetch whenever the selected store changes client-side (Navbar's
  // dropdown, or AgeGate's first-visit picker - see lib/stores.js's
  // setStoredStore) - without this, switching stores mid-session left the
  // cart showing the *previous* store's items/total until some unrelated
  // mutation happened to force a refresh.
  useEffect(() => {
    function onStoreChanged() {
      refresh().catch(() => {});
    }
    window.addEventListener(STORE_CHANGED_EVENT, onStoreChanged);
    return () => window.removeEventListener(STORE_CHANGED_EVENT, onStoreChanged);
  }, [refresh]);

  const addItem = useCallback(
    async (productId, qty = 1) => {
      const store = getStoredStore();
      try {
        const data = await apiCall("/api/cart/items", {
          method: "POST",
          body: { store: store.id, product_id: productId, qty },
        });
        setCart(data);
        showToast("Added to cart");
        return data;
      } catch (e) {
        // Every quick-add call site across the app used to do
        // `.catch(() => {})` here with zero feedback - a rejected add
        // (out of stock, store mismatch, network blip) looked identical
        // to a successful one. Showing the toast here, not at each call
        // site, means every existing call site gets real feedback for
        // free; they still see/re-throw the error themselves if they
        // want to react further (none currently do).
        showToast(e.message || "Couldn't add to cart", { variant: "error" });
        throw e;
      }
    },
    [showToast]
  );

  const updateItem = useCallback(
    async (productId, qty) => {
      const store = getStoredStore();
      try {
        const data = await apiCall(`/api/cart/items/${productId}`, {
          method: "PATCH",
          body: { store: store.id, qty },
        });
        setCart(data);
        return data;
      } catch (e) {
        // Same fix as addItem above - onInc/onDec/onRemove call sites
        // (pages/cart.js's CartLine) had no local catch either, so a
        // failed quantity change or removal (network blip, item already
        // gone, store mismatch) looked identical to a successful one.
        showToast(e.message || "Couldn't update your cart", { variant: "error" });
        throw e;
      }
    },
    [showToast]
  );

  const removeItem = useCallback(
    async (productId) => {
      const store = getStoredStore();
      try {
        const data = await apiCall(`/api/cart/items/${productId}?store=${store.id}`, { method: "DELETE" });
        setCart(data);
        return data;
      } catch (e) {
        showToast(e.message || "Couldn't update your cart", { variant: "error" });
        throw e;
      }
    },
    [showToast]
  );

  const itemCount = cart?.item_count ?? 0;

  return (
    <CartContext.Provider value={{ cart, itemCount, loading, error, refresh, addItem, updateItem, removeItem }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within a CartProvider");
  return ctx;
}
