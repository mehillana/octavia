// Textures procedimentals del barri: tot es dibuixa en un canvas, cap imatge externa.
import * as THREE from 'three';

function llavor(s) { let x = s | 0 || 1; return () => ((x = (x * 16807) % 2147483647) / 2147483647); }

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }

function soroll(ctx, w, h, quant, alfa, r) {
  const img = ctx.getImageData(0, 0, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (r() - 0.5) * quant;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
}

function tex(c, repetir = true, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (repetir) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Mapa de normals a partir d'un mapa d'alçades en escala de grisos
function normals(c, forca = 2.5) {
  const w = c.width, h = c.height, src = c.getContext('2d').getImageData(0, 0, w, h).data;
  const [n, nx] = canvas(w, h), out = nx.createImageData(w, h), d = out.data;
  const H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * forca, dy = (H(x, y + 1) - H(x, y - 1)) * forca;
    const l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    d[i] = (-dx / l * 0.5 + 0.5) * 255; d[i + 1] = (dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  nx.putImageData(out, 0, 0);
  return tex(n, true, false);
}

// ---------- Façana: 1 tram (3 m) x 1 planta (3,2 m) ----------
export const COLORS_FACANA = ['#e8dcc4', '#dcbf92', '#efe9dd', '#e2c2ad', '#e9d9a6', '#cfc8bb', '#d8a77f', '#f1ede4'];
const PERSIANES = ['#3f5a3a', '#6b4a2e', '#7d7f78', '#e9e4d8', '#2f4f5a', '#8a3b2e'];

function dibuixaFacana(ctx, S, paret, persiana, alcades, r) {
  ctx.fillStyle = paret; ctx.fillRect(0, 0, S, S);
  if (!alcades) soroll(ctx, S, S, 14, 1, r);
  // línia de forjat
  ctx.fillStyle = alcades ? '#9a9a9a' : 'rgba(0,0,0,0.10)'; ctx.fillRect(0, S * 0.02, S, S * 0.025);
  const fx = S * 0.30, fw = S * 0.40, fy = S * 0.16, fh = S * 0.70;
  // persianes laterals (mig obertes)
  ctx.fillStyle = alcades ? '#c8c8c8' : persiana;
  ctx.fillRect(fx - S * 0.13, fy, S * 0.12, fh); ctx.fillRect(fx + fw + S * 0.01, fy, S * 0.12, fh);
  if (!alcades) { ctx.fillStyle = 'rgba(0,0,0,0.18)'; for (let y = fy; y < fy + fh; y += S * 0.025) { ctx.fillRect(fx - S * 0.13, y, S * 0.12, S * 0.008); ctx.fillRect(fx + fw + S * 0.01, y, S * 0.12, S * 0.008); } }
  // marc i vidre
  ctx.fillStyle = alcades ? '#202020' : '#f3efe6'; ctx.fillRect(fx - S * 0.015, fy - S * 0.015, fw + S * 0.03, fh + S * 0.015);
  if (alcades) { ctx.fillStyle = '#000'; ctx.fillRect(fx, fy, fw, fh); }
  else {
    const g = ctx.createLinearGradient(fx, fy, fx + fw, fy + fh);
    g.addColorStop(0, '#5d6d78'); g.addColorStop(0.5, '#2c3840'); g.addColorStop(1, '#46525a');
    ctx.fillStyle = g; ctx.fillRect(fx, fy, fw, fh);
    ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(fx + fw * 0.08, fy + fh * 0.05, fw * 0.12, fh * 0.6);
    // cortina
    if (r() < 0.6) { ctx.fillStyle = 'rgba(240,230,210,0.55)'; ctx.fillRect(fx, fy, fw * (0.3 + r() * 0.4), fh); }
    ctx.fillStyle = '#efeae0'; ctx.fillRect(fx + fw / 2 - S * 0.008, fy, S * 0.016, fh);
  }
  // balcó: llosa i barana de ferro
  ctx.fillStyle = alcades ? '#ffffff' : 'rgba(0,0,0,0.25)'; ctx.fillRect(fx - S * 0.10, fy + fh - S * 0.01, fw + S * 0.20, S * 0.045);
  ctx.strokeStyle = alcades ? '#e0e0e0' : '#1d1d1d'; ctx.lineWidth = S * 0.008;
  const by = fy + fh * 0.58;
  ctx.beginPath(); ctx.moveTo(fx - S * 0.09, by); ctx.lineTo(fx + fw + S * 0.09, by); ctx.stroke();
  for (let x = fx - S * 0.09; x <= fx + fw + S * 0.09; x += S * 0.03) { ctx.beginPath(); ctx.moveTo(x, by); ctx.lineTo(x, fy + fh); ctx.stroke(); }
}

export function texturesFacana() {
  const S = 256, r = llavor(7);
  const [hc, hx] = canvas(S, S); dibuixaFacana(hx, S, '#7a7a7a', '#000', true, r);
  const normal = normals(hc, 3);
  const mats = COLORS_FACANA.map((c, i) => {
    const [cv, cx] = canvas(S, S); dibuixaFacana(cx, S, c, PERSIANES[i % PERSIANES.length], false, llavor(i + 3));
    return { map: tex(cv), normalMap: normal };
  });
  return mats;
}

// ---------- Planta baixa: atles de 4 variants (botiga, porta, garatge, paret) ----------
export function texturaPlantaBaixa() {
  const W = 1024, H = 320, r = llavor(11);
  const [c, x] = canvas(W, H);
  const v = W / 4;
  for (let i = 0; i < 4; i++) {
    const o = i * v;
    x.fillStyle = ['#d9cfbf', '#cbbfa8', '#bdb4a6', '#d6c7b0'][i]; x.fillRect(o, 0, v, H);
    x.fillStyle = 'rgba(0,0,0,0.08)'; x.fillRect(o, H * 0.9, v, H * 0.1); // sòcol
    if (i === 0) { // aparador
      x.fillStyle = '#2b2b2b'; x.fillRect(o + v * 0.06, H * 0.18, v * 0.88, H * 0.72);
      const g = x.createLinearGradient(o, H * 0.2, o + v, H * 0.9); g.addColorStop(0, '#7a8e98'); g.addColorStop(1, '#30393f');
      x.fillStyle = g; x.fillRect(o + v * 0.09, H * 0.22, v * 0.82, H * 0.66);
      x.fillStyle = 'rgba(255,240,200,0.35)'; x.fillRect(o + v * 0.12, H * 0.55, v * 0.76, H * 0.3);
      x.fillStyle = 'rgba(255,255,255,0.12)'; x.fillRect(o + v * 0.15, H * 0.24, v * 0.08, H * 0.5);
    } else if (i === 1) { // portal
      x.fillStyle = '#5a3d27'; x.fillRect(o + v * 0.3, H * 0.2, v * 0.4, H * 0.72);
      x.fillStyle = '#3d2817'; x.fillRect(o + v * 0.33, H * 0.24, v * 0.15, H * 0.64); x.fillRect(o + v * 0.52, H * 0.24, v * 0.15, H * 0.64);
      x.fillStyle = '#c9a54a'; x.fillRect(o + v * 0.47, H * 0.55, v * 0.02, H * 0.05);
    } else if (i === 2) { // persiana de garatge
      x.fillStyle = '#8c8c86'; x.fillRect(o + v * 0.1, H * 0.2, v * 0.8, H * 0.72);
      x.fillStyle = 'rgba(0,0,0,0.25)'; for (let y = H * 0.22; y < H * 0.92; y += H * 0.035) x.fillRect(o + v * 0.1, y, v * 0.8, H * 0.006);
      x.fillStyle = 'rgba(30,30,30,0.5)'; x.font = `${H * 0.09}px sans-serif`; x.fillText('GUAL', o + v * 0.4, H * 0.5);
    } else { // paret amb finestreta
      x.fillStyle = '#4e5a61'; x.fillRect(o + v * 0.35, H * 0.3, v * 0.3, H * 0.3);
      x.strokeStyle = '#222'; x.lineWidth = 3; for (let k = 0; k < 6; k++) { x.beginPath(); x.moveTo(o + v * (0.37 + k * 0.05), H * 0.3); x.lineTo(o + v * (0.37 + k * 0.05), H * 0.6); x.stroke(); }
    }
  }
  soroll(x, W, H, 12, 1, r);
  const t = tex(c, false); t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

// ---------- Pedra del Monestir ----------
export function texturaPedra() {
  const S = 512, r = llavor(21);
  const [c, x] = canvas(S, S), [hc, hx] = canvas(S, S);
  x.fillStyle = '#b79f78'; x.fillRect(0, 0, S, S); hx.fillStyle = '#000'; hx.fillRect(0, 0, S, S);
  const fila = S / 8;
  for (let j = 0; j < 8; j++) {
    let px = -r() * 60;
    while (px < S) {
      const w = 50 + r() * 70, to = 150 + r() * 50;
      x.fillStyle = `rgb(${to + 20},${to},${to - 35})`; x.fillRect(px + 2, j * fila + 2, w - 4, fila - 4);
      hx.fillStyle = '#bbb'; hx.fillRect(px + 3, j * fila + 3, w - 6, fila - 6);
      px += w;
    }
  }
  soroll(x, S, S, 30, 1, r); soroll(hx, S, S, 40, 1, r);
  return { map: tex(c), normalMap: normals(hc, 4) };
}

// ---------- Paviment: panot (vorera), asfalt, llambordes, sauló, gespa, terrat, teula ----------
export function texturaPanot() {
  const S = 256, r = llavor(31);
  const [c, x] = canvas(S, S), [hc, hx] = canvas(S, S);
  x.fillStyle = '#b8b2a8'; x.fillRect(0, 0, S, S); hx.fillStyle = '#888'; hx.fillRect(0, 0, S, S);
  const n = 4, m = S / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    x.strokeStyle = '#8f8a82'; x.lineWidth = 2; x.strokeRect(i * m, j * m, m, m);
    hx.strokeStyle = '#000'; hx.lineWidth = 3; hx.strokeRect(i * m, j * m, m, m);
    // la flor de Barcelona, simplificada
    const cx = i * m + m / 2, cy = j * m + m / 2;
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2;
      hx.fillStyle = '#555'; hx.beginPath(); hx.ellipse(cx + Math.cos(a) * m * 0.2, cy + Math.sin(a) * m * 0.2, m * 0.13, m * 0.07, a, 0, Math.PI * 2); hx.fill();
      x.fillStyle = 'rgba(0,0,0,0.07)'; x.beginPath(); x.ellipse(cx + Math.cos(a) * m * 0.2, cy + Math.sin(a) * m * 0.2, m * 0.13, m * 0.07, a, 0, Math.PI * 2); x.fill();
    }
  }
  soroll(x, S, S, 18, 1, r);
  return { map: tex(c), normalMap: normals(hc, 2) };
}

export function texturaAsfalt(linia) {
  const W = 256, H = 256, r = llavor(41);
  const [c, x] = canvas(W, H);
  x.fillStyle = '#3d3d3f'; x.fillRect(0, 0, W, H);
  soroll(x, W, H, 34, 1, r);
  for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(${r() < 0.5 ? 255 : 0},${r() < 0.5 ? 255 : 0},${r() < 0.5 ? 255 : 0},0.06)`; x.fillRect(r() * W, r() * H, 2, 2); }
  // vora (rigola) als dos costats: v = 0 i v = 1
  x.fillStyle = '#9b958b'; x.fillRect(0, 0, W, H * 0.04); x.fillRect(0, H * 0.96, W, H * 0.04);
  x.fillStyle = '#5a5855'; x.fillRect(0, H * 0.04, W, H * 0.03); x.fillRect(0, H * 0.93, W, H * 0.03);
  if (linia) { x.fillStyle = '#e8e4d8'; x.fillRect(0, H * 0.49, W * 0.55, H * 0.02); }
  return tex(c);
}

export function texturaLlambordes() {
  const S = 256, r = llavor(51);
  const [c, x] = canvas(S, S), [hc, hx] = canvas(S, S);
  x.fillStyle = '#7d766c'; x.fillRect(0, 0, S, S); hx.fillStyle = '#000'; hx.fillRect(0, 0, S, S);
  const fw = S / 8, fh = S / 12;
  for (let j = 0; j < 12; j++) for (let i = -1; i < 9; i++) {
    const ox = (j % 2) * fw / 2, t = 120 + r() * 50;
    x.fillStyle = `rgb(${t + 10},${t + 4},${t - 8})`; x.fillRect(i * fw + ox + 1, j * fh + 1, fw - 2, fh - 2);
    hx.fillStyle = '#aaa'; hx.fillRect(i * fw + ox + 2, j * fh + 2, fw - 4, fh - 4);
  }
  soroll(x, S, S, 20, 1, r);
  return { map: tex(c), normalMap: normals(hc, 3) };
}

export function texturaGespa() {
  const S = 256, r = llavor(61);
  const [c, x] = canvas(S, S);
  x.fillStyle = '#5d7a3a'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 9000; i++) { const g = 90 + r() * 70; x.fillStyle = `rgba(${g * 0.55},${g},${g * 0.35},0.5)`; x.fillRect(r() * S, r() * S, 1, 2 + r() * 3); }
  return tex(c);
}

export function texturaSaulo() {
  const S = 256, r = llavor(71);
  const [c, x] = canvas(S, S);
  x.fillStyle = '#c4ad86'; x.fillRect(0, 0, S, S);
  soroll(x, S, S, 40, 1, r);
  return tex(c);
}

export function texturaTerrat(teula) {
  const S = 256, r = llavor(teula ? 81 : 91);
  const [c, x] = canvas(S, S);
  if (teula) {
    x.fillStyle = '#a5583a'; x.fillRect(0, 0, S, S);
    for (let j = 0; j < 16; j++) { x.fillStyle = 'rgba(0,0,0,0.22)'; x.fillRect(0, j * 16, S, 3); for (let i = 0; i < 16; i++) { x.fillStyle = `rgba(255,${150 + r() * 60},${100 + r() * 40},0.12)`; x.fillRect(i * 16 + (j % 2) * 8, j * 16 + 3, 14, 13); } }
  } else { x.fillStyle = '#a9a39a'; x.fillRect(0, 0, S, S); soroll(x, S, S, 36, 1, r); }
  return tex(c);
}

export function texturaEscorça() {
  const S = 128, r = llavor(101);
  const [c, x] = canvas(S, S);
  x.fillStyle = '#8a8270'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 40; i++) { x.fillStyle = r() < 0.5 ? 'rgba(220,215,190,0.5)' : 'rgba(90,85,70,0.5)'; x.beginPath(); x.ellipse(r() * S, r() * S, 6 + r() * 14, 4 + r() * 10, r() * 3, 0, Math.PI * 2); x.fill(); }
  return tex(c);
}

export function texturaFulles() {
  const S = 256, r = llavor(111);
  const [c, x] = canvas(S, S);
  x.fillStyle = '#4c6a2e'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 1600; i++) { const g = 70 + r() * 90; x.fillStyle = `rgba(${g * 0.6},${g},${g * 0.35},0.8)`; x.beginPath(); x.ellipse(r() * S, r() * S, 3 + r() * 4, 2 + r() * 2, r() * 3, 0, Math.PI * 2); x.fill(); }
  return tex(c);
}

// ---------- Rètols de botiga ----------
const cacheRetol = new Map();
export function texturaRetol(text, tipus, nom) {
  const k = text + tipus + (nom || '');
  if (cacheRetol.has(k)) return cacheRetol.get(k);
  const [c, x] = canvas(512, 96);
  const fons = { 'Farmàcia': '#0f7a3a', 'Forn': '#7a3b16', 'Pastisseria': '#a3486b', 'Gelateria': '#2e8fb3', 'Bar': '#2b2b2b', 'Restaurant': '#5a1f1f', 'Cafè': '#3e2a1e', 'Supermercat': '#c8102e', 'Museu': '#3b3430', 'Galeria': '#3b3430', 'Llibreria': '#24423a' }[text] || ['#1f3550', '#3a2a4a', '#2f3b2a', '#4a2f22', '#20343a'][(nom || text).length % 5];
  x.fillStyle = fons; x.fillRect(0, 0, 512, 96);
  x.strokeStyle = 'rgba(255,255,255,0.5)'; x.lineWidth = 4; x.strokeRect(8, 8, 496, 80);
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  if (nom) {
    let mida = 46; x.font = `700 ${mida}px "Mona Sans", system-ui, sans-serif`;
    while (x.measureText(nom).width > 470 && mida > 20) { mida -= 2; x.font = `700 ${mida}px "Mona Sans", system-ui, sans-serif`; }
    x.fillText(nom, 256, 40);
    x.font = '500 18px "Mona Sans", system-ui, sans-serif'; x.globalAlpha = 0.8; x.fillText(text.toUpperCase(), 256, 76); x.globalAlpha = 1;
  } else {
    x.font = '600 52px "Mona Sans", system-ui, sans-serif'; x.fillText(text.toUpperCase(), 256, 50);
  }
  const t = tex(c, false); cacheRetol.set(k, t); return t;
}

export function texturaCreuFarmacia() {
  const [c, x] = canvas(128, 128);
  x.fillStyle = '#0a0a0a'; x.fillRect(0, 0, 128, 128);
  x.fillStyle = '#19d26a'; x.fillRect(44, 12, 40, 104); x.fillRect(12, 44, 104, 40);
  return tex(c, false);
}
