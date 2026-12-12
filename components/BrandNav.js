import Link from "next/link";
import { useRouter } from "next/router";
import {
  LayoutDashboard,
  Package,
  Boxes,
  TrendingUp,
  Megaphone,
  DollarSign,
  Mail,
  FileText,
  Settings,
} from "lucide-react";

// Same {key, icon, label, href} + active-route pattern as AdminNav.js, but
// no role-gated visibility - a brand account only ever has the one role,
// unlike staff's per-tab role matrix. No standalone "Performance" tab -
// Home's own Performance section (KPI tiles, sales trend, category mix)
// already covers everything that page would have duplicated. No standalone
// "Brand Profile" tab either - merged into Settings (pages/brand/settings.js),
// both were "view/adjust your own account" content.
const TABS = [
  { key: "home", icon: LayoutDashboard, label: "Home", href: "/brand" },
  { key: "products", icon: Package, label: "Products", href: "/brand/products" },
  { key: "inventory", icon: Boxes, label: "Inventory & Batches", href: "/brand/inventory" },
  { key: "market-insights", icon: TrendingUp, label: "Market Insights", href: "/brand/market-insights" },
  { key: "marketing", icon: Megaphone, label: "Marketing & Events", href: "/brand/marketing" },
  { key: "payouts", icon: DollarSign, label: "Programs & Payouts", href: "/brand/payouts" },
  { key: "messages", icon: Mail, label: "Messages", href: "/brand/messages" },
  { key: "documents", icon: FileText, label: "Documents", href: "/brand/documents" },
  { key: "settings", icon: Settings, label: "Settings", href: "/brand/settings" },
];

export default function BrandNav({ onNavigate }) {
  const router = useRouter();

  return (
    <nav style={{ display: "flex", flexDirection: "column", gap: 2 }}>
      {TABS.map((t) => {
        // "/brand" would startsWith-match every other /brand/* route too,
        // so Home needs an exact match while the rest use startsWith (same
        // as AdminNav.js) to stay active on nested routes like
        // /brand/products/[id].
        const active = t.href === "/brand" ? router.pathname === "/brand" : router.pathname.startsWith(t.href);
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
