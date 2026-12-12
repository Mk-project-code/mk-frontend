// Extracted from admin/items.js's original inline Previous/Next + "Page X
// of Y" block, the only admin table that had real pagination before this -
// every other admin table rendered an unbounded list with a hardcoded
// backend row cap and no way to see past it. Same page/pageSize/total math,
// now shared across items.js, inventory.js, users/index.js, staffroles.js,
// and auditlog.js.
export default function TablePagination({ page, pageSize, total, onPageChange }) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (totalPages <= 1) return null;

  return (
    <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 14, marginTop: 18 }}>
      <button type="button" disabled={page <= 0} onClick={() => onPageChange(page - 1)} className="btn btn-secondary btn-sm">
        Previous
      </button>
      <span style={{ fontSize: 12.5, color: "var(--muted-gray)" }}>
        Page {page + 1} of {totalPages} · {total.toLocaleString()} total
      </span>
      <button type="button" disabled={page + 1 >= totalPages} onClick={() => onPageChange(page + 1)} className="btn btn-secondary btn-sm">
        Next
      </button>
    </div>
  );
}
