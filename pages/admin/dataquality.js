import Head from "next/head";
import Link from "next/link";
import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { requireStaffForTab, getAdminJson } from "@/lib/staffAuth";
import { formatCurrency, formatDateTime } from "@/lib/utils";
import { useToast } from "@/lib/ToastContext";

// Real data-quality signal - products missing a price/image/description -
// computed live, not a stored "issue" concept the prototype's own
// "Data quality & source operations" tab implies (schema-drift alerts,
// source reconciliation). That needs infrastructure this conversion
// doesn't have; this is the honest subset that's actually computable from
// what's in `products` today. Source health and the unmatched-listings
// match queue below are newer, real additions - see mk-backend's
// admin.py data-quality section comment for exactly what they're built
// from and what's still deliberately left out.

const SOURCE_STATE_CHIP = { healthy: "chip-instock", degraded: "chip-low", failed: "chip-out", never_run: "chip-unknown" };
const SOURCE_STATE_LABEL = { healthy: "Healthy", degraded: "Degraded", failed: "Failed", never_run: "Never run" };
const RUN_STATUS_CHIP = { succeeded: "chip-instock", failed: "chip-out", running: "chip-low", queued: "chip-unknown" };

function Panel({ title, count, sample }) {
  return (
    <div className="card card-pad">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 10 }}>
        <h3 style={{ margin: 0 }}>{title}</h3>
        <span style={{ fontSize: 18, fontWeight: 800, color: "var(--amber)" }}>{count}</span>
      </div>
      {sample.map((p) => (
        <Link key={p.id} href={`/admin/product360/${p.id}`} style={{ display: "block", fontSize: 12.5, padding: "6px 0", borderTop: "1px solid var(--hairline)", color: "var(--charcoal)" }}>
          {p.product_name}
        </Link>
      ))}
      {sample.length === 0 && <p style={{ fontSize: 12.5, color: "var(--dark-gray)", margin: "6px 0 0" }}>None found.</p>}
    </div>
  );
}

function MatchRow({ row, onMatched }) {
  const [productId, setProductId] = useState("");
  const [busy, setBusy] = useState(false);
  const { showToast } = useToast();

  async function match(e) {
    e.preventDefault();
    if (!productId) return;
    setBusy(true);
    const res = await fetch(`/api/admin/dataquality/match/${row.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ product_id: Number(productId) }),
    });
    if (res.ok) {
      showToast(`Matched to product #${productId}.`);
      onMatched(row.id);
    } else {
      const body = await res.json().catch(() => ({}));
      showToast(body.detail || "Couldn't match that listing.", { variant: "error" });
    }
    setBusy(false);
  }

  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "10px 0", borderTop: "1px solid var(--hairline)" }}>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ fontSize: 13, fontWeight: 700 }}>{row.product_name_raw}</div>
        <div style={{ fontSize: 12, color: "var(--dark-gray)" }}>
          {row.brand_raw || "Unknown brand"} · {row.size_raw || "Unknown size"} · {formatCurrency(row.price)} · {row.source} · scraped {formatDateTime(row.scraped_at)}
        </div>
      </div>
      <form onSubmit={match} style={{ display: "flex", gap: 6, flex: "none" }}>
        <input
          type="number"
          value={productId}
          onChange={(e) => setProductId(e.target.value)}
          placeholder="Product ID"
          className="input"
          style={{ width: 100, padding: "6px 8px", fontSize: 12 }}
        />
        <button type="submit" disabled={busy || !productId} className="btn btn-secondary btn-sm">
          Match
        </button>
      </form>
    </div>
  );
}

