// Ambient del barri: cotxes, noms dels carrers, llums de Nadal, terrasses, coloms,
// detalls del Monestir i so.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const VIES_COTXE = ['tertiary', 'residential', 'living_street', 'unclassified', 'secondary', 'primary'];
const dins = (lim, x, z, m = 0) => x > lim[0] - m && x < lim[1] + m && z > lim[2] - m && z < lim[3] + m;
function area(p) { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; }
function pSeg(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l));
  return [a[0] + dx * t, a[1] + dz * t, t];
}
function distPolilinia(x, z, p) {
  let bd = Infinity, seg = 0;
  for (let i = 0; i < p.length - 1; i++) { const q = pSeg(x, z, p[i], p[i + 1]); const d = Math.hypot(x - q[0], z - q[1]); if (d < bd) { bd = d; seg = i; } }
  return [bd, seg];
}
// Desplaça una polilínia cap a la dreta (sentit de la marxa) una distància d
export function desplaca(p, d) {
  return p.map((q, i) => {
    const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    return [q[0] - dz / l * d, q[1] + dx / l * d];
  });
}
export function mesura(p) { const c = [0]; for (let i = 1; i < p.length; i++) c.push(c[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return c; }
export function enPunt(p, c, s) {
  s = Math.max(0, Math.min(c[c.length - 1], s));
  let i = 1; while (i < c.length - 1 && c[i] < s) i++;
  const a = p[i - 1], b = p[i], l = c[i] - c[i - 1] || 1, t = (s - c[i - 1]) / l;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[0] - a[0], b[1] - a[1])];
}

// La paret d'edifici més propera a un punt (per penjar-hi plaques, llums...)
function paretPropera(edificis, x, z, maxD = 8, minL = 2.5) {
  let millor = null, bd = maxD;
  for (const ed of edificis) {
    if (Math.abs(ed.cx - x) > 70 || Math.abs(ed.cz - z) > 70) continue;
    const pp = ed.p, ccw = area(pp) > 0;
    for (let i = 0; i < pp.length; i++) {
      let a = pp[i], b = pp[(i + 1) % pp.length]; if (ccw) [a, b] = [b, a];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < minL) continue;
      const q = pSeg(x, z, a, b), d = Math.hypot(q[0] - x, q[1] - z);
      if (d < bd) { bd = d; const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l; millor = { q, dx, dz, nx: -dz, nz: dx, l, d, h: ed.h }; }
    }
  }
  return millor;
}

// ======================= Cotxes =======================
export const PINTURES = [0xf2f2f0, 0xf2f2f0, 0xbfc3c7, 0xbfc3c7, 0x1c1d20, 0x1c1d20, 0x8f1d1d, 0x1f3f7a, 0x5b6168, 0x2f4a3a, 0xc9b38a, 0x7a1f3d, 0xe0a020];
export function geometriaCotxe(llarg = 4.2, ample = 1.76) {
  const k = llarg / 4.2;
  const perfil = [[-2.1, 0.32], [2.1, 0.32], [2.15, 0.62], [2.05, 0.8], [1.25, 0.95], [0.5, 1.42], [-1.05, 1.46], [-1.8, 1.05], [-2.12, 0.95], [-2.16, 0.6]];
  const vidre = [[1.18, 0.99], [0.52, 1.37], [-1.0, 1.41], [-1.72, 1.04]];
  const forma = (pts, y0 = 0) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x * k, y + y0) : s.moveTo(x * k, y + y0)); s.closePath(); return s; };
  const cos = new THREE.ExtrudeGeometry(forma(perfil), { depth: ample - 0.12, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2, curveSegments: 4 });
  cos.translate(0, 0, -(ample - 0.12) / 2); cos.rotateY(-Math.PI / 2);
  const vid = new THREE.ExtrudeGeometry(forma(vidre), { depth: ample - 0.02, bevelEnabled: false });
  vid.translate(0, 0, -(ample - 0.02) / 2); vid.rotateY(-Math.PI / 2);
  const roda = new THREE.CylinderGeometry(0.33, 0.33, 0.22, 14); roda.rotateZ(Math.PI / 2);
  const rodes = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const r = roda.clone(); r.translate(sx * (ample / 2 - 0.08), 0.33, sz * 1.35 * k); rodes.push(r); }
  const llumD = new THREE.BoxGeometry(0.42, 0.12, 0.05);
  const davant = mergeGeometries([-1, 1].map(s => llumD.clone().translate(s * 0.58, 0.72, 2.14 * k)));
  const darrere = mergeGeometries([-1, 1].map(s => llumD.clone().translate(s * 0.6, 0.82, -2.17 * k)));
  return { cos, vid, rodes: mergeGeometries(rodes), davant, darrere, llarg, ample };
}

