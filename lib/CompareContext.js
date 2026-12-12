import { createContext, useCallback, useContext, useEffect, useState } from "react";

// Product comparison is a lightweight, client-only selection (matches the
// prototype's own compareIds - never persisted server-side), shared
// between the /search checkboxes and the /compare page via localStorage so
// a selection survives navigating from one to the other.

const STORAGE_KEY = "mk_compare_ids";
const MAX_COMPARE = 4; // matches toggleCompare()'s s.compareIds.length>=4 cap in MontKailash.dc.html
const CompareContext = createContext(null);

export function CompareProvider({ children }) {
  const [compareIds, setCompareIds] = useState([]);

  useEffect(() => {
    try {
      const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "[]");
      if (Array.isArray(stored)) setCompareIds(stored);
    } catch {
      // ignore malformed storage
    }
  }, []);

  const persist = useCallback((ids) => {
    setCompareIds(ids);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  }, []);

  const toggleCompare = useCallback((productId) => {
    setCompareIds((prev) => {
      if (prev.includes(productId)) {
        const next = prev.filter((id) => id !== productId);
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        return next;
      }
      if (prev.length >= MAX_COMPARE) return prev; // silently ignore, same as the source
      const next = [...prev, productId];
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const clearCompare = useCallback(() => persist([]), [persist]);

  return (
    <CompareContext.Provider value={{ compareIds, toggleCompare, clearCompare }}>{children}</CompareContext.Provider>
  );
}

export function useCompare() {
  const ctx = useContext(CompareContext);
  if (!ctx) throw new Error("useCompare must be used within a CompareProvider");
  return ctx;
}
