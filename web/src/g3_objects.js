
// ───────────────────────── Boards
// The painted boards, in their owner's colours: P (primary) for the accents, S (secondary) as the main colour.
// Sizes scale with the canvas (k), so the shop's small pictures match the court's board.
const lightHex = hx => { const n = parseInt(hx.slice(1), 16), f = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(n >> 16) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255) > 0.42; };
const mixHex = (a, b, t) => { const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16), ch = s => Math.round(((A >> s) & 255) + (((B >> s) & 255) - ((A >> s) & 255)) * t); return "#" + ((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, "0"); };
function camoField(seed, cell, w, h) { // smooth random noise, for camo blotches
  const r = rng(seed), gw = Math.ceil(w / cell) + 2, gh = Math.ceil(h / cell) + 2, g = Array.from({ length: gw * gh }, r), sm = t => t * t * (3 - 2 * t);
  return (x, y) => { const fx = x / cell, fy = y / cell, ix = Math.floor(fx), iy = Math.floor(fy), tx = sm(fx - ix), ty = sm(fy - iy), v = (i, j) => g[(iy + j) * gw + ix + i];
    return (v(0, 0) * (1 - tx) + v(1, 0) * tx) * (1 - ty) + (v(0, 1) * (1 - tx) + v(1, 1) * tx) * ty; };
}
// On a board, the primary is toned down (darker, a little greyer) so your bright bags always stand out from it.
const boardAccent = id => { const hx = mixHex(palHex(id), "#808080", 0.15); return id === "black" ? "#3a3a44" : mixHex(hx, "#000000", lightHex(hx) ? 0.32 : 0.26); };
// Half the painted designs leave the plywood showing: your secondary is still the main colour, the primary the accent.
const WOOD_PAINTS = ["band", "polka", "sunburst", "diag", "topo", "chev", "target", "split"];
function paintOnWood(c, w, h, paint, P, S) {
  const k = w / 512;
  if (paint === "band") { // a wide band across the board, edged with thin primary stripes
    const band = (y0, y1, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(-5, h * y0 + 128 * k); c.lineTo(w + 5, h * y0 - 128 * k); c.lineTo(w + 5, h * y1 - 128 * k); c.lineTo(-5, h * y1 + 128 * k); c.closePath(); c.fill(); };
    band(0.5, 0.52, P); band(0.54, 0.8, S); band(0.82, 0.84, P);
  } else if (paint === "polka") { // big dots with small ones between
    for (let y = 0; y < 12; y++) for (let x = 0; x < 5; x++) {
      const cx = w * (0.1 + x * 0.2 + (y % 2) * 0.1), cy = h * (0.04 + y * 0.085);
      c.fillStyle = S; c.beginPath(); c.arc(cx, cy, w * 0.055, 0, 7); c.fill();
      c.fillStyle = P; c.beginPath(); c.arc(cx + w * 0.1, cy, w * 0.018, 0, 7); c.fill();
    }
  } else if (paint === "sunburst") { // rays rising from a sun at the front edge
    const cx = w / 2, cy = h * 1.02; c.fillStyle = S;
    for (let q = 0; q < 18; q += 2) { c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, h * 1.2, Math.PI + q * Math.PI / 18, Math.PI + (q + 1.1) * Math.PI / 18); c.closePath(); c.fill(); }
    c.fillStyle = P; c.beginPath(); c.arc(cx, cy, w * 0.32, Math.PI, 0); c.fill();
  } else if (paint === "diag") { // wide diagonal stripes with a primary line down each
    for (let x = -h; x < w + h; x += 150 * k) { c.lineWidth = 60 * k; c.strokeStyle = S; c.beginPath(); c.moveTo(x, h); c.lineTo(x + h, 0); c.stroke(); c.lineWidth = 8 * k; c.strokeStyle = P; c.stroke(); }
  } else if (paint === "topo") { // contour lines burned into the wood, every fourth in the primary
    for (const [cx, cy] of [[w * 0.25, h * 0.7], [w * 0.8, h * 0.35], [w * 0.55, h * 0.95]]) for (let q = 1; q < 14; q++) {
      const R = q * 34 * k; c.lineWidth = (q % 4 ? 9 : 6) * k; c.strokeStyle = q % 4 ? S : P; c.beginPath();
      for (let a = 0; a <= 64; a++) { const t = a / 64 * Math.PI * 2, n = 1 + 0.12 * Math.sin(t * 3 + q * 0.7) + 0.08 * Math.sin(t * 5 + cx / k), x = cx + Math.cos(t) * R * n, y = cy + Math.sin(t) * R * n * 1.1; a ? c.lineTo(x, y) : c.moveTo(x, y); }
      c.stroke();
    }
  } else if (paint === "chev") { // bold chevrons with a primary inlay
    for (let q = 0; q < 9; q += 2) { const y = h * (0.12 + q * 0.11); for (const [lw, col] of [[56, S], [10, P]]) { c.lineWidth = lw * k; c.strokeStyle = col; c.beginPath(); c.moveTo(0, y + 60 * k); c.lineTo(w / 2, y); c.lineTo(w, y + 60 * k); c.stroke(); } }
  } else if (paint === "target") { // a target painted on the front half, wood round it
    for (let R = 460 * k, n = 0; R > 0; R -= 92 * k, n++) { c.fillStyle = n % 2 ? P : S; c.beginPath(); c.arc(w / 2, h * 0.72, R, 0, 7); c.fill(); }
  } else if (paint === "split") { // wood above a slanted line, the secondary below
    c.fillStyle = S; c.beginPath(); c.moveTo(0, h * 0.42); c.lineTo(w, h * 0.62); c.lineTo(w, h); c.lineTo(0, h); c.closePath(); c.fill();
    c.strokeStyle = P; c.lineWidth = 16 * k; c.beginPath(); c.moveTo(0, h * 0.42); c.lineTo(w, h * 0.62); c.stroke();
  }
}
function paintColored(c, w, h, paint, P, S) {
  if (WOOD_PAINTS.includes(paint)) return paintOnWood(c, w, h, paint, P, S);
  const k = w / 512, r = rng(7), contrast = lightHex(S) ? "#1d1d24" : "#f4f4f6";
  c.fillStyle = S; c.fillRect(0, 0, w, h);
  if (paint === "band") {
    const band = (y0, y1) => { c.fillStyle = P; c.beginPath(); c.moveTo(-5, h * y0 + 128 * k); c.lineTo(w + 5, h * y0 - 128 * k); c.lineTo(w + 5, h * y1 - 128 * k); c.lineTo(-5, h * y1 + 128 * k); c.closePath(); c.fill(); };
    band(0.565, 0.585); band(0.6, 0.76); band(0.775, 0.795);
  } else if (paint === "fade") {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, S); g.addColorStop(0.45, S); g.addColorStop(1, P); c.fillStyle = g; c.fillRect(0, 0, w, h);
  } else if (paint === "polka") {
    c.fillStyle = P; for (let y = 0; y < 12; y++) for (let x = 0; x < 5; x++) { c.beginPath(); c.arc(w * (0.1 + x * 0.2 + (y % 2) * 0.1), h * (0.04 + y * 0.085), w * 0.035, 0, 7); c.fill(); }
  } else if (paint === "sunburst") {
    const cx = w / 2, cy = h * 1.02; c.fillStyle = P;
    for (let q = 0; q < 18; q += 2) { c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, h * 1.2, Math.PI + q * Math.PI / 18, Math.PI + (q + 0.7) * Math.PI / 18); c.closePath(); c.fill(); }
  } else if (paint === "rough") { // a diagonal checker with torn edges
    const sq = 118 * k; c.save(); c.translate(w / 2, h / 2); c.rotate(Math.PI / 4); c.fillStyle = P;
    for (let i = -12; i < 12; i++) for (let j = -12; j < 12; j++) {
      if ((i + j) & 1) continue;
      const x = i * sq, y = j * sq, pts = [], edge = (ax, ay, bx, by) => { for (let q = 0; q < 16; q++) { const t = q / 16; pts.push([ax + (bx - ax) * t + (r() - 0.5) * 22 * k, ay + (by - ay) * t + (r() - 0.5) * 22 * k]); } };
      edge(x, y, x + sq, y); edge(x + sq, y, x + sq, y + sq); edge(x + sq, y + sq, x, y + sq); edge(x, y + sq, x, y);
      c.beginPath(); pts.forEach((q, n) => n ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); c.fill();
    }
    c.restore();
  } else if (paint === "diag") {
    for (let x = -h; x < w + h; x += 120 * k) { c.lineWidth = 34 * k; c.strokeStyle = P; c.beginPath(); c.moveTo(x, h); c.lineTo(x + h, 0); c.stroke(); c.lineWidth = 8 * k; c.strokeStyle = S; c.stroke(); }
  } else if (paint === "plaid") {
    c.globalAlpha = 0.55; c.fillStyle = P; for (let q = 0; q < 6; q++) c.fillRect(w * q / 6, 0, w * 0.08, h); for (let q = 0; q < 12; q++) c.fillRect(0, h * q / 12, w, h * 0.035);
    c.globalAlpha = 0.9; c.fillStyle = contrast; for (let q = 0; q < 6; q++) c.fillRect(w * q / 6 + w * 0.1, 0, w * 0.012, h); c.globalAlpha = 1;
  } else if (paint === "topo") { // contour lines, like a hiking map
    c.lineWidth = 7 * k; c.strokeStyle = P;
    for (const [cx, cy] of [[w * 0.25, h * 0.7], [w * 0.8, h * 0.35], [w * 0.55, h * 0.95]]) for (let q = 1; q < 14; q++) {
      const R = q * 34 * k; c.beginPath();
      for (let a = 0; a <= 64; a++) { const t = a / 64 * Math.PI * 2, n = 1 + 0.12 * Math.sin(t * 3 + q * 0.7) + 0.08 * Math.sin(t * 5 + cx / k), x = cx + Math.cos(t) * R * n, y = cy + Math.sin(t) * R * n * 1.1; a ? c.lineTo(x, y) : c.moveTo(x, y); }
      c.stroke();
    }
  } else if (paint === "camo") { // woodland camo: base, a blend, the primary, and black or white accents
    const cols = [S, mixHex(S, P, 0.5), P, contrast].map(x => { const n = parseInt(x.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; });
    const f = [camoField(11, 150 * k, w, h), camoField(12, 60 * k, w, h), camoField(21, 130 * k, w, h), camoField(22, 50 * k, w, h), camoField(31, 110 * k, w, h), camoField(32, 40 * k, w, h)];
    const img = c.getImageData(0, 0, w, h), d = img.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const n1 = f[0](x, y) * 0.7 + f[1](x, y) * 0.3, n2 = f[2](x, y) * 0.7 + f[3](x, y) * 0.3, n3 = f[4](x, y) * 0.65 + f[5](x, y) * 0.35;
      let q = 0; if (n1 > 0.48) q = 1; if (n2 > 0.53) q = 2; if (n3 > 0.73) q = 3;
      const col = cols[q], i = (y * w + x) * 4; d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255;
    }
    c.putImageData(img, 0, 0);
  } else if (paint === "checker") {
    const q = w / 6; for (let y = 0; y < 12; y++) for (let x = 0; x < 6; x++) if ((x + y) % 2) { c.fillStyle = P; c.fillRect(x * q, y * q, q, q); }
  } else if (paint === "chev") {
    c.lineWidth = 40 * k; c.strokeStyle = P; for (let q = 0; q < 9; q += 2) { const y = h * (0.12 + q * 0.11); c.beginPath(); c.moveTo(0, y + 60 * k); c.lineTo(w / 2, y); c.lineTo(w, y + 60 * k); c.stroke(); }
  } else if (paint === "waves") {
    c.strokeStyle = P; c.lineWidth = 16 * k;
    for (let y = 40 * k; y < h + 40 * k; y += 80 * k) { c.beginPath(); for (let x = 0; x <= w; x += 8 * k) { const yy = y + Math.sin(x / (34 * k)) * 16 * k; x ? c.lineTo(x, yy) : c.moveTo(x, yy); } c.stroke(); }
  } else if (paint === "target") {
    for (let R = 900 * k, n = 0; R > 0; R -= 110 * k, n++) { c.fillStyle = n % 2 ? S : P; c.beginPath(); c.arc(w / 2, h * 0.75, R, 0, 7); c.fill(); }
  } else if (paint === "split") {
    c.fillStyle = P; c.beginPath(); c.moveTo(0, h * 0.42); c.lineTo(w, h * 0.62); c.lineTo(w, h); c.lineTo(0, h); c.closePath(); c.fill();
    c.strokeStyle = contrast; c.lineWidth = 14 * k; c.beginPath(); c.moveTo(0, h * 0.42); c.lineTo(w, h * 0.62); c.stroke();
  } else if (paint === "bubbles") {
    for (let q = 0; q < 46; q++) {
      const x = r() * w, y = r() * h, rad = (18 + r() ** 1.8 * 120) * k;
      c.globalAlpha = 0.55 + r() * 0.4; c.fillStyle = q % 3 === 0 ? S : P; c.beginPath(); c.arc(x, y, rad, 0, 7); c.fill();
      c.globalAlpha = 1; c.lineWidth = 6 * k; c.strokeStyle = q % 3 === 0 ? P : S; c.stroke();
    }
  } else if (paint === "splatter") {
    for (let q = 0; q < 14; q++) {
      const x = r() * w, y = r() * h, R = (30 + r() * 70) * k; c.fillStyle = q % 4 === 3 ? contrast : P; c.beginPath();
      for (let a = 0; a <= 24; a++) { const t = a / 24 * Math.PI * 2, d = R * (0.7 + r() * 0.5); a ? c.lineTo(x + Math.cos(t) * d, y + Math.sin(t) * d) : c.moveTo(x + Math.cos(t) * d, y + Math.sin(t) * d); }
      c.closePath(); c.fill();
      for (let n = 0; n < 10; n++) { const t = r() * 7, dd = R * (1.2 + r() * 1.4); c.beginPath(); c.arc(x + Math.cos(t) * dd, y + Math.sin(t) * dd, (3 + r() * 10) * k, 0, 7); c.fill(); }
    }
  }
}
// The colour around a board's hole: a painted board's secondary, else what the design shows just beside the hole.
function holeColor(c, d, cols, hx, hy, s) {
  if (cols) return d.b;
  const px = c.getImageData(Math.round(hx + (HR + 0.05) * s), Math.round(hy), 1, 1).data;
  return `rgb(${px[0]},${px[1]},${px[2]})`;
}
function paintBoard(c, w, h, design, colors) {
  const r = rng(5), s = w / 2; // pixels per foot
  const g = c.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, "#f0d29c"); g.addColorStop(0.35, "#e6c086"); g.addColorStop(0.7, "#eecd97"); g.addColorStop(1, "#ddb37a");
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const grain = (n, rgb, alpha) => {
    for (let i = 0; i < n; i++) {
      const x0 = r() * w, amp = 1 + r() * 5, f = 2 + r() * 4, ph = r() * 6;
      c.strokeStyle = `rgba(${rgb},${alpha * (0.4 + r() * 0.8)})`; c.lineWidth = 0.8 + r() * 2.2;
      c.beginPath(); for (let k = 0; k <= 30; k++) { const y = h * k / 30, x = x0 + Math.sin(k / 30 * f + ph) * amp; k ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
    }
  };
  grain(90, "140,90,40", 0.17);
  const cols = design.fixed || design.paint === "plain" ? null : boardColors(design, colors);
  const d = cols ? { ...design, a: boardAccent(cols.p), b: palHex(cols.s) } : design, hx = w / 2, hy = 0.75 * s;
  c.save(); c.globalAlpha = 0.95;
  const band = (y0, y1, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(-5, h * y0 + 0.5 * s); c.lineTo(w + 5, h * y0 - 0.5 * s); c.lineTo(w + 5, h * y1 - 0.5 * s); c.lineTo(-5, h * y1 + 0.5 * s); c.closePath(); c.fill(); };
  if (cols) {
    paintColored(c, w, h, d.paint, d.a, d.b);
    if (METAL_COLORS.includes(cols.s) || METAL_COLORS.includes(cols.p)) { // gold and silver get a soft metal sheen
      const mg = c.createLinearGradient(0, 0, w, h * 0.5);
      for (let q = 0; q <= 6; q++) mg.addColorStop(q / 6, q % 2 ? "rgba(255,255,255,.22)" : "rgba(255,255,255,0)");
      c.fillStyle = mg; c.fillRect(0, 0, w, h);
    }
  } else if (d.paint === "icon") { // Backyard Classic: natural wood with a red stripe between white pinstripes (the app icon)
    c.fillStyle = "#ffffff"; c.fillRect(w * 0.27, 0, w * 0.46, h);
    c.fillStyle = "#d40d0d"; c.fillRect(w * 0.32, 0, w * 0.36, h);
  } else if (d.paint === "band") {
    band(0.585, 0.6, d.b); band(0.61, 0.76, d.a); band(0.77, 0.785, d.b);
  } else if (d.paint === "stripes") {
    const top = h * 0.42, n = 7, sh = (h - top) / n;
    for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? d.b : d.a; c.fillRect(0, top + i * sh, w, sh); }
    c.fillStyle = d.c; c.fillRect(0, top, w * 0.45, sh * 3);
    c.fillStyle = "#fff"; for (let i = 0; i < 12; i++) { c.beginPath(); c.arc(18 + (i % 4) * 50, top + 22 + Math.floor(i / 4) * 40, 6, 0, 7); c.fill(); }
  } else if (d.paint === "fade") {
    const gg = c.createLinearGradient(0, h * 0.35, 0, h); gg.addColorStop(0, "rgba(0,0,0,0)"); gg.addColorStop(0.25, d.a); gg.addColorStop(1, d.b);
    c.fillStyle = gg; c.fillRect(0, h * 0.35, w, h * 0.65);
    c.fillStyle = "rgba(255,240,160,.9)"; c.beginPath(); c.arc(w / 2, h * 0.86, w * 0.18, Math.PI, 0); c.fill();
  } else if (d.paint === "checker") {
    const sq = w / 8;
    for (let row = 0; row < 4; row++) for (let col = 0; col < 8; col++) { c.fillStyle = (row + col) % 2 ? d.a : d.b; c.fillRect(col * sq, h * 0.6 + row * sq, sq, sq); }
  } else if (d.paint === "waves") {
    const gg = c.createLinearGradient(0, h * 0.4, 0, h); gg.addColorStop(0, d.b); gg.addColorStop(1, d.a); c.fillStyle = gg; c.fillRect(0, h * 0.42, w, h * 0.58);
    c.strokeStyle = "rgba(255,255,255,.8)"; c.lineWidth = 6;
    for (let y = h * 0.5; y < h; y += 70) { c.beginPath(); for (let x = 0; x <= w; x += 8) { const yy = y + Math.sin(x / 30) * 12; x ? c.lineTo(x, yy) : c.moveTo(x, yy); } c.stroke(); }
  } else if (d.paint === "polka") {
    c.fillStyle = d.a; c.fillRect(0, h * 0.45, w, h * 0.55); c.fillStyle = d.b;
    for (let y = 0; y < 6; y++) for (let x = 0; x < 5; x++) { c.beginPath(); c.arc(w * (0.1 + x * 0.2 + (y % 2) * 0.1), h * (0.5 + y * 0.085), w * 0.035, 0, 7); c.fill(); }
  } else if (d.paint === "sunburst") {
    const cx = w / 2, cy = h * 1.02;
    for (let k = 0; k < 18; k++) { c.fillStyle = k % 2 ? d.a : d.b; c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, h * 0.6, Math.PI + k * Math.PI / 18, Math.PI + (k + 1) * Math.PI / 18); c.closePath(); c.fill(); }
  } else if (d.paint === "diag") {
    c.lineWidth = 34; for (let k = -h; k < w + h; k += 110) { c.strokeStyle = d.a; c.beginPath(); c.moveTo(k, h); c.lineTo(k + h * 0.6, h * 0.4); c.stroke(); c.strokeStyle = d.b; c.lineWidth = 8; c.stroke(); c.lineWidth = 34; }
  } else if (d.paint === "plaid") {
    c.globalAlpha = 0.55; c.fillStyle = d.a; for (let k = 0; k < 6; k++) { c.fillRect(w * (k / 6), h * 0.42, w * 0.07, h); c.fillRect(0, h * (0.45 + k * 0.1), w, h * 0.04); }
    c.fillStyle = d.b; for (let k = 0; k < 6; k++) { c.fillRect(w * (k / 6) + w * 0.09, h * 0.42, w * 0.025, h); c.fillRect(0, h * (0.48 + k * 0.1), w, h * 0.015); } c.globalAlpha = 1;
  } else if (d.paint === "camo") {
    for (let k = 0; k < 26; k++) { c.fillStyle = [d.a, d.b, "#8a7a4a", "#2b3a1e"][k % 4]; c.beginPath(); c.ellipse(r() * w, h * 0.4 + r() * h * 0.6, 30 + r() * 50, 18 + r() * 30, r() * 3, 0, 7); c.fill(); }
  } else if (d.paint === "chev") {
    c.lineWidth = 40; for (let k = 0; k < 4; k++) { c.strokeStyle = k % 2 ? d.b : d.a; const y = h * (0.55 + k * 0.11); c.beginPath(); c.moveTo(0, y + 60); c.lineTo(w / 2, y); c.lineTo(w, y + 60); c.stroke(); }
  } else if (d.paint === "target") {
    for (const [r0, col] of [[0.48, d.a], [0.38, d.b], [0.28, d.a], [0.18, d.b]]) { c.fillStyle = col; c.beginPath(); c.arc(w / 2, h * 0.72, w * r0 * 1.6, 0, 7); c.fill(); }
  } else if (d.paint === "split") {
    c.fillStyle = d.a; c.beginPath(); c.moveTo(0, h * 0.4); c.lineTo(w, h * 0.65); c.lineTo(w, h); c.lineTo(0, h); c.closePath(); c.fill();
    c.strokeStyle = d.b; c.lineWidth = 14; c.beginPath(); c.moveTo(0, h * 0.4); c.lineTo(w, h * 0.65); c.stroke();
  } else if (d.paint === "neon") {
    c.fillStyle = d.a; c.fillRect(0, 0, w, h);
    c.shadowColor = d.b; c.shadowBlur = 18; c.lineWidth = 7;
    for (const [col, y] of [[d.b, 0.55], ["#ff2e88", 0.66], ["#c7f03a", 0.77], [d.b, 0.88]]) { c.strokeStyle = col; c.beginPath(); c.moveTo(-10, h * y + 40); c.lineTo(w + 10, h * y - 40); c.stroke(); }
    c.shadowBlur = 0;
  } else if (d.paint === "galaxy") {
    const gg = c.createLinearGradient(0, 0, w, h); gg.addColorStop(0, d.a); gg.addColorStop(0.6, "#3a1a7a"); gg.addColorStop(1, "#0a0420"); c.fillStyle = gg; c.fillRect(0, 0, w, h);
    const neb = c.createRadialGradient(w * 0.3, h * 0.7, 10, w * 0.3, h * 0.7, w * 0.8); neb.addColorStop(0, "rgba(255,110,210,.55)"); neb.addColorStop(1, "rgba(255,110,210,0)"); c.fillStyle = neb; c.fillRect(0, 0, w, h);
    c.fillStyle = "#fff"; for (let k = 0; k < 160; k++) { c.globalAlpha = 0.3 + r() * 0.7; c.beginPath(); c.arc(r() * w, r() * h, 0.6 + r() * 2, 0, 7); c.fill(); }
    c.globalAlpha = 1;
  } else if (d.paint === "flames") {
    c.fillStyle = d.a; c.fillRect(0, 0, w, h);
    const fl = (x, hgt, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(x - 40, h); c.quadraticCurveTo(x - 60, h - hgt * 0.5, x + (r() - 0.5) * 30, h - hgt); c.quadraticCurveTo(x + 60, h - hgt * 0.5, x + 40, h); c.fill(); };
    for (let k = 0; k < 7; k++) { const x = w * (k + 0.5) / 7, hh = h * (0.35 + r() * 0.25); fl(x, hh, "#c41e0a"); fl(x, hh * 0.75, d.b); fl(x, hh * 0.45, "#ffe24a"); }
  } else if (d.paint === "goldstar") { // gold leaf with a big white star, like the Gold Standard bags
    const gg = c.createLinearGradient(0, 0, w, h); gg.addColorStop(0, "#ffe27a"); gg.addColorStop(0.35, d.a); gg.addColorStop(0.65, "#c98f00"); gg.addColorStop(1, "#ffd84a");
    c.fillStyle = gg; c.fillRect(0, 0, w, h);
    c.fillStyle = "rgba(255,255,255,.18)"; for (let k = -h; k < w + h; k += 70) { c.beginPath(); c.moveTo(k, h); c.lineTo(k + 26, h); c.lineTo(k + 26 + h * 0.6, 0); c.lineTo(k + h * 0.6, 0); c.fill(); }
    const cx = w / 2, cy = h * 0.68, R = w * 0.36, rIn = R * 0.43; c.fillStyle = d.b; c.shadowColor = "rgba(120,80,0,.45)"; c.shadowBlur = 10;
    c.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? rIn : R; c.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } c.closePath(); c.fill(); c.shadowBlur = 0;
  } else if (d.paint === "gold") {
    c.fillStyle = d.a; c.fillRect(0, 0, w, h);
    c.strokeStyle = d.b; c.lineWidth = 5; for (let k = -h; k < w + h; k += 90) { c.beginPath(); c.moveTo(k, h); c.lineTo(k + h * 0.5, h * 0.5); c.stroke(); }
  }
  c.strokeStyle = d.a === "#151515" ? d.b : d.a; c.lineWidth = 0.04 * s; c.strokeRect(0.1 * s, 0.1 * s, w - 0.2 * s, h - 0.2 * s);
  // round the hole: a full circle in the board's background colour (not on the designs that show wood) (painted boards: your secondary; the others: the
  // colour the design has right beside the hole), so the hole looks cut cleanly into the board
  if (!(cols && WOOD_PAINTS.includes(d.paint))) { c.globalAlpha = 1; c.fillStyle = holeColor(c, d, cols, hx, hy, s); c.beginPath(); c.arc(hx, hy, (HR + 0.1) * s, 0, 7); c.fill(); } // (wood designs: just the hole in the wood)
  c.restore();
  if (!["gold", "goldstar", "neon", "galaxy", "flames"].includes(d.paint)) grain(40, "90,55,20", 0.07);
  // keep the hole area readable on busy designs
  const sh = c.createLinearGradient(0, 0, w * 0.8, h * 0.6);
  sh.addColorStop(0, "rgba(255,255,255,.18)"); sh.addColorStop(0.5, "rgba(255,255,255,0)"); sh.addColorStop(1, "rgba(0,0,0,.05)");
  c.fillStyle = sh; c.fillRect(0, 0, w, h);
  // the hole is see-through in pictures (the shop, the board check), so it shows what's behind; on the court the
  // board's real hole is cut a little wider, so this never shows there
  c.globalCompositeOperation = "destination-out"; c.fillStyle = "#000"; c.beginPath(); c.arc(hx, hy, (HR - 0.015) * s, 0, 7); c.fill(); c.globalCompositeOperation = "source-over";
}
const boardTopMat = new THREE.MeshStandardMaterial({ roughness: 0.55 });
const frameMat = new THREE.MeshStandardMaterial({ color: 0x1f3a6e, roughness: 0.55 });
const stripeMat = new THREE.MeshStandardMaterial({ color: 0xffc93a, roughness: 0.4 });
const frameModelMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
frameModelMat.color = frameMat.color; // shares the design colour set in setBoardDesign
let boardDesignId = "";
// The board on the court, in its owner's colours (colors: { p, s }; fixed boards ignore them).
function setBoardDesign(id, colors) {
  const d = boardById(id), cols = d.fixed || d.paint === "plain" ? null : colors || career.colors || randomScheme(STORE_SEED + hashStr(id)), key = id + (cols ? "|" + cols.p + "|" + cols.s : "");
  if (key === boardDesignId) return;
  boardDesignId = key;
  const tex = canvasTex(512, 1024, (c, w, h) => paintBoard(c, w, h, d, cols));
  tex.repeat.set(0.5, 0.25); tex.offset.set(0.5, 0);
  if (boardTopMat.map) boardTopMat.map.dispose();
  boardTopMat.map = tex; boardTopMat.needsUpdate = true;
  if (typeof toonState !== "undefined" && toonState && toonState.cache.has(boardTopMat)) toonSync(toonState.cache.get(boardTopMat), boardTopMat); // (the cartoon copy gets the new paint at once)
  if (cols) { frameMat.color.set(palHex(cols.s)); stripeMat.color.set(boardAccent(cols.p)); } // the sides: main colour, with a primary pinstripe
  else if (d.paint === "icon") { frameMat.color.set("#c99a5c"); stripeMat.color.set("#d40d0d"); } // (natural wood sides, red pinstripe)
  else { frameMat.color.set(d.a === "#151515" ? "#151515" : d.a); stripeMat.color.set(d.b === "#ffffff" ? "#ffc93a" : d.b); }
}
function makeBoard() {
  const g = new THREE.Group(), tilt = new THREE.Group();
  tilt.position.y = FH - 0.06; tilt.rotation.x = SLOPE; tilt.scale.z = 1 / SC;
  g.add(tilt);
  const shape = new THREE.Shape();
  shape.moveTo(-HW, 0); shape.lineTo(HW, 0); shape.lineTo(HW, BY - FY); shape.lineTo(-HW, BY - FY); shape.closePath();
  const hole = new THREE.Path(); hole.absarc(0, HOLE.y - FY, HR, 0, Math.PI * 2, true); shape.holes.push(hole);
  const topGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.012, bevelSegments: 2, curveSegments: 48 });
  topGeo.rotateX(-Math.PI / 2);
  const top = new THREE.Mesh(topGeo, [boardTopMat, new THREE.MeshStandardMaterial({ color: 0xc89a62, roughness: 0.7 })]);
  top.castShadow = true; top.receiveShadow = true; tilt.add(top);
  const L = BY - FY;
  for (const [geo, x, z] of [[new THREE.BoxGeometry(0.08, 0.3, L), HW - 0.04, -L / 2], [new THREE.BoxGeometry(0.08, 0.3, L), -HW + 0.04, -L / 2],
    [new THREE.BoxGeometry(2 * HW, 0.3, 0.08), 0, -0.04], [new THREE.BoxGeometry(2 * HW, 0.3, 0.08), 0, -L + 0.04]]) {
    const m = new THREE.Mesh(geo, frameMat); m.position.set(x, -0.15, z); m.castShadow = true; m.receiveShadow = true; m.userData.simple = "frame"; tilt.add(m);
  }
  for (const x of [HW + 0.002, -HW - 0.002]) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.035, L - 0.3), stripeMat); s.position.set(x, -0.1, -L / 2); tilt.add(s); }
  // (the hole is open: through it you see the ground under the board, like a real one)
  const legMat = new THREE.MeshStandardMaterial({ color: 0x9c6f3d, roughness: 0.8 });
  for (const x of [-HW + 0.12, HW - 0.12]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, BH - 0.2, 0.28), legMat); leg.position.set(x, (BH - 0.2) / 2, -(L - 0.4)); leg.castShadow = true; leg.userData.simple = "legs"; g.add(leg); }
  upgradeBoard(g, tilt);
  return g;
}
// Blender-built frame and legs (web/tools/blender/board.py): rounded 2x4s, a brace, splayed legs and bolt heads with
// baked shadows. They replace the plain boxes once loaded; the frame takes the board design's colour.
function upgradeBoard(g, tilt) {
  const swap = (name, parent, simple, mat, fix) => loadBlender(name).then(src => {
    if (!src) return;
    const m = src.clone(); if (fix) m.traverse(fix);
    m.traverse(o => { if (o.isMesh) { if (mat) o.material = mat; o.castShadow = true; o.receiveShadow = true; } });
    parent.add(m);
    for (const o of [...parent.children]) if (o.userData.simple === simple) o.visible = false;
  });
  swap("board_frame", tilt, "frame", frameModelMat);
  swap("board_legs", g, "legs", null);
}
// Real plywood grain on the painted top (Poly Haven normal and roughness maps, matched to the paint's mapping).
texLoader.loadAsync(`${ASSETS}tex/plywood_nor_1k.jpg`).then(nor => {
  nor.wrapS = nor.wrapT = THREE.RepeatWrapping; nor.repeat.set(0.5, 0.25);
  boardTopMat.normalMap = nor; boardTopMat.normalScale.set(0.35, 0.35); boardTopMat.needsUpdate = true;
}).catch(() => {});
const targetBoard = makeBoard(); targetBoard.position.z = -FY; scene.add(targetBoard);
const ownBoard = makeBoard(); ownBoard.rotation.y = Math.PI; scene.add(ownBoard);

