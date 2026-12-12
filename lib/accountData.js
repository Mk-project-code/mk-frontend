// Server-side helpers for getServerSideProps({ req }) - like lib/auth.js's
// getCurrentUser, these run on the Next.js server and can reach mk-backend
// directly, unlike client code which has to go through the pages/api/*.js
// proxies.
//
// Bearer-token, not cookie-forwarding: mk-backend's require_user (see
// routers/auth.py's get_current_user) only ever reads an Authorization
// header - it never looks at Cookie - so this has to extract the token
// from the httponly mk_session cookie and resend it as a header, exactly
// like lib/auth.js's getCurrentUser does. Forwarding the raw Cookie header
// instead (as this used to) gets a 401 from every call below, which
// getJson's try/catch quietly turns into a null - so orders/rewards/
// wishlist/watches all rendered as empty for every signed-in customer
// without ever surfacing an error.

import { CUSTOMER_TOKEN_COOKIE, readTokenFromHeader } from "./tokenCookie";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "http://localhost:8000";

async function getJson(path, req) {
  const token = readTokenFromHeader(req.headers.cookie, CUSTOMER_TOKEN_COOKIE);
  if (!token) return null;
  try {
    const res = await fetch(`${API_BASE}${path}`, { headers: { authorization: `Bearer ${token}` } });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export const getOrders = (req) => getJson("/orders", req);
export const getOrder = (req, id) => getJson(`/orders/${id}`, req);
export const getRewards = (req) => getJson("/rewards", req);
export const getWishlist = (req) => getJson("/wishlist", req);
export const getWatches = (req) => getJson("/watches", req);
export const getNotifications = (req) => getJson("/notifications", req);
export const getAddresses = (req) => getJson("/addresses", req);
export const getJournalEntries = (req) => getJson("/journal", req);
export const getClaim = (req, id) => getJson(`/claims/${id}`, req);

// Unlike getJson above, this never returns null just because there's no
// token - GET /products/{id}/reviews is public (approved reviews show to
// guests too), auth only adds can_review/is_mine for a signed-in customer.
// Forwards the token when present, omits it entirely otherwise.
export async function getProductReviews(req, productId) {
  const token = readTokenFromHeader(req.headers.cookie, CUSTOMER_TOKEN_COOKIE);
  try {
    const res = await fetch(`${API_BASE}/products/${productId}/reviews`, {
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

// Same "never null just for lack of a token" rule as getProductReviews -
// the Community feed is public, auth only adds liked_by_me.
export async function getCommunityPosts(req, { limit = 20, offset = 0 } = {}) {
  const token = readTokenFromHeader(req.headers.cookie, CUSTOMER_TOKEN_COOKIE);
  try {
    const res = await fetch(`${API_BASE}/community/posts?limit=${limit}&offset=${offset}`, {
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function getCommunityPost(req, postId) {
  const token = readTokenFromHeader(req.headers.cookie, CUSTOMER_TOKEN_COOKIE);
  try {
    const res = await fetch(`${API_BASE}/community/posts/${postId}`, {
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function getCommunityPostComments(req, postId) {
  const token = readTokenFromHeader(req.headers.cookie, CUSTOMER_TOKEN_COOKIE);
  try {
    const res = await fetch(`${API_BASE}/community/posts/${postId}/comments`, {
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}
