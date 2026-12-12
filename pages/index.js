import Head from "next/head";
import Link from "next/link";
import { useState } from "react";
import { Leaf, FlaskConical, Wind, Candy, SprayCan, Wrench } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import MobileTabBar from "@/components/MobileTabBar";
import ProductRail from "@/components/ProductRail";
import LocationControl from "@/components/LocationControl";
import SearchAutocomplete from "@/components/SearchAutocomplete";
import DashboardSidebar from "@/components/account/DashboardSidebar";
import DashboardHeader from "@/components/account/DashboardHeader";
import DashboardContent from "@/components/account/DashboardContent";
import { listProducts } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { getStoreFromRequestCookies } from "@/lib/stores";
import { getLocationFromRequestCookies } from "@/lib/location";
import { getDashboardData } from "@/lib/dashboard";
import { useCart } from "@/lib/CartContext";

// Signed-out visitors get the classic storefront layout below (Navbar +
// hero search + category grid + product rails) - restored to match the
// site's original guest-facing homepage. Signed-in visitors bypass this
// entirely and get the full account dashboard as /account
// (components/account/DashboardContent.js, data via lib/dashboard.js's
// getDashboardData) as their homepage content.
//
// Left out on purpose, not faked: "Price changes" (needs price-history
// tracking that doesn't exist). "New at {store}" here means recently added
// to the catalogue, not a fabricated badge:'new' flag.

const CATEGORIES = [
  { icon: Leaf, label: "Flower", value: "Flower", bg: "var(--teal-tint)", fg: "var(--teal-700)" },
  { icon: FlaskConical, label: "Extracts", value: "Extracts", bg: "var(--purple-bg)", fg: "var(--purple)" },
  { icon: Wind, label: "Vapes", value: "Vapes", bg: "var(--blue-bg)", fg: "var(--blue)" },
  { icon: Candy, label: "Edibles", value: "Edibles", bg: "var(--amber-bg)", fg: "var(--amber)" },
  { icon: SprayCan, label: "Topicals", value: "Topicals", bg: "var(--red-bg)", fg: "var(--red)" },
  { icon: Wrench, label: "Accessories", value: "Accessories", bg: "var(--light-gray)", fg: "var(--dark-gray)" },
];

// Only ever rendered for signed-out visitors (see Home() below). Renders
// the site's normal Navbar (which already provides its own search box and
// MobileTabBar) instead of the account-dashboard shell, so a guest's
// homepage reads as the public storefront, not the account area.
function SignedOutHome({ storeShort, location, totalProducts, newProducts, accessoryProducts, error }) {
  const { addItem } = useCart();

  const quickAdd = (product) => addItem(product.id).catch(() => {});

  return (
    <>
      <Head>
        <title>MontKailash</title>
        <meta name="description" content="MontKailash cannabis retail storefront." />
      </Head>
      <Navbar />

      {error && (
        <div role="alert" className="container" style={{ marginTop: 24, background: "var(--red-bg)", color: "var(--red)", padding: 16, borderRadius: "var(--radius-md)" }}>
          Couldn&apos;t load products right now. Please try again shortly.
        </div>
      )}

      <main id="main-content" className="container" style={{ padding: "14px 24px 64px" }}>
        <div
          className="surface-navy mk-hero"
          style={{
            position: "relative",
            borderRadius: "var(--radius-xl)",
            marginBottom: 28,
            boxShadow: "var(--shadow-lg)",
          }}
        >
          {/* Clips just the decorative leaf to the card's rounded corners.
              overflow:hidden used to live on the card itself, which also
              clipped the hero search's suggestion dropdown (rendered
              `position: absolute` just below the input by
              SearchAutocomplete.js) - that's why it looked broken here but
              worked fine in the navbar's copy of the same component. */}
          <div style={{ position: "absolute", inset: 0, overflow: "hidden", borderRadius: "inherit", pointerEvents: "none" }}>
            <Leaf size={280} strokeWidth={1} style={{ position: "absolute", right: -50, top: -60, opacity: 0.08, color: "#fff" }} />
          </div>
          <div className="eyebrow eyebrow-on-dark" style={{ marginBottom: 10, position: "relative" }}>
            MontKailash {storeShort}
          </div>
          <div style={{ marginBottom: 14, position: "relative" }}>
            <LocationControl initialLocation={location} dark />
          </div>

          <div style={{ position: "relative", display: "flex", flexWrap: "wrap", gap: 32, alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ maxWidth: 460 }}>
              <h1 style={{ fontSize: 32, fontWeight: 800, margin: "0 0 14px", color: "#fff" }}>
                Find the right product. See the real market.
              </h1>
              <p style={{ fontSize: 15.5, color: "#c3ece6", margin: 0, lineHeight: 1.55 }}>
                Search every format, compare verified nearby prices and order from MontKailash for pickup or employee delivery.
              </p>
            </div>

            <div style={{ flex: "1 1 320px", maxWidth: 420 }}>
              <SearchAutocomplete id="hero-search" placeholder="Search by product or brand" />
              <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
                <Link href="/search" className="btn btn-primary">Browse products</Link>
                <Link href="/search?sort=price_drop" className="btn btn-secondary">View price drops</Link>
              </div>
            </div>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 14, marginBottom: 40 }}>
          <div className="stat-tile">
            <div className="stat-tile-label">Catalogue products</div>
            <div className="stat-tile-value">{totalProducts != null ? `${totalProducts}+` : "—"}</div>
          </div>
          <div className="stat-tile">
            <div className="stat-tile-label">THC/CBD verification</div>
            <div className="stat-tile-value" style={{ fontSize: 15 }}>Per package, not per strain</div>
          </div>
          <div className="stat-tile">
            <div className="stat-tile-label">Price comparison</div>
            <div className="stat-tile-value" style={{ fontSize: 15 }}>Local, not list-price guesses</div>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(148px, 1fr))", gap: 14, marginBottom: 40 }}>
          {CATEGORIES.map((c) => {
            const Icon = c.icon;
            return (
              <Link key={c.value} href={`/search?category=${c.value}`} className="card card-interactive" style={{ padding: "26px 16px", textAlign: "center" }}>
                <div
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: "50%",
                    background: c.bg,
                    color: c.fg,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    margin: "0 auto 12px",
                  }}
                >
                  <Icon size={26} strokeWidth={2} />
                </div>
                <div style={{ fontSize: 15, fontWeight: 700, color: "var(--charcoal)" }}>{c.label}</div>
              </Link>
            );
          })}
        </div>

        <ProductRail title={`New at ${storeShort}`} products={newProducts} onQuickAdd={quickAdd} viewAllHref="/products?sort=new" />
        <ProductRail title="Accessories" products={accessoryProducts} onQuickAdd={quickAdd} viewAllHref="/search?category=Accessories" />
      </main>

      <Footer />
    </>
  );
}

