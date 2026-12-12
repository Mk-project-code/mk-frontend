import Head from "next/head";
import { useState } from "react";
import Link from "next/link";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import {
  Package,
  Boxes,
  Megaphone,
  DollarSign,
  Settings as SettingsIcon,
  CalendarClock,
  ImageOff,
} from "lucide-react";
import BrandShell from "@/components/BrandShell";
import EmptyState from "@/components/EmptyState";
import ProductImage from "@/components/ProductImage";
import TrendDelta from "@/components/TrendDelta";
import DateRangePicker from "@/components/admin/DateRangePicker";
import { requireBrand, getBrandJson } from "@/lib/brandAuth";
import { formatCurrency } from "@/lib/utils";
import { CATEGORY_COLORS, OTHER_COLOR } from "@/lib/chartColors";

const WEEK_OPTIONS = [8, 12, 26];

function TrendChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="card" style={{ padding: "8px 12px", border: "1px solid var(--light-gray)", boxShadow: "var(--shadow-sm)" }}>
      <div style={{ fontSize: 11.5, color: "var(--dark-gray)", fontWeight: 600, marginBottom: 4 }}>{label}</div>
      {payload.map((p) => (
        <div key={p.dataKey} style={{ fontSize: 12.5, color: p.color, fontWeight: 700 }}>
          {p.dataKey === "brand_revenue" ? "Your brand: " : "Overall market: "}
          {formatCurrency(p.value)}
        </div>
      ))}
    </div>
  );
}

