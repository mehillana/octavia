// Llocs i elements reconeixibles del centre de Sant Cugat (posicions d'OpenStreetMap):
// creu de terme, monòlit a Clavé, fonts, xiprers de la plaça, rètols dels edificis amb nom
// i dels noms de les places. També diu quin lloc conegut tens a prop (per al rètol de la pantalla).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const EXTRES = [
  { n: 'Monòlit a Josep Anselm Clavé', x: -279, z: 42, k: 'monolit' },
];

function area(p) { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; }
function pSeg(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
  return [a[0] + dx * t, a[1] + dz * t];
}
// paret exterior més propera (normal cap a fora)
function paret(edificis, x, z, maxD, minL, nomesEd) {
  let millor = null, bd = maxD;
  for (const ed of nomesEd ? [nomesEd] : edificis) {
    if (!nomesEd && (Math.abs(ed.cx - x) > 70 || Math.abs(ed.cz - z) > 70)) continue;
    const pp = ed.p, ccw = area(pp) > 0;
    for (let i = 0; i < pp.length; i++) {
      let a = pp[i], b = pp[(i + 1) % pp.length]; if (ccw) [a, b] = [b, a];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < minL) continue;
      const q = pSeg(x, z, a, b), d = Math.hypot(q[0] - x, q[1] - z);
      if (d < bd) { bd = d; const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l; millor = { q, dx, dz, nx: -dz, nz: dx, l, ed }; }
    }
  }
  return millor;
}

