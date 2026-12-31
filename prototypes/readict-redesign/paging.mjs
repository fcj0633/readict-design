// Only for the two single-column, horizontal LTR fixtures. Chrome may snap
// scrollLeft to a device pixel just before the requested column boundary.
export function columnPage(displayed, offset, stride) {
  if (!Number.isFinite(offset) || !Number.isFinite(stride) || stride <= 0) return displayed.page;
  return Math.min(displayed.total, Math.max(1, Math.round(offset / stride) + 1));
}
