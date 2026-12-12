// See pages/api/staff/signout.js's comment - same pattern, brand cookie.

import { clearTokenCookie, BRAND_TOKEN_COOKIE } from "@/lib/tokenCookie";

export default function handler(req, res) {
  clearTokenCookie(res, BRAND_TOKEN_COOKIE);
  return res.status(200).json({ status: "ok" });
}
