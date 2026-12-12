import Head from "next/head";
import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, Trash2 } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { requireStaffForTab, getAdminJson } from "@/lib/staffAuth";
import { useToast } from "@/lib/ToastContext";

// Split out from pages/admin/community.js's own page - a separate
// navigation step reached via a "Comment queue" link there, instead of
// always rendering inline. Comments publish immediately now (no approval
// queue - see mk-backend's CommunityPostComment docstring), so this is
// every comment, newest first, with a Delete action for anything that
// needs removing after the fact - not an Approve/Reject review.

export default function AdminCommunityCommentsPage({ staff, comments: initialComments }) {
  const { showToast } = useToast();
  const [comments, setComments] = useState(initialComments);

  async function deleteComment(id) {
    if (!window.confirm("Delete this comment?")) return;
    const res = await fetch(`/api/admin/community/comments/${id}`, { method: "DELETE" });
    if (res.ok) {
      setComments((prev) => prev.filter((c) => c.id !== id));
    } else {
      showToast("Couldn't delete that comment.", { variant: "error" });
    }
  }

  return (
    <AdminShell staff={staff}>
      <Head>
        <title>Comments | MontKailash Admin</title>
      </Head>
      <Link href="/admin/community" style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, color: "var(--dark-gray)", marginBottom: 12 }}>
        <ArrowLeft size={14} strokeWidth={2.25} /> Community
      </Link>
      <h1 style={{ fontSize: 22, fontWeight: 800, margin: "0 0 18px" }}>Comments</h1>

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {comments.map((c) => (
          <div key={c.id} className="card card-pad" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 10 }}>
            <div>
              <div style={{ fontSize: 12, fontWeight: 700 }}>{c.commenter_name}</div>
              <div style={{ fontSize: 13, color: "var(--dark-gray)", margin: "4px 0" }}>{c.body}</div>
              <div style={{ fontSize: 11, color: "var(--muted-gray)" }}>
                On: &ldquo;{c.post_body.slice(0, 60)}{c.post_body.length > 60 ? "…" : ""}&rdquo;
              </div>
            </div>
            <button onClick={() => deleteComment(c.id)} aria-label="Delete comment" className="btn btn-secondary btn-sm" style={{ borderColor: "var(--red)", color: "var(--red)" }}>
              <Trash2 size={14} strokeWidth={2.25} />
            </button>
          </div>
        ))}
        {comments.length === 0 && <div style={{ fontSize: 13, color: "var(--dark-gray)" }}>No comments yet.</div>}
      </div>
    </AdminShell>
  );
}

export async function getServerSideProps({ req }) {
  const guard = await requireStaffForTab(req, "community");
  if (guard.redirect) return guard;

  const data = await getAdminJson("/admin/community/comments", req);
  return {
    props: {
      staff: guard.staff,
      comments: data?.items ?? [],
    },
  };
}
