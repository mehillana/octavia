// Edificis realistes del centre de Sant Cugat, a partir de fotos de referència:
//  · nucli antic: 2-4 plantes, estuc de colors càlids, marcs de pedra, persianes de fusta,
//    balcons de ferro i ràfecs de teula;
//  · blocs: 4-6 plantes, balcons correguts d'obra, cornisa i ampit al terrat;
//  · mitgeres sense finestres, sòcol de pedra i una mica d'ombra a peu de carrer.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const PB = 3.8, PIS = 3.2;
const PX = 85;                       // píxels per metre a les textures de façana
const TW = Math.round(3 * PX), TH = Math.round(PIS * PX);
const NV = 5;                        // variants per atles: 0-3 obertures, 4 paret llisa

const COLORS = {
  antic: ['#e8c48a', '#e0a07c', '#f0e0bc', '#efe7d8', '#e6b961', '#d8957a', '#cdb28a', '#e9d29a', '#f2d9b0', '#d7a868', '#ecdcc8', '#c98f6a'],
  bloc: ['#efebe3', '#e0d1b8', '#c7b393', '#b46f55', '#e5c387', '#d3cbbf', '#aaa498', '#e8dccb', '#c98d6b', '#f1e6cf'],
};
const PERSIANES = ['#6b4a2e', '#7a5634', '#5b3e27', '#8c6a46', '#3f5a3a', '#e9e4d8', '#9a9a92'];

function llavor(s) { let x = (s | 0) || 1; return () => ((x = (x * 16807) % 2147483647) / 2147483647); }
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function area(p) { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; }

