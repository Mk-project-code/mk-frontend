import Head from "next/head";
import Link from "next/link";
import { useState } from "react";
import { UploadCloud, Trash2, Pencil, Users, ChevronRight, X } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { requireStaffForTab, getAdminJson } from "@/lib/staffAuth";
import { useToast } from "@/lib/ToastContext";

// Staff half of the Community feature (see mk-backend's
// app/routers/admin_community.py): compose/edit/delete posts. Comment
// moderation lives at /admin/community/comments now (a separate
// navigation step, not shown inline here) - see that page. Post image
// upload mirrors pages/brand/products/[id].js's hidden-file-input
// pattern, extended to multiple photos per post (Facebook-style) - each
// file still uploads one at a time to the same staff-token route, their
// URLs just accumulate into a list instead of replacing a single value.

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // mirrors app/blob_storage.py's MAX_UPLOAD_BYTES

function PhotoPicker({ urls, onAdd, onRemove, uploading, inputId }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 12 }}>
      {urls.map((url) => (
        <div key={url} style={{ position: "relative" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt="" style={{ width: 56, height: 56, objectFit: "cover", borderRadius: "var(--radius-xs)" }} />
          <button
            type="button"
            onClick={() => onRemove(url)}
            aria-label="Remove photo"
            style={{ position: "absolute", top: -6, right: -6, width: 18, height: 18, borderRadius: "50%", background: "var(--charcoal)", color: "#fff", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
          >
            <X size={11} strokeWidth={3} />
          </button>
        </div>
      ))}
      <label
        htmlFor={inputId}
        className="btn btn-secondary btn-sm"
        style={{ cursor: uploading ? "wait" : "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}
      >
        <UploadCloud size={14} strokeWidth={2.25} />
        {uploading ? "Uploading…" : urls.length > 0 ? "Add more photos" : "Add photos (optional)"}
      </label>
      <input
        id={inputId}
        type="file"
        multiple
        accept={ALLOWED_IMAGE_TYPES.join(",")}
        onChange={onAdd}
        disabled={uploading}
        style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0,0,0,0)" }}
      />
    </div>
  );
}

export default function AdminCommunityPage({ staff, posts: initialPosts, commentCount }) {
  const { showToast } = useToast();
  const [posts, setPosts] = useState(initialPosts);
  const [body, setBody] = useState("");
  const [imageUrls, setImageUrls] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [posting, setPosting] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editBody, setEditBody] = useState("");
  const [editImageUrls, setEditImageUrls] = useState([]);
  const [editUploading, setEditUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  async function uploadFiles(fileList, onEachUrl, setBusy) {
    const files = Array.from(fileList);
    for (const file of files) {
      if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        showToast("Only JPEG, PNG, or WEBP images are allowed.", { variant: "error" });
        continue;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        showToast("Image must be smaller than 8MB.", { variant: "error" });
        continue;
      }
      setBusy(true);
      try {
        const form = new FormData();
        form.append("file", file);
        const res = await fetch("/api/admin/community/upload-image", { method: "POST", body: form });
        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          showToast(errBody.detail || "Couldn't upload that image.", { variant: "error" });
          continue;
        }
        const data = await res.json();
        onEachUrl(data.url);
      } finally {
        setBusy(false);
      }
    }
  }

  function addImages(e) {
    const files = e.target.files;
    e.target.value = "";
    if (files?.length) uploadFiles(files, (url) => setImageUrls((prev) => [...prev, url]), setUploading);
  }

  function addEditImages(e) {
    const files = e.target.files;
    e.target.value = "";
    if (files?.length) uploadFiles(files, (url) => setEditImageUrls((prev) => [...prev, url]), setEditUploading);
  }

  async function submitPost(e) {
    e.preventDefault();
    if (!body.trim()) return;
    setPosting(true);
    try {
      const res = await fetch("/api/admin/community/posts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ body: body.trim(), image_urls: imageUrls }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(err.detail || "Couldn't post that.", { variant: "error" });
        return;
      }
      const newPost = await res.json();
      setPosts((prev) => [newPost, ...prev]);
      setBody("");
      setImageUrls([]);
    } finally {
      setPosting(false);
    }
  }

  function startEdit(post) {
    setEditingId(post.id);
    setEditBody(post.body);
    setEditImageUrls(post.image_urls ?? []);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditBody("");
    setEditImageUrls([]);
  }

  async function saveEdit(id) {
    if (!editBody.trim()) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/community/posts/${id}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ body: editBody.trim(), image_urls: editImageUrls }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(err.detail || "Couldn't save that edit.", { variant: "error" });
        return;
      }
      const updated = await res.json();
      setPosts((prev) => prev.map((p) => (p.id === id ? updated : p)));
      cancelEdit();
    } finally {
      setSaving(false);
    }
  }

  async function deletePost(id) {
    if (!window.confirm("Delete this post? This also removes its likes and comments.")) return;
    const res = await fetch(`/api/admin/community/posts/${id}`, { method: "DELETE" });
    if (res.ok) {
      setPosts((prev) => prev.filter((p) => p.id !== id));
    } else {
      showToast("Couldn't delete that post.", { variant: "error" });
    }
  }

  return (
    <AdminShell staff={staff}>
      <Head>
        <title>Community | MontKailash Admin</title>
      </Head>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 18, flexWrap: "wrap", gap: 10 }}>
        <h1 style={{ fontSize: 22, fontWeight: 800, margin: 0 }}>Community</h1>
        <Link href="/admin/community/comments" className="btn btn-secondary btn-sm" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          Comments
          {commentCount > 0 && (
            <span className="chip" style={{ background: "var(--light-gray)", color: "var(--charcoal)", padding: "2px 7px" }}>
              {commentCount}
            </span>
          )}
          <ChevronRight size={14} strokeWidth={2.25} />
        </Link>
      </div>

      <div className="card card-pad" style={{ marginBottom: 24 }}>
        <h2 style={{ fontSize: 15, margin: "0 0 12px" }}>New post</h2>
        <form onSubmit={submitPost}>
          <textarea
            placeholder="Share an update, new arrival, or promo…"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={3}
            className="input"
            style={{ width: "100%", marginBottom: 10, resize: "vertical" }}
          />
          <PhotoPicker urls={imageUrls} onAdd={addImages} onRemove={(url) => setImageUrls((prev) => prev.filter((u) => u !== url))} uploading={uploading} inputId="community-image-upload" />
          <button type="submit" disabled={posting || !body.trim()} className="btn btn-primary btn-sm">
            {posting ? "Posting…" : "Post"}
          </button>
        </form>
      </div>

      <h2 style={{ fontSize: 16, margin: "0 0 12px" }}>Posts</h2>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {posts.map((p) =>
          editingId === p.id ? (
            <div key={p.id} className="card card-pad">
              <textarea
                value={editBody}
                onChange={(e) => setEditBody(e.target.value)}
                rows={3}
                className="input"
                style={{ width: "100%", marginBottom: 10, resize: "vertical" }}
              />
              <PhotoPicker
                urls={editImageUrls}
                onAdd={addEditImages}
                onRemove={(url) => setEditImageUrls((prev) => prev.filter((u) => u !== url))}
                uploading={editUploading}
                inputId={`community-edit-image-upload-${p.id}`}
              />
              <div style={{ display: "flex", gap: 8 }}>
                <button onClick={() => saveEdit(p.id)} disabled={saving || !editBody.trim()} className="btn btn-primary btn-sm">
                  {saving ? "Saving…" : "Save"}
                </button>
                <button onClick={cancelEdit} className="btn btn-secondary btn-sm">
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div key={p.id} className="card card-pad" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
              <div>
                <div style={{ fontSize: 13 }}>{p.body}</div>
                <div style={{ fontSize: 11, color: "var(--muted-gray)", marginTop: 4 }}>
                  {p.author_name} · {p.like_count} likes · {p.comment_count} comments
                  {p.image_urls?.length > 0 ? ` · ${p.image_urls.length} photo${p.image_urls.length === 1 ? "" : "s"}` : ""}
                </div>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button onClick={() => startEdit(p)} aria-label="Edit post" className="btn btn-secondary btn-sm">
                  <Pencil size={14} strokeWidth={2.25} />
                </button>
                <button onClick={() => deletePost(p.id)} aria-label="Delete post" className="btn btn-secondary btn-sm" style={{ borderColor: "var(--red)", color: "var(--red)" }}>
                  <Trash2 size={14} strokeWidth={2.25} />
                </button>
              </div>
            </div>
          )
        )}
        {posts.length === 0 && (
          <div className="empty-state">
            <div className="empty-state-icon">
              <Users size={22} strokeWidth={2} />
            </div>
            No posts yet.
          </div>
        )}
      </div>
    </AdminShell>
  );
}

export async function getServerSideProps({ req }) {
  const guard = await requireStaffForTab(req, "community");
  if (guard.redirect) return guard;

  const [postsData, commentsData] = await Promise.all([
    getAdminJson("/community/posts?limit=50", req),
    getAdminJson("/admin/community/comments", req),
  ]);
  return {
    props: {
      staff: guard.staff,
      posts: postsData?.items ?? [],
      commentCount: commentsData?.items?.length ?? 0,
    },
  };
}
