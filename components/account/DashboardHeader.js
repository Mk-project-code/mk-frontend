import Link from "next/link";
import { useRouter } from "next/router";
import { useState } from "react";
import { MessageCircle, Heart, ShoppingCart, ChevronDown, LogOut, Search } from "lucide-react";
import { useCart } from "@/lib/CartContext";
import { useAuth } from "@/lib/AuthContext";
import { ACCOUNT_MENU_ITEMS, accountMenuHref } from "@/lib/accountMenu";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuLabel } from "@/components/ui/dropdown-menu";
import SearchAutocomplete from "@/components/SearchAutocomplete";
import NotificationBell from "@/components/NotificationBell";
import { dayPart } from "@/lib/utils";

// The account/dashboard pages' own header (used instead of the site-wide
// Navbar — see components/account/DashboardSidebar.js for why): greeting on
// the left, search + icon cluster on the right, all in one row, matching
// dashboard.jpeg's mockup. Same icon destinations/behaviour as Navbar.js's
// desktop header. The bell (components/NotificationBell.js) is shared with
// Navbar.js so both headers behave identically. Live chat is still the
// honest "coming soon" screen - no chat vendor is wired up.

function initialsOf(name) {
  return name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

// menuOpen/setMenuOpen are optional - pages/index.js and
// pages/account/index.js render MobileTabBar as this header's *sibling*,
// not its child, so they lift this state up and pass it down to both (see
// MobileTabBar's onAccountClick) so the bottom tab bar's "Account" button
// can open this exact Sheet. Self-managed via internal state when omitted,
// so a future caller without that wiring need doesn't have to bother.
export default function DashboardHeader({ menuOpen: menuOpenProp, setMenuOpen: setMenuOpenProp } = {}) {
  const router = useRouter();
  const { itemCount } = useCart();
  const { user, signOut } = useAuth();
  const [internalMenuOpen, setInternalMenuOpen] = useState(false);
  const menuOpen = menuOpenProp ?? internalMenuOpen;
  const setMenuOpen = setMenuOpenProp ?? setInternalMenuOpen;

  function navigateTo(href) {
    setMenuOpen(false);
    router.push(href);
  }

  async function handleSignOut() {
    await signOut();
    router.push("/");
  }

  const firstName = user ? user.name.split(" ")[0] : "";

  return (
    <div className="dashboard-header">
      {/* Top identity bar: logo left, icon cluster right - matches the
          design reference's logo+bell+cart top row. Kept as its own row
          above the greeting (the reference's own structure: top bar, then
          greeting, then search/card below).

          .dashboard-header-logo is hidden by default (see globals.css) -
          DashboardSidebar.js already renders its own logo on desktop, so
          showing this one there too was a real duplicate (two MK logos
          stacked on screen) - it's only shown at <=767px, exactly where
          DashboardSidebar's copy is hidden via .account-sidebar-shell, so
          there's always exactly one on screen. The icons wrapper uses
          marginLeft:"auto" rather than the row relying on
          justify-content:space-between, so it stays pinned right whether
          the logo is present (mobile) or display:none (desktop). */}
      <div className="dashboard-header-topbar" style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <Link href="/" className="dashboard-header-logo" style={{ flex: "none" }}>
          <img src="/mk-logo.svg" alt="MontKailash Cannabis" style={{ height: 52, cursor: "pointer" }} />
        </Link>

        <div className="dashboard-header-icons" style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", justifyContent: "flex-end", marginLeft: "auto" }}>
          {/* Notifications/wishlist both require an account - a guest
              clicking either just lands on a sign-in-gated empty state, so
              they're dropped from the guest header entirely instead,
              matching Navbar.js's same fix. */}
          {user && <NotificationBell />}
          <Tooltip>
            <TooltipTrigger render={<Link href="/account/coming-soon?feature=chat" />} className="icon-btn chat-icon-btn" aria-label="Live chat" style={{ color: "var(--muted-gray)" }}>
              <MessageCircle size={21} strokeWidth={2} />
            </TooltipTrigger>
            <TooltipContent>Live chat (coming soon)</TooltipContent>
          </Tooltip>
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
              <ShoppingCart size={21} strokeWidth={2} />
              {itemCount > 0 && <span className="icon-badge">{itemCount}</span>}
            </TooltipTrigger>
            <TooltipContent>Cart</TooltipContent>
          </Tooltip>

          {user ? (
            // Desktop only now - DashboardSidebar.js's full nav is already
            // visible in the left column here, so this dropdown is just
            // account identity + sign out, not a second copy of the
            // sidebar. The old mobile-only avatar button that opened the
            // Sheet below directly has been removed: that's now
            // MobileTabBar's "Account" tab (see its onAccountClick,
            // wired to the same menuOpen/setMenuOpen this header was
            // given - see this component's own top comment), so there's
            // one way to open it on mobile, not two.
            <DropdownMenu>
              <DropdownMenuTrigger className="account-avatar-btn account-menu-desktop-trigger" aria-label="Account menu">
                <span className="account-avatar">{initialsOf(user.name)}</span>
                <ChevronDown size={13} strokeWidth={2.5} color="var(--dark-gray)" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" style={{ width: 200 }}>
                <DropdownMenuGroup>
                  <DropdownMenuLabel>{user.name}</DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onClick={handleSignOut}>
                  <LogOut size={15} strokeWidth={2} />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            // This header replaces the site-wide Navbar on every page that
            // uses the dashboard shell (see DashboardSidebar.js), including
            // for signed-out visitors (pages/index.js, pages/account/index.js)
            // - without this, a guest had no visible way to sign in at all,
            // since the avatar dropdown above (the only sign-in entry point
            // this header had) only ever rendered for a real `user`. Matches
            // the old Navbar's "Sign in" button in the same top-right spot.
            <Link href="/account/login" className="btn btn-primary btn-sm">
              Sign in
            </Link>
          )}
        </div>
      </div>

      <div className="dashboard-header-greeting" style={{ marginBottom: 14 }}>
        <h1 style={{ fontSize: 23, fontWeight: 600, margin: "0 0 2px", color: "var(--route-blue)" }}>
          Good {dayPart()}{firstName ? `, ${firstName}` : ""} 👋
        </h1>
        <div style={{ fontSize: 12.5, color: "var(--dark-gray)" }}>Here&apos;s what&apos;s happening with your account today.</div>
      </div>

      <div className="dashboard-header-search" style={{ marginBottom: 14 }}>
        <SearchAutocomplete
          id="dashboard-search"
          formClassName="mk-search-inline"
          showLeadingIcon={false}
          buttonLabel={<Search size={15} strokeWidth={2.5} />}
        />
      </div>

      {/* A real slide-out sidebar (the same Sheet primitive AdminShell.js
          uses for its own nav drawer), not a small anchored dropdown - so
          this reads as "the account sidebar, mobile-accessible" rather
          than a compact menu, matching AccountNav.js's own .sidebar-link
          styling for visual consistency with the desktop sidebar it
          mirrors. */}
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
    </div>
  );
}
