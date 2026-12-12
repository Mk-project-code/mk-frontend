import Head from "next/head";
import { useRouter } from "next/router";
import { useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { BarChart, Bar, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import AdminShell from "@/components/AdminShell";
import DateRangePicker from "@/components/admin/DateRangePicker";
import TablePagination from "@/components/admin/TablePagination";
import { requireStaffForTab, getAdminJson } from "@/lib/staffAuth";
import { getStoreFromRequestCookies, STORES } from "@/lib/stores";
import { STOCK_STATUS_CHIP } from "@/lib/statusChips";
import { formatCurrency } from "@/lib/utils";
import { CATEGORY_COLORS, OTHER_COLOR } from "@/lib/chartColors";
import { RANGE_OPTIONS } from "@/lib/dateRanges";

const PAGE_SIZE = 50;
const RANGE_KEYS = RANGE_OPTIONS.map((r) => r.key);

// Brought closer to the UX/UI Wireframe Specification's "Inventory and
// Replenishment Board" (section 8.3) - deliberately a smaller subset than
// the spec's ATP/weeks-of-supply/open-PO board, because StoreInventory
// only ever stores a stock *status* (in/low/out/unknown), never a real
// on-hand quantity, and there's no purchase-order table in this schema.
// What's real and shown here: sales velocity from actual order history, a
// risk/action signal built from velocity + status, and a velocity-by-
// category chart - see mk-backend's inventory_status docstring comment
// for the exact honest-subset reasoning.

function RiskTile({ label, value }) {
  return (
    <div className="stat-tile">
      <div className="stat-tile-label">{label}</div>
      <div className="stat-tile-value">{value}</div>
    </div>
  );
}

function ActionQueueRow({ row }) {
  return (
    <Link
      href={`/admin/product360/${row.product_id}`}
      style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "10px 0", borderTop: "1px solid var(--hairline)", color: "inherit" }}
    >
      <span style={{ minWidth: 0 }}>
        <div style={{ fontSize: 13, fontWeight: 700 }}>{row.product_name}</div>
        <div style={{ fontSize: 12, color: "var(--dark-gray)" }}>
          {row.units_per_day.toFixed(2)} units/day
          {row.margin_per_day != null ? ` · ${formatCurrency(row.margin_per_day)}/day margin` : ""} · {row.recommended_action}
        </div>
      </span>
      <span className={`chip ${STOCK_STATUS_CHIP[row.stock_status] || "chip-unknown"}`} style={{ flex: "none" }}>
        {row.stock_status}
      </span>
    </Link>
  );
}