function texturaNom(text, sub, fons = '#f3ede0', tinta = '#3a2a1c', w = 1024, h = 256) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.fillStyle = fons; x.fillRect(0, 0, w, h);
  x.strokeStyle = tinta; x.globalAlpha = 0.6; x.lineWidth = 6; x.strokeRect(14, 14, w - 28, h - 28); x.globalAlpha = 1;
  x.fillStyle = tinta; x.textAlign = 'center'; x.textBaseline = 'middle';
  let mida = h * 0.36; x.font = `700 ${mida}px "Mona Sans", system-ui, sans-serif`;
  while (x.measureText(text).width > w * 0.9 && mida > 18) { mida -= 2; x.font = `700 ${mida}px "Mona Sans", system-ui, sans-serif`; }
  x.fillText(text, w / 2, sub ? h * 0.42 : h / 2);
  if (sub) { x.font = `500 ${h * 0.13}px "Mona Sans", system-ui, sans-serif`; x.globalAlpha = 0.75; x.fillText(sub, w / 2, h * 0.74); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function fites(escena, mon, dades, monestir) {
  const pedra = new THREE.MeshStandardMaterial({ color: 0xc8b38f, roughness: 0.9 });
  const pedraFosca = new THREE.MeshStandardMaterial({ color: 0x9d8f78, roughness: 0.95 });
  const ferro = new THREE.MeshStandardMaterial({ color: 0x24362c, roughness: 0.45, metalness: 0.5 });
  const llocs = [];   // {n, x, z, r}
  const posa = (o, x, z) => { o.position.set(x, 0, z); o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); escena.add(o); };

  // --- Creu de terme: graonada octogonal, fust i creu gòtica ---
  for (const f of dades.fites || []) {
    if (f.k !== 'wayside_cross') continue;
    const g = new THREE.Group();
    [[2.2, 0.35], [1.7, 0.35], [1.2, 0.35]].forEach(([r, h], i) => { const s = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 8), i % 2 ? pedra : pedraFosca); s.position.y = h / 2 + i * h; g.add(s); });
    const fust = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 4.2, 8), pedra); fust.position.y = 1.05 + 2.1; g.add(fust);
    const capitell = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.25, 0.6, 8), pedra); capitell.position.y = 5.55; g.add(capitell);
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.5, 0.22), pedra); v.position.y = 6.55; g.add(v);
    const hz = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.22, 0.22), pedra); hz.position.y = 6.75; g.add(hz);
    for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), pedra); b.position.set(s * 0.6, 6.75, 0); g.add(b); }
    posa(g, f.x, f.z); mon.col.afegeixCercle(f.x, f.z, 2.2);
    llocs.push({ n: 'Creu de terme', x: f.x, z: f.z, r: 12 });
  }

  // --- Monòlit a Clavé ---
  for (const e of EXTRES) {
    if (e.k !== 'monolit' || mon.col.dins(e.x, e.z)) continue;
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.4, 1.0), pedraFosca); base.position.y = 0.2; g.add(base);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.2, 0.55), pedra); m.position.y = 2.0; g.add(m);
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.35), new THREE.MeshStandardMaterial({ map: texturaNom('J. A. CLAVÉ', '1824 · 1874', '#b08d57', '#2a1d10', 512, 256), metalness: 0.6, roughness: 0.4 }));
    pl.position.set(0, 2.1, 0.28); g.add(pl);
    posa(g, e.x, e.z); mon.col.afegeixCercle(e.x, e.z, 0.9);
    llocs.push({ n: e.n, x: e.x, z: e.z, r: 10 });
  }

  // --- Fonts d'aigua (ferro colat verd fosc) ---
  {
    const peu = new THREE.CylinderGeometry(0.22, 0.3, 1.0, 10); peu.translate(0, 0.5, 0);
    const cos = new THREE.CylinderGeometry(0.16, 0.2, 0.5, 10); cos.translate(0, 1.25, 0);
    const cap = new THREE.SphereGeometry(0.2, 10, 8); cap.translate(0, 1.6, 0);
    const bec = new THREE.CylinderGeometry(0.03, 0.03, 0.25, 6); bec.rotateX(Math.PI / 2); bec.translate(0, 1.05, 0.25);
    const pica = new THREE.CylinderGeometry(0.3, 0.25, 0.12, 12); pica.translate(0, 0.2, 0.35);
    const g = mergeGeometries([peu, cos, cap, bec, pica], false);
    const fonts = (dades.fonts || []).filter(([x, z]) => !mon.col.dins(x, z));
    const im = new THREE.InstancedMesh(g, ferro, Math.max(1, fonts.length));
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
    fonts.forEach(([x, z], i) => { e.set(0, i * 1.7, 0); q.setFromEuler(e); p.set(x, 0, z); m4.compose(p, q, s); im.setMatrixAt(i, m4); mon.col.afegeixCercle(x, z, 0.35); });
    im.count = fonts.length; im.castShadow = true; escena.add(im);
  }

  // --- Xiprers a la plaça d'Octavià (davant del Palau Abacial) ---
  if (monestir.facana) {
    const { mx, mz, nx, nz } = monestir.facana;
    const tronc = new THREE.CylinderGeometry(0.12, 0.18, 1.4, 6); tronc.translate(0, 0.7, 0);
    const copa = new THREE.SphereGeometry(1, 10, 10); const pp = copa.attributes.position;
    for (let i = 0; i < pp.count; i++) { const y = pp.getY(i); const k = 1 - Math.max(0, y) * 0.55; pp.setXYZ(i, pp.getX(i) * 0.95 * k, y * 5.2 + 6.2, pp.getZ(i) * 0.95 * k); }
    copa.computeVertexNormals();
    const cg = mergeGeometries([tronc.toNonIndexed(), copa.toNonIndexed()], false);
    const mat = new THREE.MeshStandardMaterial({ color: 0x2c4a2a, roughness: 0.95 });
    const pts = [];
    for (const lat of [-1, 1]) for (let k = 0; k < 4; k++) {
      const d = 6 + k * 5, side = 16;
      pts.push([mx + nx * d + nz * side * lat, mz + nz * d - nx * side * lat]);
    }
    const ok = pts.filter(([x, z]) => !mon.col.dins(x, z) && !mon.col.dins(x + 1, z) && !mon.col.dins(x, z + 1));
    const im = new THREE.InstancedMesh(cg, mat, Math.max(1, ok.length));
    const m4 = new THREE.Matrix4();
    ok.forEach(([x, z], i) => { const sc = 0.9 + (i % 3) * 0.08; m4.makeScale(sc, sc, sc).setPosition(x, 0, z); im.setMatrixAt(i, m4); mon.col.afegeixCercle(x, z, 0.8); });
    im.count = ok.length; im.castShadow = true; escena.add(im);
    llocs.push({ n: 'Monestir de Sant Cugat', x: mx + nx * 10, z: mz + nz * 10, r: 20 });
  }

  // --- Rètols dels edificis amb nom ---
  const fetes = new Set();
  for (const ed of mon.edificis) {
    // només llocs públics i monuments: cap nom de botiga ni de negoci
    if (!ed.n || fetes.has(ed.n) || /Esgl/.test(ed.n) || !/Mercat|Casa de Cultura|Palau|Turisme|Monestir|Museu|Sala |Casa museu|Torre|Biblioteca|Ajuntament|Escola|Claustre/.test(ed.n)) continue;
    // la paret més llarga que dona a un carrer (lluny d'altres edificis)
    let millor = null;
    const pp = ed.p, ccw = area(pp) > 0;
    for (let i = 0; i < pp.length; i++) {
      let a = pp[i], b = pp[(i + 1) % pp.length]; if (ccw) [a, b] = [b, a];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 4) continue;
      const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, nx = -dz, nz = dx, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
      if (mon.col.dins(mx + nx * 2.5, mz + nz * 2.5)) continue;
      if (!millor || l > millor.l) millor = { mx, mz, nx, nz, l };
    }
    if (!millor) continue;
    fetes.add(ed.n);
    const gran = /Mercat/.test(ed.n);
    const w = Math.min(gran ? 9 : 4.2, millor.l - 1), h = w / 4;
    const sub = gran ? 'Sant Cugat del Vallès' : /Palau Abacial/.test(ed.n) ? 'Monestir de Sant Cugat' : /Turisme/.test(ed.n) ? 'Torre de la muralla' : null;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: texturaNom(ed.n, sub, gran ? '#7d1f1a' : '#f3ede0', gran ? '#fff4e0' : '#3a2a1c'), roughness: 0.6 }));
    m.position.set(millor.mx + millor.nx * 0.08, Math.min(ed.h - h, gran ? 4.6 : 3.9), millor.mz + millor.nz * 0.08);
    m.rotation.y = Math.atan2(millor.nx, millor.nz);
    escena.add(m);
    llocs.push({ n: ed.n, x: ed.cx, z: ed.cz, r: Math.sqrt(Math.abs(area(ed.p))) * 0.7 + 8 });
  }

  // --- Noms de les places: placa a la paret més propera ---
  const placaMat = new Map();
  for (const a of dades.a) {
    if (!a.n || a.k !== 'placa' || placaMat.has(a.n)) continue;
    const cx = a.p.reduce((s, q) => s + q[0], 0) / a.p.length, cz = a.p.reduce((s, q) => s + q[1], 0) / a.p.length;
    const pr = paret(mon.edificis, cx, cz, 35, 3);
    llocs.push({ n: a.n, x: cx, z: cz, r: Math.sqrt(Math.abs(area(a.p))) * 0.6 + 4 });
    if (!pr) continue;
    const mat = new THREE.MeshStandardMaterial({ map: texturaNom(a.n, 'Sant Cugat del Vallès', '#f7f4ee', '#1b2f5a', 640, 250), roughness: 0.45 });
    placaMat.set(a.n, mat);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.51), mat);
    m.position.set(pr.q[0] + pr.nx * 0.05, 3.05, pr.q[1] + pr.nz * 0.05); m.rotation.y = Math.atan2(pr.nx, pr.nz);
    escena.add(m);
  }
  for (const f of dades.p || []) if (f.n && ['museum', 'gallery'].includes(f.k)) llocs.push({ n: f.n, x: f.x, z: f.z, r: 9 });

  fites.llocs = llocs;
  // lloc conegut més proper dins del seu radi (o null)
  fites.on = (x, z) => {
    let millor = null, bd = Infinity;
    for (const l of llocs) { const d = Math.hypot(l.x - x, l.z - z); if (d < l.r && d < bd) { bd = d; millor = l.n; } }
    return millor;
  };
  return llocs;
}
