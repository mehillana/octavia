// Embolics: petites situacions que apareixen pel barri mentre jugues.
import * as THREE from 'three';
import { Gos } from './vida.js';
import { Fugitiu } from './vehicles.js';

const atz = (a) => a[Math.floor(Math.random() * a.length)];
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Embolics {
  // joc: { escena, mon, models, Persona, jugador, vianants, bombolla, avis, diners, puja, marcador, afegeixObjecte, treuObjecte, extres, obreDialeg, placa, so, targeta }
  constructor(joc) {
    this.joc = joc; this.actiu = null; this.t = 22; this.ultim = null; this.fets = 0;
    this.tipus = { lladre: Lladre, gos: GosEscapat, turista: Turista, repartidor: Repartidor, discussio: Discussio, carterista: Carterista, caixes: Caixes };
  }
  marques() { return this.actiu ? this.actiu.marques() : []; }
  update(dt) {
    if (!this.actiu) {
      if (this.joc.ocupat?.()) return;
      this.t -= dt;
      if (this.t <= 0) this.comenca();
      return;
    }
    this.actiu.update(dt);
    if (this.actiu.acabat) {
      this.actiu.neteja(); this.actiu = null; this.joc.targeta(null);
      this.t = 55 + Math.random() * 45; this.fets++;
    }
  }
  comenca(nom) {
    const noms = Object.keys(this.tipus).filter(n => n !== this.ultim);
    nom = nom || atz(noms);
    const lloc = this.puntAprop(22, 50);
    if (!lloc) { this.t = 10; return; }
    const E = this.tipus[nom];
    const e = new E(this.joc, lloc);
    if (e.invalid) { e.neteja(); this.t = 5; return; }
    this.actiu = e; this.ultim = nom;
    this.joc.so?.avisEmbolic();
  }
  // un punt de vorera a una distància del jugador dins l'interval
  puntAprop(min, max) {
    const { mon, jugador } = this.joc, cands = [];
    for (const c of mon.camins) for (let i = 0; i < c.length; i += 2) {
      const d = Math.hypot(c[i][0] - jugador.x, c[i][1] - jugador.z);
      if (d > min && d < max && !mon.col.dins(c[i][0], c[i][1])) cands.push(c[i]);
    }
    return cands.length ? atz(cands) : null;
  }
}

// Base comuna dels embolics
class Embolic {
  constructor(joc, lloc) { this.joc = joc; this.lloc = lloc; this.persones = []; this.objs = []; this.extres = []; this.gossos = []; this.acabat = false; this.temps = 0; }
  persona(opts, x, z) {
    const { Persona, models, escena, mon } = this.joc;
    const p = new Persona(models, opts);
    const [rx, rz] = mon.col.resol(x, z, 0.4);
    p.arrel.position.set(rx, 0, rz); escena.add(p.arrel); this.persones.push(p);
    return p;
  }
  interactua(p, dialeg) { const e = { p, dialeg }; this.joc.extres.push(e); this.extres.push(e); return e; }
  objecte(obj, x, z, agafa, color = 0xf08c00) {
    const { escena, marcador } = this.joc;
    obj.position.set(x, obj.position.y, z); const marc = marcador(color); marc.position.set(x, 0, z); escena.add(obj, marc);
    const o = { id: 'embolic', obj, marc, x, z, agafa }; this.joc.afegeixObjecte(o); this.objs.push(o); return o;
  }
  // camina o corre cap a un punt
  ves(p, tx, tz, dt, v) {
    const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
    if (d < 0.3 || v <= 0) { p.anim('Idle'); return d; }
    const [x, z] = this.joc.mon.col.resol(p.x + dx / d * v * dt, p.z + dz / d * v * dt, 0.3);
    p.arrel.position.set(x, 0, z); p.mira(tx, tz, dt, 8); p.anim(v > 2.6 ? 'Run' : 'Walk', 0.2);
    return d;
  }
  actualitzaPersones(dt) { for (const p of this.persones) p.update(dt); }
  marques() { return []; }
  acaba(missatge, diners = 0) {
    if (diners) this.joc.diners(diners);
    if (missatge) this.joc.avis(missatge + (diners ? ` +${diners} €` : ''));
    this.acabat = true;
  }
  neteja() {
    const { escena } = this.joc;
    for (const p of this.persones) escena.remove(p.arrel);
    for (const g of this.gossos) escena.remove(g.arrel);
    for (const o of this.objs) { escena.remove(o.obj, o.marc); this.joc.treuObjecte(o); }
    for (const e of this.extres) { const i = this.joc.extres.indexOf(e); if (i >= 0) this.joc.extres.splice(i, 1); }
  }
}

