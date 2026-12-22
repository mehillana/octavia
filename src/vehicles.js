// Vehicles: bicis i patinets de lloguer, cotxes compartits, el cotxe de la Guàrdia Urbana
// i els fugitius de les persecucions (que van pels carrils dels cotxes).
import * as THREE from 'three';
import { geometriaCotxe, enPunt } from './ambient.js';

export const TIPUS = {
  bici:    { nom: 'la bici', vmax: 8.8, acc: 4.2, fre: 10, gir: 2.5, radi: 0.42, cam: 5.6, preu: 1, alt: 0.32 },
  patinet: { nom: 'el patinet', vmax: 7.6, acc: 6.0, fre: 9, gir: 3.0, radi: 0.38, cam: 5.4, preu: 1, alt: 0.16 },
  cotxe:   { nom: 'el cotxe', vmax: 15, acc: 6.5, fre: 13, gir: 1.85, radi: 1.0, cam: 8.6, preu: 2, alt: 0 },
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

let gCotxe = null;
const mats = {};
function mat(k, f) { return mats[k] || (mats[k] = f()); }

function malla(g, m) { const o = new THREE.Mesh(g, m); o.castShadow = true; return o; }
function construeix(tipus, color) {
  const g = new THREE.Group();
  const negre = mat('negre', () => new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.6 }));
  const pintura = mat('p' + color, () => new THREE.MeshPhysicalMaterial({ color, roughness: 0.35, metalness: 0.45, clearcoat: 1 }));
  if (tipus === 'bici') {
    for (const z of [-0.52, 0.52]) { const r = malla(new THREE.TorusGeometry(0.34, 0.035, 8, 24), negre); r.rotation.y = Math.PI / 2; r.position.set(0, 0.34, z); g.add(r); }
    const tub = (z1, y1, z2, y2, gr = 0.026, m = pintura) => { const l = Math.hypot(z2 - z1, y2 - y1); const t = malla(new THREE.CylinderGeometry(gr, gr, l, 6), m); t.position.set(0, (y1 + y2) / 2, (z1 + z2) / 2); t.rotation.x = Math.atan2(z2 - z1, y2 - y1); g.add(t); };
    tub(-0.52, 0.34, -0.06, 0.78); tub(-0.06, 0.78, 0.44, 0.76); tub(-0.52, 0.34, 0.08, 0.34); tub(0.08, 0.34, -0.06, 0.78); tub(0.08, 0.34, 0.44, 0.76); tub(0.44, 0.76, 0.52, 0.34); tub(0.44, 0.76, 0.42, 1.02);
    const manillar = malla(new THREE.CylinderGeometry(0.02, 0.02, 0.56, 6), negre); manillar.rotation.z = Math.PI / 2; manillar.position.set(0, 1.02, 0.42); g.add(manillar);
    const selle = malla(new THREE.BoxGeometry(0.14, 0.05, 0.26), negre); selle.position.set(0, 0.82, -0.08); g.add(selle);
    const cist = malla(new THREE.BoxGeometry(0.34, 0.2, 0.28), pintura); cist.position.set(0, 0.92, 0.62); g.add(cist);
  } else if (tipus === 'patinet') {
    for (const z of [-0.42, 0.42]) { const r = malla(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 14), negre); r.rotation.z = Math.PI / 2; r.position.set(0, 0.1, z); g.add(r); }
    const plat = malla(new THREE.BoxGeometry(0.17, 0.05, 0.82), pintura); plat.position.y = 0.14; g.add(plat);
    const tija = malla(new THREE.CylinderGeometry(0.022, 0.022, 1.0, 6), negre); tija.position.set(0, 0.62, 0.42); tija.rotation.x = -0.12; g.add(tija);
    const man = malla(new THREE.CylinderGeometry(0.02, 0.02, 0.48, 6), negre); man.rotation.z = Math.PI / 2; man.position.set(0, 1.1, 0.48); g.add(man);
  } else {
    gCotxe = gCotxe || geometriaCotxe();
    const vidre = mat('vidre', () => new THREE.MeshPhysicalMaterial({ color: 0x1a2430, roughness: 0.08, metalness: 0.2, clearcoat: 1 }));
    g.add(malla(gCotxe.cos, pintura), new THREE.Mesh(gCotxe.vid, vidre), new THREE.Mesh(gCotxe.rodes, negre),
      new THREE.Mesh(gCotxe.davant, mat('llumD', () => new THREE.MeshBasicMaterial({ color: 0xfff6dd }))),
      new THREE.Mesh(gCotxe.darrere, mat('llumR', () => new THREE.MeshBasicMaterial({ color: 0xff3030 }))));
  }
  return g;
}

