import Head from "next/head";
import ProductImage from "@/components/ProductImage";
import BrandShell from "@/components/BrandShell";
import { requireBrand, getBrandJson } from "@/lib/brandAuth";
import { STOCK_STATUS_CHIP } from "@/lib/statusChips";

const PAGE_SIZE = 50;

function cannabinoidRange(min, max) {
  if (min == null && max == null) return "-";
  if (min == null) return `≤${Number(max)}%`;
  if (max == null) return `≥${Number(min)}%`;
  return `${Number(min)}-${Number(max)}%`;
}

export default function BrandInventoryPage({ brand, items, total, stores }) {
  return (
    <BrandShell brand={brand}>
      <Head>
        <title>Inventory & Batches | MontKailash brand portal</title>
      </Head>
      <div className="card" style={{ padding: 20, marginBottom: 18 }}>
        <h1 style={{ fontSize: 18, fontWeight: 800, margin: "0 0 4px" }}>Inventory & Batches</h1>
        <p style={{ fontSize: 12.5, color: "var(--muted-gray)", margin: 0 }}>
          Live shelf status for {brand.brand_name}&apos;s {total.toLocaleString()} product{total === 1 ? "" : "s"} across every MontKailash store. Strain
          details come from your product catalogue - batch/lot-level tracking isn&apos;t available yet.
        </p>
      </div>

      {items.length === 0 && <div className="empty-state">No products found for this brand.</div>}

      {items.length > 0 && (
        <div className="table-wrap table-wrap-scroll">
          <table className="mk-table">
            <thead>
              <tr>
                <th></th>
                <th>Product</th>
                <th>Type</th>
                <th className="num-cell">THC</th>
                <th className="num-cell">CBD</th>
                {stores.map((s) => (
                  <th key={s}>{s}</th>
                ))}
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
                  <td style={{ fontWeight: 600 }}>
                    {item.product_name}
                    {item.size && <span style={{ color: "var(--muted-gray)", fontWeight: 500 }}> · {item.size}</span>}
                  </td>
                  <td style={{ color: "var(--dark-gray)" }}>{item.plant_type || "—"}</td>
                  <td className="num-cell">{cannabinoidRange(item.thc_min, item.thc_max)}</td>
                  <td className="num-cell">{cannabinoidRange(item.cbd_min, item.cbd_max)}</td>
                  {item.stock_by_store.map((s) => (
                    <td key={s.store_name}>
                      <span className={`chip ${STOCK_STATUS_CHIP[s.stock_status] || "chip-unknown"}`}>{s.stock_status}</span>
                    </td>
                  ))}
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

  const data = await getBrandJson(`/brand/inventory?limit=${PAGE_SIZE}&offset=0`, req);
  const items = data?.items || [];
  const storeNames = [...new Set(items.flatMap((i) => i.stock_by_store.map((s) => s.store_name)))];

  return {
    props: {
      brand: guard.brand,
      items,
      total: data?.total || 0,
      stores: storeNames,
    },
  };
}
