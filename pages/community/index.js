import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useState } from "react";
import { ArrowLeft, Heart, MessageCircle, Users } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PostHeader from "@/components/community/PostHeader";
import PostImages from "@/components/community/PostImages";
import { getCommunityPosts } from "@/lib/accountData";
import { useAuth } from "@/lib/AuthContext";

const PAGE_SIZE = 20;

// Modeled on YouTube's Community tab: only staff author top-level posts
// (see mk-backend's admin_community.py) - customers can only like and
// comment, there's no "new post" entry point anywhere on this page.
export default function CommunityFeed({ initialItems, initialTotal }) {
  const router = useRouter();
  const { user } = useAuth();
  const [items, setItems] = useState(initialItems);
  const [total] = useState(initialTotal);
  const [loadingMore, setLoadingMore] = useState(false);

  function toggleLike(post) {
    if (!user) {
      window.location.href = `/account/login?returnTo=${encodeURIComponent("/community")}`;
      return;
    }
    const liked = post.liked_by_me;
    setItems((prev) => prev.map((p) => (p.id === post.id ? { ...p, liked_by_me: !liked, like_count: p.like_count + (liked ? -1 : 1) } : p)));
    fetch(`/api/community/posts/${post.id}/like`, { method: liked ? "DELETE" : "POST" }).catch(() => {});
  }

  async function loadMore() {
    setLoadingMore(true);
    try {
      const res = await fetch(`/api/community/posts?limit=${PAGE_SIZE}&offset=${items.length}`);
      if (res.ok) {
        const data = await res.json();
        setItems((prev) => [...prev, ...data.items]);
      }
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <>
      <Head>
        <title>Community | MontKailash</title>
      </Head>
      <Navbar hideSubpageHeader />
      <main id="main-content" className="container" style={{ padding: "24px var(--space-4) 70px", maxWidth: 680 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
          <button
            type="button"
            onClick={() => router.back()}
            aria-label="Back"
            style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 32, height: 32, flexShrink: 0, border: "none", background: "none", borderRadius: "50%", cursor: "pointer", color: "var(--deep-navy)", marginLeft: -6 }}
          >
            <ArrowLeft size={20} strokeWidth={2.25} />
          </button>
          <h1 style={{ fontSize: 24, fontWeight: 800, margin: 0 }}>Community</h1>
        </div>
        <p style={{ fontSize: 13, color: "var(--dark-gray)", marginBottom: 24 }}>
          Updates straight from the MontKailash team. New arrivals, promos, and what&apos;s happening in store.
        </p>

        {items.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">
              <Users size={22} strokeWidth={2} />
            </div>
            Nothing posted yet. Check back soon.
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {items.map((post) => (
              <div key={post.id} className="card card-pad">
                <PostHeader createdAt={post.created_at} />
                <p style={{ fontSize: 14, lineHeight: 1.55, margin: "0 0 12px", whiteSpace: "pre-wrap" }}>{post.body}</p>
                <PostImages urls={post.image_urls} maxHeight={360} />
                <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 13, color: "var(--dark-gray)" }}>
                  <button
                    type="button"
                    onClick={() => toggleLike(post)}
                    aria-pressed={post.liked_by_me}
                    style={{ display: "flex", alignItems: "center", gap: 5, cursor: "pointer", fontWeight: 600, color: post.liked_by_me ? "var(--red)" : "var(--dark-gray)", background: "none", border: "none", padding: 0, font: "inherit" }}
                  >
                    <Heart size={15} strokeWidth={2.25} fill={post.liked_by_me ? "var(--red)" : "none"} />
                    {post.like_count}
                  </button>
                  <Link href={`/community/${post.id}`} style={{ display: "flex", alignItems: "center", gap: 5, color: "inherit", fontWeight: 600 }}>
                    <MessageCircle size={15} strokeWidth={2.25} />
                    {post.comment_count}
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}

        {items.length < total && (
          <div style={{ textAlign: "center", marginTop: 20 }}>
            <button onClick={loadMore} disabled={loadingMore} className="btn btn-secondary btn-sm">
              {loadingMore ? "Loading…" : "Load more"}
            </button>
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}

export async function getServerSideProps({ req }) {
  const data = await getCommunityPosts(req, { limit: PAGE_SIZE, offset: 0 });
  return {
    props: {
      initialItems: data?.items ?? [],
      initialTotal: data?.total ?? 0,
    },
  };
}
