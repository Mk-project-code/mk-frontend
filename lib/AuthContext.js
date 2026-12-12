import { createContext, useCallback, useContext, useEffect, useState } from "react";

// Client-side "who's signed in" state, mirrored from mk-backend's
// server-set session cookie via /api/auth/me. Lets Navbar show the real
// signed-in/signed-out state without every page having to fetch it
// separately in getServerSideProps.

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/auth/me");
      setUser(res.ok ? await res.json() : null);
    } catch {
      // Network failure (offline, proxy down, etc.) - fall back to signed-
      // out rather than leaving an unhandled rejection and stale state
      // (this call isn't awaited by its useEffect caller, so an uncaught
      // throw here would otherwise surface as a silent console error only).
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const signOut = useCallback(async () => {
    await fetch("/api/auth/signout", { method: "POST" });
    setUser(null);
  }, []);

  return <AuthContext.Provider value={{ user, loading, refresh, signOut }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
