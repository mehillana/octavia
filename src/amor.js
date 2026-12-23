// Amor: tres persones del barri amb qui pots sortir. Xerrar, fer regals i anar a cites fa pujar l’afecte.
// Pots tenir més d’una parella, però si una et veu en una cita amb una altra… es posa gelosa.
// Tot és blanc: passejos, cafès i abraçades.
import { segueix } from './naget.js';

const CANDIDATS = [
  { id: 'jana', nom: 'Jana', edat: 24, feina: 'cambrera del cafè de la plaça', tipus: 'noia', alcada: 1.66, color: 0xb5523b, variant: 0.55, lloc: [-150, 70],
    hola: ['Hola! El de sempre?', 'Ja era hora que passessis.'], gust: 'neules', cites: ['la fira de Nadal', 'el Monestir', 'el parc'] },
  { id: 'marc', nom: 'Marc', edat: 27, feina: 'llibreter', tipus: 'home', alcada: 1.81, vestit: { dalt: 0x4a6b4a, baix: 0x2f3a46, barba: 0x3a2a1c, barret: 0 }, lloc: [-20, 40],
    hola: ['Ei! Acabo de rebre una novel·la que t’agradaria.', 'Hola, hola.'], gust: 'un llibre', cites: ['el Monestir', 'la plaça d’Octavià', 'el mercat'] },
  { id: 'ona', nom: 'Ona', edat: 25, feina: 'il·lustradora', tipus: 'noia', alcada: 1.72, color: 0x5b4a8a, variant: 0.85, lloc: [60, -40],
    hola: ['Mira, t’estava dibuixant de memòria.', 'Hola! Tinc les mans plenes de tinta.'], gust: 'retoladors', cites: ['el parc', 'la fira de Nadal', 'la plaça d’Octavià'] },
];
const ETAPES = [[0, 'Coneguts'], [25, 'Amics'], [60, 'Parella']];
const cors = (a) => '♥'.repeat(Math.round(a / 20)) + '♡'.repeat(5 - Math.round(a / 20));

export class Amor {
  constructor(ctx) {
    this.ctx = ctx; this.cita = null; this.gelosT = 0;
    let desat = {}; try { desat = JSON.parse(localStorage.getItem('octavia-amor') || '{}'); } catch { }
    this.gent = CANDIDATS.map(c => {
      const p = new ctx.Persona(ctx.models, { tipus: c.tipus, alcada: c.alcada, nom: c.nom, color: c.color, variant: c.variant, vestit: c.vestit });
      const [x, z] = ctx.aprop(c.lloc); p.arrel.position.set(x, 0, z); ctx.escena.add(p.arrel);
      const g = { ...c, p, casa: [x, z], afecte: desat[c.id]?.afecte || 0, parella: !!desat[c.id]?.parella, xerrat: 0, regal: 0 };
      ctx.extres.push({ p, dialeg: () => this.dialeg(g) });
      return g;
    });
    this.desaT = 0;
  }
  get actiu() { return !!this.cita; }
  desa() { try { localStorage.setItem('octavia-amor', JSON.stringify(Object.fromEntries(this.gent.map(g => [g.id, { afecte: g.afecte, parella: g.parella }])))); } catch { } }
  etapa(g) { return g.parella ? 'Parella' : ETAPES.filter(([m]) => g.afecte >= m).pop()[1]; }
  puja(g, n, motiu) {
    g.afecte = Math.max(0, Math.min(100, g.afecte + n)); this.desa();
    if (motiu) this.ctx.avis(`${g.nom} ${cors(g.afecte)} ${motiu}`);
  }

  dialeg(g) {
    const c = this.ctx, ara = performance.now() / 1000;
    const cap = `${g.nom} · ${g.edat} anys · ${g.feina} — ${this.etapa(g)} ${cors(g.afecte)}`;
    if (this.cita?.g === g) return { nom: cap, text: `Anem a ${this.cita.desti}? Tu guies.`, op: [['Sí, anem-hi.', null], ['Ho deixem per un altre dia.', () => this.cancela('Una altra vegada serà…')]] };
    const op = [];
    op.push(['Xerrar una estona', () => {
      if (ara - g.xerrat < 60) { c.bombolla(g.p, 'Ja hem xerrat fa poc, que he de treballar!', 2.5); return; }
      g.xerrat = ara; this.puja(g, 6, 'ha rigut amb tu.');
      c.bombolla(g.p, atzar(['Saps que la torre del campanar fa 42 metres? Ho he llegit avui.', 'Aquest barri a l’hivern té una llum preciosa.', 'Ahir vaig veure la Naget discutint amb el sergent. Quin parell!', 'Si algun dia faig vacances, me’n vaig a l’Empordà.']), 3.5);
    }]);
    op.push([`Fer-li un regal: ${g.gust} (4 €)`, () => {
      if (c.estat.diners < 4) { c.avis('No tens prou diners.'); return; }
      if (ara - g.regal < 120) { c.bombolla(g.p, 'Un altre regal? Que em malcries!', 2.5); return; }
      c.diners(-4); g.regal = ara; this.puja(g, 12, 'li ha encantat el regal.');
    }]);
    if (g.afecte >= 25 && !this.cita && !c.ocupat()) op.push([g.tipus === 'noia' ? 'Convidar-la a una cita' : 'Convidar-lo a una cita', () => this.comencaCita(g)]);
    if (g.afecte >= 60 && !g.parella) op.push(['Vols sortir amb mi?', () => { g.parella = true; this.desa(); c.bombolla(g.p, 'Pensava que no m’ho diries mai. Sí!', 3); c.avis(`Ara surts amb ${g.nom} ♥`); }]);
    if (g.parella) op.push(['Ho deixem', () => { g.parella = false; g.afecte = 20; this.desa(); c.bombolla(g.p, 'Ah… d’acord. Encara podem ser amics.', 3); }]);
    op.push(['Adéu!', null]);
    const altres = this.gent.filter(o => o !== g && o.parella).length;
    const text = g.parella ? (altres ? `${atzar(g.hola)} …Per cert, m’han dit que no sóc l’única persona amb qui surts. Ja en parlarem.` : `${atzar(g.hola)} Avui t’he trobat a faltar.`) : atzar(g.hola);
    return { nom: cap, text, op: op.slice(0, 4) };
  }