// ---------- textures: atles de façana (color, màscara de color de paret, alçades → normals) ----------
function atles(estil) {
  const W = TW * NV, H = TH, r = llavor(estil === 'antic' ? 5 : 9);
  const [c, x] = canvas(W, H), [m, mx] = canvas(W, H), [a, ax] = canvas(W, H);
  // paret: blanc lleugerament irregular (es tenyeix amb el color de cada edifici)
  x.fillStyle = '#f4f1ea'; x.fillRect(0, 0, W, H);
  const img = x.getImageData(0, 0, W, H);
  for (let i = 0; i < img.data.length; i += 4) { const n = (r() - 0.5) * 16; img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n; }
  x.putImageData(img, 0, 0);
  mx.fillStyle = '#fff'; mx.fillRect(0, 0, W, H);
  ax.fillStyle = '#808080'; ax.fillRect(0, 0, W, H);
  const rect = (ctx, col, X, Y, w, h) => { ctx.fillStyle = col; ctx.fillRect(X, Y, w, h); };
  // y en metres des de baix de la planta → píxels des de dalt
  const Y = (m) => H - m * PX;
  for (let v = 0; v < NV; v++) {
    const o = v * TW, cx = o + TW / 2;
    if (v === 4) continue;
    const pers = PERSIANES[v % PERSIANES.length];
    if (estil === 'antic') {
      const porta = v === 2;
      const w = (v === 3 ? 0.75 : 1.0) * PX, h = (porta ? 2.35 : 1.55) * PX, y0 = porta ? 0.08 : 0.95;
      const X0 = cx - w / 2, Yb = Y(y0), Yt = Yb - h, marc = 0.14 * PX;
      // marc de pedra (no es tenyeix) i ampit
      rect(x, '#cdb58e', X0 - marc, Yt - marc, w + 2 * marc, h + marc * (porta ? 1 : 2.2));
      rect(mx, '#000', X0 - marc, Yt - marc, w + 2 * marc, h + marc * (porta ? 1 : 2.2));
      rect(ax, '#b0b0b0', X0 - marc, Yt - marc, w + 2 * marc, h + marc * (porta ? 1 : 2.2));
      // forat: vidre fosc, cortina i persiana enrotllable de fusta
      rect(x, '#2b2f33', X0, Yt, w, h); rect(ax, '#303030', X0, Yt, w, h);
      rect(x, 'rgba(235,228,210,0.55)', X0 + w * 0.08, Yt + h * 0.15, w * 0.35, h * 0.8);
      const baixa = v === 1 ? 0.95 : v === 3 ? 0.55 : 0.4;
      rect(x, pers, X0, Yt, w, h * baixa);
      for (let k = Yt; k < Yt + h * baixa; k += 0.07 * PX) rect(x, 'rgba(0,0,0,0.18)', X0, k, w, 1.5);
      rect(ax, '#5a5a5a', X0, Yt, w, h * baixa);
      // muntant central
      if (v !== 1) { rect(x, '#e8e2d4', cx - 2, Yt + h * baixa, 4, h * (1 - baixa)); }
    } else {
      const porta = v === 1 || v === 3;
      const w = (porta ? 1.7 : 1.35) * PX, h = (porta ? 2.3 : 1.35) * PX, y0 = porta ? 0.05 : 1.0;
      const X0 = cx - w / 2, Yb = Y(y0), Yt = Yb - h;
      rect(x, '#d9d7d2', X0 - 5, Yt - 5, w + 10, h + 10); rect(mx, '#000', X0 - 5, Yt - 5, w + 10, h + 10);
      rect(x, '#30363b', X0, Yt, w, h); rect(ax, '#2a2a2a', X0, Yt, w, h);
      const g = x.createLinearGradient(X0, Yt, X0 + w, Yb); g.addColorStop(0, 'rgba(170,190,205,0.45)'); g.addColorStop(1, 'rgba(40,50,60,0.1)');
      x.fillStyle = g; x.fillRect(X0, Yt, w, h);
      const baixa = v === 2 ? 0.9 : v === 3 ? 0.5 : 0.22;
      rect(x, v === 2 ? '#8f918c' : '#a7a9a4', X0, Yt, w, h * baixa);
      for (let k = Yt; k < Yt + h * baixa; k += 0.05 * PX) rect(x, 'rgba(0,0,0,0.15)', X0, k, w, 1);
      rect(ax, '#4a4a4a', X0, Yt, w, h * baixa);
      rect(x, '#d9d7d2', cx - 3, Yt + h * baixa, 6, h * (1 - baixa));
      if (!porta) rect(x, '#c9c6bf', X0 - 8, Yb, w + 16, 6);
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const tm = new THREE.CanvasTexture(m); tm.anisotropy = 8;
  // normals a partir d'alçades
  const src = ax.getImageData(0, 0, W, H).data, [n, nx] = canvas(W, H), out = nx.createImageData(W, H);
  const Hh = (X, Yy) => src[(Math.min(H - 1, Math.max(0, Yy)) * W + Math.min(W - 1, Math.max(0, X))) * 4] / 255;
  for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) {
    const dx = (Hh(xx + 1, yy) - Hh(xx - 1, yy)) * 3, dy = (Hh(xx, yy + 1) - Hh(xx, yy - 1)) * 3, l = Math.hypot(dx, dy, 1), i = (yy * W + xx) * 4;
    out.data[i] = (-dx / l * 0.5 + 0.5) * 255; out.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; out.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; out.data[i + 3] = 255;
  }
  nx.putImageData(out, 0, 0);
  const tn = new THREE.CanvasTexture(n); tn.anisotropy = 8;
  return { map: t, mascara: tm, normal: tn };
}

// Material que tenyeix la paret amb l'atribut «tint» i enfosqueix una mica a peu de carrer
function materialFacana(tx, opts = {}) {
  const mat = new THREE.MeshStandardMaterial({ map: tx.map, normalMap: tx.normal, roughness: 0.88, ...opts });
  mat.normalScale.set(0.9, 0.9);
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.mascara = { value: tx.mascara };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 tint;\nvarying vec3 vTint;\nvarying float vAlt;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTint = tint;\nvAlt = position.y;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D mascara;\nvarying vec3 vTint;\nvarying float vAlt;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        float msk = texture2D(mascara, vMapUv).r;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vTint, msk);
        diffuseColor.rgb *= mix(0.74, 1.0, smoothstep(0.0, 2.4, vAlt));`);
  };
  return mat;
}
function materialTenyit(opts) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.9, ...opts });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 tint;\nvarying vec3 vTint;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTint = tint;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTint;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vTint;');
  };
  return mat;
}

function texturaEstuc() {
  const S = 256, r = llavor(31), [c, x] = canvas(S, S);
  x.fillStyle = '#f2efe8'; x.fillRect(0, 0, S, S);
  const img = x.getImageData(0, 0, S, S);
  for (let i = 0; i < img.data.length; i += 4) { const n = (r() - 0.5) * 14; img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n; }
  x.putImageData(img, 0, 0);
  for (let k = 0; k < 60; k++) { x.fillStyle = `rgba(90,80,60,${r() * 0.018})`; x.beginPath(); x.arc(r() * S, r() * S, 10 + r() * 40, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// ---------- constructor de geometria ----------
class Malla {
  constructor() { this.pos = []; this.uv = []; this.tint = []; this.idx = []; }
  quad(a, b, c, d, uvs, t) { // a,b,c,d: [x,y,z] en ordre antihorari vist des de fora
    const n = this.pos.length / 3;
    this.pos.push(...a, ...b, ...c, ...d);
    this.uv.push(...uvs);
    for (let i = 0; i < 4; i++) this.tint.push(t[0], t[1], t[2]);
    this.idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  // capsa orientada: centre (x,y,z), mides (llarg al llarg de d, alt, fons al llarg de nrm)
  capsa(cx, cy, cz, dx, dz, nx, nz, llarg, alt, fons, t) {
    const hl = llarg / 2, hf = fons / 2;
    const P = (s, u, f) => [cx + dx * s * hl + nx * f * hf, cy + u * alt, cz + dz * s * hl + nz * f * hf];
    const Q = (a, b, c, d, w, h) => this.quad(a, b, c, d, [0, 0, w, 0, w, h, 0, h], t);
    Q(P(-1, 0, 1), P(1, 0, 1), P(1, 1, 1), P(-1, 1, 1), llarg, alt);      // davant
    Q(P(1, 0, -1), P(-1, 0, -1), P(-1, 1, -1), P(1, 1, -1), llarg, alt);  // darrere
    Q(P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1), llarg, fons);   // dalt
    Q(P(-1, 0, -1), P(1, 0, -1), P(1, 0, 1), P(-1, 0, 1), llarg, fons);   // baix
    Q(P(-1, 0, -1), P(-1, 0, 1), P(-1, 1, 1), P(-1, 1, -1), fons, alt);   // costat
    Q(P(1, 0, 1), P(1, 0, -1), P(1, 1, -1), P(1, 1, 1), fons, alt);       // costat
  }
  geometria() {
    if (!this.idx.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('tint', new THREE.Float32BufferAttribute(this.tint, 3));
    g.setIndex(this.idx); g.computeVertexNormals();
    return g;
  }
}

// Detecta les parets que toquen una altra casa (mitgeres): no tenen finestres
function graellaArestes(blocs) {
  const G = new Map(), C = 8;
  const clau = (x, z) => `${Math.floor(x / C)},${Math.floor(z / C)}`;
  blocs.forEach((b, bi) => b.p.forEach((a, i) => {
    const c = b.p[(i + 1) % b.p.length];
    const k = clau((a[0] + c[0]) / 2, (a[1] + c[1]) / 2);
    if (!G.has(k)) G.set(k, []);
    G.get(k).push({ a, c, bi });
  }));
  return (x, z, bi) => {
    const cx = Math.floor(x / C), cz = Math.floor(z / C);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      for (const e of G.get(`${cx + i},${cz + j}`) || []) {
        if (e.bi === bi) continue;
        const dx = e.c[0] - e.a[0], dz = e.c[1] - e.a[1], l2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - e.a[0]) * dx + (z - e.a[1]) * dz) / l2));
        if (Math.hypot(x - e.a[0] - dx * t, z - e.a[1] - dz * t) < 0.8) return blocs[e.bi];
      }
    }
    return null;
  };
}

const hex = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };

export function construeixEdificis(blocs, { grup, col, materials, tPlantaBaixa }) {
  const ATL = { antic: atles('antic'), bloc: atles('bloc') };
  const M = {
    antic: new Malla(), bloc: new Malla(), pb: new Malla(), socol: new Malla(), teula: new Malla(), terrat: new Malla(),
    cornisa: new Malla(), ferro: new Malla(), balcoBloc: new Malla(), pedra: new Malla(), llisa: new Malla(),
  };
  const veiDe = graellaArestes(blocs);
  const sortida = [];
  blocs.forEach((b, bi) => {
    const p = b.p, a = area(p);
    if (Math.abs(a) < 4) return;
    const cx = p.reduce((s, q) => s + q[0], 0) / p.length, cz = p.reduce((s, q) => s + q[1], 0) / p.length;
    sortida.push({ p, h: b.h, cx, cz, n: b.n });
    if (!b.part) col.afegeixPoligon(p);
    const r = llavor(b.s * 7 + 3);
    const ccw = a > 0;
    const estil = b.k;
    const tint = estil === 'pedra' ? [1, 1, 1] : hex(COLORS[estil][Math.floor(r() * COLORS[estil].length)]);
    const tintFosc = tint.map((v) => v * 0.86);
    const h = b.h;
    const balcoCorregut = estil === 'bloc' && r() < 0.55;
    const ambBalcons = estil === 'antic' && r() < 0.75;

    for (let i = 0; i < p.length; i++) {
      let A = p[i], B = p[(i + 1) % p.length];
      if (ccw) [A, B] = [B, A];
      const l = Math.hypot(B[0] - A[0], B[1] - A[1]); if (l < 0.3) continue;
      const dx = (B[0] - A[0]) / l, dz = (B[1] - A[1]) / l, nx = -dz, nz = dx; // normal cap a fora
      const mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2;
      const vei = b.part ? null : veiDe(mx, mz, bi);
      const P = (t, y) => [A[0] + dx * t, y, A[1] + dz * t];

      if (estil === 'pedra') {
        M.pedra.quad(P(0, 0), P(l, 0), P(l, h), P(0, h), [0, 0, l / 2.4, 0, l / 2.4, h / 2.4, 0, h / 2.4], tint);
        continue;
      }
      // tros de paret que queda per sobre del veí (si n'hi ha) es tracta com a mitgera
      const hVei = vei ? Math.min(h, vei.h) : 0;
      const malla = M[estil];
      if (vei) {
        // mitgera: paret llisa, una mica més fosca
        M.llisa.quad(P(0, 0), P(l, 0), P(l, h), P(0, h), [0, 0, l / 4, 0, l / 4, h / 4, 0, h / 4], tintFosc);
        continue;
      }
      // pilastra o baixant a cada extrem: marca on comença i acaba cada casa
      for (const t of [0.18, l - 0.18]) {
        const c = P(t, 0);
        M.cornisa.capsa(c[0] + nx * 0.05, 0.55, c[2] + nz * 0.05, dx, dz, nx, nz, 0.36, h - 0.6, 0.1, tint.map((v) => v * 0.88));
      }
      const n = Math.max(1, Math.round(l / 3)), bw = l / n;
      const pisos = Math.max(0, Math.round((h - PB) / PIS));
      // planta baixa
      for (let k = 0; k < n; k++) {
        const v = Math.floor(r() * 4), t0 = k * bw, t1 = (k + 1) * bw;
        M.pb.quad(P(t0, 0), P(t1, 0), P(t1, PB), P(t0, PB), [v / 4 + 0.002, 0, (v + 1) / 4 - 0.002, 0, (v + 1) / 4 - 0.002, 1, v / 4 + 0.002, 1], tint);
      }
      // sòcol de pedra
      M.socol.capsa(mx + nx * 0.04, 0, mz + nz * 0.04, dx, dz, nx, nz, l + 0.02, 0.55, 0.1, [1, 1, 1]);
      // pisos: un quad per finestra
      for (let f = 0; f < pisos; f++) {
        const y0 = PB + f * PIS, y1 = f === pisos - 1 ? h : y0 + PIS;
        for (let k = 0; k < n; k++) {
          const t0 = k * bw, t1 = (k + 1) * bw;
          let v;
          if (l < 1.6) { M.llisa.quad(P(t0, y0), P(t1, y0), P(t1, y1), P(t0, y1), [t0 / 4, y0 / 4, t1 / 4, y0 / 4, t1 / 4, y1 / 4, t0 / 4, y1 / 4], tint); continue; }
          else if (estil === 'antic') v = (ambBalcons && f === 0 && r() < 0.7) || (ambBalcons && f === 1 && r() < 0.25) ? 2 : [0, 0, 1, 3][Math.floor(r() * 4)];
          else v = balcoCorregut ? (r() < 0.6 ? 1 : 3) : [0, 0, 2, 1][Math.floor(r() * 4)];
          const u0 = v / NV + 0.001, u1 = (v + 1) / NV - 0.001, vv = (y1 - y0) / PIS;
          malla.quad(P(t0, y0), P(t1, y0), P(t1, y1), P(t0, y1), [u0, 0, u1, 0, u1, vv, u0, vv], tint);
          // balcó de ferro (nucli antic)
          if (estil === 'antic' && v === 2) {
            const c = P((t0 + t1) / 2, y0);
            M.cornisa.capsa(c[0] + nx * 0.25, y0, c[2] + nz * 0.25, dx, dz, nx, nz, 1.35, 0.12, 0.5, [0.92, 0.9, 0.86]);
            M.ferro.capsa(c[0] + nx * 0.48, y0 + 0.12, c[2] + nz * 0.48, dx, dz, nx, nz, 1.35, 0.95, 0.03, [1, 1, 1]);
            M.ferro.capsa(c[0] + nx * 0.48, y0 + 1.05, c[2] + nz * 0.48, dx, dz, nx, nz, 1.4, 0.04, 0.07, [1, 1, 1]);
          }
        }
        // balcó corregut d'obra (blocs)
        if (balcoCorregut && l > 4) {
          M.balcoBloc.capsa(mx + nx * 0.5, y0, mz + nz * 0.5, dx, dz, nx, nz, l - 0.4, 0.18, 1.0, tint);
          M.balcoBloc.capsa(mx + nx * 0.97, y0 + 0.18, mz + nz * 0.97, dx, dz, nx, nz, l - 0.4, 0.92, 0.08, tint.map((v) => Math.min(1, v * 1.04)));
        } else if (estil === 'bloc') {
          // línia d'imposta entre pisos
          M.cornisa.capsa(mx + nx * 0.04, y0 - 0.06, mz + nz * 0.04, dx, dz, nx, nz, l, 0.12, 0.08, tint.map((v) => v * 0.95));
        }
      }
      // remat superior
      if (estil === 'antic') {
        // ràfec de teula inclinat amb cara inferior fosca
        const vol = 0.6, baixa = 0.28;
        const e0 = [A[0] - dx * 0.05, h + 0.02, A[1] - dz * 0.05], e1 = [B[0] + dx * 0.05, h + 0.02, B[1] + dz * 0.05];
        const o0 = [A[0] - dx * 0.05 + nx * vol, h - baixa, A[1] - dz * 0.05 + nz * vol], o1 = [B[0] + dx * 0.05 + nx * vol, h - baixa, B[1] + dz * 0.05 + nz * vol];
        M.teula.quad(o0, o1, e1, e0, [0, 0, l / 2, 0, l / 2, vol / 2, 0, vol / 2], [1, 1, 1]);
        M.cornisa.quad(e0, e1, o1, o0, [0, 0, 1, 0, 1, 1, 0, 1], [0.45, 0.36, 0.28]);
        M.cornisa.capsa(mx + nx * 0.05, h - 0.45, mz + nz * 0.05, dx, dz, nx, nz, l, 0.18, 0.12, tint.map((v) => v * 0.9));
      } else {
        // cornisa i ampit
        M.cornisa.capsa(mx + nx * 0.14, h - 0.05, mz + nz * 0.14, dx, dz, nx, nz, l + 0.1, 0.28, 0.3, tint.map((v) => v * 0.93));
        M.llisa.quad(P(0, h), P(l, h), P(l, h + 0.95), P(0, h + 0.95), [0, 0, l / 4, 0, l / 4, 0.24, 0, 0.24], tint);
      }
    }
    // tapes
    const shape = new THREE.Shape(p.map(([x, z]) => new THREE.Vector2(x, -z)));
    const tp = new THREE.ShapeGeometry(shape); tp.rotateX(-Math.PI / 2); tp.translate(0, estil === 'bloc' ? h + 0.1 : h + (estil === 'pedra' ? 0 : 0.02), 0);
    const pp = tp.attributes.position, uv = [];
    for (let k = 0; k < pp.count; k++) uv.push(pp.getX(k) / 4, pp.getZ(k) / 4);
    tp.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    tp.setAttribute('tint', new THREE.Float32BufferAttribute(new Array(pp.count * 3).fill(1), 3));
    // teulada a quatre aigües per a les cases petites del nucli antic (si la planta és convexa)
    if (estil === 'antic' && Math.abs(a) < 320 && !b.part) {
      const conv = p.every((q, i) => { const r2 = p[(i + 1) % p.length]; return ((r2[0] - q[0]) * (cz - q[1]) - (r2[1] - q[1]) * (cx - q[0])) * (ccw ? 1 : -1) > 0; });
      if (conv) {
        const ap = [cx, h + Math.min(2.4, 0.9 + Math.sqrt(Math.abs(a)) * 0.09), cz];
        for (let i = 0; i < p.length; i++) {
          let A = p[i], B = p[(i + 1) % p.length]; if (ccw) [A, B] = [B, A];
          const n0 = M.teula.pos.length / 3, l = Math.hypot(B[0] - A[0], B[1] - A[1]);
          M.teula.pos.push(A[0], h + 0.02, A[1], B[0], h + 0.02, B[1], ...ap);
          M.teula.uv.push(0, 0, l / 2, 0, l / 4, 1.2); M.teula.tint.push(1, 1, 1, 1, 1, 1, 0.92, 0.92, 0.92);
          M.teula.idx.push(n0, n0 + 1, n0 + 2);
        }
        return;
      }
    }
    const desti = estil === 'antic' || estil === 'pedra' ? M.teula : M.terrat;
    const g = tp.toNonIndexed(); const gp = g.attributes.position, gu = g.attributes.uv;
    for (let k = 0; k < gp.count; k += 3) {
      const n0 = desti.pos.length / 3;
      for (let j = 0; j < 3; j++) { desti.pos.push(gp.getX(k + j), gp.getY(k + j), gp.getZ(k + j)); desti.uv.push(gu.getX(k + j), gu.getY(k + j)); desti.tint.push(1, 1, 1); }
      desti.idx.push(n0, n0 + 1, n0 + 2);
    }
    // campanar: teulada piramidal
    if (estil === 'pedra' && h > 30) {
      const s = new THREE.ConeGeometry(Math.sqrt(Math.abs(a)) * 0.62, 5, 4); s.rotateY(Math.PI / 4); s.translate(cx, h + 2.5, cz);
      const sg = s.toNonIndexed(), sp = sg.attributes.position;
      for (let k = 0; k < sp.count; k += 3) {
        const n0 = M.teula.pos.length / 3;
        for (let j = 0; j < 3; j++) { M.teula.pos.push(sp.getX(k + j), sp.getY(k + j), sp.getZ(k + j)); M.teula.uv.push(sp.getX(k + j) / 2, sp.getY(k + j) / 2); M.teula.tint.push(1, 1, 1); }
        M.teula.idx.push(n0, n0 + 2, n0 + 1);
      }
    }
  });

  // materials
  const mats = {
    antic: materialFacana(ATL.antic), bloc: materialFacana(ATL.bloc),
    pb: materialTenyit({ map: tPlantaBaixa, roughness: 0.8 }),
    socol: new THREE.MeshStandardMaterial({ color: 0x8f877c, roughness: 0.95 }),
    teula: materialTenyit({ map: materials.teula.map, roughness: 0.85, side: THREE.DoubleSide }),
    terrat: materialTenyit({ map: materials.terrat.map, roughness: 0.95 }),
    cornisa: materialTenyit({ color: 0xf2eee6, roughness: 0.85 }),
    ferro: new THREE.MeshStandardMaterial({ color: 0x1d1d1f, roughness: 0.5, metalness: 0.6 }),
    balcoBloc: materialTenyit({ color: 0xffffff, roughness: 0.9 }),
    llisa: materialTenyit({ map: texturaEstuc(), roughness: 0.92 }),
    pedra: materialTenyit({ map: materials.pedra.map, normalMap: materials.pedra.normalMap || null, roughness: 0.9 }),
  };
  // la planta baixa no es tenyeix amb el color de la casa: només una mica
  mats.pb.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 tint;\nvarying vec3 vTint;\nvarying float vAlt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTint = tint;\nvAlt = position.y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTint;\nvarying float vAlt;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= mix(vec3(1.0), vTint, 0.45);\ndiffuseColor.rgb *= mix(0.78, 1.0, smoothstep(0.0, 2.0, vAlt));');
  };
  for (const [k, m] of Object.entries(M)) {
    const g = m.geometria(); if (!g) continue;
    const malla = new THREE.Mesh(g, mats[k]);
    malla.castShadow = k !== 'ferro'; malla.receiveShadow = true;
    grup.add(malla);
  }
  return sortida;
}