// --------- 1. Al lladre! ---------
class Lladre extends Embolic {
  constructor(joc, [x, z]) {
    super(joc, [x, z]);
    this.victima = this.persona({ tipus: 'noia', alcada: 1.6, color: 0xb89cc0, nom: 'Senyora Roser' }, x, z);
    this.lladre = this.persona({ tipus: 'home', alcada: 1.78, vestit: { dalt: 0x1f1f22, baix: 0x26262a, barret: 0x1f1f22, barba: 0 } }, x + 1.2, z);
    this.lladre.nom = 'Lladre';
    this.fase = 'fuig'; this.crit = 0; this.cansat = 0;
    this.lladre.onCop = () => {
      if (this.fase !== 'fuig') return true;
      this.fase = 'bossa';
      joc.bombolla(this.lladre, 'Ai! Té, té, la bossa!', 2.5);
      const bossa = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.26, 0.12), new THREE.MeshStandardMaterial({ color: 0x8c2f2f, roughness: 0.6 }));
      bossa.position.y = 0.13; bossa.castShadow = true;
      this.objecte(bossa, this.lladre.x + 0.6, this.lladre.z, () => { this.fase = 'torna'; joc.avis('Has recuperat la bossa!'); joc.targeta('Al lladre!', 'Torna la bossa a la senyora Roser.'); return true; });
      setTimeout(() => { this.lladreMarxa = true; }, 2600);
      return true;  // empènyer un lladre no fa pujar l'enrenou
    };
    this.interactua(this.victima, () => this.fase === 'torna'
      ? { nom: 'Senyora Roser', text: 'La meva bossa! Hi duia les claus, el moneder i la loteria de Nadal. Ets un sol!', op: [['De res, senyora Roser.', () => this.acaba('Embolic resolt: has recuperat la bossa.', 12)]] }
      : { nom: 'Senyora Roser', text: 'Aquell noi de negre m’ha pres la bossa! Corre, que encara l’atrapes!', op: [['Ara hi vaig!', null]] });
    joc.targeta('Al lladre!', 'Han robat la bossa a una senyora. Atrapa el lladre corrent (Maj) i empeny-lo (F).');
    joc.bombolla(this.victima, 'Al lladre! La meva bossa!', 3);
  }
  update(dt) {
    const { jugador, mon } = this.joc; this.temps += dt;
    this.victima.anim('Idle');
    if (this.fase === 'fuig') {
      this.crit -= dt; if (this.crit <= 0) { this.crit = 5; if (dist(jugador, this.victima) < 40) this.joc.bombolla(this.victima, atz(['Al lladre!', 'Atureu-lo!', 'La meva bossa!']), 2.4); }
      if (this.lladre.caigut <= 0) {
        // fuig del jugador, amb una mica de ziga-zaga, i es cansa
        this.cansat += dt;
        const v = this.cansat < 22 ? 4.4 : 3.3;
        let dx = this.lladre.x - jugador.x, dz = this.lladre.z - jugador.z; const d = Math.hypot(dx, dz) || 1;
        const zig = Math.sin(this.temps * 0.9) * 0.6; const ax = dx / d, az = dz / d;
        let tx = this.lladre.x + (ax * Math.cos(zig) - az * Math.sin(zig)) * 3, tz = this.lladre.z + (az * Math.cos(zig) + ax * Math.sin(zig)) * 3;
        if (mon.col.dins(tx, tz)) { tx = this.lladre.x - az * 3; tz = this.lladre.z + ax * 3; }
        this.ves(this.lladre, tx, tz, dt, d < 30 ? v : 1.6);
        if (d > 95 || this.temps > 80) { this.joc.bombolla(this.victima, 'S’ha escapat…', 3); this.acaba('El lladre s’ha escapat. Una altra vegada serà!'); }
      } else this.lladre.anim('Idle');
    } else if (this.lladreMarxa && this.lladre.caigut <= 0) {
      this.ves(this.lladre, this.lladre.x + (this.lladre.x - jugador.x), this.lladre.z + (this.lladre.z - jugador.z), dt, 4);
      if (dist(this.lladre, jugador) > 60) this.lladre.arrel.visible = false;
    } else this.lladre.anim('Idle');
    if (this.fase === 'torna') {
      if (dist(jugador, this.victima) < 6) this.victima.mira(jugador.x, jugador.z, dt, 4);
      if (dist(jugador, this.victima) < 1.8) { this.joc.bombolla(this.victima, 'Moltes gràcies, bonica!', 2.5); this.acaba('Embolic resolt: has recuperat la bossa.', 12); }
    }
    this.actualitzaPersones(dt);
  }
  marques() {
    if (this.fase === 'fuig') return [{ x: this.lladre.x, z: this.lladre.z, color: '#f08c00' }];
    if (this.fase === 'torna') return [{ x: this.victima.x, z: this.victima.z, color: '#f08c00' }];
    return this.objs.filter(o => o.obj.visible).map(o => ({ x: o.x, z: o.z, color: '#f08c00' }));
  }
}