export class Transit {
  constructor(escena, mon, dades, { n = 14 } = {}) {
    this.escena = escena; this.mon = mon; this.lim = dades.lim;
    this.g = geometriaCotxe();
    this.mVidre = new THREE.MeshPhysicalMaterial({ color: 0x1a2430, roughness: 0.08, metalness: 0.2, clearcoat: 1 });
    this.mRoda = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.9 });
    this.mDavant = new THREE.MeshBasicMaterial({ color: 0xfff6dd });
    this.mDarrere = new THREE.MeshBasicMaterial({ color: 0xff3030 });
    this.pintures = PINTURES.map(c => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.35, metalness: 0.5, clearcoat: 1, clearcoatRoughness: 0.08 }));
    this.carrils = this.fesCarrils(dades);
    this.aparca(dades);
    this.cotxes = [];
    const llocs = this.carrils.filter(c => c.c[c.c.length - 1] > 25);
    for (let i = 0; i < n && llocs.length; i++) {
      const cotxe = this.nouCotxe(PINTURES.length > i ? i : i % PINTURES.length);
      cotxe.carril = llocs[(i * 7) % llocs.length]; cotxe.s = Math.random() * cotxe.carril.c[cotxe.carril.c.length - 1];
      this.cotxes.push(cotxe);
    }
  }
  nouCotxe(ci) {
    const grup = new THREE.Group();
    const cos = new THREE.Mesh(this.g.cos, this.pintures[ci % this.pintures.length]); cos.castShadow = true;
    grup.add(cos, new THREE.Mesh(this.g.vid, this.mVidre), new THREE.Mesh(this.g.rodes, this.mRoda), new THREE.Mesh(this.g.davant, this.mDavant), new THREE.Mesh(this.g.darrere, this.mDarrere));
    this.escena.add(grup);
    return { grup, s: 0, v: 0, carril: null, bloquejat: 0, x: 0, z: 0, rumb: 0 };
  }
  fesCarrils(dades) {
    const carrils = [];
    for (const r of dades.r) {
      if (!VIES_COTXE.includes(r.k) || r.p.length < 2) continue;
      if (!r.p.some(([x, z]) => dins(this.lim, x, z, 10))) continue;
      const lenta = r.k === 'living_street';
      const vmax = lenta ? 3.5 : r.k === 'tertiary' ? 9 : 7;
      if (r.o) carrils.push({ p: desplaca(r.p, r.w >= 7 ? -0.5 : 0), vmax, r });
      else { carrils.push({ p: desplaca(r.p, r.w / 4), vmax, r }); carrils.push({ p: desplaca([...r.p].reverse(), r.w / 4), vmax, r }); }
    }
    for (const c of carrils) c.c = mesura(c.p);
    // connexions: carrils que comencen a prop d'on n'acaba un altre
    for (const a of carrils) {
      const f = a.p[a.p.length - 1];
      a.seg = carrils.filter(b => b !== a && Math.hypot(b.p[0][0] - f[0], b.p[0][1] - f[1]) < 6 && !(b.r === a.r && b.c.length === a.c.length && Math.hypot(b.p[b.p.length - 1][0] - a.p[0][0], b.p[b.p.length - 1][1] - a.p[0][1]) < 6));
    }
    return carrils;
  }
  // Cotxes aparcats en una banda dels carrers amples, fusionats en poques malles
  aparca(dades) {
    const col = this.mon.col, perColor = PINTURES.map(() => []), vid = [], rod = [];
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), ps = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1);
    let n = 0;
    for (const r of dades.r) {
      if (!['residential', 'tertiary'].includes(r.k) || r.w < 7) continue;
      const costat = r.w / 2 - 1.05;
      const p = desplaca(r.p, r.o ? costat : costat), c = mesura(p), L = c[c.length - 1];
      for (let s = 8; s < L - 8; s += 6.2) {
        const atz = Math.abs((Math.sin(s * 12.9898 + r.p[0][0] * 7.1) * 43758.5) % 1);
        if (atz < 0.6) continue;
        const [x, z, a] = enPunt(p, c, s);
        if (!dins(this.lim, x, z, -2) || col.dins(x, z)) continue;
        e.set(0, a, 0); q.setFromEuler(e); ps.set(x, 0, z); m4.compose(ps, q, sc);
        const ci = (n * 5 + Math.floor(s)) % PINTURES.length;
        perColor[ci].push(this.g.cos.clone().applyMatrix4(m4)); vid.push(this.g.vid.clone().applyMatrix4(m4)); rod.push(this.g.rodes.clone().applyMatrix4(m4));
        const ux = Math.sin(a), uz = Math.cos(a), vx = uz, vz = -ux;
        col.afegeixPoligon([[x + ux * 2.15 + vx * 0.9, z + uz * 2.15 + vz * 0.9], [x - ux * 2.15 + vx * 0.9, z - uz * 2.15 + vz * 0.9], [x - ux * 2.15 - vx * 0.9, z - uz * 2.15 - vz * 0.9], [x + ux * 2.15 - vx * 0.9, z + uz * 2.15 - vz * 0.9]]);
        n++;
      }
    }
    perColor.forEach((gs, i) => { if (!gs.length) return; const m = new THREE.Mesh(mergeGeometries(gs), this.pintures[i]); m.castShadow = true; m.receiveShadow = true; this.escena.add(m); });
    if (vid.length) { this.escena.add(new THREE.Mesh(mergeGeometries(vid), this.mVidre)); this.escena.add(new THREE.Mesh(mergeGeometries(rod), this.mRoda)); }
    this.aparcats = n;
  }
  // Hi ha algú (o algun cotxe) al davant?
  obstacle(cotxe, jugador, vianants) {
    const ux = Math.sin(cotxe.rumb), uz = Math.cos(cotxe.rumb);
    const prova = (x, z, r) => {
      const ex = x - cotxe.x, ez = z - cotxe.z, al = ex * ux + ez * uz, tr = Math.abs(-ex * uz + ez * ux);
      return al > 1 && al < 9 && tr < r;
    };
    if (prova(jugador.x, jugador.z, 1.6)) return 'jugador';
    for (const v of vianants) if (v.arrel.visible && prova(v.x, v.z, 1.4)) return 'vianant';
    for (const o of this.cotxes) if (o !== cotxe && prova(o.x, o.z, 1.4)) return 'cotxe';
    return null;
  }
  update(dt, jugador, vianants, { cop, clàxon } = {}) {
    for (const c of this.cotxes) {
      const L = c.carril.c[c.carril.c.length - 1];
      const ob = this.obstacle(c, jugador, vianants);
      let vObj = ob ? 0 : c.carril.vmax;
      if (L - c.s < 6 && c.carril.seg.length) vObj = Math.min(vObj, 4);
      c.v += Math.max(-9 * dt, Math.min(3 * dt, vObj - c.v));
      if (ob === 'jugador' && c.v < 0.5) { c.bloquejat += dt; if (c.bloquejat > 2.2) { clàxon?.(c); c.bloquejat = -3; } } else if (!ob) c.bloquejat = Math.min(c.bloquejat, 0) + dt * 0.5;
      c.s += c.v * dt;
      if (c.s >= L) {
        const opcions = c.carril.seg;
        if (opcions.length) { const s = c.s - L; c.carril = opcions[Math.floor(Math.random() * opcions.length)]; c.s = s; }
        else this.reapareix(c, jugador);
      }
      const [x, z, a] = enPunt(c.carril.p, c.carril.c, c.s);
      // gira suau
      let da = a - c.rumb; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
      c.rumb += da * Math.min(1, dt * 6);
      c.x = x; c.z = z;
      c.grup.position.set(x, 0, z); c.grup.rotation.y = c.rumb;
      c.grup.visible = Math.hypot(x - jugador.x, z - jugador.z) < 140;
      // xoc amb el jugador
      const ux = Math.sin(c.rumb), uz = Math.cos(c.rumb), ex = jugador.x - x, ez = jugador.z - z;
      const al = ex * ux + ez * uz, tr = -ex * uz + ez * ux;
      if (Math.abs(al) < 2.35 && Math.abs(tr) < 1.15) {
        if (c.v > 2.5 && jugador.caigut <= 0) { cop?.(jugador, ux + Math.sign(tr) * uz * 0.5, uz - Math.sign(tr) * ux * 0.5); c.v = 0; }
        const surt = Math.abs(tr) / 1.15 > Math.abs(al) / 2.35;
        if (surt) { const nt = Math.sign(tr || 1) * 1.2; jugador.arrel.position.set(x + ux * al - uz * nt, 0, z + uz * al + ux * nt); }
        else { const na = Math.sign(al || 1) * 2.4; jugador.arrel.position.set(x + ux * na - uz * tr, 0, z + uz * na + ux * tr); }
      }
    }
  }
  reapareix(c, jugador) {
    const lluny = this.carrils.filter(k => k.c[k.c.length - 1] > 20 && Math.hypot(k.p[0][0] - jugador.x, k.p[0][1] - jugador.z) > 50);
    c.carril = (lluny.length ? lluny : this.carrils)[Math.floor(Math.random() * (lluny.length || this.carrils.length))]; c.s = 0; c.v = 0;
  }
  propers(jugador, n = 3) {
    return this.cotxes.map(c => ({ c, d: Math.hypot(c.x - jugador.x, c.z - jugador.z) })).sort((a, b) => a.d - b.d).slice(0, n);
  }
}

