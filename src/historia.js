// La història d'Octavià («El capbreu desaparegut») i les missions amb temps.
//
// Capítols:
//  1. Robatori a l'arxiu: algú s'ha endut el capbreu de 1350 del Monestir. Persecució del noi del patinet groc.
//  2. La xarxa del forn: reparteix les comandes de Nadal de la Montse abans que es refredin.
//  3. La reunió: l'empresari Ferran Puig vol fer un hotel a la plaça. Persecució en cotxe.
//  4. Fuga: la Guàrdia Urbana es pensa que el lladre ets tu. Porta el capbreu al Monestir a temps.
//  5. Nadal a la plaça: convoca els veïns i decideix què fer amb el capbreu.
import * as THREE from 'three';
import { Fugitiu, Vehicle } from './vehicles.js';

const atz = (a) => a[Math.floor(Math.random() * a.length)];
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// ---------- Missió amb temps: passa per uns punts abans que s'acabi el rellotge ----------
export class MissioTemps {
  constructor(ctx, { titol, punts, temps, ordre = true, radi = 4, textPunt, onBe, onMal }) {
    Object.assign(this, { ctx, titol, temps, ordre, radi, textPunt, onBe, onMal });
    this.punts = punts.map(([x, z, nom]) => { const [ax, az] = ctx.aprop([x, z]); const m = ctx.marcador(0xf4b400); m.position.set(ax, 0, az); ctx.escena.add(m); return { x: ax, z: az, nom, m, fet: false }; });
    this.inici = temps; this.acabat = false;
    this.pinta();
  }
  get pendents() { return this.punts.filter(p => !p.fet); }
  pinta() {
    const queden = this.pendents, seg = this.ordre ? queden.slice(0, 1) : queden;
    this.punts.forEach(p => { p.m.visible = !p.fet && seg.includes(p); });
    const p = queden[0];
    this.ctx.missio(this.titol, p ? (this.textPunt ? this.textPunt(p, this.punts.length - queden.length, this.punts.length) : `Ves al punt groc (${this.punts.length - queden.length + 1}/${this.punts.length}).`) : '', this.ordre && p ? [p.x, p.z] : null);
  }
  update(dt) {
    if (this.acabat) return;
    this.temps -= dt;
    this.ctx.crono(this.temps);
    const j = this.ctx.jugador, cands = this.ordre ? this.pendents.slice(0, 1) : this.pendents;
    for (const p of cands) if (Math.hypot(p.x - j.x, p.z - j.z) < this.radi) {
      p.fet = true; this.ctx.escena.remove(p.m); this.ctx.so?.pluck(990, 0.15);
      if (!this.pendents.length) { this.acaba(true); return; }
      this.ctx.avis(p.nom ? `${p.nom}: fet!` : `Punt ${this.punts.length - this.pendents.length} de ${this.punts.length}`);
      this.pinta();
    }
    if (this.temps <= 0) this.acaba(false);
  }
  acaba(be) {
    this.acabat = true; this.ctx.crono(null);
    for (const p of this.punts) this.ctx.escena.remove(p.m);
    (be ? this.onBe : this.onMal)?.(this.inici - this.temps);
  }
  marques() { return (this.ordre ? this.pendents.slice(0, 1) : this.pendents).map(p => ({ x: p.x, z: p.z, color: '#f4b400' })); }
}

// ---------- Persecució: atrapa un fugitiu abans que s'escapi ----------
export class Persecucio {
  constructor(ctx, { titol, text, tipus, persona, temps, vmax, color, aprop = 2.8, onBe, onMal }) {
    Object.assign(this, { ctx, titol, temps, onBe, onMal, aprop });
    const j = ctx.jugador;
    // comença en un carril a 25-45 m
    const cands = [];
    for (const c of ctx.transit.carrils) for (const q of c.p) { const d = Math.hypot(q[0] - j.x, q[1] - j.z); if (d > 22 && d < 45) cands.push(q); }
    const [x, z] = cands.length ? atz(cands) : [j.x + 30, j.z];
    this.fug = new Fugitiu(ctx.escena, ctx.transit, tipus, x, z, { vmax, color, persona });
    this.prop = 0; this.acabat = false;
    ctx.missio(titol, text, null);
  }
  update(dt) {
    if (this.acabat) return;
    this.temps -= dt; this.ctx.crono(this.temps);
    const d = this.fug.update(dt, this.ctx.jugador);
    if (d < this.aprop + (this.fug.tipus === 'cotxe' ? 1.4 : 0)) { this.prop += dt; if (this.prop > 1.0) return this.acaba(true); }
    else this.prop = Math.max(0, this.prop - dt * 0.5);
    if (this.temps <= 0 || d > 140) this.acaba(false);
  }
  acaba(be) {
    this.acabat = true; this.ctx.crono(null); this.fug.fet = true;
    if (be) { this.fug.v = 0; this.onBe?.(this.fug); } else { this.fug.treu(); if (this.fug.persona) this.ctx.escena.remove(this.fug.persona.arrel); this.onMal?.(); }
  }
  marques() { return this.acabat ? [] : [{ x: this.fug.x, z: this.fug.z, color: '#e63946' }]; }
}

