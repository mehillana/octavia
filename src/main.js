// Octavià — un joc de món obert al centre de Sant Cugat.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { construeixBarri } from './mon.js';
import { carregaModels, Persona, Vianant } from './personatges.js';
import { GossosAmbAmo, Converses, Fira, Music, SALUTACIONS } from './vida.js';
import { Embolics } from './embolics.js';
import { Multijugador, servidorDisponible } from './multijugador.js';
import { fites } from './fites.js';
import { Vehicles } from './vehicles.js';
import { Historia } from './historia.js';
import { CagaTio, Castanyera } from './minijocs.js';
import { HistoriaNaget } from './naget.js';
import { Amor } from './amor.js';
import { Transit, NomsCarrers, llumsNadal, arbreNadal, terrasses, Coloms, monestir, So } from './ambient.js';

const $ = (id) => document.getElementById(id);
const BASE = './';

// ---------------- Render i escena ----------------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.62;
$('joc').appendChild(renderer.domElement);

const escena = new THREE.Scene();
escena.fog = new THREE.Fog(0xd8cdbf, 90, 420);
const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 900);

// Cel i sol de tarda d'hivern
const cel = new Sky(); cel.scale.setScalar(4000); escena.add(cel);
const u = cel.material.uniforms;
u.turbidity.value = 6; u.rayleigh.value = 1.8; u.mieCoefficient.value = 0.004; u.mieDirectionalG.value = 0.8;
const sol = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - 15), THREE.MathUtils.degToRad(228));
u.sunPosition.value.copy(sol);
const pmrem = new THREE.PMREMGenerator(renderer);
const escCel = new THREE.Scene(); const cel2 = cel.clone(); escCel.add(cel2);
escena.environment = pmrem.fromScene(escCel, 0, 0.1, 1000).texture;
escena.environmentIntensity = 0.55;

const llumSol = new THREE.DirectionalLight(0xffc98f, 3.2);
llumSol.castShadow = true;
llumSol.shadow.mapSize.set(4096, 4096);
const sc = llumSol.shadow.camera; sc.left = -70; sc.right = 70; sc.top = 70; sc.bottom = -70; sc.near = 1; sc.far = 400;
llumSol.shadow.bias = -0.0004; llumSol.shadow.normalBias = 0.03;
escena.add(llumSol, llumSol.target);
escena.add(new THREE.HemisphereLight(0xcfe0ff, 0x8a7a63, 0.55));

addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });

// ---------------- Estat del joc ----------------
const estat = {
  diners: 0, enrenou: 0, calmTemps: 0, pausa: true,
  gorra: 0, pa: 0, bici: 0, torres: 0, torresVistes: new Set(), final: 0, txemaCops: 0,
};
let mon, models, jugador, vianants = [], personatges = {}, guardes = [], objectes = [];
const tecles = {};
let yaw = Math.PI, pitch = 0.32, distBase = 5.2, distVeh = 0, camProva = null;
const extres = [];           // altres persones amb qui es pot parlar (fira, converses, embolics…)
let multi = null, apiServidor = null, xatObert = false, xatNormes = false;
// ---------------- Xat de proximitat (multijugador) ----------------
function liniaXat(nom, text, { id = null, propi = false, sistema = false } = {}) {
  const log = $('xat-log');
  const el = document.createElement('div');
  el.className = 'xat-linia' + (sistema ? ' sistema' : '') + (propi ? ' propi' : '');
  if (sistema) el.textContent = text;
  else {
    const b = document.createElement('b'); b.textContent = nom + ': ';
    el.append(b, document.createTextNode(text));
    if (id && !propi) {
      const s = document.createElement('button'); s.type = 'button'; s.className = 'xat-silencia'; s.textContent = 'silencia'; s.title = 'No vull veure els missatges de ' + nom;
      s.addEventListener('click', () => { multi.silencia(id); liniaXat('', `Has silenciat ${nom}. Ja no veuràs els seus missatges.`, { sistema: true }); });
      el.append(s);
    }
  }
  log.append(el);
  while (log.children.length > 8) log.firstChild.remove();
  el.dataset.t = performance.now();
  $('xat').hidden = false;
}
function obreXat() {
  if (!multi?.actiu || xatObert) return;
  xatObert = true;
  for (const k in tecles) tecles[k] = false;
  if (!xatNormes) { xatNormes = true; liniaXat('', 'Xat de proximitat: et llegeixen els jugadors que tens a prop. Sigues amable i no comparteixis dades personals (telèfon, adreça, xarxes).', { sistema: true }); }
  $('xat').hidden = false; $('xat').classList.add('obert');
  document.exitPointerLock?.();
  const inp = $('xat-entrada'); inp.hidden = false; inp.value = ''; inp.focus();
}
function tancaXat(enviar) {
  const inp = $('xat-entrada');
  if (enviar && inp.value.trim()) multi.diu(inp.value);
  inp.blur(); inp.hidden = true; $('xat').classList.remove('obert');
  xatObert = false;
  if (!estat.pausa && !dialeg && !matchMedia('(pointer: coarse)').matches) renderer.domElement.requestPointerLock?.();
}
$('xat-entrada').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); tancaXat(true); }
  else if (e.key === 'Escape') { e.preventDefault(); tancaXat(false); }
  e.stopPropagation();
});
$('xat-entrada').addEventListener('blur', () => { if (xatObert) setTimeout(() => { if (xatObert && document.activeElement !== $('xat-entrada')) tancaXat(false); }, 150); });
let embolics = null, gossos = null, converses = null, fira = null, music = null;
let vehicles = null, historia = null, minijoc = null, ctx = null, tioCast = [], naget = null, amor = null;
// Opcions del jugador
const opcions = { sens: 1, invY: false, camAuto: true, qualitat: matchMedia('(pointer: coarse)').matches ? 'baixa' : 'alta' };
try { Object.assign(opcions, JSON.parse(localStorage.getItem('octavia-opcions') || '{}')); } catch { }
const desaOpcions = () => { try { localStorage.setItem('octavia-opcions', JSON.stringify(opcions)); } catch { } };
let radiVis = 75, ultimaCam = 0;

// ---------------- Missions i diàlegs ----------------
const LLOCS = {
  inici: [-92, -6], avi: [-244, 92], montse: [36, 38], pilar: [190, -98], laia: [44, -66], txema: [104, 100],
  guia: [-250, 30], monjo: [-196, 52], gorra: [-170, -66], bici: [110, 104],
  torres: [[-124, 66], [-129, -10], [-131, 44], [-266, -12]],
};

function aprop([x, z]) {
  if (!mon.col.dins(x, z)) { const [rx, rz] = mon.col.resol(x, z, 0.4); return [rx, rz]; }
  let millor = [x, z], bd = Infinity;
  for (const c of mon.camins) for (const p of c) { const d = Math.hypot(p[0] - x, p[1] - z); if (d < bd) { bd = d; millor = p; } }
  return millor;
}

const LINIES_VIANANTS = [
  'Bon dia! Quin fred que fa avui, eh?', 'Has vist com han deixat la plaça d’en Coll? Preciosa.', 'Perdona, vaig una mica de pressa.',
  'Al forn de l’avinguda de Cerdanyola fan unes coques…', 'Diuen que el campanar fa més de quaranta metres.', 'Jo de petita jugava a la plaça d’Octavià.',
  'Ara tot són patinets elèctrics. Abans anàvem a peu i prou!', 'Si busques el Monestir, és allà, darrere el passeig.', 'Bones festes!', 'No et conec… ets nou al barri?',
  'Aquest carrer abans era tot de terra.', 'Què hi fas mirant-me així?', 'Diumenge hi ha mercat, no te’l perdis.',
];

