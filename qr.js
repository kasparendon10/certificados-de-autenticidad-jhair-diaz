/* =========================================================
   qr.js · Generador de códigos QR sin dependencias ni internet.
   Modo byte (UTF-8), versiones 1 a 10, corrección de errores L / M / Q / H.
   Uso: const q = QR.make("https://sitio.com/certificado.html?id=JD-2026-001", "H"); const svg = QR.svg(q);
   ========================================================= */
const QR = (() => {
  const EPB = [[-1,7,10,15,20,26,18,20,24,30,18],[-1,10,16,26,18,24,16,18,22,22,26],[-1,13,22,18,26,18,24,18,22,20,24],[-1,17,28,22,16,22,28,26,26,24,28]];  // bytes de corrección por bloque
  const NBK = [[-1,1,1,1,1,1,2,2,2,2,4],[-1,1,1,1,2,2,4,4,4,5,5],[-1,1,1,2,2,4,4,6,6,8,8],[-1,1,1,2,4,4,4,5,6,8,8]];                              // número de bloques
  const raw = v => { let r = (16 * v + 128) * v + 64; if (v >= 2) { const a = Math.floor(v / 7) + 2; r -= (25 * a - 10) * a - 55; if (v >= 7) r -= 36; } return r; };
  const dataCw = (v, o) => Math.floor(raw(v) / 8) - EPB[o][v] * NBK[o][v];
  const gfMul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z; };
  const rsDiv = deg => { const r = new Array(deg).fill(0); r[deg - 1] = 1; let root = 1; for (let i = 0; i < deg; i++) { for (let j = 0; j < r.length; j++) { r[j] = gfMul(r[j], root); if (j + 1 < r.length) r[j] ^= r[j + 1]; } root = gfMul(root, 2); } return r; };
  const rsRem = (data, div) => { const r = div.map(() => 0); for (const b of data) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => { r[i] ^= gfMul(c, f); }); } return r; };
  const bit = (x, i) => ((x >>> i) & 1) !== 0;

  function make(text, level = "H") {
    const bytes = Array.from(new TextEncoder().encode(text));
    const o = { L: 0, M: 1, Q: 2, H: 3 }[level], fmt = [1, 0, 3, 2][o];
    let v = 1;
    for (; ; v++) {
      if (v > 10) throw new Error("El texto es demasiado largo para el código QR");
      if (4 + (v <= 9 ? 8 : 16) + bytes.length * 8 <= dataCw(v, o) * 8) break;
    }
    /* 1) datos */
    const bits = [], put = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
    put(4, 4); put(bytes.length, v <= 9 ? 8 : 16); bytes.forEach(b => put(b, 8));
    const cap = dataCw(v, o) * 8;
    put(0, Math.min(4, cap - bits.length)); put(0, (8 - bits.length % 8) % 8);
    for (let pad = 0xEC; bits.length < cap; pad ^= 0xEC ^ 0x11) put(pad, 8);
    const data = []; for (let i = 0; i < bits.length; i += 8) { let b = 0; for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j]; data.push(b); }
    /* 2) corrección de errores e intercalado */
    const nb = NBK[o][v], el = EPB[o][v], rawCw = Math.floor(raw(v) / 8), ns = nb - rawCw % nb, sl = Math.floor(rawCw / nb), div = rsDiv(el), blocks = [];
    for (let i = 0, k = 0; i < nb; i++) {
      const d = data.slice(k, k + sl - el + (i < ns ? 0 : 1)); k += d.length;
      const ecc = rsRem(d, div); if (i < ns) d.push(0); blocks.push(d.concat(ecc));
    }
    const out = [];
    for (let i = 0; i < blocks[0].length; i++) blocks.forEach((b, j) => { if (i !== sl - el || j >= ns) out.push(b[i]); });
    /* 3) matriz */
    const size = v * 4 + 17;
    const m = Array.from({ length: size }, () => new Array(size).fill(false)), fn = Array.from({ length: size }, () => new Array(size).fill(false));
    const set = (x, y, d) => { m[y][x] = d; fn[y][x] = true; };
    for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    const finder = (cx, cy) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)), x = cx + dx, y = cy + dy; if (x >= 0 && x < size && y >= 0 && y < size) set(x, y, d !== 2 && d !== 4); } };
    finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
    const na = v > 1 ? Math.floor(v / 7) + 2 : 0, pos = [];
    if (na) { const step = Math.ceil((v * 4 + 4) / (na * 2 - 2)) * 2; pos.push(6); for (let p = size - 7; pos.length < na; p -= step) pos.splice(1, 0, p); }
    for (let i = 0; i < na; i++) for (let j = 0; j < na; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === na - 1) || (i === na - 1 && j === 0)) continue;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(pos[i] + dx, pos[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
    const drawFormat = mask => {
      const d = (fmt << 3) | mask; let r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      const b = ((d << 10) | r) ^ 0x5412;
      for (let i = 0; i <= 5; i++) set(8, i, bit(b, i));
      set(8, 7, bit(b, 6)); set(8, 8, bit(b, 7)); set(7, 8, bit(b, 8));
      for (let i = 9; i < 15; i++) set(14 - i, 8, bit(b, i));
      for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(b, i));
      for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(b, i));
      set(8, size - 8, true);
    };
    drawFormat(0);
    if (v >= 7) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25); const b = (v << 12) | r; for (let i = 0; i < 18; i++) { const c = bit(b, i), a = size - 11 + i % 3, d = Math.floor(i / 3); set(a, d, c); set(d, a, c); } }
    let n = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) for (let j = 0; j < 2; j++) {
        const x = right - j, up = ((right + 1) & 2) === 0, y = up ? size - 1 - vert : vert;
        if (!fn[y][x] && n < out.length * 8) { m[y][x] = bit(out[n >>> 3], 7 - (n & 7)); n++; }
      }
    }
    /* 4) máscara con menor penalización */
    const MF = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x, y) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
      (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => x * y % 2 + x * y % 3 === 0, (x, y) => (x * y % 2 + x * y % 3) % 2 === 0, (x, y) => ((x + y) % 2 + x * y % 3) % 2 === 0];
    const mask = k => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fn[y][x] && MF[k](x, y)) m[y][x] = !m[y][x]; };
    const P1 = [1,0,1,1,1,0,1,0,0,0,0], P2 = [0,0,0,0,1,0,1,1,1,0,1];
    const pen = () => {
      let s = 0, d = 0;
      const scan = get => { for (let a = 0; a < size; a++) {
        let run = 1;
        for (let b = 1; b < size; b++) { if (get(a, b) === get(a, b - 1)) run++; else { if (run >= 5) s += run - 2; run = 1; } }
        if (run >= 5) s += run - 2;
        for (let b = 0; b + 11 <= size; b++) { let a1 = true, a2 = true; for (let t = 0; t < 11; t++) { const c = get(a, b + t) ? 1 : 0; if (c !== P1[t]) a1 = false; if (c !== P2[t]) a2 = false; } if (a1 || a2) s += 40; }
      } };
      scan((a, b) => m[a][b]); scan((a, b) => m[b][a]);
      for (let y = 0; y < size - 1; y++) for (let x = 0; x < size - 1; x++) { const c = m[y][x]; if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1]) s += 3; }
      for (const r of m) for (const c of r) if (c) d++;
      const t = size * size; return s + (Math.ceil(Math.abs(d * 20 - t * 10) / t) - 1) * 10;
    };
    let best = 0, min = Infinity;
    for (let k = 0; k < 8; k++) { mask(k); drawFormat(k); const p = pen(); if (p < min) { min = p; best = k; } mask(k); }
    mask(best); drawFormat(best);
    return { size, version: v, level, modules: m };
  }

  /* Convierte la matriz en un SVG (margen de 4 módulos, el mínimo que exige el estándar) */
  function svg(q, { margin = 4, dark = "#1E1C1A", light = "#FFFFFF" } = {}) {
    const n = q.size + margin * 2; let p = "";
    for (let y = 0; y < q.size; y++) { let x = 0; while (x < q.size) { if (q.modules[y][x]) { let w = 1; while (x + w < q.size && q.modules[y][x + w]) w++; p += `M${x + margin} ${y + margin}h${w}v1h-${w}z`; x += w; } else x++; } }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><rect width="${n}" height="${n}" fill="${light}"/><path d="${p}" fill="${dark}"/></svg>`;
  }
  return { make, svg };
})();
if (typeof module !== "undefined") module.exports = QR;