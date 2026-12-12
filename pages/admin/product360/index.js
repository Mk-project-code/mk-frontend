import Head from "next/head";
import Link from "next/link";
import { useState } from "react";
import { Search } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { requireStaffForTab } from "@/lib/staffAuth";

// A search box that hands off to /admin/product360/[id] - the source's
// <select> of every product isn't practical at 18k+ SKUs (same call as
// account/watches.js made for the NewWatch dialog).

export default function Product360Landing({ staff }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  const [searched, setSearched] = useState(false);
  const [searchError, setSearchError] = useState(false);

  async function search(e) {
    e.preventDefault();
    if (!q.trim()) return;
    setSearchError(false);
    const res = await fetch(`/api/products?q=${encodeURIComponent(q)}`).catch(() => null);
    setSearched(true);
    if (res?.ok) {
      const data = await res.json();
      setResults(data.items ?? []);
    } else {
      // Was `.catch(() => null)` with no error state at all - a failed
      // request and a genuine zero-result search both rendered as the same
      // blank area below, indistinguishable to the staff member searching.
      setResults([]);
      setSearchError(true);
    }
  }

  return (
    <AdminShell staff={staff}>
      <Head>
        <title>Product 360 | MontKailash Admin</title>
      </Head>
      <h1 style={{ fontSize: 22, fontWeight: 800, margin: "0 0 18px" }}>Product 360</h1>
      <form onSubmit={search} className="mk-search" style={{ maxWidth: 480, background: "#fff", marginBottom: 20 }}>
        <Search size={15} color="var(--muted-gray)" strokeWidth={2.25} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or brand…" />
        <button type="submit" style={{ background: "var(--teal)" }}>
          Search
        </button>
      </form>
      {searchError && (
        <p style={{ fontSize: 13, color: "var(--red)" }}>Couldn&apos;t search right now. Please try again.</p>
      )}
      {!searchError && searched && results.length === 0 && (
        <p style={{ fontSize: 13, color: "var(--dark-gray)" }}>No products found.</p>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {results.map((p) => (
          <Link key={p.id} href={`/admin/product360/${p.id}`} className="card card-interactive" style={{ padding: "12px 16px", cursor: "pointer", fontSize: 13, display: "block" }}>
            <strong>{p.product_name}</strong> · {p.brand}
          </Link>
        ))}
      </div>
    </AdminShell>
  );
}

export async function getServerSideProps({ req }) {
  const guard = await requireStaffForTab(req, "product360");
  if (guard.redirect) return guard;
  return { props: { staff: guard.staff } };
}