// --------- 2. El gos s'ha escapat ---------
class GosEscapat extends Embolic {
  constructor(joc, [x, z]) {
    super(joc, [x, z]);
    this.nomGos = atz(['Lluc', 'Pipa', 'Tofu', 'Rufus', 'Nina', 'Coco']);
    this.amo = this.persona({ tipus: 'home', alcada: 1.74, nom: 'Senyor Jordi' }, x, z);
    this.gos = new Gos(joc.escena, { mida: 1 }); this.gossos.push(this.gos);
    const [gx, gz] = joc.mon.col.resol(x + 9, z + 6, 0.3); this.gos.arrel.position.set(gx, 0, gz);
    this.centre = [x, z]; this.obj = [gx, gz]; this.fase = 'solt'; this.crit = 0;
    this.interactua(this.amo, () => ({ nom: 'Senyor Jordi', text: this.fase === 'segueix' ? `El ${this.nomGos}! Gràcies, gràcies!` : `S’ha escapat el ${this.nomGos}! Acosta-t’hi a poc a poc, que si corres s’espanta.`, op: [['D’acord!', null]] }));
    joc.targeta('El gos s’ha escapat', `El ${this.nomGos} corre pel carrer. Acosta-t’hi caminant (sense córrer) i porta’l al seu amo.`);
    joc.bombolla(this.amo, `${this.nomGos}! ${this.nomGos}! Vine aquí!`, 3);
  }
  update(dt) {
    const { jugador, mon } = this.joc; this.temps += dt;
    const corrent = jugador.actual === 'Run';
    const dj = dist(jugador, this.gos);
    this.amo.anim('Idle'); if (dist(jugador, this.amo) < 6) this.amo.mira(jugador.x, jugador.z, dt, 4);
    if (this.fase === 'solt') {
      this.crit -= dt; if (this.crit <= 0) { this.crit = 6; this.joc.bombolla(this.amo, `${this.nomGos}!`, 2); this.joc.so?.borda(Math.max(0.1, 1 - dj / 30)); }
      if (dj < (corrent ? 7 : 2.5) && dj > 1.3 && corrent) {
        // s'espanta i fuig
        const ex = this.gos.x - jugador.x, ez = this.gos.z - jugador.z;
        this.obj = [this.gos.x + ex / dj * 8, this.gos.z + ez / dj * 8];
      } else if (Math.hypot(this.obj[0] - this.gos.x, this.obj[1] - this.gos.z) < 0.8) {
        // va d'aquí cap allà pel voltant
        for (let k = 0; k < 6; k++) { const a = Math.random() * 6.28, r = 4 + Math.random() * 12, tx = this.centre[0] + 6 + Math.cos(a) * r, tz = this.centre[1] + 4 + Math.sin(a) * r; if (!mon.col.dins(tx, tz)) { this.obj = [tx, tz]; break; } }
      }
      this.gos.update(dt, this.obj[0], this.obj[1], { marge: 0.3, vmax: dj < 7 && corrent ? 6.5 : 3.2, col: mon.col });
      if (dj < 1.3 && !corrent) { this.fase = 'segueix'; this.joc.avis(`Has agafat el ${this.nomGos}! Porta’l al senyor Jordi.`); this.joc.targeta('El gos s’ha escapat', `Porta el ${this.nomGos} al senyor Jordi.`); }
    } else if (this.fase === 'segueix') {
      this.gos.update(dt, jugador.x - Math.sin(jugador.rumb) * 0.8, jugador.z - Math.cos(jugador.rumb) * 0.8, { marge: 0.4, vmax: 6, col: mon.col });
      if (dist(jugador, this.amo) < 2.4) { this.fase = 'fet'; this.joc.bombolla(this.amo, `${this.nomGos}, bandarra! Moltes gràcies!`, 3); this.acaba('Embolic resolt: el gos torna a ser a casa.', 6); }
    }
    this.actualitzaPersones(dt);
  }
  marques() { return [this.fase === 'solt' ? { x: this.gos.x, z: this.gos.z, color: '#f08c00' } : { x: this.amo.x, z: this.amo.z, color: '#f08c00' }]; }
}

