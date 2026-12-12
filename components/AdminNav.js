import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { LayoutDashboard, Package, Tags, Truck, ShieldCheck, FileText, Users, Users2, UserCircle, DatabaseZap, MapPinned, BarChart3, ScrollText, QrCode, BadgeCheck, FileWarning, Star } from "lucide-react";

// Order matches the UX/UI Wireframe Specification's 9-item admin sidebar
// (Wireframe 16: Executive, Market prices, Inventory, Products, Customers,
// Orders, Delivery, Data quality, Settings), mapped onto the pages this
// app actually has rather than adding two dead links - neither "Orders"
// (an order-operations console) nor "Settings" has ever had a backing
// /admin page here. "Orders" -> In-store/phone orders (the one page that's
// actually about placing/managing orders); "Settings" -> Staff & roles
// (the one page that's actually admin-configuration, not customer/catalog
// data). Every remaining tab this app has that the wireframe's 9-item
// sidebar doesn't mention follows after, in prior order - except Product
// badges, merged into Products (badge *assignment* already happens
// per-product there; this is just badge *type* management, linked from
// that page instead of a separate entry). Audit log stayed a top-level
// item rather than getting merged into Staff & roles the same way -
// ADMIN_TAB_ROLES below grants it to "analyst" too, who can't see Staff &
// roles at all, so that pairing would have cut their only nav path to a
// page they're allowed to use.
const TABS = [
  { key: "executive", icon: LayoutDashboard, label: "Executive", href: "/admin/executive" },
  { key: "market", icon: MapPinned, label: "Market prices", href: "/admin/market" },
  { key: "inventory", icon: Package, label: "Inventory", href: "/admin/inventory" },
  { key: "items", icon: Tags, label: "Products", href: "/admin/items" },
  { key: "users", icon: UserCircle, label: "Customers", href: "/admin/users" },
  { key: "instore", icon: QrCode, label: "In-store / phone orders", href: "/admin/instore" },
  { key: "delivery", icon: Truck, label: "Delivery", href: "/admin/delivery" },
  { key: "claims", icon: FileWarning, label: "Claims", href: "/admin/claims" },
  { key: "reviews", icon: Star, label: "Reviews", href: "/admin/reviews" },
  { key: "community", icon: Users2, label: "Community", href: "/admin/community" },
  { key: "dataquality", icon: ShieldCheck, label: "Data quality", href: "/admin/dataquality" },
  { key: "staffroles", icon: Users, label: "Staff & roles", href: "/admin/staffroles" },
  { key: "brandedits", icon: BadgeCheck, label: "Brand edits", href: "/admin/brandedits" },
  { key: "analytics", icon: BarChart3, label: "Analytics", href: "/admin/analytics" },
  { key: "scraping", icon: DatabaseZap, label: "Scraping controls", href: "/admin/scraping" },
  { key: "reports", icon: FileText, label: "Reports", href: "/admin/reports" },
  { key: "auditlog", icon: ScrollText, label: "Audit log", href: "/admin/auditlog" },
];

// Same fallback shape as lib/staffAuth.js's server-side one - used only
// until the client fetch below resolves, so the nav never flashes empty.
const FALLBACK_TAB_ROLES = {
  executive: ["manager", "analyst", "dispatcher"],
  analytics: ["manager", "analyst"],
  inventory: ["manager", "analyst", "dispatcher"],
  items: ["manager"],
  instore: ["manager", "dispatcher"],
  delivery: ["manager", "dispatcher"],
  claims: ["manager", "dispatcher"],
  reviews: ["manager", "dispatcher"],
  community: ["manager", "dispatcher"],
  market: ["manager", "analyst"],
  dataquality: ["manager", "analyst"],
  scraping: ["manager"],
  reports: ["manager", "analyst", "dispatcher"],
  users: ["manager"],
  staffroles: ["manager"],
  auditlog: ["manager", "analyst"],
  brandedits: ["manager", "analyst"],
};

// role/tab visibility comes from mk-backend's ADMIN_TAB_ROLES (fetched via
// GET /staff/admin-nav-config) rather than a hand-copied constant here -
// see lib/staffAuth.js's comment on the duplication this replaces. "admin"
// always sees every tab, mirroring the backend's require_staff_role()
// short-circuit.
export default function AdminNav({ role, onNavigate }) {
  const router = useRouter();
  const [tabRoles, setTabRoles] = useState(FALLBACK_TAB_ROLES);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/staff/admin-nav-config")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.tab_roles) setTabRoles(data.tab_roles);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const visibleTabs = TABS.filter((t) => role === "admin" || (tabRoles[t.key] || []).includes(role));

  return (
    <nav style={{ display: "flex", flexDirection: "column", gap: 2 }}>
      {visibleTabs.map((t) => {
        const active = router.pathname.startsWith(t.href);
        const Icon = t.icon;
        return (
          <Link key={t.key} href={t.href} onClick={onNavigate} className={`sidebar-link${active ? " active" : ""}`} aria-current={active ? "page" : undefined}>
            <Icon size={16} strokeWidth={2} />
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
