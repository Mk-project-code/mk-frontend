import Head from "next/head";
import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, Check } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import AdminShell from "@/components/AdminShell";
import { requireStaffForTab, getAdminJson } from "@/lib/staffAuth";
import { STOCK_STATUS_CHIP } from "@/lib/statusChips";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/utils";
import { useToast } from "@/lib/ToastContext";

// Restructured to match the UX/UI Wireframe Specification's Wireframe 19
// layout exactly: 3 cards on top (Canonical identity / Lot and cannabinoid
// history / Commercial performance), 2 below (Price and stock history /
// Customer discovery signals) - not just the same data points scattered
// across a different card layout. "Stock by store" is folded into
// Canonical identity as one line rather than its own card - this app has
// exactly one real store, so a dedicated per-store breakdown card is
// overkill. Price-edit/delist, which the wireframe's mockup doesn't show
// at all, is folded into Canonical identity too rather than kept as its
// own separate "Pricing & sales" card, since this page needs to stay a
// real governance tool, not just a read view - see mk-backend's
// product_360 comment for what each real number is built from and what's
// deliberately left out (no Lot table exists in this schema, so "Lot and
// cannabinoid history" is catalogue-range facts, not a real per-lot
// table).

function lifecycleLabel(product) {
  if (product.is_delisted) return "Delisted";
  if (product.catalogue_stock_status === "YES") return "Active";
  if (!product.catalogue_stock_status) return "Unknown";
  return product.catalogue_stock_status;
}

function Row({ label, value, children }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13, padding: "7px 0", borderTop: "1px solid var(--hairline)", gap: 10 }}>
      <span style={{ color: "var(--dark-gray)" }}>{label}</span>
      {children ?? <span style={{ fontWeight: 700, textAlign: "right" }}>{value}</span>}
    </div>
  );
}

function SignalCell({ label, value, tracked }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", fontSize: 13 }}>
      <span style={{ color: "var(--dark-gray)" }}>{label}</span>
      <span style={{ fontWeight: 700, color: tracked ? "var(--charcoal)" : "var(--muted-gray)" }}>{tracked ? value : "Not tracked"}</span>
    </div>
  );
}

