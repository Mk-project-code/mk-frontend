// See pages/api/staff/signin.js's comment - same pattern, brand cookie.

import { setTokenCookie, BRAND_TOKEN_COOKIE } from "@/lib/tokenCookie";
import { getClientIp } from "@/lib/serverApiProxy";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "http://localhost:8000";

export default async function handler(req, res) {
  const clientIp = getClientIp(req);
  const backendRes = await fetch(`${API_BASE}/brand/signin`, {
    method: "POST",
    headers: { "content-type": "application/json", ...(clientIp ? { "x-forwarded-for": clientIp } : {}) },
    body: JSON.stringify(req.body),
  });
  const data = await backendRes.json().catch(() => null);

  if (!backendRes.ok) {
    return res.status(backendRes.status).json(data || { detail: "Sign in failed" });
  }

  const { access_token, ...brand } = data;
  setTokenCookie(res, BRAND_TOKEN_COOKIE, access_token);
  return res.status(200).json(brand);
}