function ProductRow({ product }) {
  return (
    <Link
      href={`/brand/products/${product.product_id}`}
      style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 0", borderTop: "1px solid var(--hairline)", color: "inherit" }}
    >
      <div style={{ width: 36, height: 36, flex: "none" }}>
        <ProductImage product={{ id: product.product_id, product_name: product.product_name, image_url: product.image_url }} imgSizes="36px" fontSize={14} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{product.product_name}</div>
        {product.sku && <div style={{ fontSize: 11, color: "var(--muted-gray)" }}>SKU: {product.sku}</div>}
      </div>
      <div style={{ textAlign: "right", flex: "none" }}>
        <div style={{ fontSize: 13, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{product.qty.toLocaleString()} units</div>
        <TrendDelta current={product.qty} previous={product.previous_qty} />
      </div>
    </Link>
  );
}

export default function BrandHomePage({ brand, dashboard: initial, range: initialRange }) {
  const [dashboard, setDashboard] = useState(initial);
  const [range, setRange] = useState(initialRange);
  const [customStart, setCustomStart] = useState(null);
  const [customEnd, setCustomEnd] = useState(null);
  const [weeks, setWeeks] = useState(12);

  async function refresh(nextRange, nextCustomStart, nextCustomEnd, nextWeeks = weeks) {
    setRange(nextRange);
    setCustomStart(nextCustomStart);
    setCustomEnd(nextCustomEnd);
    setWeeks(nextWeeks);
    const params = new URLSearchParams({ range: nextRange, weeks: String(nextWeeks) });
    if (nextRange === "custom") {
      params.set("range_start", nextCustomStart);
      params.set("range_end", nextCustomEnd);
    }
    const res = await fetch(`/api/brand/dashboard?${params.toString()}`);
    if (res.ok) setDashboard(await res.json());
  }

  const categoryMax = Math.max(1, ...dashboard.category_performance.map((c) => Number(c.pct_of_total)));

  return (
    <BrandShell brand={brand}>
      <Head>
        <title>Home | MontKailash brand portal</title>
      </Head>

      <div style={{ marginBottom: 22 }}>
        <h1 style={{ fontSize: 23, fontWeight: 600, margin: "0 0 2px", color: "var(--route-blue)" }}>Welcome back, {brand.name}</h1>
        <p style={{ margin: 0, fontSize: 12.5, color: "var(--dark-gray)" }}>Here&apos;s how {brand.brand_name} is performing at MontKailash.</p>
      </div>

      <div className="section-heading" style={{ marginBottom: 14, flexWrap: "wrap", gap: 10 }}>
        <h2 style={{ fontSize: 16, fontWeight: 800, margin: 0 }}>Performance</h2>
        <DateRangePicker value={range} customStart={customStart} customEnd={customEnd} onChange={refresh} />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 14, marginBottom: 24 }}>
        <div className="stat-tile">
          <div className="stat-tile-label">Total Sales</div>
          <div className="stat-tile-value">{formatCurrency(dashboard.total_sales.current)}</div>
          <TrendDelta current={dashboard.total_sales.current} previous={dashboard.total_sales.previous} />
        </div>
        <div className="stat-tile">
          <div className="stat-tile-label">Units Sold</div>
          <div className="stat-tile-value">{Number(dashboard.units_sold.current).toLocaleString()}</div>
          <TrendDelta current={dashboard.units_sold.current} previous={dashboard.units_sold.previous} />
        </div>
        <div className="stat-tile">
          <div className="stat-tile-label">Market Share (Our Stores)</div>
          <div className="stat-tile-value">{Number(dashboard.market_share_pct.current).toFixed(1)}%</div>
          <TrendDelta current={dashboard.market_share_pct.current} previous={dashboard.market_share_pct.previous} />
        </div>
        <div className="stat-tile">
          <div className="stat-tile-label">Active SKUs Sold</div>
          <div className="stat-tile-value">{dashboard.active_skus.current}</div>
          <TrendDelta current={dashboard.active_skus.current} previous={dashboard.active_skus.previous} />
        </div>
      </div>

      <div className="grid-2-col" style={{ gap: 20, marginBottom: 20 }}>
        <div className="card card-pad">
          <div className="section-heading" style={{ marginBottom: 12 }}>
            <h3 style={{ margin: 0 }}>Sales Performance</h3>
            <select
              className="input"
              style={{ width: "auto", padding: "6px 10px", fontSize: 12.5 }}
              value={weeks}
              onChange={(e) => refresh(range, customStart, customEnd, Number(e.target.value))}
            >
              {WEEK_OPTIONS.map((w) => (
                <option key={w} value={w}>
                  Last {w} Weeks
                </option>
              ))}
            </select>
          </div>
          <div style={{ display: "flex", gap: 12, fontSize: 11.5, color: "var(--dark-gray)", marginBottom: 8 }}>
            <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--teal)" }} />
              Your Brand
            </span>
            <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--light-gray)" }} />
              Overall Market
            </span>
          </div>
          {dashboard.sales_trend.length > 0 ? (
            <div style={{ height: 220 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dashboard.sales_trend} margin={{ top: 6, right: 8, bottom: 0, left: 6 }}>
                  <CartesianGrid vertical={false} stroke="var(--hairline)" />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: "var(--muted-gray)" }} axisLine={{ stroke: "var(--light-gray)" }} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: "var(--muted-gray)" }} axisLine={false} tickLine={false} width={48} tickFormatter={(v) => `$${v}`} />
                  <Tooltip content={<TrendChartTooltip />} cursor={{ stroke: "var(--light-gray)" }} />
                  <Area type="monotone" dataKey="market_revenue" stroke="var(--light-gray)" fill="var(--cream)" strokeWidth={2} />
                  <Area type="monotone" dataKey="brand_revenue" stroke="var(--teal)" fill="var(--teal-tint)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p style={{ fontSize: 13, color: "var(--dark-gray)" }}>No orders in this range.</p>
          )}
        </div>

        <div className="card card-pad">
          <h3 style={{ margin: "0 0 12px" }}>Category Performance</h3>
          {dashboard.category_performance.length > 0 ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {dashboard.category_performance.map((c) => (
                <div key={c.category} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <div style={{ width: 90, flex: "none", fontSize: 12.5, color: "var(--charcoal)", fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {c.category}
                  </div>
                  <div style={{ flex: 1, background: "var(--cream)", borderRadius: 4, height: 10, overflow: "hidden" }}>
                    <div
                      style={{
                        width: `${(Number(c.pct_of_total) / categoryMax) * 100}%`,
                        height: "100%",
                        background: CATEGORY_COLORS[c.category] || OTHER_COLOR,
                        borderRadius: 4,
                      }}
                    />
                  </div>
                  <div style={{ width: 40, flex: "none", textAlign: "right", fontSize: 12.5, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
                    {Number(c.pct_of_total).toFixed(0)}%
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p style={{ fontSize: 13, color: "var(--dark-gray)" }}>No orders in this range.</p>
          )}
        </div>
      </div>

      <div className="grid-2-col" style={{ gap: 20, marginBottom: 20 }}>
        <div className="card card-pad">
          <h3 style={{ margin: "0 0 4px" }}>Top Performing Products</h3>
          {dashboard.top_products.length > 0 ? (
            dashboard.top_products.map((p) => <ProductRow key={p.product_id} product={p} />)
          ) : (
            <p style={{ fontSize: 13, color: "var(--dark-gray)" }}>No sales in this range.</p>
          )}
        </div>
        <div className="card card-pad">
          <h3 style={{ margin: "0 0 4px" }}>Slowest Moving Products</h3>
          {dashboard.slowest_products.length > 0 ? (
            dashboard.slowest_products.map((p) => <ProductRow key={p.product_id} product={p} />)
          ) : (
            <p style={{ fontSize: 13, color: "var(--dark-gray)" }}>No sales in this range.</p>
          )}
        </div>
      </div>

      <div className="card card-pad" style={{ marginBottom: 20 }}>
        <h3 style={{ margin: "0 0 12px" }}>Quick Actions</h3>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12 }}>
          {[
            { icon: Package, title: "Manage Products", description: "Browse your catalogue and submit edits.", href: "/brand/products" },
            { icon: Boxes, title: "Inventory & Batches", description: "Track batch codes and strain details.", href: "/brand/inventory" },
            { icon: Megaphone, title: "Marketing & Events", description: "Propose a campaign, event or pop-up.", href: "/brand/marketing" },
            { icon: DollarSign, title: "Payouts", description: "See your current rates and statements.", href: "/brand/payouts" },
            { icon: SettingsIcon, title: "Settings", description: "Account details and notification preferences.", href: "/brand/settings" },
          ].map((action) => (
            <Link key={action.href} href={action.href} className="card card-interactive" style={{ padding: 14, color: "inherit" }}>
              <action.icon size={18} strokeWidth={2} color="var(--teal-700)" style={{ marginBottom: 8 }} />
              <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 4 }}>{action.title}</div>
              <div style={{ fontSize: 11.5, color: "var(--dark-gray)" }}>{action.description}</div>
            </Link>
          ))}
        </div>
      </div>

      <div className="grid-2-col" style={{ gap: 20 }}>
        <div className="card card-pad">
          <div className="section-heading" style={{ marginBottom: 4 }}>
            <h3 style={{ margin: 0 }}>Incomplete Product Information</h3>
            {dashboard.incomplete_products.length > 0 && <span className="chip chip-low">{dashboard.incomplete_products.length} items</span>}
          </div>
          {dashboard.incomplete_products.length > 0 ? (
            <div className="table-wrap table-wrap-scroll">
              <table className="mk-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Missing Information</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {dashboard.incomplete_products.map((p) => (
                    <tr key={p.product_id}>
                      <td style={{ fontWeight: 600 }}>{p.product_name}</td>
                      <td style={{ color: "var(--dark-gray)" }}>Missing: {p.missing_fields.join(", ")}</td>
                      <td>
                        <Link href={`/brand/products/${p.product_id}`} className="btn btn-primary" style={{ padding: "5px 12px", fontSize: 12 }}>
                          Complete
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState icon={ImageOff} title="All caught up" description="Every product has a photo, description and cannabinoid profile." className="empty-state" />
          )}
        </div>

        <div className="card card-pad">
          <h3 style={{ margin: "0 0 4px" }}>Upcoming Opportunities</h3>
          <EmptyState
            icon={CalendarClock}
            title="Coming soon"
            description="Store pop-ups, campaigns and product launches will show up here once Marketing & Events is live."
            className="empty-state"
          />
        </div>
      </div>
    </BrandShell>
  );
}

export async function getServerSideProps({ req, query }) {
  const guard = await requireBrand(req);
  if (guard.redirect) return guard;

  const range = typeof query.range === "string" ? query.range : "last_30d";
  const params = new URLSearchParams({ range, weeks: "12" });
  if (range === "custom" && query.range_start && query.range_end) {
    params.set("range_start", query.range_start);
    params.set("range_end", query.range_end);
  }

  const dashboard = await getBrandJson(`/brand/dashboard?${params.toString()}`, req);

  return {
    props: {
      brand: guard.brand,
      dashboard: dashboard || {
        range,
        total_sales: { current: 0, previous: 0 },
        units_sold: { current: 0, previous: 0 },
        market_share_pct: { current: 0, previous: 0 },
        active_skus: { current: 0, previous: 0 },
        category_performance: [],
        top_products: [],
        slowest_products: [],
        sales_trend: [],
        incomplete_products: [],
      },
      range,
    },
  };
}