export default function Product360Page({ staff, data }) {
  const [product, setProduct] = useState(data?.product ?? null);
  const [priceInput, setPriceInput] = useState(data?.product?.retail_price_cad ?? "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const { showToast } = useToast();

  if (!data || !product) {
    return (
      <AdminShell staff={staff}>
        <p style={{ fontSize: 14, color: "var(--dark-gray)" }}>Product not found.</p>
      </AdminShell>
    );
  }

  const { inventory, siblings, lifetime_units_sold, audit_trail, performance, price_history: priceHistory, signals } = data;
  const priceChartData = [...priceHistory]
    .filter((c) => c.new_price != null)
    .reverse()
    .map((c) => ({ date: formatDate(c.created_at), price: Number(c.new_price) }));
  const storeStock = inventory[0]; // exactly one real store - see module comment

  async function savePrice(e) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    const res = await fetch(`/api/admin/products/${product.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ retail_price_cad: priceInput === "" ? null : Number(priceInput) }),
    });
    if (res.ok) {
      setProduct(await res.json());
      setSaved(true);
    } else {
      const body = await res.json().catch(() => ({}));
      showToast(body.detail || "Couldn't save that price.", { variant: "error" });
    }
    setSaving(false);
  }

  async function toggleDelisted() {
    const action = product.is_delisted ? "relist" : "delist";
    const res = await fetch(`/api/admin/products/${product.id}/${action}`, { method: "POST" });
    if (res.ok) {
      setProduct(await res.json());
    } else {
      const body = await res.json().catch(() => ({}));
      showToast(body.detail || `Couldn't ${action} that product.`, { variant: "error" });
    }
  }

  return (
    <AdminShell staff={staff}>
      <Head>
        <title>{product.product_name} | Product 360 | MontKailash Admin</title>
      </Head>
      <Link href="/admin/product360" style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5, fontWeight: 600, color: "var(--dark-gray)", marginBottom: 14 }}>
        <ArrowLeft size={14} strokeWidth={2.25} />
        Search
      </Link>

      <div style={{ display: "flex", gap: 16, alignItems: "flex-start", marginBottom: 4 }}>
        {product.image_url ? (
          <img
            src={product.image_url}
            alt={product.product_name}
            style={{ width: 72, height: 72, objectFit: "contain", background: "#fff", border: "1px solid var(--light-gray)", borderRadius: "var(--radius-sm)", flex: "none" }}
          />
        ) : (
          <div
            style={{ width: 72, height: 72, flex: "none", background: "var(--light-gray)", borderRadius: "var(--radius-sm)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, color: "var(--muted-gray)", textAlign: "center" }}
          >
            No image
          </div>
        )}
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 800, margin: "0 0 4px" }}>Product 360: {product.product_name}</h1>
          <div style={{ fontSize: 13, color: "var(--dark-gray)" }}>Canonical product, catalogue facts, sales and customer signals</div>
        </div>
      </div>

      {siblings.length > 0 && (
        <div style={{ margin: "14px 0 20px" }}>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: "var(--muted-gray)", textTransform: "uppercase", letterSpacing: 0.3, marginBottom: 6 }}>Package size</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <span className="chip" style={{ background: "var(--teal-tint)", color: "var(--teal-700)", fontWeight: 700 }}>
              {product.size}
            </span>
            {siblings.map((s) => (
              <Link
                key={s.id}
                href={`/admin/product360/${s.id}`}
                className="chip"
                style={{ border: "1px solid var(--light-gray)", background: "#fff", color: s.is_delisted ? "var(--muted-gray)" : "var(--dark-gray)", cursor: "pointer" }}
                title={s.is_delisted ? "Delisted" : undefined}
              >
                {s.size}
                {s.is_delisted ? " (delisted)" : ""}
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="grid-3-col" style={{ gap: 20, marginBottom: 20 }}>
        <div className="card card-pad">
          <h3 style={{ margin: "0 0 10px" }}>Canonical identity</h3>
          <Row label="OCS SKU" value={product.ocs_item_number || "—"} />
          <Row label="Brand" value={product.brand || "—"} />
          <Row label="Format" value={[product.category, product.sub_category].filter(Boolean).join(" / ") || "—"} />
          <Row label="Size" value={product.size || "—"} />
          <Row label="Declared type" value={product.plant_type || "—"} />
          <Row label="Lifecycle" value={lifecycleLabel(product)} />
          <Row label="Stock (Burlington)">
            {storeStock ? <span className={`chip ${STOCK_STATUS_CHIP[storeStock.stock_status] || "chip-unknown"}`}>{storeStock.stock_status}</span> : <span style={{ color: "var(--dark-gray)" }}>No record</span>}
          </Row>
          <form onSubmit={savePrice} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 13, padding: "7px 0", borderTop: "1px solid var(--hairline)", gap: 8 }}>
            <span style={{ color: "var(--dark-gray)" }}>Retail price</span>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <input
                type="number"
                step="0.01"
                min="0"
                value={priceInput}
                onChange={(e) => {
                  setPriceInput(e.target.value);
                  setSaved(false);
                }}
                placeholder="Not priced yet"
                className="input"
                style={{ width: 96, padding: "6px 8px", fontSize: 12 }}
              />
              <button type="submit" disabled={saving} className="btn btn-dark btn-sm">
                Save
              </button>
              {saved && <Check size={16} strokeWidth={2.5} color="var(--teal-700)" />}
            </div>
          </form>
          <Row label="Catalogue">
            <button
              type="button"
              onClick={toggleDelisted}
              className="btn btn-secondary btn-sm"
              style={{ borderColor: product.is_delisted ? "var(--teal)" : "var(--red)", color: product.is_delisted ? "var(--teal)" : "var(--red)" }}
            >
              {product.is_delisted ? "Relist" : "Delist"}
            </button>
          </Row>
        </div>

        <div className="card card-pad">
          <h3 style={{ margin: "0 0 10px" }}>Lot and cannabinoid history</h3>
          <Row label="Total THC" value={product.thc_min != null || product.thc_max != null ? `${product.thc_min ?? "—"}–${product.thc_max ?? "—"}%` : "Not reported"} />
          <Row label="Total CBD" value={product.cbd_min != null || product.cbd_max != null ? `${product.cbd_min ?? "—"}–${product.cbd_max ?? "—"}%` : "Not reported"} />
          <Row label="Reported terpenes" value={product.terpenes || "Not reported"} />
          <div style={{ background: "var(--amber-bg)", color: "var(--amber)", borderRadius: "var(--radius-sm)", padding: "8px 10px", fontSize: 11.5, marginTop: 10 }}>
            <strong>Data quality note:</strong> these are catalogue-wide ranges from the OCS import, not exact values for a specific received lot - this schema has no lot/COA table to track that separately.
          </div>
        </div>

        <div className="card card-pad">
          <h3 style={{ margin: "0 0 10px" }}>Commercial performance</h3>
          <Row label="28-day units" value={performance.units_28d} />
          <Row label="Units / day" value={performance.units_per_day} />
          <Row label="Gross margin" value={performance.margin_pct != null ? `${(performance.margin_pct * 100).toFixed(1)}%` : "—"} />
          <Row label="Revenue / day" value={formatCurrency(performance.revenue_per_day)} />
          <Row label="Repeat rate" value={performance.repeat_rate_pct != null ? `${performance.repeat_rate_pct}%` : "No repeat customers yet"} />
          <Row label="Accessory attach" value={performance.accessory_attach_pct != null ? `${performance.accessory_attach_pct}%` : "—"} />
        </div>
      </div>

      <div className="grid-2-col" style={{ gap: 20, marginBottom: 20 }}>
        <div className="card card-pad">
          <h3 style={{ margin: "0 0 4px" }}>Price and stock history</h3>
          <p style={{ fontSize: 12, color: "var(--muted-gray)", margin: "0 0 12px" }}>Real retail_price_cad edits - no stock-quantity history exists to chart alongside it (StoreInventory tracks a status, not a quantity).</p>
          {priceChartData.length < 2 ? (
            <p style={{ fontSize: 13, color: "var(--dark-gray)" }}>Not enough price history to chart yet.</p>
          ) : (
            <div style={{ height: 180 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={priceChartData} margin={{ top: 6, right: 8, bottom: 0, left: 6 }}>
                  <CartesianGrid vertical={false} stroke="var(--hairline)" />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: "var(--muted-gray)" }} axisLine={{ stroke: "var(--light-gray)" }} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: "var(--muted-gray)" }} axisLine={false} tickLine={false} width={44} tickFormatter={(v) => `$${v}`} />
                  <Tooltip formatter={(value) => [formatCurrency(value), "Price"]} contentStyle={{ borderRadius: "var(--radius-sm)", border: "1px solid var(--light-gray)", fontSize: 12 }} />
                  <Line type="monotone" dataKey="price" stroke="var(--teal)" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card card-pad">
          <h3 style={{ margin: "0 0 4px" }}>Customer discovery signals</h3>
          <p style={{ fontSize: 12, color: "var(--muted-gray)", margin: "0 0 12px" }}>
            This app doesn&apos;t track page-view/click events, so those slots read &quot;Not tracked&quot; rather than a fabricated number - the other three are real.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px 20px" }}>
            <SignalCell label="Product views" tracked={false} />
            <SignalCell label="Comparison opens" tracked={false} />
            <SignalCell label="Watchlist adds" value={signals.watchlist_adds} tracked />
            <SignalCell label="Add-to-cart" value={signals.in_carts_now} tracked />
            <SignalCell label="Purchases" value={lifetime_units_sold} tracked />
            <SignalCell label="Similar-product clicks" tracked={false} />
          </div>
        </div>
      </div>

      <div className="card card-pad">
        <h3 style={{ margin: "0 0 10px" }}>Recent audit trail</h3>
        {audit_trail.map((a) => (
          <div key={a.id} style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, padding: "8px 0", borderTop: "1px solid var(--hairline)" }}>
            <span>
              {a.action} · {a.actor}
            </span>
            <span style={{ color: "var(--muted-gray)" }}>{formatDateTime(a.created_at)}</span>
          </div>
        ))}
        {audit_trail.length === 0 && <p style={{ fontSize: 12.5, color: "var(--dark-gray)" }}>No audit entries mention this product.</p>}
      </div>
    </AdminShell>
  );
}

export async function getServerSideProps({ req, params }) {
  const guard = await requireStaffForTab(req, "product360");
  if (guard.redirect) return guard;

  const data = await getAdminJson(`/admin/product360/${params.id}`, req);
  return { props: { staff: guard.staff, data } };
}