// ---------- La història ----------
export class Historia {
  constructor(ctx) {
    this.ctx = ctx; this.cap = 0; this.tasca = null; this.temp = []; this.veins = new Set(); this.record = {};
    try { const r = JSON.parse(localStorage.getItem('octavia-records') || '{}'); this.record = r; } catch { }
  }
  get actiu() { return !!this.tasca; }
  nouPersonatge(nom, tipus, alcada, op, x, z) {
    const { Persona, models, escena, mon } = this.ctx;
    const p = new Persona(models, { tipus, alcada, nom, ...op });
    const [rx, rz] = mon.col.resol(x, z, 0.4); p.arrel.position.set(rx, 0, rz); escena.add(p.arrel);
    this.temp.push(p); return p;
  }
  extra(p, dialeg) { const e = { p, dialeg }; this.ctx.extres.push(e); return e; }
  treuExtra(p) { const i = this.ctx.extres.findIndex(e => e.p === p); if (i >= 0) this.ctx.extres.splice(i, 1); this.ctx.escena.remove(p.arrel); this.temp = this.temp.filter(q => q !== p); }
  desaRecord(clau, t) { if (!this.record[clau] || t < this.record[clau]) { this.record[clau] = t; try { localStorage.setItem('octavia-records', JSON.stringify(this.record)); } catch { } return true; } return false; }

  // Diàlegs que la història canvia (o null perquè surti el de sempre)
  dialeg(id) {
    const c = this.ctx, e = c.estat;
    if (!this.tasca && c.ocupat?.()) return id === 'monjo' ? { nom: 'Germà Benet', text: 'Veig que vas atrafegada. Acaba el que estàs fent i torna.', op: [['D’acord.', null]] } : null;
    if (id === 'monjo') return this.dialegBenet();
    if (id === 'guia' && this.cap === 1 && !this.tasca) return { nom: 'Núria, guia de turisme', text: 'Aquesta nit he vist un noi amb una dessuadora groga sortir del claustre amb un paquet sota el braç. Ara mateix ronda pel barri amb un patinet groc… Mira, allà va!', op: [
      ['Ara l’atrapo!', () => this.persecucioBiel()], ['Dona’m un moment.', null]] };
    if (id === 'montse' && this.cap === 2 && !this.tasca) return { nom: 'Montse, del forn', text: this.cap2fet ? 'Totes entregades i calentes! Escolta bé: aquest «Inversions Puig» és d’en Ferran Puig. Vol fer un hotel a la plaça d’Octavià. I diuen que sense el capbreu ningú pot demostrar que la plaça és del poble. Avui té una reunió a la Casa de Cultura.' : 'Inversions Puig? Sé qui és, però ara no puc parar: tinc quatre comandes de Nadal per repartir. Si les portes abans que es refredin, t’ho explico tot. Amb una bici aniràs més de pressa!', op: this.cap2fet
      ? [['Hi vaig ara mateix.', () => this.comencaCap3()]]
      : [['Dona’m les comandes!', () => this.repartimentMontse()], ['Ara no.', null]] };
    if (id === 'montse' && e.pa === 2 && !this.tasca && this.cap !== 2) return { nom: 'Montse, del forn', text: 'Tinc tres encàrrecs urgents més. Si els portes en menys de dos minuts, et dono dotze euros.' + (this.record.repartiment ? ` El teu rècord és ${fmt(this.record.repartiment)}.` : ''), op: [
      ['Som-hi! (+12 €)', () => this.repartimentExpres()], ['Avui no.', null]] };
    if (id === 'laia' && e.bici >= 4 && !this.tasca) return { nom: 'Laia', text: 'Fem una cursa! Dona la volta al Monestir passant per tots els punts grocs en menys d’un minut i mig. Amb bici, és clar!' + (this.record.cursa ? ` El rècord és ${fmt(this.record.cursa)}.` : ''), op: [
      ['Accepto! (+10 €)', () => this.cursaMonestir()], ['Una altra estona.', null]] };
    if (this.cap === 5 && ['avi', 'montse', 'laia', 'guia', 'pilar'].includes(id) && !this.veins.has(id)) {
      const noms = { avi: 'Avi Ramon', montse: 'Montse, del forn', laia: 'Laia', guia: 'Núria, guia de turisme', pilar: 'Senyora Pilar' };
      const resp = { avi: 'El capbreu ha tornat? Doncs hi seré, encara que sigui amb bastó!', montse: 'Hi portaré coca per a tothom!', laia: 'Puc portar la meva colla? Som sis!', guia: 'Una lectura pública del capbreu! Avisaré tots els grups de turistes.', pilar: 'Ai, quina il·lusió. Hi aniré amb la meva germana.' };
      return { nom: noms[id], text: resp[id], op: [['Fins ara, a la plaça!', () => { this.veins.add(id); this.pintaCap5(); }]] };
    }
    return null;
  }

