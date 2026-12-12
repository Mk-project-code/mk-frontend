import { useState } from "react";
import { LogOut, Menu } from "lucide-react";
import AdminNav from "@/components/AdminNav";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";

// Shared chrome for every /admin/<tab> page: a header identifying the
// signed-in staff member + sign out, and the role-gated tab sidebar.
// Deliberately not the public Navbar - the admin dashboard is a separate
// surface staff sign into independently (see mk-backend/README.md's note
// on staff sessions never sharing a cookie with customer sessions).
//
// Responsive: the sidebar is a persistent column at lg+ (1024px), and a
// slide-out drawer (the shadcn Sheet primitive, previously installed but
// unused) opened from a header hamburger below that - the admin section
// was desktop-only before this.

function initialsOf(name) {
  return name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function roleLabel(role) {
  if (!role) return "";
  return role.charAt(0).toUpperCase() + role.slice(1);
}

export default function AdminShell({ staff, children }) {
  const [navOpen, setNavOpen] = useState(false);

  async function signOut() {
    await fetch("/api/staff/signout", { method: "POST" });
    window.location.href = "/admin/login";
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
        <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
          <button
            type="button"
            onClick={() => setNavOpen(true)}
            className="lg:hidden flex"
            aria-label="Open admin menu"
            style={{ background: "transparent", border: "none", color: "#fff", cursor: "pointer", padding: 4, marginLeft: -4 }}
          >
            <Menu size={20} strokeWidth={2.25} />
          </button>
          <div style={{ display: "flex", alignItems: "center", gap: 9, fontWeight: 800, fontSize: 15 }}>
            {/* Real logo file, matches Navbar.js/AgeGate.js/admin/login.js -
                see login.js's comment on why not a generic icon. Wrapped in
                a light chip because the mark's colors (teal/blue) wash out
                against this header's dark navy gradient otherwise. */}
            <span style={{ background: "#fff", borderRadius: 10, padding: "5px 12px", display: "flex", alignItems: "center" }}>
              <img src="/mk-logo.svg" alt="MontKailash Cannabis" style={{ height: 38 }} />
            </span>
            {/* Role/user-type badge, shown for every signed-in staff member
                (never a customer - the admin dashboard is staff-only, see
                this file's module docstring) so it's always clear which
                kind of account is signed in, right next to the logo. */}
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
              {roleLabel(staff.role)}
            </span>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 13 }}>
          <div className="hidden sm:flex" style={{ alignItems: "center", gap: 9 }}>
            <span
              style={{
                width: 28,
                height: 28,
                borderRadius: "50%",
                background: "rgba(255,255,255,0.16)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 11,
                fontWeight: 700,
                flex: "none",
              }}
            >
              {initialsOf(staff.name)}
            </span>
            <span>
              {staff.name} <span style={{ color: "#9fe0d8" }}>· {staff.title || staff.role}</span>
              {staff.store && <span style={{ color: "#9fe0d8" }}> · {staff.store.name}</span>}
            </span>
          </div>
          <button
            onClick={signOut}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              cursor: "pointer",
              fontWeight: 600,
              background: "transparent",
              border: "none",
              color: "#fff",
              fontSize: 13,
              padding: "6px 4px",
            }}
          >
            <LogOut size={14} strokeWidth={2.25} />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>
      </header>

      <Sheet open={navOpen} onOpenChange={setNavOpen}>
        <SheetContent side="left" className="p-4">
          <SheetHeader className="p-0 mb-2">
            <SheetTitle>Admin menu</SheetTitle>
          </SheetHeader>
          <AdminNav role={staff.role} onNavigate={() => setNavOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="container lg:grid lg:grid-cols-[220px_1fr]" style={{ padding: "24px 24px 70px", gap: 26, alignItems: "start" }}>
        <div className="hidden lg:block" style={{ position: "sticky", top: 90 }}>
          <AdminNav role={staff.role} />
        </div>
        <div style={{ minWidth: 0 }}>{children}</div>
      </div>
    </div>
  );
}