// ======================= Noms dels carrers =======================
function texturaPlaca(nom) {
  const m = nom.match(/^(Carrer|Passeig|Avinguda|Plaça|Passatge|Rambla|Baixada)( de l'| de la | del | dels | de les | de | d'| )?(.*)$/);
  const tipus = m ? m[1] + (m[2] || ' ').trimEnd() : '', nucli = m ? m[3] : nom;
  const c = document.createElement('canvas'); c.width = 512; c.height = 200; const x = c.getContext('2d');
  x.fillStyle = '#f7f4ec'; x.fillRect(0, 0, 512, 200);
  x.strokeStyle = '#1d2b4f'; x.lineWidth = 10; x.strokeRect(12, 12, 488, 176);
  x.lineWidth = 3; x.strokeRect(26, 26, 460, 148);
  x.fillStyle = '#1d2b4f'; x.textAlign = 'center';
  x.font = '600 30px "Mona Sans", sans-serif'; x.fillText(tipus, 256, 70);
  let mida = 66; x.font = `700 ${mida}px "Mona Sans", sans-serif`;
  while (x.measureText(nucli).width > 430 && mida > 28) { mida -= 2; x.font = `700 ${mida}px "Mona Sans", sans-serif`; }
  x.fillText(nucli, 256, 140);
  x.font = '500 18px "Mona Sans", sans-serif'; x.fillText('SANT CUGAT DEL VALLÈS', 256, 166);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export class NomsCarrers {
  constructor(escena, mon, dades) {
    this.vies = dades.r.filter(r => r.n && !/^(Entrada|Sortida|Carril bici)/.test(r.n) && r.p.some(([x, z]) => dins(dades.lim, x, z, 5)));
    // ancoratge de l'etiqueta al minimapa: el punt mitjà del tram més llarg de cada nom
    const perNom = new Map();
    for (const r of this.vies) {
      const c = mesura(r.p), L = c[c.length - 1];
      const ant = perNom.get(r.n); if (!ant || ant.L < L) perNom.set(r.n, { L, r, c });
    }
    this.etiquetes = [...perNom.entries()].filter(([, v]) => v.L > 25).map(([n, v]) => { const [x, z, a] = enPunt(v.r.p, v.c, v.L / 2); return { n, x, z, a, curt: n.replace(/^(Carrer|Passeig|Avinguda|Passatge|Rambla|Baixada)( de l'| de la | del | dels | de les | de | d'| )?/, (m0, t) => t === 'Plaça' ? m0 : '') || n }; });
    this.plaques(escena, mon, dades);
  }
  plaques(escena, mon, dades) {
    const fetes = [], mats = new Map();
    const marc = new THREE.MeshStandardMaterial({ color: 0xe9e4d8, roughness: 0.6 });
    for (const r of this.vies) {
      if (r.k === 'footway' || r.k === 'path' || r.k === 'steps') continue;
      const c = mesura(r.p), L = c[c.length - 1];
      const punts = [Math.min(6, L / 2), Math.max(L / 2, L - 6)];
      for (let s = 70; s < L - 30; s += 70) punts.push(s);
      for (const s of punts) {
        const [x, z] = enPunt(r.p, c, s);
        if (!dins(dades.lim, x, z, -4)) continue;
        if (fetes.some(f => f.n === r.n && Math.hypot(f.x - x, f.z - z) < 25)) continue;
        const pared = paretPropera(mon.edificis, x, z, r.w / 2 + 7, 2.2);
        if (!pared) continue;
        fetes.push({ n: r.n, x, z, q: pared.q, nx: pared.nx, nz: pared.nz });
        if (!mats.has(r.n)) mats.set(r.n, new THREE.MeshStandardMaterial({ map: texturaPlaca(r.n), roughness: 0.45 }));
        const g = new THREE.Group();
        const placa = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.49), mats.get(r.n)); placa.position.z = 0.035;
        const fons = new THREE.Mesh(new THREE.BoxGeometry(1.33, 0.57, 0.05), marc);
        g.add(fons, placa);
        g.position.set(pared.q[0] + pared.nx * 0.03, 3.05, pared.q[1] + pared.nz * 0.03);
        g.rotation.y = Math.atan2(pared.nx, pared.nz);
        escena.add(g);
      }
    }
    this.nPlaques = fetes.length; this.posPlaques = fetes;
  }
  // Nom de la via on és el jugador (o null)
  on(x, z) {
    let millor = null, bd = Infinity;
    for (const r of this.vies) {
      const [d] = distPolilinia(x, z, r.p);
      const marge = r.w / 2 + (['footway', 'path', 'steps'].includes(r.k) ? 1.5 : 6);
      if (d < marge && d < bd) { bd = d; millor = r.n; }
    }
    return millor;
  }
}

