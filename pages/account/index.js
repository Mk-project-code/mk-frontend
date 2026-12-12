import Head from "next/head";
import { useState } from "react";
import Footer from "@/components/Footer";
import MobileTabBar from "@/components/MobileTabBar";
import DashboardSidebar from "@/components/account/DashboardSidebar";
import DashboardHeader from "@/components/account/DashboardHeader";
import DashboardContent from "@/components/account/DashboardContent";
import GuestDashboardContent from "@/components/account/GuestDashboardContent";
import { getCurrentUser } from "@/lib/auth";
import { getStoreFromRequestCookies } from "@/lib/stores";
import { getDashboardData } from "@/lib/dashboard";
import { listProducts } from "@/lib/api";

// Matches MontKailash.dc.html's isAccount block (lines ~830-1038). The
// signed-in dashboard itself (membership card, stat row, product rails,
// recent order, favorites, price watches — and the notes on what's
// deliberately left out) lives in components/account/DashboardContent.js,
// shared with the homepage's signed-in view (pages/index.js). Signed-out
// visitors get the same DashboardSidebar/DashboardHeader shell (both are
// already auth-agnostic) with GuestDashboardContent.js in place of
// DashboardContent - previously this branch used a completely different
// Navbar + centered-card layout, which read as a different app from the
// signed-in dashboard.

export default function AccountDashboard({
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
}) {
  // Lifted up from DashboardHeader so MobileTabBar below (its sibling, not
  // its child, here) can open the same Sheet via its "Account" tab - see
  // DashboardHeader.js's own comment on why this is a prop instead of
  // internal state in this one spot. Only used in the signed-in branch
  // below; the guest branch's DashboardHeader/MobileTabBar stay
  // self-managed since there's no Sheet to open signed out.
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  if (!user) {
    return (
      <>
        <Head>
          <title>Account | MontKailash</title>
        </Head>
        <main id="main-content" className="container sidebar-content-grid dashboard-font" style={{ padding: "24px 20px 70px 12px", gap: 18, alignItems: "start" }}>
          <DashboardSidebar />
          <div style={{ minWidth: 0 }}>
            <DashboardHeader />
            <GuestDashboardContent newProducts={newProducts} />
          </div>
        </main>
        <Footer />
        <MobileTabBar />
      </>
    );
  }

  return (
    <>
      <Head>
        <title>Account | MontKailash</title>
      </Head>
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

export async function getServerSideProps({ req }) {
  const user = await getCurrentUser(req);
  if (!user) {
    let newProducts = [];
    try {
      newProducts = (await listProducts({ limit: 12 })).items;
    } catch {
      // Guest CTA still renders fine with an empty rail - ProductRail
      // itself already no-ops on an empty/missing products array.
    }
    return {
      props: { user: null, rewards: null, orders: [], wishlist: [], watches: [], buyAgainProducts: [], avgOrderValue: 0, newProducts },
    };
  }

  const store = getStoreFromRequestCookies(req.headers.cookie);
  const dashboard = await getDashboardData({ req, store });

  return { props: { user, ...dashboard } };
}
