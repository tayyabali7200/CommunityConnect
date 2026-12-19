/**
 * Formats an average resolution duration in hours into a compact badge label.
 * null -> "-", <1h -> "<1h", <48h -> "Xh", otherwise "Xd Yh".
 */
export function formatDuration(hours: number | null): string {
  if (hours === null || !Number.isFinite(hours)) {
    return '-';
  }

  const safeHours = Math.max(0, hours);
  if (safeHours < 1) {
    return '<1h';
  }

  const wholeHours = Math.floor(safeHours);
  if (wholeHours < 48) {
    return `${wholeHours}h`;
  }

  const days = Math.floor(wholeHours / 24);
  const remainingHours = wholeHours % 24;
  return `${days}d ${remainingHours}h`;
}