  dialegBenet() {
    const c = this.ctx;
    if (this.cap === 0) return { nom: 'Germà Benet', text: 'Pau i bé… o no tanta pau. Aquesta nit algú ha entrat a l’arxiu del Monestir i s’ha endut el capbreu de 1350. És el llibre que diu de qui són les terres de la plaça d’Octavià. Sense ell, qualsevol hi podria fer el que volgués. M’ajudes?', op: [
      ['Compta amb mi, germà.', () => { this.cap = 1; c.missio('El capbreu desaparegut', 'Parla amb la Núria, la guia, a l’Oficina de Turisme. Diu que va veure alguna cosa.', c.LLOCS.guia); c.avis('Capítol 1 · Robatori a l’arxiu'); }],
      ['Ara no puc.', null]] };
    if (this.cap === 4 && this.tasca) return { nom: 'Germà Benet', text: 'El capbreu! Ràpid, dona’m-el, que ja sento les sirenes.', op: [['Aquí el té.', () => this.lliuraCapbreu()]] };
    if (this.cap === 5) {
      if (this.veins.size >= 4) return { nom: 'Germà Benet', text: 'Mira quanta gent ha vingut! El capbreu diu ben clar que la plaça és de tothom, des de fa més de sis-cents anys. Ara tu decideixes: el llegim en veu alta aquí mateix, o el portem a l’Arxiu Nacional perquè el guardin per sempre?', op: [
        ['Llegim-lo aquí, davant de tothom.', () => this.final('lectura')],
        ['Portem-lo a l’Arxiu, que hi estarà segur.', () => this.final('arxiu')]] };
      return { nom: 'Germà Benet', text: `El capbreu torna a ser a casa. Ara cal que ho sàpiga tothom: convida els veïns a la plaça (${this.veins.size} de 4). L’avi Ramon, la Montse, la Laia, la Núria, la senyora Pilar…`, op: [['Ara els aviso.', null]] };
    }
    if (this.cap >= 6) return { nom: 'Germà Benet', text: 'Les campanes ja et coneixen. I la plaça, també.', op: [['Adéu, germà.', null]] };
    const pistes = { 1: 'Parla amb la Núria, a l’Oficina de Turisme.', 2: 'La Montse del forn sap tot el que passa al barri.', 3: 'Ves a la Casa de Cultura.', 4: 'Porta’m el capbreu, ràpid!' };
    return { nom: 'Germà Benet', text: pistes[this.cap] || 'Pau i bé.', op: [['D’acord.', null]] };
  }

