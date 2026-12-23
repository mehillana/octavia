// Història de la Naget, aprenent de la Guàrdia Urbana. Bona agent, però massa rebel per al sergent Roca.
//  1. El walkie perdut: la Naget ha deixat el seu lloc per ajudar una veïna i ha perdut el walkie. Troba’l abans que el sergent se n’adoni.
//  2. Lladres de bicis: algú roba bicis al barri. Persecució en patinet al costat de la Naget.
//  3. L’avís anònim: el sergent diu que no hi vagi. Ella hi va igualment. Persecució de la furgoneta.
//  4. Suspesa: el sergent Roca la suspèn. Convenç-lo amb les proves.
//  5. La jura: la Naget acaba les pràctiques. Tria com vol ser agent.
import { MissioTemps, Persecucio } from './historia.js';

export function segueix(p, jugador, col, dt, dist = 2.2) {
  const dx = jugador.x - p.x, dz = jugador.z - p.z, d = Math.hypot(dx, dz);
  if (d > 40) { const [x, z] = col.resol(jugador.x - 1.5, jugador.z - 1.5, 0.4); p.arrel.position.set(x, 0, z); }
  else if (d > dist) {
    const v = d > 7 ? 4.6 : 1.7, s = Math.min(d - dist, v * dt);
    const [x, z] = col.resol(p.x + dx / d * s, p.z + dz / d * s, 0.35);
    p.arrel.position.set(x, 0, z); p.mira(jugador.x, jugador.z, dt, 8); p.anim(d > 7 ? 'Run' : 'Walk');
  } else { p.mira(jugador.x, jugador.z, dt, 3); p.anim('Idle'); }
  p.update(dt);
}

const UNIFORME = { dalt: 0x1d3f7a, baix: 0x1a2536, barret: 0x1d3f7a, barba: 0 };

export class HistoriaNaget {
  constructor(ctx) {
    this.ctx = ctx; this.cap = 0; this.tasca = null; this.acompanya = false; this.proves = 0;
    const { Persona, models, escena, mon } = ctx;
    const [nx, nz] = ctx.aprop([-110, 20]);
    this.naget = new Persona(models, { tipus: 'noia', alcada: 1.68, nom: 'Naget', color: 0x1d3f7a, variant: 0.15 });
    this.naget.arrel.position.set(nx, 0, nz); escena.add(this.naget.arrel);
    const [rx, rz] = ctx.aprop([-60, -30]);
    this.roca = new Persona(models, { tipus: 'home', alcada: 1.86, nom: 'Sergent Roca', vestit: { ...UNIFORME, barba: 0x5a5048 }, gruix: 1.1 });
    this.roca.arrel.position.set(rx, 0, rz); escena.add(this.roca.arrel);
    ctx.extres.push({ p: this.naget, dialeg: () => this.dialegNaget() }, { p: this.roca, dialeg: () => this.dialegRoca() });
  }
  get actiu() { return !!this.tasca; }
  ocupat() { return this.ctx.ocupat(); }

