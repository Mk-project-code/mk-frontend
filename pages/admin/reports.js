import Head from "next/head";
import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import DateRangePicker from "@/components/admin/DateRangePicker";
import { requireStaffForTab, getAdminJson } from "@/lib/staffAuth";
import { STORES } from "@/lib/stores";
import { RADIUS_OPTIONS_KM } from "@/lib/location";
import { formatCurrency } from "@/lib/utils";

// Matches AdminReports.dc.html: type pills, a range picker, a metric/value
// table, and a real CSV export (the source's export button is decorative -
// see mk-backend/README.md's note on /admin/reports/export actually
// streaming a file here, unlike the prototype). Range picker is the shared
// DateRangePicker (see lib/dateRanges.js) instead of this page's own
// 7d/30d/90d pills.

const ALL_TYPES = [
  { key: "sales", label: "Sales" },
  { key: "orders", label: "Orders" },
  { key: "delivery", label: "Delivery" },
  { key: "inventory", label: "Inventory" },
];
const TOP_ITEMS_EXTRA_OPTIONS = [{ key: "all", label: "All time" }];

export default function ReportsPage({ staff, type: initialType, range: initialRange, rows: initialRows }) {
  const [type, setType] = useState(initialType);
  const [range, setRange] = useState(initialRange);
  const [customStart, setCustomStart] = useState(null);
  const [customEnd, setCustomEnd] = useState(null);
  const [rows, setRows] = useState(initialRows);

  const types = staff.role === "dispatcher" ? ALL_TYPES.filter((t) => t.key === "delivery") : ALL_TYPES;

  async function reload(nextType, nextRange, nextCustomStart, nextCustomEnd) {
    setType(nextType);
    setRange(nextRange);
    setCustomStart(nextCustomStart ?? null);
    setCustomEnd(nextCustomEnd ?? null);
    const params = new URLSearchParams({ type: nextType, range: nextRange });
    if (nextRange === "custom") {
      params.set("range_start", nextCustomStart);
      params.set("range_end", nextCustomEnd);
    }
    const res = await fetch(`/api/admin/reports?${params.toString()}`);
    if (res.ok) setRows((await res.json()).rows);
  }

  const exportReportParams = new URLSearchParams({ type, range });
  if (range === "custom") {
    exportReportParams.set("range_start", customStart);
    exportReportParams.set("range_end", customEnd);
  }

  return (
    <AdminShell staff={staff}>
      <Head>
        <title>Reports &amp; export | MontKailash Admin</title>
      </Head>
      <h1 style={{ fontSize: 22, fontWeight: 800, margin: "0 0 18px" }}>Reports &amp; export</h1>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
        {types.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => reload(t.key, range)}
            className="chip"
            style={{
              cursor: "pointer",
              border: "1px solid var(--light-gray)",
              borderRadius: "var(--radius-sm)",
              background: type === t.key ? "var(--teal-tint)" : "#fff",
              color: type === t.key ? "var(--teal-700)" : "var(--dark-gray)",
            }}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div style={{ marginBottom: 20 }}>
        <DateRangePicker value={range} customStart={customStart} customEnd={customEnd} onChange={(...args) => reload(type, ...args)} />
      </div>

      <div className="table-wrap table-wrap-scroll" style={{ marginBottom: 20 }}>
        <table className="mk-table">
          <thead>
            <tr>
              <th>Metric</th>
              <th>Value</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i}>
                <td>{row.label}</td>
                <td style={{ fontWeight: 700 }}>{row.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <div className="empty-state">No data for this selection.</div>}
      </div>

      <a href={`/api/admin/reports/export?${exportReportParams.toString()}`} download className="btn btn-primary">
        <Download size={15} strokeWidth={2.25} />
        Export CSV
      </a>

      {/* Best-sellers, not delivery logistics - kept out of the dispatcher
          view, same as the metric table above only ever showing them
          "Delivery" (see `types` above). */}
      {staff.role !== "dispatcher" && <TopOrderedItemsCard />}
    </AdminShell>
  );
}