  // --- Capítol 1 ---
  persecucioBiel() {
    const c = this.ctx;
    const biel = this.nouPersonatge('Biel', 'home', 1.72, { vestit: { dalt: 0xf2c230, baix: 0x2b3a55, barba: 0, barret: 0 } }, c.jugador.x, c.jugador.z);
    c.vehicles.indicaProper();
    this.tasca = new Persecucio(c, { titol: 'El noi del patinet groc', text: 'Atrapa’l abans que s’escapi! Agafa una bici o un patinet de lloguer (E) i acosta-t’hi.', tipus: 'patinet', persona: biel, temps: 150, color: 0xf2c230,
      onBe: (fug) => {
        this.tasca = null;
        const [bx, bz] = c.mon.col.resol(fug.x + 1.2, fug.z, 0.4); biel.arrel.position.set(bx, 0, bz);
        c.bombolla(biel, 'Vale, vale! M’aturo!', 2.5);
        c.missio('El noi del patinet groc', 'Parla amb el Biel.', [bx, bz]);
        this.extra(biel, () => ({ nom: 'Biel', text: 'Jo no sabia què era! Un home amb un abric gris em va pagar cinquanta euros perquè agafés un paquet del claustre i el portés a un cotxe negre. El llibre ja no el tinc. Només em va donar aquest rebut… posa «Inversions Puig».', op: [
          ['Dona’m el rebut.', () => { this.treuExtra(biel); fug.treu(); this.cap = 2; c.avis('Capítol 2 · La xarxa del forn'); c.missio('Inversions Puig', 'Qui és aquest Puig? La Montse del forn coneix tothom del barri.', c.LLOCS.montse); }]] }));
      },
      onMal: () => { this.tasca = null; this.treuExtra(biel); c.avis('S’ha escapat…'); c.missio('El capbreu desaparegut', 'El noi s’ha escapat. Torna a parlar amb la Núria: sempre ronda pel barri.', c.LLOCS.guia); } });
  }

  // --- Capítol 2 ---
  repartimentMontse() {
    const c = this.ctx, punts = this.puntsRepartiment(4, 50, 170);
    this.tasca = new MissioTemps(c, { titol: 'Comandes de Nadal', punts, temps: 170, ordre: false,
      textPunt: (p, f, n) => `Porta les coques a les quatre adreces marcades (${f}/${n}). Abans que es refredin!`,
      onBe: () => { this.tasca = null; this.cap2fet = true; c.avis('Totes repartides!'); c.diners(10); c.missio('Comandes de Nadal', 'Torna al forn: la Montse t’ha d’explicar una cosa.', c.LLOCS.montse); },
      onMal: () => { this.tasca = null; c.avis('S’han refredat les coques…'); c.missio('Inversions Puig', 'Torna al forn i prova-ho una altra vegada.', c.LLOCS.montse); } });
  }
  puntsRepartiment(n, min, max) {
    const c = this.ctx, j = c.jugador, cands = [];
    for (const cam of c.mon.camins) for (let i = 0; i < cam.length; i += 3) {
      const q = cam[i], d = Math.hypot(q[0] - j.x, q[1] - j.z);
      if (d > min && d < max && !c.mon.col.dins(q[0], q[1])) cands.push(q);
    }
    const punts = [], CARRER = ['Cal Soler', 'Ca la Rosa', 'Cal Pep', 'Ca l’Anna', 'Cal Jordi', 'Ca la Mercè'];
    for (let k = 0; k < 200 && punts.length < n && cands.length; k++) {
      const q = atz(cands); if (punts.every(p => Math.hypot(p[0] - q[0], p[1] - q[1]) > 35)) punts.push([q[0], q[1], CARRER[punts.length % CARRER.length]]);
    }
    return punts;
  }

