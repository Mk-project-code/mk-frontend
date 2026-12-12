import Head from "next/head";
import { useEffect, useMemo, useState } from "react";
import { X, GitCompare } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ProductImage from "@/components/ProductImage";
import { useCart } from "@/lib/CartContext";
import { useCompare } from "@/lib/CompareContext";
import { stockMeta, truncatePotency, pricePerGram } from "@/lib/productDisplay";
import { getStoredLocation } from "@/lib/location";
import EmptyState from "@/components/EmptyState";
import { formatCurrency } from "@/lib/utils";

// Matches MontKailash.dc.html's isCompare block (lines ~581-621): up to 4
// products side by side, a "show differences only" toggle, remove (x) per
// column, add-to-cart per column, and an empty state.
//
// "Local low/median/high" is real now, from the same
// scraper-service/sources/competitor_pricing.py data the PDP's price-market
// table uses (see products/[id].js) - shows "No nearby offers found" per
// column when that product hasn't matched any scraped listing, which is a
// common, honest result, not an error. Still left out: "Compare nearby
// stores" (a bigger feature - distance-aware store search).

function rowsFor(products, marketByProduct, location) {
  const marketLabel = location?.postalCode
    ? `Low / median / high (within ${location.radiusKm} km)`
    : "Local low / median / high";
  const defs = [
    { label: "Package", value: (p) => p.size || "—" },
    { label: "Price", value: (p) => (p.retail_price_cad != null ? formatCurrency(p.retail_price_cad) : "Not priced yet") },
    { label: "Price per g", value: (p) => { const ppg = pricePerGram(p); return ppg != null ? `${formatCurrency(ppg)}/g` : "—"; } },
    { label: "Stock", value: (p) => stockMeta(p).label },
    { label: "Declared type", value: (p) => p.plant_type || "—" },
    // Accessories (grinders, papers, batteries, storage...) aren't cannabis
    // products - the OCS catalogue import encodes their "not applicable"
    // THC/CBD as a literal 0/0 rather than blank, same as ProductCard.js/
    // products/[id].js already guard against, so this excludes them here
    // too instead of showing a meaningless "THC 0-0%" cell.
    { label: "THC range", value: (p) => (p.category !== "Accessories" && p.thc_min != null && p.thc_max != null ? `${truncatePotency(p.thc_min)}-${truncatePotency(p.thc_max)}%` : "—") },
    { label: "CBD range", value: (p) => (p.category !== "Accessories" && p.cbd_min != null && p.cbd_max != null ? `${truncatePotency(p.cbd_min)}-${truncatePotency(p.cbd_max)}%` : "—") },
    { label: "Reported terpene", value: (p) => p.terpenes || "—" },
    {
      label: marketLabel,
      value: (p) => {
        const market = marketByProduct[p.id];
        if (!market?.offers?.length) return "No nearby offers found";
        return `${formatCurrency(market.low)} / ${formatCurrency(market.median)} / ${formatCurrency(market.high)}`;
      },
    },
  ];
  return defs.map((d) => ({ label: d.label, cells: products.map((p) => d.value(p)) }));
}

