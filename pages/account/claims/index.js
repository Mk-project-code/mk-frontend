import Head from "next/head";
import Link from "next/link";
import { useEffect, useState } from "react";
import { UploadCloud, FileWarning, ChevronDown, ChevronUp } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import AccountNav from "@/components/AccountNav";
import { getCurrentUser } from "@/lib/auth";
import { useToast } from "@/lib/ToastContext";
import { formatDate } from "@/lib/utils";

// Customer-facing claims: "Start a claim" (an eligible-order-item picker
// that expands into an inline form, mirroring OCS Wholesale's own "Start a
// Claim" claims portal - the reference this feature was modeled on) plus
// "My claims" below it. Launch scope, enforced server-side too (see
// mk-backend/app/routers/claims.py): Vapes only, within 48 hours of
// purchase.

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

const STATUS_LABEL = { submitted: "Submitted", approved: "Approved", denied: "Denied" };
const STATUS_STYLE = {
  submitted: { background: "var(--amber-bg)", color: "var(--amber)" },
  approved: { background: "var(--teal-tint)", color: "var(--teal-700)" },
  denied: { background: "var(--red-bg)", color: "var(--red)" },
};

const emptyForm = { reason_code: "", units: 1, lot_number: "", additional_comments: "", productPhotoUrl: "", packagingPhotoUrl: "" };

