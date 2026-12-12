import { useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { formatCurrency } from "@/lib/utils";
import { CATEGORY_COLORS, OTHER_COLOR } from "@/lib/chartColors";

// Real aggregates computed client-side from the signed-in customer's own
// already-fetched order history (getOrders()) — no extra network calls,
// no fabricated figures. Self-hides when there's no order history yet
// (see pages/account/index.js, which only renders this for a signed-in
// customer with orders).
//
// Category colors are a fixed identity mapping (per the dataviz skill's
// "color follows the entity, never its rank" rule) - see lib/chartColors.js
// for the palette itself and why (shared with pages/admin/analytics.js's
// identical chart).

const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function FrequencyTooltipCard({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const count = payload[0].value;
  return (
    <div className="card" style={{ padding: "8px 12px", border: "1px solid var(--light-gray)", boxShadow: "var(--shadow-sm)" }}>
      <div style={{ fontSize: 11.5, color: "var(--dark-gray)", fontWeight: 600 }}>{label}</div>
      <div style={{ fontSize: 14, fontWeight: 800, color: "var(--deep-navy)" }}>
        {count} order{count === 1 ? "" : "s"}
      </div>
    </div>
  );
}

export default function PurchaseInsights({ orders }) {
  // How often this customer orders, not how much they spend - a monthly
  // order count bucketed the same way spend-over-time used to be, so a
  // customer who orders often in small amounts reads as "frequent" here
  // instead of looking quiet on a $-based chart.
  const frequency = useMemo(() => {
    const byMonth = new Map();
    for (const order of orders) {
      const d = new Date(order.placed_at);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      const label = `${MONTH_LABELS[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`;
      byMonth.set(key, { label, sort: d.getFullYear() * 12 + d.getMonth(), count: (byMonth.get(key)?.count ?? 0) + 1 });
    }
    return [...byMonth.values()].sort((a, b) => a.sort - b.sort);
  }, [orders]);

  const categories = useMemo(() => {
    const byCategory = new Map();
    let total = 0;
    for (const order of orders) {
      for (const item of order.items) {
        const cat = item.product_category || "Other";
        const value = Number(item.line_total);
        byCategory.set(cat, (byCategory.get(cat) ?? 0) + value);
        total += value;
      }
    }
    return [...byCategory.entries()]
      .map(([name, value]) => ({ name, value, pct: total > 0 ? Math.round((value / total) * 100) : 0, color: CATEGORY_COLORS[name] || OTHER_COLOR }))
      .sort((a, b) => b.value - a.value);
  }, [orders]);

  if (orders.length === 0) return null;

  // Static text only, never a fake interactive dropdown - there's no real
  // date-range filter behind this, so the label only appears when it's
  // actually true of every order shown (otherwise it would misrepresent
  // multi-year history as "this year").
  const thisYear = new Date().getFullYear();
  const allThisYear = orders.every((o) => new Date(o.placed_at).getFullYear() === thisYear);

  return (
    <div className="card card-pad">
      <div className="section-heading" style={{ marginBottom: 14 }}>
        <h3 style={{ margin: 0 }}>Purchase Insights</h3>
        {allThisYear && <span style={{ fontSize: 12, fontWeight: 700, color: "var(--route-blue)" }}>This year</span>}
      </div>

      <div className="purchase-insights-grid" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24, alignItems: "start" }}>
        <div>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: "var(--dark-gray)", marginBottom: 6 }}>Purchase Frequency</div>
          <div style={{ height: 118 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={frequency} margin={{ top: 6, right: 8, bottom: 0, left: 6 }}>
                <CartesianGrid vertical={false} stroke="var(--hairline)" />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: "var(--muted-gray)" }} axisLine={{ stroke: "var(--light-gray)" }} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "var(--muted-gray)" }} axisLine={false} tickLine={false} width={24} />
                <Tooltip content={<FrequencyTooltipCard />} cursor={{ fill: "var(--teal-tint)" }} />
                <Bar dataKey="count" fill="var(--teal)" radius={[3, 3, 0, 0]} maxBarSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: "var(--dark-gray)", marginBottom: 6 }}>Categories</div>
          {/* Donut + legend side by side, matching the mockup */}
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ width: 96, height: 96, flex: "none" }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={categories} dataKey="value" nameKey="name" innerRadius={26} outerRadius={44} stroke="#fff" strokeWidth={2}>
                    {categories.map((c) => (
                      <Cell key={c.name} fill={c.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value, name) => [formatCurrency(value), name]} contentStyle={{ borderRadius: "var(--radius-sm)", border: "1px solid var(--light-gray)", fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            {/* Direct text labels, not color alone — 3 of 6 validated slots read
                under 3:1 contrast on a white card, so the swatch is decorative
                and the name/percentage text carries the actual identity. */}
            <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 5 }}>
              {categories.map((c) => (
                <div key={c.name} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11 }}>
                  <span style={{ width: 8, height: 8, borderRadius: "50%", background: c.color, flex: "none" }} />
                  <span style={{ color: "var(--charcoal)", fontWeight: 600, flex: 1 }}>{c.name}</span>
                  <span style={{ color: "var(--dark-gray)" }}>{c.pct}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