// ======================= Llums de Nadal =======================
let texHalo = null;
export function halos(punts, mida, color = 0xffd9a0) {
  if (!texHalo) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); texHalo = new THREE.CanvasTexture(c);
  }
  const geo = new THREE.BufferGeometry().setFromPoints(punts);
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: texHalo, color, size: mida, sizeAttenuation: true, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  pts.renderOrder = 2; return pts;
}
export function llumsNadal(escena, mon, dades) {
  const colors = [0xffd27a, 0xffd27a, 0xffd27a, 0xff5a4a, 0x7ad0ff, 0xfff3d0];
  const bombetes = colors.map(() => []);
  const fils = [];
  const vies = dades.r.filter(r => r.n && ['pedestrian', 'living_street', 'residential'].includes(r.k) && r.w <= 9);
  llumsNadal.mitjos = [];
  let n = 0;
  for (const r of vies) {
    const c = mesura(r.p), L = c[c.length - 1];
    for (let s = 6; s < L - 4 && n < 90; s += 13) {
      const [x, z, a] = enPunt(r.p, c, s);
      if (!dins(dades.lim, x, z, -3) || mon.col.dins(x, z)) continue;
      // de façana a façana: busca parets a banda i banda
      const nx = Math.cos(a), nz = -Math.sin(a);
      let d1 = r.w / 2 + 1.5, d2 = r.w / 2 + 1.5;
      for (let k = 1; k < 9; k += 0.5) { if (mon.col.dins(x + nx * k, z + nz * k)) { d1 = k; break; } }
      for (let k = 1; k < 9; k += 0.5) { if (mon.col.dins(x - nx * k, z - nz * k)) { d2 = k; break; } }
      const A = [x + nx * d1, z + nz * d1], B = [x - nx * d2, z - nz * d2];
      const llarg = d1 + d2, h = 5.6, caiguda = 0.5 + llarg * 0.04;
      const pts = [];
      const nb = Math.max(8, Math.round(llarg * 2.2));
      for (let i = 0; i <= nb; i++) {
        const t = i / nb, y = h - caiguda * 4 * t * (1 - t);
        pts.push(new THREE.Vector3(A[0] + (B[0] - A[0]) * t, y, A[1] + (B[1] - A[1]) * t));
        if (i > 0 && i < nb) bombetes[(i + n) % colors.length].push(pts[pts.length - 1].clone().add(new THREE.Vector3(0, -0.08, 0)));
      }
      fils.push(pts); llumsNadal.mitjos.push([x, z, a]);
      // una estrella al mig de cada tres fils
      if (n % 3 === 0) { const m = pts[Math.floor(pts.length / 2)]; for (let k = 0; k < 10; k++) { const an = k / 10 * Math.PI * 2 + Math.PI / 2, rr = k % 2 ? 0.2 : 0.45; bombetes[0].push(new THREE.Vector3(m.x + nx * Math.cos(an) * rr, m.y - 0.65 + Math.sin(an) * rr, m.z + nz * Math.cos(an) * rr)); } }
      n++;
    }
  }
  const esfera = new THREE.SphereGeometry(0.055, 6, 4);
  const m4 = new THREE.Matrix4();
  bombetes.forEach((ps, i) => {
    if (!ps.length) return;
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(colors[i]).multiplyScalar(1.6), toneMapped: false });
    const im = new THREE.InstancedMesh(esfera, mat, ps.length);
    ps.forEach((p, k) => { m4.makeTranslation(p.x, p.y, p.z); im.setMatrixAt(k, m4); });
    escena.add(im);
  });
  escena.add(halos(bombetes.flat(), 0.55));
  const lg = new THREE.BufferGeometry();
  const seg = []; for (const pts of fils) for (let i = 0; i < pts.length - 1; i++) seg.push(pts[i], pts[i + 1]);
  lg.setFromPoints(seg);
  escena.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x222222 })));
  return n;
}

// ======================= Arbre de Nadal =======================
export function arbreNadal(escena, mon, x, z) {
  const g = new THREE.Group();
  const verd = new THREE.MeshStandardMaterial({ color: 0x1e4d2b, roughness: 0.9 });
  for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(2.6 - i * 0.45, 2.4, 14), verd); c.position.y = 1.6 + i * 1.35; c.castShadow = true; g.add(c); }
  const tronc = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 1.2, 8), new THREE.MeshStandardMaterial({ color: 0x4a3020 })); tronc.position.y = 0.6; g.add(tronc);
  const ps = [];
  for (let i = 0; i < 140; i++) { const t = i / 140, y = 0.9 + t * 7, r = (2.6 * (1 - t) + 0.15) * 0.95, an = i * 2.4; ps.push([Math.cos(an) * r, y, Math.sin(an) * r]); }
  const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 6, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd27a).multiplyScalar(1.6), toneMapped: false }), ps.length);
  const m4 = new THREE.Matrix4(); ps.forEach((p, i) => { m4.makeTranslation(...p); im.setMatrixAt(i, m4); }); g.add(im);
  g.add(halos(ps.map(p => new THREE.Vector3(...p)), 0.6));
  const est = new THREE.Mesh(new THREE.OctahedronGeometry(0.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe08a).multiplyScalar(1.8), toneMapped: false })); est.position.y = 8.4; g.add(est);
  g.position.set(x, 0, z); escena.add(g); mon.col.afegeixCercle(x, z, 2.4);
  return g;
}

