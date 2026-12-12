// Relays a Next.js API route request to mk-backend and forwards the
// response straight back — this is the only way the browser can trigger a
// backend mutation, since mk-backend is only reachable from the Next.js
// server (see host-app-ngrok.sh's note: pages fetch the API via
// getServerSideProps, so the backend is never tunneled to the browser).
//
// Two things get forwarded to the backend on the way in:
//  - the raw Cookie header, still needed for the guest-cart token
//    (mk_cart_token, set directly by mk-backend's routers/cart.py) - that's
//    unrelated to auth and isn't part of the JWT switch.
//  - an `Authorization: Bearer <token>` header, extracted from whichever
//    httponly auth cookie applies (customer vs. staff - see
//    lib/tokenCookie.js) — this is how auth now reaches the backend,
//    replacing the old "just forward the session cookie" approach now that
//    the backend verifies signed JWTs instead of looking up a DB session.
// Any Set-Cookie the backend sends back (i.e. the guest-cart cookie) is
// still relayed to the browser as before.
//
// Used by most pages/api/*.js proxies. Auth endpoints themselves
// (pages/api/auth/signin.js etc.) don't use this — they need to pull
// `access_token` out of the JSON body and turn it into a cookie instead of
// just passing the body through untouched.

import { BRAND_TOKEN_COOKIE, CUSTOMER_TOKEN_COOKIE, readTokenFromHeader, STAFF_TOKEN_COOKIE } from "./tokenCookie";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "http://localhost:8000";

// The backend's get_client_ip (app/security.py) already prefers
// X-Forwarded-For over the raw socket address - correct for the real
// deployment (behind ngrok, per host-app-ngrok.sh) - but nothing on this
// side ever forwarded that header backend-ward, so LoginEvent.ip_address
// (staff's Audit log -> Login activity) showed one internal host IP for
// every sign-in regardless of the real visitor. Prefer whatever arrived on
// *this* request's own X-Forwarded-For (set by ngrok/a real reverse proxy
// in front of the Next.js server), falling back to the raw socket address
// for local/direct connections.
export function getClientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (forwarded) return forwarded.split(",")[0].trim();
  return req.socket?.remoteAddress || null;
}

export async function proxyToBackend(req, res, path) {
  const hasBody = !["GET", "HEAD"].includes(req.method);

  const isStaffPath = path.startsWith("/admin") || path.startsWith("/staff");
  const isBrandPath = path.startsWith("/brand");
  const tokenCookieName = isStaffPath ? STAFF_TOKEN_COOKIE : isBrandPath ? BRAND_TOKEN_COOKIE : CUSTOMER_TOKEN_COOKIE;
  const token = readTokenFromHeader(req.headers.cookie, tokenCookieName);
  const clientIp = getClientIp(req);

  const backendRes = await fetch(`${API_BASE}${path}`, {
    method: req.method,
    headers: {
      "content-type": "application/json",
      ...(req.headers.cookie ? { cookie: req.headers.cookie } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(clientIp ? { "x-forwarded-for": clientIp } : {}),
    },
    body: hasBody ? JSON.stringify(req.body) : undefined,
  });

  const setCookie = backendRes.headers.get("set-cookie");
  if (setCookie) res.setHeader("Set-Cookie", setCookie);

  const text = await backendRes.text();
  res.status(backendRes.status);
  if (text) {
    res.setHeader("content-type", backendRes.headers.get("content-type") || "application/json");
    res.send(text);
  } else {
    res.end();
  }
}