export default function DataQualityPage({ staff, data }) {
  const [matchSample, setMatchSample] = useState(data.match_queue.sample);

  return (
    <AdminShell staff={staff}>
      <Head>
        <title>Data quality | MontKailash Admin</title>
      </Head>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 18 }}>
        <div
          style={{
            width: 36,
            height: 36,
            borderRadius: "50%",
            background: "var(--teal-tint)",
            color: "var(--teal-700)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flex: "none",
          }}
        >
          <ShieldCheck size={18} strokeWidth={2} />
        </div>
        <h1 style={{ fontSize: 22, fontWeight: 800 }}>Data quality</h1>
      </div>

      <div className="card card-pad" style={{ marginBottom: 24 }}>
        <h3 style={{ margin: "0 0 4px" }}>Source health</h3>
        <p style={{ fontSize: 12, color: "var(--muted-gray)", margin: "0 0 12px" }}>
          Derived from real scrape job history - see <Link href="/admin/scraping">Scraping controls</Link> to trigger a run or change a source&apos;s auto-run schedule.
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
          {data.source_health.map((s) => (
            <div key={s.job_type} className="card card-pad" style={{ boxShadow: "none", border: "1px solid var(--light-gray)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 6 }}>
                <span style={{ fontSize: 13, fontWeight: 700 }}>{s.label}</span>
                <span className={`chip ${SOURCE_STATE_CHIP[s.state] || "chip-unknown"}`}>{SOURCE_STATE_LABEL[s.state] || s.state}</span>
              </div>
              <div style={{ fontSize: 12, color: "var(--dark-gray)", marginBottom: s.recent_runs.length > 0 ? 8 : 0 }}>
                {s.last_success_at ? `Last succeeded ${formatDateTime(s.last_success_at)}` : "Never succeeded"}
                {s.recent_failures > 0 ? ` · ${s.recent_failures} recent failure${s.recent_failures === 1 ? "" : "s"}` : ""}
              </div>
              {s.recent_runs.length > 0 && (
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  {s.recent_runs.map((run) => (
                    <div key={run.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, fontSize: 11.5, borderTop: "1px solid var(--hairline)", paddingTop: 4 }}>
                      <span style={{ color: "var(--dark-gray)" }}>
                        {formatDateTime(run.started_at)} · {run.triggered_by}
                      </span>
                      <span className={`chip ${RUN_STATUS_CHIP[run.status] || "chip-unknown"}`} style={{ flex: "none" }}>
                        {run.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="card card-pad" style={{ marginBottom: 24 }}>
        <h3 style={{ margin: "0 0 4px" }}>Match queue</h3>
        <p style={{ fontSize: 12, color: "var(--muted-gray)", margin: "0 0 4px" }}>
          {data.match_queue.unmatched_count.toLocaleString()} competitor listings the scraper couldn&apos;t confidently match on its own. Link a listing to the right product by ID (find it via
          Product 360 search).
        </p>
        {matchSample.length === 0 ? (
          <p style={{ fontSize: 13, color: "var(--dark-gray)", marginTop: 8 }}>Nothing in this sample right now.</p>
        ) : (
          matchSample.map((row) => <MatchRow key={row.id} row={row} onMatched={(id) => setMatchSample((prev) => prev.filter((r) => r.id !== id))} />)
        )}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 18 }}>
        <Panel title="Missing price" count={data.counts.missing_price} sample={data.missing_price_sample} />
        <Panel title="Missing image" count={data.counts.missing_image} sample={data.missing_image_sample} />
        <Panel title="Missing description" count={data.counts.missing_description} sample={data.missing_description_sample} />
        <Panel title="Negative price" count={data.counts.negative_price} sample={data.negative_price_sample} />
        <Panel title="Invalid THC range" count={data.counts.invalid_thc_range} sample={data.invalid_thc_range_sample} />
        <Panel title="Invalid CBD range" count={data.counts.invalid_cbd_range} sample={data.invalid_cbd_range_sample} />
      </div>
    </AdminShell>
  );
}

export async function getServerSideProps({ req }) {
  const guard = await requireStaffForTab(req, "dataquality");
  if (guard.redirect) return guard;

  const data = (await getAdminJson("/admin/dataquality", req)) ?? {
    counts: { missing_price: 0, missing_image: 0, missing_description: 0, negative_price: 0, invalid_thc_range: 0, invalid_cbd_range: 0 },
    missing_price_sample: [],
    missing_image_sample: [],
    missing_description_sample: [],
    negative_price_sample: [],
    invalid_thc_range_sample: [],
    invalid_cbd_range_sample: [],
    source_health: [],
    match_queue: { unmatched_count: 0, sample: [] },
  };
  return { props: { staff: guard.staff, data } };
}
