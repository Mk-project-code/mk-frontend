import { proxyToBackend } from "@/lib/serverApiProxy";

// Used client-side by components/AdminNav.js so the visible tab list comes
// from mk-backend's ADMIN_TAB_ROLES (the real source of truth) instead of a
// hand-copied constant - see lib/staffAuth.js's fallback comment for the
// duplication this replaces.
export default function handler(req, res) {
  return proxyToBackend(req, res, "/staff/admin-nav-config");
}
