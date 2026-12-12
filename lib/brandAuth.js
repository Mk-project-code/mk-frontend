// Server-side helper, parallel to lib/staffAuth.js but for brand-portal
// logins (separate bearer token/cookie, separate account table - see
// mk-backend/app/models.py's BrandUser). Simpler than staff's - a brand
// account only ever sees its own single-purpose portal, no per-tab role
// matrix to resolve.

import { BRAND_TOKEN_COOKIE, readTokenFromHeader } from "./tokenCookie";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "http://localhost:8000";

export async function getCurrentBrand(req) {
  const token = readTokenFromHeader(req.headers.cookie, BRAND_TOKEN_COOKIE);
  if (!token) return null;
  try {
    const res = await fetch(`${API_BASE}/brand/me`, { headers: { authorization: `Bearer ${token}` } });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function getBrandJson(path, req) {
  const token = readTokenFromHeader(req.headers.cookie, BRAND_TOKEN_COOKIE);
  if (!token) return null;
  try {
    const res = await fetch(`${API_BASE}${path}`, { headers: { authorization: `Bearer ${token}` } });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

// Shared getServerSideProps guard for every /brand/* page: redirects to
// /brand/login if not signed in - same shape as staffAuth.js's
// requireStaffForTab, minus the tab-role resolution.
export async function requireBrand(req) {
  const brand = await getCurrentBrand(req);
  if (!brand) {
    return { redirect: { destination: "/brand/login", permanent: false } };
  }
  return { brand };
}
