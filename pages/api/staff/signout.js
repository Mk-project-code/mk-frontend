// See pages/api/auth/signout.js's comment - same pattern, staff cookie.

import { clearTokenCookie, STAFF_TOKEN_COOKIE } from "@/lib/tokenCookie";

export default function handler(req, res) {
  clearTokenCookie(res, STAFF_TOKEN_COOKIE);
  return res.status(200).json({ status: "ok" });
}
