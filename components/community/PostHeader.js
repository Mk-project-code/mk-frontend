// Every Community post displays as the brand, never the individual
// staff member who wrote it (mk-backend's community.py hardcodes
// author_name to "MontKailash" for the same reason) - a Facebook Page
// post header, not a personal account's. Shared between pages/community/
// index.js and [id].js so the two never drift.
export default function PostHeader({ createdAt }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/mk-logo.svg"
        alt=""
        style={{ width: 36, height: 36, borderRadius: "50%", background: "#fff", border: "1px solid var(--light-gray)", objectFit: "contain", padding: 4, flexShrink: 0 }}
      />
      <div>
        <div style={{ fontSize: 13, fontWeight: 800 }}>MontKailash</div>
        <div style={{ fontSize: 11, color: "var(--muted-gray)" }}>
          {new Date(createdAt).toLocaleDateString("en-CA", { year: "numeric", month: "short", day: "numeric" })}
        </div>
      </div>
    </div>
  );
}
