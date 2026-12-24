/**
 * Standalone High-Resolution Canvas Generators for Crests & Avatars
 * 
 * Generates pure PNG data URLs (data:image/png;base64,...) directly in memory
 * using native HTML5 Canvas 2D API.
 * 
 * Advantages:
 * 1. 100% synchronous & instant (zero network requests, zero CORS errors).
 * 2. Never taints HTML5 Canvas context (SecurityError immune).
 * 3. 100% compatible with html-to-image, html2canvas, and jsPDF.
 * 4. Ultra-sharp 3x resolution for print & retina displays.
 */

export function generateHeraldicCrestPng(
  pColor: string = '#1e40af',
  sColor: string = '#3b82f6',
  initials: string = 'FC',
  targetWidth: number = 54,
  targetHeight: number = 62
): string {
  if (typeof document === 'undefined') return '';

  const scale = 3; // 3x ultra-sharp resolution for A4 PDF printing
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(30, Math.round(targetWidth * scale));
  canvas.height = Math.max(34, Math.round(targetHeight * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const w = canvas.width;
  const h = canvas.height;

  // Coordinate system: viewBox 0 0 100 114
  ctx.save();
  ctx.scale(w / 100, h / 114);

  // 1. Outer Base & Golden Shield Border
  const outerPath = new Path2D('M 50 4 C 78 4, 94 10, 94 28 C 94 72, 68 98, 50 110 C 32 98, 6 72, 6 28 C 6 10, 22 4, 50 4 Z');
  ctx.fillStyle = '#ffffff';
  ctx.fill(outerPath);
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 3.5;
  ctx.stroke(outerPath);

  // 2. Left Half - Primary Team Color
  const leftPath = new Path2D('M 50 8 C 28 8, 12 13, 12 28 C 12 68, 34 92, 50 104 L 50 8 Z');
  ctx.fillStyle = pColor || '#1e40af';
  ctx.fill(leftPath);

  // 3. Right Half - Secondary Team Color
  const rightPath = new Path2D('M 50 8 L 50 104 C 66 92, 88 68, 88 28 C 88 13, 72 8, 50 8 Z');
  ctx.fillStyle = sColor || '#3b82f6';
  ctx.fill(rightPath);

  // 4. Subtle Right Half Heraldic Stripes
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(62, 12);
  ctx.lineTo(62, 92);
  ctx.moveTo(74, 18);
  ctx.lineTo(74, 78);
  ctx.stroke();
  ctx.restore();

  // 5. Inner Gold Shield Border
  const innerGoldPath = new Path2D('M 50 8 C 72 8, 88 13, 88 28 C 88 68, 66 92, 50 104 C 34 92, 12 68, 12 28 C 12 13, 28 8, 50 8 Z');
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 1.8;
  ctx.stroke(innerGoldPath);

  // 6. Center Vertical Divider
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(50, 8);
  ctx.lineTo(50, 104);
  ctx.stroke();
  ctx.restore();

  // 7. Top Header Ribbon with Initials
  ctx.fillStyle = '#f59e0b';
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 1;
  const rx = 18, ry = 13, rw = 64, rh = 15, rr = 3;
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(rx, ry, rw, rh, rr);
  } else {
    ctx.rect(rx, ry, rw, rh);
  }
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#451a03';
  ctx.font = '900 9.5px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const displayInitials = (initials || 'FC').trim().slice(0, 3).toUpperCase();
  ctx.fillText(displayInitials, 50, 21.5);

  // 8. Central Official Futsal Ball
  ctx.beginPath();
  ctx.arc(50, 54, 17, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Ball Center Pentagon
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(50, 47);
  ctx.lineTo(56, 51);
  ctx.lineTo(54, 59);
  ctx.lineTo(46, 59);
  ctx.lineTo(44, 51);
  ctx.closePath();
  ctx.fill();

  // Ball Seam Lines
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(50, 47); ctx.lineTo(50, 37);
  ctx.moveTo(56, 51); ctx.lineTo(64, 47);
  ctx.moveTo(54, 59); ctx.lineTo(61, 67);
  ctx.moveTo(46, 59); ctx.lineTo(39, 67);
  ctx.moveTo(44, 51); ctx.lineTo(36, 47);
  ctx.stroke();

  // 9. Golden Star below Ball
  const starPath = new Path2D('M 50 78 L 52.5 83 L 58 83 L 53.5 86.5 L 55.5 92 L 50 88.5 L 44.5 92 L 46.5 86.5 L 42 83 L 47.5 83 Z');
  ctx.fillStyle = '#fde047';
  ctx.fill(starPath);
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 0.8;
  ctx.stroke(starPath);

  ctx.restore();

  try {
    return canvas.toDataURL('image/png');
  } catch {
    return '';
  }
}

export function generatePlayerAvatarPng(
  number: number,
  name: string = '',
  teamColor: string = '#2563eb'
): string {
  if (typeof document === 'undefined') return '';

  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const cx = 48;
  const cy = 48;
  const r = 45;

  // Background circular badge
  const grad = ctx.createLinearGradient(0, 0, 96, 96);
  grad.addColorStop(0, teamColor || '#2563eb');
  grad.addColorStop(1, '#0f172a');

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Clip within avatar circle
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r - 1.5, 0, Math.PI * 2);
  ctx.clip();

  // Athletic Head
  ctx.beginPath();
  ctx.arc(cx, 33, 14, 0, Math.PI * 2);
  ctx.fillStyle = '#f1f5f9';
  ctx.fill();

  // Jersey Shoulders
  ctx.beginPath();
  ctx.arc(cx, 90, 40, Math.PI * 1.12, Math.PI * 1.88);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  // Jersey V-neck
  ctx.beginPath();
  ctx.moveTo(cx - 8, 54);
  ctx.lineTo(cx, 65);
  ctx.lineTo(cx + 8, 54);
  ctx.strokeStyle = teamColor || '#2563eb';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Jersey Number
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 18px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(number || 1), cx, 77);

  ctx.restore();

  try {
    return canvas.toDataURL('image/png');
  } catch {
    return '';
  }
}
