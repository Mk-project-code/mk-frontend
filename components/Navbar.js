import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { Heart, ShoppingBag, ChevronDown, LogOut, Info, MessageCircle, Search, ArrowLeft } from "lucide-react";
import { STORES, getStoredStore } from "@/lib/stores";
import { useCart } from "@/lib/CartContext";
import { useCompare } from "@/lib/CompareContext";
import { useAuth } from "@/lib/AuthContext";
import { ACCOUNT_MENU_ITEMS, accountMenuHref } from "@/lib/accountMenu";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import SearchAutocomplete from "@/components/SearchAutocomplete";
import NotificationBell from "@/components/NotificationBell";
import MobileTabBar from "@/components/MobileTabBar";

// Matches MontKailash.dc.html's header block (showStorefrontChrome through
// the desktop nav row + amber disclaimer bar). The mobile bottom tab bar
// (showMobileTabBar) is components/MobileTabBar.js, shared with the
// account/dashboard pages that don't render this desktop header (see
// components/account/DashboardHeader.js) — rebuilt on shadcn/ui primitives
// (DropdownMenu, Tooltip) and lucide icons instead of raw onClick popovers
// and emoji, same destinations and behaviour throughout.

const DESKTOP_NAV = [
  { key: "shop", label: "Shop", href: "/products" },
  { key: "new", label: "New", href: "/products?sort=new" },
  { key: "price", label: "Price Changes", href: "/products?sort=price_drop" },
  { key: "watches", label: "Watches", href: "/account/watches" },
  { key: "community", label: "Community", href: "/community" },
];

// Pages where "Producer-declared type and reported terpenes only... Prices
// shown for MontKailash {store}" is actually contextually meaningful
// (catalogue/pricing pages) - shown everywhere else before this, including
// cart/checkout/account/login, where it read as a stray leftover banner.
// router.pathname is the literal route pattern (e.g. "/products/[id]"),
// not the resolved URL, so dynamic routes match directly.
const DISCLAIMER_PATHS = new Set(["/", "/products", "/products/[id]", "/search", "/compare"]);

// These /account/* leaf pages already render AccountNav.js as a left-column
// sidebar (its CATALOG_ITEMS duplicate DESKTOP_NAV's Shop/New/Price
// Changes/Accessories exactly, plus Orders/Watches/Compare are reachable
// from its ITEMS/CATALOG_ITEMS too) - showing DESKTOP_NAV again in the top
// bar here was a second, redundant copy of the same links. Pages without
// that sidebar (reset-password, order tracking, and everything outside
// /account) keep DESKTOP_NAV since it's their only catalog navigation.
const HAS_SIDEBAR_NAV = new Set([
  "/account/coming-soon",
  "/account/delivery",
  "/account/journal",
  "/account/login",
  "/account/notifications",
  "/account/orders",
  "/account/rewards",
  "/account/settings",
  "/account/watches",
  "/account/wishlist",
]);

