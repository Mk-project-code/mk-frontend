import { BRAND_TOKEN_COOKIE, readTokenFromHeader } from "@/lib/tokenCookie";

// A dedicated route, not folded into the [...path].js catch-all - that
// catch-all always JSON.stringify()s the body via proxyToBackend, which
// would corrupt a multipart file upload. Next's own bodyParser is
// disabled below so the raw multipart bytes (boundary and all) reach
// mk-backend untouched - FastAPI's python-multipart parses it
// server-side, not this proxy. A concrete route like this one always
// wins over a catch-all at the same path in Next's router, so
// /api/brand/[...path].js still handles every other /brand/* mutation
// exactly as before.
export const config = {
  api: {
    bodyParser: false,
  },
};

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "http://localhost:8000";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).end();
  }

  const token = readTokenFromHeader(req.headers.cookie, BRAND_TOKEN_COOKIE);
  if (!token) {
    return res.status(401).json({ detail: "Brand sign-in required" });
  }

  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  const bodyBuffer = Buffer.concat(chunks);

  const backendRes = await fetch(`${API_BASE}/brand/products/${req.query.id}/upload-image`, {
    method: "POST",
    headers: {
      "content-type": req.headers["content-type"],
      authorization: `Bearer ${token}`,
    },
    body: bodyBuffer,
  });

  const text = await backendRes.text();
  res.status(backendRes.status);
  res.setHeader("content-type", backendRes.headers.get("content-type") || "application/json");
  res.send(text);
}
