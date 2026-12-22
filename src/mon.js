// Construeix el barri en 3D a partir de les dades d'OpenStreetMap (dades/barri.json).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as T from './textures.js';

const PB = 3.8;      // alçada de la planta baixa
const PIS = 3.2;     // alçada de cada pis
const TRAM = 3.0;    // amplada d'un tram de façana

function areaSignada(p) { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; }

// ----- Geometria de parets amb UV en metres -----
function parets(poly, y0, y1, uEscala, vEscala, ext = true) {
  const pos = [], uv = [], idx = [];
  const ccw = areaSignada(poly) > 0;   // en el pla x,z
  let u = 0;
  for (let i = 0; i < poly.length; i++) {
    let a = poly[i], b = poly[(i + 1) % poly.length];
    if (ccw) [a, b] = [b, a];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.05) continue;
    const n = pos.length / 3;
    pos.push(a[0], y0, a[1], b[0], y0, b[1], b[0], y1, b[1], a[0], y1, a[1]);
    const u1 = u + l / uEscala;
    uv.push(u, y0 / vEscala, u1, y0 / vEscala, u1, y1 / vEscala, u, y1 / vEscala);
    idx.push(n, n + 2, n + 1, n, n + 3, n + 2);
    u = ext ? 0 : u1;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// Planta baixa: un quad per tram, amb una variant de l'atles
function plantaBaixa(poly, llavor) {
  const pos = [], uv = [], idx = [];
  const ccw = areaSignada(poly) > 0;
  let r = llavor;
  const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < poly.length; i++) {
    let a = poly[i], b = poly[(i + 1) % poly.length];
    if (ccw) [a, b] = [b, a];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.5) continue;
    const n = Math.max(1, Math.round(l / TRAM));
    for (let k = 0; k < n; k++) {
      const t0 = k / n, t1 = (k + 1) / n;
      const p0 = [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0], p1 = [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1];
      const x = rnd(), v = x < 0.45 ? 0 : x < 0.7 ? 1 : x < 0.82 ? 2 : 3;
      const m = pos.length / 3;
      pos.push(p0[0], 0, p0[1], p1[0], 0, p1[1], p1[0], PB, p1[1], p0[0], PB, p0[1]);
      uv.push(v / 4 + 0.002, 0, (v + 1) / 4 - 0.002, 0, (v + 1) / 4 - 0.002, 1, v / 4 + 0.002, 1);
      idx.push(m, m + 2, m + 1, m, m + 3, m + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function tapa(poly, y, escala = 4) {
  const shape = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ShapeGeometry(shape);
  g.rotateX(-Math.PI / 2); g.translate(0, y, 0);
  const p = g.attributes.position, uv = [];
  for (let i = 0; i < p.count; i++) uv.push(p.getX(i) / escala, p.getZ(i) / escala);
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

// Cinta al llarg d'una polilínia (carrers i camins)
function cinta(p, w, y, uEscala) {
  const pos = [], uv = [], idx = [];
  let u = 0;
  for (let i = 0; i < p.length; i++) {
    const prev = p[Math.max(0, i - 1)], next = p[Math.min(p.length - 1, i + 1)];
    let dx = next[0] - prev[0], dz = next[1] - prev[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    let nx = -dz, nz = dx, k = 1;
    if (i > 0 && i < p.length - 1) {   // unió en angle (miter) limitada
      const ax = p[i][0] - prev[0], az = p[i][1] - prev[1], al = Math.hypot(ax, az) || 1;
      const n1x = -az / al, n1z = ax / al; const c = n1x * nx + n1z * nz; k = Math.min(1 / Math.max(c, 0.5), 2);
    }
    if (i > 0) u += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) / uEscala;
    pos.push(p[i][0] + nx * w / 2 * k, y, p[i][1] + nz * w / 2 * k, p[i][0] - nx * w / 2 * k, y, p[i][1] - nz * w / 2 * k);
    uv.push(u, 0, u, 1);
    if (i > 0) { const m = (i - 1) * 2; idx.push(m, m + 1, m + 2, m + 1, m + 3, m + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  // assegura que la cara mira amunt
  const nrm = g.attributes.normal; if (nrm.count && nrm.getY(0) < 0) { g.index.array.reverse(); g.computeVertexNormals(); }
  return g;
}

// Desplaça una polilínia a un costat (voreres)
function desplaca(p, d) {
  return p.map((q, i) => {
    const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)];
    let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1;
    return [q[0] - dz / l * d, q[1] + dx / l * d];
  });
}

// ----- Col·lisions: graella de polígons -----
export class Colisions {
  constructor() { this.cel = new Map(); this.mida = 12; }
  clau(x, z) { return Math.floor(x / this.mida) + ',' + Math.floor(z / this.mida); }
  afegeixPoligon(p) {
    const xs = p.map(q => q[0]), zs = p.map(q => q[1]);
    const o = { tipus: 'p', p, minx: Math.min(...xs), maxx: Math.max(...xs), minz: Math.min(...zs), maxz: Math.max(...zs) };
    for (let x = Math.floor(o.minx / this.mida); x <= Math.floor(o.maxx / this.mida); x++)
      for (let z = Math.floor(o.minz / this.mida); z <= Math.floor(o.maxz / this.mida); z++) {
        const k = x + ',' + z; if (!this.cel.has(k)) this.cel.set(k, []); this.cel.get(k).push(o);
      }
  }
  afegeixCercle(x, z, r) { const k = this.clau(x, z); if (!this.cel.has(k)) this.cel.set(k, []); this.cel.get(k).push({ tipus: 'c', x, z, r }); }
  dins(x, z) {
    for (const o of this.cel.get(this.clau(x, z)) || []) if (o.tipus === 'p' && x > o.minx && x < o.maxx && z > o.minz && z < o.maxz && puntDins(x, z, o.p)) return true;
    return false;
  }
  // Empeny un cercle (x,z,r) fora dels obstacles; retorna la posició corregida
  resol(x, z, r) {
    for (let it = 0; it < 3; it++) {
      const vist = new Set();
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
        for (const o of this.cel.get((Math.floor(x / this.mida) + dx) + ',' + (Math.floor(z / this.mida) + dz)) || []) {
          if (vist.has(o)) continue; vist.add(o);
          if (o.tipus === 'c') {
            const ex = x - o.x, ez = z - o.z, d = Math.hypot(ex, ez), m = r + o.r;
            if (d < m && d > 1e-4) { x = o.x + ex / d * m; z = o.z + ez / d * m; }
            continue;
          }
          if (x < o.minx - r || x > o.maxx + r || z < o.minz - r || z > o.maxz + r) continue;
          const di = puntDins(x, z, o.p);
          let best = null, bd = Infinity;
          for (let i = 0; i < o.p.length; i++) {
            const a = o.p[i], b = o.p[(i + 1) % o.p.length];
            const q = puntSegment(x, z, a, b), d = Math.hypot(x - q[0], z - q[1]);
            if (d < bd) { bd = d; best = q; }
          }
          if (di) { const ex = best[0] - x, ez = best[1] - z, d = Math.hypot(ex, ez) || 1; x = best[0] + ex / d * r; z = best[1] + ez / d * r; }
          else if (bd < r) { const ex = x - best[0], ez = z - best[1]; x = best[0] + ex / bd * r; z = best[1] + ez / bd * r; }
        }
      }
    }
    return [x, z];
  }
  // Hi ha línia de visió entre dos punts? (mostreig)
  visio(ax, az, bx, bz) {
    const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 2);
    for (let i = 1; i < n; i++) { const t = i / n; if (this.dins(ax + (bx - ax) * t, az + (bz - az) * t)) return false; }
    return true;
  }
}
export function puntDins(x, z, p) {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    if (((p[i][1] > z) !== (p[j][1] > z)) && (x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0])) c = !c;
  }
  return c;
}
function puntSegment(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l));
  return [a[0] + dx * t, a[1] + dz * t];
}

