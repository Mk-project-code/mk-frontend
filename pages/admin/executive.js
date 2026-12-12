import Head from "next/head";
import { useState } from "react";
import Link from "next/link";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import AdminShell from "@/components/AdminShell";
import DateRangePicker from "@/components/admin/DateRangePicker";
import { requireStaffForTab, getAdminJson } from "@/lib/staffAuth";
import TrendDelta from "@/components/TrendDelta";
import { formatCurrency } from "@/lib/utils";
import { CATEGORY_COLORS, OTHER_COLOR } from "@/lib/chartColors";
import { formatRangeLabel } from "@/lib/dateRanges";

// Brought closer to the UX/UI Wireframe Specification's "Executive Command
// Centre" (section 8.1): the original 3 KPI tiles / orders-by-status /
// top-products panels stay exactly as they were, extended with the spec's
// remaining pieces that are actually computable from data this app already
// has - gross margin (product_internal_pricing's real OCS wholesale cost),
// items/basket, deliveries, a daily sales/margin trend, basket composition
// by category, an "attention required" panel, and (as of this pass) a
// "Growth opportunities" panel - see mk-backend's executive_summary
// docstring comment for what each of its 4 metrics honestly measures. The
// 3-pill 7d/30d/90d range picker is now the shared DateRangePicker (see
// that component + lib/dateRanges.js) so this page gets the same full
// range vocabulary - Today through Year to Date, plus Custom Date - as
// every other admin report instead of its own narrow set.

function TrendChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="card" style={{ padding: "8px 12px", border: "1px solid var(--light-gray)", boxShadow: "var(--shadow-sm)" }}>
      <div style={{ fontSize: 11.5, color: "var(--dark-gray)", fontWeight: 600, marginBottom: 4 }}>{label}</div>
      {payload.map((p) => (
        <div key={p.dataKey} style={{ fontSize: 12.5, color: p.color, fontWeight: 700 }}>
          {p.dataKey === "revenue" ? `Revenue: ${formatCurrency(p.value)}` : `Gross margin: ${(Number(p.value) * 100).toFixed(1)}%`}
        </div>
      ))}
    </div>
  );
}

// Percentage-point delta, not TrendDelta's relative-% - gross_margin_pct is
// already a ratio, so running "(cur-prev)/prev*100" on it answers "how much
// did the margin ratio itself move, relatively" (e.g. 20%->22% reads as
// "+10%"), which reads as a much bigger swing than the real +2-point
// change. A dedicated points-delta avoids that.
function MarginTrendDelta({ current, previous }) {
  if (current == null || previous == null) return null;
  const deltaPts = (Number(current) - Number(previous)) * 100;
  const flat = Math.abs(deltaPts) < 0.05;
  const up = deltaPts > 0;
  const color = flat ? "var(--dark-gray)" : up ? "var(--teal-700)" : "var(--red)";
  return (
    <span style={{ fontSize: 11.5, fontWeight: 700, color, fontVariantNumeric: "tabular-nums" }}>
      {flat ? "Flat" : `${up ? "+" : ""}${deltaPts.toFixed(1)} pts`} vs. previous period
    </span>
  );
}

function AttentionRow({ label, needsReview, value, href }) {
  return (
    <Link
      href={href}
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        padding: "10px 0",
        borderTop: "1px solid var(--hairline)",
        color: "inherit",
      }}
    >
      <span style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
        <span className={`chip ${needsReview ? "chip-low" : "chip-instock"}`}>{needsReview ? "Review" : "Clear"}</span>
        {label}
      </span>
      <span style={{ fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{value}</span>
    </Link>
  );
}

function GrowthRow({ label, description, value, href }) {
  return (
    <Link
      href={href}
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 14,
        padding: "10px 0",
        borderTop: "1px solid var(--hairline)",
        color: "inherit",
      }}
    >
      <span style={{ minWidth: 0 }}>
        <div style={{ fontSize: 13, fontWeight: 700 }}>{label}</div>
        <div style={{ fontSize: 12, color: "var(--dark-gray)" }}>{description}</div>
      </span>
      <span style={{ fontWeight: 800, fontVariantNumeric: "tabular-nums", color: "var(--teal-700)", flex: "none", textAlign: "right", whiteSpace: "nowrap" }}>
        {value}
      </span>
    </Link>
  );
}