export class Vehicle {
  constructor(escena, tipus, x, z, rumb, color = 0x2aa6d8, { policia = false, lloguer = true } = {}) {
    this.tipus = tipus; this.t = TIPUS[tipus]; this.escena = escena;
    this.grup = construeix(tipus, policia ? 0xf4f4f2 : color);
    this.x = x; this.z = z; this.rumb = rumb; this.v = 0; this.ocupat = false; this.lloguer = lloguer; this.pagat = false;
    if (policia) {
      const blau = new THREE.MeshStandardMaterial({ color: 0x1f4fa8, roughness: 0.4 });
      const franja = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.16, 4.0), blau); franja.position.y = 0.72; this.grup.add(franja);
      this.llumA = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.2), new THREE.MeshBasicMaterial({ color: 0x2060ff }));
      this.llumB = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.2), new THREE.MeshBasicMaterial({ color: 0x2060ff }));
      this.llumA.position.set(-0.22, 1.52, -0.3); this.llumB.position.set(0.22, 1.52, -0.3); this.grup.add(this.llumA, this.llumB);
    }
    escena.add(this.grup); this.sync();
  }
  sync() { this.grup.position.set(this.x, 0, this.z); this.grup.rotation.y = this.rumb; }
  // conducció arcade: accel -1..1, gir -1..1 (positiu = esquerra); retorna la força del xoc (0 si no n'hi ha)
  conduix(dt, accel, gir, col, lim, turbo = false) {
    const t = this.t, vmax = t.vmax * (turbo ? 1.18 : 1);
    if (accel > 0.05) this.v += (this.v < 0 ? t.fre : t.acc) * accel * dt;
    else if (accel < -0.05) this.v += (this.v > 0.3 ? -t.fre : -t.acc * 0.6) * -accel * dt;
    else this.v -= Math.sign(this.v) * Math.min(Math.abs(this.v), (this.tipus === 'cotxe' ? 2.5 : 1.6) * dt);
    this.v = clamp(this.v, -t.vmax * 0.35, vmax);
    const efecte = clamp(Math.abs(this.v) / 2.5, 0, 1) * Math.sign(this.v || 1);
    this.rumb = angle(this.rumb + gir * t.gir * efecte * dt * (1 - 0.3 * Math.min(1, Math.abs(this.v) / t.vmax)));
    const nx = this.x + Math.sin(this.rumb) * this.v * dt, nz = this.z + Math.cos(this.rumb) * this.v * dt;
    let [rx, rz] = col.resol(nx, nz, t.radi);
    if (this.tipus === 'cotxe') {   // dos cercles més: morro i cul
      for (const s of [1.25, -1.25]) {
        const fx = rx + Math.sin(this.rumb) * s, fz = rz + Math.cos(this.rumb) * s;
        const [gx, gz] = col.resol(fx, fz, 0.9); rx += gx - fx; rz += gz - fz;
      }
    }
    if (lim) { rx = clamp(rx, lim[0] + 2, lim[1] - 2); rz = clamp(rz, lim[2] + 2, lim[3] - 2); }
    const desv = Math.hypot(rx - nx, rz - nz);
    let xoc = 0;
    if (desv > 0.03 && Math.abs(this.v) > 1) { xoc = Math.abs(this.v); this.v *= desv > 0.12 ? 0.35 : 0.9; if (desv <= 0.12) xoc = 0; }
    this.x = rx; this.z = rz;
    // la bici i el patinet s'inclinen als revolts
    if (this.tipus !== 'cotxe') this.grup.rotation.z = -gir * clamp(Math.abs(this.v) / 6, 0, 1) * 0.22;
    this.sync(); return xoc;
  }
  treu() { this.escena.remove(this.grup); }
}

// ---------- Conductors automàtics ----------
// Persegueix un punt per carrers oberts: mira endavant i esquiva les parets
function pilota(veh, tx, tz, dt, col, lim, vObj) {
  const desitjat = Math.atan2(tx - veh.x, tz - veh.z);
  let gir = angle(desitjat - veh.rumb);
  const prova = (a, d) => !col.dins(veh.x + Math.sin(a) * d, veh.z + Math.cos(a) * d);
  if (!prova(veh.rumb, 5)) gir = prova(veh.rumb + 0.8, 5) ? 1 : prova(veh.rumb - 0.8, 5) ? -1 : (veh.atrapat = (veh.atrapat || 0) + dt, 1);
  else veh.atrapat = 0;
  const frena = Math.abs(gir) > 1.2 ? 0.45 : 1;
  const accel = veh.atrapat > 1.5 ? -1 : (veh.v < vObj * frena ? 1 : -0.3);
  if (veh.atrapat > 2.6) veh.atrapat = 0;
  return veh.conduix(dt, accel, clamp(gir * 2, -1, 1), col, lim);
}

