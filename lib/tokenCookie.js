// Bridges the JWT bearer tokens mk-backend now issues (see
// mk-backend/app/security.py) to httponly cookies the Next.js server reads
// and re-sends as `Authorization: Bearer <token>` headers. This is what
// lets the backend be fully stateless (no session-table lookup) while
// preserving the app's existing security property that the raw token is
// never exposed to browser-side JS: it only ever exists inside an httponly
// cookie (set here) or in a server-to-server fetch (lib/auth.js,
// lib/staffAuth.js, lib/serverApiProxy.js) - the browser itself never reads
// it, same as it never talks to mk-backend directly.

export const CUSTOMER_TOKEN_COOKIE = "mk_session";
export const STAFF_TOKEN_COOKIE = "mk_staff_session";
export const BRAND_TOKEN_COOKIE = "mk_brand_session";

// Must match mk-backend's JWT_TTL_MINUTES (app/config.py, default 120) -
// the cookie shouldn't outlive the token it holds.
export const TOKEN_MAX_AGE_SECONDS = 60 * 60 * 2;

export function readTokenFromHeader(cookieHeader, name) {
  if (!cookieHeader) return null;
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

export function setTokenCookie(res, name, token) {
  const secure = process.env.NODE_ENV === "production" ? " Secure;" : "";
  res.setHeader(
    "Set-Cookie",
    `${name}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${TOKEN_MAX_AGE_SECONDS};${secure}`
  );
}

export function clearTokenCookie(res, name) {
  res.setHeader("Set-Cookie", `${name}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`);
}
