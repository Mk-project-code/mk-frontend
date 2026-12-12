import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { ArrowLeft } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { LEGAL_DOCS, DEFAULT_LEGAL_DOC } from "@/lib/legalDocs";

// Matches LegalPage.dc.html: a "back" link, then a card with title/updated/
// body paragraphs. Which document shows is picked with ?doc=privacy|terms|accessibility.

export default function Legal() {
  const router = useRouter();
  const docKey = typeof router.query.doc === "string" && LEGAL_DOCS[router.query.doc] ? router.query.doc : DEFAULT_LEGAL_DOC;
  const doc = LEGAL_DOCS[docKey];

  return (
    <>
      <Head>
        <title>{doc.title} | MontKailash</title>
      </Head>
      <Navbar title={doc.title} />
      <main id="main-content" className="container" style={{ padding: "24px", maxWidth: 720 }}>
        <button
          onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}
          style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, fontWeight: 600, color: "var(--dark-gray)", cursor: "pointer", marginBottom: 14, border: "none", background: "none", padding: 0 }}
        >
          <ArrowLeft size={14} strokeWidth={2.5} />
          Back
        </button>

        <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
          {Object.entries(LEGAL_DOCS).map(([key, d]) => (
            <Link
              key={key}
              href={`/legal?doc=${key}`}
              style={{
                padding: "6px 12px",
                borderRadius: "var(--radius-pill)",
                fontSize: 12,
                fontWeight: 600,
                border: "1px solid var(--light-gray)",
                background: key === docKey ? "var(--teal-tint)" : "#fff",
                color: key === docKey ? "var(--teal-700)" : "var(--dark-gray)",
              }}
            >
              {d.title}
            </Link>
          ))}
        </div>

        <div className="card card-pad" style={{ padding: 32 }}>
          <h1 className="page-heading-mobile-dup" style={{ fontSize: 22, margin: "0 0 4px", color: "var(--deep-navy)" }}>{doc.title}</h1>
          <div style={{ fontSize: 12, color: "var(--muted-gray)", marginBottom: 22 }}>{doc.updated}</div>
          {doc.body.map((para, i) => (
            <p key={i} style={{ fontSize: 14, color: "var(--charcoal)", lineHeight: 1.6, margin: "0 0 16px" }}>
              {para}
            </p>
          ))}
        </div>
      </main>
      <Footer />
    </>
  );
}
