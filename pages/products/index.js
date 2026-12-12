import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { ChevronLeft, ChevronRight, SearchX, Search, Scale, Info } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ProductCard from "@/components/ProductCard";
import ProductFilters, { CATEGORIES } from "@/components/ProductFilters";
import EmptyState from "@/components/EmptyState";
import SearchAutocomplete from "@/components/SearchAutocomplete";
import { listProducts, getProductFacets } from "@/lib/api";
import { useCart } from "@/lib/CartContext";
import { useCompare } from "@/lib/CompareContext";
import { getStoreFromRequestCookies } from "@/lib/stores";

const PAGE_SIZE = 24;

export default function ProductsPage({ products, total, offset, q, categoryCounts, facets, error, storeShort }) {
  const router = useRouter();
  const { addItem } = useCart();
  const { compareIds } = useCompare();

  function goToOffset(nextOffset) {
    router.push({ pathname: "/products", query: { ...router.query, offset: nextOffset } });
  }

  return (
    <>
      <Head>
        <title>Shop | MontKailash</title>
      </Head>
      <Navbar
        title="Shop"
        headerAction={
          <Link href="/compare" aria-label="Compare" style={{ display: "flex", alignItems: "center", gap: 4, color: "var(--deep-navy)" }}>
            <Scale size={20} strokeWidth={2.25} />
            {compareIds.length > 0 && (
              <span style={{ fontSize: 11, fontWeight: 700, color: "var(--teal-700)" }}>{compareIds.length}</span>
            )}
          </Link>
        }
      />
      <main
        id="main-content"
        className="sidebar-content-grid shop-main"
        style={{ "--sidebar-width": "200px", maxWidth: 1360, margin: "0 auto", padding: "var(--space-8) 24px 60px", gap: 28, alignItems: "start" }}
      >
        {/* Mobile only - the full Navbar search bar is hidden on every
            subpage below 767px now (Navbar.js's back+title mobile header,
            matching the mobile app's MkScreenHeader), so Shop needs its
            own, matching shop_screen.dart's own search bar under its
            title/compare row. Hidden on desktop, where Navbar's search is
            still visible in the topbar. */}
        <div className="shop-mobile-search">
          <SearchAutocomplete
            id="shop-mobile-search"
            formClassName="mk-search-inline"
            showLeadingIcon={false}
            buttonLabel={<Search size={15} strokeWidth={2.5} />}
          />
        </div>

        <ProductFilters categoryCounts={categoryCounts} facets={facets} />

        {/* Mobile only - matches Navbar.js's .mk-disclaimer-shop comment:
            the shared disclaimer bar is hidden on mobile specifically for
            this page so it can sit here instead, after Filters, per the
            requested Title -> Search -> Filters -> store-prices order. */}
        <div className="shop-mobile-disclaimer">
          <Info size={13} strokeWidth={2.5} />
          Prices shown for MontKailash {storeShort}.
        </div>

        <div style={{ minWidth: 0 }}>
          <h1 className="page-heading-mobile-dup">Shop</h1>
          <p style={{ color: "var(--dark-gray)", marginTop: "var(--space-2)" }}>
            {q ? (
              <>
                {total} result{total === 1 ? "" : "s"} for &ldquo;{q}&rdquo;
              </>
            ) : (
              <>{total} products</>
            )}
          </p>

          {error && (
            <div
              role="alert"
              style={{
                marginTop: "var(--space-6)",
                background: "var(--red-bg)",
                color: "var(--red)",
                padding: "var(--space-4)",
                borderRadius: "var(--radius-md)",
              }}
            >
              Couldn&apos;t load products right now. Please try again shortly.
            </div>
          )}

          <div
            className="product-grid"
            style={{
              marginTop: "var(--space-8)",
            }}
          >
            {products.map((p) => (
              <ProductCard key={p.id} product={p} onQuickAdd={(product) => addItem(product.id).catch(() => {})} />
            ))}
          </div>

          {!error && products.length === 0 && (
            <div style={{ marginTop: "var(--space-6)" }}>
              <EmptyState
                icon={SearchX}
                title="No products matched your filters"
                description="Try clearing a filter or two. Your search is preserved."
                actionHref={{ pathname: "/products", query: q ? { q } : {} }}
                actionLabel="Clear filters"
              />
            </div>
          )}

          {products.length > 0 && (
            <nav
              aria-label="Pagination"
              style={{ display: "flex", gap: "var(--space-3)", marginTop: "var(--space-8)", justifyContent: "center" }}
            >
              <button
                className="btn btn-secondary"
                disabled={offset === 0}
                onClick={() => goToOffset(Math.max(0, offset - PAGE_SIZE))}
              >
                <ChevronLeft size={16} strokeWidth={2.5} />
                Previous
              </button>
              <button
                className="btn btn-secondary"
                disabled={offset + PAGE_SIZE >= total}
                onClick={() => goToOffset(offset + PAGE_SIZE)}
              >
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
  const storeShort = store.short;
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
  // Out-of-stock items are hidden by default ("Show out of stock" in
  // ProductFilters opts back in); unpriced items are shown by default
  // ("Show items not priced yet" is checked by default there too - opting
  // out sets show_unpriced=0). The backend params themselves default to
  // false/inclusive so every other caller (homepage rails, similar
  // products, compare, admin) keeps today's permissive behavior unchanged.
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

    return { props: { products: data.items, total: data.total, offset, q, categoryCounts, facets, storeShort } };
  } catch {
    return {
      props: {
        products: [],
        total: 0,
        offset,
        q,
        categoryCounts: {},
        facets: { brands: [], sizes: [], plant_types: [], thc_bounds: {}, cbd_bounds: {} },
        error: true,
        storeShort,
      },
    };
  }
}
