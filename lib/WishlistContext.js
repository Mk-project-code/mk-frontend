import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/AuthContext";
import { useToast } from "@/lib/ToastContext";

// Client-side wishlist state, backed by mk-backend's /wishlist via the
// pages/api/wishlist/*.js proxies - same shape as CartContext.js. Unlike
// the cart, wishlist requires being signed in (see mk-backend/app/routers/
// wishlist.py's require_user), so this only fetches once `useAuth()` has a
// user, and clears itself on sign-out rather than hitting a 401. Exposes
// `wishlistedIds` (a Set) so ProductCard can cheaply check membership
// without a per-card request - that lookup didn't exist anywhere before.

const WishlistContext = createContext(null);

async function apiCall(path, { method = "GET", body } = {}) {
  const res = await fetch(path, {
    method,
    headers: { "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const detail = await res.json().catch(() => ({}));
    const err = new Error(detail.detail || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

export function WishlistProvider({ children }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [items, setItems] = useState([]); // [{product, created_at}, ...]
  const [loading, setLoading] = useState(false);
  // Ids currently mid-request - toggle() below checks this to ignore a
  // second click on the same product while the first is still in flight,
  // rather than reading the (still-stale) `items` closure and repeating
  // the same add/remove instead of undoing it.
  const [pendingIds, setPendingIds] = useState(() => new Set());

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiCall("/api/wishlist");
      setItems(data.items || []);
    } catch (err) {
      // Only clear on a real "you're not signed in" response - a
      // transient network error (offline, backend blip) previously wiped
      // whatever wishlist items were already on screen for no reason;
      // now it just leaves the stale-but-still-correct list showing.
      if (err.status === 401) setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      refresh();
    } else {
      setItems([]);
    }
  }, [user, refresh]);

  const add = useCallback(
    async (productId) => {
      try {
        const data = await apiCall("/api/wishlist", { method: "POST", body: { product_id: productId } });
        setItems(data.items || []);
        return data;
      } catch (err) {
        // Same shape as CartContext.addItem's fix - a rejected save (network
        // blip, session expiry) used to leave the heart in whatever state it
        // was with zero feedback, indistinguishable from a real success.
        showToast(err.message || "Couldn't update your wishlist", { variant: "error" });
        throw err;
      }
    },
    [showToast]
  );

  const remove = useCallback(
    async (productId) => {
      try {
        const data = await apiCall(`/api/wishlist/${productId}`, { method: "DELETE" });
        setItems(data.items || []);
        return data;
      } catch (err) {
        showToast(err.message || "Couldn't update your wishlist", { variant: "error" });
        throw err;
      }
    },
    [showToast]
  );

  const toggle = useCallback(
    async (productId) => {
      // Ignore a second click on the same product while the first is still
      // in flight - `items` (and therefore isSaved below) doesn't update
      // until the first request resolves, so without this guard two fast
      // clicks both read the same stale "not saved yet" and both call add(),
      // instead of the second one undoing the first.
      if (pendingIds.has(productId)) return;
      const isSaved = items.some((i) => i.product.id === productId);
      setPendingIds((prev) => new Set(prev).add(productId));
      try {
        return await (isSaved ? remove(productId) : add(productId));
      } finally {
        setPendingIds((prev) => {
          const next = new Set(prev);
          next.delete(productId);
          return next;
        });
      }
    },
    [items, add, remove, pendingIds]
  );

  const wishlistedIds = useMemo(() => new Set(items.map((i) => i.product.id)), [items]);

  return (
    <WishlistContext.Provider value={{ items, wishlistedIds, pendingIds, loading, refresh, add, remove, toggle }}>
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error("useWishlist must be used within a WishlistProvider");
  return ctx;
}
