// Vida als carrers: gossos, converses, fira de Nadal, castanyera, músic i frases de la gent.
import * as THREE from 'three';
import { halos } from './ambient.js';

const atz = (a) => a[Math.floor(Math.random() * a.length)];

// ======================= Gossos =======================
const PELS = [0x8a5a32, 0x1e1a17, 0xe8dcc4, 0xb98a4e, 0x6b6560, 0xf2efe8];
export class Gos {
  constructor(escena, { color = atz(PELS), mida = 0.8 + Math.random() * 0.5 } = {}) {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.95 });
    const fosc = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.5 });
    const g = this.arrel = new THREE.Group(); const cos = this.cos = new THREE.Group(); g.add(cos);
    const tronc = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.36, 4, 10), m); tronc.rotation.x = Math.PI / 2; tronc.position.y = 0.38; cos.add(tronc);
    const cap = this.cap = new THREE.Group(); cap.position.set(0, 0.52, 0.3); cos.add(cap);
    const crani = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), m); cap.add(crani);
    const morro = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 0.12), m); morro.position.set(0, -0.03, 0.12); cap.add(morro);
    const nas = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 4), fosc); nas.position.set(0, -0.01, 0.185); cap.add(nas);
    for (const s of [-1, 1]) {
      const o = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.1, 4), m); o.position.set(s * 0.065, 0.1, -0.01); o.rotation.z = -s * 0.3; cap.add(o);
      const ull = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 4), fosc); ull.position.set(s * 0.045, 0.02, 0.085); cap.add(ull);
    }
    this.cua = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.03, 0.22, 6), m); this.cua.position.set(0, 0.47, -0.3); this.cua.rotation.x = -0.8; cos.add(this.cua);
    this.potes = [];
    for (const [px, pz] of [[-0.08, 0.17], [0.08, 0.17], [-0.08, -0.17], [0.08, -0.17]]) {
      const piv = new THREE.Group(); piv.position.set(px, 0.34, pz);
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.34, 6), m); p.position.y = -0.17; piv.add(p); cos.add(piv); this.potes.push(piv);
    }
    g.scale.setScalar(mida); g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    escena.add(g);
    this.rumb = 0; this.v = 0; this.fase = Math.random() * 6; this.borda = 0;
  }
  get x() { return this.arrel.position.x; } get z() { return this.arrel.position.z; }
  // va cap a (tx,tz); para a una distància "marge"
  update(dt, tx, tz, { marge = 0.6, vmax = 4.5, col = null } = {}) {
    const dx = tx - this.x, dz = tz - this.z, d = Math.hypot(dx, dz);
    const vObj = d > marge ? Math.min(vmax, (d - marge) * 2.2) : 0;
    this.v += (vObj - this.v) * Math.min(1, dt * 5);
    if (d > 0.01 && this.v > 0.05) {
      let nx = this.x + dx / d * this.v * dt, nz = this.z + dz / d * this.v * dt;
      if (col) [nx, nz] = col.resol(nx, nz, 0.2);
      this.arrel.position.set(nx, 0, nz);
      let da = Math.atan2(dx, dz) - this.rumb; da = Math.atan2(Math.sin(da), Math.cos(da)); this.rumb += da * Math.min(1, dt * 8);
      this.arrel.rotation.y = this.rumb;
    }
    this.fase += dt * (4 + this.v * 4);
    const amp = Math.min(0.7, this.v * 0.25);
    this.potes.forEach((p, i) => { p.rotation.x = Math.sin(this.fase + (i === 0 || i === 3 ? 0 : Math.PI)) * amp; });
    this.cos.position.y = Math.abs(Math.sin(this.fase)) * amp * 0.05;
    this.cua.rotation.z = Math.sin(this.fase * 2.5) * 0.6;
    this.cap.rotation.x = this.v < 0.1 ? Math.sin(this.fase * 0.3) * 0.15 : 0;
  }
}

