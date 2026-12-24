// The practice scene: a drawn harbour at dusk, so the app can be tried with no camera.
export function drawScene(c) {
  const W = c.width = 1500, H = c.height = 2000, g = c.getContext('2d'); let r = 5; const f = () => (r = r * 48271 % 2147483647) / 2147483647;
  const grad = (y0, y1, ...s) => { const q = g.createLinearGradient(0, y0, 0, y1); s.forEach((v, i) => q.addColorStop(i / (s.length - 1), v)); return q; };
  g.fillStyle = grad(0, 1080, '#4d7fa6', '#9db9c4', '#f3cfa2', '#f6a774'); g.fillRect(0, 0, W, 1080);
  g.fillStyle = '#fff0cf'; g.beginPath(); g.arc(430, 940, 62, 0, 7); g.fill();
  for (let i = 0; i < 9; i++) { const x = f() * W, y = 150 + f() * 560, w = 160 + f() * 260; g.fillStyle = `rgba(255,${225 + i * 2},205,.5)`; for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(x + (k - 2.5) * w / 5, y + f() * 18, w / 4, 14 + f() * 26, 0, 0, 7); g.fill(); } }
  const hill = (y, a, col, p) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 12) g.lineTo(x, y + Math.sin(x / 210 + p) * a + Math.sin(x / 77 + p * 2) * a * .3); g.lineTo(W, H); g.fill(); };
  hill(965, 55, '#a58e98', 1); hill(1025, 38, '#77718a', 3.2);
  g.fillStyle = grad(1080, 1650, '#e8a57c', '#6f8794', '#2f5a6b'); g.fillRect(0, 1080, W, 920);
  for (let i = 0; i < 420; i++) { const y = 1090 + f() ** 1.4 * 560, k = (y - 1080) / 560, x = f() < .35 ? 430 + (f() - .5) * (120 + 260 * k) : f() * W; g.fillStyle = f() < .5 ? 'rgba(255,226,180,.55)' : 'rgba(28,66,84,.35)'; g.fillRect(x, y, 20 + 90 * k * f(), 2 + 5 * k); }
  // Headland and lighthouse
  g.fillStyle = '#3d4a45'; g.beginPath(); g.moveTo(W, 1010); g.bezierCurveTo(1320, 990, 1130, 1040, 960, 1120); g.lineTo(W, 1190); g.fill();
  g.fillStyle = '#f7ebdb'; g.beginPath(); g.moveTo(1112, 1052); g.lineTo(1132, 770); g.lineTo(1194, 770); g.lineTo(1214, 1052); g.fill();
  g.fillStyle = '#d2412f'; [[840, 62], [955, 62]].forEach(([y, q]) => { const a = 20 * (y - 770) / 282, b = 20 * (y + q - 770) / 282; g.beginPath(); g.moveTo(1132 - a, y); g.lineTo(1194 + a, y); g.lineTo(1194 + b, y + q); g.lineTo(1132 - b, y + q); g.fill(); });
  g.fillStyle = 'rgba(60,40,50,.22)'; g.beginPath(); g.moveTo(1172, 770); g.lineTo(1194, 770); g.lineTo(1214, 1052); g.lineTo(1180, 1052); g.fill();
  g.fillStyle = '#2b2f36'; g.fillRect(1122, 758, 82, 13); g.fillStyle = '#ffdf86'; g.fillRect(1141, 716, 44, 42); g.fillStyle = '#d2412f'; g.beginPath(); g.moveTo(1132, 716); g.lineTo(1163, 676); g.lineTo(1194, 716); g.fill();
  // Sailing boat
  g.fillStyle = '#fbf4e6'; g.beginPath(); g.moveTo(662, 1090); g.lineTo(662, 1265); g.lineTo(560, 1265); g.fill(); g.fillStyle = '#e9553a'; g.beginPath(); g.moveTo(676, 1120); g.lineTo(676, 1265); g.lineTo(746, 1265); g.fill();
  g.fillStyle = '#26343d'; g.beginPath(); g.moveTo(540, 1280); g.lineTo(770, 1280); g.lineTo(735, 1322); g.lineTo(575, 1322); g.fill(); g.fillRect(666, 1075, 6, 210);
  g.strokeStyle = '#2f3b46'; g.lineWidth = 5; [[260, 520], [330, 560], [215, 590], [905, 420], [965, 455]].forEach(([x, y]) => { g.beginPath(); g.moveTo(x - 24, y - 9); g.quadraticCurveTo(x - 8, y - 12, x, y); g.quadraticCurveTo(x + 8, y - 12, x + 24, y - 9); g.stroke(); });
  // Near bank with grass and flowers
  hill(1720, 34, '#24372f', 2); for (let i = 0; i < 900; i++) { const x = f() * W, y = 1720 + f() * 290; g.strokeStyle = ['#2f4a39', '#426046', '#1b2b26', '#6b7a4c'][f() * 4 | 0]; g.lineWidth = 3 + f() * 4; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 6, y - 40, x + (f() - .4) * 50, y - 60 - f() * 80); g.stroke(); }
  for (let i = 0; i < 60; i++) { g.fillStyle = f() < .7 ? '#f4e9d6' : '#eb7a58'; g.beginPath(); g.arc(90 + f() * 480, 1710 + f() * 230, 6 + f() * 8, 0, 7); g.fill(); }
  // Bench
  g.fillStyle = '#8c4a34'; [1650, 1676, 1716].forEach(y => g.fillRect(960, y, 300, 14)); g.fillStyle = '#1a2420'; [985, 1220].forEach(x => g.fillRect(x, 1640, 13, 150));
  return c;
}
