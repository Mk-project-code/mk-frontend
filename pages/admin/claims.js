import Head from "next/head";
import Link from "next/link";
import { useState } from "react";
import { FileWarning } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { requireStaffForTab, getAdminJson } from "@/lib/staffAuth";
import { useToast } from "@/lib/ToastContext";

// Staff review queue for customer product claims (see mk-backend's
// app/routers/admin_claims.py) - same card/status-chip/runAction shape as
// pages/admin/delivery.js, just a review queue instead of a status
// pipeline (submitted -> approved/denied, not a sequential advance).

const STATUS_LABEL = {
  submitted: "Submitted",
  approved: "Approved",
  denied: "Denied",
};
const STATUS_STYLE = {
  submitted: { background: "var(--amber-bg)", color: "var(--amber)" },
  approved: { background: "var(--teal-tint)", color: "var(--teal-700)" },
  denied: { background: "var(--red-bg)", color: "var(--red)" },
};

export default function AdminClaimsPage({ staff, items: initialItems }) {
  const [items, setItems] = useState(initialItems);
  const { showToast } = useToast();

  function applyUpdate(updated) {
    setItems((prev) => prev.filter((c) => c.id !== updated.id));
  }

  async function runAction(id, path, resolutionNotes, failMessage) {
    const res = await fetch(`/api/admin/claims/${id}/${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ resolution_notes: resolutionNotes || null }),
    });
    if (res.ok) {
      applyUpdate(await res.json());
    } else {
      const body = await res.json().catch(() => ({}));
      showToast(body.detail || failMessage, { variant: "error" });
    }
  }

  function approve(id) {
    const notes = window.prompt("Resolution notes (optional):", "");
    if (notes === null) return; // cancelled the prompt
    runAction(id, "approve", notes, "Couldn't approve that claim.");
  }

  function deny(id) {
    const notes = window.prompt("Reason for denying (optional):", "");
    if (notes === null) return;
    runAction(id, "deny", notes, "Couldn't deny that claim.");
  }

  return (
    <AdminShell staff={staff}>
      <Head>
        <title>Claims | MontKailash Admin</title>
      </Head>
      <h1 style={{ fontSize: 22, fontWeight: 800, margin: "0 0 18px" }}>Claims</h1>

      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {items.map((c) => (
          <div key={c.id} className="card card-pad" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 10 }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 700 }}>
                <Link href={`/admin/claims/${c.id}`}>{c.claim_number}</Link>{" "}
                <span style={{ fontWeight: 500, color: "var(--dark-gray)" }}>· {c.store_name}</span>
              </div>
              <div style={{ fontSize: 12, color: "var(--dark-gray)", marginTop: 2 }}>
                {c.customer_name} · {c.customer_email}
              </div>
              <div style={{ fontSize: 13, marginTop: 4 }}>
                {c.product_name} <span style={{ color: "var(--dark-gray)" }}>× {c.units}</span>
              </div>
              <div style={{ fontSize: 12, color: "var(--dark-gray)", marginTop: 2 }}>
                Reason: {c.reason_code} · Lot {c.lot_number}
              </div>
              {c.additional_comments && (
                <div style={{ fontSize: 12, color: "var(--dark-gray)", marginTop: 2 }}>&ldquo;{c.additional_comments}&rdquo;</div>
              )}
              <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                {c.photos.map((p) => (
                  <a key={p.id} href={p.url} target="_blank" rel="noreferrer">
                    <img src={p.url} alt={p.photo_type} style={{ width: 48, height: 48, objectFit: "cover", borderRadius: "var(--radius-xs)", border: "1px solid var(--light-gray)" }} />
                  </a>
                ))}
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <span className="chip" style={STATUS_STYLE[c.status]}>
                {STATUS_LABEL[c.status]}
              </span>
              {c.status === "submitted" && (
                <>
                  <button onClick={() => deny(c.id)} className="btn btn-secondary btn-sm" style={{ borderColor: "var(--red)", color: "var(--red)" }}>
                    Deny
                  </button>
                  <button onClick={() => approve(c.id)} className="btn btn-primary btn-sm">
                    Approve
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
        {items.length === 0 && (
          <div className="empty-state">
            <div className="empty-state-icon">
              <FileWarning size={22} strokeWidth={2} />
            </div>
            No claims pending.
          </div>
        )}
      </div>
    </AdminShell>
  );
}

export async function getServerSideProps({ req }) {
  const guard = await requireStaffForTab(req, "claims");
  if (guard.redirect) return guard;

  const data = await getAdminJson("/admin/claims?status=submitted", req);
  return {
    props: {
      staff: guard.staff,
      items: data?.items ?? [],
    },
  };
}