  // --- Capítol 3 ---
  comencaCap3() {
    const c = this.ctx; this.cap = 3; c.avis('Capítol 3 · La reunió');
    const casa = c.mon.edificis.find(e => /Casa de Cultura/.test(e.n || ''));
    const [x, z] = c.aprop(casa ? [casa.cx, casa.cz] : c.LLOCS.guia);
    this.puig = this.nouPersonatge('Ferran Puig', 'home', 1.84, { vestit: { dalt: 0x6b6e73, baix: 0x2a2c30, barba: 0x3a3a3a, barret: 0 }, gruix: 1.05 }, x + 1.5, z);
    this.sandra = this.nouPersonatge('Sandra', 'noia', 1.7, { color: 0x9cc3e6, variant: 0.4 }, x - 1.2, z + 0.8);
    c.missio('La reunió', 'Ves a la Casa de Cultura i descobreix què amaga en Ferran Puig.', [x, z]);
    this.extra(this.puig, () => ({ nom: 'Ferran Puig', text: 'Bona tarda. Si ve per l’hotel, tot és legal: la plaça no té amo, i jo hi faré la cosa més bonica de Sant Cugat. Ara, si em disculpa, tinc pressa.', op: [
      ['Vostè té el capbreu del Monestir.', () => c.bombolla(this.puig, 'Capbreu? No sé de què em parla.', 3)],
      ['(Parlar amb la seva ajudant)', null]] }));
    this.extra(this.sandra, () => ({ nom: 'Sandra', text: this.cap3fallat ? 'Ha tornat a fer la volta per la ronda. Si t’afanyes, encara l’atrapes!' : '(fluix) No puc més. El llibre és al maleter del seu cotxe negre. Diu que el cremarà si cal. Ara mateix se’n va… Allà! Hi ha un cotxe compartit just aquí: agafa’l!', op: [
      ['Gràcies, Sandra. Hi vaig!', () => this.persecucioPuig()], ['Espera un moment.', null]] }));
  }
  persecucioPuig() {
    const c = this.ctx;
    if (this.puig) { this.treuExtra(this.puig); this.puig = null; }
    // cotxe compartit al costat, gratis per a la història
    const j = c.jugador;
    if (!c.vehicles.actual || c.vehicles.actual.tipus !== 'cotxe') c.vehicles.cotxeHistoria(j.x, j.z);
    this.tasca = new Persecucio(c, { titol: 'El cotxe negre', text: 'Segueix el cotxe d’en Puig i acosta-t’hi fins que s’aturi. Amb el cotxe (E per pujar-hi) aniràs més de pressa.', tipus: 'cotxe', temps: 160, color: 0x111214, vmax: 12.4,
      onBe: (fug) => {
        this.tasca = null;
        const [px, pz] = c.mon.col.resol(fug.x + Math.cos(fug.veh.rumb) * 2.2, fug.z - Math.sin(fug.veh.rumb) * 2.2, 0.4);
        this.puig = this.nouPersonatge('Ferran Puig', 'home', 1.84, { vestit: { dalt: 0x6b6e73, baix: 0x2a2c30, barba: 0x3a3a3a, barret: 0 }, gruix: 1.05 }, px, pz);
        c.bombolla(this.puig, 'Prou! D’acord!', 2.5);
        c.missio('El cotxe negre', 'Parla amb en Puig.', [px, pz]);
        this.extra(this.puig, () => ({ nom: 'Ferran Puig', text: 'Està bé, està bé. Aquí té el seu llibre vell. Però sàpiga que ja he trucat a la Guàrdia Urbana: els he dit que el lladre és vostè. A veure qui s’ho creu…', op: [
          ['Agafar el capbreu', () => {
            this.treuExtra(this.puig); this.puig = null; fug.treu(); if (this.sandra) { this.treuExtra(this.sandra); this.sandra = null; }
            this.cap = 4; c.avis('Capítol 4 · Fuga'); c.estat.capbreu = true;
            c.puja(3);
            this.tasca = new MissioTemps(c, { titol: 'Fuga', punts: [[...c.LLOCS.monjo, 'Monestir']], temps: 110, radi: 3.5,
              textPunt: () => 'Porta el capbreu al germà Benet, al Monestir, abans que t’atrapi la Guàrdia Urbana!',
              onBe: () => this.lliuraCapbreu(),
              onMal: () => { this.tasca = null; c.avis('Massa tard! La Guàrdia Urbana t’ha trobat.'); c.detingutHistoria(); } });
          }]] }));
      },
      onMal: () => { this.tasca = null; this.cap3fallat = true; c.avis('L’has perdut de vista…'); c.missio('La reunió', 'Torna amb la Sandra, a la Casa de Cultura.', this.sandra ? [this.sandra.x, this.sandra.z] : null); } });
  }

