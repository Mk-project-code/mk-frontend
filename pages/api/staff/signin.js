// See pages/api/auth/signin.js's comment - same pattern, staff cookie.

import { setTokenCookie, STAFF_TOKEN_COOKIE } from "@/lib/tokenCookie";
import { getClientIp } from "@/lib/serverApiProxy";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "http://localhost:8000";

export default async function handler(req, res) {
  const clientIp = getClientIp(req);
  const backendRes = await fetch(`${API_BASE}/staff/signin`, {
    method: "POST",
    headers: { "content-type": "application/json", ...(clientIp ? { "x-forwarded-for": clientIp } : {}) },
    body: JSON.stringify(req.body),
  });
  const data = await backendRes.json().catch(() => null);

  if (!backendRes.ok) {
    return res.status(backendRes.status).json(data || { detail: "Sign in failed" });
  }

  const { access_token, ...staff } = data;
  setTokenCookie(res, STAFF_TOKEN_COOKIE, access_token);
  return res.status(200).json(staff);
}