// ───────────────────────── Bags
// A bag: its main colour (bag.c, your primary) with the pattern and stitching in a second colour (bag.c2, your
// secondary); the Store's exclusive bags keep their own look.
function paintBag(c, w, h, bag) {
  const base = bag.c, light = shade(base, 0.35), dark = shade(base, -0.4), A = bag.c2 || "rgba(255,255,255,.85)";
  const g = c.createRadialGradient(w * 0.38, h * 0.35, 10, w / 2, h / 2, w * 0.75);
  g.addColorStop(0, light); g.addColorStop(0.55, base); g.addColorStop(1, dark);
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const star = (x, y, R, rIn) => { c.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? rIn : R; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.closePath(); c.fill(); };
  c.save(); c.fillStyle = A; c.strokeStyle = A;
  if (bag.pattern === "stripe") { c.fillRect(0, h * 0.42, w, h * 0.16); c.fillStyle = dark; c.fillRect(0, h * 0.47, w, h * 0.06); }
  else if (bag.pattern === "dots") { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { c.beginPath(); c.arc(w * (0.2 + x * 0.2), h * (0.2 + y * 0.2), w * 0.04, 0, 7); c.fill(); } }
  else if (bag.pattern === "chevron") { c.lineWidth = w * 0.07; for (const y of [0.35, 0.6]) { c.beginPath(); c.moveTo(w * 0.15, h * (y + 0.12)); c.lineTo(w * 0.5, h * y); c.lineTo(w * 0.85, h * (y + 0.12)); c.stroke(); } }
  else if (bag.pattern === "swirl") { c.lineWidth = w * 0.05; c.beginPath(); for (let a = 0; a < 14; a += 0.1) { const rr = a * w * 0.025; const x = w / 2 + Math.cos(a) * rr, y = h / 2 + Math.sin(a) * rr; a ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }
  else if (bag.pattern === "bolt") { c.beginPath(); c.moveTo(w * 0.58, h * 0.12); c.lineTo(w * 0.3, h * 0.55); c.lineTo(w * 0.5, h * 0.55); c.lineTo(w * 0.4, h * 0.88); c.lineTo(w * 0.72, h * 0.42); c.lineTo(w * 0.52, h * 0.42); c.closePath(); c.fill(); }
  else if (bag.pattern === "plaid") {
    c.globalAlpha = 0.45; for (let k = 0; k < 4; k++) { c.fillRect(w * (0.1 + k * 0.25), 0, w * 0.1, h); c.fillRect(0, h * (0.1 + k * 0.25), w, h * 0.1); } c.globalAlpha = 1;
    c.lineWidth = Math.max(1, w * 0.015); for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(w * (0.15 + k * 0.25), 0); c.lineTo(w * (0.15 + k * 0.25), h); c.stroke(); }
  }
  else if (bag.pattern === "camo") {
    const cam = bag.c2 ? [mixHex(base, bag.c2, 0.5), bag.c2, shade(base, -0.45), mixHex(base, bag.c2, 0.5), shade(base, -0.45)] : ["#3d5229", "#8a7a4a", "#2b3a1e", "#8a7a4a", "#3d5229"];
    [[0.2, 0.3, 0.18], [0.65, 0.25, 0.2], [0.45, 0.65, 0.22], [0.85, 0.75, 0.16], [0.15, 0.8, 0.15]].forEach(([x, y, r0], i) => { c.fillStyle = cam[i]; c.beginPath(); c.ellipse(w * x, h * y, w * r0, h * r0 * 0.7, x * 3, 0, 7); c.fill(); });
  }
  else if (bag.pattern === "zigzag") { c.lineWidth = w * 0.06; for (const y of [0.35, 0.6]) { c.beginPath(); for (let k = 0; k <= 8; k++) c.lineTo(w * k / 8, h * y + (k % 2 ? -h * 0.07 : h * 0.07)); c.stroke(); } }
  else if (bag.pattern === "split") { c.beginPath(); c.moveTo(w, 0); c.lineTo(w, h); c.lineTo(0, h); c.closePath(); c.fill(); }
  else if (bag.pattern === "target") { for (const [r0, col] of [[0.34, A], [0.24, base], [0.13, A], [0.05, base]]) { c.fillStyle = col; c.beginPath(); c.arc(w / 2, h / 2, w * r0, 0, 7); c.fill(); } }
  else if (bag.pattern === "diamond") { c.lineWidth = Math.max(2, w * 0.02); for (let k = -2; k < 6; k++) { c.beginPath(); c.moveTo(w * k / 4, 0); c.lineTo(w * k / 4 + w, h); c.stroke(); c.beginPath(); c.moveTo(w * k / 4 + w, 0); c.lineTo(w * k / 4, h); c.stroke(); } }
  else if (bag.pattern === "flame") {
    const fl = (x, hgt, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(x - w * 0.12, h); c.quadraticCurveTo(x - w * 0.16, h - hgt * 0.5, x, h - hgt); c.quadraticCurveTo(x + w * 0.16, h - hgt * 0.5, x + w * 0.12, h); c.fill(); };
    for (const [x, k] of [[0.15, 0.55], [0.38, 0.8], [0.62, 0.65], [0.85, 0.75]]) { fl(w * x, h * k, "#ffb21a"); fl(w * x, h * k * 0.6, "#fff27a"); }
  }
  else if (bag.pattern === "galaxy") {
    const neb = c.createRadialGradient(w * 0.6, h * 0.4, 4, w * 0.6, h * 0.4, w * 0.5); neb.addColorStop(0, "rgba(255,120,220,.65)"); neb.addColorStop(1, "rgba(255,120,220,0)");
    c.fillStyle = neb; c.fillRect(0, 0, w, h);
    c.fillStyle = "#fff"; for (let k = 0; k < 40; k++) { const r0 = ((k * 97) % 13) / 13; c.globalAlpha = 0.5 + r0 * 0.5; c.beginPath(); c.arc(((k * 53) % 100) / 100 * w, ((k * 31) % 100) / 100 * h, 1 + r0 * 2.2, 0, 7); c.fill(); }
    c.globalAlpha = 1;
  }
  else if (bag.pattern === "neon") { // glowing stripes, like the Neon Nights board
    c.lineWidth = w * 0.06; c.lineCap = "round"; c.shadowBlur = w * 0.1;
    for (const [col, y] of [["#2ef2ff", 0.22], ["#ff2e88", 0.42], ["#c7f03a", 0.62], ["#2ef2ff", 0.82]]) { c.strokeStyle = col; c.shadowColor = col; c.beginPath(); c.moveTo(-w * 0.05, h * y + h * 0.14); c.lineTo(w * 1.05, h * y - h * 0.14); c.stroke(); }
    c.shadowBlur = 0;
  }
  else if (bag.pattern === "star") star(w / 2, h / 2, w * 0.3, w * 0.13);
  else if (bag.pattern === "racing") { for (const x of [0.33, 0.57]) c.fillRect(w * x, 0, w * 0.1, h); } // two racing stripes, end to end
  else if (bag.pattern === "honeycomb") { // hexagon cells
    const R = w * 0.09; c.lineWidth = Math.max(2, w * 0.022);
    for (let row = -1; row < 8; row++) for (let col = -1; col < 7; col++) {
      const x = col * R * 1.75 + (row % 2 ? R * 0.87 : 0), y = row * R * 1.5; c.beginPath();
      for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; c.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); } c.closePath(); c.stroke();
    }
  }
  else if (bag.pattern === "crown") {
    c.beginPath(); c.moveTo(w * 0.25, h * 0.66); c.lineTo(w * 0.22, h * 0.34); c.lineTo(w * 0.37, h * 0.5); c.lineTo(w * 0.5, h * 0.28); c.lineTo(w * 0.63, h * 0.5); c.lineTo(w * 0.78, h * 0.34); c.lineTo(w * 0.75, h * 0.66); c.closePath(); c.fill();
    c.fillRect(w * 0.25, h * 0.69, w * 0.5, h * 0.07);
    c.fillStyle = base; for (const x of [0.37, 0.5, 0.63]) { c.beginPath(); c.arc(w * x, h * 0.59, w * 0.035, 0, 7); c.fill(); }
  }
  else if (bag.pattern === "pinstripe") { c.lineWidth = Math.max(1.5, w * 0.014); for (let x = w * 0.08; x < w; x += w * 0.105) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } }
  else if (bag.pattern === "beams") { // crossed laser beams from the corners
    c.lineWidth = w * 0.03; c.lineCap = "round";
    for (const [x0, y0, x1, y1] of [[0, 0.15, 1, 0.75], [0, 0.85, 1, 0.25], [0.2, 0, 0.8, 1]]) { c.beginPath(); c.moveTo(w * x0, h * y0); c.lineTo(w * x1, h * y1); c.stroke(); }
  }
  else if (bag.pattern === "laurel") { // a laurel wreath round a small star
    for (const side of [-1, 1]) for (let k = 0; k < 6; k++) {
      const a = Math.PI / 2 + side * (0.35 + k * 0.38), x = w / 2 + Math.cos(a) * w * 0.3, y = h * 0.52 + Math.sin(a) * h * 0.3;
      c.beginPath(); c.ellipse(x, y, w * 0.07, w * 0.032, a + Math.PI / 2 * side, 0, 7); c.fill();
    }
    star(w / 2, h * 0.5, w * 0.13, w * 0.055);
  }
  else if (bag.pattern === "starfield") { // a night sky: a crescent moon and little stars
    c.beginPath(); c.arc(w * 0.68, h * 0.32, w * 0.15, 0, 7); c.fill(); c.fillStyle = base; c.beginPath(); c.arc(w * 0.62, h * 0.27, w * 0.13, 0, 7); c.fill(); c.fillStyle = A;
    for (const [x, y, s0] of [[0.2, 0.22, 0.06], [0.32, 0.6, 0.045], [0.18, 0.8, 0.05], [0.55, 0.72, 0.06], [0.8, 0.82, 0.045], [0.45, 0.4, 0.035]]) star(w * x, h * y, w * s0, w * s0 * 0.42);
  }
  else if (bag.pattern === "fireworks") { // bursts of sparks
    c.lineCap = "round";
    for (const [x, y, R, col] of [[0.32, 0.34, 0.2, "#ffd84a"], [0.7, 0.62, 0.22, "#ffffff"], [0.3, 0.78, 0.12, "#7fd8ff"]]) {
      c.strokeStyle = col; c.lineWidth = w * 0.025;
      for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; c.beginPath(); c.moveTo(w * x + Math.cos(a) * w * R * 0.35, h * y + Math.sin(a) * w * R * 0.35); c.lineTo(w * x + Math.cos(a) * w * R, h * y + Math.sin(a) * w * R); c.stroke(); }
    }
  }
  else if (bag.pattern === "flag") { // a golf hole and flag
    c.fillStyle = "rgba(0,0,0,.55)"; c.beginPath(); c.ellipse(w * 0.5, h * 0.78, w * 0.17, h * 0.06, 0, 0, 7); c.fill();
    c.fillStyle = "#ffffff"; c.fillRect(w * 0.48, h * 0.2, w * 0.04, h * 0.58);
    c.fillStyle = "#e8392b"; c.beginPath(); c.moveTo(w * 0.52, h * 0.2); c.lineTo(w * 0.8, h * 0.3); c.lineTo(w * 0.52, h * 0.4); c.closePath(); c.fill();
  }
  c.restore();
  c.strokeStyle = "rgba(255,255,255,.07)"; c.lineWidth = 1;
  for (let k = -w; k < w; k += 4) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k + w, h); c.stroke(); c.beginPath(); c.moveTo(k + w, 0); c.lineTo(k, h); c.stroke(); }
  c.setLineDash([7 * w / 128, 6 * w / 128]); c.strokeStyle = bag.c2 || "rgba(255,255,255,.75)"; c.lineWidth = 3 * w / 128;
  c.strokeRect(w * 0.1, h * 0.1, w * 0.8, h * 0.8); c.setLineDash([]);
  c.strokeStyle = "rgba(0,0,0,.42)"; c.lineWidth = w * 0.045; c.strokeRect(w * 0.0225, h * 0.0225, w * 0.955, h * 0.955); // a dark edge, so a bag reads on any board
}
const bagGeo = (() => {
  const g = new RoundedBoxGeometry(BAG * 0.98, 0.14, BAG * 0.98, 4, 0.06);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) / (BAG / 2), z = p.getZ(i) / (BAG / 2), k = Math.min(1, (x * x + z * z) / 2); p.setY(i, p.getY(i) * (1.15 - 0.55 * k)); }
  g.computeVertexNormals();
  return g;
})();
const bagMatCache = new Map();
function bagMaterial(bag) {
  if (!bagMatCache.has(bag.id)) bagMatCache.set(bag.id, new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (c, w, h) => paintBag(c, w, h, bag)), roughness: 0.92 }));
  return bagMatCache.get(bag.id);
}
const bagMeshes = new Map();
function clearBagMeshes() { for (const v of bagMeshes.values()) scene.remove(v.mesh); bagMeshes.clear(); }
function bagMesh(b) {
  let v = bagMeshes.get(b.id);
  if (!v) {
    const mesh = new THREE.Mesh(bagGeo, bagMaterial(b.look || S.gear[b.owner])); // (b.look: Bullseye Bags' grey and star bags)
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.rotation.order = "XYZ";
    scene.add(mesh); v = { mesh, dropT: 0, squashT: 9 }; bagMeshes.set(b.id, v);
  }
  return v;
}
function squash(id) { const v = bagMeshes.get(id); if (v) v.squashT = 0; }
function updateBags(dt) {
  for (const b of S.world.bags) {
    const v = bagMesh(b), m = v.mesh;
    m.visible = true; v.squashT += dt;
    const sq = v.squashT < 0.3 ? Math.sin(v.squashT / 0.3 * Math.PI) * Math.exp(-v.squashT * 6) : 0;
    m.scale.set(1 + 0.25 * sq, 1 - 0.45 * sq, 1 + 0.25 * sq);
    if (b.state === "flying") {
      // in the air it pops out of the hand and flutters like a floppy cloth bag
      v.flyT = (v.flyT || 0) + dt;
      const pop = v.flyT < 0.18 ? 0.7 + 0.3 * (1 + 2.2 * (v.flyT / 0.18 - 1) ** 3 + 1.2 * (v.flyT / 0.18 - 1) ** 2) : 1;
      const fl = 0.07 * Math.sin(v.flyT * 16);
      m.scale.set(pop * (1 + fl), pop * (1 - fl * 0.6), pop * (1 - fl));
      m.position.copy(W(b.x, b.y, b.z));
      if (b.owner === 0 && (S.kind === "career" || S.kind === "bullseye") && career.trail !== "none") trailPuff(m.position, career.trail, 0);
      else if (b.owner === 1 && S.online && S.online.trail !== "none") trailPuff(m.position, S.online.trail, 1);
      m.rotation.set(0.2 * Math.sin(b.angle * 1.7), -b.angle, 0.15 * Math.cos(b.angle * 1.3));
    } else if (b.state === "inHole") {
      v.dropT += dt;
      const k = Math.min(1, v.dropT * 6);
      m.position.copy(W(lerp(b.x, HOLE.x, k), lerp(b.y, HOLE.y, k), plane(HOLE.y) - v.dropT * 2.2));
      m.visible = v.dropT < 0.5;
    } else {
      const ground = b.state === "ground";
      m.position.copy(W(b.x, b.y, (ground ? 0 : plane(b.y)) + 0.075));
      m.rotation.set(ground ? 0 : SLOPE, -b.angle, 0);
    }
  }
}

