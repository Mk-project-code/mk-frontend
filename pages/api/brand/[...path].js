import { proxyToBackend } from "@/lib/serverApiProxy";

// Catch-all proxy for /brand/* mutations (submitting a product edit) - see
// pages/api/admin/[...path].js's comment, same split: GET-only brand data
// is fetched server-side directly in getServerSideProps (lib/brandAuth.js's
// getBrandJson) instead of through here.
export default function handler(req, res) {
  const { path, ...rest } = req.query;
  const qs = new URLSearchParams(rest).toString();
  return proxyToBackend(req, res, `/brand/${path.join("/")}${qs ? `?${qs}` : ""}`);
}
