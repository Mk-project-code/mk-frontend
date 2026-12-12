import { proxyToBackend } from "@/lib/serverApiProxy";

// Catch-all proxy for /admin/* mutations (invite staff, role change,
// suspend, delivery advance, report export) - GET-only admin data is
// fetched server-side directly in getServerSideProps instead (see
// lib/staffAuth.js's getAdminJson), same split as lib/accountData.js vs.
// the account pages/api/*.js proxies.
export default function handler(req, res) {
  const { path, ...rest } = req.query;
  const qs = new URLSearchParams(rest).toString();
  return proxyToBackend(req, res, `/admin/${path.join("/")}${qs ? `?${qs}` : ""}`);
}