// Cotxe de la Guàrdia Urbana: et segueix quan l'enrenou és alt
export class CotxePolicia {
  constructor(escena, x, z, rumb) { this.veh = new Vehicle(escena, 'cotxe', x, z, rumb, 0xffffff, { policia: true, lloguer: false }); this.t = 0; this.aprop = 0; this.marxa = false; }
  get x() { return this.veh.x; } get z() { return this.veh.z; }
  update(dt, objectiu, col, lim) {
    this.t += dt;
    const on = Math.floor(this.t * 6) % 2 === 0;
    this.veh.llumA.material.color.setHex(on ? 0x2060ff : 0xffffff); this.veh.llumB.material.color.setHex(on ? 0xffffff : 0x2060ff);
    if (this.marxa) { pilota(this.veh, this.x + Math.sin(this.veh.rumb) * 30, this.z + Math.cos(this.veh.rumb) * 30, dt, col, lim, 8); return 0; }
    const d = Math.hypot(objectiu.x - this.x, objectiu.z - this.z);
    pilota(this.veh, objectiu.x, objectiu.z, dt, col, lim, d < 10 ? Math.max(3, d * 0.9) : 12.5);
    return d;
  }
  treu() { this.veh.treu(); }
}

// Fugitiu: va pels carrils dels cotxes i, a cada cruïlla, tria el camí que l'allunya més de tu
export class Fugitiu {
  constructor(escena, transit, tipus, x, z, { vmax, color = 0xf2c230, persona = null } = {}) {
    this.transit = transit; this.tipus = tipus;
    this.veh = new Vehicle(escena, tipus, x, z, 0, color, { lloguer: false });
    this.vmax = vmax ?? (tipus === 'cotxe' ? 12.6 : 6.9);
    this.persona = persona; this.atrapat = 0; this.fet = false;
    // carril més proper
    let millor = null, bd = Infinity;
    for (const c of transit.carrils) for (let i = 0; i < c.p.length; i++) {
      const d = Math.hypot(c.p[i][0] - x, c.p[i][1] - z); if (d < bd) { bd = d; millor = { c, s: c.c[i] }; }
    }
    this.carril = millor.c; this.s = millor.s; this.v = 0;
    const [px, pz, a] = enPunt(this.carril.p, this.carril.c, this.s); this.veh.x = px; this.veh.z = pz; this.veh.rumb = a; this.veh.sync();
  }
  get x() { return this.veh.x; } get z() { return this.veh.z; }
  update(dt, jugador) {
    const d = Math.hypot(jugador.x - this.x, jugador.z - this.z);
    // si t'allunyes, afluixa (perquè no s'escapi massa ràpid); si t'acostes, accelera
    const vObj = this.fet ? 0 : d < 25 ? this.vmax : d < 50 ? this.vmax * 0.8 : this.vmax * 0.55;
    this.v += clamp(vObj - this.v, -10 * dt, 4 * dt);
    this.s += this.v * dt;
    const L = this.carril.c[this.carril.c.length - 1];
    if (this.s >= L) {
      const ops = this.carril.seg.length ? this.carril.seg : this.transit.carrils.filter(k => k.r === this.carril.r && k !== this.carril);
      if (ops.length) {
        let tria = ops[0], bd = -1;
        for (const o of ops) { const f = o.p[Math.min(o.p.length - 1, 2)]; const dd = Math.hypot(f[0] - jugador.x, f[1] - jugador.z) + Math.random() * 12; if (dd > bd) { bd = dd; tria = o; } }
        this.carril = tria; this.s = 0;
      } else this.s = L;
    }
    const [x, z, a] = enPunt(this.carril.p, this.carril.c, this.s);
    this.veh.x = x; this.veh.z = z; this.veh.rumb += angle(a - this.veh.rumb) * Math.min(1, dt * 7); this.veh.v = this.v; this.veh.sync();
    if (this.veh.tipus !== 'cotxe') this.veh.grup.rotation.z = Math.sin(performance.now() / 300) * 0.05;
    if (this.persona) {
      this.persona.arrel.position.set(x, this.veh.t.alt, z); this.persona.rumb = this.veh.rumb; this.persona.arrel.rotation.y = this.veh.rumb;
      this.persona.arrel.visible = this.veh.tipus !== 'cotxe'; this.persona.anim('Idle'); this.persona.update(dt);
    }
    return d;
  }
  treu() { this.veh.treu(); }
}