// Gossos que passegen amb el seu amo, lligats amb una corretja
export class GossosAmbAmo {
  constructor(escena, amos) {
    this.parelles = amos.map(amo => {
      const gos = new Gos(escena);
      gos.arrel.position.set(amo.x + 0.8, 0, amo.z);
      const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
      const corretja = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xc0392b })); corretja.frustumCulled = false;
      escena.add(corretja);
      return { amo, gos, corretja, bordT: 5 + Math.random() * 20 };
    });
  }
  update(dt, jugador, col, so) {
    for (const p of this.parelles) {
      const { amo, gos } = p;
      const vis = amo.arrel.visible; gos.arrel.visible = p.corretja.visible = vis;
      if (!vis) { gos.arrel.position.set(amo.x + 0.8, 0, amo.z); continue; }
      const ox = Math.sin(amo.rumb) * 0.9 + Math.cos(amo.rumb) * 0.5, oz = Math.cos(amo.rumb) * 0.9 - Math.sin(amo.rumb) * 0.5;
      // si el jugador és a prop, el gos l'ensuma
      const dj = Math.hypot(jugador.x - gos.x, jugador.z - gos.z);
      if (dj < 2.2 && amo.actual !== 'Run') gos.update(dt, jugador.x, jugador.z, { marge: 0.7, col });
      else gos.update(dt, amo.x + ox, amo.z + oz, { marge: 0.25, vmax: amo.actual === 'Run' ? 6 : 3, col });
      // no es pot allunyar més que la corretja
      const ex = gos.x - amo.x, ez = gos.z - amo.z, l = Math.hypot(ex, ez);
      if (l > 1.8) gos.arrel.position.set(amo.x + ex / l * 1.8, 0, amo.z + ez / l * 1.8);
      const pos = p.corretja.geometry.attributes.position;
      pos.setXYZ(0, amo.x + Math.cos(amo.rumb) * 0.25, 0.95, amo.z - Math.sin(amo.rumb) * 0.25);
      pos.setXYZ(1, gos.x + Math.sin(gos.rumb) * 0.2 * gos.arrel.scale.x, 0.5 * gos.arrel.scale.x, gos.z + Math.cos(gos.rumb) * 0.2 * gos.arrel.scale.x);
      pos.needsUpdate = true;
      p.bordT -= dt;
      if (p.bordT <= 0) { p.bordT = 12 + Math.random() * 25; if (dj < 30) so?.borda(Math.max(0.05, 1 - dj / 30)); }
    }
  }
}

// ======================= Converses al carrer =======================
const CONVERSES = [
  ['Has vist el preu de les mandarines?', 'Calla, calla, que ja ni en compro.', 'On anirem a parar…'],
  ['Aquest any el tió de casa és enorme.', 'Doncs el meu nét ja li dona menjar cada dia.', 'Que no s’oblidi la manta!'],
  ['Diuen que farà fred tot el cap de setmana.', 'Fred? Això és Sant Cugat, no Sibèria.', 'Ja, però jo ja porto dues bufandes.'],
  ['Has anat al mercat de Nadal del Monestir?', 'Sí, he comprat torrons per a tota la família.', 'I per a tu no?', 'Per a mi, el doble.'],
  ['El meu fill diu que farà un videojoc del barri.', 'Un què?', 'Un joc, a l’ordinador. Amb nosaltres a dins!', 'Doncs que em faci més alt.'],
  ['Ja tens el regal de l’amic invisible?', 'No, i és demà…', 'Unes mitjones i tira milles.'],
  ['Han tornat a obrir la fleca de la cantonada.', 'Ah sí? Fan unes coques boníssimes.', 'Doncs vaig ara mateix, abans no s’acabin.'],
  ['Has sentit les campanes del Monestir?', 'Cada hora, com un rellotge.', 'És que és un rellotge, dona.'],
  ['Que no trobo aparcament enlloc!', 'Vine a peu, home, que estem a quatre passes.', 'A peu? Amb aquest fred?'],
  ['Saps qui ha guanyat el concurs de pessebres?', 'La senyora Pilar, com cada any.', 'Té un riu amb aigua de veritat!'],
];
const RESPOSTES_CONVERSA = ['Perdona, que estàvem parlant…', 'Ui, hola! Tu també vens a la fira?', 'Ja ho has sentit, oi? No ho expliquis!', 'Ets el que va pel barri ajudant la gent? Molt bé, molt bé.'];

