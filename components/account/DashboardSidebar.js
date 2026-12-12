import Link from "next/link";
import AccountNav from "@/components/AccountNav";

// The account/dashboard pages' sidebar: logo on top, AccountNav's real
// destinations below it — matches dashboard.jpeg's mockup, where the logo
// lives in the sidebar instead of a top bar. AccountNav itself is
// unchanged/still shared with pages that keep the old Navbar-based layout
// (orders, rewards, wishlist, watches, qr, coming-soon).
export default function DashboardSidebar() {
  return (
    <div className="account-sidebar-shell">
      <Link href="/" style={{ display: "flex", marginBottom: 22 }}>
        <img src="/mk-logo.svg" alt="MontKailash Cannabis" style={{ height: 64, cursor: "pointer" }} />
      </Link>
      <AccountNav />
    </div>
  );
}
