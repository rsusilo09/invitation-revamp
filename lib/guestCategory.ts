/**
 * Guest category (family or not) and the RSVP head-count cap that follows
 * from it. Dependency-free so server routes and client components can share it.
 */
export const MAX_GUESTS_REGULAR = 2;
export const MAX_GUESTS_FAMILY = 4;

export function maxGuestsFor(isFamily: boolean | null | undefined): number {
  return isFamily ? MAX_GUESTS_FAMILY : MAX_GUESTS_REGULAR;
}

/** Clamp a requested head count to 1..max for this guest's category. */
export function clampGuestCount(raw: unknown, isFamily: boolean | null | undefined): number {
  const n = Math.trunc(Number(raw)) || 1;
  return Math.min(maxGuestsFor(isFamily), Math.max(1, n));
}

/** Accepts booleans or anything a spreadsheet might say ("ya", "keluarga", "x", "1"…). */
export function parseIsFamily(raw: unknown): boolean {
  if (typeof raw === 'boolean') return raw;
  const s = String(raw ?? '').trim().toLowerCase();
  if (!s) return false;
  return ['ya', 'y', 'yes', 'true', '1', 'x', 'v', '✓', '✔', 'keluarga', 'family', 'kel', 'klg'].includes(s) || s.startsWith('keluarga');
}