// --------- 3. Turista perdut ---------
class Turista extends Embolic {
  constructor(joc, [x, z]) {
    super(joc, [x, z]);
    if (!joc.placa || Math.hypot(joc.placa[0] - x, joc.placa[1] - z) < 60) { this.invalid = true; return; }
    this.t = this.persona({ tipus: 'noia', alcada: 1.74, color: 0xf0e0a0, nom: 'Turista' }, x, z);
    this.fase = 'espera'; this.crit = 0;
    this.interactua(this.t, () => this.fase === 'espera'
      ? { nom: 'Turista', text: 'Excuse me… Perdó! Monestir? Sant Cugat Monestir? Estic perduda i el mòbil no té bateria.', op: [['Segueix-me, t’hi porto!', () => { this.fase = 'segueix'; joc.targeta('Turista perduda', 'Porta la turista fins a la plaça d’Octavià. No corris gaire, que et perd!'); }], ['Ho sento, no en tinc ni idea.', () => { joc.bombolla(this.t, 'Oh… OK, thank you.', 2.5); this.acaba(null); }]] }
      : { nom: 'Turista', text: 'Lead the way! Vinc darrere teu.', op: [['Som-hi!', null]] });
    joc.targeta('Turista perduda', 'Una turista busca el Monestir. Parla-hi (E).');
    joc.bombolla(this.t, 'Monestir? Where…?', 3);
  }
  update(dt) {
    const { jugador, placa } = this.joc; this.temps += dt;
    const d = dist(jugador, this.t);
    if (this.fase === 'espera') {
      this.t.anim('Idle'); if (d < 8) this.t.mira(jugador.x, jugador.z, dt, 4);
      this.crit -= dt; if (this.crit <= 0 && d < 25) { this.crit = 7; this.joc.bombolla(this.t, atz(['Perdó? Monestir?', 'Excuse me!', 'Algú parla anglès?']), 2.4); }
      if (this.temps > 150) this.acaba(null);
    } else if (this.fase === 'segueix') {
      if (d > 16) { this.t.anim('Idle'); this.t.mira(jugador.x, jugador.z, dt, 4); this.crit -= dt; if (this.crit <= 0) { this.crit = 4; this.joc.bombolla(this.t, 'Wait! Espera!', 2); } }
      else this.ves(this.t, jugador.x, jugador.z, dt, d > 2.2 ? Math.min(4.2, 1.2 + (d - 2.2) * 0.9) : 0);
      if (Math.hypot(placa[0] - this.t.x, placa[1] - this.t.z) < 14) { this.fase = 'fet'; this.joc.bombolla(this.t, 'Wow! Que bonic! Thank you, gràcies!', 3.5); this.acaba('Embolic resolt: la turista ja és al Monestir.', 8); }
    }
    this.actualitzaPersones(dt);
  }
  marques() { return this.fase === 'espera' ? [{ x: this.t.x, z: this.t.z, color: '#f08c00' }] : this.joc.placa ? [{ x: this.joc.placa[0], z: this.joc.placa[1], color: '#f08c00' }] : []; }
}