  dialegNaget() {
    const c = this.ctx, N = 'Naget (aprenent de la Guàrdia Urbana)';
    if (this.tasca) return { nom: N, text: 'Ara no és moment de xerrar, va!', op: [['Som-hi.', null]] };
    if (this.cap === 0) return { nom: N, text: 'Ei, tu. Sí, tu. Sóc la Naget, aprenent de la Guàrdia Urbana. El sergent Roca m’ha posat a vigilar que ningú aparqui a la zona de càrrega… durant SIS hores. He anat un moment a ajudar una senyora amb la compra i he perdut el walkie. Si el Roca truca i no responc, estic morta. M’ajudes a trobar-lo?', op: [
      ['T’ajudo, però em deus una.', () => this.walkie()], ['Ara no puc.', null]] };
    if (this.cap === 1) return { nom: N, text: 'Encara no l’has trobat? Vaig passar pels llocs marcats al mapa.', op: [['Torno a buscar.', () => this.walkie()], ['Després.', null]] };
    if (this.cap === 2) return { nom: N, text: 'T’he de confessar una cosa: aquesta setmana han robat sis bicis al barri, i el sergent diu que «no és prioritari». Doncs per a mi sí. Ara mateix n’he vist un que en porta una de lligada al patinet. Agafa un vehicle i anem!', op: [
      ['Anem a per ell!', () => this.lladreBicis()], ['Un moment.', null]] };
    if (this.cap === 3) return { nom: N, text: 'El lladre ha cantat: tot va a una furgoneta blanca que surt avui de la zona industrial. He trucat al Roca i m’ha dit, literalment: «Tu no hi vas.» Així que… hi anem. Agafa un cotxe, que la furgoneta passarà per aquí.', op: [
      ['Mai m’han agradat les ordres.', () => this.furgoneta()], ['Potser hauries de fer cas al sergent…', () => c.bombolla(this.naget, 'Si sempre féssim cas, encara aniríem a cavall.', 3)]] };
    if (this.cap === 4) return { nom: N, text: 'M’han suspès. Per desobeir. Tenim la furgoneta, les bicis, el lladre… i em suspenen a mi. Si tu parles amb el sergent Roca, potser t’escolta més que a mi. Jo ja no sé com dir-li les coses sense cridar.', op: [['Hi parlo jo.', () => c.missio('Suspesa', 'Parla amb el sergent Roca i defensa la Naget.', [this.roca.x, this.roca.z])]] };
    if (this.cap === 5) return { nom: N, text: 'Demà és la jura de les pràctiques! El Roca diu que puc triar on fer el primer any. Tu què faries?', op: [
      ['Queda’t al barri, fent les coses a la teva manera.', () => this.fi('barri')],
      ['Ves a la unitat de bicicletes: allà la rebel·lia va sobre rodes.', () => this.fi('bicis')]] };
    return { nom: N, text: this.finalText, op: [['Fins aviat, agent.', null]] };
  }
  dialegRoca() {
    const c = this.ctx, R = 'Sergent Roca';
    if (this.cap === 4) return { nom: R, text: 'Si vens a defensar la Naget, estalvia-t’ho. Una agent que no obeeix és un perill. Aquí hi ha normes per algun motiu.', op: [
      ['Té tota la raó: les normes són importants.', () => c.bombolla(this.roca, 'Exacte. I per això està suspesa.', 3)],
      ['Ella ha recuperat sis bicis. Aquí té les proves.', () => this.convenc()],
      ['És la millor agent que té i ho sap.', () => c.bombolla(this.roca, 'Ser bona no vol dir fer el que vulgui.', 3)]] };
    if (this.cap >= 5) return { nom: R, text: 'La Naget… és un mal de cap. Però un mal de cap que fa la feina. No li diguis que he dit això.', op: [['Muts.', null]] };
    return { nom: R, text: atzar(['Circulin, circulin.', 'Has vist la Naget? Fa deu minuts que no respon al walkie.', 'Al meu barri, ordre i bon rotllo. En aquest ordre.']), op: [['Bon dia, sergent.', null]] };
  }

