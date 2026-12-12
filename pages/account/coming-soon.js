import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { Wallet, Users, ArrowLeft, MessageCircle } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import AccountNav from "@/components/AccountNav";
import { getCurrentUser } from "@/lib/auth";

// Matches MontKailash.dc.html's isComingSoon block — a real, intentional
// placeholder screen for the sidebar destinations that were never built
// out. Unlike most gaps in this codebase, this one previously had no
// landing page at all and no comment explaining why — this closes it
// honestly (a labeled "not built yet" screen, matching the legacy
// prototype's own intent) rather than either leaving the sidebar links
// pointing nowhere or fabricating the features.
//
// Notifications/Profile & Settings/Delivery/Cannabis Journal/Refer a
// friend used to route here too - all five are now real (see
// AccountNav.js's ITEMS + ReferralCard, and DashboardHeader.js's bell) and
// were removed from FEATURES below since nothing links to those keys
// anymore. What's left here - Wallet, Live chat, Community - all need a
// real vendor/product decision (a payments-grade wallet, an actual chat
// vendor, a moderated reviews system) that no amount of code alone
// resolves, so they stay exactly as they were.

const FEATURES = {
  wallet: { icon: Wallet, label: "Wallet", copy: "Saved payment methods and balance." },
  community: { icon: Users, label: "Community", copy: "Reviews, discussions, and other members." },
  chat: { icon: MessageCircle, label: "Live chat", copy: "Chat with the MontKailash team in real time." },
};

export default function ComingSoon({ user }) {
  const router = useRouter();
  const key = typeof router.query.feature === "string" && FEATURES[router.query.feature] ? router.query.feature : "wallet";
  const feature = FEATURES[key];
  const Icon = feature.icon;

  return (
    <>
      <Head>
        <title>{feature.label} | MontKailash</title>
      </Head>
      <Navbar title={feature.label} />
      <main id="main-content" className="container sidebar-content-grid" style={{ padding: "24px 24px 70px", gap: 26, alignItems: "start" }}>
        {user && <AccountNav />}
        <div style={{ minWidth: 0 }}>
          <Link href="/account" style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5, fontWeight: 600, color: "var(--dark-gray)", marginBottom: 16 }}>
            <ArrowLeft size={14} strokeWidth={2.5} />
            Back to account
          </Link>
          <div className="card empty-state" style={{ maxWidth: 440 }}>
            <div className="empty-state-icon">
              <Icon size={22} strokeWidth={2} />
            </div>
            <h2 style={{ fontSize: 17, margin: "0 0 6px" }}>{feature.label}</h2>
            <p style={{ margin: "0 0 4px" }}>{feature.copy}</p>
            <p style={{ fontSize: 12.5, color: "var(--muted-gray)" }}>Not built yet. Check back soon.</p>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}

export async function getServerSideProps({ req }) {
  const user = await getCurrentUser(req);
  return { props: { user } };
}