export class Converses {
  constructor(escena, models, Persona, punts, bombolla) {
    this.bombolla = bombolla; this.grups = [];
    punts.forEach(([x, z, a], i) => {
      const gent = [];
      const n = i % 3 === 0 ? 3 : 2;
      for (let k = 0; k < n; k++) {
        const home = (i + k) % 2 === 1;
        const p = new Persona(models, home ? { tipus: 'home', alcada: 1.68 + Math.random() * 0.18 } : { tipus: 'noia', alcada: 1.56 + Math.random() * 0.14, color: atz([0xd9c7b0, 0xc0d4e8, 0xe8c0c0, 0x9fb0c8, 0xe0b090]) });
        const an = a + k * (Math.PI * 2 / n);
        p.arrel.position.set(x + Math.sin(an) * 0.6, 0, z + Math.cos(an) * 0.6);
        p.rumb = an + Math.PI; p.arrel.rotation.y = p.rumb;
        p.mixer.update(Math.random() * 3);
        escena.add(p.arrel); gent.push(p);
      }
      this.grups.push({ gent, conv: CONVERSES[i % CONVERSES.length], linia: 0, t: 1 + Math.random() * 4, x, z });
    });
  }
  get persones() { return this.grups.flatMap(g => g.gent); }
  update(dt, jugador) {
    for (const g of this.grups) {
      const d = Math.hypot(g.x - jugador.x, g.z - jugador.z);
      const vis = d < 80;
      for (const p of g.gent) {
        p.arrel.visible = vis;
        if (!vis) continue;
        // els que no parlen amb tu es miren entre ells; si t'hi acostes, et miren
        if (d < 2.6) p.mira(jugador.x, jugador.z, dt, 3);
        else p.mira(g.x, g.z, dt, 2);
        if (p.caigut <= 0) p.anim('Idle'); p.update(dt);
      }
      if (!vis) continue;
      g.t -= dt;
      if (g.t <= 0 && d < 20) {
        const qui = g.gent[g.linia % g.gent.length];
        if (qui.caigut <= 0) this.bombolla(qui, g.conv[g.linia], 3);
        g.linia++;
        if (g.linia >= g.conv.length) { g.linia = 0; g.t = 9 + Math.random() * 8; } else g.t = 3.2;
      }
    }
  }
  resposta() { return atz(RESPOSTES_CONVERSA); }
}