// Real top-20-by-quantity-sold report, scoped to a single MK store, a
// city + radius (reusing the same geocoding/haversine approach as the
// customer-facing postal-code search distance feature), or every store
// globally - see GET /admin/reports/top-items in mk-backend/app/routers/
// admin.py. A separate card from the metric table above since its shape
// (a ranked product table) doesn't fit that generic label/value layout.
function TopOrderedItemsCard() {
  const [scope, setScope] = useState("global");
  const [store, setStore] = useState(STORES[0]?.id || "");
  const [city, setCity] = useState("");
  const [radiusKm, setRadiusKm] = useState(30);
  const [range, setRange] = useState("all");
  const [customStart, setCustomStart] = useState(null);
  const [customEnd, setCustomEnd] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  async function runReport() {
    if (scope === "city" && !city.trim()) {
      setError("Enter a city to search near");
      return;
    }
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({ scope, range });
    if (range === "custom") {
      params.set("range_start", customStart);
      params.set("range_end", customEnd);
    }
    if (scope === "store") params.set("store", store);
    if (scope === "city") {
      params.set("city", city.trim());
      params.set("radius_km", radiusKm);
    }
    try {
      const res = await fetch(`/api/admin/reports/top-items?${params.toString()}`);
      if (!res.ok) {
        const detail = await res.json().catch(() => ({}));
        throw new Error(detail.detail || `Request failed (${res.status})`);
      }
      setResult(await res.json());
    } catch (e) {
      setError(e.message);
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    runReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const exportParams = new URLSearchParams({ scope, range });
  if (range === "custom") {
    exportParams.set("range_start", customStart);
    exportParams.set("range_end", customEnd);
  }
  if (scope === "store") exportParams.set("store", store);
  if (scope === "city") {
    exportParams.set("city", city.trim());
    exportParams.set("radius_km", radiusKm);
  }

  return (
    <div className="card card-pad" style={{ marginTop: 32 }}>
      <h2 style={{ fontSize: 17, fontWeight: 800, margin: "0 0 4px" }}>Top ordered items</h2>
      <p style={{ fontSize: 13, color: "var(--dark-gray)", margin: "0 0 16px" }}>
        Top 20 products by total quantity sold, from real order history - scoped to one store, a city radius, or every store.
      </p>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
        {[
          { key: "global", label: "Global" },
          { key: "store", label: "Store" },
          { key: "city", label: "City" },
        ].map((s) => (
          <button
            key={s.key}
            type="button"
            onClick={() => setScope(s.key)}
            className="chip"
            style={{
              cursor: "pointer",
              border: "1px solid var(--light-gray)",
              borderRadius: "var(--radius-sm)",
              background: scope === s.key ? "var(--teal-tint)" : "#fff",
              color: scope === s.key ? "var(--teal-700)" : "var(--dark-gray)",
            }}
          >
            {s.label}
          </button>
        ))}
      </div>

      {scope === "store" && (
        <div style={{ marginBottom: 12 }}>
          <label className="field-label" htmlFor="top-items-store">
            Store
          </label>
          <select id="top-items-store" value={store} onChange={(e) => setStore(e.target.value)} className="input" style={{ maxWidth: 260 }}>
            {STORES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {scope === "city" && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
          <div>
            <label className="field-label" htmlFor="top-items-city">
              City
            </label>
            <input
              id="top-items-city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="e.g. Burlington"
              className="input"
              style={{ maxWidth: 220 }}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="top-items-radius">
              Radius
            </label>
            <select id="top-items-radius" value={radiusKm} onChange={(e) => setRadiusKm(Number(e.target.value))} className="input" style={{ maxWidth: 160 }}>
              {RADIUS_OPTIONS_KM.map((km) => (
                <option key={km} value={km}>
                  Within {km} km
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 16 }}>
        <DateRangePicker
          value={range}
          customStart={customStart}
          customEnd={customEnd}
          onChange={(key, start, end) => {
            setRange(key);
            setCustomStart(start);
            setCustomEnd(end);
          }}
          extraOptions={TOP_ITEMS_EXTRA_OPTIONS}
        />
        <button type="button" onClick={runReport} disabled={loading} className="btn btn-secondary btn-sm">
          {loading ? "Running…" : "Run"}
        </button>
      </div>

      {error && (
        <div role="alert" style={{ background: "var(--red-bg)", color: "var(--red)", padding: 12, borderRadius: "var(--radius-md)", marginBottom: 16, fontSize: 13 }}>
          {error}
        </div>
      )}

      {result && scope === "city" && (
        <div style={{ fontSize: 12.5, color: "var(--dark-gray)", marginBottom: 12 }}>
          {result.resolved_stores.length > 0
            ? `Matched: ${result.resolved_stores.join(", ")}`
            : `No MontKailash store within ${radiusKm} km of "${city}" - an honest empty result, not an error.`}
        </div>
      )}

      {result && (
        <div className="table-wrap table-wrap-scroll" style={{ marginBottom: 16 }}>
          <table className="mk-table">
            <thead>
              <tr>
                <th className="num-cell">#</th>
                <th>Product</th>
                <th>Brand</th>
                <th>Category</th>
                <th>Size</th>
                <th className="num-cell">Qty sold</th>
                <th className="num-cell">Orders</th>
                <th className="num-cell">Revenue</th>
              </tr>
            </thead>
            <tbody>
              {result.rows.map((row) => (
                <tr key={row.product_id}>
                  <td className="num-cell">{row.rank}</td>
                  <td style={{ fontWeight: 700 }}>{row.product_name}</td>
                  <td>{row.brand || "—"}</td>
                  <td>{row.category || "—"}</td>
                  <td>{row.size || "—"}</td>
                  <td className="num-cell">{row.total_qty}</td>
                  <td className="num-cell">{row.order_count}</td>
                  <td className="num-cell">{formatCurrency(row.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {result.rows.length === 0 && <div className="empty-state">No orders matched this scope/range.</div>}
        </div>
      )}

      <a href={`/api/admin/reports/top-items/export?${exportParams.toString()}`} download className="btn btn-primary">
        <Download size={15} strokeWidth={2.25} />
        Export CSV
      </a>
    </div>
  );
}

export async function getServerSideProps({ req }) {
  const guard = await requireStaffForTab(req, "reports");
  if (guard.redirect) return guard;

  const type = guard.staff.role === "dispatcher" ? "delivery" : "sales";
  const range = "last_30d";
  const data = await getAdminJson(`/admin/reports?type=${type}&range=${range}`, req);
  return { props: { staff: guard.staff, type, range, rows: data?.rows ?? [] } };
}
