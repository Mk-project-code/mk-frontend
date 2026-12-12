import Head from "next/head";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { requireStaffForTab, getAdminJson } from "@/lib/staffAuth";
import CompetitorStoreTable from "@/components/CompetitorStoreTable";
import { PRICING_STATUS_CHIP } from "@/lib/statusChips";
import { formatCurrency } from "@/lib/utils";
import { useToast } from "@/lib/ToastContext";

// The one admin tab explicitly never built in the original conversion (see
// mk-backend/app/routers/admin.py's module docstring) - needed real
// competitor-price data that only exists now via scraper-service. Leaflet
// needs `window`, so the map itself is loaded client-only.
const CompetitorMap = dynamic(() => import("@/components/CompetitorMap"), {
  ssr: false,
  loading: () => <div style={{ height: 420, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--muted-gray)", fontSize: 13 }}>Loading map…</div>,
});

export default function AdminMarketPage({ staff, data }) {
  const { mk_stores: mkStores, competitor_stores: competitorStores, summary } = data;
  const [selectedStoreKey, setSelectedStoreKey] = useState(null);

  return (
    <AdminShell staff={staff}>
      <Head>
        <title>Market &amp; pricing desk | MontKailash Admin</title>
      </Head>
      <h1 style={{ fontSize: 22, fontWeight: 800, margin: "0 0 18px" }}>Market &amp; pricing desk</h1>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 14, marginBottom: 24 }}>
        <div className="stat-tile">
          <div className="stat-tile-label">MK stores</div>
          <div className="stat-tile-value">{mkStores.length}</div>
        </div>
        <div className="stat-tile">
          <div className="stat-tile-label">Competitor stores tracked</div>
          <div className="stat-tile-value">{competitorStores.length}</div>
        </div>
        <div className="stat-tile">
          <div className="stat-tile-label">Products with a price match</div>
          <div className="stat-tile-value">{summary.matched_products.toLocaleString()}</div>
        </div>
        <div className="stat-tile">
          <div className="stat-tile-label">Unmatched listings</div>
          <div className="stat-tile-value">{summary.unmatched_listings.toLocaleString()}</div>
        </div>
        <div className="stat-tile">
          <div className="stat-tile-label">Avg. price delta vs. MK</div>
          <div className="stat-tile-value">{summary.avg_price_delta_pct != null ? `${summary.avg_price_delta_pct.toFixed(1)}%` : "Insufficient data"}</div>
        </div>
      </div>

      <PricingQueue />

      <div className="card card-pad" style={{ marginBottom: 20 }}>
        <h3 style={{ margin: "0 0 12px" }}>Store map</h3>
        <CompetitorMap mkStores={mkStores} competitorStores={competitorStores} selectedKey={selectedStoreKey} />
        <div style={{ display: "flex", gap: 16, marginTop: 12, fontSize: 12, color: "var(--dark-gray)", flexWrap: "wrap" }}>
          <LegendDot color="#0F9B8E" label="MontKailash" />
          <LegendDot color="#C97A2B" label="AGCO registry" />
          <LegendDot color="#7C6FC9" label="bestbangforyourbud.com" />
        </div>
      </div>

      <h3 style={{ margin: "0 0 12px" }}>All store locations</h3>
      <CompetitorStoreTable mkStores={mkStores} competitorStores={competitorStores} selectedKey={selectedStoreKey} onSelectStore={setSelectedStoreKey} />
    </AdminShell>
  );
}

// Brought closer to the UX/UI Wireframe Specification's "Market and
// Pricing Desk" (section 8.2) layout, not just its data - Wireframe 17 is
// a two-pane "Market watchlist" table + "Selected SKU decision" panel,
// restructured to match that exactly rather than the flat inline-action
// list this had before. Deliberately smaller than the spec's
// approve/publish-to-POS/reconcile workflow, because this app's own
// database *is* the live storefront price (there's no separate POS to
// publish to or reconcile against, and no pending-approval state - Apply
// writes immediately - see mk-backend's admin_market.py module comment on
// the pricing-queue endpoint). "Apply" is the same mutation the Items tab
// already exposes; "Revert" restores the real prior price from
// ProductPriceChange history. There's no Median/Rank/7d-change column
// (the queue only computes low/count, not a full distribution) and no
// "change cap" line (the real enforced guardrail is the 10% margin floor,
// not a daily-change limiter this app doesn't implement) - shown as what
// they honestly are instead of matching the mockup's exact field names.
const STATUS_TABS = [
  { key: "all", label: "All" },
  { key: "suggest", label: "Suggest" },
  { key: "blocked", label: "Blocked" },
  { key: "hold", label: "Hold" },
  { key: "stale", label: "Stale" },
];

