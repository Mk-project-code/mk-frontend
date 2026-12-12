import Head from "next/head";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/router";
import { UploadCloud } from "lucide-react";
import BrandShell from "@/components/BrandShell";
import { requireBrand, getBrandJson } from "@/lib/brandAuth";
import { useToast } from "@/lib/ToastContext";
import { truncatePotency } from "@/lib/productDisplay";

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // mirrors app/blob_storage.py's MAX_UPLOAD_BYTES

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

const STATUS_CHIP = {
  pending: "chip-low",
  approved: "chip-success",
  rejected: "chip-danger",
};

const CANNABINOID_FIELDS = ["thc_min", "thc_max", "cbd_min", "cbd_max"];
const CANNABINOID_PAIRS = [
  ["thc_min", "thc_max"],
  ["cbd_min", "cbd_max"],
];

// Range (0-100) and min<=max are real rejects - mirrors
// app/schemas.py's SubmitBrandEditRequest / brand_products.py's
// submit_product_edits exactly (a fast, clear error before a round trip).
// Decimal precision is NOT rejected here - see truncateCannabinoidValue
// below, which truncates instead, matching truncatePotency.
function validateCannabinoids(body, product) {
  for (const field of CANNABINOID_FIELDS) {
    if (field in body && body[field] !== null && (body[field] < 0 || body[field] > 100)) {
      return `${FIELD_LABELS[field]} must be between 0 and 100.`;
    }
  }
  for (const [minField, maxField] of CANNABINOID_PAIRS) {
    const effectiveMin = minField in body ? body[minField] : product[minField];
    const effectiveMax = maxField in body ? body[maxField] : product[maxField];
    if (effectiveMin != null && effectiveMax != null && Number(effectiveMin) > Number(effectiveMax)) {
      return `${FIELD_LABELS[minField]} can't be greater than ${FIELD_LABELS[maxField]}.`;
    }
  }
  return null;
}

// THC/CBD must never display (or be stored) rounded up - see
// truncatePotency's own comment (lib/productDisplay.js): a batch that
// tested at 31.849% is legally read as 31.84%, never 31.85%. Reused here
// (not reimplemented) so submit-time and display-time precision handling
// can never drift apart. Returns "" for an empty/null input so the field
// can still be cleared.
function truncateCannabinoidValue(raw) {
  if (raw === "" || raw == null) return "";
  return truncatePotency(raw);
}

