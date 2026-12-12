import Head from "next/head";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import AccountNav from "@/components/AccountNav";
import { getCurrentUser } from "@/lib/auth";
import { getClaim } from "@/lib/accountData";
import { formatDate } from "@/lib/utils";

const STATUS_LABEL = { submitted: "Submitted", approved: "Approved", denied: "Denied" };
const STATUS_STYLE = {
  submitted: { background: "var(--amber-bg)", color: "var(--amber)" },
  approved: { background: "var(--teal-tint)", color: "var(--teal-700)" },
  denied: { background: "var(--red-bg)", color: "var(--red)" },
};

function Field({ label, value }) {
  return (
    <div style={{ padding: "10px 14px", borderBottom: "1px solid var(--light-gray)" }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: "var(--dark-gray)", textTransform: "uppercase", letterSpacing: 0.3 }}>{label}</div>
      <div style={{ fontSize: 14, marginTop: 2 }}>{value || "—"}</div>
    </div>
  );
}

// Matches the OCS Wholesale "Claim Details" screen this feature was
// modeled on, field for field.
export default function ClaimDetailPage({ user, claim }) {
  if (!user) {
    return (
      <>
        <Navbar title="Claim" />
        <main id="main-content" className="container" style={{ padding: "60px 24px", textAlign: "center" }}>
          <p style={{ color: "var(--dark-gray)" }}>Sign in to view this claim.</p>
        </main>
        <Footer />
      </>
    );
  }

  if (!claim) {
    return (
      <>
        <Navbar title="Claim" />
        <main id="main-content" className="container" style={{ padding: "60px 24px", textAlign: "center" }}>
          <p style={{ color: "var(--dark-gray)" }}>Claim not found.</p>
          <Link href="/account/claims" className="btn btn-secondary btn-sm" style={{ marginTop: 12, display: "inline-flex" }}>
            Back to claims
          </Link>
        </main>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Head>
        <title>{claim.claim_number} | MontKailash</title>
      </Head>
      <Navbar title="Claim" />
      <main id="main-content" className="container sidebar-content-grid" style={{ padding: "24px 24px 70px", gap: 26, alignItems: "start" }}>
        <AccountNav />
        <div style={{ minWidth: 0, maxWidth: 560 }}>
          <Link href="/account/claims" className="btn-ghost btn-sm" style={{ marginBottom: 14, display: "inline-flex" }}>
            ← Back to claims
          </Link>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18, flexWrap: "wrap", gap: 10 }}>
            <h1 className="page-heading-mobile-dup" style={{ fontSize: 20, margin: 0, color: "var(--deep-navy)" }}>
              Claim Details - {claim.claim_number}
            </h1>
            <span className="chip" style={STATUS_STYLE[claim.status]}>
              {STATUS_LABEL[claim.status]}
            </span>
          </div>

          <div className="card" style={{ overflow: "hidden" }}>
            <Field label="Product Name" value={claim.product_name} />
            <Field label="Store Name" value={claim.store_name} />
            <Field label="Store Address" value={claim.store_address} />
            <Field label="Order ID" value={claim.order_number} />
            <Field label="Purchase Date" value={formatDate(claim.created_at)} />
            <Field label="Product Category" value={claim.category} />
            <Field label="Claim Reason" value={claim.reason_code} />
            <Field label="Item/SKU Number" value={claim.sku} />
            <Field label="Lot Number" value={claim.lot_number} />
            <Field label="Packaging Size" value={claim.size} />
            <Field label="Number of Units" value={claim.units} />
            <Field label="Additional Comments" value={claim.additional_comments} />
            {claim.resolution_notes && <Field label="Resolution Notes" value={claim.resolution_notes} />}
          </div>

          <div style={{ marginTop: 18 }}>
            <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>Supporting photos</div>
            <div style={{ display: "flex", gap: 12 }}>
              {claim.photos.map((p) => (
                <a key={p.id} href={p.url} target="_blank" rel="noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element -- customer-uploaded URL, not a local/optimizable asset */}
                  <img
                    src={p.url}
                    alt={p.photo_type}
                    style={{ width: 140, height: 140, objectFit: "cover", borderRadius: "var(--radius-sm)", border: "1px solid var(--light-gray)" }}
                  />
                  <div style={{ fontSize: 11, color: "var(--dark-gray)", marginTop: 4, textAlign: "center", textTransform: "capitalize" }}>{p.photo_type}</div>
                </a>
              ))}
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}

export async function getServerSideProps({ req, params }) {
  const user = await getCurrentUser(req);
  if (!user) return { props: { user: null, claim: null } };

  const claim = await getClaim(req, params.id);
  return { props: { user, claim } };
}