function PhotoUpload({ label, url, uploading, onUpload }) {
  const inputId = `claim-photo-${label.replace(/\s+/g, "-").toLowerCase()}`;
  return (
    <div>
      <div className="field-label">{label}</div>
      {url && (
        // eslint-disable-next-line @next/next/no-img-element -- customer-uploaded URL, not a local/optimizable asset
        <img src={url} alt={label} style={{ width: 72, height: 72, objectFit: "cover", borderRadius: "var(--radius-sm)", border: "1px solid var(--light-gray)", marginBottom: 6 }} />
      )}
      <div>
        <label htmlFor={inputId} className="btn btn-secondary btn-sm" style={{ cursor: uploading ? "wait" : "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}>
          <UploadCloud size={14} strokeWidth={2.25} />
          {uploading ? "Uploading…" : url ? "Replace photo" : "Upload photo"}
        </label>
        <input
          id={inputId}
          type="file"
          accept={ALLOWED_IMAGE_TYPES.join(",")}
          onChange={onUpload}
          disabled={uploading}
          style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0,0,0,0)" }}
        />
      </div>
    </div>
  );
}

function ClaimForm({ item, reasonCodes, onSubmitted, showToast }) {
  const [form, setForm] = useState(emptyForm);
  const [uploadingField, setUploadingField] = useState(null);
  const [saving, setSaving] = useState(false);

  async function uploadPhoto(e, field) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      showToast("Only JPEG, PNG, or WEBP images are allowed.", { variant: "error" });
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      showToast("Image must be smaller than 8MB.", { variant: "error" });
      return;
    }
    setUploadingField(field);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/claims/upload-photo", { method: "POST", body });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        showToast(errBody.detail || "Couldn't upload that photo.", { variant: "error" });
        return;
      }
      const data = await res.json();
      setForm((f) => ({ ...f, [field]: data.url }));
    } finally {
      setUploadingField(null);
    }
  }

  async function submit(e) {
    e.preventDefault();
    if (!form.productPhotoUrl || !form.packagingPhotoUrl) {
      showToast("A photo of the product and a photo of the packaging (showing the lot code) are both required.", { variant: "error" });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/claims", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          order_item_id: item.order_item_id,
          reason_code: form.reason_code,
          units: Number(form.units) || 1,
          lot_number: form.lot_number,
          additional_comments: form.additional_comments || undefined,
          photos: [
            { photo_type: "product", url: form.productPhotoUrl },
            { photo_type: "packaging", url: form.packagingPhotoUrl },
          ],
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        showToast(body.detail || "Couldn't submit that claim.", { variant: "error" });
        return;
      }
      const claim = await res.json();
      showToast(`Claim ${claim.claim_number} submitted.`);
      onSubmitted(claim);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} style={{ padding: "14px 16px", borderTop: "1px solid var(--light-gray)", display: "flex", flexDirection: "column", gap: 12 }}>
      <div>
        <label className="field-label" htmlFor="claim-reason">
          Claim reason
        </label>
        <select id="claim-reason" className="input" required value={form.reason_code} onChange={(e) => setForm((f) => ({ ...f, reason_code: e.target.value }))}>
          <option value="" disabled>
            Select a reason…
          </option>
          {reasonCodes.map((code) => (
            <option key={code} value={code}>
              {code}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="field-label" htmlFor="claim-lot">
          Lot number <span style={{ fontWeight: 400, color: "var(--dark-gray)" }}>(printed on the packaging)</span>
        </label>
        <input id="claim-lot" className="input" required value={form.lot_number} onChange={(e) => setForm((f) => ({ ...f, lot_number: e.target.value }))} />
      </div>
      <div>
        <label className="field-label" htmlFor="claim-units">
          Number of units
        </label>
        <input
          id="claim-units"
          type="number"
          min={1}
          max={item.qty}
          className="input"
          value={form.units}
          onChange={(e) => setForm((f) => ({ ...f, units: e.target.value }))}
        />
      </div>
      <div>
        <label className="field-label" htmlFor="claim-comments">
          Additional comments
        </label>
        <textarea id="claim-comments" className="input" rows={3} value={form.additional_comments} onChange={(e) => setForm((f) => ({ ...f, additional_comments: e.target.value }))} />
      </div>
      <div style={{ display: "flex", gap: 20, flexWrap: "wrap" }}>
        <PhotoUpload label="Photo of the product" url={form.productPhotoUrl} uploading={uploadingField === "product"} onUpload={(e) => uploadPhoto(e, "productPhotoUrl")} />
        <PhotoUpload label="Photo of the packaging (showing lot code)" url={form.packagingPhotoUrl} uploading={uploadingField === "packaging"} onUpload={(e) => uploadPhoto(e, "packagingPhotoUrl")} />
      </div>
      <button type="submit" className="btn btn-primary btn-sm" disabled={saving} style={{ alignSelf: "flex-start" }}>
        {saving ? "Submitting…" : "Submit claim"}
      </button>
    </form>
  );
}

export default function ClaimsPage({ user }) {
  const [eligibleItems, setEligibleItems] = useState([]);
  const [reasonCodes, setReasonCodes] = useState([]);
  const [myClaims, setMyClaims] = useState([]);
  const [expandedId, setExpandedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const { showToast } = useToast();

  useEffect(() => {
    if (!user) return;
    Promise.all([
      fetch("/api/claims/eligible-items").then((r) => (r.ok ? r.json() : { items: [] })),
      fetch("/api/claims/reason-codes").then((r) => (r.ok ? r.json() : [])),
      fetch("/api/claims").then((r) => (r.ok ? r.json() : { items: [] })),
    ]).then(([eligible, codes, claims]) => {
      setEligibleItems(eligible.items || []);
      setReasonCodes(codes || []);
      setMyClaims(claims.items || []);
      setLoading(false);
    });
  }, [user]);

  function onSubmitted(claim) {
    setEligibleItems((prev) => prev.filter((i) => i.order_item_id !== expandedId));
    setMyClaims((prev) => [{ id: claim.id, claim_number: claim.claim_number, status: claim.status, product_name: claim.product_name, reason_code: claim.reason_code, created_at: claim.created_at }, ...prev]);
    setExpandedId(null);
  }

  if (!user) {
    return (
      <>
        <Navbar title="Claims" />
        <main id="main-content" className="container" style={{ padding: "60px 24px", textAlign: "center" }}>
          <p style={{ color: "var(--dark-gray)" }}>Sign in to file or view a claim.</p>
        </main>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Head>
        <title>Claims | MontKailash</title>
      </Head>
      <Navbar title="Claims" />
      <main id="main-content" className="container sidebar-content-grid" style={{ padding: "24px 24px 70px", gap: 26, alignItems: "start" }}>
        <AccountNav />
        <div style={{ minWidth: 0, maxWidth: 640 }}>
          <h1 className="page-heading-mobile-dup" style={{ fontSize: 22, margin: "0 0 6px", color: "var(--deep-navy)" }}>
            Start a claim
          </h1>
          <p style={{ fontSize: 12.5, color: "var(--dark-gray)", marginBottom: 18 }}>
            Claims are available for Vapes purchased within the last 48 hours.
          </p>

          {!loading && eligibleItems.length === 0 && (
            <div className="empty-state" style={{ marginBottom: 24 }}>
              <div className="empty-state-icon">
                <FileWarning size={22} strokeWidth={2} />
              </div>
              No eligible items right now.
            </div>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 30 }}>
            {eligibleItems.map((item) => {
              const expanded = expandedId === item.order_item_id;
              return (
                <div key={item.order_item_id} className="card" style={{ overflow: "hidden" }}>
                  <button
                    type="button"
                    onClick={() => setExpandedId(expanded ? null : item.order_item_id)}
                    style={{ width: "100%", display: "flex", alignItems: "center", gap: 12, padding: "12px 16px", background: "none", border: "none", cursor: "pointer", textAlign: "left" }}
                  >
                    {item.image_url && (
                      // eslint-disable-next-line @next/next/no-img-element -- catalogue-hosted URL, not a local/optimizable asset
                      <img src={item.image_url} alt={item.product_name} style={{ width: 44, height: 44, objectFit: "cover", borderRadius: "var(--radius-sm)", border: "1px solid var(--light-gray)", flex: "none" }} />
                    )}
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 14, fontWeight: 700 }}>{item.product_name}</div>
                      <div style={{ fontSize: 12, color: "var(--dark-gray)" }}>
                        {item.order_number} · {formatDate(item.placed_at)}
                      </div>
                    </div>
                    {expanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                  </button>
                  {expanded && <ClaimForm item={item} reasonCodes={reasonCodes} onSubmitted={onSubmitted} showToast={showToast} />}
                </div>
              );
            })}
          </div>

          <h2 style={{ fontSize: 17, margin: "0 0 12px" }}>My claims</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {myClaims.map((c) => (
              <Link
                key={c.id}
                href={`/account/claims/${c.id}`}
                className="card"
                style={{ padding: 14, display: "flex", justifyContent: "space-between", alignItems: "center", textDecoration: "none", color: "inherit" }}
              >
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700 }}>{c.claim_number}</div>
                  <div style={{ fontSize: 12, color: "var(--dark-gray)" }}>
                    {c.product_name} · {c.reason_code}
                  </div>
                </div>
                <span className="chip" style={STATUS_STYLE[c.status]}>
                  {STATUS_LABEL[c.status]}
                </span>
              </Link>
            ))}
            {!loading && myClaims.length === 0 && <p style={{ fontSize: 12.5, color: "var(--dark-gray)" }}>No claims filed yet.</p>}
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}

export async function getServerSideProps({ req }) {
  const user = await getCurrentUser(req);
  return { props: { user } };
}
