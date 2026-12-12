import Link from "next/link";
import { useRouter } from "next/router";
import { Home, Store, Receipt, Star, User } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";

// Same initials-circle as the desktop avatar trigger (DashboardHeader.js/
// Navbar.js both have their own copy of this too - small enough, and
// specific enough to each component's own rendering, that a shared util
// would be more indirection than it's worth).
function initialsOf(name) {
  return name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

// Extracted from Navbar.js so account/dashboard pages that don't render the
// full desktop Navbar (see components/account/DashboardHeader.js) can still
// show the mobile bottom tab bar — same destinations/behaviour either way.
//
// Overview/Shop/Orders/Rewards/Account. Saved (wishlist) is no longer a
// bottom tab - it's reachable from the top bar's wishlist/heart icon
// instead, same as desktop (Navbar.js's mk-topbar-icons /
// DashboardHeader.js's icon row - see globals.css, .wishlist-icon-btn is no
// longer hidden on mobile). Cart stays top-bar-only on every width, same
// as before.
//
// "Account" used to link to /account, which for a signed-in user renders
// the exact same DashboardContent as Overview (/) - a dead-weight
// duplicate tab. It now opens the same account-menu Sheet the top bar's
// avatar button used to open on mobile (see onAccountClick below, passed
// in by Navbar.js/DashboardHeader.js, whichever is currently mounted) -
// that top-bar mobile trigger is removed in favour of this one, so there's
// exactly one way to reach it, not two. Guests have no menu to open (no
// account yet), so they keep the plain link to /account - its guest
// branch (GuestDashboardContent) is a real, distinct destination.

const MOBILE_TABS = [
  { key: "overview", icon: Home, label: "Overview", href: "/" },
  { key: "shop", icon: Store, label: "Shop", href: "/products" },
  { key: "orders", icon: Receipt, label: "Orders", href: "/account/orders" },
  { key: "rewards", icon: Star, label: "Rewards", href: "/account/rewards" },
  { key: "account", icon: User, label: "Account", href: "/account" },
];

export default function MobileTabBar({ onAccountClick }) {
  const router = useRouter();
  const { user } = useAuth();

  return (
    <nav
      aria-label="Primary (mobile)"
      className="mk-mobile-tabbar"
      style={{
        position: "fixed",
        bottom: 0,
        left: 0,
        right: 0,
        background: "#fff",
        borderTop: "1px solid var(--light-gray)",
        boxShadow: "0 -2px 8px rgba(12,42,29,0.06)",
        justifyContent: "space-around",
        padding: "8px 4px calc(8px + env(safe-area-inset-bottom))",
        zIndex: 45,
      }}
    >
      {MOBILE_TABS.map((t) => {
        const active = router.pathname === t.href;
        const Icon = t.icon;
        const tabStyle = {
          cursor: "pointer",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 3,
          color: active ? "var(--teal)" : "var(--dark-gray)",
          fontSize: 10.5,
          fontWeight: 600,
          padding: "2px 8px",
          position: "relative",
          background: "none",
          border: "none",
        };

        // Opens the account-menu Sheet in place (see this file's top
        // comment) instead of navigating - only once signed in and a
        // parent actually handed down the opener. Shows the same initials
        // circle the old top-bar avatar trigger used (not a plain person
        // icon) since that trigger is what this tab replaces - everything
        // else about the tab (label, active-color convention) stays
        // identical to its siblings.
        if (t.key === "account" && user && onAccountClick) {
          return (
            <button
              key={t.key}
              type="button"
              onClick={onAccountClick}
              aria-label="Account menu"
              style={{ ...tabStyle, justifyContent: "center", minHeight: 38 }}
            >
              <span
                className="account-avatar"
                style={{
                  width: 34,
                  height: 34,
                  fontSize: 13,
                  fontWeight: 800,
                  background: active ? "var(--teal)" : "var(--route-blue)",
                  border: "2px solid #fff",
                  boxShadow: active ? "0 2px 8px rgba(15,155,142,0.45)" : "0 1px 5px rgba(11,61,74,0.3)",
                }}
              >
                {initialsOf(user.name)}
              </span>
            </button>
          );
        }

        return (
          <Link key={t.key} href={t.href} aria-current={active ? "page" : undefined} style={tabStyle}>
            <Icon size={19} strokeWidth={active ? 2.4 : 2} />
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
