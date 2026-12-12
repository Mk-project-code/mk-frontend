import Head from "next/head";
import { useEffect, useState } from "react";
import AdminShell from "@/components/AdminShell";
import { requireStaffForTab } from "@/lib/staffAuth";
import { useToast } from "@/lib/ToastContext";

const STATUS_TABS = [
  { key: "pending", label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
];

const FIELD_LABELS = {
  image_url: "Primary image URL",
  additional_images: "Additional image URLs",
  short_description: "Short description",
  long_description: "Long description",
  terpenes: "Terpenes",
  thc_min: "THC min (%)",
  thc_max: "THC max (%)",
  cbd_min: "CBD min (%)",
  cbd_max: "CBD max (%)",
};

export default function AdminBrandEditsPage({ staff }) {
  const [status, setStatus] = useState("pending");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const { showToast } = useToast();

  async function load(nextStatus) {
    setLoading(true);
    const res = await fetch(`/api/admin/brand-edits?status=${nextStatus}`);
    if (res.ok) setRows(await res.json());
    setLoading(false);
  }

  useEffect(() => {
    load(status);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  async function act(edit, action) {
    setBusyId(edit.id);
    const res = await fetch(`/api/admin/brand-edits/${edit.id}/${action}`, { method: "POST" });
    if (res.ok) {
      showToast(action === "approve" ? `Approved ${FIELD_LABELS[edit.field] || edit.field} for ${edit.product_name}.` : `Rejected the edit.`);
      load(status);
    } else {
      const body = await res.json().catch(() => ({}));
      showToast(body.detail || "Couldn't complete that action.", { variant: "error" });
    }
    setBusyId(null);
  }

  return (
    <AdminShell staff={staff}>
      <Head>
        <title>Brand edits | MontKailash Admin</title>
      </Head>
      <h1 style={{ fontSize: 22, fontWeight: 800, margin: "0 0 6px" }}>Brand edits</h1>
      <p style={{ fontSize: 12.5, color: "var(--muted-gray)", margin: "0 0 18px" }}>
        Edits brand accounts have proposed to their own products - pictures, description, THC, CBD, terpenes. Nothing here goes live until approved.
      </p>

      <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        {STATUS_TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setStatus(t.key)}
            className="chip"
            style={{
              cursor: "pointer",
              border: "1px solid var(--light-gray)",
              background: status === t.key ? "var(--teal-tint)" : "#fff",
              color: status === t.key ? "var(--teal-700)" : "var(--dark-gray)",
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <p style={{ fontSize: 13, color: "var(--dark-gray)" }}>Loading…</p>
      ) : rows.length === 0 ? (
        <div className="empty-state">Nothing in this view right now.</div>
      ) : (
        <div className="table-wrap table-wrap-scroll">
          <table className="mk-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Brand</th>
                <th>Field</th>
                <th>Old value</th>
                <th>New value</th>
                {status === "pending" && <th>Action</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((edit) => (
                <tr key={edit.id}>
                  <td style={{ fontWeight: 600 }}>{edit.product_name}</td>
                  <td style={{ color: "var(--dark-gray)" }}>{edit.brand_name}</td>
                  <td>{FIELD_LABELS[edit.field] || edit.field}</td>
                  <td style={{ color: "var(--dark-gray)", maxWidth: 220 }}>{edit.old_value || "—"}</td>
                  <td style={{ color: "var(--dark-gray)", maxWidth: 220 }}>{edit.new_value || "—"}</td>
                  {status === "pending" && (
                    <td style={{ display: "flex", gap: 6 }}>
                      <button type="button" className="btn btn-primary btn-sm" disabled={busyId === edit.id} onClick={() => act(edit, "approve")}>
                        Approve
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={busyId === edit.id}
                        style={{ borderColor: "var(--red)", color: "var(--red)" }}
                        onClick={() => act(edit, "reject")}
                      >
                        Reject
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminShell>
  );
}

export async function getServerSideProps({ req }) {
  const guard = await requireStaffForTab(req, "brandedits");
  if (guard.redirect) return guard;
  return { props: { staff: guard.staff } };
}
