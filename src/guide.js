// Boxes are {cx, cy, s} in 0..1 of the 3:4 view. Says which way to move so the box fills the view.
export function clampBox(b, min = .12) {
  const s = Math.min(1, Math.max(min, b.s)), c = v => Math.min(1 - s / 2, Math.max(s / 2, v));
  return { cx: c(b.cx), cy: c(b.cy), s };
}
export function guide(b, was = false) {
  const k = was ? 1.6 : 1, dx = b.cx - .5, dy = b.cy - .5;
  let move = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) > .055 * k) move = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
  else if (b.s < 1 - .14 * k) move = 'closer';
  else if (b.s > 1 + .14 * k) move = 'back';
  return { aligned: !move, move, dx, dy };
}
