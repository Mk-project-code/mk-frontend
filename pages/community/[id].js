import Head from "next/head";
import { useState } from "react";
import { Heart, ChevronRight } from "lucide-react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PostHeader from "@/components/community/PostHeader";
import PostImages from "@/components/community/PostImages";
import { getCommunityPost, getCommunityPostComments } from "@/lib/accountData";
import { useAuth } from "@/lib/AuthContext";
import { useToast } from "@/lib/ToastContext";

export default function CommunityPostDetail({ post: initialPost, comments: initialComments, error }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [post, setPost] = useState(initialPost);
  const [comments, setComments] = useState(initialComments);
  const [body, setBody] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (error || !post) {
    return (
      <>
        <Navbar title="Community" />
        <main id="main-content" className="container" style={{ padding: "var(--space-8) var(--space-4)" }}>
          <h1>Post not found</h1>
        </main>
        <Footer />
      </>
    );
  }

  function toggleLike() {
    if (!user) {
      window.location.href = `/account/login?returnTo=${encodeURIComponent(`/community/${post.id}`)}`;
      return;
    }
    const liked = post.liked_by_me;
    setPost((p) => ({ ...p, liked_by_me: !liked, like_count: p.like_count + (liked ? -1 : 1) }));
    fetch(`/api/community/posts/${post.id}/like`, { method: liked ? "DELETE" : "POST" }).catch(() => {});
  }

  async function submitComment(e) {
    e.preventDefault();
    if (!user) {
      window.location.href = `/account/login?returnTo=${encodeURIComponent(`/community/${post.id}`)}`;
      return;
    }
    if (!body.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/community/posts/${post.id}/comments`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ body: body.trim() }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(err.detail || "Couldn't post your comment.", { variant: "error" });
        return;
      }
      const newComment = await res.json();
      // Publishes immediately - comments have no moderation queue (see
      // mk-backend's CommunityPostComment docstring), staff can delete
      // one after the fact from /admin/community/comments if needed.
      setComments((prev) => [newComment, ...prev]);
      setPost((p) => ({ ...p, comment_count: p.comment_count + 1 }));
      setBody("");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <Head>
        <title>Community | MontKailash</title>
      </Head>
      <Navbar title="Community" />
      <main id="main-content" className="container" style={{ padding: "24px var(--space-4) 70px", maxWidth: 680 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, color: "var(--dark-gray)", marginBottom: 18 }}>
          <Link href="/community">Community</Link>
          <ChevronRight size={12} strokeWidth={2.5} />
          <span style={{ color: "var(--charcoal)", fontWeight: 600 }}>Post</span>
        </div>

        <div className="card card-pad" style={{ marginBottom: 20 }}>
          <PostHeader createdAt={post.created_at} />
          <p style={{ fontSize: 14, lineHeight: 1.55, margin: "0 0 12px", whiteSpace: "pre-wrap" }}>{post.body}</p>
          <PostImages urls={post.image_urls} maxHeight={420} />
          <button
            type="button"
            onClick={toggleLike}
            aria-pressed={post.liked_by_me}
            style={{ display: "flex", alignItems: "center", gap: 5, cursor: "pointer", fontWeight: 600, color: post.liked_by_me ? "var(--red)" : "var(--dark-gray)", background: "none", border: "none", padding: 0, font: "inherit", fontSize: 13 }}
          >
            <Heart size={15} strokeWidth={2.25} fill={post.liked_by_me ? "var(--red)" : "none"} />
            {post.like_count}
          </button>
        </div>

        <h2 style={{ fontSize: 16, marginBottom: 12 }}>Comments</h2>

        <form onSubmit={submitComment} style={{ marginBottom: 20 }}>
          <textarea
            placeholder={user ? "Add a comment…" : "Sign in to comment"}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            disabled={!user}
            rows={2}
            className="input"
            style={{ width: "100%", marginBottom: 8, resize: "vertical" }}
          />
          <button type="submit" disabled={submitting || !body.trim()} className="btn btn-primary btn-sm">
            {submitting ? "Posting…" : "Post comment"}
          </button>
        </form>

        {comments.length === 0 ? (
          <p style={{ fontSize: 13, color: "var(--dark-gray)" }}>No comments yet.</p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {comments.map((c) => (
              <div key={c.id} style={{ borderBottom: "1px solid var(--light-gray)", paddingBottom: 12 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 2 }}>
                  <span style={{ fontSize: 12, fontWeight: 700 }}>{c.commenter_name}</span>
                  <span style={{ fontSize: 11, color: "var(--muted-gray)" }}>
                    · {new Date(c.created_at).toLocaleDateString("en-CA", { year: "numeric", month: "short", day: "numeric" })}
                  </span>
                </div>
                <p style={{ fontSize: 13, color: "var(--dark-gray)", margin: 0, lineHeight: 1.5 }}>{c.body}</p>
              </div>
            ))}
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}

export async function getServerSideProps({ params, req }) {
  const [post, commentsData] = await Promise.all([
    getCommunityPost(req, params.id),
    getCommunityPostComments(req, params.id),
  ]);
  if (!post) {
    return { props: { post: null, comments: [], error: true } };
  }
  return {
    props: {
      post,
      comments: commentsData?.items ?? [],
    },
  };
}