  walkie() {
    const c = this.ctx; if (this.ocupat()) { c.avis('Acaba primer el que estàs fent.'); return; }
    this.cap = 1;
    const punts = [];
    for (let k = 0; k < 40 && punts.length < 3; k++) {
      const a = Math.random() * Math.PI * 2, d = 25 + Math.random() * 50;
      const q = c.aprop([this.naget.x + Math.cos(a) * d, this.naget.z + Math.sin(a) * d]);
      if (punts.every(p => Math.hypot(p[0] - q[0], p[1] - q[1]) > 20)) punts.push([q[0], q[1]]);
    }
    const bo = Math.floor(Math.random() * punts.length);
    punts.forEach((p, i) => p.push(i === bo ? 'walkie' : 'res'));
    this.tasca = new MissioTemps(c, { titol: 'El walkie perdut', punts, temps: 80, ordre: false, radi: 3,
      textPunt: (p, f) => `Busca el walkie de la Naget als punts grocs (${f}/3) abans que truqui el sergent!`,
      onBe: () => this.walkieTrobat(), onMal: () => { this.tasca = null; c.avis('El sergent ha trucat… La Naget s’ha endut una bronca.'); c.missio('El walkie perdut', 'Torna amb la Naget.', [this.naget.x, this.naget.z]); } });
    // s'acaba en trobar el punt bo, no cal passar per tots
    const upd = this.tasca.update.bind(this.tasca);
    this.tasca.update = (dt) => { upd(dt); const t = this.tasca; if (t && !t.acabat && t.punts[bo].fet) t.acaba(true); };
  }
  walkieTrobat() {
    const c = this.ctx; this.tasca = null; this.cap = 2;
    c.avis('Has trobat el walkie!'); c.diners(5);
    c.bombolla(this.naget, 'Ets un sol! Just a temps. Et dec una… i ja sé com pagar-te-la.', 3.5);
    c.missio('La Naget', 'Parla amb la Naget: té un pla.', [this.naget.x, this.naget.z]);
  }
  lladreBicis() {
    const c = this.ctx; if (this.ocupat()) { c.avis('Acaba primer el que estàs fent.'); return; }
    this.acompanya = true; c.vehicles.indicaProper();
    const lladre = new c.Persona(c.models, { tipus: 'home', alcada: 1.78, vestit: { dalt: 0x3a3a3a, baix: 0x222222, barret: 0x111111, barba: 0x3a2a20 } });
    c.escena.add(lladre.arrel);
    this.tasca = new Persecucio(c, { titol: 'Lladres de bicis', text: 'Segueix el lladre del patinet negre. La Naget et segueix com pot!', tipus: 'patinet', persona: lladre, temps: 140, color: 0x111111, vmax: 7.0,
      onBe: (fug) => { this.tasca = null; this.cap = 3; this.proves++; c.diners(8); c.escena.remove(lladre.arrel); fug.treu();
        c.avis('Atrapat! La Naget li posa les manilles.'); c.missio('L’avís anònim', 'Parla amb la Naget.', null); },
      onMal: () => { this.tasca = null; this.acompanya = false; c.avis('S’ha escapat… La Naget està furiosa.'); c.missio('Lladres de bicis', 'Torna a parlar amb la Naget per provar-ho de nou.', null); } });
  }
  furgoneta() {
    const c = this.ctx; if (this.ocupat()) { c.avis('Acaba primer el que estàs fent.'); return; }
    if (!c.vehicles.actual || c.vehicles.actual.tipus !== 'cotxe') c.vehicles.cotxeHistoria(c.jugador.x, c.jugador.z);
    this.tasca = new Persecucio(c, { titol: 'L’avís anònim', text: 'Persegueix la furgoneta blanca de les bicis robades. Amb un cotxe (E) aniràs més de pressa.', tipus: 'cotxe', temps: 150, color: 0xf0f0ee, vmax: 12.0,
      onBe: (fug) => { this.tasca = null; this.cap = 4; this.proves++; c.diners(15); fug.treu();
        c.avis('Furgoneta aturada! Hi ha sis bicis a dins.');
        setTimeout(() => { c.avis('…i el sergent Roca ha suspès la Naget per desobeir.'); c.missio('Suspesa', 'Parla amb la Naget.', null); }, 2600); },
      onMal: () => { this.tasca = null; c.avis('L’heu perduda.'); c.missio('L’avís anònim', 'Torna amb la Naget i torneu-ho a provar.', null); } });
  }
  convenc() {
    const c = this.ctx;
    c.bombolla(this.roca, 'Sis bicis… i el lladre ha confessat. Hm. Està bé: l’aixeco la suspensió. Però que no se n’assabenti ningú, que tinc una reputació.', 4.5);
    this.cap = 5; this.acompanya = false;
    c.missio('La jura', 'La Naget ja no està suspesa! Ves a dir-li-ho.', [this.naget.x, this.naget.z]);
  }
  fi(tria) {
    const c = this.ctx; this.cap = 6; c.missio(null); c.diners(20);
    this.finalText = tria === 'barri'
      ? 'Ara tinc el meu propi carrer. I el sergent Roca ja no em fa vigilar zones de càrrega. Diu que «no hi ha qui t’aguanti, però el barri està més tranquil».'
      : 'A la unitat de bicicletes vaig més ràpida que ningú. El sergent Roca diu que almenys ara, quan desobeeixo, ho faig fent esport.';
    c.avis('Història de la Naget completada! +20 €');
    c.bombolla(this.naget, tria === 'barri' ? 'Al barri, doncs! A la meva manera.' : 'Bicis! Que tremoli el carril bici!', 4);
  }

  update(dt) {
    const c = this.ctx, j = c.jugador;
    this.tasca?.update(dt);
    if (this.acompanya && !c.vehicles.actual) segueix(this.naget, j, c.mon.col, dt, 2.4);
    else if (this.acompanya && c.vehicles.actual) { this.naget.arrel.visible = false; }
    if (!this.acompanya || !c.vehicles.actual) this.naget.arrel.visible = true;
    if (!this.acompanya) { this.naget.mira(j.x, j.z, dt, Math.hypot(this.naget.x - j.x, this.naget.z - j.z) < 6 ? 4 : 0); this.naget.anim('Idle'); this.naget.update(dt); }
    this.roca.mira(j.x, j.z, dt, Math.hypot(this.roca.x - j.x, this.roca.z - j.z) < 6 ? 4 : 0); this.roca.anim('Idle'); this.roca.update(dt);
  }
  marques() {
    const m = this.tasca ? this.tasca.marques() : [];
    if (!this.tasca && this.cap < 6) m.push({ x: this.naget.x, z: this.naget.z, color: '#1d3f7a' });
    return m;
  }
}
function atzar(a) { return a[Math.floor(Math.random() * a.length)]; }
