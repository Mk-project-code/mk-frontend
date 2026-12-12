import Head from "next/head";
import { useRouter } from "next/router";
import { useState } from "react";
import AdminShell from "@/components/AdminShell";
import { requireStaffForTab, getAdminJson } from "@/lib/staffAuth";
import { useToast } from "@/lib/ToastContext";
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

export default function AdminClaimDetailPage({ staff, claim: initialClaim }) {
  const [claim, setClaim] = useState(initialClaim);
  const router = useRouter();
  const { showToast } = useToast();

  if (!claim) {
    return (
      <AdminShell staff={staff}>
        <p>Claim not found.</p>
      </AdminShell>
    );
  }

  async function runAction(path, resolutionNotes, failMessage) {
    const res = await fetch(`/api/admin/claims/${claim.id}/${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ resolution_notes: resolutionNotes || null }),
    });
    if (res.ok) {
      setClaim(await res.json());
    } else {
      const body = await res.json().catch(() => ({}));
      showToast(body.detail || failMessage, { variant: "error" });
    }
  }

  function approve() {
    const notes = window.prompt("Resolution notes (optional):", "");
    if (notes === null) return;
    runAction("approve", notes, "Couldn't approve that claim.");
  }

  function deny() {
    const notes = window.prompt("Reason for denying (optional):", "");
    if (notes === null) return;
    runAction("deny", notes, "Couldn't deny that claim.");
  }

  return (
    <AdminShell staff={staff}>
      <Head>
        <title>{claim.claim_number} | Claims | MontKailash Admin</title>
      </Head>
      <button onClick={() => router.push("/admin/claims")} className="btn-ghost btn-sm" style={{ marginBottom: 14 }}>
        ← Back to claims
      </button>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18, flexWrap: "wrap", gap: 10 }}>
        <h1 style={{ fontSize: 20, fontWeight: 800, margin: 0 }}>Claim {claim.claim_number}</h1>
        <span className="chip" style={STATUS_STYLE[claim.status]}>
          {STATUS_LABEL[claim.status]}
        </span>
      </div>

      <div className="card" style={{ maxWidth: 640, overflow: "hidden" }}>
        <Field label="Customer" value={`${claim.customer_name} (${claim.customer_email})`} />
        <Field label="Product Name" value={claim.product_name} />
        <Field label="Brand" value={claim.brand} />
        <Field label="Store Name" value={claim.store_name} />
        <Field label="Store Address" value={claim.store_address} />
        <Field label="Order ID" value={claim.order_number} />
        <Field label="Purchase Date" value={formatDate(claim.created_at)} />
        <Field label="Product Category" value={claim.category} />
        <Field label="Claim Reason" value={claim.reason_code} />
        <Field label="Item/SKU Number" value={claim.sku} />
        <Field label="GTIN" value={claim.gtin} />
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
              <img
                src={p.url}
                alt={p.photo_type}
                style={{ width: 160, height: 160, objectFit: "cover", borderRadius: "var(--radius-sm)", border: "1px solid var(--light-gray)" }}
              />
              <div style={{ fontSize: 11, color: "var(--dark-gray)", marginTop: 4, textAlign: "center", textTransform: "capitalize" }}>{p.photo_type}</div>
            </a>
          ))}
        </div>
      </div>

      {claim.status === "submitted" && (
        <div style={{ display: "flex", gap: 10, marginTop: 24 }}>
          <button onClick={deny} className="btn btn-secondary" style={{ borderColor: "var(--red)", color: "var(--red)" }}>
            Deny
          </button>
          <button onClick={approve} className="btn btn-primary">
            Approve
          </button>
        </div>
      )}
    </AdminShell>
  );
}

export async function getServerSideProps({ req, params }) {
  const guard = await requireStaffForTab(req, "claims");
  if (guard.redirect) return guard;

  const claim = await getAdminJson(`/admin/claims/${params.id}`, req);
  return { props: { staff: guard.staff, claim } };
}
