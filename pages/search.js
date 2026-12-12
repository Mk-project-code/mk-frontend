import Head from "next/head";
import { useRouter } from "next/router";
import Link from "next/link";
import { Search as SearchIcon, ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ProductCard from "@/components/ProductCard";
import ProductFilters, { CATEGORIES } from "@/components/ProductFilters";
import { listProducts, getProductFacets } from "@/lib/api";
import { useCart } from "@/lib/CartContext";
import { useCompare } from "@/lib/CompareContext";
import { getStoreFromRequestCookies } from "@/lib/stores";

// Matches MontKailash.dc.html's isSearch block (lines ~359-402): a format/
// price/etc. sidebar, sticky compare tray, and a no-results state - now
// built on the same real, URL-driven, server-side filtering as /products
// (see ProductFilters.js) instead of this page's original client-side-only
// approach, which only ever filtered/sorted a single fixed 100-item batch
// with no real pagination and no brand/sub-category/THC/craft/etc. filters.
// That gap is exactly what made "select Flower, still see other formats
// mixed in past the batch cutoff" and similar filter complaints possible.

const PAGE_SIZE = 24;

export default function SearchPage({ q, products, total, offset, categoryCounts, facets, error }) {
  const router = useRouter();
  const { addItem } = useCart();
  const { compareIds, toggleCompare } = useCompare();

  function goToOffset(nextOffset) {
    router.push({ pathname: "/search", query: { ...router.query, offset: nextOffset } });
  }

  return (
    <>
      <Head>
        <title>{q ? `“${q}” | Search | MontKailash` : "Search | MontKailash"}</title>
      </Head>
      <Navbar title="Search" />
      <main
        id="main-content"
        className="sidebar-content-grid"
        style={{
          "--sidebar-width": "200px",
          maxWidth: 1360,
          margin: "0 auto",
          padding: "24px 24px 60px",
          gap: 28,
          alignItems: "start",
        }}
      >
        <ProductFilters categoryCounts={categoryCounts} facets={facets} />

        <div style={{ minWidth: 0 }}>
          {q && <h1 style={{ fontSize: 20, margin: "0 0 12px" }}>Results for &ldquo;{q}&rdquo;</h1>}

          <div style={{ fontSize: 14, color: "var(--dark-gray)", marginBottom: 16 }}>
            {total} result{total === 1 ? "" : "s"}
          </div>

          {compareIds.length > 0 && (
            <div
              className="surface-navy"
              style={{
                position: "sticky",
                top: 8,
                zIndex: 10,
                borderRadius: "var(--radius-md)",
                padding: "10px 16px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 14,
                fontSize: 13,
                boxShadow: "var(--shadow-sm)",
              }}
            >
              <div>{compareIds.length} selected for comparison</div>
              {/* #9fe0d8, not the previous one-off #8DE0D3 - same "readable
                  accent text on navy" job .eyebrow-on-dark (globals.css)
                  and AdminShell already use, so there's one value for this
                  instead of two near-identical ones drifting independently. */}
              <Link href="/compare" style={{ display: "inline-flex", alignItems: "center", gap: 4, cursor: "pointer", fontWeight: 700, color: "#9fe0d8" }}>
                Compare <ArrowRight size={14} strokeWidth={2.5} />
              </Link>
            </div>
          )}

          {error && (
            <div role="alert" style={{ background: "var(--red-bg)", color: "var(--red)", padding: 16, borderRadius: "var(--radius-md)" }}>
              Couldn&apos;t load search results right now. Please try again shortly.
            </div>
          )}

          {!error && products.length > 0 && (
            <div className="product-grid">
              {products.map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  compare
                  compareChecked={compareIds.includes(p.id)}
                  onToggleCompare={(product) => toggleCompare(product.id)}
                  onQuickAdd={(product) => addItem(product.id).catch(() => {})}
                />
              ))}
            </div>
          )}

          {!error && products.length === 0 && (
            <div className="card empty-state">
              <div className="empty-state-icon">
                <SearchIcon size={22} strokeWidth={2} />
              </div>
              <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 6, color: "var(--charcoal)" }}>
                {q ? <>No results for &ldquo;{q}&rdquo;</> : "No results"}
              </div>
              <p style={{ fontSize: 13, color: "var(--dark-gray)", margin: "0 0 16px" }}>
                Try a broader term or clear filters. Your search is preserved.
              </p>
              <Link href={{ pathname: "/search", query: { q } }} className="btn btn-primary">
                Clear filters
              </Link>
            </div>
          )}

          {products.length > 0 && (
            <nav aria-label="Pagination" style={{ display: "flex", gap: 12, marginTop: 32, justifyContent: "center" }}>
              <button className="btn btn-secondary" disabled={offset === 0} onClick={() => goToOffset(Math.max(0, offset - PAGE_SIZE))}>
                <ChevronLeft size={16} strokeWidth={2.5} />
                Previous
              </button>
              <button className="btn btn-secondary" disabled={offset + PAGE_SIZE >= total} onClick={() => goToOffset(offset + PAGE_SIZE)}>
                Next
                <ChevronRight size={16} strokeWidth={2.5} />
              </button>
            </nav>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}

export async function getServerSideProps({ query, req }) {
  const store = getStoreFromRequestCookies(req.headers.cookie);
  const q = typeof query.q === "string" ? query.q : "";
  const category = typeof query.category === "string" ? query.category : "";
  const subCategory = typeof query.sub_category === "string" ? query.sub_category : "";
  const brand = typeof query.brand === "string" ? query.brand : "";
  const size = typeof query.size === "string" ? query.size : "";
  const plantType = typeof query.plant_type === "string" ? query.plant_type : "";
  const sort = typeof query.sort === "string" ? query.sort : undefined;
  const maxPrice = query.max_price ? Number(query.max_price) : undefined;
  const thcMin = query.thc_min ? Number(query.thc_min) : undefined;
  const thcMax = query.thc_max ? Number(query.thc_max) : undefined;
  const craft = query.craft === "1" ? true : undefined;
  const ontarioGrown = query.ontario_grown === "1" ? true : undefined;
  // Same defaults as /products' ProductFilters - out-of-stock hidden
  // unless opted back in, unpriced shown unless opted out.
  const hideOutOfStock = query.show_out_of_stock !== "1";
  const hideUnpriced = query.show_unpriced === "0";
  const offset = Number(query.offset) || 0;

  try {
    const [data, facets, ...countData] = await Promise.all([
      listProducts({
        q,
        category,
        subCategory,
        brand,
        size,
        plantType,
        sort,
        maxPrice,
        thcMin,
        thcMax,
        craft,
        ontarioGrown,
        store: store.id,
        hideOutOfStock,
        hideUnpriced,
        limit: PAGE_SIZE,
        offset,
      }),
      getProductFacets({
        q,
        category,
        subCategory,
        brand,
        plantType,
        craft,
        ontarioGrown,
        maxPrice,
        thcMin,
        thcMax,
        hideUnpriced,
      }),
      ...CATEGORIES.map((cat) => listProducts({ q, category: cat, store: store.id, hideOutOfStock, hideUnpriced, limit: 1 })),
    ]);
    const categoryCounts = Object.fromEntries(CATEGORIES.map((cat, i) => [cat, countData[i].total]));

    return { props: { q, products: data.items, total: data.total, offset, categoryCounts, facets } };
  } catch (e) {
    console.error("search getServerSideProps failed:", e);
    return {
      props: {
        q,
        products: [],
        total: 0,
        offset,
        categoryCounts: {},
        facets: { brands: [], sizes: [], plant_types: [], sub_categories: [], thc_bounds: {}, cbd_bounds: {} },
        error: true,
      },
    };
  }
}