// --------- 4. El repartidor ---------
class Repartidor extends Embolic {
  constructor(joc, [x, z]) {
    super(joc, [x, z]);
    const { mon } = joc;
    this.r = this.persona({ tipus: 'home', alcada: 1.75, nom: 'Repartidor', vestit: { dalt: 0xe0a020, baix: 0x3b3b3b, barret: 0xe0a020 } }, x, z);
    this.queden = 3;
    const caixa = new THREE.MeshStandardMaterial({ color: 0xb08850, roughness: 0.9 });
    const fets = [];
    for (let k = 0; k < 30 && fets.length < 3; k++) {
      const a = Math.random() * 6.28, rr = 6 + Math.random() * 10, px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr;
      if (mon.col.dins(px, pz) || fets.some(f => Math.hypot(f[0] - px, f[1] - pz) < 4)) continue;
      fets.push([px, pz]);
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.45 + k % 2 * 0.15, 0.32, 0.35), caixa); m.position.y = 0.16; m.rotation.y = a; m.castShadow = true;
      this.objecte(m, px, pz, () => { this.queden--; joc.avis(this.queden ? `Paquet recollit. En queden ${this.queden}.` : 'Ja els tens tots! Torna-los al repartidor.'); joc.targeta('Paquets per terra', this.queden ? `Recull els paquets (E). En queden ${this.queden}.` : 'Torna els paquets al repartidor.'); return true; });
    }
    if (fets.length < 3) { this.invalid = true; return; }
    this.interactua(this.r, () => ({ nom: 'Repartidor', text: this.queden ? 'Se m’ha obert la furgoneta i els paquets han sortit volant! M’ajudes a recollir-los?' : 'Tots tres! Ets un crac. Té, una propina.', op: [[this.queden ? 'I tant!' : 'Gràcies!', this.queden ? null : () => this.acaba('Embolic resolt: paquets entregats.', 7)]] }));
    joc.targeta('Paquets per terra', 'Al repartidor se li han escampat tres paquets. Recull-los (E).');
    joc.bombolla(this.r, 'Ai, ai, ai, els paquets!', 3);
  }
  update(dt) {
    const { jugador } = this.joc; this.temps += dt;
    this.r.anim('Idle'); if (dist(jugador, this.r) < 6) this.r.mira(jugador.x, jugador.z, dt, 4);
    if (!this.queden && dist(jugador, this.r) < 2) { this.joc.bombolla(this.r, 'Tots tres! Ets un crac!', 3); this.acaba('Embolic resolt: paquets entregats.', 7); }
    if (this.temps > 240) this.acaba(null);
    this.actualitzaPersones(dt);
  }
  marques() { return this.queden ? this.objs.filter(o => o.obj.visible).map(o => ({ x: o.x, z: o.z, color: '#f08c00' })) : [{ x: this.r.x, z: this.r.z, color: '#f08c00' }]; }
}