const DIALEGS = {
  avi: () => {
    if (estat.gorra === 0) return { nom: 'Avi Ramon', text: 'Ai, noi… He perdut la gorra als Jardins del Monestir mentre donava molles als coloms. Sense ella se’m refreda el cap. Me la portes?', op: [['I tant, ara hi vaig.', () => { estat.gorra = 1; missio('La gorra de l’avi', 'Busca la gorra als Jardins del Monestir.', LLOCS.gorra); }], ['Ara no puc.', null]] };
    if (estat.gorra === 1) return { nom: 'Avi Ramon', text: 'Era als jardins, al costat del Monestir. Vermella, de llana. No té pèrdua!', op: [['D’acord.', null]] };
    if (estat.gorra === 2) return { nom: 'Avi Ramon', text: 'La meva gorra! Ets un sol. Té, cinc euros per a un cafè. I si vols fer més coses pel barri, la Montse del forn sempre necessita mans.', op: [['Gràcies, Ramon!', () => { estat.gorra = 3; diners(5); missio(null); avis('Missió completada: +5 €'); }]] };
    return { nom: 'Avi Ramon', text: 'Ja tinc el cap calentet. Aquí em quedo, veient passar la gent.', op: [['Fins aviat.', null]] };
  },
  montse: () => {
    if (estat.pa === 0) return { nom: 'Montse, del forn', text: 'Hola, maco! La senyora Pilar m’ha encarregat una coca de llardons i no puc deixar el taulell. Viu a la plaça d’en Coll. Li portes, que encara és calenta?', op: [['Dona’m la coca.', () => { estat.pa = 1; missio('Coca calenta', 'Porta la coca a la senyora Pilar, a la plaça d’en Coll.', LLOCS.pilar); avis('Tens la coca de llardons'); }], ['Una altra estona.', null]] };
    if (estat.pa === 1) return { nom: 'Montse, del forn', text: 'La plaça d’en Coll és pujant pel carrer de Montserrat, a mà dreta. Corre, que es refreda!', op: [['Ja hi vaig.', null]] };
    return { nom: 'Montse, del forn', text: 'Gràcies per l’encàrrec! Avui el pa m’ha sortit boníssim.', op: [['Fins demà!', null]] };
  },
  pilar: () => {
    if (estat.pa === 1) return { nom: 'Senyora Pilar', text: 'Una coca de llardons de la Montse! Quina olor… Té, deu euros, que la feina s’ha de pagar.', op: [['Moltes gràcies!', () => { estat.pa = 2; diners(10); missio(null); avis('Missió completada: +10 €'); }]] };
    return { nom: 'Senyora Pilar', text: 'Aquesta plaça és la més tranquil·la de Sant Cugat. Fins que hi arriben els nens de l’escola, és clar.', op: [['Ja m’ho imagino.', null]] };
  },
  laia: () => {
    if (estat.bici === 0) return { nom: 'Laia', text: '(plorant) El Txema m’ha pres la bici! Sempre fa el mateix. És al carrer del Vallès, fent-se el xulo.', op: [['Ja t’ajudo jo.', () => { estat.bici = 1; missio('La bici de la Laia', 'Recupera la bici que té el Txema, al carrer del Vallès.', LLOCS.txema); }], ['Ho sento, no em fico en baralles.', null]] };
    if (estat.bici === 3) return { nom: 'Laia', text: 'La meva bici!! Gràcies, gràcies, gràcies! Té, és tot el que tinc estalviat.', op: [['No cal… bé, d’acord.', () => { estat.bici = 4; diners(8); missio(null); avis('Missió completada: +8 €'); }]] };
    if (estat.bici >= 4) return { nom: 'Laia', text: 'Ara la tanco sempre amb cadenat!', op: [['Molt bé!', null]] };
    return { nom: 'Laia', text: 'És al carrer del Vallès. Vés amb compte, que el Txema és un bèstia.', op: [['D’acord.', null]] };
  },
  txema: () => {
    if (estat.bici === 1) return { nom: 'Txema', text: 'Què vols, tu? La bici? Ara és meva. Si la vols, paga deu euros… o prova de prendre-me-la.', op: [
      ['Pagar 10 €', () => { if (estat.diners >= 10) { diners(-10); estat.bici = 2; avis('El Txema deixa anar la bici'); mostraBici(); } else avis('No tens prou diners'); }],
      ['Torna-la, va, que és una nena.', () => avis('El Txema riu i no es mou')],
      ['(Empeny-lo amb F)', null]] };
    if (estat.bici === 2) return { nom: 'Txema', text: 'Ja la tens, pesat. Emporta-te-la.', op: [['Adéu.', null]] };
    return { nom: 'Txema', text: 'Deixa’m en pau.', op: [['…', null]] };
  },
  guia: () => {
    if (estat.torres === 0) return { nom: 'Núria, guia de turisme', text: 'Saps que el Monestir estava envoltat per una muralla amb torres? Encara en queden. Si en visites quatre, et dono un premi.', op: [['Accepto el repte!', () => { estat.torres = 1; actualitzaTorres(); avis('Busca les torres marcades al mapa'); }], ['Potser més tard.', null]] };
    if (estat.torres === 1) return { nom: 'Núria, guia de turisme', text: `Portes ${estat.torresVistes.size} de 4 torres. Són al voltant del Monestir.`, op: [['Continuo buscant.', null]] };
    if (estat.torres === 2) return { nom: 'Núria, guia de turisme', text: 'Les quatre! Ja ets tota una historiadora del barri. Té, quinze euros i el carnet de guia honorari.', op: [['Genial!', () => { estat.torres = 3; diners(15); missio(null); avis('Missió completada: +15 €'); }]] };
    return { nom: 'Núria, guia de turisme', text: 'Torna quan vulguis, que sempre hi ha una història nova.', op: [['Ho faré.', null]] };
  },
  monjo: () => {
    const fetes = [estat.gorra === 3, estat.pa === 2, estat.bici === 4, estat.torres === 3].filter(Boolean).length;
    if (fetes < 4) return { nom: 'Germà Benet', text: `Pau i bé. Aquest barri és ple de gent que necessita una mà. Has ajudat ${fetes} de 4 veïns. Quan els hagis ajudat a tots, torna.`, op: [['Ho faré.', null]] };
    if (estat.final === 0) return { nom: 'Germà Benet', text: 'Ho has fet. L’avi, la Montse, la Laia, la Núria… Ara ja ets del barri. Benvinguda a Octavià, com en deien fa mil anys.', op: [['Gràcies, germà.', () => { estat.final = 1; final(); }]] };
    return { nom: 'Germà Benet', text: 'Les campanes ja et coneixen.', op: [['Adéu.', null]] };
  },
};

