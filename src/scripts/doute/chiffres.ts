/**
 * Dix chiffres élastiques : l'ossature s'étire, le trait garde son épaisseur. Assez fins, ils deviennent des lignes.
 */
export function chiffre(c: CanvasRenderingContext2D, n: number, x: number, y: number, w: number, h: number) {
  const bx = Math.min(w * 0.13, h * 0.06), T = Math.min((w - 2 * bx) * 0.36, h * 0.155), by = h * 0.045;
  const L = x + bx + T / 2, R = x + w - bx - T / 2, H = y + by + T / 2, B = y + h - by - T / 2, W = R - L, D = B - H, M = H + D * 0.49, C = (L + R) / 2;
  const r = Math.min(W / 2, D / 2), q = Math.min(W / 2, D / 4);
  c.lineWidth = T; c.lineCap = 'butt'; c.lineJoin = 'miter'; c.miterLimit = 3;
  c.beginPath();
  switch (n) {
    case 0: c.roundRect(L, H, W, D, r); break;
    case 1: {
      const s = C + Math.min(W * 0.06, T * 0.4), f = Math.min(W * 0.5, D * 0.24);
      c.moveTo(s - f - T * 0.1, H + f * 0.82); c.lineTo(s, H + T * 0.16); c.lineTo(s, B); c.moveTo(L - T / 2, B); c.lineTo(R + T / 2, B);
      break;
    }
    case 2: c.moveTo(L, H + q * 1.15); c.arcTo(L, H, C, H, q); c.arcTo(R, H, R, H + q, q); c.bezierCurveTo(R, H + D * 0.62, L, H + D * 0.6, L, B); c.lineTo(R + T / 2, B); break;
    case 3:
      c.moveTo(L, H + q * 1.05); c.arcTo(L, H, C, H, q); c.arcTo(R, H, R, H + q, q); c.arcTo(R, M, C, M, Math.min(q, (M - H) / 2)); c.lineTo(C - Math.min(W * 0.18, T * 0.7), M);
      c.moveTo(C, M); c.arcTo(R, M, R, M + q, Math.min(q, (B - M) / 2)); c.arcTo(R, B, C, B, Math.min(q, (B - M) / 2)); c.arcTo(L, B, L, B - q, q); c.lineTo(L, B - q * 1.05);
      break;
    case 4: { const s = R - Math.min(W * 0.2, T * 0.9), b = H + D * 0.7; c.moveTo(s, B + T / 2); c.lineTo(s, H - T / 2); c.moveTo(s - T * 0.1, H); c.lineTo(L, b); c.lineTo(R + T / 2, b); break; }
    case 5: { const m = H + D * 0.4, k = Math.min(W / 2, (B - m) / 2); c.moveTo(R + T * 0.2, H); c.lineTo(L, H); c.lineTo(L, m); c.lineTo(C, m); c.arcTo(R, m, R, m + k, k); c.arcTo(R, B, C, B, k); c.arcTo(L, B, L, B - k, k); c.lineTo(L, B - k * 1.02); break; }
    case 6: case 9: {
      if (n === 9) { c.save(); c.translate(x + w / 2, y + h / 2); c.rotate(Math.PI); c.translate(-x - w / 2, -y - h / 2); }
      const m = H + D * 0.4, k = Math.min(W / 2, (B - m) / 2);
      c.roundRect(L, m, W, B - m, k);
      c.moveTo(R, H + q * 1.05); c.arcTo(R, H, C, H, q); c.arcTo(L, H, L, H + q, q); c.lineTo(L, B - k);
      if (n === 9) c.restore();
      break;
    }
    case 7: c.moveTo(L - T / 2, H); c.lineTo(R, H); c.bezierCurveTo(R, H + D * 0.34, C - W * 0.1, H + D * 0.5, C - W * 0.1, B + T / 2); break;
    case 8: c.roundRect(L, H, W, M - H, Math.min(q, (M - H) / 2)); c.roundRect(L, M, W, B - M, Math.min(W / 2, (B - M) / 2)); break;
  }
  c.stroke();
}
