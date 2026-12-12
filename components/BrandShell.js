// Shared chrome for every /brand/* page - see AdminShell.js's comment for
// the same reasoning (separate surface, separate sign-in, never shares a
// cookie with customer/staff sessions). Same responsive sidebar shape as
// AdminShell: a persistent column at lg+, a shadcn Sheet drawer below that
// - the brand portal grew from single-purpose (browse + edit your own
// products) into a multi-tab dashboard, so it needed the same chrome.

import { useState } from "react";
import { Menu } from "lucide-react";
import BrandNav from "@/components/BrandNav";
import BrandNotificationBell from "@/components/BrandNotificationBell";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";

export default function BrandShell({ brand, children }) {
  const [navOpen, setNavOpen] = useState(false);

  async function signOut() {
    await fetch("/api/brand/signout", { method: "POST" });
    window.location.href = "/brand/login";
  }

  return (
    <div style={{ minHeight: "100vh", background: "var(--cream)" }}>
      <header
        style={{
          background: "var(--gradient-navy)",
          color: "#fff",
          padding: "10px 24px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          boxShadow: "var(--shadow-sm)",
          position: "sticky",
          top: 0,
          zIndex: 30,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 9, fontWeight: 800, fontSize: 15 }}>
          <button
            type="button"
            onClick={() => setNavOpen(true)}
            className="lg:hidden flex"
            aria-label="Open brand portal menu"
            style={{ background: "transparent", border: "none", color: "#fff", cursor: "pointer", padding: 4, marginLeft: -4 }}
          >
            <Menu size={20} strokeWidth={2.25} />
          </button>
          <span style={{ background: "#fff", borderRadius: 10, padding: "5px 12px", display: "flex", alignItems: "center" }}>
            <img src="/mk-logo.svg" alt="MontKailash Cannabis" style={{ height: 38 }} />
          </span>
          <span
            className="hidden sm:inline-flex"
            style={{
              background: "rgba(255,255,255,0.14)",
              border: "1px solid rgba(255,255,255,0.28)",
              color: "#9fe0d8",
              borderRadius: 20,
              padding: "2px 10px",
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: 0.3,
              textTransform: "uppercase",
            }}
          >
            Brand · {brand.brand_name}
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 13 }}>
          <BrandNotificationBell />
          <span className="hidden sm:inline">{brand.name}</span>
          <button
            onClick={signOut}
            style={{
              cursor: "pointer",
              fontWeight: 600,
              background: "transparent",
              border: "none",
              color: "#fff",
              fontSize: 13,
              padding: "6px 4px",
            }}
          >
            Sign out
          </button>
        </div>
      </header>

      <Sheet open={navOpen} onOpenChange={setNavOpen}>
        <SheetContent side="left" className="p-4">
          <SheetHeader className="p-0 mb-2">
            <SheetTitle>Brand portal menu</SheetTitle>
          </SheetHeader>
          <BrandNav onNavigate={() => setNavOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="container lg:grid lg:grid-cols-[220px_1fr]" style={{ padding: "24px 24px 70px", gap: 26, alignItems: "start" }}>
        <div className="hidden lg:block" style={{ position: "sticky", top: 90 }}>
          <BrandNav />
        </div>
        <div style={{ minWidth: 0 }}>{children}</div>
      </div>
    </div>
  );
}