// "X days/hours ago" / "Never scraped" - a row count at this table's real
// scale (600k+ rows from one long-idle source) reads as broken, not
// informative; see the backend's competitor_data_age_hours comment.
const STALE_THRESHOLD_HOURS = 24;
function formatDataAge(hours) {
  if (hours == null) return { text: "Never scraped", stale: true };
  if (hours < 1) return { text: "Just now", stale: false };
  if (hours < 24) return { text: `${Math.round(hours)}h ago`, stale: hours > STALE_THRESHOLD_HOURS };
  return { text: `${Math.round(hours / 24)}d ago`, stale: true };
}

export default function ExecutivePage({ staff, summary: initial, range: initialRange }) {
  const [summary, setSummary] = useState(initial);
  const [range, setRange] = useState(initialRange);
  const [customStart, setCustomStart] = useState(null);
  const [customEnd, setCustomEnd] = useState(null);

  async function refresh(nextRange, nextCustomStart, nextCustomEnd) {
    setRange(nextRange);
    setCustomStart(nextCustomStart);
    setCustomEnd(nextCustomEnd);
    const params = new URLSearchParams({ range: nextRange });
    if (nextRange === "custom") {
      params.set("range_start", nextCustomStart);
      params.set("range_end", nextCustomEnd);
    }
    const res = await fetch(`/api/admin/executive?${params.toString()}`);
    if (res.ok) setSummary(await res.json());
  }

  const hasMargin = summary.gross_margin_pct != null;
  const dataAge = formatDataAge(summary.attention.competitor_data_age_hours);
  const growth = summary.growth;
  const attachRateText = growth.accessory_attach_rate != null ? `${Math.round(growth.accessory_attach_rate * 100)}%` : "—";
  const attachDeltaText =
    growth.accessory_attach_delta_pts != null
      ? `${growth.accessory_attach_delta_pts > 0 ? "+" : ""}${growth.accessory_attach_delta_pts.toFixed(1)} pts vs. previous`
      : "No prior-period data";
  const repeatCycleText = growth.repeat_median_days != null ? `${Math.round(growth.repeat_median_days)}-day median reorder cycle` : "No repeat orders this period";
  const basketTotal = summary.basket_composition.reduce((sum, c) => sum + Number(c.revenue), 0);
  const basketCategories = summary.basket_composition.map((c) => ({
    name: c.category,
    value: Number(c.revenue),
    pct: basketTotal > 0 ? Math.round((Number(c.revenue) / basketTotal) * 100) : 0,
    color: CATEGORY_COLORS[c.category] || OTHER_COLOR,
  }));

  return (
    <AdminShell staff={staff}>
      <Head>
        <title>Executive command centre | MontKailash Admin</title>
      </Head>
      <div className="section-heading" style={{ marginBottom: 22, flexWrap: "wrap", gap: 10 }}>
        <h1 style={{ fontSize: 22, fontWeight: 800 }}>Executive command centre</h1>
        <DateRangePicker value={range} customStart={customStart} customEnd={customEnd} onChange={refresh} />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 14, marginBottom: 28 }}>
        <div className="stat-tile">
          <div className="stat-tile-label">Revenue</div>
          <div className="stat-tile-value">{formatCurrency(summary.revenue)}</div>
          <TrendDelta current={summary.revenue} previous={summary.previous_revenue} />
        </div>
        <div className="stat-tile">
          <div className="stat-tile-label">Orders</div>
          <div className="stat-tile-value">{summary.order_count}</div>
          <TrendDelta current={summary.order_count} previous={summary.previous_order_count} />
        </div>
        <div className="stat-tile">
          <div className="stat-tile-label">Avg order value</div>
          <div className="stat-tile-value">{formatCurrency(summary.avg_order_value)}</div>
          <TrendDelta current={summary.avg_order_value} previous={summary.previous_avg_order_value} />
        </div>
        <div className="stat-tile">
          <div className="stat-tile-label">Gross margin</div>
          <div className="stat-tile-value">{hasMargin ? `${(Number(summary.gross_margin_pct) * 100).toFixed(1)}%` : "—"}</div>
          <MarginTrendDelta current={summary.gross_margin_pct} previous={summary.previous_gross_margin_pct} />
        </div>
        <div className="stat-tile">
          <div className="stat-tile-label">Items / basket</div>
          <div className="stat-tile-value">{Number(summary.items_per_basket).toFixed(1)}</div>
          <TrendDelta current={summary.items_per_basket} previous={summary.previous_items_per_basket} />
        </div>
        <div className="stat-tile">
          <div className="stat-tile-label">Deliveries</div>
          <div className="stat-tile-value">{summary.deliveries}</div>
          <TrendDelta current={summary.deliveries} previous={summary.previous_deliveries} />
        </div>
      </div>

      <div className="grid-2-col" style={{ gap: 20, marginBottom: 20 }}>
        <div className="card card-pad">
          <div className="section-heading" style={{ marginBottom: 12 }}>
            <h3 style={{ margin: 0 }}>Sales and margin trend</h3>
            <div style={{ display: "flex", gap: 12, fontSize: 11.5, color: "var(--dark-gray)" }}>
              <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
                <span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--teal)" }} />
                Revenue
              </span>
              <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
                <span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--route-blue)" }} />
                Gross margin
              </span>
            </div>
          </div>
          {summary.sales_trend.length > 0 ? (
            <div style={{ height: 220 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={summary.sales_trend} margin={{ top: 6, right: 8, bottom: 0, left: 6 }}>
                  <CartesianGrid vertical={false} stroke="var(--hairline)" />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: "var(--muted-gray)" }} axisLine={{ stroke: "var(--light-gray)" }} tickLine={false} />
                  <YAxis
                    yAxisId="revenue"
                    tick={{ fontSize: 10, fill: "var(--muted-gray)" }}
                    axisLine={false}
                    tickLine={false}
                    width={44}
                    tickFormatter={(v) => `$${v}`}
                  />
                  <YAxis
                    yAxisId="margin"
                    orientation="right"
                    tick={{ fontSize: 10, fill: "var(--muted-gray)" }}
                    axisLine={false}
                    tickLine={false}
                    width={36}
                    tickFormatter={(v) => `${Math.round(v * 100)}%`}
                  />
                  <Tooltip content={<TrendChartTooltip />} cursor={{ stroke: "var(--light-gray)" }} />
                  <Line yAxisId="revenue" type="monotone" dataKey="revenue" stroke="var(--teal)" strokeWidth={2} dot={false} />
                  <Line yAxisId="margin" type="monotone" dataKey="margin_pct" stroke="var(--route-blue)" strokeWidth={2} dot={false} connectNulls={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p style={{ fontSize: 13, color: "var(--dark-gray)" }}>No orders in this range.</p>
          )}
        </div>

        <div className="card card-pad">
          <h3 style={{ margin: "0 0 12px" }}>Basket composition</h3>
          {basketCategories.length > 0 ? (
            <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
              <div style={{ width: 130, height: 130, flex: "none" }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={basketCategories} dataKey="value" nameKey="name" innerRadius={38} outerRadius={62} stroke="#fff" strokeWidth={2}>
                      {basketCategories.map((c) => (
                        <Cell key={c.name} fill={c.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value, name) => [formatCurrency(value), name]} contentStyle={{ borderRadius: "var(--radius-sm)", border: "1px solid var(--light-gray)", fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}>
                {basketCategories.map((c) => (
                  <div key={c.name} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12 }}>
                    <span style={{ width: 8, height: 8, borderRadius: "50%", background: c.color, flex: "none" }} />
                    <span style={{ color: "var(--charcoal)", fontWeight: 600, flex: 1 }}>{c.name}</span>
                    <span style={{ color: "var(--dark-gray)" }}>{c.pct}%</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p style={{ fontSize: 13, color: "var(--dark-gray)" }}>No orders in this range.</p>
          )}
        </div>
      </div>

      <div className="grid-2-col" style={{ gap: 20, marginBottom: 20 }}>
        <div className="card card-pad">
          <h3 style={{ margin: "0 0 12px" }}>Orders by status</h3>
          {Object.entries(summary.status_counts).map(([status, count]) => (
            <div key={status} style={{ display: "flex", justifyContent: "space-between", fontSize: 13, padding: "8px 0", borderTop: "1px solid var(--hairline)" }}>
              <span style={{ color: "var(--dark-gray)", textTransform: "capitalize" }}>{status}</span>
              <span style={{ fontWeight: 700 }}>{count}</span>
            </div>
          ))}
          {Object.keys(summary.status_counts).length === 0 && <p style={{ fontSize: 13, color: "var(--dark-gray)" }}>No orders in this range.</p>}
        </div>
        <div className="card card-pad">
          <h3 style={{ margin: "0 0 12px" }}>Top products by revenue</h3>
          {summary.top_products.map((p) => (
            <Link
              key={p.product_id}
              href={`/admin/product360/${p.product_id}`}
              style={{ display: "flex", justifyContent: "space-between", fontSize: 13, padding: "8px 0", borderTop: "1px solid var(--hairline)", cursor: "pointer", color: "inherit" }}
            >
              <span>{p.name}</span>
              <span style={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{formatCurrency(p.revenue)}</span>
            </Link>
          ))}
          {summary.top_products.length === 0 && <p style={{ fontSize: 13, color: "var(--dark-gray)" }}>No sales in this range.</p>}
        </div>
      </div>

      <div className="grid-2-col" style={{ gap: 20 }}>
        <div className="card card-pad">
          <h3 style={{ margin: "0 0 4px" }}>Attention required</h3>
          <p style={{ fontSize: 12, color: "var(--muted-gray)", margin: "0 0 4px" }}>Current-state signals, not scoped to the date range above.</p>
          <AttentionRow
            label="Products low or out of stock"
            needsReview={summary.attention.low_or_out_stock > 0}
            value={summary.attention.low_or_out_stock}
            href="/admin/inventory"
          />
          <AttentionRow
            label="Prices below 10% margin floor"
            needsReview={summary.attention.below_margin_floor > 0}
            value={summary.attention.below_margin_floor}
            href="/admin/items"
          />
          <AttentionRow
            label="Last competitor price scrape"
            needsReview={dataAge.stale}
            value={dataAge.text}
            href="/admin/market"
          />
        </div>

        <div className="card card-pad">
          <h3 style={{ margin: "0 0 4px" }}>Growth opportunities</h3>
          <p style={{ fontSize: 12, color: "var(--muted-gray)", margin: "0 0 4px" }}>Scoped to the {formatRangeLabel(range, customStart, customEnd).toLowerCase()} range above.</p>
          <GrowthRow label="Accessory attach" description={`Orders pairing an accessory item · ${attachDeltaText}`} value={attachRateText} href="/admin/items?category=Accessories" />
          <GrowthRow label="Repeat purchase" description={repeatCycleText} value={formatCurrency(growth.repeat_revenue)} href="/admin/reports" />
          <GrowthRow
            label="Price win"
            description={`${growth.price_change_count} price ${growth.price_change_count === 1 ? "change" : "changes"} this period`}
            value={`${growth.price_win_count} at best price`}
            href="/admin/market"
          />
          <GrowthRow label="New products" description="Added to the catalogue this period" value={`${growth.new_product_count} · Review`} href="/admin/items" />
        </div>
      </div>
    </AdminShell>
  );
}

export async function getServerSideProps({ req }) {
  const guard = await requireStaffForTab(req, "executive");
  if (guard.redirect) return guard;

  const range = "last_30d";
  // Every other admin page defaults getAdminJson's result when the backend
  // call fails (see inventory.js, dataquality.js, market.js) - this one
  // didn't, so a timeout/outage on the tab staff land on right after
  // sign-in (see ADMIN_DEFAULT_TAB) crashed instead of degrading.
  const summary = (await getAdminJson(`/admin/executive?range=${range}`, req)) ?? {
    revenue: 0,
    order_count: 0,
    avg_order_value: 0,
    previous_revenue: 0,
    previous_order_count: 0,
    previous_avg_order_value: 0,
    status_counts: {},
    top_products: [],
    gross_margin_pct: null,
    previous_gross_margin_pct: null,
    items_per_basket: 0,
    previous_items_per_basket: 0,
    deliveries: 0,
    previous_deliveries: 0,
    sales_trend: [],
    basket_composition: [],
    attention: { low_or_out_stock: 0, below_margin_floor: 0, competitor_data_age_hours: null },
    growth: {
      accessory_attach_rate: null,
      accessory_attach_delta_pts: null,
      repeat_revenue: 0,
      repeat_median_days: null,
      price_win_count: 0,
      price_change_count: 0,
      new_product_count: 0,
    },
  };
  return { props: { staff: guard.staff, summary, range } };
}
