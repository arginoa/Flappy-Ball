export function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

export function randRange(a, b) {
  return a + Math.random() * (b - a);
}

export function circleRectCollide(cx, cy, cr, rx, ry, rw, rh) {
  const nx = clamp(cx, rx, rx + rw);
  const ny = clamp(cy, ry, ry + rh);
  const dx = cx - nx;
  const dy = cy - ny;
  return dx * dx + dy * dy <= cr * cr;
}