  comencaCita(g) {
    const c = this.ctx, desti = atzar(g.cites);
    const llocs = { 'la fira de Nadal': c.llocFira, 'el Monestir': c.LLOCS.monjo, 'el parc': [70, 60], 'la plaça d’Octavià': c.monestir.placa, 'el mercat': c.llocMercat };
    const [dx, dz] = c.aprop(llocs[desti] || c.LLOCS.monjo);
    this.cita = { g, desti, x: dx, z: dz, t: 0 };
    c.bombolla(g.p, `Va, anem a ${desti}!`, 2.5);
    c.missio(`Cita amb ${g.nom}`, `Porta ${g.nom} a ${desti}. Camina amb calma: si vas en vehicle o massa lluny, s’enfada.`, [dx, dz]);
  }
  cancela(text) {
    const c = this.ctx, g = this.cita.g; this.cita = null; c.missio(null);
    this.puja(g, -8); c.avis(text);
    const [x, z] = g.casa; g.p.arrel.position.set(x, 0, z);
  }
  update(dt) {
    const c = this.ctx, j = c.jugador;
    for (const g of this.gent) {
      if (this.cita?.g === g) continue;
      g.p.mira(j.x, j.z, dt, Math.hypot(g.p.x - j.x, g.p.z - j.z) < 6 ? 4 : 0); g.p.anim('Idle'); g.p.update(dt);
    }
    this.gelosT -= dt;
    if (!this.cita) return;
    const ci = this.cita, g = ci.g; ci.t += dt;
    if (c.vehicles.actual) { this.cancela(`${g.nom} no volia anar en ${c.vehicles.actual.t.nom.replace(/^(la|el) /, '')}… La cita s’ha acabat.`); return; }
    segueix(g.p, j, c.mon.col, dt, 1.6);
    if (Math.hypot(g.p.x - j.x, g.p.z - j.z) > 30) { this.cancela(`Has deixat ${g.nom} enrere…`); return; }
    // gelosia: una altra parella et veu en plena cita
    if (this.gelosT <= 0) for (const o of this.gent) {
      if (o === g || !o.parella) continue;
      if (Math.hypot(o.p.x - j.x, o.p.z - j.z) < 18) {
        this.gelosT = 20; this.puja(o, -25, 't’ha vist en una cita amb una altra persona!');
        c.bombolla(o.p, `${g.nom}?! Qui és ${g.nom}?!`, 3.5);
        if (o.afecte < 30) { o.parella = false; this.desa(); setTimeout(() => c.avis(`${o.nom} ho ha deixat amb tu.`), 2500); }
      }
    }
    if (Math.hypot(ci.x - j.x, ci.z - j.z) < 4) {
      this.cita = null; c.missio(null);
      const bona = ci.t < 150;
      this.puja(g, bona ? 15 : 8, bona ? 'ha gaudit molt de la cita.' : 'diu que ha estat bé, tot i trigar tant.');
      c.bombolla(g.p, atzar([`M’encanta ${ci.desti}. Gràcies per portar-m’hi.`, 'Ho hem de repetir.', 'Saps què? Avui ha estat un dia molt bonic.']), 3.5);
      setTimeout(() => { const [x, z] = g.casa; g.p.arrel.position.set(x, 0, z); }, 6000);
    }
  }
  marques() {
    const m = this.gent.filter(g => g.parella).map(g => ({ x: g.p.x, z: g.p.z, color: '#e0457b' }));
    if (this.cita) m.push({ x: this.cita.x, z: this.cita.z, color: '#e0457b' });
    return m;
  }
}
function atzar(a) { return a[Math.floor(Math.random() * a.length)]; }
