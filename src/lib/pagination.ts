export type PaginationItem = number | "ellipsis";

/**
 * Generates a bounded list of page numbers with `"ellipsis"` markers so large
 * datasets never overflow pagination controls horizontally.
 */
export function getPaginationItems(
  currentPage: number,
  totalPages: number
): PaginationItem[] {
  if (totalPages <= 0) return [];
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  const pages = new Set<number>([1, totalPages]);
  for (let p = currentPage - 1; p <= currentPage + 1; p++) {
    if (p > 1 && p < totalPages) {
      pages.add(p);
    }
  }

  // Keep edges balanced when near the start or end
  if (currentPage <= 3) {
    pages.add(2);
    pages.add(3);
    pages.add(4);
  } else if (currentPage >= totalPages - 2) {
    pages.add(totalPages - 3);
    pages.add(totalPages - 2);
    pages.add(totalPages - 1);
  }

  const sorted = Array.from(pages).sort((a, b) => a - b);
  const items: PaginationItem[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const page = sorted[i];
    const prev = sorted[i - 1];
    if (prev !== undefined && page - prev > 1) {
      if (page - prev === 2) {
        items.push(prev + 1);
      } else {
        items.push("ellipsis");
      }
    }
    items.push(page);
  }

  return items;
}