// ======================= Fira de Nadal =======================
function texturaRatlles(c1, c2) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 8; const x = c.getContext('2d');
  for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? c2 : c1; x.fillRect(i * 8, 0, 8, 8); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.x = 3; return t;
}
function texturaCartell(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#7a1f1f'; x.fillRect(0, 0, 512, 128); x.strokeStyle = '#e8c46a'; x.lineWidth = 6; x.strokeRect(8, 8, 496, 112);
  x.fillStyle = '#fff4dc'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 54px "Mona Sans", sans-serif'; x.fillText(text, 256, 66);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export const PARADES = [
  { nom: 'Tions', producte: 'un tió', preu: 6, color: 0x8a5a32, text: 'Un tió petitó amb barretina i manta. Recorda donar-li menjar cada nit fins al dia 24!' },
  { nom: 'Torrons', producte: 'una tauleta de torró', preu: 4, color: 0xe8d4a0, text: 'Torró d’Agramunt, del dur. Vigila les dents!' },
  { nom: 'Figures de pessebre', producte: 'una figureta de pessebre', preu: 3, color: 0xb84a3a, text: 'Una figureta de pastor amb un xai sota el braç. Quedarà perfecta al pessebre.' },
  { nom: 'Neules', producte: 'un paquet de neules', preu: 3, color: 0xf2dca0, text: 'Neules cruixents per sucar en cava, o en xocolata si ets menor.' },
  { nom: 'Castanyes', producte: 'un cucurutxo de castanyes', preu: 2, color: 0x6b3a1e, text: 'Castanyes torrades i calentes. Cremen les mans, però val la pena.' },
];
export class Fira {
  constructor(escena, mon, models, Persona, [cx, cz], angle) {
    this.parades = []; this.fums = [];
    const fusta = new THREE.MeshStandardMaterial({ color: 0x8a6440, roughness: 0.85 });
    const fustaF = new THREE.MeshStandardMaterial({ color: 0x5e4228, roughness: 0.9 });
    const ux = Math.cos(angle), uz = -Math.sin(angle); // al llarg de la fila
    const nx = Math.sin(angle), nz = Math.cos(angle);  // cap al públic
    const bombetes = [];
    PARADES.forEach((pd, i) => {
      const off = (i - (PARADES.length - 1) / 2) * 3.6;
      let x = cx + ux * off, z = cz + uz * off;
      if (mon.col.dins(x, z)) return;
      const g = new THREE.Group();
      const taulell = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.0, 1.0), fusta); taulell.position.set(0, 0.5, 0.2); g.add(taulell);
      for (const [px, pz] of [[-1.4, 0.7], [1.4, 0.7], [-1.4, -0.8], [1.4, -0.8]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.5, 0.1), fustaF); p.position.set(px, 1.25, pz); g.add(p); }
      const sostre = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.08, 2.0), new THREE.MeshStandardMaterial({ map: texturaRatlles(i % 2 ? '#b3262e' : '#1f5f3a', '#f4efe2'), roughness: 0.9 }));
      sostre.position.set(0, 2.6, 0); sostre.rotation.x = -0.18; g.add(sostre);
      const cart = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshStandardMaterial({ map: texturaCartell(pd.nom), roughness: 0.7 })); cart.position.set(0, 2.25, 0.78); g.add(cart);
      // productes damunt del taulell
      const mp = new THREE.MeshStandardMaterial({ color: pd.color, roughness: 0.7 });
      for (let k = 0; k < 9; k++) {
        const geo = pd.nom === 'Tions' ? new THREE.CylinderGeometry(0.1, 0.1, 0.32, 8).rotateZ(Math.PI / 2) : pd.nom === 'Castanyes' ? new THREE.SphereGeometry(0.06, 6, 4) : new THREE.BoxGeometry(0.22, 0.08 + (k % 3) * 0.04, 0.14);
        const m = new THREE.Mesh(geo, mp); m.position.set(-1.1 + (k % 5) * 0.55, 1.07, 0.05 + Math.floor(k / 5) * 0.35); g.add(m);
      }
      if (pd.nom === 'Castanyes') {
        const forn = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.3, 0.5, 12), new THREE.MeshStandardMaterial({ color: 0x2b2b2b, roughness: 0.6, metalness: 0.5 })); forn.position.set(0.9, 1.25, 0.1); g.add(forn);
        this.fums.push({ x: 0.9, y: 1.5, z: 0.1, g });
      }
      for (let k = 0; k <= 12; k++) bombetes.push(new THREE.Vector3(-1.55 + k * 0.26, 2.45, 0.98));
      g.position.set(x, 0, z); g.rotation.y = angle; escena.add(g);
      g.updateMatrixWorld(true);
      // venedor darrere el taulell
      const v = new Persona(models, i % 2 ? { tipus: 'home', alcada: 1.72, vestit: { dalt: 0x7a1f1f } } : { tipus: 'noia', alcada: 1.62, color: 0xe8c0c0 });
      v.arrel.position.set(x - nx * 0.4, 0, z - nz * 0.4); v.rumb = angle; v.arrel.rotation.y = angle; escena.add(v.arrel);
      v.parada = pd; v.nom = 'Parada de ' + pd.nom.toLowerCase();
      // col·lisió del taulell
      const cnt = (a, b) => [x + ux * a + nx * b, z + uz * a + nz * b];
      mon.col.afegeixPoligon([cnt(-1.5, 0.75), cnt(1.5, 0.75), cnt(1.5, -0.9), cnt(-1.5, -0.9)]);
      this.parades.push({ g, venedor: v, pd, x, z });
      // les bombetes estan en coordenades locals de la parada
      for (let k = bombetes.length - 13; k < bombetes.length; k++) bombetes[k].applyMatrix4(g.matrixWorld);
    });
    if (bombetes.length) {
      const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 6, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd27a).multiplyScalar(1.6), toneMapped: false }), bombetes.length);
      const m4 = new THREE.Matrix4(); bombetes.forEach((p, k) => { m4.makeTranslation(p.x, p.y, p.z); im.setMatrixAt(k, m4); }); escena.add(im, halos(bombetes, 0.45));
    }
    // fum de la castanyera
    const N = 40; this.fumGeo = new THREE.BufferGeometry(); this.fumPos = new Float32Array(N * 3); this.fumVida = new Float32Array(N).map(() => Math.random() * 3);
    this.fumGeo.setAttribute('position', new THREE.BufferAttribute(this.fumPos, 3));
    const c = document.createElement('canvas'); c.width = c.height = 64; const x2 = c.getContext('2d'); const gr = x2.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(220,220,220,.5)'); gr.addColorStop(1, 'rgba(220,220,220,0)'); x2.fillStyle = gr; x2.fillRect(0, 0, 64, 64);
    this.fum = new THREE.Points(this.fumGeo, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size: 0.9, transparent: true, depthWrite: false, opacity: 0.6 }));
    this.fum.frustumCulled = false; escena.add(this.fum);
    this.origenFum = null;
    if (this.fums.length) { const f = this.fums[0]; this.origenFum = new THREE.Vector3(f.x, f.y, f.z).applyMatrix4(f.g.matrixWorld); }
  }
  get venedors() { return this.parades.map(p => p.venedor); }
  update(dt, jugador) {
    for (const p of this.parades) {
      const v = p.venedor, d = Math.hypot(v.x - jugador.x, v.z - jugador.z);
      v.arrel.visible = d < 90; if (!v.arrel.visible) continue;
      if (d < 5) v.mira(jugador.x, jugador.z, dt, 3); v.anim('Idle'); v.update(dt);
    }
    if (this.origenFum) {
      const o = this.origenFum;
      for (let i = 0; i < this.fumVida.length; i++) {
        this.fumVida[i] += dt;
        if (this.fumVida[i] > 3) this.fumVida[i] = 0;
        const t = this.fumVida[i];
        this.fumPos[i * 3] = o.x + Math.sin(i * 7.3 + t) * 0.15 * t; this.fumPos[i * 3 + 1] = o.y + t * 0.7; this.fumPos[i * 3 + 2] = o.z + Math.cos(i * 3.1 + t) * 0.15 * t;
      }
      this.fumGeo.attributes.position.needsUpdate = true;
    }
  }
}

