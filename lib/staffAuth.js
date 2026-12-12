// Server-side helper, parallel to lib/auth.js but for staff (separate
// bearer token/cookie, separate account table - see mk-backend/README.md).

import { readTokenFromHeader, STAFF_TOKEN_COOKIE } from "./tokenCookie";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "http://localhost:8000";

export async function getCurrentStaff(req) {
  const token = readTokenFromHeader(req.headers.cookie, STAFF_TOKEN_COOKIE);
  if (!token) return null;
  try {
    const res = await fetch(`${API_BASE}/staff/me`, { headers: { authorization: `Bearer ${token}` } });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function getAdminJson(path, req) {
  const token = readTokenFromHeader(req.headers.cookie, STAFF_TOKEN_COOKIE);
  if (!token) return null;
  try {
    const res = await fetch(`${API_BASE}${path}`, { headers: { authorization: `Bearer ${token}` } });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

// Local fallback only, used if GET /staff/admin-nav-config can't be
// reached (network hiccup) - mk-backend's app/routers/staff_auth.py is the
// real source of truth now (see ADMIN_TAB_ROLES/ADMIN_DEFAULT_TAB there).
// Previously this object *was* the source of truth on the frontend, hand-
// copied from the backend - that duplication is what this fallback
// replaces; kept in the same shape so the fallback path behaves the same
// as before if the fetch ever fails.
const FALLBACK_ADMIN_TAB_ROLES = {
  executive: ["manager", "analyst", "dispatcher"],
  inventory: ["manager", "analyst", "dispatcher"],
  product360: ["manager", "analyst", "dispatcher"],
  instore: ["manager", "dispatcher"],
  delivery: ["manager", "dispatcher"],
  claims: ["manager", "dispatcher"],
  reviews: ["manager", "dispatcher"],
  community: ["manager", "dispatcher"],
  dataquality: ["manager", "analyst"],
  reports: ["manager", "analyst", "dispatcher"],
  staffroles: ["manager"],
  auditlog: ["manager", "analyst"],
  users: ["manager"],
  items: ["manager"],
  badges: ["manager"],
  scraping: ["manager"],
  market: ["manager", "analyst"],
  analytics: ["manager", "analyst"],
  brandedits: ["manager", "analyst"],
};
const FALLBACK_ADMIN_DEFAULT_TAB = {
  manager: "executive",
  analyst: "reports",
  dispatcher: "delivery",
  admin: "executive",
};

// Used by pages/admin/index.js's redirect-to-default-tab, and by
// requireStaffForTab below - fetches the real config, falling back to the
// local constant on failure (see its comment above).
export async function getDefaultTabForRole(req, role) {
  const navConfig = await getAdminNavConfig(req);
  const defaultTab = navConfig?.default_tab || FALLBACK_ADMIN_DEFAULT_TAB;
  return defaultTab[role] || "executive";
}

export async function getAdminNavConfig(req) {
  const token = readTokenFromHeader(req.headers.cookie, STAFF_TOKEN_COOKIE);
  if (!token) return null;
  try {
    const res = await fetch(`${API_BASE}/staff/admin-nav-config`, { headers: { authorization: `Bearer ${token}` } });
    if (!res.ok) return null;
    return await res.json(); // { tab_roles, default_tab }
  } catch {
    return null;
  }
}

// Shared getServerSideProps guard for every /admin/<tab> page: redirects to
// /admin/login if not signed in as staff, or to that staff member's default
// tab if their role can't see this one (403-equivalent, but a redirect
// reads better than an error page for a nav item they can't have clicked
// honestly). The "admin" super-admin role always passes, mirroring
// require_staff_role()'s short-circuit in mk-backend/app/routers/staff_auth.py.
export async function requireStaffForTab(req, tabKey) {
  const staff = await getCurrentStaff(req);
  if (!staff) {
    return { redirect: { destination: "/admin/login", permanent: false } };
  }
  const navConfig = await getAdminNavConfig(req);
  const tabRoles = navConfig?.tab_roles || FALLBACK_ADMIN_TAB_ROLES;
  const defaultTab = navConfig?.default_tab || FALLBACK_ADMIN_DEFAULT_TAB;
  if (staff.role !== "admin" && !(tabRoles[tabKey] || []).includes(staff.role)) {
    return { redirect: { destination: `/admin/${defaultTab[staff.role] || "executive"}`, permanent: false } };
  }
  return { staff, navConfig: { tab_roles: tabRoles, default_tab: defaultTab } };
}