// ======================= Terrasses =======================
export function terrasses(escena, mon, dades) {
  const fusta = new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: 0.8 });
  const metall = new THREE.MeshStandardMaterial({ color: 0x5a5e62, roughness: 0.4, metalness: 0.7 });
  const tela = [0xf2ede0, 0x9c2b2b, 0x2b5a8c, 0x3a6b3a].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, side: THREE.DoubleSide }));
  const tapG = new THREE.CylinderGeometry(0.38, 0.38, 0.04, 16); tapG.translate(0, 0.74, 0);
  const peuG = new THREE.CylinderGeometry(0.03, 0.03, 0.72, 6); peuG.translate(0, 0.36, 0);
  const cadira = mergeGeometries([
    new THREE.BoxGeometry(0.42, 0.04, 0.42).translate(0, 0.45, 0), new THREE.BoxGeometry(0.42, 0.42, 0.04).translate(0, 0.68, -0.2),
    ...[[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]].map(([a, b]) => new THREE.BoxGeometry(0.03, 0.45, 0.03).translate(a, 0.225, b)),
  ]);
  const para = new THREE.ConeGeometry(1.4, 0.4, 8, 1, true); para.translate(0, 2.35, 0);
  const pal = new THREE.CylinderGeometry(0.025, 0.025, 2.4, 6); pal.translate(0, 1.2, 0);
  const vehicles = dades.r.filter(r => VIES_COTXE.includes(r.k));
  let n = 0;
  for (const poi of dades.p) {
    if (!['Cafè', 'Bar', 'Gelateria', 'Restaurant', 'Pastisseria'].includes(poi.e)) continue;
    if (!dins(dades.lim, poi.x, poi.z, -3) || n > 22) continue;
    const pared = paretPropera(mon.edificis, poi.x, poi.z, 9, 4);
    if (!pared) continue;
    const taules = poi.e === 'Restaurant' ? 3 : 2;
    let posades = 0;
    for (let i = 0; i < taules; i++) {
      const al = (i - (taules - 1) / 2) * 2.1;
      const x = pared.q[0] + pared.nx * 2.3 + pared.dx * al, z = pared.q[1] + pared.nz * 2.3 + pared.dz * al;
      if (mon.col.dins(x, z) || mon.col.dins(x - pared.nx * 1.2, z - pared.nz * 1.2)) continue;
      if (vehicles.some(r => distPolilinia(x, z, r.p)[0] < r.w / 2 + 0.7)) continue;
      const g = new THREE.Group();
      g.add(new THREE.Mesh(tapG, metall), new THREE.Mesh(peuG, metall));
      for (let k = 0; k < (i % 2 ? 2 : 3); k++) { const an = k / 3 * Math.PI * 2 + 0.4; const c = new THREE.Mesh(cadira, fusta); c.position.set(Math.cos(an) * 0.62, 0, Math.sin(an) * 0.62); c.rotation.y = -an - Math.PI / 2; c.castShadow = true; g.add(c); }
      if (i % 2 === 0) { const p = new THREE.Mesh(para, tela[n % tela.length]); p.castShadow = true; g.add(p, new THREE.Mesh(pal, metall)); }
      g.position.set(x, 0, z); g.rotation.y = n + i; escena.add(g);
      mon.col.afegeixCercle(x, z, 0.75); posades++;
    }
    if (posades) n++;
  }
  return n;
}

// ======================= Coloms =======================
export class Coloms {
  constructor(escena, mon, centres) {
    const cos = new THREE.SphereGeometry(0.12, 8, 6); cos.scale(1, 0.85, 1.6); cos.translate(0, 0.16, 0);
    const cap = new THREE.SphereGeometry(0.065, 8, 6); cap.translate(0, 0.28, 0.16);
    const cua = new THREE.BoxGeometry(0.1, 0.02, 0.14); cua.translate(0, 0.17, -0.22);
    const bec = new THREE.ConeGeometry(0.018, 0.05, 4); bec.rotateX(Math.PI / 2); bec.translate(0, 0.27, 0.235);
    this.geo = mergeGeometries([cos, cap, cua, bec]);
    const ala = new THREE.BoxGeometry(0.3, 0.015, 0.16); ala.translate(0.15, 0, 0); this.alaG = ala;
    this.mat = new THREE.MeshStandardMaterial({ color: 0x7c8088, roughness: 0.8 });
    this.ocells = [];
    for (const [cx, cz, n] of centres) for (let i = 0; i < n; i++) {
      let x = cx + (Math.random() - 0.5) * 10, z = cz + (Math.random() - 0.5) * 10;
      if (mon.col.dins(x, z)) { x = cx; z = cz; }
      const g = new THREE.Group(); const b = new THREE.Mesh(this.geo, this.mat); b.castShadow = true;
      const a1 = new THREE.Mesh(ala, this.mat), a2 = new THREE.Mesh(ala, this.mat); a1.position.set(0.05, 0.2, 0); a2.position.set(-0.05, 0.2, 0); a2.scale.x = -1; a1.visible = a2.visible = false;
      g.add(b, a1, a2); g.position.set(x, 0, z); g.rotation.y = Math.random() * 6.28; escena.add(g);
      this.ocells.push({ g, a1, a2, cx, cz, x, z, y: 0, vx: 0, vy: 0, vz: 0, estat: 'terra', t: Math.random() * 3, fase: Math.random() * 6 });
    }
    this.mon = mon;
  }
  update(dt, jugador, corrent, so) {
    let espantats = 0;
    for (const o of this.ocells) {
      const d = Math.hypot(o.x - jugador.x, o.z - jugador.z);
      o.g.visible = d < 90;
      if (o.estat === 'terra') {
        o.t -= dt;
        if (d < (corrent ? 6 : 2.6)) {
          o.estat = 'vola'; o.t = 4 + Math.random() * 4; espantats++;
          const ex = (o.x - jugador.x) / (d || 1), ez = (o.z - jugador.z) / (d || 1);
          o.vx = ex * 5 + (Math.random() - 0.5) * 2; o.vz = ez * 5 + (Math.random() - 0.5) * 2; o.vy = 4.5 + Math.random() * 2;
          o.a1.visible = o.a2.visible = true; o.g.rotation.y = Math.atan2(o.vx, o.vz);
        } else if (o.t < 0) {
          // un petit salt o picotejar
          if (Math.random() < 0.5) { const an = Math.random() * 6.28, nx = o.x + Math.cos(an) * 0.4, nz = o.z + Math.sin(an) * 0.4; if (!this.mon.col.dins(nx, nz) && Math.hypot(nx - o.cx, nz - o.cz) < 9) { o.x = nx; o.z = nz; o.g.rotation.y = an; } }
          o.t = 0.4 + Math.random() * 1.6;
        }
        o.fase += dt * 9;
        o.g.children[0].rotation.x = Math.max(0, Math.sin(o.fase)) * 0.5 * (o.t % 1 < 0.3 ? 1 : 0);
      } else if (o.estat === 'vola') {
        o.t -= dt; o.fase += dt * 30;
        o.vy -= dt * (o.t > 2.5 ? 1 : 3.5);
        o.x += o.vx * dt; o.z += o.vz * dt; o.y = Math.max(0, o.y + o.vy * dt);
        const bat = Math.sin(o.fase) * 0.9; o.a1.rotation.z = bat; o.a2.rotation.z = -bat;
        if (o.t < 2.5) { // torna cap al seu lloc
          const tx = o.cx - o.x, tz = o.cz - o.z, l = Math.hypot(tx, tz) || 1;
          o.vx += (tx / l * 4 - o.vx) * dt * 1.5; o.vz += (tz / l * 4 - o.vz) * dt * 1.5; o.g.rotation.y = Math.atan2(o.vx, o.vz);
          if (o.y <= 0.01 && o.t < 0.5) { o.estat = 'terra'; o.y = 0; o.a1.visible = o.a2.visible = false; o.t = 1; if (this.mon.col.dins(o.x, o.z)) { o.x = o.cx; o.z = o.cz; } }
        }
      }
      o.g.position.set(o.x, o.y, o.z);
    }
    if (espantats) so?.aleteig(Math.min(1, espantats / 6));
  }
}