// ================== Construcció ==================
export function construeixBarri(dades, escena) {
  const col = new Colisions();
  const grup = new THREE.Group(); escena.add(grup);
  const [X0, X1, Z0, Z1] = dades.lim;

  // --- Materials ---
  const facanes = T.texturesFacana().map(t => new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughness: 0.92, normalScale: new THREE.Vector2(0.9, 0.9) }));
  const mPB = new THREE.MeshStandardMaterial({ map: T.texturaPlantaBaixa(), roughness: 0.8 });
  const pedra = T.texturaPedra();
  const mPedra = new THREE.MeshStandardMaterial({ map: pedra.map, normalMap: pedra.normalMap, roughness: 0.95, normalScale: new THREE.Vector2(1.2, 1.2) });
  const mTerrat = new THREE.MeshStandardMaterial({ map: T.texturaTerrat(false), roughness: 1 });
  const mTeula = new THREE.MeshStandardMaterial({ map: T.texturaTerrat(true), roughness: 0.85 });
  const panot = T.texturaPanot();
  const mVorera = new THREE.MeshStandardMaterial({ map: panot.map, normalMap: panot.normalMap, roughness: 0.9, color: 0xd9cfc0 });
  const mAsfalt = new THREE.MeshStandardMaterial({ map: T.texturaAsfalt(true), roughness: 0.95 });
  const mAsfaltSense = new THREE.MeshStandardMaterial({ map: T.texturaAsfalt(false), roughness: 0.95 });
  const llam = T.texturaLlambordes();
  const mLlambordes = new THREE.MeshStandardMaterial({ map: llam.map, normalMap: llam.normalMap, roughness: 0.9, color: 0xe8d8c0 });
  const mSaulo = new THREE.MeshStandardMaterial({ map: T.texturaSaulo(), roughness: 1 });
  const mGespa = new THREE.MeshStandardMaterial({ map: T.texturaGespa(), roughness: 1 });
  const mCarrilBici = new THREE.MeshStandardMaterial({ color: 0x9a3b30, roughness: 0.9 });

  // --- Terra base (vorera de panot) ---
  const terraG = new THREE.PlaneGeometry(X1 - X0 + 260, Z1 - Z0 + 260);
  terraG.rotateX(-Math.PI / 2);
  { const p = terraG.attributes.position, uv = terraG.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 2, p.getZ(i) / 2); }
  const terra = new THREE.Mesh(terraG, mVorera); terra.position.set((X0 + X1) / 2, 0, (Z0 + Z1) / 2); terra.receiveShadow = true; grup.add(terra);

  // --- Zones (gespa, aparcaments...) ---
  const gGespa = [], gAsfaltA = [];
  for (const a of dades.a) {
    const p = a.p[0][0] === a.p[a.p.length - 1][0] && a.p[0][1] === a.p[a.p.length - 1][1] ? a.p.slice(0, -1) : a.p;
    if (p.length < 3) continue;
    if (a.k === 'gespa' || a.k === 'bosc' || a.k === 'jocs') gGespa.push(tapa(p, 0.02, 3));
    else if (a.k === 'asfalt') gAsfaltA.push(tapa(p, 0.015, 6));
  }
  const malla = (gs, m, ombra = true) => { if (!gs.length) return null; const g = mergeGeometries(gs, false); const ms = new THREE.Mesh(g, m); ms.receiveShadow = true; ms.castShadow = false; grup.add(ms); return ms; };
  malla(gGespa, mGespa);
  malla(gAsfaltA, mAsfaltSense);

  // --- Carrers ---
  const gCar = [], gCarSense = [], gPeat = [], gCami = [], gBici = [];
  const voreres = [];         // camins per als vianants (NPC)
  const carrersCotxe = [];
  for (const r of dades.r) {
    if (r.p.length < 2) continue;
    if (['tertiary', 'residential', 'living_street', 'service', 'unclassified', 'secondary', 'primary'].includes(r.k)) {
      (r.o || r.k === 'service' ? gCarSense : gCar).push(cinta(r.p, r.w, 0.03, 6));
      voreres.push(desplaca(r.p, r.w / 2 + 1.4), desplaca(r.p, -(r.w / 2 + 1.4)));
      if (r.k !== 'service') carrersCotxe.push(r);
    } else if (r.k === 'pedestrian' || r.k === 'steps') { gPeat.push(cinta(r.p, r.w, 0.035, 1.6)); voreres.push(r.p); }
    else if (r.k === 'cycleway') gBici.push(cinta(r.p, r.w, 0.036, 3));
    else { gCami.push(cinta(r.p, r.w, 0.034, 3)); voreres.push(r.p); }
  }
  malla(gCar, mAsfalt); malla(gCarSense, mAsfaltSense); malla(gPeat, mLlambordes); malla(gCami, mSaulo); malla(gBici, mCarrilBici);

  // --- Edificis ---
  const perMaterial = facanes.map(() => []), gPB = [], gPedra = [], gTerrat = [], gTeula = [];
  const edificis = [];
  for (const b of dades.b) {
    const p = b.p;
    if (Math.abs(areaSignada(p)) < 4) continue;
    const cx = p.reduce((s, q) => s + q[0], 0) / p.length, cz = p.reduce((s, q) => s + q[1], 0) / p.length;
    edificis.push({ p, h: b.h, cx, cz, n: b.n });
    if (!b.part) col.afegeixPoligon(p);
    if (b.k === 'pedra') {
      gPedra.push(parets(p, 0, b.h, 2.4, 2.4, false));
      if (b.h > 30) { // campanar: teulada piramidal
        const s = new THREE.ConeGeometry(Math.sqrt(Math.abs(areaSignada(p))) * 0.62, 5, 4); s.rotateY(Math.PI / 4); s.translate(cx, b.h + 2.5, cz); gTeula.push(s);
      }
      gTeula.push(tapa(p, b.h, 4));
      continue;
    }
    const mat = b.s % facanes.length;
    if (b.h > PB + 0.5) perMaterial[mat].push(parets(p, PB, b.h, TRAM, PIS, true));
    gPB.push(plantaBaixa(p, b.s + 1));
    const vell = cx < -60 && Math.abs(areaSignada(p)) < 400;
    (vell ? gTeula : gTerrat).push(tapa(p, b.h, 4));
    // ampit del terrat
    if (!vell) perMaterial[(mat + 2) % facanes.length].push(parets(p, b.h, b.h + 0.9, 40, 40, true));
  }
  const mEdi = [];
  perMaterial.forEach((gs, i) => { const m = malla(gs, facanes[i]); if (m) { m.castShadow = true; mEdi.push(m); } });
  for (const [gs, m] of [[gPB, mPB], [gPedra, mPedra], [gTerrat, mTerrat], [gTeula, mTeula]]) {
    const ms = malla(gs.map(g => (g.attributes.uv ? g : (g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)), g))), m);
    if (ms) ms.castShadow = true;
  }

  // --- Arbres (plàtans): instanciats ---
  const arbres = dades.t.filter(([x, z]) => !col.dins(x, z));
  const nA = arbres.length;
  const troncG = new THREE.CylinderGeometry(0.16, 0.26, 4.2, 7); troncG.translate(0, 2.1, 0);
  const copaParts = [];
  let rr0 = 5;
  const rnd = () => ((rr0 = (rr0 * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 14; k++) {
    const a = rnd() * Math.PI * 2, d = k === 0 ? 0 : 0.6 + rnd() * 1.3, rr = k === 0 ? 1.9 : 0.8 + rnd() * 0.8;
    const s = new THREE.IcosahedronGeometry(rr, 2);
    const pp = s.attributes.position;
    for (let i = 0; i < pp.count; i++) {
      const x = pp.getX(i), y = pp.getY(i), z = pp.getZ(i);
      const f = 1 + (Math.sin(x * 4.1 + k) * Math.cos(z * 3.7 + k) + Math.sin(y * 5.3)) * 0.09;
      pp.setXYZ(i, x * f + Math.cos(a) * d, y * f * 0.8 + 5.0 + (k === 0 ? 0.6 : rnd() * 1.8 - 0.4), z * f + Math.sin(a) * d);
    }
    copaParts.push(s);
  }
  const copaG = mergeGeometries(copaParts, false); copaG.computeVertexNormals();
  const tronc = new THREE.InstancedMesh(troncG, new THREE.MeshStandardMaterial({ map: T.texturaEscorça(), roughness: 1 }), nA);
  const copa = new THREE.InstancedMesh(copaG, new THREE.MeshStandardMaterial({ map: T.texturaFulles(), roughness: 0.85, color: 0xdfe8c8 }), nA);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), cc = new THREE.Color();
  arbres.forEach(([x, z], i) => {
    const s = 0.8 + ((i * 37) % 10) / 22;
    e.set(0, (i * 1.7) % 6.28, 0); q.setFromEuler(e); sc.set(s, s, s); ps.set(x, 0, z);
    m4.compose(ps, q, sc); tronc.setMatrixAt(i, m4); copa.setMatrixAt(i, m4);
    cc.setHSL(0.22 + ((i * 13) % 10) / 120, 0.35, 0.42 + ((i * 7) % 10) / 60); copa.setColorAt(i, cc);
    col.afegeixCercle(x, z, 0.35 * s);
  });
  for (const m of [tronc, copa]) { m.castShadow = true; m.receiveShadow = true; grup.add(m); }

  // --- Fanals al llarg dels carrers ---
  const llums = [];
  for (const r of carrersCotxe.filter(r => r.k !== 'living_street')) {
    for (const costat of [1, -1]) {
      const v = desplaca(r.p, costat * (r.w / 2 + 0.6));
      let acum = 9 * (costat > 0 ? 0 : 0.5);
      for (let i = 1; i < v.length; i++) {
        const a = v[i - 1], b = v[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        while (acum < l) {
          const t = acum / l, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
          if (x > X0 - 20 && x < X1 + 20 && z > Z0 - 20 && z < Z1 + 20 && !col.dins(x, z) && !llums.some(l => Math.hypot(l[0] - x, l[1] - z) < 14)) llums.push([x, z, Math.atan2(-(b[1] - a[1]), b[0] - a[0]) + (costat > 0 ? -Math.PI / 2 : Math.PI / 2)]);
          acum += 30;
        }
        acum -= l;
      }
    }
  }
  const pal = new THREE.CylinderGeometry(0.07, 0.1, 6, 6); pal.translate(0, 3, 0);
  const braç = new THREE.BoxGeometry(1.2, 0.08, 0.08); braç.translate(0.6, 5.9, 0);
  const cap = new THREE.BoxGeometry(0.5, 0.18, 0.28); cap.translate(1.15, 5.82, 0);
  const fanalG = mergeGeometries([pal, braç, cap], false);
  const fanals = new THREE.InstancedMesh(fanalG, new THREE.MeshStandardMaterial({ color: 0x2b2e30, roughness: 0.5, metalness: 0.6 }), llums.length);
  llums.forEach(([x, z, a], i) => { e.set(0, a, 0); q.setFromEuler(e); sc.set(1, 1, 1); ps.set(x, 0, z); m4.compose(ps, q, sc); fanals.setMatrixAt(i, m4); col.afegeixCercle(x, z, 0.15); });
  fanals.castShadow = true; grup.add(fanals);

  // --- Bancs ---
  const seient = new THREE.BoxGeometry(1.8, 0.08, 0.45); seient.translate(0, 0.45, 0);
  const respatller = new THREE.BoxGeometry(1.8, 0.4, 0.06); respatller.translate(0, 0.75, -0.22);
  const pota1 = new THREE.BoxGeometry(0.08, 0.45, 0.45); pota1.translate(-0.8, 0.22, 0);
  const pota2 = pota1.clone(); pota2.translate(1.6, 0, 0);
  const bancG = mergeGeometries([seient, respatller, pota1, pota2], false);
  const bancs = new THREE.InstancedMesh(bancG, new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: 0.8 }), dades.bancs.length);
  dades.bancs.forEach(([x, z], i) => { e.set(0, (i * 2.1) % 6.28, 0); q.setFromEuler(e); ps.set(x, 0, z); sc.set(1, 1, 1); m4.compose(ps, q, sc); bancs.setMatrixAt(i, m4); col.afegeixCercle(x, z, 0.5); });
  bancs.castShadow = true; grup.add(bancs);

  // --- Rètols de les botigues: a la paret més propera ---
  const mCreu = new THREE.MeshStandardMaterial({ map: T.texturaCreuFarmacia(), emissive: 0x19d26a, emissiveIntensity: 0.6, emissiveMap: T.texturaCreuFarmacia() });
  const usats = [];
  for (const poi of dades.p) {
    let millor = null, bd = 9;
    for (const ed of edificis) {
      if (Math.abs(ed.cx - poi.x) > 60 || Math.abs(ed.cz - poi.z) > 60) continue;
      const pp = ed.p, ccw = areaSignada(pp) > 0;
      for (let i = 0; i < pp.length; i++) {
        let a = pp[i], b = pp[(i + 1) % pp.length]; if (ccw) [a, b] = [b, a];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 3.5) continue;
        const qq = puntSegment(poi.x, poi.z, a, b), d = Math.hypot(qq[0] - poi.x, qq[1] - poi.z);
        if (d < bd) { bd = d; millor = { q: qq, a, b, l }; }
      }
    }
    if (!millor || usats.some(u => Math.hypot(u[0] - millor.q[0], u[1] - millor.q[1]) < 3.2)) continue;
    usats.push(millor.q);
    const { a, b } = millor, dx = (b[0] - a[0]) / millor.l, dz = (b[1] - a[1]) / millor.l;
    const nx = dz, nz = -dx;   // normal exterior
    const w = Math.min(3.4, millor.l - 0.4);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 96 / 512), new THREE.MeshStandardMaterial({ map: T.texturaRetol(poi.e, poi.k), roughness: 0.6 }));
    m.position.set(millor.q[0] + nx * 0.06, PB - 0.32, millor.q[1] + nz * 0.06);
    m.rotation.y = Math.atan2(nx, nz);
    grup.add(m);
    if (poi.e === 'Farmàcia') {
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.8, 0.8), mCreu);
      c.position.set(millor.q[0] + nx * 0.5 + dx * (w / 2 + 0.3), PB + 0.8, millor.q[1] + nz * 0.5 + dz * (w / 2 + 0.3));
      c.rotation.y = Math.atan2(nx, nz) + Math.PI / 2; grup.add(c);
    }
  }

  // --- Límits del mapa (no es pot sortir de la zona) ---
  const marge = 6;
  for (const p of [[[X0 - 50, Z0 - 50], [X1 + 50, Z0 - 50], [X1 + 50, Z0 - marge], [X0 - 50, Z0 - marge]], [[X0 - 50, Z1 + marge], [X1 + 50, Z1 + marge], [X1 + 50, Z1 + 50], [X0 - 50, Z1 + 50]],
    [[X0 - 50, Z0 - 50], [X0 - marge, Z0 - 50], [X0 - marge, Z1 + 50], [X0 - 50, Z1 + 50]], [[X1 + marge, Z0 - 50], [X1 + 50, Z0 - 50], [X1 + 50, Z1 + 50], [X1 + marge, Z1 + 50]]]) col.afegeixPoligon(p);

  // Voreres útils per als vianants (dins el mapa i fora dels edificis)
  const camins = voreres.map(v => v.filter(([x, z]) => x > X0 && x < X1 && z > Z0 && z < Z1)).filter(v => v.length >= 2)
    .map(v => v.filter(([x, z]) => !col.dins(x, z))).filter(v => v.length >= 2);

  return { col, edificis, camins, grup, carrersCotxe };
}
