// Multijugador d'Octavià: veure altres jugadors passejant pel barri.
// Es connecta al servidor de dades de la Raspberry Pi de /mehillana. L'adreça és a
// https://mehillana.github.io/servidor.json; mentre hi posi "api": null, el joc es juga sol.
import * as THREE from 'three';

const CONFIG = 'https://mehillana.github.io/servidor.json';
const ASPECTES = [
  { tipus: 'noia', color: 0x9cc3e6 }, { tipus: 'home', vestit: { dalt: 0x2f5f7a, baix: 0x3b3b3b } },
  { tipus: 'noia', color: 0xe8a0a0 }, { tipus: 'home', vestit: { dalt: 0x8c2f2f, baix: 0x2b3a55 } },
  { tipus: 'noia', color: 0xc8e0c0 }, { tipus: 'home', vestit: { dalt: 0x4f6b3a, baix: 0x6b4a2e } },
  { tipus: 'noia', color: 0xf0e0a0 }, { tipus: 'home', vestit: { dalt: 0x5a4a6b, baix: 0x1f1f22 } },
];

export async function servidorDisponible() {
  try {
    const r = await fetch(CONFIG, { cache: 'no-store' });
    if (!r.ok) return null;
    const c = await r.json();
    return c && c.api ? String(c.api).replace(/\/$/, '') : null;
  } catch { return null; }
}

export class Multijugador {
  constructor({ escena, models, Persona, capa, camera }) {
    Object.assign(this, { escena, models, Persona, capa, camera });
    this.altres = new Map();   // id -> { p, etiqueta, obj:{x,z,r,a,y} }
    this.ws = null; this.id = null; this.t = 0; this.actiu = false; this.reintents = 0;
    this.onCanvi = () => {};
    this.onDiu = () => {};      // (persona o null, nom, text, propi)
    this.onAvis = () => {};
    this.silenciats = new Set();
  }
  get nombre() { return this.actiu ? this.altres.size + 1 : 0; }

  connecta(api, nom, aspecte) {
    this.api = api; this.nom = nom; this.aspecte = aspecte; this.volConnectat = true;
    this._obre();
  }
  diu(text) {
    text = String(text || '').trim().slice(0, 100);
    if (!text || !this.actiu || this.ws.readyState !== 1) return false;
    this.ws.send(JSON.stringify({ t: 'diu', text }));
    return true;
  }
  silencia(id) {
    this.silenciats.add(id);
    const a = this.altres.get(id); if (a) a.etiqueta.classList.add('silenciat');
  }
  desconnecta() {
    this.volConnectat = false;
    if (this.ws) this.ws.close();
    this._buida();
  }
  _obre() {
    const url = this.api.replace(/^http/, 'ws') + '/joc/octavia';
    let ws;
    try { ws = new WebSocket(url); } catch { return; }
    this.ws = ws;
    ws.onopen = () => {
      this.actiu = true; this.reintents = 0;
      ws.send(JSON.stringify({ t: 'hola', nom: this.nom, aspecte: this.aspecte }));
      this.onCanvi();
    };
    ws.onmessage = (e) => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === 'benvinguda') this.id = m.id;
      else if (m.t === 'estat') this._estat(m.j);
      else if (m.t === 'avis') this.onAvis(m.text);
      else if (m.t === 'diu') {
        if (this.silenciats.has(m.id)) return;
        const propi = m.id === this.id;
        this.onDiu(propi ? null : this.altres.get(m.id)?.p || null, m.nom, m.text, propi, m.id);
      }
    };
    ws.onclose = () => {
      this.actiu = false; this._buida(); this.onCanvi();
      // torna-ho a provar amb esperes cada cop més llargues
      if (this.volConnectat && this.reintents < 8) setTimeout(() => this._obre(), 1500 * 2 ** this.reintents++);
    };
    ws.onerror = () => {};
  }
  _estat(llista) {
    const vistos = new Set();
    for (const j of llista) {
      if (j.id === this.id) continue;
      vistos.add(j.id);
      let a = this.altres.get(j.id);
      if (!a) {
        const asp = ASPECTES[(j.s | 0) % ASPECTES.length];
        const p = new this.Persona(this.models, { ...asp, alcada: asp.tipus === 'home' ? 1.76 : 1.64, nom: j.nom });
        p.arrel.position.set(j.x, j.y || 0, j.z); p.rumb = j.r; p.arrel.rotation.y = j.r;
        this.escena.add(p.arrel);
        const etiqueta = document.createElement('div'); etiqueta.className = 'etiqueta-jugador';
        this.capa.appendChild(etiqueta);
        a = { p, etiqueta, obj: {} }; this.altres.set(j.id, a);
        this.onCanvi();
      }
      a.etiqueta.textContent = j.nom;
      a.obj = j;
    }
    for (const [id, a] of this.altres) if (!vistos.has(id)) { this.escena.remove(a.p.arrel); a.etiqueta.remove(); this.altres.delete(id); this.onCanvi(); }
  }
  _buida() {
    for (const a of this.altres.values()) { this.escena.remove(a.p.arrel); a.etiqueta.remove(); }
    this.altres.clear();
  }
  update(dt, jugador, radi = 75) {
    if (!this.actiu) return;
    // envia la posició pròpia 10 vegades per segon
    this.t -= dt;
    if (this.t <= 0 && this.ws.readyState === 1) {
      this.t = 0.1;
      this.ws.send(JSON.stringify({ t: 'pos', x: jugador.x, z: jugador.z, r: jugador.rumb, a: jugador.actual || 'Idle', y: jugador.arrel.position.y }));
    }
    // els altres es mouen suaument cap a l'última posició rebuda
    const k = 1 - Math.exp(-dt * 10);
    const v = new THREE.Vector3();
    for (const a of this.altres.values()) {
      const { p, obj } = a;
      if (obj.x === undefined) continue;
      const pos = p.arrel.position;
      if (Math.hypot(obj.x - pos.x, obj.z - pos.z) > 15) pos.set(obj.x, obj.y || 0, obj.z);
      pos.x += (obj.x - pos.x) * k; pos.z += (obj.z - pos.z) * k; pos.y += ((obj.y || 0) - pos.y) * k;
      let d = obj.r - p.rumb; d = Math.atan2(Math.sin(d), Math.cos(d)); p.rumb += d * k; p.arrel.rotation.y = p.rumb;
      const lluny = Math.hypot(pos.x - jugador.x, pos.z - jugador.z);
      p.arrel.visible = lluny < radi;
      if (p.arrel.visible) { p.anim(obj.a || 'Idle', 0.2); p.update(dt); }
      // nom sobre el cap
      v.set(pos.x, pos.y + 2.05, pos.z).project(this.camera);
      const vis = p.arrel.visible && v.z < 1 && lluny < 40;
      a.etiqueta.style.display = vis ? 'block' : 'none';
      if (vis) a.etiqueta.style.transform = `translate(-50%,-100%) translate(${(v.x * 0.5 + 0.5) * innerWidth}px,${(-v.y * 0.5 + 0.5) * innerHeight}px)`;
    }
  }
}