// ---------------- Interfície ----------------
function diners(n) { estat.diners = Math.max(0, estat.diners + n); $('diners').textContent = estat.diners + ' €'; }
let missioActual = null;
function missio(titol, text, lloc) {
  missioActual = titol ? { titol, text, lloc: lloc ? aprop(lloc) : null } : null;
  $('missio').hidden = !titol;
  if (titol) { $('missio-titol').textContent = titol; $('missio-text').textContent = text; }
}
function crono(t) {
  const el = $('crono');
  if (t == null) { el.hidden = true; return; }
  t = Math.max(0, t); el.hidden = false;
  el.textContent = `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  el.classList.toggle('urgent', t < 15);
}
function calma() {
  estat.enrenou = 0; estat.calmTemps = 0; pintaEnrenou();
  for (const g of guardes) if (!g.retirat) { g.retirat = true; }
  vehicles?.retiraPolicia();
}
function obreMinijoc(Classe, preu, premi) {
  if (estat.diners < preu) { avis(`Costa ${preu} € i no en tens prou`); return; }
  diners(-preu); document.exitPointerLock?.();
  minijoc = new Classe((punts) => { minijoc = null; if (punts != null) premi(punts); if (!estat.pausa) renderer.domElement.requestPointerLock?.(); });
}
$('minijoc-surt').addEventListener('click', () => minijoc?.surt());
let avisT = 0;
function avis(t) { const a = $('avis'); a.textContent = t; a.classList.add('visible'); clearTimeout(avisT); avisT = setTimeout(() => a.classList.remove('visible'), 2600); }
function pintaEnrenou() { $('enrenou').innerHTML = [0, 1, 2].map(i => `<i class="${i < estat.enrenou ? 'on' : ''}"></i>`).join(''); }

let dialeg = null;
function obreDialeg(id, persona) {
  const d = historia?.dialeg(id) || DIALEGS[id]();
  dialeg = { id, persona, d };
  if (persona) persona.parlant = true;
  $('dialeg-nom').textContent = d.nom;
  $('dialeg-text').textContent = d.text;
  $('dialeg-op').innerHTML = d.op.map(([t], i) => `<button data-i="${i}"><b>${i + 1}</b> ${t}</button>`).join('');
  $('dialeg').hidden = false;
  document.exitPointerLock?.();
}
function obreDialegObj(d, persona) {
  dialeg = { id: null, persona, d };
  if (persona) persona.parlant = true;
  $('dialeg-nom').textContent = d.nom; $('dialeg-text').textContent = d.text;
  $('dialeg-op').innerHTML = d.op.map(([t], i) => `<button data-i="${i}"><b>${i + 1}</b> ${t}</button>`).join('');
  $('dialeg').hidden = false; document.exitPointerLock?.();
}
function targetaEmbolic(titol, text) {
  const el = $('embolic');
  if (!titol) { el.hidden = true; return; }
  el.hidden = false; el.querySelector('b').textContent = 'Embolic: ' + titol; el.querySelector('span').textContent = text;
}
function triaOpcio(i) {
  if (!dialeg) return;
  const o = dialeg.d.op[i]; if (!o) return;
  const p = dialeg.persona;
  tancaDialeg();
  if (o[1]) o[1]();
  if (p && p.nom) {/* res */ }
}
function tancaDialeg() { if (dialeg?.persona) dialeg.persona.parlant = false; dialeg = null; $('dialeg').hidden = true; if (!estat.pausa) renderer.domElement.requestPointerLock?.(); }
$('dialeg-op').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) triaOpcio(+b.dataset.i); });

function parlaVianant(v) {
  const t = v.enfadat > 0 ? 'Encara tens la barra de parlar-me? Fuig!' : LINIES_VIANANTS[Math.floor(Math.random() * LINIES_VIANANTS.length)];
  dialeg = { id: null, persona: v, d: { nom: 'Veí del barri', text: t, op: [['Adéu!', null]] } };
  v.parlant = true;
  $('dialeg-nom').textContent = 'Veí del barri'; $('dialeg-text').textContent = t;
  $('dialeg-op').innerHTML = `<button data-i="0"><b>1</b> Adéu!</button>`; $('dialeg').hidden = false;
  document.exitPointerLock?.();
}

// Bombolles de text sobre els caps
const bombolles = [];
function bombolla(persona, text, temps = 2.2) {
  const el = document.createElement('div'); el.className = 'bombolla'; el.textContent = text; $('capa').appendChild(el);
  bombolles.push({ persona, el, temps });
}

// ---------------- Objectes de missió ----------------
function marcador(color) {
  const g = new THREE.Group();
  const anell = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.06, 8, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 }));
  anell.rotation.x = Math.PI / 2; anell.position.y = 0.05; g.add(anell);
  const raig = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 6, 8, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35 }));
  raig.position.y = 3; g.add(raig);
  return g;
}
function creaGorra() {
  const [x, z] = aprop(LLOCS.gorra);
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xb3262e, roughness: 0.9 });
  const cos = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat); cos.scale.y = 0.7; g.add(cos);
  const visera = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 16, 1, false, -0.8, 1.6), mat); visera.position.set(0, 0.01, 0.06); g.add(visera);
  g.position.set(x, 0.05, z); g.traverse(o => o.castShadow = true);
  const m = marcador(0xe63946); m.position.set(x, 0, z);
  escena.add(g, m);
  objectes.push({ id: 'gorra', obj: g, marc: m, x, z, agafa: () => { if (estat.gorra === 1) { estat.gorra = 2; avis('Has trobat la gorra!'); missio('La gorra de l’avi', 'Torna-li la gorra a l’avi Ramon, a la plaça d’Octavià.', LLOCS.avi); return true; } return false; } });
}
let biciObj = null;
function creaBici() {
  const g = new THREE.Group(), negre = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.6 }), quadre = new THREE.MeshStandardMaterial({ color: 0x2aa6d8, roughness: 0.35, metalness: 0.4 });
  for (const x of [-0.5, 0.5]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.035, 8, 24), negre); r.position.set(x, 0.33, 0); g.add(r); }
  const tub = (x1, y1, x2, y2) => { const l = Math.hypot(x2 - x1, y2 - y1); const t = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, l, 6), quadre); t.position.set((x1 + x2) / 2, (y1 + y2) / 2, 0); t.rotation.z = Math.atan2(x1 - x2, y2 - y1); g.add(t); };
  tub(-0.5, 0.33, -0.05, 0.75); tub(-0.05, 0.75, 0.42, 0.72); tub(-0.5, 0.33, 0.1, 0.33); tub(0.1, 0.33, -0.05, 0.75); tub(0.1, 0.33, 0.42, 0.72); tub(0.42, 0.72, 0.5, 0.33); tub(0.42, 0.72, 0.42, 0.95);
  g.traverse(o => o.castShadow = true); g.visible = false;
  escena.add(g); biciObj = g;
}
function mostraBici() {
  const t = personatges.txema;
  const [x, z] = mon.col.resol(t.x + 1.2, t.z + 0.6, 0.6);
  biciObj.position.set(x, 0, z); biciObj.visible = true;
  const m = marcador(0x2aa6d8); m.position.set(x, 0, z); escena.add(m);
  objectes.push({ id: 'bici', obj: biciObj, marc: m, x, z, agafa: () => { if (estat.bici === 2) { estat.bici = 3; avis('Tens la bici de la Laia'); missio('La bici de la Laia', 'Torna-li la bici a la Laia.', LLOCS.laia); return true; } return false; } });
}
const marcsTorres = [];
function actualitzaTorres() {
  if (estat.torres !== 1) return;
  LLOCS.torres.forEach((t, i) => {
    if (estat.torresVistes.has(i) || marcsTorres[i]) return;
    const [x, z] = aprop(t); const m = marcador(0xf4b400); m.position.set(x, 0, z); escena.add(m); marcsTorres[i] = { m, x, z };
  });
  missio('Les torres de la muralla', `Visita les torres antigues (${estat.torresVistes.size}/4).`, null);
}

// ---------------- Guàrdia Urbana i enrenou ----------------
function puja(n) {
  estat.enrenou = Math.min(3, estat.enrenou + n); estat.calmTemps = 0; pintaEnrenou();
  while (guardes.filter(g => !g.retirat).length < estat.enrenou) creaGuarda();
}
function creaGuarda() {
  const g = new Persona(models, { tipus: 'soldat', color: 0x3a4f7a, alcada: 1.82, nom: 'Guàrdia Urbana' });
  // apareix en una vorera a uns 35 m, fora de la vista si pot ser
  let millor = null;
  for (let k = 0; k < 40; k++) {
    const c = mon.camins[Math.floor(Math.random() * mon.camins.length)], p = c[Math.floor(Math.random() * c.length)];
    const d = Math.hypot(p[0] - jugador.x, p[1] - jugador.z);
    if (d > 25 && d < 55) { millor = p; break; }
  }
  if (!millor) millor = [jugador.x + 30, jugador.z];
  g.arrel.position.set(millor[0], 0, millor[1]); escena.add(g.arrel);
  g.retirat = false; guardes.push(g);
  bombolla(g, 'Alto! Guàrdia Urbana!');
}
function detingut() {
  avis('T’ha enxampat la Guàrdia Urbana: multa de 20 €');
  diners(-20);
  estat.enrenou = 0; pintaEnrenou();
  for (const g of guardes) { escena.remove(g.arrel); } guardes = [];
  if (vehicles?.actual) { vehicles.actual.v = 0; vehicles.baixa(); }
  vehicles?.retiraPolicia();
  const [x, z] = aprop(LLOCS.inici); jugador.arrel.position.set(x, 0, z);
  historia?.detingut();
  $('fos').classList.add('visible'); setTimeout(() => $('fos').classList.remove('visible'), 900);
}

// ---------------- Entrada ----------------
addEventListener('keydown', (e) => {
  // mentre escrius al xat (o a qualsevol camp de text), les tecles no mouen el personatge
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  if (minijoc) { minijoc.tecla(e, true); return; }
  if (multi?.actiu && !estat.pausa && !dialeg && (e.code === 'KeyT' || e.code === 'Enter')) { e.preventDefault(); obreXat(); return; }
  tecles[e.code] = true;
  if (estat.pausa) return;
  if (dialeg) { if (/^Digit[1-9]$/.test(e.code)) triaOpcio(+e.code.slice(5) - 1); if (e.code === 'Escape') tancaDialeg(); return; }
  if (e.code === 'KeyE') interactua();
  if (e.code === 'KeyF') empeny();
  if (e.code === 'Space') { e.preventDefault(); salta(); }
});
addEventListener('keyup', (e) => { tecles[e.code] = false; if (minijoc) minijoc.tecla(e, false); });
renderer.domElement.addEventListener('click', () => { if (!estat.pausa && !dialeg) renderer.domElement.requestPointerLock?.(); });
addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== renderer.domElement) return;
  yaw -= e.movementX * 0.0025 * opcions.sens; pitch = Math.max(-0.25, Math.min(1.1, pitch + e.movementY * 0.0022 * opcions.sens * (opcions.invY ? -1 : 1)));
  ultimaCam = performance.now();
});
addEventListener('wheel', (e) => { distBase = Math.max(2.4, Math.min(12, distBase + e.deltaY * 0.004)); }, { passive: true });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && !dialeg && !xatObert && !minijoc && !estat.pausa && !estat.final) pausa(true); });

// Controls tàctils
const toc = { x: 0, z: 0, actiu: false };
function tactil() {
  if (!matchMedia('(pointer: coarse)').matches) return;
  document.body.classList.add('tactil');
  const pad = $('pad'), bola = $('pad-bola');
  let id = null, cx = 0, cy = 0;
  pad.addEventListener('touchstart', (e) => { const t = e.changedTouches[0]; id = t.identifier; const r = pad.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; toc.actiu = true; e.preventDefault(); }, { passive: false });
  addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === id) { const dx = t.clientX - cx, dy = t.clientY - cy, l = Math.min(50, Math.hypot(dx, dy)), a = Math.atan2(dy, dx); toc.x = Math.cos(a) * l / 50; toc.z = Math.sin(a) * l / 50; bola.style.transform = `translate(${toc.x * 40}px,${toc.z * 40}px)`; }
      else if (t.clientX > innerWidth / 2 && t._ultim !== undefined) { }
    }
  }, { passive: true });
  addEventListener('touchend', (e) => { for (const t of e.changedTouches) if (t.identifier === id) { id = null; toc.x = toc.z = 0; toc.actiu = false; bola.style.transform = ''; } });
  // arrossegar a la dreta: càmera
  let ult = null;
  $('joc').addEventListener('touchstart', (e) => { const t = e.changedTouches[0]; if (t.clientX > innerWidth * 0.45) ult = { id: t.identifier, x: t.clientX, y: t.clientY }; }, { passive: true });
  $('joc').addEventListener('touchmove', (e) => { for (const t of e.changedTouches) if (ult && t.identifier === ult.id) { yaw -= (t.clientX - ult.x) * 0.006 * opcions.sens; pitch = Math.max(-0.25, Math.min(1.1, pitch + (t.clientY - ult.y) * 0.005 * opcions.sens * (opcions.invY ? -1 : 1))); ultimaCam = performance.now(); ult.x = t.clientX; ult.y = t.clientY; } }, { passive: true });
  $('b-parla').addEventListener('touchstart', (e) => { e.preventDefault(); if (!dialeg) interactua(); }, { passive: false });
  $('b-xat').addEventListener('touchstart', (e) => { e.preventDefault(); obreXat(); }, { passive: false });
  $('b-salta').addEventListener('touchstart', (e) => { e.preventDefault(); salta(); }, { passive: false });
  $('b-empeny').addEventListener('touchstart', (e) => { e.preventDefault(); if (!dialeg) empeny(); }, { passive: false });
  $('b-corre').addEventListener('touchstart', (e) => { e.preventDefault(); tecles.ShiftLeft = !tecles.ShiftLeft; $('b-corre').classList.toggle('on', tecles.ShiftLeft); }, { passive: false });
}

// ---------------- Accions ----------------
function mesProper(maxD) {
  let millor = null, bd = maxD;
  for (const [id, p] of Object.entries(personatges)) { const d = Math.hypot(p.x - jugador.x, p.z - jugador.z); if (d < bd) { bd = d; millor = { tipus: 'personatge', id, p }; } }
  for (const v of vianants) { const d = Math.hypot(v.x - jugador.x, v.z - jugador.z); if (d < bd - 0.3) { bd = d; millor = { tipus: 'vianant', p: v }; } }
  for (const e of extres) { if (e.p.arrel && !e.p.arrel.visible) continue; const d = Math.hypot(e.p.x - jugador.x, e.p.z - jugador.z); if (d < bd - 0.2) { bd = d; millor = { tipus: 'extra', e, p: e.p }; } }
  for (const o of objectes) { const d = Math.hypot(o.x - jugador.x, o.z - jugador.z); if (o.obj.visible && d < bd + 0.6) { bd = d; millor = { tipus: 'objecte', o }; } }
  return millor;
}
function interactua() {
  if (vehicles?.actual) { vehicles.baixa(); return; }
  const m = mesProper(2.4);
  if (!m) { const v = vehicles?.proper(jugador.x, jugador.z); if (v) { velJ.set(0, 0); vehicles.puja(v); } return; }
  if (m.tipus === 'personatge') { if (m.p.caigut > 0) return; obreDialeg(m.id, m.p); }
  else if (m.tipus === 'vianant') { if (m.p.caigut > 0 || m.p.fugint > 0) return; parlaVianant(m.p); }
  else if (m.tipus === 'extra') { if (m.p.caigut > 0) return; obreDialegObj(m.e.dialeg(), m.p.arrel ? m.p : null); }
  else if (m.tipus === 'objecte') { if (m.o.agafa()) { m.o.obj.visible = false; escena.remove(m.o.marc); objectes = objectes.filter(x => x !== m.o); } }
}
function empeny() {
  if (vehicles?.actual) return;
  if (jugador.empenta > 0 || jugador.caigut > 0) return;
  jugador.empenta = 0.45;
  const dx = Math.sin(jugador.rumb), dz = Math.cos(jugador.rumb);
  const tots = [...vianants, ...Object.values(personatges), ...guardes, ...extres.map(e => e.p).filter(p => p instanceof Persona)];
  for (const p of tots) {
    const ex = p.x - jugador.x, ez = p.z - jugador.z, d = Math.hypot(ex, ez);
    if (d > 1.7 || (ex * dx + ez * dz) / (d || 1) < 0.35 || p.caigut > 0) continue;
    setTimeout(() => cop(p, dx, dz), 180);
    break;
  }
}
function cop(p, dx, dz) {
  p.caigut = 2.4;
  const [x, z] = mon.col.resol(p.x + dx * 0.9, p.z + dz * 0.9, 0.3); p.arrel.position.set(x, 0, z);
  p.rumb = Math.atan2(-dx, -dz); p.arrel.rotation.y = p.rumb;
  so.cop(300, 0.12, 0.35, 'lowpass');
  if (p.onCop && p.onCop()) return;
  const crits = ['Ai! Però què fas?!', 'Ei! Bèstia!', 'Socors!', 'Ja t’ho trobaràs!', 'Que truco a la Guàrdia Urbana!'];
  if (guardes.includes(p)) { bombolla(p, 'Resistència a l’autoritat!'); puja(1); return; }
  if (p === personatges.txema && estat.bici === 1) {
    estat.txemaCops++;
    if (estat.txemaCops >= 2) { bombolla(p, 'Prou, prou! Queda’t la bici!'); estat.bici = 2; mostraBici(); }
    else bombolla(p, 'Això no ha estat res!');
    puja(1); return;
  }
  bombolla(p, crits[Math.floor(Math.random() * crits.length)]);
  if (p instanceof Vianant) { setTimeout(() => { p.fugint = 6; p.enfadat = 60; }, 2300); }
  puja(1);
}

function atropella(dx, dz) {
  if (vehicles?.actual) { vehicles.actual.v *= -0.2; so.cop(140, 0.3, 0.5, 'lowpass'); return; }
  const l = Math.hypot(dx, dz) || 1;
  jugador.caigut = 2.2;
  const [x, z] = mon.col.resol(jugador.x + dx / l * 1.4, jugador.z + dz / l * 1.4, 0.32); jugador.arrel.position.set(x, 0, z);
  so.cop(200, 0.25, 0.5, 'lowpass');
  avis('Compte amb els cotxes! Mira abans de creuar.');
}

// ---------------- Minimapa ----------------
let fonsMapa, escalaMapa = 1.6;
function preparaMinimapa(dades) {
  const [X0, X1, Z0, Z1] = dades.lim, s = escalaMapa;
  const c = document.createElement('canvas'); c.width = (X1 - X0 + 80) * s; c.height = (Z1 - Z0 + 80) * s;
  const x = c.getContext('2d'); const P = (q) => [(q[0] - X0 + 40) * s, (q[1] - Z0 + 40) * s];
  x.fillStyle = '#e9e4da'; x.fillRect(0, 0, c.width, c.height);
  for (const a of dades.a) if (a.k === 'gespa' || a.k === 'bosc') { x.fillStyle = '#bcd8a8'; x.beginPath(); a.p.forEach((q, i) => i ? x.lineTo(...P(q)) : x.moveTo(...P(q))); x.fill(); }
  x.lineCap = 'round'; x.lineJoin = 'round';
  for (const r of dades.r) { x.strokeStyle = ['footway', 'path', 'cycleway', 'steps'].includes(r.k) ? '#f6f3ec' : '#ffffff'; x.lineWidth = r.w * s; x.beginPath(); r.p.forEach((q, i) => i ? x.lineTo(...P(q)) : x.moveTo(...P(q))); x.stroke(); }
  for (const b of dades.b) { x.fillStyle = b.k === 'pedra' ? '#c9b48c' : '#cfc8bb'; x.beginPath(); b.p.forEach((q, i) => i ? x.lineTo(...P(q)) : x.moveTo(...P(q))); x.closePath(); x.fill(); }
  fonsMapa = { c, P };
}
function pintaMinimapa() {
  const cv = $('minimapa'), x = cv.getContext('2d'), W = cv.width, H = cv.height;
  x.save(); x.clearRect(0, 0, W, H);
  x.beginPath(); x.arc(W / 2, H / 2, W / 2, 0, Math.PI * 2); x.clip();
  x.fillStyle = '#e9e4da'; x.fillRect(0, 0, W, H);
  const [px, pz] = fonsMapa.P([jugador.x, jugador.z]);
  x.translate(W / 2, H / 2); x.rotate(yaw - Math.PI); x.translate(-px, -pz);
  x.drawImage(fonsMapa.c, 0, 0);
  const punt = (q, col, r = 5) => { const [a, b] = fonsMapa.P(q); x.fillStyle = col; x.beginPath(); x.arc(a, b, r, 0, Math.PI * 2); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2; x.stroke(); };
  for (const [id, p] of Object.entries(personatges)) punt([p.x, p.z], '#2563eb', 4);
  for (const g of guardes) punt([g.x, g.z], '#111', 4);
  if (transit) for (const c of transit.cotxes) if (c.grup.visible) { const [a, b] = fonsMapa.P([c.x, c.z]); x.save(); x.translate(a, b); x.rotate(-c.rumb); x.fillStyle = '#555'; x.fillRect(-3, -6, 6, 12); x.restore(); }
  if (missioActual?.lloc) punt(missioActual.lloc, '#e63946', 7);
  marcsTorres.forEach((m, i) => { if (m && !estat.torresVistes.has(i)) punt([m.x, m.z], '#f4b400', 6); });
  for (const o of objectes) if (o.obj.visible && o.id !== 'embolic') punt([o.x, o.z], '#e63946', 6);
  if (vehicles) for (const v of vehicles.llista) if (!v.ocupat && Math.hypot(v.x - jugador.x, v.z - jugador.z) < 110) { const [a, b] = fonsMapa.P([v.x, v.z]); x.fillStyle = v.tipus === 'bici' ? '#d6302b' : v.tipus === 'patinet' ? '#1f9d55' : '#2a9d8f'; x.fillRect(a - 3, b - 3, 6, 6); }
  if (embolics) for (const m of embolics.marques()) punt([m.x, m.z], m.color, 7);
  for (const h of [historia, naget, amor]) if (h) for (const m of h.marques()) punt([m.x, m.z], m.color, 7);
  if (vehicles) for (const m of vehicles.marques()) punt([m.x, m.z], m.color, 6);
  if (multi?.actiu) for (const o of multi.altres.values()) punt([o.p.x, o.p.z], '#1f9d55', 4);
  x.restore();
  // jugador al centre
  x.save(); x.translate(W / 2, H / 2); x.rotate(yaw - jugador.rumb);
  x.fillStyle = '#e63946'; x.beginPath(); x.moveTo(0, -9); x.lineTo(6, 6); x.lineTo(0, 3); x.lineTo(-6, 6); x.closePath(); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2; x.stroke();
  x.restore();
  // llocs coneguts: punt granat i nom, per orientar-se
  if (fites.llocs) {
    x.save(); x.beginPath(); x.arc(W / 2, H / 2, W / 2 - 4, 0, Math.PI * 2); x.clip();
    x.font = '700 9px "Mona Sans", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'top'; x.lineJoin = 'round';
    const c = Math.cos(yaw - Math.PI), sn = Math.sin(yaw - Math.PI), s = escalaMapa;
    for (const l of fites.llocs) {
      if (/^Plaça/.test(l.n)) continue;
      const ex = (l.x - jugador.x) * s, ez = (l.z - jugador.z) * s;
      const vx = W / 2 + ex * c - ez * sn, vy = H / 2 + ex * sn + ez * c;
      if (Math.hypot(vx - W / 2, vy - H / 2) > W / 2 - 10) continue;
      x.fillStyle = '#7d1f1a'; x.beginPath(); x.rect(vx - 3, vy - 3, 6, 6); x.fill();
      const curt = l.n.replace(/^(Casa museu - |Església de )/, '').replace(' de Sant Cugat del Vallès', '');
      x.strokeStyle = 'rgba(255,255,255,.95)'; x.lineWidth = 3; x.strokeText(curt, vx, vy + 4); x.fillStyle = '#7d1f1a'; x.fillText(curt, vx, vy + 4);
    }
    x.restore();
  }
  // noms dels carrers, sempre horitzontals perquè es puguin llegir
  if (noms) {
    x.save(); x.beginPath(); x.arc(W / 2, H / 2, W / 2 - 4, 0, Math.PI * 2); x.clip();
    x.font = '700 10px "Mona Sans", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    const c = Math.cos(yaw - Math.PI), sn = Math.sin(yaw - Math.PI), s = escalaMapa, posats = [];
    for (const e of noms.etiquetes) {
      const ex = (e.x - jugador.x) * s, ez = (e.z - jugador.z) * s;
      const vx = W / 2 + ex * c - ez * sn, vy = H / 2 + ex * sn + ez * c;
      if (Math.hypot(vx - W / 2, vy - H / 2) > W / 2 - 18 || posats.some(([a, b]) => Math.abs(a - vx) < 60 && Math.abs(b - vy) < 12)) continue;
      posats.push([vx, vy]);
      x.strokeStyle = 'rgba(255,255,255,.95)'; x.lineWidth = 3; x.strokeText(e.curt, vx, vy); x.fillStyle = '#3a342c'; x.fillText(e.curt, vx, vy);
    }
    x.restore();
  }
}

// ---------------- Ambient ----------------
let transit = null, noms = null, coloms = null, carrerT = 0, carrerAra = '', salutGlobal = 0;
const so = new So(); const ultPos = [0, 0];
function mostraCarrer(nom) {
  if (!nom || nom === carrerAra) return;
  carrerAra = nom; const el = $('carrer');
  el.textContent = nom; el.classList.remove('nou'); void el.offsetWidth; el.classList.add('nou'); el.hidden = false;
}

// ---------------- Bucle ----------------
const rellotge = new THREE.Timer();
const vCam = new THREE.Vector3(), vObj = new THREE.Vector3();
function bucle() {
  requestAnimationFrame(bucle);
  rellotge.update(); const dt = Math.min(0.05, rellotge.getDelta());
  if (!jugador) return;
  llegeixComandament(dt);
  if (!estat.pausa && !dialeg && !minijoc) mouJugador(dt);
  else { jugador.anim('Idle'); velJ.set(0, 0); }
  actualitzaSalt(dt);
  jugador.update(dt);
  for (const v of vianants) {
    const d = Math.hypot(v.x - jugador.x, v.z - jugador.z);
    if (!estat.pausa) v.pensa(dt, jugador, mon.col);
    if (v.enfadat > 0) v.enfadat -= dt;
    v.arrel.visible = d < radiVis;
    if (d < radiVis) v.update(dt);
    // la gent saluda o comenta alguna cosa quan passes
    if (d < 3 && !estat.pausa && v.caigut <= 0 && !v.fugint && v.enfadat <= 0 && (v.salutT || 0) < performance.now() && salutGlobal < performance.now() && Math.random() < dt * 1.5) {
      bombolla(v, SALUTACIONS[Math.floor(Math.random() * SALUTACIONS.length)], 2.4);
      v.salutT = performance.now() + 30000; salutGlobal = performance.now() + 3500;
    }
  }
  for (const [id, p] of Object.entries(personatges)) {
    if (p.parlant || Math.hypot(p.x - jugador.x, p.z - jugador.z) < 4) p.mira(jugador.x, jugador.z, dt, 4);
    p.anim('Idle'); p.update(dt);
  }
  for (const p of tioCast) { if (Math.hypot(p.x - jugador.x, p.z - jugador.z) < 6) p.mira(jugador.x, jugador.z, dt, 4); p.anim('Idle'); p.update(dt); }
  actualitzaGuardes(dt);
  comprovaLlocs();
  if (transit && !estat.pausa) transit.update(dt, jugador, vianants, { cop: (p, dx, dz) => atropella(dx, dz), clàxon: (c) => so.clàxon(Math.max(0.05, 1 - Math.hypot(c.x - jugador.x, c.z - jugador.z) / 40)) });
  if (vehicles?.actual) { const v = vehicles.actual; v.x = jugador.x; v.z = jugador.z; v.sync(); }
  if (!estat.pausa && !dialeg && !minijoc && estat.comencat) { historia?.update(dt); naget?.update(dt); amor?.update(dt); vehicles?.updatePolicia(dt, detingut); }
  else if (!vehicles?.actual) so.motor?.(0, null);
  if (!estat.pausa) {
    gossos?.update(dt, jugador, mon.col, so);
    converses?.update(dt, jugador);
    fira?.update(dt, jugador);
    music?.update(dt, jugador, so);
    if (estat.comencat) embolics?.update(dt);
  }
  multi?.update(dt, jugador, radiVis);
  if (!xatObert) for (const el of $('xat-log').children) el.classList.toggle('vella', performance.now() - el.dataset.t > 20000);
  if (coloms && !estat.pausa) coloms.update(dt, jugador, tecles.ShiftLeft || tecles.ShiftRight, so);
  {
    const mogut = Math.hypot(jugador.x - ultPos[0], jugador.z - ultPos[1]) / Math.max(dt, 1e-4); ultPos[0] = jugador.x; ultPos[1] = jugador.z;
    const gentAprop = vianants.filter(v => Math.hypot(v.x - jugador.x, v.z - jugador.z) < 25).length;
    so.update(dt, { jugador, caminant: mogut > 0.8 && !estat.pausa, corrent: mogut > 3, cotxes: transit ? transit.propers(jugador) : [], gentAprop, campanar: monestir.campanar });
  }
  if (noms && (carrerT -= dt) <= 0) { carrerT = 0.3; const pl = monestir.placa; mostraCarrer(pl && Math.hypot(pl[0] - jugador.x, pl[1] - jugador.z) < 22 ? 'Plaça d’Octavià' : (fites.on?.(jugador.x, jugador.z) || noms.on(jugador.x, jugador.z))); }
  // càmera en tercera persona amb col·lisió simple (més lluny si vas en vehicle)
  distVeh += ((vehicles?.actual ? vehicles.actual.t.cam : 0) - distVeh) * Math.min(1, dt * 3);
  const dist = distBase + Math.max(0, distVeh - 4.5);
  const cx = jugador.x - Math.sin(yaw) * Math.cos(pitch) * dist, cz = jugador.z - Math.cos(yaw) * Math.cos(pitch) * dist;
  let d = dist;
  if (mon.col.dins(cx, cz)) { for (let k = dist; k > 1.2; k -= 0.3) { const tx = jugador.x - Math.sin(yaw) * Math.cos(pitch) * k, tz = jugador.z - Math.cos(yaw) * Math.cos(pitch) * k; if (!mon.col.dins(tx, tz)) { d = k; break; } } }
  const esp = 0.38; // la càmera queda una mica a la dreta, per sobre l'espatlla
  vObj.set(jugador.x - Math.cos(yaw) * esp, 1.55 + jugador.arrel.position.y * 0.5, jugador.z + Math.sin(yaw) * esp);
  vCam.set(vObj.x - Math.sin(yaw) * Math.cos(pitch) * d, 1.55 + Math.sin(pitch) * d, vObj.z - Math.cos(yaw) * Math.cos(pitch) * d);
  if (camProva) { camera.position.set(camProva[0], camProva[1], camProva[2]); camera.lookAt(camProva[3], camProva[5] ?? 0, camProva[4]); }
  else { camera.position.lerp(vCam, 1 - Math.pow(0.0001, dt)); camera.lookAt(vObj); }
  // l'ombra segueix el jugador
  llumSol.position.set(jugador.x + sol.x * 150, sol.y * 150, jugador.z + sol.z * 150);
  llumSol.target.position.set(jugador.x, 0, jugador.z);
  // indicació d'interacció
  const m = !dialeg && !estat.pausa && !vehicles?.actual ? mesProper(2.4) : null;
  const pista = $('pista');
  const vp2 = !m && !dialeg && !estat.pausa && !vehicles?.actual ? vehicles?.proper(jugador.x, jugador.z) : null;
  if (vehicles?.actual && !estat.pausa && !dialeg) { pista.hidden = false; pista.innerHTML = `<kbd>E</kbd> Baixa · <kbd>Maj</kbd> turbo · ${Math.round(Math.abs(vehicles.actual.v) * 3.6)} km/h`; }
  else if (vp2) { pista.hidden = false; pista.innerHTML = `<kbd>E</kbd> Puja ${vp2.t.nom.replace(/^(la|el) /, 'a $1 ').replace('a el', 'al')}${vp2.lloguer && !vp2.pagat ? ` (lloguer ${vp2.t.preu} €)` : ''}`; }
  else if (m) { pista.hidden = false; pista.innerHTML = `<kbd>E</kbd> ${m.tipus === 'objecte' ? 'Agafa' : 'Parla amb ' + (m.tipus === 'personatge' ? m.p.nom : m.tipus === 'extra' ? (m.p.nom || 'la persona') : 'el veí')}`; } else pista.hidden = true;
  pintaBombolles(dt);
  pintaMinimapa();
  renderer.render(escena, camera);
}

const velJ = new THREE.Vector2();
let salt = null;
function salta() {
  if (vehicles?.actual) return;
  if (!jugador || salt || jugador.caigut > 0 || estat.pausa || dialeg) return;
  salt = { t: 0 }; so.cop(500, 0.05, 0.15);
}
function mouJugador(dt) {
  if (vehicles?.actual) {
    let accel = (tecles.KeyW || tecles.ArrowUp ? 1 : 0) - (tecles.KeyS || tecles.ArrowDown ? 1 : 0);
    let gir = (tecles.KeyA || tecles.ArrowLeft ? 1 : 0) - (tecles.KeyD || tecles.ArrowRight ? 1 : 0);
    if (toc.actiu) { accel = -toc.z; gir = -toc.x; }
    if (comandament.actiu && (Math.abs(comandament.z) > 0.18 || Math.abs(comandament.x) > 0.18)) { accel = -comandament.z; gir = -comandament.x; }
    vehicles.condueix(dt, { accel, gir, turbo: !!(tecles.ShiftLeft || tecles.ShiftRight || comandament.corre) });
    velJ.set(0, 0);
    const v = vehicles.actual;
    if (opcions.camAuto && Math.abs(v.v) > 0.8 && performance.now() - ultimaCam > 900) {
      let d = v.rumb + (v.v < 0 ? Math.PI : 0) - yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      yaw += d * Math.min(1, dt * 3);
    }
    return;
  }
  if (jugador.caigut > 0) { velJ.set(0, 0); return; }
  let fx = 0, fz = 0;
  if (tecles.KeyW || tecles.ArrowUp) fz += 1; if (tecles.KeyS || tecles.ArrowDown) fz -= 1;
  if (tecles.KeyA || tecles.ArrowLeft) fx += 1; if (tecles.KeyD || tecles.ArrowRight) fx -= 1;
  if (toc.actiu) { fx = -toc.x; fz = -toc.z; }
  if (comandament.actiu && Math.hypot(comandament.x, comandament.z) > 0.18) { fx = -comandament.x; fz = -comandament.z; }
  const l = Math.hypot(fx, fz);
  const corre = tecles.ShiftLeft || tecles.ShiftRight || comandament.corre;
  let ox = 0, oz = 0;
  if (l > 0.1) {
    fx /= Math.max(1, l); fz /= Math.max(1, l);
    const dx = Math.sin(yaw) * fz + Math.cos(yaw) * fx, dz = Math.cos(yaw) * fz - Math.sin(yaw) * fx;
    const v = (corre ? 5.0 : 1.8) * Math.min(1, l);
    ox = dx * v; oz = dz * v;
  }
  // acceleració i frenada suaus
  const k = 1 - Math.exp(-dt * (l > 0.1 ? 9 : 12));
  velJ.x += (ox - velJ.x) * k; velJ.y += (oz - velJ.y) * k;
  const vel = velJ.length();
  if (vel > 0.05) {
    const [x, z] = mon.col.resol(jugador.x + velJ.x * dt, jugador.z + velJ.y * dt, 0.32);
    jugador.arrel.position.x = x; jugador.arrel.position.z = z;
    jugador.mira(jugador.x + velJ.x, jugador.z + velJ.y, dt, vel > 3 ? 9 : 12);
  }
  jugador.anim(vel > 3.1 ? 'Run' : vel > 0.35 ? 'Walk' : 'Idle', 0.2);
  // la càmera es col·loca darrere teu quan camines i no la toques
  if (opcions.camAuto && vel > 0.8 && performance.now() - ultimaCam > 1400 && !toc.camera) {
    let d = jugador.rumb - yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
    if (Math.abs(d) < 2.4) yaw += d * Math.min(1, dt * 1.6 * Math.min(1, vel / 3));
  }
}
function actualitzaSalt(dt) {
  if (!salt) { jugador.arrel.position.y = vehicles?.actual ? vehicles.actual.t.alt : 0; return; }
  salt.t += dt; const T = 0.55, h = 0.5, t = salt.t / T;
  jugador.arrel.position.y = t < 1 ? 4 * h * t * (1 - t) : 0;
  if (t >= 1) { salt = null; so.cop(260, 0.06, 0.2, 'lowpass'); }
}

// ---------------- Comandament (gamepad) ----------------
const comandament = { actiu: false, x: 0, z: 0, corre: false, abans: [] };
function llegeixComandament(dt) {
  const gps = navigator.getGamepads ? navigator.getGamepads() : [];
  const gp = [...gps].find(g => g && g.connected);
  if (!gp) { comandament.actiu = false; return; }
  comandament.actiu = true;
  const zm = (v) => Math.abs(v) < 0.15 ? 0 : v;
  comandament.x = zm(gp.axes[0] || 0); comandament.z = zm(gp.axes[1] || 0);
  const rx = zm(gp.axes[2] || 0), ry = zm(gp.axes[3] || 0);
  if (rx || ry) { yaw -= rx * 2.6 * dt * opcions.sens; pitch = Math.max(-0.25, Math.min(1.1, pitch + ry * 1.8 * dt * opcions.sens * (opcions.invY ? -1 : 1))); ultimaCam = performance.now(); }
  const b = gp.buttons.map(x => x.pressed), nou = (i) => b[i] && !comandament.abans[i];
  comandament.corre = !!(b[7] || b[6] || b[10] || b[5]);
  if (nou(9)) pausa(!estat.pausa);
  if (dialeg) { for (const [btn, op] of [[0, 0], [1, 1], [2, 2], [3, 3]]) if (nou(btn)) triaOpcio(op); }
  else if (!estat.pausa) {
    if (nou(0)) interactua();
    if (nou(2)) empeny();
    if (nou(1)) salta();
  }
  comandament.abans = b;
}

function actualitzaGuardes(dt) {
  let algunVeu = false;
  for (const g of guardes) {
    if (g.caigut > 0) { g.update(dt); continue; }
    if (g.retirat) {
      g.anim('Walk'); g.arrel.position.x += Math.sin(g.rumb) * 1.4 * dt; g.arrel.position.z += Math.cos(g.rumb) * 1.4 * dt;
      g.temps = (g.temps || 0) + dt; if (g.temps > 8) { escena.remove(g.arrel); g.esborra = true; }
      g.update(dt); continue;
    }
    const dx = jugador.x - g.x, dz = jugador.z - g.z, d = Math.hypot(dx, dz);
    const veu = d < 30 && mon.col.visio(g.x, g.z, jugador.x, jugador.z);
    if (veu) algunVeu = true;
    if (d < (vehicles?.actual ? 2.2 : 1.25) && jugador.caigut <= 0 && (!vehicles?.actual || Math.abs(vehicles.actual.v) < 2)) { detingut(); return; }
    const v = 4.1;
    const [x, z] = mon.col.resol(g.x + dx / d * v * dt, g.z + dz / d * v * dt, 0.35);
    g.arrel.position.set(x, 0, z); g.mira(jugador.x, jugador.z, dt, 8); g.anim('Run');
    g.update(dt);
  }
  guardes = guardes.filter(g => !g.esborra);
  if (estat.enrenou > 0) {
    estat.calmTemps += algunVeu ? 0 : dt;
    if (estat.calmTemps > 14) {
      estat.enrenou--; estat.calmTemps = 0; pintaEnrenou();
      const g = guardes.find(g => !g.retirat); if (g) { g.retirat = true; bombolla(g, 'L’hem perdut de vista…'); }
      if (estat.enrenou === 0) avis('La Guàrdia Urbana t’ha perdut la pista');
    }
  }
}

function comprovaLlocs() {
  if (estat.torres === 1) {
    marcsTorres.forEach((m, i) => {
      if (!m || estat.torresVistes.has(i)) return;
      if (Math.hypot(m.x - jugador.x, m.z - jugador.z) < 4) {
        estat.torresVistes.add(i); escena.remove(m.m); avis(`Torre ${estat.torresVistes.size} de 4`);
        if (estat.torresVistes.size === 4) { estat.torres = 2; missio('Les torres de la muralla', 'Torna a veure la Núria, a l’Oficina de Turisme.', LLOCS.guia); }
        else missio('Les torres de la muralla', `Visita les torres antigues (${estat.torresVistes.size}/4).`, null);
      }
    });
  }
}

const vp = new THREE.Vector3();
function pintaBombolles(dt) {
  for (const b of bombolles) {
    b.temps -= dt;
    vp.set(b.persona.x, 2.25, b.persona.z).project(camera);
    const vis = vp.z < 1 && b.temps > 0;
    b.el.style.display = vis ? 'block' : 'none';
    if (vis) b.el.style.transform = `translate(-50%,-100%) translate(${(vp.x * 0.5 + 0.5) * innerWidth}px,${(-vp.y * 0.5 + 0.5) * innerHeight}px)`;
    if (b.temps <= 0) b.el.remove();
  }
  for (let i = bombolles.length - 1; i >= 0; i--) if (bombolles[i].temps <= 0) bombolles.splice(i, 1);
}

// ---------------- Menú, pausa i final ----------------
function pausa(si) {
  estat.pausa = si;
  $('menu').hidden = !si;
  if (!si) { renderer.domElement.requestPointerLock?.(); }
}
// advertència d'edat (+15) abans de començar
{
  let ok = false; try { ok = localStorage.getItem('octavia-15') === '1'; } catch { }
  if (!ok) { $('edat').hidden = false; $('comenca').disabled = true; }
  $('edat-si').addEventListener('click', () => { try { localStorage.setItem('octavia-15', '1'); } catch { } $('edat').hidden = true; $('comenca').disabled = false; });
}
$('comenca').addEventListener('click', () => {
  if (apiServidor && multi && !multi.volConnectat && $('multi-si').checked) {
    const nom = ($('multi-nom').value || '').trim().slice(0, 16) || 'Visitant';
    try { localStorage.setItem('octavia-nom', nom); } catch { }
    multi.connecta(apiServidor, nom, Math.floor(Math.random() * 8));
  }
  if (multi?.volConnectat && !$('multi-si').checked) multi.desconnecta();
});
$('comenca').addEventListener('click', () => {
  so.inicia(); pausa(false);
  if (!estat.comencat) {
    estat.comencat = true;
    if (recuperaPartida()) avis('Partida recuperada: continues on ho havies deixat.');
    else avis('El germà Benet t’espera al Monestir. Parla amb la gent (E) i busca els punts blaus al mapa.');
  }
  $('comenca').textContent = 'Continua';
});

// --- Partida desada: diners, encàrrecs acabats i capítols de les dues històries ---
const CLAU_PARTIDA = 'octavia-partida';
function desaPartida() {
  if (!estat.comencat || !historia || !naget) return;
  const acabat = (v, fi) => (v >= fi ? v : 0); // els encàrrecs a mitges es tornen a començar
  const dades = {
    v: 1, diners: estat.diners,
    gorra: acabat(estat.gorra, 3), pa: acabat(estat.pa, 2), bici: acabat(estat.bici, 4), torres: acabat(estat.torres, 3),
    historia: { cap: historia.cap, cap2fet: !!historia.cap2fet, veins: [...historia.veins] },
    naget: { cap: naget.cap, proves: naget.proves, finalText: naget.finalText || null },
  };
  try { localStorage.setItem(CLAU_PARTIDA, JSON.stringify(dades)); } catch { }
}
function recuperaPartida() {
  let d = null; try { d = JSON.parse(localStorage.getItem(CLAU_PARTIDA) || 'null'); } catch { }
  if (!d || d.v !== 1) return false;
  diners(d.diners - estat.diners);
  Object.assign(estat, { gorra: d.gorra, pa: d.pa, bici: d.bici, torres: d.torres });
  // Capbreu: cada capítol es reprèn des del començament
  const h = d.historia || {};
  historia.cap2fet = !!h.cap2fet; historia.veins = new Set(h.veins || []);
  const cap = h.cap === 4 ? 3 : h.cap || 0; // la fuga es torna a fer des de la reunió
  if (cap === 1) { historia.cap = 1; missio('El capbreu desaparegut', 'Parla amb la Núria, la guia, a l’Oficina de Turisme. Diu que va veure alguna cosa.', LLOCS.guia); }
  else if (cap === 2) { historia.cap = 2; missio('Inversions Puig', historia.cap2fet ? 'Torna al forn: la Montse t’ha d’explicar una cosa.' : 'Qui és aquest Puig? La Montse del forn coneix tothom del barri.', LLOCS.montse); }
  else if (cap === 3) historia.comencaCap3();
  else if (cap === 5) { historia.cap = 5; historia.pintaCap5(); }
  else if (cap >= 6) historia.cap = 6;
  // Naget: cada capítol comença parlant amb ella (o amb el sergent)
  const n = d.naget || {};
  naget.cap = n.cap || 0; naget.proves = n.proves || 0; if (n.finalText) naget.finalText = n.finalText;
  if (naget.cap === 4) naget.cap = 4; // es continua parlant amb el sergent Roca
  return true;
}
setInterval(desaPartida, 5000);
addEventListener('pagehide', desaPartida);
// Comença de zero: esborra la partida desada
$('de-zero')?.addEventListener('click', () => {
  if (!confirm('Segur que vols començar de zero? Perdràs els diners i els capítols fets.')) return;
  try { localStorage.removeItem(CLAU_PARTIDA); localStorage.removeItem('octavia-amor'); } catch { }
  location.reload();
});
try { if (localStorage.getItem(CLAU_PARTIDA)) { const b = $('de-zero'); if (b) b.hidden = false; $('comenca').textContent = 'Continua la partida'; } } catch { }
function final(text) {
  if (text) $('final-text').textContent = text;
  $('final').hidden = false; document.exitPointerLock?.();
  $('final-diners').textContent = estat.diners + ' €';
}
$('final-tanca').addEventListener('click', () => { $('final').hidden = true; });

// ---------------- Inici ----------------
async function inicia() {
  const progres = (t) => { $('carrega-text').textContent = t; };
  progres('Carregant el mapa del barri…');
  const dades = await (await fetch(BASE + 'dades/barri.json?v=6')).json();
  progres('Aixecant els edificis…');
  await new Promise(r => setTimeout(r, 20));
  mon = construeixBarri(dades, escena);
  preparaMinimapa(dades);
  progres('Penjant les llums de Nadal…');
  await new Promise(r => setTimeout(r, 20));
  monestir(escena, mon, dades);
  fites(escena, mon, dades, monestir);
  noms = new NomsCarrers(escena, mon, dades);
  llumsNadal(escena, mon, dades);
  if (monestir.placa) { const [ax, az] = mon.col.resol(...monestir.placa, 3); if (!mon.col.dins(ax, az)) arbreNadal(escena, mon, ax, az); }
  terrasses(escena, mon, dades);
  transit = new Transit(escena, mon, dades, { n: 14 });
  progres('Despertant els veïns…');
  models = await carregaModels(BASE);
  jugador = new Persona(models, { tipus: 'noia', alcada: 1.68 });
  const [sx, sz] = aprop(LLOCS.inici); jugador.arrel.position.set(sx, 0, sz); jugador.rumb = Math.PI; escena.add(jugador.arrel);
  const NOMS = {
    avi: ['Avi Ramon', 'home', 1.68, { vestit: { dalt: 0x6b5a4a, baix: 0x4a4038, barba: 0xdddddd, barret: 0x3a3a3a, pell: 0xf3d6c0 } }],
    montse: ['Montse', 'noia', 1.64, { color: 0xffffff, variant: 0.12 }],
    pilar: ['Senyora Pilar', 'noia', 1.58, { color: 0xb89cc0, variant: 0.81 }],
    laia: ['Laia', 'noia', 1.32, { color: 0xf2b3c0, variant: 0.33 }],
    txema: ['Txema', 'home', 1.8, { vestit: { dalt: 0x1f1f22, baix: 0x2b3a55, barba: 0, barret: 0 }, gruix: 1.12 }],
    guia: ['Núria', 'noia', 1.7, { color: 0x9cc3e6, variant: 0.57 }],
    monjo: ['Germà Benet', 'home', 1.74, { vestit: { dalt: 0x4a3a2a, baix: 0x4a3a2a, barba: 0x8a7a6a, barret: 0 } }],
  };
  for (const [id, [nom, tipus, h, op]] of Object.entries(NOMS)) {
    const p = new Persona(models, { tipus, alcada: h, nom, ...op });
    const [x, z] = aprop(LLOCS[id]); p.arrel.position.set(x, 0, z); escena.add(p.arrel); personatges[id] = p;
  }
  const COLORS = [0xffffff, 0xd9c7b0, 0xc0d4e8, 0xe8c0c0, 0xc8e0c0, 0xa8a8b8, 0xf0e0a0, 0x9fb0c8, 0xe0b090, 0x8fa0b8, 0xe8a0a0];
  for (let i = 0; i < 32; i++) {
    const home = i % 2 === 1;
    const v = new Vianant(models, mon.camins, { tipus: home ? 'home' : 'noia', color: COLORS[i % COLORS.length], alcada: home ? 1.68 + Math.random() * 0.2 : 1.56 + Math.random() * 0.16, gruix: 0.92 + Math.random() * 0.18 });
    escena.add(v.arrel); vianants.push(v);
  }
  if (monestir.placa) coloms = new Coloms(escena, mon, [[monestir.placa[0] + 6, monestir.placa[1] - 4, 14], [LLOCS.montse[0] + 3, LLOCS.montse[1] + 3, 8]]);
  // vida als carrers
  gossos = new GossosAmbAmo(escena, [3, 10, 17, 24, 29].map(i => vianants[i]).filter(Boolean));
  const llocsConv = [];
  for (const c of mon.camins) for (const q of c) {
    if (llocsConv.length >= 9) break;
    if (q[0] < dades.lim[0] + 15 || q[0] > dades.lim[1] - 15 || q[1] < dades.lim[2] + 15 || q[1] > dades.lim[3] - 15) continue;
    if (mon.col.dins(q[0], q[1]) || llocsConv.some(l => Math.hypot(l[0] - q[0], l[1] - q[1]) < 55)) continue;
    if (Object.values(LLOCS).some(l => typeof l[0] === 'number' && Math.hypot(l[0] - q[0], l[1] - q[1]) < 10)) continue;
    llocsConv.push([q[0], q[1], Math.random() * 6.28]);
  }
  converses = new Converses(escena, models, Persona, llocsConv, bombolla);
  for (const p of converses.persones) extres.push({ p, dialeg: () => ({ nom: 'Veïns xerrant', text: converses.resposta(), op: [['Perdó, ja marxo!', null]] }) });
  const fc = monestir.facana;
  if (fc) {
    const ax = -fc.nz, az = fc.nx;
    fira = new Fira(escena, mon, models, Persona, [fc.mx + fc.nx * 24, fc.mz + fc.nz * 24], Math.atan2(-fc.nx, -fc.nz));
    for (const v of fira.venedors) extres.push({ p: v, dialeg: () => {
      const pd = v.parada;
      return { nom: v.nom, text: `Bon Nadal! Què et poso? ${pd.producte[0].toUpperCase() + pd.producte.slice(1)}, ${pd.preu} €.`, op: [
        [`Compra ${pd.producte} (${pd.preu} €)`, () => { if (estat.diners < pd.preu) { bombolla(v, 'Ui, et falten calerons…', 2.4); return; } diners(-pd.preu); avis(pd.text); bombolla(v, 'Gràcies! Bones festes!', 2.2); estat.compres = (estat.compres || 0) + 1; }],
        ['Només miro, gràcies.', null]] };
    } });
    const [mx, mz] = mon.col.resol(fc.mx + fc.nx * 5 + ax * 9, fc.mz + fc.nz * 5 + az * 9, 0.6);
    music = new Music(escena, models, Persona, mx, mz, Math.atan2(fc.nx, fc.nz));
    extres.push({ p: music.p, dialeg: () => ({ nom: 'Músic de carrer', text: 'Bones! Toco cançons de la meva terra. Si t’agraden, una moneda al barret m’ajuda molt.', op: [
      ['Deixa-li 1 € al barret', () => { if (estat.diners < 1) { bombolla(music.p, 'Tranquil, escoltar també val!', 2.4); return; } diners(-1); music.propina(); bombolla(music.p, 'Gràcies! Aquesta va per tu!', 2.4); }],
      ['Només escolto, gràcies.', null]] }) });
  }
  embolics = new Embolics({ escena, mon, models, Persona, get jugador() { return jugador; }, vianants, bombolla, avis, diners, puja, marcador,
    afegeixObjecte: (o) => objectes.push(o), treuObjecte: (o) => { objectes = objectes.filter(x => x !== o); }, extres, obreDialeg: obreDialegObj,
    placa: monestir.placa, so, targeta: targetaEmbolic, transit, crono, ocupat: () => !!ctx?.ocupat() });
  ctx = { escena, mon, models, Persona, transit, dades, estat, personatges, LLOCS, extres, so, monestir,
    get jugador() { return jugador; }, get vehicles() { return vehicles; },
    aprop, marcador, avis, diners, missio, bombolla, crono, puja, cop, calma, final, obreDialeg,
    atropellables: () => [...vianants, ...guardes, ...extres.map(e => e.p).filter(p => p instanceof Persona)],
    detingutHistoria: () => detingut(),
    ocupat: () => !!(historia?.actiu || naget?.actiu || amor?.actiu || minijoc),
    llocFira: fc ? [fc.mx + fc.nx * 30, fc.mz + fc.nz * 30] : LLOCS.monjo,
    llocMercat: (() => { const m = mon.edificis.find(e => /Mercat/.test(e.n || '')); return m ? [m.cx, m.cz] : LLOCS.montse; })() };
  vehicles = new Vehicles(ctx);
  historia = new Historia(ctx);
  naget = new HistoriaNaget(ctx);
  amor = new Amor(ctx);
  if (fc) {
    // minijocs a la fira
    const ax = -fc.nz, az = fc.nx, c0 = [fc.mx + fc.nx * 30, fc.mz + fc.nz * 30];
    const posa = (nom, op, s) => { const p = new Persona(models, { nom, ...op }); const [x, z] = mon.col.resol(c0[0] + ax * s, c0[1] + az * s, 0.5); p.arrel.position.set(x, 0, z); p.rumb = Math.atan2(-fc.nx, -fc.nz); p.arrel.rotation.y = p.rumb; escena.add(p.arrel); return p; };
    const tio = posa('Pere, del tió', { tipus: 'home', alcada: 1.76, vestit: { dalt: 0xa0302a, baix: 0x3a3028, barret: 0xa0302a, barba: 0x6a5040 } }, -8);
    const cast = posa('Castanyera', { tipus: 'noia', alcada: 1.6, color: 0x7a5a3a, variant: 0.7 }, 8);
    extres.push({ p: tio, dialeg: () => ({ nom: 'Pere, del tió', text: 'Vols fer cagar el tió? Un euro, deu cops de bastó. Com més bé piquis, més regals!', op: [
      ['Jugar (1 €)', () => setTimeout(() => obreMinijoc(CagaTio, 1, (p) => { const g = Math.floor(p / 4); if (g) diners(g); avis(g ? `El tió t’ha cagat ${g} €!` : 'Aquesta vegada el tió no ha cagat res…'); }), 50)], ['Ara no.', null]] }) });
    extres.push({ p: cast, dialeg: () => ({ nom: 'Castanyera', text: 'Castanyes calentes! Si m’ajudes a recollir-les, et pago segons les que agafis. Però vigila les brases!', op: [
      ['Ajudar (1 €)', () => setTimeout(() => obreMinijoc(Castanyera, 1, (p) => { const g = Math.floor(p / 6); if (g) diners(g); avis(`${p} castanyes · +${g} €`); }), 50)], ['Ara no.', null]] }) });
    tioCast = [tio, cast];
  }
  multi = new Multijugador({ escena, models, Persona, capa: $('capa'), camera });
  multi.onDiu = (persona, nom, text, propi, id) => {
    liniaXat(nom, text, { id, propi });
    bombolla(propi ? jugador : persona || jugador, text, 4.5);
    if (!propi) so.pluck(880, 0.12);
  };
  multi.onAvis = (text) => liniaXat('', text, { sistema: true });
  multi.onCanvi = () => {
    $('b-xat').hidden = !multi.actiu;
    const el = $('online');
    el.hidden = !multi.actiu;
    el.textContent = multi.nombre === 1 ? 'En línia · només tu' : `En línia · ${multi.nombre} jugadors`;
  };
  servidorDisponible().then((api) => { apiServidor = api; if (api) $('multi-opcions').hidden = false; });
  creaGorra(); creaBici();
  pintaEnrenou(); diners(0); tactil();
  $('carrega').hidden = true; $('menu').hidden = false;
  window.__octavia = { naget, amor, historia, vehicles, get minijoc() { return minijoc; }, fites, multi, embolics, extres, fira, converses, gossos, music, opcions, velJ, llums: llumsNadal.mitjos, placa: monestir.placa, campanar: monestir.campanar, transit, noms, coloms, so, estat, jugador, personatges, mon, camera, renderer, escena, vianants, setYaw: (y, p) => { yaw = y; if (p !== undefined) pitch = p; }, camProva: (c) => { camProva = c; }, empeny, interactua, cop };
}
inicia().catch(e => { $('carrega-text').textContent = 'No s’ha pogut carregar el joc: ' + e.message; console.error(e); });
bucle();

// botó de so
{
  const b = $('so');
  const pinta = () => { b.textContent = so.mut ? '🔇' : '🔊'; b.title = so.mut ? 'Activa el so' : 'Silencia el so'; b.setAttribute('aria-pressed', so.mut ? 'true' : 'false'); };
  b.addEventListener('click', (e) => { e.stopPropagation(); so.inicia(); so.silencia(!so.mut); pinta(); });
  addEventListener('keydown', (e) => { if (e.code === 'KeyM' && !dialeg) { so.inicia(); so.silencia(!so.mut); pinta(); } });
  pinta();
}

// ---------------- Opcions ----------------
function aplicaQualitat() {
  const alta = opcions.qualitat === 'alta';
  renderer.setPixelRatio(alta ? Math.min(devicePixelRatio, 1.75) : Math.min(devicePixelRatio, 1));
  const m = alta ? 4096 : 1536;
  if (llumSol.shadow.mapSize.x !== m) { llumSol.shadow.mapSize.set(m, m); llumSol.shadow.map?.dispose(); llumSol.shadow.map = null; }
  radiVis = alta ? 75 : 48;
  renderer.setSize(innerWidth, innerHeight);
}
{
  const s = $('op-sens'), inv = $('op-inv'), cam = $('op-cam'), q = $('op-qual');
  s.value = opcions.sens; inv.checked = opcions.invY; cam.checked = opcions.camAuto; q.value = opcions.qualitat;
  s.addEventListener('input', () => { opcions.sens = +s.value; desaOpcions(); });
  inv.addEventListener('change', () => { opcions.invY = inv.checked; desaOpcions(); });
  cam.addEventListener('change', () => { opcions.camAuto = cam.checked; desaOpcions(); });
  q.addEventListener('change', () => { opcions.qualitat = q.value; desaOpcions(); aplicaQualitat(); });
  aplicaQualitat();
}
addEventListener('gamepadconnected', () => avis('Comandament connectat: stick esquerre per caminar, A per parlar, X per empènyer, B per saltar, RT per córrer.'));

// nom per al multijugador
try { $('multi-nom').value = localStorage.getItem('octavia-nom') || ''; } catch { }