export default function ComparePage() {
  const { compareIds, toggleCompare } = useCompare();
  const { addItem } = useCart();
  const [products, setProducts] = useState([]);
  const [marketByProduct, setMarketByProduct] = useState({});
  const [diffOnly, setDiffOnly] = useState(false);
  const [location, setLocation] = useState(null);

  useEffect(() => {
    setLocation(getStoredLocation());
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (compareIds.length === 0) {
      setProducts([]);
      setMarketByProduct({});
      return;
    }
    Promise.all(
      compareIds.map((id) =>
        fetch(`/api/products/${id}`)
          .then((res) => (res.ok ? res.json() : null))
          .catch(() => null)
      )
    ).then((results) => {
      if (cancelled) return;
      const found = results.filter(Boolean);
      setProducts(found);
      const location = getStoredLocation();
      const marketQs =
        location.lat != null && location.lng != null
          ? `?lat=${location.lat}&lng=${location.lng}&radius_km=${location.radiusKm}`
          : "";
      Promise.all(
        found.map((p) =>
          fetch(`/api/products/${p.id}/market${marketQs}`)
            .then((res) => (res.ok ? res.json() : null))
            .catch(() => null)
        )
      ).then((marketResults) => {
        if (cancelled) return;
        setMarketByProduct(Object.fromEntries(found.map((p, i) => [p.id, marketResults[i]])));
      });
    });
    return () => {
      cancelled = true;
    };
  }, [compareIds]);

  const rows = useMemo(() => rowsFor(products, marketByProduct, location), [products, marketByProduct, location]);
  // A row with nothing but "—" in every cell (e.g. "THC range" when
  // everything being compared is an Accessory) adds zero information
  // regardless of the diff-only toggle below, so it's dropped unconditionally
  // rather than only when "Show differences only" happens to be checked.
  const informativeRows = rows.filter((row) => row.cells.some((c) => c !== "—"));
  const visibleRows = diffOnly ? informativeRows.filter((row) => new Set(row.cells).size > 1) : informativeRows;

  return (
    <>
      <Head>
        <title>Compare products | MontKailash</title>
      </Head>
      <Navbar title="Compare" />
      <main id="main-content" style={{ maxWidth: 1200, margin: "0 auto", padding: "24px 24px 70px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, flexWrap: "wrap", gap: 10 }}>
          <h1 className="page-heading-mobile-dup" style={{ fontSize: 22 }}>Compare products</h1>
          {products.length > 0 && (
            <label style={{ fontSize: 13, fontWeight: 600, display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
              <input type="checkbox" checked={diffOnly} onChange={(e) => setDiffOnly(e.target.checked)} />
              Show differences only
            </label>
          )}
        </div>

        {products.length > 0 && (
          <>
            <p className="compare-scroll-hint">Swipe to see all products →</p>
            <div className="table-wrap table-wrap-scroll">
            <div
              style={{
                display: "grid",
                gridTemplateColumns: `140px repeat(${products.length}, 220px)`,
                minWidth: 140 + products.length * 220,
              }}
            >
              <div />
              {products.map((p) => (
                <div key={p.id} className="card" style={{ padding: 16, textAlign: "center", position: "relative" }}>
                  <button
                    onClick={() => toggleCompare(p.id)}
                    aria-label={`Remove ${p.product_name} from compare`}
                    style={{ position: "absolute", top: 8, right: 8, display: "flex", border: "none", background: "none", cursor: "pointer", color: "var(--muted-gray)", padding: 4 }}
                  >
                    <X size={14} strokeWidth={2.5} />
                  </button>
                  <ProductImage product={p} style={{ width: 56, margin: "0 auto 8px" }} imgSizes="56px" fontSize={20} />
                  <div style={{ fontSize: 13, fontWeight: 700 }}>{p.product_name}</div>
                  <div style={{ fontSize: 11, color: "var(--dark-gray)" }}>{p.brand}</div>
                </div>
              ))}

              {visibleRows.map((row) => (
                <div key={row.label} style={{ display: "contents" }}>
                  <div style={{ padding: "12px 10px", fontSize: 12, fontWeight: 700, color: "var(--dark-gray)", borderTop: "1px solid var(--light-gray)", display: "flex", alignItems: "center" }}>
                    {row.label}
                  </div>
                  {row.cells.map((value, i) => (
                    <div key={i} style={{ padding: "12px 10px", fontSize: 13, borderTop: "1px solid var(--light-gray)", textAlign: "center" }}>
                      {value}
                    </div>
                  ))}
                </div>
              ))}

              <div />
              {products.map((p) => (
                <div key={p.id} style={{ padding: "14px 10px", borderTop: "1px solid var(--light-gray)", display: "flex", flexDirection: "column", gap: 8 }}>
                  <button
                    onClick={() => addItem(p.id).catch(() => {})}
                    disabled={p.retail_price_cad == null}
                    className="btn btn-primary btn-sm btn-block"
                    style={{ background: p.retail_price_cad == null ? "var(--light-gray)" : "var(--teal)", color: p.retail_price_cad == null ? "var(--dark-gray)" : "#fff" }}
                  >
                    {p.retail_price_cad == null ? "Not priced yet" : "Add to cart"}
                  </button>
                </div>
              ))}
            </div>
            </div>
          </>
        )}

        {products.length === 0 && (
          <EmptyState
            icon={GitCompare}
            title="No products selected yet"
            description="Add up to 4 from search or a product page."
            actionHref="/products"
            actionLabel="Browse products"
          />
        )}
      </main>
      <Footer />
    </>
  );
}
