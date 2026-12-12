// Facebook-style post photo layout: a single image runs full width
// (capped height, never force-cropped into a mismatched shape); two or
// more tile into an even grid, each cell square so mixed portrait/
// landscape photos sit consistently instead of warping the row height.
// `maxHeight` only applies to the single-image case - grid cells size by
// aspect-ratio instead.
export default function PostImages({ urls, maxHeight = 360 }) {
  if (!urls?.length) return null;

  if (urls.length === 1) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={urls[0]}
        alt=""
        style={{ width: "100%", maxHeight, objectFit: "cover", borderRadius: "var(--radius-md)", marginBottom: 12, display: "block" }}
      />
    );
  }

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "1fr 1fr",
        gap: 4,
        marginBottom: 12,
        borderRadius: "var(--radius-md)",
        overflow: "hidden",
      }}
    >
      {urls.map((url, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={url} src={url} alt="" style={{ width: "100%", aspectRatio: "1", objectFit: "cover", display: "block", gridColumn: urls.length === 3 && i === 0 ? "1 / 3" : "auto" }} />
      ))}
    </div>
  );
}
