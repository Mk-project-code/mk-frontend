import Head from "next/head";
import { useMemo, useState } from "react";
import { useRouter } from "next/router";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";
import AdminShell from "@/components/AdminShell";
import DateRangePicker from "@/components/admin/DateRangePicker";
import { requireStaffForTab, getAdminJson } from "@/lib/staffAuth";
import TrendDelta from "@/components/TrendDelta";
import { CATEGORY_COLORS, OTHER_COLOR } from "@/lib/chartColors";
import { RANGE_OPTIONS } from "@/lib/dateRanges";

// New admin tab: business analytics only (no page-view/usage tracking -
// that infrastructure doesn't exist and is a separate, bigger piece of
// work - see mk-backend/app/routers/admin_analytics.py's module
// docstring). Reuses the same recharts + category-color patterns already
// established in components/account/PurchaseInsights.js rather than
// inventing a new charting approach - see lib/chartColors.js for the
// shared palette itself. Range picker is the shared DateRangePicker (see
// lib/dateRanges.js) instead of this page's own 30d/90d/365d pills.

const TIER_COLORS = { Bronze: "#c07a3e", Silver: "#9aa3ab", Gold: "#e0a83c", Diamond: "#5cc8e0" };

function TooltipCard({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="card" style={{ padding: "8px 12px", border: "1px solid var(--light-gray)", boxShadow: "var(--shadow-sm)" }}>
      <div style={{ fontSize: 11.5, color: "var(--dark-gray)", fontWeight: 600, marginBottom: 4 }}>{label}</div>
      {payload.map((p) => (
        <div key={p.dataKey} style={{ fontSize: 12.5, color: p.color, fontWeight: 700 }}>
          {p.dataKey}: ${Number(p.value).toFixed(2)}
        </div>
      ))}
    </div>
  );
}