// ---------- Gestor: vehicles de lloguer repartits pel barri i el que condueixes ----------
export class Vehicles {
  constructor(ctx) {
    this.ctx = ctx; this.llista = []; this.actual = null; this.marca = null; this.policia = null; this.xocT = 0;
    const { mon, transit, dades } = ctx;
    // bicis i patinets a les voreres, repartits; cotxes compartits als carrils
    const voreres = []; for (const c of mon.camins) for (let i = 0; i < c.length; i += 4) voreres.push(c[i]);
    const repartits = (llista, n, sep) => {
      const tria = [];
      for (let k = 0; k < 600 && tria.length < n; k++) { const q = llista[Math.floor(Math.random() * llista.length)]; if (!mon.col.dins(q[0], q[1]) && tria.every(t => Math.hypot(t[0] - q[0], t[1] - q[1]) > sep)) tria.push(q); }
      return tria;
    };
    const COLORS = [0x2aa6d8, 0xe63946, 0x2a9d8f, 0xf4a261];
    for (const [x, z] of repartits(voreres, 9, 55)) this.llista.push(new Vehicle(ctx.escena, 'bici', ...mon.col.resol(x, z, 0.5), Math.random() * 6.28, 0xd6302b));
    for (const [x, z] of repartits(voreres, 8, 60)) this.llista.push(new Vehicle(ctx.escena, 'patinet', ...mon.col.resol(x, z, 0.5), Math.random() * 6.28, 0x1f9d55));
    const pc = []; for (const c of transit.carrils) if (c.r.w >= 7) for (let i = 1; i < c.p.length; i++) pc.push([c.p[i][0], c.p[i][1], Math.atan2(c.p[i][0] - c.p[i - 1][0], c.p[i][1] - c.p[i - 1][1])]);
    repartits(pc, 4, 90).forEach(([x, z, a], i) => this.llista.push(new Vehicle(ctx.escena, 'cotxe', x, z, a, COLORS[i % COLORS.length])));
  }
  proper(x, z, d = 2.6) {
    let millor = null, bd = d;
    for (const v of this.llista) { if (v.ocupat) continue; const dd = Math.hypot(v.x - x, v.z - z) - (v.tipus === 'cotxe' ? 1.4 : 0); if (dd < bd) { bd = dd; millor = v; } }
    return millor;
  }
  indicaProper() {
    const j = this.ctx.jugador; let millor = null, bd = Infinity;
    for (const v of this.llista) if (v.tipus !== 'cotxe' && !v.ocupat) { const d = Math.hypot(v.x - j.x, v.z - j.z); if (d < bd) { bd = d; millor = v; } }
    if (millor) this.marca = millor;
  }
  cotxeHistoria(x, z) {
    const { mon, transit } = this.ctx; let millor = null, bd = Infinity;
    for (const c of transit.carrils) for (let i = 1; i < c.p.length; i++) { const d = Math.hypot(c.p[i][0] - x, c.p[i][1] - z); if (d < bd && d > 4) { bd = d; millor = [c.p[i][0], c.p[i][1], Math.atan2(c.p[i][0] - c.p[i - 1][0], c.p[i][1] - c.p[i - 1][1])]; } }
    if (!millor) return;
    const v = new Vehicle(this.ctx.escena, 'cotxe', millor[0], millor[1], millor[2], 0x2a9d8f); v.pagat = true; v.historia = true;
    this.llista.push(v); this.marca = v;
  }
  puja(v) {
    const c = this.ctx;
    if (v.lloguer && !v.pagat) {
      if (c.estat.diners < v.t.preu) { c.avis(`El lloguer costa ${v.t.preu} € i no en tens prou`); return false; }
      c.diners(-v.t.preu); v.pagat = true; c.avis(`Has llogat ${v.t.nom} (${v.t.preu} €). E per baixar-ne.`);
    } else c.avis('E per baixar.');
    this.actual = v; v.ocupat = true; if (this.marca === v) this.marca = null;
    c.jugador.arrel.visible = v.tipus !== 'cotxe';
    c.so?.cop(v.tipus === 'cotxe' ? 180 : 900, 0.08, 0.2);
    return true;
  }
  baixa() {
    const v = this.actual, c = this.ctx; if (!v) return;
    if (Math.abs(v.v) > 3) { c.avis('Frena abans de baixar!'); return; }
    v.v = 0; v.ocupat = false; this.actual = null;
    const s = v.tipus === 'cotxe' ? 1.6 : 0.8;
    const [x, z] = c.mon.col.resol(v.x + Math.cos(v.rumb) * s, v.z - Math.sin(v.rumb) * s, 0.35);
    c.jugador.arrel.position.set(x, 0, z); c.jugador.arrel.visible = true; c.jugador.rumb = v.rumb;
    c.so?.motor(0, null);
  }
  // conducció; input: { accel, gir, turbo }
  condueix(dt, input) {
    const v = this.actual, c = this.ctx, j = c.jugador;
    const xoc = v.conduix(dt, input.accel, input.gir, c.mon.col, c.dades.lim, input.turbo);
    this.xocT -= dt;
    if (xoc > 4 && this.xocT <= 0) { this.xocT = 0.6; c.so?.cop(v.tipus === 'cotxe' ? 120 : 300, 0.25, Math.min(0.6, xoc * 0.05), 'lowpass'); }
    j.arrel.position.set(v.x, v.t.alt, v.z); j.rumb = v.rumb; j.arrel.rotation.y = v.rumb;
    j.anim('Idle', 0.2);
    // atropellaments: la gent cau i l'enrenou puja
    if (Math.abs(v.v) > 2.5) {
      const r = v.tipus === 'cotxe' ? 1.9 : 0.9;
      for (const p of c.atropellables()) {
        if (p.caigut > 0 || !p.arrel.visible) continue;
        const ex = p.x - v.x, ez = p.z - v.z, d = Math.hypot(ex, ez);
        if (d < r) { c.cop(p, Math.sin(v.rumb), Math.cos(v.rumb)); v.v *= v.tipus === 'cotxe' ? 0.7 : 0.2; }
      }
      // xoc amb el trànsit
      for (const o of c.transit.cotxes) {
        const d = Math.hypot(o.x - v.x, o.z - v.z);
        if (d < (v.tipus === 'cotxe' ? 2.6 : 1.8)) {
          const ex = v.x - o.x, ez = v.z - o.z, l = d || 1;
          v.x = o.x + ex / l * (v.tipus === 'cotxe' ? 2.7 : 1.9); v.z = o.z + ez / l * (v.tipus === 'cotxe' ? 2.7 : 1.9);
          if (this.xocT <= 0) { this.xocT = 0.8; c.so?.cop(140, 0.3, 0.5, 'lowpass'); c.so?.clàxon(0.3); if (Math.abs(v.v) > 6) c.puja(1); }
          v.v *= -0.2; o.v = 0; v.sync();
        }
      }
    }
    c.so?.motor(v.v, v.tipus);
  }
  // el cotxe de la Guàrdia Urbana surt quan l'enrenou és alt i vas en vehicle (o a nivell 3)
  updatePolicia(dt, onAtrapa) {
    const c = this.ctx, j = c.jugador, enr = c.estat.enrenou;
    const cal = enr >= 3 || (enr >= 2 && this.actual);
    if (cal && !this.policia) {
      const cands = [];
      for (const k of c.transit.carrils) for (const q of k.p) { const d = Math.hypot(q[0] - j.x, q[1] - j.z); if (d > 45 && d < 80) cands.push(q); }
      if (cands.length) { const q = cands[Math.floor(Math.random() * cands.length)]; this.policia = new CotxePolicia(c.escena, q[0], q[1], Math.atan2(j.x - q[0], j.z - q[1])); this.policiaProp = 0; }
    }
    if (!this.policia) { c.so?.sirena(0); return; }
    if (!cal && !this.policia.marxa) { this.policia.marxa = true; this.policia.tMarxa = 0; }
    const d = this.policia.update(dt, j, c.mon.col, c.dades.lim);
    c.so?.sirena(Math.max(0, 1 - Math.hypot(this.policia.x - j.x, this.policia.z - j.z) / 90));
    if (this.policia.marxa) { this.policia.tMarxa += dt; if (this.policia.tMarxa > 10) { this.policia.treu(); this.policia = null; c.so?.sirena(0); } return; }
    // t'atrapen si et tenen enganxat i vas a poc a poc
    const lent = !this.actual || Math.abs(this.actual.v) < 3;
    if (d < 4.2 && lent) this.policiaProp += dt; else this.policiaProp = Math.max(0, this.policiaProp - dt);
    if (this.policiaProp > 1.6) { this.policiaProp = 0; onAtrapa(); }
  }
  retiraPolicia() { if (this.policia) { this.policia.marxa = true; this.policia.tMarxa = 0; } }
  marques() {
    const m = [];
    if (this.marca) m.push({ x: this.marca.x, z: this.marca.z, color: '#2563eb' });
    if (this.policia) m.push({ x: this.policia.x, z: this.policia.z, color: '#1f4fa8' });
    return m;
  }
}
