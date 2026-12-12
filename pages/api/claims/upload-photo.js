import { CUSTOMER_TOKEN_COOKIE, readTokenFromHeader } from "@/lib/tokenCookie";

// A dedicated route, not folded into a generic proxy - proxyToBackend
// always JSON.stringify()s the body, which would corrupt a multipart file
// upload. Next's own bodyParser is disabled below so the raw multipart
// bytes (boundary and all) reach mk-backend untouched - FastAPI's
// python-multipart parses it server-side, not this proxy. Same pattern
// as pages/api/brand/products/[id]/upload-image.js, just the customer
// token instead of the brand one.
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

  const token = readTokenFromHeader(req.headers.cookie, CUSTOMER_TOKEN_COOKIE);
  if (!token) {
    return res.status(401).json({ detail: "Sign in required" });
  }

  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  const bodyBuffer = Buffer.concat(chunks);

  const backendRes = await fetch(`${API_BASE}/claims/upload-photo`, {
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