export default function AdminAnalyticsPage({ staff, data, range: initialRange, customStart: initialCustomStart, customEnd: initialCustomEnd }) {
  const router = useRouter();
  const [range, setRange] = useState(initialRange);
  const [customStart, setCustomStart] = useState(initialCustomStart);
  const [customEnd, setCustomEnd] = useState(initialCustomEnd);

  const categories = useMemo(() => {
    const set = new Set();
    for (const row of data.category_revenue_trend) {
      for (const key of Object.keys(row)) {
        if (key !== "month") set.add(key);
      }
    }
    return [...set];
  }, [data.category_revenue_trend]);

  // Total revenue (summed across categories) for the most recent two
  // months in the trend - the KPI tiles above are lifetime-cumulative by
  // design ("have they ever come back", not range-scoped - see
  // admin_analytics.py), so a previous-period delta doesn't apply to
  // them the way it does on /admin/executive's real range-scoped
  // revenue/orders. This chart's data *is* monthly, though, so a real
  // month-over-month comparison is available here for free.
  const monthlyTotals = useMemo(
    () => data.category_revenue_trend.map((row) => Object.keys(row).filter((k) => k !== "month").reduce((sum, k) => sum + row[k], 0)),
    [data.category_revenue_trend]
  );
  const lastMonthTotal = monthlyTotals.at(-1);
  const prevMonthTotal = monthlyTotals.at(-2);

  const tierRows = useMemo(
    () => Object.entries(data.rewards_tier_distribution).map(([name, value]) => ({ name, value, color: TIER_COLORS[name] || OTHER_COLOR })),
    [data.rewards_tier_distribution]
  );

  function changeRange(next, nextCustomStart, nextCustomEnd) {
    setRange(next);
    setCustomStart(nextCustomStart);
    setCustomEnd(nextCustomEnd);
    const query = { range: next };
    if (next === "custom") {
      query.range_start = nextCustomStart;
      query.range_end = nextCustomEnd;
    }
    router.push({ pathname: "/admin/analytics", query });
  }

  return (
    <AdminShell staff={staff}>
      <Head>
        <title>Analytics | MontKailash Admin</title>
      </Head>
      <div className="section-heading" style={{ marginBottom: 18 }}>
        <h1 style={{ fontSize: 22, fontWeight: 800 }}>Analytics</h1>
        <DateRangePicker value={range} customStart={customStart} customEnd={customEnd} onChange={changeRange} />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 14, marginBottom: 28 }}>
        <div className="stat-tile">
          <div className="stat-tile-label">Customers with orders</div>
          <div className="stat-tile-value">{data.customers_with_orders.toLocaleString()}</div>
        </div>
        <div className="stat-tile">
          <div className="stat-tile-label">Repeat customers</div>
          <div className="stat-tile-value">{data.repeat_customers.toLocaleString()}</div>
        </div>
        <div className="stat-tile">
          <div className="stat-tile-label">Repeat purchase rate</div>
          <div className="stat-tile-value">{data.repeat_purchase_rate_pct != null ? `${data.repeat_purchase_rate_pct.toFixed(1)}%` : "No orders yet"}</div>
        </div>
      </div>

      <div className="grid-2-col" style={{ gap: 20 }}>
        <div className="card card-pad">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10, flexWrap: "wrap", marginBottom: 4 }}>
            <h3 style={{ margin: 0 }}>Category revenue by month</h3>
            {monthlyTotals.length >= 2 && <TrendDelta current={lastMonthTotal} previous={prevMonthTotal} />}
          </div>
          <p style={{ fontSize: 12, color: "var(--muted-gray)", margin: "0 0 16px" }}>Real order line-item totals, grouped by category.</p>
          {data.category_revenue_trend.length === 0 ? (
            <p style={{ fontSize: 13, color: "var(--dark-gray)" }}>No orders in this range yet.</p>
          ) : (
            <div style={{ height: 280 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.category_revenue_trend} margin={{ top: 6, right: 8, bottom: 0, left: -12 }}>
                  <CartesianGrid vertical={false} stroke="var(--hairline)" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: "var(--muted-gray)" }} axisLine={{ stroke: "var(--light-gray)" }} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "var(--muted-gray)" }} axisLine={false} tickLine={false} width={48} tickFormatter={(v) => `$${v}`} />
                  <Tooltip content={<TooltipCard />} cursor={{ fill: "var(--light-gray)", opacity: 0.4 }} />
                  {categories.map((cat) => (
                    <Bar key={cat} dataKey={cat} stackId="revenue" fill={CATEGORY_COLORS[cat] || OTHER_COLOR} />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginTop: 12 }}>
            {categories.map((cat) => (
              <span key={cat} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12 }}>
                <span style={{ width: 10, height: 10, borderRadius: "50%", background: CATEGORY_COLORS[cat] || OTHER_COLOR, display: "inline-block" }} />
                {cat}
              </span>
            ))}
          </div>
        </div>

        <div className="card card-pad">
          <h3 style={{ margin: "0 0 4px" }}>Rewards tier distribution</h3>
            <p style={{ fontSize: 12, color: "var(--muted-gray)", margin: "0 0 16px" }}>Every customer&apos;s current tier, from real points balances.</p>
          {tierRows.length === 0 ? (
            <p style={{ fontSize: 13, color: "var(--dark-gray)" }}>No rewards accounts yet.</p>
          ) : (
            <>
              <div style={{ height: 200, marginBottom: 10 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={tierRows} dataKey="value" nameKey="name" innerRadius={44} outerRadius={72} stroke="#fff" strokeWidth={2}>
                      {tierRows.map((t) => (
                        <Cell key={t.name} fill={t.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value, name) => [value, name]} contentStyle={{ borderRadius: 8, border: "1px solid var(--light-gray)", fontSize: 12 }} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {tierRows.map((t) => (
                  <div key={t.name} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12 }}>
                    <span style={{ width: 10, height: 10, borderRadius: "50%", background: t.color, flex: "none" }} />
                    <span style={{ color: "var(--charcoal)", fontWeight: 600, flex: 1 }}>{t.name}</span>
                    <span style={{ color: "var(--dark-gray)" }}>{t.value}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </AdminShell>
  );
}

const RANGE_KEYS = RANGE_OPTIONS.map((r) => r.key);

export async function getServerSideProps({ req, query }) {
  const guard = await requireStaffForTab(req, "analytics");
  if (guard.redirect) return guard;

  const range = RANGE_KEYS.includes(query.range) ? query.range : "last_90d";
  const customStart = typeof query.range_start === "string" ? query.range_start : null;
  const customEnd = typeof query.range_end === "string" ? query.range_end : null;
  const params = new URLSearchParams({ range });
  if (range === "custom" && customStart && customEnd) {
    params.set("range_start", customStart);
    params.set("range_end", customEnd);
  }
  const data = await getAdminJson(`/admin/analytics?${params.toString()}`, req);
  return {
    props: {
      staff: guard.staff,
      range,
      customStart,
      customEnd,
      data: data ?? { range, customers_with_orders: 0, repeat_customers: 0, repeat_purchase_rate_pct: null, rewards_tier_distribution: {}, category_revenue_trend: [] },
    },
  };
}