  // --- Capítol 4 ---
  lliuraCapbreu() {
    const c = this.ctx;
    if (this.tasca) { this.tasca.acabat = true; for (const p of this.tasca.punts || []) c.escena.remove(p.m); c.crono(null); this.tasca = null; }
    c.calma(); this.cap = 5; c.estat.capbreu = false;
    c.avis('Capítol 5 · Nadal a la plaça');
    c.bombolla(c.personatges.monjo, 'Tranquils, agents! Aquesta noia és qui l’ha recuperat.', 3.5);
    this.pintaCap5();
  }
  // si t'atrapen durant la fuga, la Sandra declara a favor teu i ho pots tornar a provar
  detingut() {
    if (this.cap !== 4) return false;
    const c = this.ctx;
    if (this.tasca) { this.tasca.acabat = true; for (const p of this.tasca.punts || []) c.escena.remove(p.m); c.crono(null); this.tasca = null; }
    c.avis('T’han aturat… però la Sandra ha declarat a favor teu. Torna-ho a provar!');
    setTimeout(() => {
      c.puja(2);
      this.tasca = new MissioTemps(c, { titol: 'Fuga', punts: [[...c.LLOCS.monjo, 'Monestir']], temps: 110, radi: 3.5,
        textPunt: () => 'Porta el capbreu al germà Benet, al Monestir, abans que t’atrapi la Guàrdia Urbana!',
        onBe: () => this.lliuraCapbreu(), onMal: () => { this.tasca = null; c.detingutHistoria(); } });
    }, 1500);
    return true;
  }

  // --- Capítol 5 ---
  pintaCap5() {
    const c = this.ctx;
    if (this.veins.size >= 4) c.missio('Nadal a la plaça', 'Tothom ve! Torna amb el germà Benet.', c.LLOCS.monjo);
    else c.missio('Nadal a la plaça', `Convida els veïns a la plaça d’Octavià (${this.veins.size}/4): l’avi Ramon, la Montse, la Laia, la Núria o la senyora Pilar.`, null);
  }
  final(tria) {
    const c = this.ctx; this.cap = 6; c.missio(null); c.diners(30);
    c.final(tria === 'lectura'
      ? 'El germà Benet llegeix el capbreu de 1350 davant de tot el barri, i les campanes del Monestir toquen com feia anys que no tocaven. La plaça d’Octavià és de tothom, i ara tothom ho sap. Ferran Puig no torna a aparèixer pel barri.'
      : 'El capbreu viatja a l’Arxiu Nacional de Catalunya, on el restauren i el digitalitzen perquè qualsevol el pugui consultar. Una còpia queda exposada al Monestir, i cada Nadal els veïns la visiten. La plaça d’Octavià és de tothom, per escrit i per sempre.');
  }

  // --- Missions amb temps opcionals ---
  repartimentExpres() {
    const c = this.ctx;
    this.tasca = new MissioTemps(c, { titol: 'Repartiment exprés', punts: this.puntsRepartiment(3, 40, 130), temps: 120, ordre: false,
      textPunt: (p, f, n) => `Porta els encàrrecs als punts grocs (${f}/${n}).`,
      onBe: (t) => { this.tasca = null; const rec = this.desaRecord('repartiment', t); c.diners(12); c.avis(`Repartiment fet en ${fmt(t)}${rec ? ' · Rècord!' : ''} +12 €`); c.missio(null); },
      onMal: () => { this.tasca = null; c.avis('Temps esgotat! La Montse ho entendrà.'); c.missio(null); } });
  }
  cursaMonestir() {
    const c = this.ctx, [mx, mz] = c.monestir.campanar || c.LLOCS.monjo;
    const punts = [];
    for (let k = 0; k < 7; k++) {
      const a = k / 7 * Math.PI * 2;
      for (let r = 42; r < 90; r += 4) { const x = mx + Math.cos(a) * r, z = mz + Math.sin(a) * r; if (!c.mon.col.dins(x, z)) { punts.push([x, z]); break; } }
    }
    this.tasca = new MissioTemps(c, { titol: 'Volta al Monestir', punts, temps: 90, ordre: true, radi: 5,
      textPunt: (p, f, n) => `Passa pels punts grocs en ordre (${f + 1}/${n}).`,
      onBe: (t) => { this.tasca = null; const rec = this.desaRecord('cursa', t); c.diners(10); c.avis(`Volta en ${fmt(t)}${rec ? ' · Rècord!' : ''} +10 €`); c.missio(null); },
      onMal: () => { this.tasca = null; c.avis('Massa lent! La Laia riu.'); c.missio(null); } });
  }

  update(dt) { this.tasca?.update(dt); for (const p of this.temp) { if (!this.tasca?.fug || this.tasca.fug.persona !== p) { p.mira(this.ctx.jugador.x, this.ctx.jugador.z, dt, Math.hypot(p.x - this.ctx.jugador.x, p.z - this.ctx.jugador.z) < 5 ? 4 : 0); p.anim('Idle'); p.update(dt); } } }
  marques() { return this.tasca ? this.tasca.marques() : []; }
}