// ======================= El Monestir: rosassa, portalada i campanar =======================
function texturaRosassa() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d');
  const g = x.createRadialGradient(256, 256, 20, 256, 256, 256); g.addColorStop(0, '#f6c66a'); g.addColorStop(0.5, '#b8543a'); g.addColorStop(1, '#2e3f78');
  x.fillStyle = g; x.beginPath(); x.arc(256, 256, 250, 0, 7); x.fill();
  x.strokeStyle = '#d8c7a6'; x.lineCap = 'round';
  x.lineWidth = 16; x.beginPath(); x.arc(256, 256, 244, 0, 7); x.stroke();
  x.lineWidth = 12; x.beginPath(); x.arc(256, 256, 70, 0, 7); x.stroke();
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; x.lineWidth = 9; x.beginPath(); x.moveTo(256 + Math.cos(a) * 70, 256 + Math.sin(a) * 70); x.lineTo(256 + Math.cos(a) * 240, 256 + Math.sin(a) * 240); x.stroke(); x.lineWidth = 6; x.beginPath(); x.arc(256 + Math.cos(a + 0.2) * 190, 256 + Math.sin(a + 0.2) * 190, 30, 0, 7); x.stroke(); }
  x.lineWidth = 6; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; x.beginPath(); x.arc(256 + Math.cos(a) * 35, 256 + Math.sin(a) * 35, 18, 0, 7); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function texturaRetolMonestir() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#2a2622'; x.fillRect(0, 0, 1024, 256);
  x.fillStyle = '#e8dcc2'; x.textAlign = 'center';
  x.font = '700 84px "Mona Sans", sans-serif'; x.fillText('Monestir de Sant Cugat', 512, 120);
  x.font = '500 40px "Mona Sans", sans-serif'; x.fillText('Segle IX · Romànic i gòtic · Plaça d’Octavià', 512, 190);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function monestir(escena, mon, dades) {
  const esg = dades.b.find(b => b.n && /Esgl.*Octavi/.test(b.n));
  const camp = dades.b.find(b => b.h >= 40);
  const pedra = new THREE.MeshStandardMaterial({ color: 0xcdb68e, roughness: 0.85 });
  const fosc = new THREE.MeshStandardMaterial({ color: 0x1b1714, roughness: 1 });
  if (esg) {
    // la façana oest és el costat llarg que mira més cap a l'oest
    const p = esg.p, cx = p.reduce((s, q) => s + q[0], 0) / p.length, cz = p.reduce((s, q) => s + q[1], 0) / p.length;
    let millor = null;
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 10) continue;
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
      let nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l; if (nx * (mx - cx) + nz * (mz - cz) < 0) { nx = -nx; nz = -nz; }
      const punt = -nx * 1 + l * 0.01; if (!millor || punt > millor.punt) millor = { mx, mz, nx, nz, l, punt };
    }
    const { mx, mz, nx, nz } = millor, rot = Math.atan2(nx, nz);
    monestir.facana = { mx, mz, nx, nz };
    const ros = new THREE.Group();
    const vidre = new THREE.Mesh(new THREE.CircleGeometry(2.6, 48), new THREE.MeshStandardMaterial({ map: texturaRosassa(), emissive: 0xffffff, emissiveMap: texturaRosassa(), emissiveIntensity: 0.25, roughness: 0.3 }));
    const anell = new THREE.Mesh(new THREE.TorusGeometry(2.75, 0.28, 10, 48), pedra);
    const anell2 = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.18, 8, 48), pedra);
    vidre.position.z = 0.02; ros.add(vidre, anell, anell2);
    ros.position.set(mx + nx * 0.12, 13.2, mz + nz * 0.12); ros.rotation.y = rot; escena.add(ros);
    // portalada amb arquivoltes
    const port = new THREE.Group();
    const forat = new THREE.Shape(); forat.moveTo(-1.4, 0); forat.lineTo(-1.4, 3.2); forat.absarc(0, 3.2, 1.4, Math.PI, 0, true); forat.lineTo(1.4, 0); forat.closePath();
    const porta = new THREE.Mesh(new THREE.ShapeGeometry(forat, 16), fosc); porta.position.z = 0.03; port.add(porta);
    for (let k = 0; k < 4; k++) {
      const r = 1.6 + k * 0.32;
      const arc = new THREE.Mesh(new THREE.TorusGeometry(r, 0.13, 6, 24, Math.PI), pedra); arc.position.set(0, 3.2, 0.05 + k * 0.06); port.add(arc);
      for (const s of [-1, 1]) { const col = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 3.2, 8), pedra); col.position.set(s * r, 1.6, 0.05 + k * 0.06); port.add(col); }
    }
    port.position.set(mx + nx * 0.05, 0, mz + nz * 0.05); port.rotation.y = rot; escena.add(port);
    // rètol a la plaça
    const peu = new THREE.Group();
    const placa = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshStandardMaterial({ map: texturaRetolMonestir(), roughness: 0.6 }));
    const suport = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.7, 0.08), new THREE.MeshStandardMaterial({ color: 0x2a2622, roughness: 0.5, metalness: 0.4 }));
    placa.position.set(0, 1.25, 0.045); suport.position.y = 1.25;
    const pals = [-1, 1].map(s => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1, 0.07), suport.material); m.position.set(s * 1.1, 0.5, 0); return m; });
    peu.add(suport, placa, ...pals);
    const rx = mx + nx * 9 + (nz) * 5, rz = mz + nz * 9 - nx * 5;
    peu.position.set(rx, 0, rz); peu.rotation.y = rot; escena.add(peu); mon.col.afegeixCercle(rx, rz, 0.6);
    monestir.placa = [mx + nx * 14, mz + nz * 14];
  }
  if (camp) {
    // obertures del campanar
    const p = camp.p, ccw = area(p) > 0;
    const finestra = new THREE.Shape(); finestra.moveTo(-0.45, 0); finestra.lineTo(-0.45, 1.6); finestra.absarc(0, 1.6, 0.45, Math.PI, 0, true); finestra.lineTo(0.45, 0); finestra.closePath();
    const gF = new THREE.ShapeGeometry(finestra, 8);
    for (let i = 0; i < p.length; i++) {
      let a = p[i], b = p[(i + 1) % p.length]; if (ccw) [a, b] = [b, a];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, nx = -dz, nz = dx;
      for (const [hy, n] of [[33.5, 2], [28.5, 2], [23.5, 1]]) for (let k = 0; k < n; k++) {
        const t = (k + 1) / (n + 1);
        const m = new THREE.Mesh(gF, fosc); m.position.set(a[0] + (b[0] - a[0]) * t + nx * 0.04, hy, a[1] + (b[1] - a[1]) * t + nz * 0.04); m.rotation.y = Math.atan2(nx, nz); escena.add(m);
      }
      // cornisa
      const c = new THREE.Mesh(new THREE.BoxGeometry(l + 0.5, 0.35, 0.5), pedra);
      c.position.set((a[0] + b[0]) / 2 + nx * 0.15, 37, (a[1] + b[1]) / 2 + nz * 0.15); c.rotation.y = Math.atan2(dx, dz) + Math.PI / 2; escena.add(c);
    }
    monestir.campanar = [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
  }
}

