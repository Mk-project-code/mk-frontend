// Server-side helper for getServerSideProps({ req }) to read who's signed
// in (if anyone), by forwarding the customer bearer token straight to
// mk-backend. Runs on the Next.js server, so — unlike a client fetch — it
// can reach the backend directly without going through the pages/api/auth
// proxies. The token itself lives only in an httponly cookie (see
// lib/tokenCookie.js) that this function reads and turns into an
// Authorization header - mk-backend verifies a signed JWT here, not a DB
// session lookup (see mk-backend/app/security.py).

import { CUSTOMER_TOKEN_COOKIE, readTokenFromHeader } from "./tokenCookie";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "http://localhost:8000";

export async function getCurrentUser(req) {
  const token = readTokenFromHeader(req.headers.cookie, CUSTOMER_TOKEN_COOKIE);
  if (!token) return null;
  try {
    const res = await fetch(`${API_BASE}/auth/me`, { headers: { authorization: `Bearer ${token}` } });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}
