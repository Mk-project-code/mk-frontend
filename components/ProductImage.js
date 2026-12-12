import Image from "next/image";
import { colorFor, tileLetter } from "@/lib/productDisplay";

// Real product photo (product.image_url, imported straight from the OCS
// catalogue - see scraper-service/sources/ocs_catalogue.py's "Image URL"
// column mapping) when one exists, falling back to the existing colored
// initial-letter tile otherwise - ~98% of the catalogue has a real image
// (18,056 of 18,414 products, checked directly against the DB), the rest
// genuinely don't, so the tile fallback stays instead of ever faking a
// photo. next/image's remotePatterns (next.config.mjs) already allowlists
// the two real CDN hosts these URLs come from (OCS's blob storage + cdn.ocs.ca).
//
// Renders as a single positioned box, square by default (every real OCS
// photo is already 1:1 - see scraper-service/sources/ocs_catalogue.py) -
// pass `style.aspectRatio` to override for a non-square use, `style` for
// anything else about size/position (the caller still controls dimensions
// beyond the ratio, this component fills them).
export default function ProductImage({ product, style, imgSizes = "220px", fontSize = 28, radius = "var(--radius-sm)", className }) {
  const imageUrl = resolveProductImageUrl(product);
  const hasImage = !!imageUrl;
  return (
    <div
      className={className}
      style={{
        position: "relative",
        overflow: "hidden",
        borderRadius: radius,
        background: hasImage ? "#fff" : colorFor(product.id),
        aspectRatio: "1",
        ...style,
      }}
    >
      {hasImage ? (
        <Image
          src={imageUrl}
          alt={product.product_name || "Product"}
          fill
          sizes={imgSizes}
          style={{ objectFit: "contain" }}
        />
      ) : (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#fff",
            fontSize,
            fontWeight: 800,
          }}
        >
          {tileLetter(product)}
        </div>
      )}
    </div>
  );
}

function resolveProductImageUrl(product) {
  const primary = firstUrl(
    product?.image_url,
    product?.master_list_image_url,
    product?.masterListImageUrl,
    product?.attributes?.image_url,
    product?.attributes?.master_list_image_url,
    product?.["Image URL"],
    product?.["Master List Image URL"]
  );

  if (primary) return primary;

  return firstUrl(
    ...parseImageList(product?.additional_images),
    ...parseImageList(product?.additional_image_url),
    ...parseImageList(product?.additionalImageUrl),
    ...parseImageList(product?.attributes?.additional_images),
    ...parseImageList(product?.attributes?.additional_image_url),
    ...parseImageList(product?.["Additional Images"]),
    ...parseImageList(product?.["Additional Image URL"])
  );
}

function firstUrl(...values) {
  for (const value of values) {
    const trimmed = typeof value === "string" ? value.trim() : "";
    if (trimmed) return trimmed;
  }
  return null;
}

function parseImageList(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean);

  const raw = String(value).trim();
  if (!raw) return [];

  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.map((item) => String(item).trim()).filter(Boolean);
    }
  } catch {}

  return raw
    .split(/[\n,;|]/)
    .map((item) => item.trim())
    .filter(Boolean);
}