function PricingQueue() {
  const [status, setStatus] = useState("all");
  const [q, setQ] = useState("");
  const [queryInput, setQueryInput] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const { showToast } = useToast();

  async function load(nextStatus, nextQ) {
    setLoading(true);
    const params = new URLSearchParams({ status: nextStatus, limit: "20" });
    if (nextQ) params.set("q", nextQ);
    const res = await fetch(`/api/admin/market/pricing-queue?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setResult(data);
      setSelectedId((prev) => (data.rows.some((r) => r.product_id === prev) ? prev : (data.rows[0]?.product_id ?? null)));
    }
    setLoading(false);
  }

  useEffect(() => {
    load(status, q);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, q]);

  function runSearch(e) {
    e.preventDefault();
    setQ(queryInput.trim());
  }

  async function applyPrice(row) {
    setBusy(true);
    const res = await fetch(`/api/admin/products/${row.product_id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ retail_price_cad: row.recommended_price }),
    });
    if (res.ok) {
      showToast(`${row.product_name} set to ${formatCurrency(row.recommended_price)}.`);
      load(status, q);
    } else {
      const body = await res.json().catch(() => ({}));
      showToast(body.detail || "Couldn't apply that price.", { variant: "error" });
    }
    setBusy(false);
  }

  async function revertPrice(row) {
    setBusy(true);
    const res = await fetch(`/api/admin/market/pricing-queue/${row.product_id}/revert`, { method: "POST" });
    if (res.ok) {
      showToast(`${row.product_name} reverted to its prior price.`);
      load(status, q);
    } else {
      const body = await res.json().catch(() => ({}));
      showToast(body.detail || "Couldn't revert that price.", { variant: "error" });
    }
    setBusy(false);
  }

  const summary = result?.summary;
  const rows = result?.rows ?? [];
  const selected = rows.find((r) => r.product_id === selectedId) ?? null;

  return (
    <div className="card card-pad" style={{ marginBottom: 20 }}>
      <h3 style={{ margin: "0 0 4px" }}>Pricing terminal</h3>
      <p style={{ fontSize: 12, color: "var(--muted-gray)", margin: "0 0 16px" }}>
        Safe recommendations from matched competitor offers, capped at a 10% margin floor. Evidence older than {summary?.stale_threshold_hours ?? 48}h isn&apos;t used.
      </p>

      {summary && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 12, marginBottom: 16 }}>
          <div className="stat-tile">
            <div className="stat-tile-label">Eligible SKUs</div>
            <div className="stat-tile-value">{summary.eligible_skus}</div>
          </div>
          <div className="stat-tile">
            <div className="stat-tile-label">Price wins</div>
            <div className="stat-tile-value">{summary.price_wins_pct != null ? `${summary.price_wins_pct}%` : "—"}</div>
          </div>
          <div className="stat-tile">
            <div className="stat-tile-label">At floor</div>
            <div className="stat-tile-value">{summary.at_floor_count}</div>
          </div>
          <div className="stat-tile">
            <div className="stat-tile-label">Stale excluded</div>
            <div className="stat-tile-value">{summary.stale_excluded_count}</div>
          </div>
        </div>
      )}

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12, alignItems: "center" }}>
        {STATUS_TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setStatus(t.key)}
            className="chip"
            style={{
              cursor: "pointer",
              border: "1px solid var(--light-gray)",
              background: status === t.key ? "var(--teal-tint)" : "#fff",
              color: status === t.key ? "var(--teal-700)" : "var(--dark-gray)",
            }}
          >
            {t.label}
          </button>
        ))}
        <form onSubmit={runSearch} style={{ display: "flex", gap: 6, marginLeft: "auto" }}>
          <div className="mk-search" style={{ background: "#fff" }}>
            <Search size={14} color="var(--muted-gray)" strokeWidth={2.25} />
            <label htmlFor="pricing-queue-filter" className="skip-link">
              Filter by name or brand
            </label>
            <input id="pricing-queue-filter" value={queryInput} onChange={(e) => setQueryInput(e.target.value)} placeholder="Filter by name or brand…" />
            <button type="submit">Filter</button>
          </div>
        </form>
      </div>

      {loading ? (
        <p style={{ fontSize: 13, color: "var(--dark-gray)" }}>Loading…</p>
      ) : rows.length === 0 ? (
        <p style={{ fontSize: 13, color: "var(--dark-gray)" }}>Nothing in this view right now.</p>
      ) : (
        <div style={{ display: "flex", gap: 20, alignItems: "flex-start", flexWrap: "wrap" }}>
          <div className="table-wrap table-wrap-scroll" style={{ flex: "2 1 420px", minWidth: 320 }}>
            <table className="mk-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th className="num-cell">Our</th>
                  <th className="num-cell">Low</th>
                  <th className="num-cell">Offers</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={row.product_id}
                    onClick={() => setSelectedId(row.product_id)}
                    style={{ cursor: "pointer", background: row.product_id === selectedId ? "var(--teal-tint)" : undefined }}
                  >
                    <td style={{ fontWeight: 600 }}>{row.product_name}</td>
                    <td className="num-cell">{formatCurrency(row.our_price)}</td>
                    <td className="num-cell">{row.competitor_low != null ? formatCurrency(row.competitor_low) : "—"}</td>
                    <td className="num-cell">{row.competitor_offer_count}</td>
                    <td>
                      <span className={`chip ${PRICING_STATUS_CHIP[row.status] || "chip-unknown"}`}>{row.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card card-pad" style={{ flex: "1 1 280px", minWidth: 260, boxShadow: "none", border: "1px solid var(--light-gray)" }}>
            <h4 style={{ margin: "0 0 2px", fontSize: 14, fontWeight: 800 }}>Selected SKU decision</h4>
            {!selected ? (
              <p style={{ fontSize: 13, color: "var(--dark-gray)" }}>Select a row to review it.</p>
            ) : (
              <>
                <p style={{ fontSize: 12.5, color: "var(--dark-gray)", margin: "0 0 12px" }}>{selected.product_name}</p>

                {selected.status === "suggest" || selected.status === "blocked" ? (
                  <div style={{ background: selected.status === "blocked" ? "var(--amber-bg)" : "var(--teal-tint)", borderRadius: "var(--radius-sm)", padding: "10px 12px", marginBottom: 12 }}>
                    <div style={{ fontSize: 11.5, fontWeight: 700, color: selected.status === "blocked" ? "var(--amber)" : "var(--teal-700)", textTransform: "uppercase", letterSpacing: 0.3 }}>
                      Recommendation
                    </div>
                    <div style={{ fontSize: 18, fontWeight: 800 }}>{formatCurrency(selected.recommended_price)}</div>
                    <div style={{ fontSize: 12, color: "var(--dark-gray)" }}>
                      {selected.status === "blocked" ? "Capped at the 10% margin floor - the competitor is priced lower than that." : "Safe decrease to match the lowest fresh competitor offer."}
                    </div>
                  </div>
                ) : (
                  <div style={{ background: "var(--light-gray)", borderRadius: "var(--radius-sm)", padding: "10px 12px", marginBottom: 12, fontSize: 12.5, color: "var(--dark-gray)" }}>
                    {selected.status === "stale" ? "No fresh competitor evidence - nothing to recommend from." : "Already at the best safe price. No change needed."}
                  </div>
                )}

                <Row label="Our price" value={formatCurrency(selected.our_price)} />
                <Row label="Lowest verified comparable" value={selected.competitor_low != null ? formatCurrency(selected.competitor_low) : "—"} />
                <Row label="Landed cost" value={selected.cost != null ? formatCurrency(selected.cost) : "—"} />
                <Row label="Margin at our price" value={selected.margin_pct != null ? `${(selected.margin_pct * 100).toFixed(1)}%` : "—"} />

                <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
                  {(selected.status === "suggest" || selected.status === "blocked") && (
                    <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => applyPrice(selected)}>
                      Approve {formatCurrency(selected.recommended_price)}
                    </button>
                  )}
                  {selected.last_change && (
                    <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => revertPrice(selected)}>
                      Revert
                    </button>
                  )}
                </div>

                <div style={{ fontSize: 11, color: "var(--muted-gray)", marginTop: 14, paddingTop: 10, borderTop: "1px solid var(--hairline)" }}>
                  Audit evidence: {selected.competitor_offer_count} eligible offer{selected.competitor_offer_count === 1 ? "" : "s"} · {selected.competitor_excluded_count} excluded (stale) · 10%
                  margin-floor rule
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, padding: "6px 0", borderTop: "1px solid var(--hairline)" }}>
      <span style={{ color: "var(--dark-gray)" }}>{label}</span>
      <span style={{ fontWeight: 700 }}>{value}</span>
    </div>
  );
}

function LegendDot({ color, label }) {
  return (
    <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
      <span style={{ width: 10, height: 10, borderRadius: "50%", background: color, display: "inline-block" }} />
      {label}
    </span>
  );
}

export async function getServerSideProps({ req }) {
  const guard = await requireStaffForTab(req, "market");
  if (guard.redirect) return guard;

  const data = await getAdminJson("/admin/market", req);
  return {
    props: {
      staff: guard.staff,
      data: data ?? { mk_stores: [], competitor_stores: [], summary: { matched_products: 0, unmatched_listings: 0, avg_price_delta_pct: null } },
    },
  };
}
