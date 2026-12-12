import Head from "next/head";
import ProductImage from "@/components/ProductImage";
import BrandShell from "@/components/BrandShell";
import { requireBrand, getBrandJson } from "@/lib/brandAuth";
import { formatCurrency } from "@/lib/utils";

const PAGE_SIZE = 50;

function DeltaChip({ pct }) {
  if (pct == null) return <span style={{ color: "var(--muted-gray)" }}>—</span>;
  const value = Number(pct);
  const flat = Math.abs(value) < 0.5;
  const color = flat ? "var(--dark-gray)" : value > 0 ? "var(--red)" : "var(--teal-700)";
  return (
    <span style={{ fontWeight: 700, color, fontVariantNumeric: "tabular-nums" }}>
      {value > 0 ? "+" : ""}
      {value.toFixed(0)}% vs. median
    </span>
  );
}

export default function BrandMarketInsightsPage({ brand, items, total, matchedProducts, unmatchedProducts, avgPriceDeltaPct }) {
  return (
    <BrandShell brand={brand}>
      <Head>
        <title>Market Insights | MontKailash brand portal</title>
      </Head>
      <div className="card" style={{ padding: 20, marginBottom: 18 }}>
        <h1 style={{ fontSize: 18, fontWeight: 800, margin: "0 0 4px" }}>Market Insights</h1>
        <p style={{ fontSize: 12.5, color: "var(--muted-gray)", margin: 0 }}>
          How {brand.brand_name}&apos;s MontKailash retail price compares to real competitor prices scraped from other Ontario retailers.
        </p>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 14, marginBottom: 20 }}>
        <div className="stat-tile">
          <div className="stat-tile-label">Products Matched</div>
          <div className="stat-tile-value">{matchedProducts}</div>
        </div>
        <div className="stat-tile">
          <div className="stat-tile-label">Unmatched Products</div>
          <div className="stat-tile-value">{unmatchedProducts}</div>
        </div>
        <div className="stat-tile">
          <div className="stat-tile-label">Avg. Price vs. Market</div>
          <div className="stat-tile-value">{avgPriceDeltaPct != null ? `${Number(avgPriceDeltaPct) > 0 ? "+" : ""}${Number(avgPriceDeltaPct).toFixed(1)}%` : "—"}</div>
        </div>
      </div>

      {items.length === 0 && <div className="empty-state">No competitor price matches found for this brand&apos;s products yet.</div>}

      {items.length > 0 && (
        <div className="table-wrap table-wrap-scroll">
          <table className="mk-table">
            <thead>
              <tr>
                <th></th>
                <th>Product</th>
                <th className="num-cell">Our Price</th>
                <th className="num-cell">Competitor Low</th>
                <th className="num-cell">Competitor Median</th>
                <th className="num-cell">Competitor High</th>
                <th className="num-cell">Offers</th>
                <th className="num-cell">Position</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.product_id}>
                  <td style={{ width: 44 }}>
                    <div style={{ width: 36, height: 36 }}>
                      <ProductImage product={{ id: item.product_id, product_name: item.product_name, image_url: item.image_url }} imgSizes="36px" fontSize={13} />
                    </div>
                  </td>
                  <td style={{ fontWeight: 600 }}>{item.product_name}</td>
                  <td className="num-cell">{item.our_price != null ? formatCurrency(item.our_price) : "—"}</td>
                  <td className="num-cell">{formatCurrency(item.competitor_low)}</td>
                  <td className="num-cell">{formatCurrency(item.competitor_median)}</td>
                  <td className="num-cell">{formatCurrency(item.competitor_high)}</td>
                  <td className="num-cell">{item.offer_count}</td>
                  <td className="num-cell">
                    <DeltaChip pct={item.price_delta_pct} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </BrandShell>
  );
}

export async function getServerSideProps({ req }) {
  const guard = await requireBrand(req);
  if (guard.redirect) return guard;

  const data = await getBrandJson(`/brand/market-insights?limit=${PAGE_SIZE}&offset=0`, req);

  return {
    props: {
      brand: guard.brand,
      items: data?.items || [],
      total: data?.total || 0,
      matchedProducts: data?.matched_products || 0,
      unmatchedProducts: data?.unmatched_products || 0,
      avgPriceDeltaPct: data?.avg_price_delta_pct ?? null,
    },
  };
}
