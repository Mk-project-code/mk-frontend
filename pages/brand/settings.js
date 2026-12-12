import Head from "next/head";
import { Mail, Tag, CalendarClock } from "lucide-react";
import BrandShell from "@/components/BrandShell";
import BrandPushToggle from "@/components/BrandPushToggle";
import { requireBrand } from "@/lib/brandAuth";
import { formatDate } from "@/lib/utils";

// Merges what used to be a separate /brand/profile page in here - both
// were "view your own account, adjust what's adjustable" content, so one
// Settings page covers it instead of two nav items for closely related
// things.

function InfoField({ icon: Icon, label, value }) {
  return (
    <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
      <div
        style={{
          width: 32,
          height: 32,
          borderRadius: 8,
          background: "var(--teal-tint)",
          color: "var(--teal-700)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flex: "none",
        }}
      >
        <Icon size={15} strokeWidth={2} />
      </div>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: "0.04em", color: "var(--dark-gray)", fontWeight: 700, marginBottom: 2 }}>
          {label}
        </div>
        <div style={{ fontSize: 14, fontWeight: 600, color: "var(--charcoal)", overflowWrap: "break-word" }}>{value}</div>
      </div>
    </div>
  );
}

export default function BrandSettingsPage({ brand }) {
  const isActive = brand.status === "active";

  return (
    <BrandShell brand={brand}>
      <Head>
        <title>Settings | MontKailash brand portal</title>
      </Head>

      <div className="card" style={{ padding: 20, marginBottom: 18 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h1 style={{ fontSize: 18, fontWeight: 800, margin: "0 0 2px" }}>Settings</h1>
            <div style={{ fontSize: 13, color: "var(--dark-gray)" }}>
              {brand.name} · {brand.brand_name} partner account
            </div>
          </div>
          <span className={`chip ${isActive ? "chip-success" : "chip-danger"}`}>{isActive ? "Active" : "Suspended"}</span>
        </div>
      </div>

      <div className="card card-pad" style={{ marginBottom: 18 }}>
        <div className="section-heading" style={{ marginBottom: 4 }}>
          <h3 style={{ margin: 0 }}>Account Details</h3>
        </div>
        <p style={{ fontSize: 12, color: "var(--muted-gray)", margin: "0 0 20px" }}>
          To change any of this information, contact the MontKailash Partner Team.
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 22 }}>
          <InfoField icon={Mail} label="Email" value={brand.email} />
          <InfoField icon={Tag} label="Brand" value={brand.brand_name} />
          {brand.created_at && <InfoField icon={CalendarClock} label="Partner Since" value={formatDate(brand.created_at)} />}
        </div>
      </div>

      <div className="card" style={{ padding: "4px 20px" }}>
        <BrandPushToggle />
      </div>
    </BrandShell>
  );
}

export async function getServerSideProps({ req }) {
  const guard = await requireBrand(req);
  if (guard.redirect) return guard;
  return { props: { brand: guard.brand } };
}
