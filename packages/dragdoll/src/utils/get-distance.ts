import type { Rect } from '../types.js';

// Calculate distance between two rectangles.
export function getDistance(a: Rect, b: Rect) {
  const aRight = a.x + a.width;
  const aBottom = a.y + a.height;
  const bRight = b.x + b.width;
  const bBottom = b.y + b.height;

  if (a.x < bRight && aRight > b.x && a.y < bBottom && aBottom > b.y) {
    return null;
  }

  const gapX = aRight <= b.x ? b.x - aRight : bRight <= a.x ? a.x - bRight : 0;
  const gapY = aBottom <= b.y ? b.y - aBottom : bBottom <= a.y ? a.y - bBottom : 0;
  return gapX && gapY ? Math.sqrt(gapX * gapX + gapY * gapY) : gapX || gapY;
}