// --------- 5. Discussió per un aparcament ---------
const BARALLA = [
  ['Aquesta plaça d’aparcament és meva!', 'I una figa! Hi aparco des del 1998!'],
  ['Doncs jo hi he posat un con!', 'Un con no és cap escriptura de propietat!'],
  ['Ho diré a la presidenta de l’escala!', 'La presidenta és la meva cunyada!'],
];
class Discussio extends Embolic {
  constructor(joc, [x, z]) {
    super(joc, [x, z]);
    this.a = this.persona({ tipus: 'home', alcada: 1.72, nom: 'Senyor Pere', vestit: { dalt: 0x4f6b3a } }, x, z);
    this.b = this.persona({ tipus: 'noia', alcada: 1.62, nom: 'Senyora Carme', color: 0xe8a0a0 }, x + 1.3, z);
    this.i = 0; this.t = 0.5; this.fase = 'baralla';
    const d = () => this.fase === 'baralla'
      ? { nom: 'Dos veïns discutint', text: '—Aquesta plaça és meva! —De cap manera, és meva! (Et miren tots dos esperant que els donis la raó.)', op: [
        ['Calma, que és Nadal. Feu-la servir a dies alterns.', () => { this.fase = 'pau'; joc.bombolla(this.a, 'Mira… té raó.', 2.5); setTimeout(() => joc.bombolla(this.b, 'Dies parells per a mi!', 2.5), 900); this.acaba('Embolic resolt: pau entre veïns.', 5); }],
        ['Jo hi posaria un tió gegant i problema resolt.', () => { this.fase = 'pau'; joc.bombolla(this.b, 'Ha, ha, ha! Un tió!', 2.5); setTimeout(() => joc.bombolla(this.a, 'Doncs mira, no és mala idea.', 2.5), 900); this.acaba('Embolic resolt: els has fet riure.', 3); }],
        ['Més fort, que no se us sent!', () => { this.fase = 'enfadats'; joc.bombolla(this.a, 'I tu qui et creus que ets?', 2.5); setTimeout(() => joc.bombolla(this.b, 'Fora d’aquí, entremaliat!', 2.5), 900); joc.puja(1); this.acaba('Els has fet enfadar encara més…'); }],
      ] }
      : { nom: 'Veïns', text: 'Ja està, ja està.', op: [['Adéu!', null]] };
    this.interactua(this.a, d); this.interactua(this.b, d);
    joc.targeta('Baralla per aparcar', 'Dos veïns es barallen per una plaça d’aparcament. Hi pots dir la teva (E).');
  }
  update(dt) {
    const { jugador } = this.joc; this.temps += dt;
    this.a.mira(this.b.x, this.b.z, dt, 4); this.b.mira(this.a.x, this.a.z, dt, 4);
    this.a.anim('Idle'); this.b.anim('Idle');
    this.t -= dt;
    if (this.t <= 0 && this.fase === 'baralla' && dist(jugador, this.a) < 25) {
      const [la, lb] = BARALLA[this.i % BARALLA.length];
      this.joc.bombolla(this.a, la, 2.6); setTimeout(() => { if (this.fase === 'baralla') this.joc.bombolla(this.b, lb, 2.6); }, 1500);
      this.i++; this.t = 4;
    }
    if (this.temps > 160) this.acaba(null);
    this.actualitzaPersones(dt);
    // gesticulen (després del mixer, perquè no se sobreescrigui)
    for (const p of [this.a, this.b]) if (p.bracD && this.fase === 'baralla') p.bracD.rotation.x += Math.sin(this.temps * 5 + (p === this.a ? 0 : 2)) * 0.5 - 0.4;
  }
  marques() { return [{ x: this.a.x, z: this.a.z, color: '#f08c00' }]; }
}


