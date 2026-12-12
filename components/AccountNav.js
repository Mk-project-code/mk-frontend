import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { MessageCircle, Copy, Check } from "lucide-react";
import { ACCOUNT_MENU_ITEMS, accountMenuHref } from "@/lib/accountMenu";
import { useToast } from "@/lib/ToastContext";
import { useAuth } from "@/lib/AuthContext";

// A simplified version of MontKailash.dc.html's shellNavItems/proNavItems
// sidebar (shown on /account and its sub-pages) - same set of destinations.
// The bottom "Need help" card routes to the same honest coming-soon page as
// everything else here. "Refer a friend" below it is now a real program
// (mk-backend/app/routers/referrals.py - a code generated at signup,
// attribution recorded on signup, 500 points paid to the referrer once the
// referred account places its first order - see routers/orders.py).

// The sidebar list lives in lib/accountMenu.js (ACCOUNT_MENU_ITEMS) so it's
// shared verbatim with the mobile avatar-menu Sheet (Navbar.js /
// DashboardHeader.js) - one list, no drift between the desktop sidebar and
// the mobile user menu.

function ReferralCard() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [referral, setReferral] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!user) return;
    fetch("/api/referrals/me")
      .then((res) => (res.ok ? res.json() : null))
      .then(setReferral)
      .catch(() => {});
  }, [user]);

  // AccountNav (and this card with it) now also renders for signed-out
  // visitors - see DashboardSidebar.js's use on pages/index.js and
  // pages/account/index.js's guest branch. A referral code only exists
  // once you have an account, so unlike NotificationBell.js (which still
  // renders its icon for a guest, just with no data yet) this card has
  // nothing honest to show a guest - it was rendering with a permanently
  // disabled "Refer Now" button (disabled={!referral}, and referral can
  // never load without a signed-in user) instead of just not appearing.
  if (!user) return null;

  async function copyLink() {
    const link = `${window.location.origin}/account/login?ref=${referral.code}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      showToast("Referral link copied.");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast("Couldn't copy the link - here it is: " + link, { variant: "error" });
    }
  }

  return (
    <div className="surface-teal" style={{ position: "relative", overflow: "hidden", borderRadius: "var(--radius-lg)", padding: "16px 18px", marginTop: 12, color: "#fff" }}>
      <div style={{ fontSize: 13, fontWeight: 700, lineHeight: 1.35, marginBottom: 4, position: "relative" }}>Refer a friend, earn 500 points!</div>
      {referral && (
        <div style={{ fontSize: 11.5, opacity: 0.85, marginBottom: 12, position: "relative" }}>
          {referral.referred_count > 0
            ? `${referral.referred_count} friend${referral.referred_count === 1 ? "" : "s"} joined so far`
            : "Share your code below"}
        </div>
      )}
      <button
        onClick={copyLink}
        disabled={!referral}
        className="btn btn-secondary btn-sm"
        style={{ position: "relative", display: "inline-flex", alignItems: "center", gap: 6, cursor: referral ? "pointer" : "default" }}
      >
        {copied ? <Check size={13} strokeWidth={2.5} /> : <Copy size={13} strokeWidth={2.5} />}
        {referral ? (copied ? "Copied!" : `Copy code ${referral.code}`) : "Refer Now"}
      </button>
    </div>
  );
}

export default function AccountNav() {
  const router = useRouter();

  return (
    <aside className="account-sidebar">
      {ACCOUNT_MENU_ITEMS.map((item) => {
        const Icon = item.icon;
        // Coming-soon items (Wallet/Community) route to the honest
        // coming-soon page, render muted, and are never marked active.
        if (item.feature) {
          return (
            <Link key={item.key} href={accountMenuHref(item)} className="sidebar-link" style={{ color: "var(--muted-gray)" }}>
              <Icon size={16} strokeWidth={2} />
              {item.label}
            </Link>
          );
        }
        // Shop (href "/products") has no query, so router.asPath === href
        // matches when you're actually on the catalogue; account hrefs match
        // the same way.
        const active = router.asPath.split("?")[0] === item.href;
        return (
          <Link key={item.key} href={item.href} className={`sidebar-link${active ? " active" : ""}`} aria-current={active ? "page" : undefined}>
            <Icon size={16} strokeWidth={2} />
            {item.label}
          </Link>
        );
      })}

      <div className="divider" style={{ margin: "8px 4px" }} />

      <ReferralCard />

      <Link
        href="/account/coming-soon?feature=chat"
        className="card card-pad"
        style={{ display: "block", marginTop: 10 }}
      >
        <div style={{ fontSize: 13, fontWeight: 700, color: "var(--charcoal)", marginBottom: 2 }}>Need help?</div>
        <div style={{ fontSize: 12, color: "var(--dark-gray)", marginBottom: 10 }}>Live chat with our team</div>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5, fontWeight: 700, color: "var(--route-blue)" }}>
          <MessageCircle size={14} strokeWidth={2.25} />
          Start Chat
        </span>
      </Link>
    </aside>
  );
}