// ======================= Músic de carrer =======================
// Una melodia senzilla i pròpia (notes en semitons sobre Re)
const MELODIA = [0, 4, 7, 12, 11, 7, 4, 7, 5, 9, 12, 14, 12, 9, 5, 9, 7, 11, 14, 19, 17, 14, 11, 7, 0, 4, 7, 9, 7, 4, 2, 0];
export class Music {
  constructor(escena, models, Persona, x, z, angle) {
    const p = this.p = new Persona(models, { tipus: 'home', alcada: 1.76, vestit: { dalt: 0x2f5f7a, baix: 0x3b3b3b, barret: 0x6b4a2e } });
    p.arrel.position.set(x, 0, z); p.rumb = angle; p.arrel.rotation.y = angle; p.nom = 'Músic de carrer';
    // guitarra
    const fusta = new THREE.MeshStandardMaterial({ color: 0xb5793a, roughness: 0.5 });
    const gtr = new THREE.Group();
    const caixa = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.09, 16), fusta); caixa.rotation.x = Math.PI / 2; gtr.add(caixa);
    const forat = new THREE.Mesh(new THREE.CircleGeometry(0.05, 12), new THREE.MeshBasicMaterial({ color: 0x1a1008 })); forat.position.z = 0.046; gtr.add(forat);
    const mastil = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.55, 0.03), new THREE.MeshStandardMaterial({ color: 0x3a2414 })); mastil.position.y = 0.42; gtr.add(mastil);
    gtr.position.set(0.05, 1.05, 0.22); gtr.rotation.z = 1.05; p.arrel.add(gtr);
    // barret a terra per a les monedes
    const bt = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.1, 14, 1, true), new THREE.MeshStandardMaterial({ color: 0x2a2622, side: THREE.DoubleSide }));
    bt.position.set(Math.sin(angle) * 0.8, 0.05, Math.cos(angle) * 0.8); p.arrel.add(bt);
    escena.add(p.arrel);
    this.t = 0; this.i = 0; this.content = 0;
  }
  propina() { this.content = 25; }
  update(dt, jugador, so) {
    const d = Math.hypot(this.p.x - jugador.x, this.p.z - jugador.z);
    this.p.arrel.visible = d < 90;
    if (this.p.arrel.visible) { this.p.anim('Idle'); this.p.update(dt); if (this.p.esquena) this.p.esquena.rotation.y += Math.sin(this.t * 4) * 0.05; }
    if (this.content > 0) this.content -= dt;
    this.t -= dt;
    if (this.t <= 0) {
      const tempo = this.content > 0 ? 0.2 : 0.3;
      const vol = Math.max(0, 1 - d / 45) ** 1.5;
      if (vol > 0.01 && this.p.caigut <= 0) so?.pluck(146.83 * Math.pow(2, MELODIA[this.i % MELODIA.length] / 12), vol * 0.5);
      this.i++; this.t = this.i % 8 === 0 ? tempo * 2 : tempo;
    }
  }
}

// ======================= Frases que la gent diu en passar =======================
export const SALUTACIONS = ['Bon dia!', 'Bones festes!', 'Quin fred que fa!', 'Bon Nadal, maco!', 'Ep!', 'Compte, que patines!', 'Ja tens el tió?', 'Sí, sí, ja arribo… (parlant pel mòbil)', 'On deu ser la meva bufanda…', 'Hola, hola!', 'Uf, quina pressa que porta tothom.', 'Has vist la fira del Monestir?', 'Mmm, fa olor de castanyes.'];