export default function BrandProductEditPage({ brand, product, edits }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [form, setForm] = useState({
    image_url: product.image_url || "",
    additional_images: product.additional_images || "",
    short_description: product.short_description || "",
    long_description: product.long_description || "",
    terpenes: product.terpenes || "",
    thc_min: truncateCannabinoidValue(product.thc_min),
    thc_max: truncateCannabinoidValue(product.thc_max),
    cbd_min: truncateCannabinoidValue(product.cbd_min),
    cbd_max: truncateCannabinoidValue(product.cbd_max),
  });
  const [submitting, setSubmitting] = useState(false);
  // Keyed by field ("image_url" | "additional_images") rather than one
  // shared boolean - the two upload buttons below are independent, so
  // uploading a primary photo shouldn't visually disable the additional-
  // images button (or vice versa).
  const [uploadingField, setUploadingField] = useState(null);

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  // Uploads immediately on file select, separately from the form's own
  // submit - this only gets a real URL onto the server (Azure Blob
  // Storage, see app/blob_storage.py); the brand still has to click
  // "Submit for approval" same as if they'd pasted a URL by hand. Keeps
  // upload and propose-an-edit as two distinct steps, matching how the
  // rest of this form already works.
  //
  // Shared by both the Primary image and Additional images buttons below
  // - the upload endpoint itself has no concept of "primary" vs
  // "additional" (it just returns a URL), so which field the result lands
  // in, and whether it replaces or appends, is entirely a frontend
  // decision made here via `mode`.
  async function uploadImage(e, field, mode) {
    const file = e.target.files?.[0];
    e.target.value = ""; // lets the same file be re-selected later (e.g. after an error)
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
      const res = await fetch(`/api/brand/products/${product.id}/upload-image`, { method: "POST", body });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        showToast(errBody.detail || "Couldn't upload that image.", { variant: "error" });
        return;
      }
      const data = await res.json();
      if (mode === "append") {
        setForm((f) => ({ ...f, [field]: f[field] ? `${f[field]}\n${data.url}` : data.url }));
      } else {
        update(field, data.url);
      }
      showToast("Photo uploaded - click Submit for approval to propose it.");
    } finally {
      setUploadingField(null);
    }
  }

  // Clamps live, as the brand types, rather than only at submit - a third
  // decimal digit physically can't stick in the field (typing "24.567"
  // lands as "24.56", not "24.567" briefly shown then silently changed
  // later). String-length clamp, not a parse/round-trip through Number -
  // an in-progress value like "24." must stay typeable.
  function updateCannabinoid(field, rawValue) {
    const dot = rawValue.indexOf(".");
    const clamped = dot !== -1 && rawValue.length - dot - 1 > 2 ? rawValue.slice(0, dot + 3) : rawValue;
    update(field, clamped);
  }

  async function submit(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      // Only send fields that actually changed - no point in an approval
      // queue full of no-op "edits" for every untouched field.
      const body = {};
      for (const field of Object.keys(FIELD_LABELS)) {
        const isCannabinoid = CANNABINOID_FIELDS.includes(field);
        const current = isCannabinoid ? truncateCannabinoidValue(product[field]) : product[field] ?? "";
        // Truncate (never round) whatever the brand typed, right before
        // comparing/sending - catches someone pasting in a value with more
        // than 2 decimals without ever showing them an error for it.
        const next = isCannabinoid ? truncateCannabinoidValue(form[field]) : form[field];
        if (String(next) !== String(current)) {
          body[field] = isCannabinoid ? (next === "" ? null : Number(next)) : next;
        }
      }
      if (Object.keys(body).length === 0) {
        showToast("No changes to submit.", { variant: "error" });
        return;
      }
      const validationError = validateCannabinoids(body, product);
      if (validationError) {
        showToast(validationError, { variant: "error" });
        return;
      }
      const res = await fetch(`/api/brand/products/${product.id}/edits`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        showToast(errBody.detail || "Couldn't submit your edit.", { variant: "error" });
        return;
      }
      showToast("Submitted for marketing approval.");
      router.replace(router.asPath);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <BrandShell brand={brand}>
      <Head>
        <title>{product.product_name} | MontKailash brand portal</title>
      </Head>

      <Link href="/brand/products" style={{ fontSize: 12.5, fontWeight: 600, color: "var(--teal-700)" }}>
        ← Your products
      </Link>

      <div className="card" style={{ padding: 20, marginTop: 12, marginBottom: 18 }}>
        <h1 style={{ fontSize: 18, fontWeight: 800, margin: "0 0 4px" }}>{product.product_name}</h1>
        <p style={{ fontSize: 12.5, color: "var(--muted-gray)", margin: 0 }}>
          {product.category || "—"} {product.sub_category ? `· ${product.sub_category}` : ""} {product.size ? `· ${product.size}` : ""}
        </p>
      </div>

      <form onSubmit={submit} className="card" style={{ padding: 20, marginBottom: 18, display: "flex", flexDirection: "column", gap: 14 }}>
        <p style={{ fontSize: 12.5, color: "var(--muted-gray)", margin: 0 }}>
          Changes you submit here don&apos;t go live immediately - each field is held for marketing approval first.
        </p>

        {Object.entries(FIELD_LABELS).map(([field, label]) => (
          <div key={field}>
            <label className="field-label" htmlFor={`field-${field}`}>
              {label}
            </label>
            {field === "short_description" || field === "long_description" || field === "additional_images" ? (
              <textarea
                id={`field-${field}`}
                className="input"
                rows={field === "long_description" ? 5 : 2}
                value={form[field]}
                onChange={(e) => update(field, e.target.value)}
              />
            ) : (
              <input
                id={`field-${field}`}
                className="input"
                type={CANNABINOID_FIELDS.includes(field) ? "number" : "text"}
                step="0.01"
                min={CANNABINOID_FIELDS.includes(field) ? 0 : undefined}
                max={CANNABINOID_FIELDS.includes(field) ? 100 : undefined}
                value={form[field]}
                onChange={(e) =>
                  CANNABINOID_FIELDS.includes(field) ? updateCannabinoid(field, e.target.value) : update(field, e.target.value)
                }
              />
            )}
            {field === "image_url" && (
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 8 }}>
                {form.image_url && (
                  // eslint-disable-next-line @next/next/no-img-element -- brand-hosted/uploaded URL, not a local/optimizable asset
                  <img
                    src={form.image_url}
                    alt="Current product photo"
                    style={{ width: 56, height: 56, borderRadius: "var(--radius-md)", objectFit: "cover", border: "1px solid var(--light-gray)", flex: "none" }}
                  />
                )}
                <label
                  htmlFor="field-image_upload"
                  className="btn btn-secondary btn-sm"
                  style={{ cursor: uploadingField === "image_url" ? "wait" : "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}
                >
                  <UploadCloud size={14} strokeWidth={2.25} />
                  {uploadingField === "image_url" ? "Uploading…" : "Upload from your device"}
                </label>
                <input
                  id="field-image_upload"
                  type="file"
                  accept={ALLOWED_IMAGE_TYPES.join(",")}
                  onChange={(e) => uploadImage(e, "image_url", "replace")}
                  disabled={uploadingField === "image_url"}
                  style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0,0,0,0)" }}
                />
                <span style={{ fontSize: 11.5, color: "var(--muted-gray)" }}>JPEG, PNG, or WEBP, up to 8MB - or paste a URL above</span>
              </div>
            )}
            {field === "additional_images" && (
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 8 }}>
                <label
                  htmlFor="field-additional_images_upload"
                  className="btn btn-secondary btn-sm"
                  style={{ cursor: uploadingField === "additional_images" ? "wait" : "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}
                >
                  <UploadCloud size={14} strokeWidth={2.25} />
                  {uploadingField === "additional_images" ? "Uploading…" : "Add a photo from your device"}
                </label>
                <input
                  id="field-additional_images_upload"
                  type="file"
                  accept={ALLOWED_IMAGE_TYPES.join(",")}
                  onChange={(e) => uploadImage(e, "additional_images", "append")}
                  disabled={uploadingField === "additional_images"}
                  style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0,0,0,0)" }}
                />
                <span style={{ fontSize: 11.5, color: "var(--muted-gray)" }}>Adds another line below - upload one photo at a time</span>
              </div>
            )}
          </div>
        ))}

        <button type="submit" className="btn btn-primary" disabled={submitting} style={{ alignSelf: "flex-start" }}>
          {submitting ? "Submitting…" : "Submit for approval"}
        </button>
      </form>

      <div className="card" style={{ padding: 20 }}>
        <h2 style={{ fontSize: 14, fontWeight: 700, margin: "0 0 10px" }}>Submission history</h2>
        {edits.length === 0 && <p style={{ fontSize: 12.5, color: "var(--muted-gray)" }}>No edits submitted yet for this product.</p>}
        {edits.length > 0 && (
          <div className="table-wrap table-wrap-scroll">
            <table className="mk-table">
              <thead>
                <tr>
                  <th>Field</th>
                  <th>Old value</th>
                  <th>New value</th>
                  <th>Status</th>
                  <th>Submitted</th>
                </tr>
              </thead>
              <tbody>
                {edits.map((edit) => (
                  <tr key={edit.id}>
                    <td>{FIELD_LABELS[edit.field] || edit.field}</td>
                    <td style={{ color: "var(--dark-gray)" }}>{edit.old_value || "—"}</td>
                    <td style={{ color: "var(--dark-gray)" }}>{edit.new_value || "—"}</td>
                    <td>
                      <span className={`chip ${STATUS_CHIP[edit.status] || "chip-unknown"}`}>{edit.status}</span>
                    </td>
                    <td>{new Date(edit.created_at).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </BrandShell>
  );
}

export async function getServerSideProps({ req, params }) {
  const guard = await requireBrand(req);
  if (guard.redirect) return guard;

  const [product, edits] = await Promise.all([
    getBrandJson(`/brand/products/${params.id}`, req),
    getBrandJson(`/brand/products/${params.id}/edits`, req),
  ]);

  if (!product) {
    return { notFound: true };
  }

  return {
    props: {
      brand: guard.brand,
      product,
      edits: edits || [],
    },
  };
}