// ───────────────────────── Aiming guides (3D)
const guides = new THREE.Group(); scene.add(guides);
const lift = 0.012;
const surfaceAt = p => surf(p) + lift;
function flatOnBoard(obj, p) { obj.position.copy(W(p.x, p.y, surfaceAt(p))); obj.rotation.set(-Math.PI / 2 + (onBoard(p) ? SLOPE : 0), 0, 0); }
// The aiming targets: neon green (finish) and neon yellow (landing), the same shape (a ring with a dot in the middle),
// each with one thin dark outline so it still shows on a board painted the same colour.
const NEON_G = 0x13b822, NEON_Y = 0xd8c400; // (picked to come out vivid after the colour grading: brighter values wash out)
function makeTarget(color) {
  const g = new THREE.Group(), edge = 0.014, dark = () => new THREE.MeshBasicMaterial({ color: 0x0a1426, transparent: true, opacity: 0.9, depthWrite: false });
  const add = (geo, mat, order) => { const m = new THREE.Mesh(geo, mat); m.renderOrder = order; mat.transparent = true; g.add(m); };
  add(new THREE.RingGeometry(0.17 - edge, 0.24 + edge, 48), dark(), 5);
  add(new THREE.CircleGeometry(0.06 + edge, 24), dark(), 5);
  add(new THREE.RingGeometry(0.17, 0.24, 48), new THREE.MeshBasicMaterial({ color }), 6);
  add(new THREE.CircleGeometry(0.06, 24), new THREE.MeshBasicMaterial({ color }), 6);
  return g;
}
const finishMarker = makeTarget(NEON_G), landingMarker = makeTarget(NEON_Y);
scene.add(finishMarker, landingMarker);
const dotTex = canvasTex(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
let zoneMesh = null, zoneLine = null, slideLine = null, pushLine = null, arcLine = null;
function disposeGuide(o) { if (!o) return; guides.remove(o); o.geometry.dispose(); }
// Solid, thick guide lines (a thin tube along the points), drawn over everything so they never hide in the board.
const guideMats = new Map();
function guideMat(color, opacity) {
  const k = color + ":" + opacity;
  if (!guideMats.has(k)) guideMats.set(k, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false }));
  return guideMats.get(k);
}
// taper (0..1): how thin the line starts, so a path that begins right by the camera doesn't fill the screen.
function solidLine(points, color, radius, opacity = 0.95, taper = 1) {
  if (points.length < 2) return null;
  const curve = new THREE.CatmullRomCurve3(points, false, "centripetal");
  const n = Math.min(240, points.length * 3), sides = 8, pts = curve.getSpacedPoints(n), pos = [], idx = [];
  const up = new THREE.Vector3(0, 1, 0), t = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    t.subVectors(pts[Math.min(n, i + 1)], pts[Math.max(0, i - 1)]).normalize();
    a.crossVectors(t, up); if (a.lengthSq() < 1e-6) a.set(1, 0, 0); a.normalize(); b.crossVectors(a, t).normalize();
    const r = radius * (taper + (1 - taper) * Math.min(1, i / (n * 0.6)));
    for (let k = 0; k < sides; k++) {
      const ang = k / sides * Math.PI * 2, c = Math.cos(ang) * r, s = Math.sin(ang) * r;
      pos.push(pts[i].x + a.x * c + b.x * s, pts[i].y + a.y * c + b.y * s, pts[i].z + a.z * c + b.z * s);
      if (i < n) { const v = i * sides + k, w = i * sides + (k + 1) % sides; idx.push(v, w, v + sides, w, w + sides, v + sides); }
    }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
  const m = new THREE.Mesh(geo, guideMat(color, opacity));
  m.renderOrder = 6; m.frustumCulled = false; return m;
}
let shownPlan = -1, shownPhase = "", shownMode = "";
function rebuildGuides() {
  shownPlan = S.planVersion; shownPhase = S.phase; shownMode = camMode();
  for (const o of [zoneMesh, zoneLine, slideLine, pushLine, arcLine]) disposeGuide(o);
  zoneMesh = zoneLine = slideLine = pushLine = arcLine = null;
  const visible = S.plan && ["aiming", "throw", "cpu", "remote"].includes(S.phase);
  finishMarker.visible = !!(visible && S.end);
  landingMarker.visible = !!(visible && S.landing);
  if (!visible) return;
  flatOnBoard(finishMarker, S.end); flatOnBoard(landingMarker, S.landing);
  setGear(S.player);
  const z = S.plan.z, E = S.end;
  // the gold zone shows while a spot is being picked: yours, the computer's and a live opponent's alike (not in the wind-up)
  const picking = canEdit() || ((S.phase === "cpu" || S.phase === "remote") && shownMode === "aim");
  if (picking && z.Dmax - z.Dmin > 0.02) {
    const N = 18, pos = [], idx = [], outline = [];
    for (let i = 0; i <= N; i++) {
      const D = z.Dmin + (z.Dmax - z.Dmin) * i / N, a = maxPhi(D);
      for (const s of [-1, 1]) { const q = landingFrom(z, E, D, s * a); const w = W(q.x, q.y, surfaceAt(q)); pos.push(w.x, w.y, w.z); }
      if (i < N) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
    }
    for (let i = 0; i <= N; i++) outline.push(new THREE.Vector3(pos[i * 6], pos[i * 6 + 1], pos[i * 6 + 2]));
    for (let i = N; i >= 0; i--) outline.push(new THREE.Vector3(pos[i * 6 + 3], pos[i * 6 + 4], pos[i * 6 + 5]));
    outline.push(outline[0].clone());
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
    zoneMesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffc93a, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide }));
    zoneMesh.renderOrder = 4;
    zoneLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(outline), new THREE.LineBasicMaterial({ color: 0xffc93a })); zoneLine.renderOrder = 4;
    guides.add(zoneMesh, zoneLine);
  }
  if (!S.prev) return;
  const pv = S.prev;
  if (pv.slide.length > 1) {
    slideLine = solidLine(pv.slide.map(p => W(p.x, p.y, surfaceAt(p) + 0.01)), 0xffffff, 0.035); if (slideLine) guides.add(slideLine);
  }
  if (pv.pushPath.length > 1) {
    pushLine = solidLine(pv.pushPath.map(p => W(p.x, p.y, surfaceAt(p) + 0.01)), 0xffc93a, 0.035); if (pushLine) guides.add(pushLine);
  }
  // the flight: one solid arc from the hand to where it lands
  const arc = []; let last = null;
  for (const p of pv.flight) { const w = W(p.x, p.y, p.z); if (last && w.distanceTo(last) < 0.25) continue; arc.push(w); last = w; }
  const tip = pv.flight[pv.flight.length - 1], tw = W(tip.x, tip.y, tip.z);
  if (!last || last.distanceTo(tw) > 0.01) arc.push(tw);
  arcLine = solidLine(arc, 0xffffff, 0.03, 0.85, 0.12); if (arcLine) guides.add(arcLine);
}

