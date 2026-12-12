import Head from "next/head";
import Link from "next/link";
import BrandShell from "@/components/BrandShell";
import ProductImage from "@/components/ProductImage";
import { requireBrand, getBrandJson } from "@/lib/brandAuth";

const PAGE_SIZE = 50;

export default function BrandProductsPage({ brand, items, total }) {
  return (
    <BrandShell brand={brand}>
      <Head>
        <title>Your products | MontKailash brand portal</title>
      </Head>
      <div className="card" style={{ padding: 20, marginBottom: 18 }}>
        <h1 style={{ fontSize: 18, fontWeight: 800, margin: "0 0 4px" }}>Your products</h1>
        <p style={{ fontSize: 12.5, color: "var(--muted-gray)", margin: 0 }}>
          {total.toLocaleString()} product{total === 1 ? "" : "s"} under <strong>{brand.brand_name}</strong>. Edits you submit here are held for marketing
          approval before they go live.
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
                <th>Category</th>
                <th>Sub-category</th>
                <th>Size</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td style={{ width: 44 }}>
                    <Link href={`/brand/products/${item.id}`}>
                      <div style={{ width: 40, height: 40 }}>
                        <ProductImage product={item} imgSizes="40px" fontSize={14} />
                      </div>
                    </Link>
                  </td>
                  <td style={{ fontWeight: 600 }}>
                    <Link href={`/brand/products/${item.id}`} style={{ color: "inherit" }}>
                      {item.product_name}
                    </Link>
                  </td>
                  <td style={{ color: "var(--dark-gray)" }}>{item.category || "—"}</td>
                  <td style={{ color: "var(--dark-gray)" }}>{item.sub_category || "—"}</td>
                  <td style={{ color: "var(--dark-gray)" }}>{item.size || "—"}</td>
                  <td>
                    {item.has_pending_edit ? (
                      <span className="chip chip-low">Edit pending</span>
                    ) : (
                      <span className="chip chip-success">Up to date</span>
                    )}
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

  const data = await getBrandJson(`/brand/products?limit=${PAGE_SIZE}&offset=0`, req);

  return {
    props: {
      brand: guard.brand,
      items: data?.items || [],
      total: data?.total || 0,
    },
  };
}