// ======================= So =======================
export class So {
  constructor() { this.actiu = false; this.mut = false; try { this.mut = localStorage.getItem('octavia-mut') === '1'; } catch { } }
  inicia() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ctx = this.ctx = new AC();
    this.mestre = ctx.createGain(); this.mestre.gain.value = this.mut ? 0 : 0.9; this.mestre.connect(ctx.destination);
    // soroll marró en bucle
    const buf = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate), d = buf.getChannelData(0);
    let ult = 0; for (let i = 0; i < d.length; i++) { ult = (ult + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = ult * 3.5; }
    const blanc = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), w = blanc.getChannelData(0); for (let i = 0; i < w.length; i++) w[i] = Math.random() * 2 - 1;
    this.blanc = blanc;
    const font = (b) => { const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.start(); return s; };
    // brogit de ciutat
    const brogit = font(buf), fb = ctx.createBiquadFilter(); fb.type = 'lowpass'; fb.frequency.value = 500;
    this.gBrogit = ctx.createGain(); this.gBrogit.gain.value = 0.22; brogit.connect(fb).connect(this.gBrogit).connect(this.mestre);
    // murmuri de gent
    const veus = font(blanc), fv = ctx.createBiquadFilter(); fv.type = 'bandpass'; fv.frequency.value = 700; fv.Q.value = 1.4;
    this.gVeus = ctx.createGain(); this.gVeus.gain.value = 0; veus.connect(fv).connect(this.gVeus).connect(this.mestre);
    this.fVeus = fv;
    // motors (tres cotxes més propers)
    this.motors = [0, 1, 2].map(() => {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 45;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260;
      const g = ctx.createGain(); g.gain.value = 0; o.connect(f).connect(g).connect(this.mestre); o.start();
      const n = font(buf), gn = ctx.createGain(); gn.gain.value = 0; n.connect(gn).connect(this.mestre);
      return { o, g, gn };
    });
    this.actiu = true; this.passT = 0; this.campT = 8;
  }
  silencia(m) { this.mut = m; try { localStorage.setItem('octavia-mut', m ? '1' : '0'); } catch { } if (this.mestre) this.mestre.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.1); }
  cop(f = 600, dur = 0.06, vol = 0.25, tipus = 'bandpass') {
    if (!this.actiu) return;
    const ctx = this.ctx, s = ctx.createBufferSource(); s.buffer = this.blanc;
    const fl = ctx.createBiquadFilter(); fl.type = tipus; fl.frequency.value = f; fl.Q.value = 1.2;
    const g = ctx.createGain(), t = ctx.currentTime; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(fl).connect(g).connect(this.mestre); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  // sirena de la Guàrdia Urbana (0 = apagada, 0-1 = volum)
  sirena(vol) {
    if (!this.actiu) return;
    if (!this.oSir) {
      const ctx = this.ctx; this.oSir = ctx.createOscillator(); this.oSir.type = 'triangle'; this.oSir.frequency.value = 700;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.9; const lg = ctx.createGain(); lg.gain.value = 180; lfo.connect(lg).connect(this.oSir.frequency); lfo.start();
      this.gSir = ctx.createGain(); this.gSir.gain.value = 0; this.oSir.connect(this.gSir).connect(this.mestre); this.oSir.start();
    }
    this.gSir.gain.setTargetAtTime(vol * 0.09, this.ctx.currentTime, 0.2);
  }
  // motor del vehicle que condueixes (v = velocitat, tipus 'cotxe' | 'patinet' | 'bici' | null)
  motor(v, tipus) {
    if (!this.actiu) return;
    if (!this.oMot) {
      const ctx = this.ctx; this.oMot = ctx.createOscillator(); this.oMot.type = 'sawtooth';
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
      this.gMot = ctx.createGain(); this.gMot.gain.value = 0; this.oMot.connect(f).connect(this.gMot).connect(this.mestre); this.oMot.start();
    }
    const t = this.ctx.currentTime;
    if (tipus === 'cotxe') { this.oMot.frequency.setTargetAtTime(38 + Math.abs(v) * 7, t, 0.1); this.gMot.gain.setTargetAtTime(0.07, t, 0.2); }
    else if (tipus === 'patinet') { this.oMot.frequency.setTargetAtTime(180 + Math.abs(v) * 30, t, 0.1); this.gMot.gain.setTargetAtTime(Math.min(0.025, Math.abs(v) * 0.005), t, 0.2); }
    else this.gMot.gain.setTargetAtTime(0, t, 0.2);
  }
  pas(corre) { this.cop(corre ? 900 : 650 + Math.random() * 200, corre ? 0.07 : 0.05, corre ? 0.22 : 0.14); }
  aleteig(f) { for (let i = 0; i < 6; i++) setTimeout(() => this.cop(1800, 0.04, 0.12 * f), i * 45); }
  clàxon(vol = 0.25) {
    if (!this.actiu) return;
    const ctx = this.ctx, t = ctx.currentTime, g = ctx.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * 0.25, t + 0.02); g.gain.setValueAtTime(vol * 0.25, t + 0.35); g.gain.linearRampToValueAtTime(0, t + 0.42);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1800; f.connect(g).connect(this.mestre);
    for (const fr of [405, 508]) { const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = fr; o.connect(f); o.start(t); o.stop(t + 0.45); }
  }
  borda(vol = 0.3) {
    if (!this.actiu) return;
    const ctx = this.ctx;
    for (let k = 0; k < 2; k++) {
      const t = ctx.currentTime + k * 0.22, o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(520, t); o.frequency.exponentialRampToValueAtTime(260, t + 0.12);
      f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 2;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * 0.35, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      o.connect(f).connect(g).connect(this.mestre); o.start(t); o.stop(t + 0.2);
    }
  }
  pluck(freq, vol = 0.3) {
    if (!this.actiu || vol < 0.01) return;
    const ctx = this.ctx, t = ctx.currentTime;
    for (const [m, a] of [[1, 1], [2, 0.35], [3, 0.15]]) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = m === 1 ? 'triangle' : 'sine'; o.frequency.value = freq * m;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * a * 0.3, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2 / m);
      o.connect(g).connect(this.mestre); o.start(t); o.stop(t + 1.3);
    }
  }
  avisEmbolic() {
    if (!this.actiu) return;
    [660, 880].forEach((f, k) => setTimeout(() => this.pluck(f, 0.35), k * 120));
  }
  campana(vol) {
    if (!this.actiu || vol < 0.01) return;
    const ctx = this.ctx, t = ctx.currentTime;
    for (const [r, a, dur] of [[0.5, 0.5, 6], [1, 1, 4.5], [1.19, 0.5, 3], [1.5, 0.35, 2.5], [2, 0.3, 2], [2.52, 0.2, 1.5], [3.01, 0.12, 1.2]]) {
      const o = ctx.createOscillator(); o.frequency.value = 330 * r; const g = ctx.createGain();
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * a * 0.12, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(this.mestre); o.start(t); o.stop(t + dur + 0.1);
    }
  }
  update(dt, { jugador, caminant, corrent, cotxes, gentAprop, campanar }) {
    if (!this.actiu) return;
    const t = this.ctx.currentTime;
    // passos
    if (caminant) { this.passT -= dt; if (this.passT <= 0) { this.pas(corrent); this.passT = corrent ? 0.32 : 0.52; } } else this.passT = 0.05;
    // gent
    this.gVeus.gain.setTargetAtTime(Math.min(0.06, gentAprop * 0.009) * (0.6 + 0.4 * Math.sin(t * 0.7) * Math.sin(t * 1.9)), t, 0.3);
    this.fVeus.frequency.setTargetAtTime(600 + 300 * Math.sin(t * 1.3), t, 0.2);
    // motors
    cotxes.forEach(({ c, d }, i) => {
      const m = this.motors[i]; if (!m) return;
      const vol = Math.max(0, 1 - d / 45) ** 2;
      m.g.gain.setTargetAtTime(vol * (0.05 + c.v * 0.006), t, 0.15);
      m.gn.gain.setTargetAtTime(vol * c.v * 0.004, t, 0.15);
      m.o.frequency.setTargetAtTime(38 + c.v * 6 + i * 3, t, 0.2);
    });
    // campanes del monestir cada minut i mig
    if (campanar) {
      this.campT -= dt;
      if (this.campT <= 0) {
        const d = Math.hypot(campanar[0] - jugador.x, campanar[1] - jugador.z), vol = Math.max(0.08, 1 - d / 420);
        for (let i = 0; i < 4; i++) setTimeout(() => this.campana(vol), i * 1700);
        this.campT = 90;
      }
    }
  }
}

