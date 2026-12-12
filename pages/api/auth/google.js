// Same pattern as signin.js/signup.js - mk-backend's POST /auth/google
// returns the JWT in the response body, so this is where that token
// becomes an httponly cookie and gets stripped from what reaches the
// browser (see lib/tokenCookie.js).

import { CUSTOMER_TOKEN_COOKIE, setTokenCookie } from "@/lib/tokenCookie";
import { getClientIp } from "@/lib/serverApiProxy";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "http://localhost:8000";

export default async function handler(req, res) {
  const clientIp = getClientIp(req);
  const backendRes = await fetch(`${API_BASE}/auth/google`, {
    method: "POST",
    headers: { "content-type": "application/json", ...(clientIp ? { "x-forwarded-for": clientIp } : {}) },
    body: JSON.stringify(req.body),
  });
  const data = await backendRes.json().catch(() => null);

  if (!backendRes.ok) {
    return res.status(backendRes.status).json(data || { detail: "Google sign-in failed" });
  }

  const { access_token, ...user } = data;
  setTokenCookie(res, CUSTOMER_TOKEN_COOKIE, access_token);
  return res.status(200).json(user);
}