// Only ever rendered for signed-in visitors (see Home() below) - same
// sidebar + dashboard content as /account (pages/account/index.js),
// reusing components/account/DashboardContent.js so both stay in sync.
function SignedInHome({
  user,
  rewards,
  orders,
  wishlist,
  watches,
  buyAgainProducts,
  avgOrderValue,
  newProducts,
  priceDropProducts,
  trendingProducts,
  marketSavings,
  closeWatchProducts,
  error,
}) {
  // Lifted up from DashboardHeader so MobileTabBar below (its sibling, not
  // its child, here) can open the same Sheet via its "Account" tab - see
  // DashboardHeader.js's own comment on why this is a prop instead of
  // internal state in this one spot.
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  return (
    <>
      <Head>
        <title>MontKailash</title>
        <meta name="description" content="MontKailash cannabis retail storefront." />
      </Head>

      {error && (
        <div role="alert" className="container" style={{ marginTop: 24, background: "var(--red-bg)", color: "var(--red)", padding: 16, borderRadius: "var(--radius-md)" }}>
          Couldn&apos;t load your dashboard right now. Please try again shortly.
        </div>
      )}

      <main id="main-content" className="container sidebar-content-grid dashboard-font" style={{ padding: "24px 20px 70px 12px", gap: 18, alignItems: "start" }}>
        <DashboardSidebar />
        <div style={{ minWidth: 0 }}>
          <DashboardHeader menuOpen={accountMenuOpen} setMenuOpen={setAccountMenuOpen} />
          <DashboardContent
            user={user}
            rewards={rewards}
            orders={orders}
            wishlist={wishlist}
            watches={watches}
            buyAgainProducts={buyAgainProducts}
            avgOrderValue={avgOrderValue}
            newProducts={newProducts}
            priceDropProducts={priceDropProducts}
            trendingProducts={trendingProducts}
            marketSavings={marketSavings}
            closeWatchProducts={closeWatchProducts}
          />
        </div>
      </main>
      <Footer />
      <MobileTabBar onAccountClick={() => setAccountMenuOpen(true)} />
    </>
  );
}

export default function Home(props) {
  if (props.user) return <SignedInHome {...props} />;
  return <SignedOutHome {...props} />;
}

export async function getServerSideProps({ req }) {
  const store = getStoreFromRequestCookies(req.headers.cookie);
  const location = getLocationFromRequestCookies(req.headers.cookie);
  const user = await getCurrentUser(req);

  if (user) {
    try {
      const dashboard = await getDashboardData({ req, store });
      return { props: { user, ...dashboard } };
    } catch (e) {
      console.error("[pages/index.js signed-in getServerSideProps]", e);
      return {
        props: {
          user,
          rewards: null,
          orders: [],
          wishlist: [],
          watches: [],
          buyAgainProducts: [],
          avgOrderValue: 0,
          newProducts: [],
          priceDropProducts: [],
          trendingProducts: [],
          marketSavings: null,
          closeWatchProducts: [],
          error: true,
        },
      };
    }
  }

  try {
    const [newData, accessoryData] = await Promise.all([
      listProducts({ limit: 12 }),
      listProducts({ category: "Accessories", limit: 8 }),
    ]);

    return {
      props: {
        user: null,
        storeShort: store.short,
        location,
        totalProducts: newData.total,
        newProducts: newData.items,
        accessoryProducts: accessoryData.items,
      },
    };
  } catch (e) {
    console.error("[pages/index.js guest getServerSideProps]", e);
    return {
      props: {
        user: null,
        storeShort: store.short,
        location,
        totalProducts: null,
        newProducts: [],
        accessoryProducts: [],
        error: true,
      },
    };
  }
}