export default function InventoryPage({ staff, store, page, range, customStart, customEnd, category, data }) {
  const router = useRouter();
  const [q, setQ] = useState(router.query.q || "");

  function runSearch(e) {
    e.preventDefault();
    router.push({ pathname: "/admin/inventory", query: { store, q, category, page: 0, range, range_start: customStart, range_end: customEnd } });
  }

  function changeCategory(nextCategory) {
    router.push({ pathname: "/admin/inventory", query: { store, q, category: nextCategory, page: 0, range, range_start: customStart, range_end: customEnd } });
  }

  function changeRange(nextRange, nextCustomStart, nextCustomEnd) {
    const query = { store, q, category, page: 0, range: nextRange };
    if (nextRange === "custom") {
      query.range_start = nextCustomStart;
      query.range_end = nextCustomEnd;
    }
    router.push({ pathname: "/admin/inventory", query });
  }

  const velocityChartData = data.risk.velocity_by_category.map((c) => ({
    category: c.category,
    units_per_day: c.units_per_day,
    color: CATEGORY_COLORS[c.category] || OTHER_COLOR,
  }));

  return (
    <AdminShell staff={staff}>
      <Head>
        <title>Inventory &amp; replenishment | MontKailash Admin</title>
      </Head>
      <div className="section-heading" style={{ marginBottom: 18, flexWrap: "wrap", gap: 10 }}>
        <h1 style={{ fontSize: 22, fontWeight: 800 }}>Inventory &amp; replenishment</h1>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {STORES.map((s) => (
            <Link
              key={s.id}
              href={{ pathname: "/admin/inventory", query: { store: s.id, category, page: 0, range, range_start: customStart, range_end: customEnd } }}
              className="chip"
              style={{
                border: "1px solid var(--light-gray)",
                background: store === s.id ? "var(--teal-tint)" : "#fff",
                color: store === s.id ? "var(--teal-700)" : "var(--dark-gray)",
              }}
            >
              {s.short}
            </Link>
          ))}
          <DateRangePicker value={range} customStart={customStart} customEnd={customEnd} onChange={changeRange} />
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 14, marginBottom: 20 }}>
        <RiskTile label="Selling now" value={data.risk.selling_now} />
        <RiskTile label="Stockout risk" value={data.risk.stockout_risk_count} />
        <RiskTile label="Dead stock (90d)" value={data.risk.dead_stock_count} />
      </div>

      <div className="grid-2-col" style={{ gap: 20, marginBottom: 24 }}>
        <div className="card card-pad">
          <h3 style={{ margin: "0 0 4px" }}>Velocity by category</h3>
          <p style={{ fontSize: 12, color: "var(--muted-gray)", margin: "0 0 12px" }}>Units sold per day, {RANGE_OPTIONS.find((r) => r.key === range)?.label.toLowerCase() || "selected range"}.</p>
          {velocityChartData.length === 0 ? (
            <p style={{ fontSize: 13, color: "var(--dark-gray)" }}>No sales in this range.</p>
          ) : (
            <div style={{ height: 220 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={velocityChartData} margin={{ top: 6, right: 8, bottom: 0, left: -12 }}>
                  <CartesianGrid vertical={false} stroke="var(--hairline)" />
                  <XAxis dataKey="category" tick={{ fontSize: 11, fill: "var(--muted-gray)" }} axisLine={{ stroke: "var(--light-gray)" }} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "var(--muted-gray)" }} axisLine={false} tickLine={false} width={36} />
                  <Tooltip
                    formatter={(value) => [`${Number(value).toFixed(2)} units/day`, "Velocity"]}
                    contentStyle={{ borderRadius: "var(--radius-sm)", border: "1px solid var(--light-gray)", fontSize: 12 }}
                  />
                  <Bar dataKey="units_per_day">
                    {velocityChartData.map((c) => (
                      <Cell key={c.category} fill={c.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card card-pad">
          <h3 style={{ margin: "0 0 4px" }}>Action queue</h3>
          <p style={{ fontSize: 12, color: "var(--muted-gray)", margin: "0 0 4px" }}>Products selling out, low, or with no sales in 90 days.</p>
          {data.risk.action_queue.length === 0 ? (
            <p style={{ fontSize: 13, color: "var(--dark-gray)" }}>Nothing needs attention right now.</p>
          ) : (
            data.risk.action_queue.map((row) => <ActionQueueRow key={row.product_id} row={row} />)
          )}
        </div>
      </div>

      <div style={{ display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap" }}>
        {Object.entries(data.counts).map(([status, count]) => (
          <span key={status} className={`chip ${STOCK_STATUS_CHIP[status] || "chip-unknown"}`}>
            {status}: {count}
          </span>
        ))}
      </div>

      <form onSubmit={runSearch} style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap", alignItems: "center" }}>
        <div className="mk-search" style={{ background: "#fff", maxWidth: 320 }}>
          <Search size={15} color="var(--muted-gray)" strokeWidth={2.25} />
          <label htmlFor="inventory-filter" className="skip-link">
            Filter by name or brand
          </label>
          <input id="inventory-filter" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by name or brand…" />
          <button type="submit">Filter</button>
        </div>
        <label htmlFor="inventory-category" className="skip-link">
          Filter by category
        </label>
        <select id="inventory-category" value={category || ""} onChange={(e) => changeCategory(e.target.value || null)} className="input" style={{ padding: "8px 10px", fontSize: 13, maxWidth: 180 }}>
          <option value="">All categories</option>
          {Object.keys(CATEGORY_COLORS).map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </form>

      <div className="table-wrap table-wrap-scroll">
        <table className="mk-table">
          <thead>
            <tr>
              <th>Product</th>
              <th>Category</th>
              <th className="num-cell">Price</th>
              <th>Stock</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((item) => (
              <tr key={item.product_id}>
                <td style={{ fontWeight: 600 }}>
                  <Link href={`/admin/product360/${item.product_id}`} style={{ color: "inherit" }}>
                    {item.product_name}
                  </Link>
                </td>
                <td style={{ color: "var(--dark-gray)" }}>{item.category}</td>
                <td className="num-cell">{item.retail_price_cad != null ? formatCurrency(item.retail_price_cad) : "—"}</td>
                <td>
                  <span className={`chip ${STOCK_STATUS_CHIP[item.stock_status] || "chip-unknown"}`}>{item.stock_status}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {data.items.length === 0 && (
          <div className="empty-state">
            <div className="empty-state-icon">
              <Search size={20} strokeWidth={2} />
            </div>
            No products found.
          </div>
        )}
      </div>
      <TablePagination
        page={page}
        pageSize={PAGE_SIZE}
        total={data.total ?? data.items.length}
        onPageChange={(nextPage) => router.push({ pathname: "/admin/inventory", query: { ...router.query, page: nextPage } })}
      />
    </AdminShell>
  );
}

export async function getServerSideProps({ req, query }) {
  const guard = await requireStaffForTab(req, "inventory");
  if (guard.redirect) return guard;

  const store = typeof query.store === "string" ? query.store : getStoreFromRequestCookies(req.headers.cookie).id;
  const q = typeof query.q === "string" ? query.q : "";
  const category = typeof query.category === "string" && query.category ? query.category : null;
  const page = Number(query.page || 0);
  const range = RANGE_KEYS.includes(query.range) ? query.range : "last_30d";
  const customStart = typeof query.range_start === "string" ? query.range_start : null;
  const customEnd = typeof query.range_end === "string" ? query.range_end : null;
  const params = new URLSearchParams({ store, range, limit: String(PAGE_SIZE), offset: String(page * PAGE_SIZE) });
  if (q) params.set("q", q);
  if (category) params.set("category", category);
  if (range === "custom" && customStart && customEnd) {
    params.set("range_start", customStart);
    params.set("range_end", customEnd);
  }

  const data = (await getAdminJson(`/admin/inventory?${params.toString()}`, req)) ?? {
    counts: {},
    items: [],
    total: 0,
    risk: { selling_now: 0, stockout_risk_count: 0, dead_stock_count: 0, velocity_by_category: [], action_queue: [] },
  };
  return { props: { staff: guard.staff, store, page, range, customStart, customEnd, category, data } };
}