// --------- 6. Carterista en patinet ---------
class Carterista extends Embolic {
  constructor(joc, [x, z]) {
    super(joc, [x, z]);
    this.victima = this.persona({ tipus: 'home', alcada: 1.75, vestit: { dalt: 0x3a5a7a, baix: 0x2a2a2a, barba: 0x5a4a3a, barret: 0 }, nom: 'Senyor Jaume' }, x, z);
    const lladre = new joc.Persona(joc.models, { tipus: 'home', alcada: 1.74, vestit: { dalt: 0x222226, baix: 0x2a2a2e, barret: 0x7a1f1f, barba: 0 } });
    joc.escena.add(lladre.arrel); this.persones.push(lladre); this.lladre = lladre;
    this.fug = new Fugitiu(joc.escena, joc.transit, 'patinet', x + 4, z, { vmax: 6.6, color: 0x111111, persona: lladre });
    this.fase = 'fuig';
    joc.targeta('Carterista en patinet!', 'Li han pres la cartera al senyor Jaume. Agafa una bici o un patinet (E) i acosta’t al lladre.');
    joc.bombolla(this.victima, 'La cartera! S’emporta la cartera!', 3);
    this.interactua(this.victima, () => this.fase === 'torna'
      ? { nom: 'Senyor Jaume', text: 'La meva cartera, amb la foto dels nets i tot! Té, això és per a tu.', op: [['De res!', () => this.acaba('Embolic resolt: cartera recuperada.', 15)]] }
      : { nom: 'Senyor Jaume', text: 'Ha marxat en patinet per allà! Jo ja no tinc cames per córrer…', op: [['L’atrapo!', null]] });
  }
  update(dt) {
    const { jugador } = this.joc; this.temps += dt;
    this.victima.anim('Idle'); this.victima.update(dt);
    if (this.fase === 'fuig') {
      const d = this.fug.update(dt, jugador);
      if (d < 2.8) { this.prop = (this.prop || 0) + dt; if (this.prop > 0.9) {
        this.fase = 'torna'; this.fug.fet = true; this.joc.bombolla(this.lladre, 'Té, té! Pren-la!', 2.5);
        this.joc.avis('Has recuperat la cartera!'); this.joc.targeta('Carterista en patinet!', 'Torna la cartera al senyor Jaume.');
        setTimeout(() => { this.fug.treu(); this.lladre.arrel.visible = false; }, 2500);
      } } else this.prop = 0;
      if (d > 130 || this.temps > 100) this.acaba('El carterista s’ha escapat.');
    } else if (dist(jugador, this.victima) < 1.8) this.acaba('Embolic resolt: cartera recuperada.', 15);
  }
  marques() { return this.fase === 'fuig' ? [{ x: this.fug.x, z: this.fug.z, color: '#f08c00' }] : [{ x: this.victima.x, z: this.victima.z, color: '#f08c00' }]; }
  neteja() { super.neteja(); this.fug?.treu(); }
}

// --------- 7. Caixes escampades: a una furgoneta se li ha obert la porta ---------
class Caixes extends Embolic {
  constructor(joc, [x, z]) {
    super(joc, [x, z]);
    this.r = this.persona({ tipus: 'home', alcada: 1.8, vestit: { dalt: 0x8a5a2a, baix: 0x3a3028, barret: 0x8a5a2a, barba: 0 }, nom: 'Transportista' }, x, z);
    this.queden = 5; this.limit = 50;
    const mat = new THREE.MeshStandardMaterial({ color: 0xb88a55, roughness: 0.9 });
    for (let k = 0; k < 5; k++) {
      const a = Math.random() * Math.PI * 2, d = 7 + Math.random() * 16;
      let [cx, cz] = joc.mon.col.resol(x + Math.cos(a) * d, z + Math.sin(a) * d, 0.5);
      const caixa = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, 0.5), mat); caixa.position.y = 0.2; caixa.rotation.y = a; caixa.castShadow = true;
      this.objecte(caixa, cx, cz, () => { this.queden--; joc.avis(this.queden ? `Caixa recollida (en queden ${this.queden})` : 'Totes les caixes! Torna-les al transportista.'); return true; });
    }
    joc.targeta('Caixes pel carrer!', 'Recull les 5 caixes (E) en 50 segons i torna-les al transportista.');
    joc.bombolla(this.r, 'Ai, la porta! Totes les caixes per terra!', 3);
    this.interactua(this.r, () => this.queden ? { nom: 'Transportista', text: `En falten ${this.queden}! Corre, que tinc més entregues.`, op: [['Ara les porto.', null]] }
      : { nom: 'Transportista', text: 'Les cinc! Ets més ràpida que el meu company. Té, per a un cafè.', op: [['Gràcies!', () => this.acaba('Embolic resolt: caixes recollides.', 8)]] });
  }
  update(dt) {
    this.temps += dt; this.r.anim('Idle'); this.r.update(dt);
    if (this.queden > 0) { this.joc.crono?.(this.limit - this.temps); if (this.temps > this.limit) { this.joc.crono?.(null); this.acaba('S’ha acabat el temps: el transportista les recull sol.'); } }
    else { this.joc.crono?.(null); if (dist(this.joc.jugador, this.r) < 1.8) this.acaba('Embolic resolt: caixes recollides.', 8); }
  }
  marques() { return this.queden ? this.objs.filter(o => o.obj.visible).map(o => ({ x: o.x, z: o.z, color: '#f08c00' })) : [{ x: this.r.x, z: this.r.z, color: '#f08c00' }]; }
  neteja() { super.neteja(); this.joc.crono?.(null); }
}
