import { LayoutDashboard, Store, Receipt, Gift, Wallet, Users, Settings, Truck, NotebookPen, FileWarning } from "lucide-react";

// Single source of truth for the account navigation, consumed by:
//   - components/AccountNav.js (the desktop account sidebar)
//   - components/Navbar.js and components/account/DashboardHeader.js (the
//     mobile avatar-menu Sheet drawer)
// so the sidebar and the mobile user menu are always identical and never
// drift. Order is set by the product owner.
//
// Items with `feature` instead of `href` are not-yet-built (Wallet still
// needs a real vendor/product decision) and route to the honest coming-soon
// page, rendered muted and never "active". New /
// Price Changes / Accessories / Compare used to appear here but were dropped
// - they're all reachable from the Shop page itself, so Shop is the single
// catalogue entry point now. Wishlist/Watches are reachable from the header
// heart icon instead.
export const ACCOUNT_MENU_ITEMS = [
  { key: "dashboard", icon: LayoutDashboard, label: "Overview", href: "/account" },
  { key: "shop", icon: Store, label: "Shop", href: "/products" },
  { key: "orders", icon: Receipt, label: "Orders & Receipts", href: "/account/orders" },
  { key: "claims", icon: FileWarning, label: "Claims", href: "/account/claims" },
  { key: "rewards", icon: Gift, label: "Rewards & Points", href: "/account/rewards" },
  { key: "delivery", icon: Truck, label: "Delivery", href: "/account/delivery" },
  { key: "journal", icon: NotebookPen, label: "Cannabis Journal", href: "/account/journal" },
  { key: "wallet", icon: Wallet, label: "Wallet", feature: "wallet" },
  { key: "community", icon: Users, label: "Community", href: "/community" },
  { key: "settings", icon: Settings, label: "Profile & Settings", href: "/account/settings" },
];

// Resolves an item's real destination - coming-soon items (Wallet/Community)
// have no own page, they land on the shared coming-soon screen.
export function accountMenuHref(item) {
  return item.feature ? `/account/coming-soon?feature=${item.feature}` : item.href;
}
