/** Kenya stays on UTC+3. */
export const NAIROBI_OFFSET_MS = 3 * 60 * 60 * 1000;

export function nairobiDate(at = Date.now()): string {
  return new Date(at + NAIROBI_OFFSET_MS).toISOString().slice(0, 10);
}

export function nairobiDayStart(at = Date.now()): string {
  return nairobiDate(at) + "T00:00:00+03:00";
}

/** Keep the newest listings when several imports share one daily newsletter. */
export function mergeDigestProducts(
  jobs: { product_ids?: number[] | null }[],
  limit = 10,
): number[] {
  const seen = new Set<number>();
  const ids: number[] = [];
  for (const job of jobs) {
    for (const id of job.product_ids ?? []) {
      if (!Number.isSafeInteger(id) || seen.has(id)) continue;
      seen.add(id);
      ids.push(id);
    }
  }
  return ids.slice(-limit);
}