function initialsOf(name) {
  return name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export default function Navbar({ title, headerAction, hideSubpageHeader = false, hideMobileTabBar = false }) {
  const router = useRouter();
  const { itemCount } = useCart();
  const { compareIds } = useCompare();
  const { user, signOut } = useAuth();
  // The app only shows its full header (logo + icon cluster + search) on
  // Home - every other screen it pushes to gets a plain back-arrow+title
  // bar instead (MkScreenHeader, used everywhere except Home - see
  // lib/core/widgets/mk_screen_header.dart). Mirrored here via CSS: the
  // normal topbar/desktop-nav stay in the DOM for layout parity but hide
  // on mobile for every path other than "/" ("/" has no `title` prop
  // passed anyway, callers only pass one on non-home pages), replaced by
  // .mk-subpage-header below.
  const isHome = router.pathname === "/";
  const [selectedStore, setSelectedStore] = useState(STORES[0]);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setSelectedStore(getStoredStore());
  }, []);

  function navigateTo(href) {
    setMenuOpen(false);
    router.push(href);
  }

  async function handleSignOut() {
    await signOut();
    router.push("/");
  }

  return (
    <>
      <header
        style={{
          position: "sticky",
          top: 0,
          zIndex: 40,
          background: "#fff",
          borderBottom: "1px solid var(--light-gray)",
          boxShadow: "var(--shadow-xs)",
        }}
      >
        {!isHome && !hideSubpageHeader && (
          <div className="mk-subpage-header">
            <button type="button" onClick={() => router.back()} aria-label="Back" className="mk-subpage-back">
              <ArrowLeft size={20} strokeWidth={2.25} />
            </button>
            {title && <h1 className="mk-subpage-title">{title}</h1>}
            {/* Optional trailing icon next to the title - e.g. Shop's
                compare icon, matching shop_screen.dart's title row having
                its own trailing compare action (not a whole icon cluster,
                just the one icon relevant to that specific page). */}
            {headerAction && <div className="mk-subpage-action">{headerAction}</div>}
          </div>
        )}

        <div
          className={`container mk-topbar${isHome ? " mk-topbar-no-center" : " mk-hide-mobile"}`}
          style={{
            padding: "14px 24px",
            gap: 20,
          }}
        >
          <Link href="/" className="mk-topbar-logo">
            <img src="/mk-logo.svg" alt="MontKailash Cannabis" style={{ height: 52, cursor: "pointer" }} />
          </Link>

          {/* Hidden on the homepage itself - Navbar is only ever rendered
              there for signed-out visitors (see pages/index.js's
              SignedOutHome), who already get a full hero search box just
              below, so a second copy up here was redundant. Every other
              page (products, cart, checkout, ...) keeps this one since
              none of them have a hero search of their own. */}
          {!isHome && (
            <div className="mk-topbar-center">
              {/* Same compact pill-shaped search as DashboardHeader.js's
                  overview-page search (mk-search-inline: icon-only circular
                  submit button, no leading icon) instead of Navbar's old
                  text-button .mk-search variant, so the search box looks and
                  behaves identically everywhere in the app. */}
              <SearchAutocomplete
                id="site-search"
                formClassName="mk-search-inline"
                showLeadingIcon={false}
                buttonLabel={<Search size={15} strokeWidth={2.5} />}
              />
            </div>
          )}

        <div className="mk-topbar-icons">
          {/* Notifications, live chat and wishlist all require an account
              (notifications/wishlist are 401s for a guest; chat is
              coming-soon regardless) - showing them signed-out just to
              bounce to sign-in/coming-soon is dead weight in the guest
              header. Cart stays since guest checkout browsing is
              supported. */}
          {user && <NotificationBell />}
          {user && (
            <Tooltip>
              <TooltipTrigger render={<Link href="/account/coming-soon?feature=chat" />} className="icon-btn" aria-label="Live chat" style={{ color: "var(--muted-gray)" }}>
                <MessageCircle size={21} strokeWidth={2} />
              </TooltipTrigger>
              <TooltipContent>Live chat (coming soon)</TooltipContent>
            </Tooltip>
          )}

          {user && (
            <Tooltip>
              <TooltipTrigger render={<Link href="/account/wishlist" />} className="icon-btn wishlist-icon-btn" aria-label="Wishlist">
                <Heart size={21} strokeWidth={2} />
              </TooltipTrigger>
              <TooltipContent>Wishlist</TooltipContent>
            </Tooltip>
          )}

          <Tooltip>
            <TooltipTrigger render={<Link href="/cart" />} className="icon-btn" aria-label="Cart">
              <ShoppingBag size={21} strokeWidth={2} />
              {itemCount > 0 && <span className="icon-badge">{itemCount}</span>}
            </TooltipTrigger>
            <TooltipContent>Cart</TooltipContent>
          </Tooltip>

          {user ? (
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              style={{
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: 6,
                background: "transparent",
                border: "none",
                padding: "4px 6px 4px 4px",
                borderRadius: 20,
              }}
            >
              <span
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: "50%",
                  background: "var(--teal)",
                  color: "#fff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 11.5,
                  fontWeight: 700,
                  flex: "none",
                }}
              >
                {initialsOf(user.name)}
              </span>
              <ChevronDown size={13} strokeWidth={2.5} color="var(--dark-gray)" />
            </button>
          ) : (
            <Link href="/account/login" className="btn btn-primary btn-sm">
              Sign in
            </Link>
          )}
        </div>
        </div>

        {user && (
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetContent side="right" className="p-4">
              <SheetHeader className="p-0 mb-2">
                <SheetTitle>{user.name}</SheetTitle>
              </SheetHeader>
              <nav style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                {ACCOUNT_MENU_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const href = accountMenuHref(item);
                  // Coming-soon items (Wallet/Community) render muted and are
                  // never active, matching the desktop AccountNav sidebar.
                  const active = !item.feature && router.asPath.split("?")[0] === item.href;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => navigateTo(href)}
                      className={`sidebar-link${active ? " active" : ""}`}
                      style={{ background: "none", border: "none", width: "100%", textAlign: "left", cursor: "pointer", color: item.feature ? "var(--muted-gray)" : undefined }}
                      aria-current={active ? "page" : undefined}
                    >
                      <Icon size={16} strokeWidth={2} />
                      {item.label}
                    </button>
                  );
                })}
                <div className="divider" style={{ margin: "8px 4px" }} />
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="sidebar-link"
                  style={{ background: "none", border: "none", width: "100%", textAlign: "left", cursor: "pointer", color: "var(--red)" }}
                >
                  <LogOut size={16} strokeWidth={2} />
                  Sign out
                </button>
              </nav>
            </SheetContent>
          </Sheet>
        )}

        {!HAS_SIDEBAR_NAV.has(router.pathname) && (
          <nav
            aria-label="Primary"
            className="mk-desktop-nav container"
            style={{ padding: "0 24px 12px", gap: 24, fontSize: 13, flexWrap: "wrap", whiteSpace: "nowrap" }}
          >
            {DESKTOP_NAV.map((item) => {
              const active = item.href.includes("?") ? router.asPath === item.href : router.asPath.split("?")[0] === item.href;
              return (
                <Link key={item.key} href={item.href} className={`mk-nav-link${active ? " active" : ""}`} aria-current={active ? "page" : undefined}>
                  {item.label}
                </Link>
              );
            })}
            <Link href="/compare" className={`mk-nav-link${router.pathname === "/compare" ? " active" : ""}`}>
              Compare {compareIds.length > 0 && `(${compareIds.length})`}
            </Link>
          </nav>
        )}
      </header>

      {DISCLAIMER_PATHS.has(router.pathname) && (
        <div className={`mk-disclaimer${router.pathname === "/products" ? " mk-disclaimer-shop" : ""}`}>
          <Info size={13} strokeWidth={2.5} />
          {/* Full legal disclaimer on desktop; mobile shows only the
              store-prices sentence (hidden span below) to keep this bar to
              one line instead of wrapping across 2-3 on a phone. On /products
              specifically, this whole bar is hidden on mobile instead - the
              Shop page renders its own copy further down (after the
              Filters button, matching the requested Title -> Search ->
              Filters -> store-prices order), see .mk-disclaimer-shop below. */}
          <span className="mk-disclaimer-full">
            Producer-declared type and reported terpenes only. No effect, medical or lifestyle claims.{" "}
          </span>
          Prices shown for MontKailash {selectedStore.short}.
        </div>
      )}

      {!hideMobileTabBar && <MobileTabBar onAccountClick={() => setMenuOpen(true)} />}
    </>
  );
}