// ───────────────────────── Effects
const fx = [];
let shake = 0;
function dust(b, color) {
  for (let i = 0; i < 12; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color, transparent: true, opacity: 0.8, depthWrite: false }));
    const a = Math.random() * Math.PI * 2, v = 0.6 + Math.random() * 1.2;
    s.position.copy(W(b.x, b.y, surf(b) + 0.08)); s.scale.setScalar(0.12); scene.add(s);
    fx.push({ o: s, vel: new THREE.Vector3(Math.cos(a) * v, 0.6 + Math.random() * 0.8, Math.sin(a) * v), life: 0.6 + Math.random() * 0.3, max: 0.9, grow: 0.5, kind: "dust" });
  }
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.26, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, depthWrite: false }));
  flatOnBoard(ring, b); ring.position.y += 0.01; scene.add(ring);
  fx.push({ o: ring, life: 0.45, max: 0.45, kind: "ring" });
}
// Throw effects: a few particles per frame behind your bag in flight. Each trail: colour, texture, size, drift and glow.
const TRAIL_FX = {
  smoke: { n: 1, col: () => new THREE.Color().setHSL(0, 0, 0.75 + Math.random() * 0.2), size: 0.45, rise: 0.4, grow: 1.4, life: 0.9, add: false, op: 0.5 },
  sparkle: { n: 2, col: () => new THREE.Color(Math.random() < 0.5 ? 0xffffff : 0xffe27a), size: 0.22, rise: 0.1, life: 0.5, add: true },
  bubbles: { n: 1, tex: () => fxTex.bubble, col: () => new THREE.Color(0xffffff), size: 0.22, rise: 0.8, life: 1.1, add: false, jitter: 0.35 },
  confetti: { n: 2, col: (o) => new THREE.Color([COL.p[o], COL.gold, "#ffffff", COL.pl[o]][Math.floor(Math.random() * 4)]), size: 0.12, rise: -1.2, life: 0.9, add: false, jitter: 0.3 },
  hearts: { n: 1, tex: () => fxTex.heart, col: () => new THREE.Color().setHSL(0.93 + Math.random() * 0.06, 1, 0.6), size: 0.3, rise: 0.5, life: 0.9, add: false },
  fire: { n: 2, col: () => new THREE.Color().setHSL(0.02 + Math.random() * 0.09, 1, 0.55), size: 0.4, rise: 0.8, grow: 0.4, life: 0.5, add: true },
  ice: { n: 2, tex: () => (Math.random() < 0.4 ? fxTex.star : dotTex), col: () => new THREE.Color().setHSL(0.55, 0.8, 0.75 + Math.random() * 0.2), size: 0.22, rise: -0.3, life: 0.7, add: true },
  stars: { n: 1, tex: () => fxTex.star, col: () => new THREE.Color(Math.random() < 0.5 ? 0xffe27a : 0xffffff), size: 0.3, rise: 0, life: 0.7, add: true, jitter: 0.3 },
  lightning: { n: 2, col: () => new THREE.Color(Math.random() < 0.7 ? 0xbfe6ff : 0xffffff), size: 0.2, rise: 0, life: 0.25, add: true, jitter: 0.5, flicker: true },
  neon: { n: 2, col: (o) => new THREE.Color(COL.pl[o]), size: 0.35, rise: 0, life: 0.6, add: true, jitter: 0.04 },
  rainbow: { n: 2, col: (o, k) => new THREE.Color().setHSL((S.time * 0.8 + k * 0.1) % 1, 1, 0.6), size: 0.4, rise: 0.1, grow: 0.1, life: 0.5, add: true },
  galaxy: { n: 3, tex: () => (Math.random() < 0.3 ? fxTex.star : dotTex), col: () => new THREE.Color().setHSL(0.68 + Math.random() * 0.15, 0.9, 0.55 + Math.random() * 0.3), size: 0.3, rise: 0, life: 0.8, add: true, jitter: 0.3 },
  gold: { n: 1, tex: () => (Math.random() < 0.5 ? fxTex.coin : dotTex), col: () => new THREE.Color(Math.random() < 0.5 ? 0xffffff : 0xffd24a), size: 0.22, rise: -2.5, life: 0.9, add: false, jitter: 0.2 },
  comet: { n: 3, col: (o, k) => new THREE.Color().setHSL(0.08 - k * 0.03, 1, 0.7 - k * 0.12), size: 0.6, rise: 0, grow: -0.6, life: 0.7, add: true, jitter: 0.08 },
};
function trailPuff(pos, kind, owner = 0) {
  const t = TRAIL_FX[kind]; if (!t) return;
  for (let k = 0; k < t.n; k++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t.tex ? t.tex() : dotTex, color: t.col(owner, k), blending: t.add ? THREE.AdditiveBlending : THREE.NormalBlending, transparent: true, depthWrite: false, opacity: t.op ?? 1 }));
    const j = t.jitter ?? 0.1;
    s.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * 2 * j, (Math.random() - 0.5) * 2 * j, (Math.random() - 0.5) * 2 * j));
    s.scale.setScalar(t.size * (0.7 + Math.random() * 0.6)); scene.add(s);
    fx.push({ o: s, vel: new THREE.Vector3((Math.random() - 0.5) * 0.3, t.rise, (Math.random() - 0.5) * 0.3), life: t.life, max: t.life, grow: t.grow ?? 0.1, s0: s.scale.x, op: t.op ?? 1, flicker: !!t.flicker, kind: "trail" });
  }
}
const confettiGeo = new THREE.PlaneGeometry(0.17, 0.095);
function confetti(owner) {
  const cols = [COL.p[owner], COL.gold, "#ffffff", COL.pl[owner], COL.go];
  const n = 160, mesh = new THREE.InstancedMesh(confettiGeo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true }), n);
  const parts = [], col = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = 2 + Math.random() * 5, r = Math.sqrt(Math.random()) * HR * 0.8;
    // out of the hole's mouth in a column that fans out as it rises
    parts.push({ p: W(HOLE.x + Math.cos(a) * r, HOLE.y + Math.sin(a) * r, plane(HOLE.y) - 0.1), v: new THREE.Vector3(Math.cos(a) * v * 0.38, 7 + Math.random() * 8, Math.sin(a) * v * 0.38), r: new THREE.Euler(Math.random() * 6, Math.random() * 6, 0), w: (Math.random() - 0.5) * 18 });
    mesh.setColorAt(i, col.set(cols[i % cols.length]));
  }
  scene.add(mesh);
  fx.push({ o: mesh, parts, life: 2.2, max: 2.2, kind: "confetti" });
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: 0xffd76a, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  glow.position.copy(W(HOLE.x, HOLE.y, plane(HOLE.y) + 0.2)); glow.scale.setScalar(1.6); scene.add(glow);
  fx.push({ o: glow, life: 0.9, max: 0.9, kind: "glow" });
  shake = Math.max(shake, 0.45);
}
// Escalating hole effects as one player's bags pile into the hole in an inning.
const holeHalo = new THREE.Mesh(new THREE.RingGeometry(HR + 0.01, HR + 0.16, 48), new THREE.MeshBasicMaterial({ color: 0xffd76a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
holeHalo.renderOrder = 6; holeHalo.visible = false; scene.add(holeHalo);
let haloLevel = 0;
function setHoleHalo(level) {
  haloLevel = level;
  holeHalo.visible = false; // (no glowing ring around the hole)
  if (level >= 2) { flatOnBoard(holeHalo, HOLE); holeHalo.position.y += 0.006; }
}
function shockwave(color, size = 6) {
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.42, 64), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  flatOnBoard(ring, HOLE); ring.position.y += 0.02; scene.add(ring);
  fx.push({ o: ring, life: 0.7, max: 0.7, kind: "wave", size });
}
const beamTex = canvasTex(32, 256, (c, w, h) => { const g = c.createLinearGradient(0, h, 0, 0); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, w, h); });
function lightBeam(color) {
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(HR * 1.1, HR * 0.9, 14, 32, 1, true), new THREE.MeshBasicMaterial({ map: beamTex, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.copy(W(HOLE.x, HOLE.y, plane(HOLE.y) + 7)); scene.add(beam);
  fx.push({ o: beam, life: 1.8, max: 1.8, kind: "beam" });
  const n = 60, geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), parts = [];
  for (let i = 0; i < n; i++) parts.push({ a: Math.random() * 6.28, r: 0.3 + Math.random() * 0.4, y: Math.random() * 0.5, v: 2 + Math.random() * 3 });
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: dotTex, color, size: 0.35, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  pts.frustumCulled = false; scene.add(pts);
  fx.push({ o: pts, parts, base: W(HOLE.x, HOLE.y, plane(HOLE.y)), life: 1.8, max: 1.8, kind: "spiral" });
}
// Called after a bag lands in the hole: n = how many of this player's bags are in the hole this inning.
function holeStreak(owner, n) {
  setHoleHalo(Math.max(haloLevel, n));
  if (n >= 2) { shockwave(n >= 3 ? 0xff8a1f : 0xffc93a, n >= 3 ? 9 : 6); confetti(owner); }
  if (n >= 3) { lightBeam(n >= 4 ? 0xffffff : 0xffb347); shake = Math.max(shake, 0.6); sfx.cheer(2.4, 0.4); }
}
// 4-BAGGER: a big fireworks show over the board plus the title across the screen.
function fireworkBurst(center, color, n = 140) {
  const geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), vel = [];
  for (let i = 0; i < n; i++) {
    const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u), sp = 6 + Math.random() * 3;
    vel.push(new THREE.Vector3(Math.cos(a) * s * sp, u * sp, Math.sin(a) * s * sp));
    pos[i * 3] = center.x; pos[i * 3 + 1] = center.y; pos[i * 3 + 2] = center.z;
  }
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: dotTex, color, size: 0.9, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  pts.frustumCulled = false; scene.add(pts);
  fx.push({ o: pts, vel, life: 2.0, max: 2.0, kind: "firework" });
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
  flash.position.copy(center); flash.scale.setScalar(4); scene.add(flash);
  fx.push({ o: flash, life: 0.5, max: 0.5, kind: "flash" });
}
function fourBagger(owner) {
  const cols = [COL.p[owner], 0xffc93a, 0xffffff, COL.pl[owner], 0x3ee07a, 0xff2e88];
  for (let k = 0; k < 9; k++) {
    setTimeout(() => {
      const c = new THREE.Vector3(rand(-9, 9), rand(6, 13), -FY - rand(3, 14));
      fireworkBurst(c, new THREE.Color(cols[k % cols.length]));
      sfx.boom();
    }, k * 260);
  }
  shake = 0.8;
  haptic("big");
  const el = $("fourbag");
  el.textContent = "4-BAGGER!";
  el.style.setProperty("--c1", COL.pl[owner]); el.style.setProperty("--c2", COL.p[owner]);
  el.classList.remove("go"); void el.offsetWidth; el.classList.add("go");
}
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
function updateFx(dt) {
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i]; f.life -= dt; const a = Math.max(0, f.life / f.max);
    if (f.kind === "dust") { f.o.position.addScaledVector(f.vel, dt); f.vel.multiplyScalar(Math.pow(0.05, dt)); f.o.scale.setScalar(0.12 + (1 - a) * f.grow); f.o.material.opacity = 0.75 * a; }
    else if (f.kind === "trail") { f.o.position.addScaledVector(f.vel, dt); f.o.scale.setScalar(Math.max(0.01, f.s0 * (1 + (1 - a) * f.grow))); f.o.material.opacity = f.op * a * (f.flicker && Math.random() < 0.4 ? 0.2 : 1); f.o.material.rotation += dt * 2; }
    else if (f.kind === "ring") { const s = 1 + (1 - a) * 2.6; f.o.scale.set(s, s, s); f.o.material.opacity = 0.7 * a; }
    else if (f.kind === "glow") { f.o.scale.setScalar(0.8 + (1 - a) * 3); f.o.material.opacity = a; }
    else if (f.kind === "flash") { f.o.scale.setScalar(4 + (1 - a) * 10); f.o.material.opacity = a; }
    else if (f.kind === "wave") { const sc = 1 + (1 - a) * f.size; f.o.scale.set(sc, sc, sc); f.o.material.opacity = 0.9 * a; }
    else if (f.kind === "beam") { f.o.material.opacity = Math.min(1, a * 2) * (0.75 + 0.25 * Math.sin(S.time * 30)); f.o.scale.set(1 + (1 - a) * 0.6, 1, 1 + (1 - a) * 0.6); }
    else if (f.kind === "spiral") {
      const pos = f.o.geometry.attributes.position;
      f.parts.forEach((q, k) => { q.y += q.v * dt; q.a += dt * 4; pos.array[k * 3] = f.base.x + Math.cos(q.a) * q.r; pos.array[k * 3 + 1] = f.base.y + q.y; pos.array[k * 3 + 2] = f.base.z + Math.sin(q.a) * q.r; });
      pos.needsUpdate = true; f.o.material.opacity = Math.min(1, a * 2);
    }
    else if (f.kind === "firework") {
      const pos = f.o.geometry.attributes.position;
      f.vel.forEach((v, k) => { v.y -= 6 * dt; v.multiplyScalar(Math.pow(0.4, dt)); pos.array[k * 3] += v.x * dt; pos.array[k * 3 + 1] += v.y * dt; pos.array[k * 3 + 2] += v.z * dt; });
      pos.needsUpdate = true; f.o.material.opacity = Math.min(1, a * 1.6); f.o.material.size = 0.9 * (0.5 + a * 0.5);
    }
    else if (f.kind === "confetti") {
      f.parts.forEach((p, k) => {
        p.v.y -= 14 * dt; p.v.multiplyScalar(Math.pow(0.35, dt)); p.p.addScaledVector(p.v, dt);
        if (p.p.y < 0.03) { p.p.y = 0.03; p.v.set(0, 0, 0); }
        p.r.x += p.w * dt; p.r.y += p.w * 0.7 * dt;
        tmpM.compose(p.p, tmpQ.setFromEuler(p.r), one); f.o.setMatrixAt(k, tmpM);
      });
      f.o.instanceMatrix.needsUpdate = true; f.o.material.opacity = Math.min(1, a * 2);
    }
    else updateCelebrationFx(f, dt, a);
    if (f.life <= 0) { scene.remove(f.o); if (f.o.geometry && f.kind !== "confetti") f.o.geometry.dispose(); if (f.o.material) f.o.material.dispose(); fx.splice(i, 1); }
  }
  shake = Math.max(0, shake - dt);
  if (holeHalo.visible) { // the rim glows gold at 2, fiery at 3, cycles rainbow at 4
    if (haloLevel >= 4) holeHalo.material.color.setHSL((S.time * 0.6) % 1, 1, 0.6);
    else holeHalo.material.color.set(haloLevel >= 3 ? 0xff7a1a : 0xffc93a);
    holeHalo.material.opacity = 0.55 + 0.35 * Math.sin(S.time * 6);
  }
}
