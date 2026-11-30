/**
 * Fractional ordering of kanban cards (SPEC §6.3): a moved card gets a position between its
 * neighbours, so nothing else is renumbered — unless the gap became too small.
 */
export const POSITION_STEP = 1024;
const MIN_GAP = 1e-6;

export function positionBetween(prev: number | null, next: number | null): number {
  if (prev === null && next === null) return POSITION_STEP;
  if (prev === null) return (next as number) - POSITION_STEP;
  if (next === null) return prev + POSITION_STEP;
  return (prev + next) / 2;
}

/** Whether there is no usable room between two neighbours (equal or nearly equal positions). */
export function needsRenumber(prev: number | null, next: number | null): boolean {
  return prev !== null && next !== null && next - prev < MIN_GAP;
}

/** Evenly spaced positions for a whole column, in order. */
export function renumbered(count: number): number[] {
  return Array.from({ length: count }, (_, index) => (index + 1) * POSITION_STEP);
}

/**
 * Where a card lands in a column: after `prevId` if it is in the column, else before `nextId`,
 * else at the end. `column` is the target column in order, without the moved card.
 */
export function insertIndex(column: readonly { id: string }[], prevId?: string | null, nextId?: string | null) {
  if (prevId) {
    const index = column.findIndex((item) => item.id === prevId);
    if (index >= 0) return index + 1;
  }
  if (nextId) {
    const index = column.findIndex((item) => item.id === nextId);
    if (index >= 0) return index;
  }
  if (prevId === null && nextId) return 0;
  return column.length;
}

/**
 * New position of a card inserted at `index` of `column` (ordered, without the card).
 * Returns `{ renumber: true }` when the column must be re-spaced first.
 */
export function placeAt(column: readonly { position: number }[], index: number) {
  const prev = index > 0 ? column[index - 1].position : null;
  const next = index < column.length ? column[index].position : null;
  if (needsRenumber(prev, next)) return { renumber: true as const };
  return { renumber: false as const, position: positionBetween(prev, next) };
}
