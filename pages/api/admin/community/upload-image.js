// Multipart file upload can't go through the generic JSON-only
// proxyToBackend/catch-all (see pages/api/admin/[...path].js) - this
// streams the raw request body through unchanged instead, same pattern as
// pages/api/admin/scraping/upload.js.

import { readTokenFromHeader, STAFF_TOKEN_COOKIE } from "@/lib/tokenCookie";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "http://localhost:8000";

export const config = {
  api: { bodyParser: false },
};

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).end();
  }

  const token = readTokenFromHeader(req.headers.cookie, STAFF_TOKEN_COOKIE);
  if (!token) return res.status(401).json({ detail: "Staff sign-in required" });

  const body = await readRawBody(req);
  const backendRes = await fetch(`${API_BASE}/admin/community/upload-image`, {
    method: "POST",
    headers: {
      "content-type": req.headers["content-type"],
      authorization: `Bearer ${token}`,
    },
    body,
  });

  const text = await backendRes.text();
  res.status(backendRes.status);
  if (text) {
    res.setHeader("content-type", backendRes.headers.get("content-type") || "application/json");
    res.send(text);
  } else {
    res.end();
  }
}
