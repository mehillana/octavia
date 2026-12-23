// Personatges: models de Mixamo (via exemples de three.js) amb animacions compartides.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const carregador = new GLTFLoader();
carregador.setMeshoptDecoder(MeshoptDecoder);   // els models van comprimits (meshopt + WebP)
const carrega = (url) => new Promise((res, rej) => carregador.load(url, res, undefined, rej));

// Reorienta una animació d'un esquelet a un altre que té els ossos amb eixos diferents:
// es copia el gir de cada os respecte al seu repòs, en espai de món.
function retarget(srcRoot, dstRoot, clip, nomDst, fps = 30) {
  const src = {}, dst = {};
  srcRoot.traverse(o => { if (o.isBone) src[o.name] = o; });
  dstRoot.traverse(o => { if (o.isBone) dst[o.name] = o; });
  srcRoot.updateMatrixWorld(true); dstRoot.updateMatrixWorld(true);
  const parells = []; // [os destí, os origen | null]
  const ordre = [];
  dstRoot.traverse(o => { if (o.isBone) ordre.push(o); });
  const repos = new Map();
  for (const o of [...Object.values(src), ...ordre]) repos.set(o, { local: o.quaternion.clone(), mon: o.getWorldQuaternion(new THREE.Quaternion()) });
  // si els dos models miren en sentits oposats, el gir s'ha de reflectir (180° sobre Y)
  const F = new THREE.Quaternion(), Fi = new THREE.Quaternion();
  const bs = Object.values(src).find(o => /LeftArm$/.test(o.name)), bd = ordre.find(o => /LeftArm$/.test(o.name));
  if (bs && bd) {
    const dx = (o) => new THREE.Vector3(0, 1, 0).applyQuaternion(repos.get(o).mon).x;
    if (Math.sign(dx(bs)) !== Math.sign(dx(bd))) F.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
  }
  Fi.copy(F).invert();
  for (const d of ordre) parells.push([d, src['mixamorig' + d.name] || src[d.name] || null]);
  // els repòsos poden ser diferents (T contra A): s'alinea la direcció de cada os amb la de l'origen
  const dirOs = (o) => {
    const fill = o.children.find(c => c.isBone); if (!fill) return null;
    const a = o.getWorldPosition(new THREE.Vector3()), b = fill.getWorldPosition(new THREE.Vector3());
    const v = b.sub(a); return v.lengthSq() > 1e-10 ? v.normalize() : null;
  };
  const corr = new Map();
  for (const [d, s] of parells) {
    if (!s) continue;
    const dt = dirOs(d), ds = dirOs(s);
    const C = new THREE.Quaternion();
    if (dt && ds && !/Hips|Spine|Neck|Head|UpLeg|Leg$|Foot|Toe/.test(d.name)) C.setFromUnitVectors(dt, ds.applyQuaternion(F));
    corr.set(d, C);
  }
  const interp = clip.tracks.filter(t => t.name.endsWith('.quaternion')).map(t => {
    const nom = t.name.slice(0, -'.quaternion'.length);
    return { os: src[nom], int: t.createInterpolant(), hips: /Hips$/.test(nom) };
  }).filter(x => x.os);
  const n = Math.max(2, Math.round(clip.duration * fps) + 1);
  const temps = new Float32Array(n);
  const valors = new Map(ordre.map(d => [d, new Float32Array(n * 4)]));
  const q = new THREE.Quaternion(), w = new THREE.Quaternion(), inv = new THREE.Quaternion();
  const monDst = new Map();
  const pareDst0 = new THREE.Quaternion();
  for (let i = 0; i < n; i++) {
    const t = Math.min(clip.duration, i / fps); temps[i] = t;
    for (const x of interp) { const v = x.int.evaluate(t); x.os.quaternion.set(v[0], v[1], v[2], v[3]); }
    srcRoot.updateMatrixWorld(true);
    monDst.clear();
    for (const [d, s] of parells) {
      const pare = d.parent && d.parent.isBone ? monDst.get(d.parent) : d.parent.getWorldQuaternion(pareDst0);
      let mon;
      if (s) {
        const rs = repos.get(s), rd = repos.get(d);
        mon = F.clone().multiply(s.getWorldQuaternion(w)).multiply(inv.copy(rs.mon).invert()).multiply(Fi).multiply(corr.get(d)).multiply(rd.mon);
      } else mon = pare.clone().multiply(repos.get(d).local);
      monDst.set(d, mon);
      q.copy(pare).invert().multiply(mon);
      valors.get(d).set([q.x, q.y, q.z, q.w], i * 4);
    }
  }
  for (const [o, r] of repos) o.quaternion.copy(r.local);
  srcRoot.updateMatrixWorld(true);
  const pistes = ordre.map(d => new THREE.QuaternionKeyframeTrack(d.name + '.quaternion', temps, valors.get(d)));
  return new THREE.AnimationClip(nomDst, clip.duration, pistes);
}

export async function carregaModels(base) {
  const [noia, soldat, home] = await Promise.all([carrega(base + 'models/Michelle.glb?v=2'), carrega(base + 'models/Soldier.glb?v=2'), carrega(base + 'models/home.glb?v=2')]);
  // Només rotacions i sense el maluc: així les animacions del soldat serveixen per a la noia
  const neteja = (c) => { c = c.clone(); c.tracks = c.tracks.filter(t => t.name.endsWith('.quaternion') && !/Hips\.quaternion$/.test(t.name)); return c; };
  const clips = {}, clipsHome = {};
  for (const c of soldat.animations) {
    if (!['Idle', 'Walk', 'Run'].includes(c.name)) continue;
    clips[c.name] = neteja(c);
    const r = retarget(soldat.scene, home.scene, c, c.name);
    clipsHome[c.name] = r;
  }
  return { noia, soldat, home, clips, clipsHome };
}

function normalitza(obj, alcada) {
  obj.updateMatrixWorld(true);
  const caixa = new THREE.Box3().setFromObject(obj);
  const h = caixa.max.y - caixa.min.y || 1;
  return alcada / h;
}

const PELLS = [0xffffff, 0xf3d6c0, 0xd9a988, 0xb07c5a, 0x8a5a3c, 0x6b4430];
const ROBA_HOME = [0x2b3a55, 0x3b3b3b, 0x6b4a2e, 0x7d8a96, 0x1f1f22, 0x4f6b3a, 0x8c2f2f, 0xc9c1b0, 0x2f5f7a, 0x5a4a6b, 0xb8a27a];
function triaR(arr, r) { return arr[Math.floor(r * arr.length) % arr.length]; }
function vesteixHome(o, v, f = {}) {
  const r = (k) => (Math.sin(v * 9301 + k * 49.3) * 43758.5453) % 1 + (Math.sin(v * 9301 + k * 49.3) < 0 ? 1 : 0);
  const n = o.name;
  o.material = o.material.clone();
  if (/Outfit_Top/.test(n)) o.material.color.set(f.dalt ?? triaR(ROBA_HOME, r(1))).multiplyScalar(1.6);
  else if (/Outfit_Bottom/.test(n)) o.material.color.set(f.baix ?? triaR(ROBA_HOME, r(2))).multiplyScalar(1.5);
  else if (/Footwear/.test(n)) o.material.color.set(triaR([0x2a2a2a, 0x5a3a22, 0x9a9a9a, 0xeeeeee], r(3)));
  else if (/Head$|Body/.test(n)) o.material.color.set(f.pell ?? triaR(PELLS, r(4)));
  else if (/Beard/.test(n)) { o.visible = f.barba !== undefined ? !!f.barba : r(5) < 0.55; o.material.color.set(f.barba || triaR([0xffffff, 0x8a7a6a, 0x3a2a1a, 0xd0d0d0], r(6))); }
  else if (/Headwear/.test(n)) { o.visible = f.barret !== undefined ? !!f.barret : r(7) < 0.35; o.material.color.set(f.barret || triaR([0xffffff, 0x2b3a55, 0x6b4a2e, 0x8c2f2f], r(8))); }
}

// Canvia només el color de la roba (els píxels saturats i clars de la textura),
// sense tocar la pell ni els cabells.
function roba(material, color, llavor) {
  material.onBeforeCompile = (sh) => {
    sh.uniforms.uRoba = { value: color };
    sh.uniforms.uTop = { value: new THREE.Color().setHSL(llavor, 0.35 + llavor * 0.3, 0.35 + (1 - llavor) * 0.35) };
    sh.uniforms.uPell = { value: [1.0, 1.25, 1.6, 2.1, 2.5][Math.floor(llavor * 97) % 5] };
    sh.uniforms.uCabell = { value: new THREE.Color([0x111111, 0x4a2f1e, 0x8a5a2b, 0xc9a35a, 0x7a2a1a, 0x9a9a9a][Math.floor(llavor * 53) % 6]) };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uRoba; uniform vec3 uTop; uniform float uPell; uniform vec3 uCabell;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          vec3 c = diffuseColor.rgb;
          float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
          float sat = (mx - mn) / max(mx, 1e-4);
          float groc = smoothstep(0.25, 0.45, sat) * smoothstep(0.35, 0.55, mx) * step(c.b * 1.6, c.g);
          float gris = (1.0 - smoothstep(0.08, 0.2, sat)) * smoothstep(0.35, 0.6, mx);
          float l = dot(c, vec3(0.3, 0.59, 0.11));
          diffuseColor.rgb = mix(diffuseColor.rgb, uRoba * (l * 1.6), groc);
          diffuseColor.rgb = mix(diffuseColor.rgb, uTop * (l * 1.4), gris * 0.85);
          // pell: tons marronosos de saturació mitjana -> més clars o més foscos
          float pell = smoothstep(0.2, 0.35, sat) * (1.0 - smoothstep(0.62, 0.75, sat)) * step(c.g, c.r) * step(c.b, c.g) * (1.0 - groc) * smoothstep(0.12, 0.2, mx) * (1.0 - smoothstep(0.62, 0.72, mx));
          diffuseColor.rgb = mix(diffuseColor.rgb, min(c * uPell, vec3(1.0)), pell);
          // cabells: píxels molt foscos
          float cab = 1.0 - smoothstep(0.06, 0.14, mx);
          diffuseColor.rgb = mix(diffuseColor.rgb, uCabell * (0.35 + mx * 3.0), cab);
        }`);
  };
  material.customProgramCacheKey = () => 'roba' + color.getHexString() + llavor.toFixed(2);
}

export class Persona {
  constructor(models, { tipus = 'noia', color = null, alcada = 1.7, nom = null, variant = Math.random(), gruix = 1, vestit = {} } = {}) {
    const font = tipus === 'soldat' ? models.soldat : tipus === 'home' ? models.home : models.noia;
    this.tipus = tipus;
    this.arrel = new THREE.Group();
    this.model = SkeletonUtils.clone(font.scene);
    const s = normalitza(this.model, alcada);
    this.model.scale.set(s * gruix, s, s * gruix);
    this.arrel.add(this.model);
    this.model.traverse(o => {
      if (o.isMesh) {
        o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false;
        if (tipus === 'home') vesteixHome(o, variant, vestit);
        else if (color) {
          o.material = o.material.clone();
          if (tipus === 'soldat') o.material.color.multiply(new THREE.Color(color));
          else roba(o.material, new THREE.Color(color), variant);
        }
      }
      if (o.isBone) {
        if (/RightArm$/.test(o.name)) this.bracD = o;
        if (/LeftArm$/.test(o.name)) this.bracE = o;
        if (/RightForeArm$/.test(o.name)) this.avD = o;
        if (/LeftForeArm$/.test(o.name)) this.avE = o;
        if (/Spine1$/.test(o.name)) this.esquena = o;
      }
    });
    this.mixer = new THREE.AnimationMixer(this.model);
    this.accions = {};
    for (const [k, c] of Object.entries(tipus === 'home' ? models.clipsHome : models.clips)) this.accions[k] = this.mixer.clipAction(c);
    this.actual = null;
    this.anim('Idle', 0);
    this.nom = nom;
    this.vel = 0;
    this.caigut = 0;          // temps restant a terra
    this.empenta = 0;         // animació d'empènyer
    this.rumb = 0;
  }
  anim(nom, fosa = 0.25) {
    if (this.actual === nom) return;
    const a = this.accions[nom]; if (!a) return;
    a.reset().fadeIn(fosa).play();
    if (this.actual) this.accions[this.actual].fadeOut(fosa);
    this.actual = nom;
  }
  get x() { return this.arrel.position.x; } get z() { return this.arrel.position.z; }
  mira(x, z, dt, rapid = 10) {
    const obj = Math.atan2(x - this.x, z - this.z);
    let d = obj - this.rumb; d = Math.atan2(Math.sin(d), Math.cos(d));
    this.rumb += d * Math.min(1, dt * rapid);
    this.arrel.rotation.y = this.rumb;
  }
  update(dt) {
    this.mixer.update(dt);
    // caiguda: el cos s'estira a terra i després s'aixeca
    const objectiu = this.caigut > 0 ? 1 : 0;
    this._c = (this._c || 0) + (objectiu - (this._c || 0)) * Math.min(1, dt * (objectiu ? 9 : 3));
    this.model.rotation.x = -this._c * Math.PI / 2;
    this.model.position.y = this._c * 0.18;
    if (this.caigut > 0) this.caigut -= dt;
    // empenta: braços endavant (es posa després del mixer)
    if (this.empenta > 0) {
      const k = Math.sin(Math.min(1, (0.45 - this.empenta) / 0.45) * Math.PI);
      for (const [b, signe] of [[this.bracD, 1], [this.bracE, -1]]) if (b) {
        b.rotation.x += -1.25 * k; b.rotation.z += signe * 0.15 * k;
      }
      if (this.esquena) this.esquena.rotation.x += 0.25 * k;
      this.empenta -= dt;
    }
  }
}

// ---------- Vianants que passegen per les voreres ----------
export class Vianant extends Persona {
  constructor(models, camins, opcions) {
    super(models, opcions);
    this.camins = camins;
    this.nouCami(true);
    this.pausa = 0; this.fugint = 0; this.enfadat = 0;
    this.velBase = 1.15 + Math.random() * 0.45;
  }
  nouCami(atzar) {
    this.cami = this.camins[Math.floor(Math.random() * this.camins.length)];
    this.dir = Math.random() < 0.5 ? 1 : -1;
    this.i = this.dir > 0 ? 0 : this.cami.length - 1;
    if (atzar) {
      this.i = Math.floor(Math.random() * this.cami.length);
      const p = this.cami[this.i]; this.arrel.position.set(p[0], 0, p[1]);
    }
  }
  pensa(dt, jugador, col) {
    if (this.caigut > 0) { this.anim('Idle', 0.1); return; }
    if (this.fugint > 0) {
      this.fugint -= dt;
      const dx = this.x - jugador.x, dz = this.z - jugador.z, d = Math.hypot(dx, dz) || 1;
      const nx = this.x + dx / d * 4.2 * dt, nz = this.z + dz / d * 4.2 * dt;
      const [rx, rz] = col.resol(nx, nz, 0.3);
      this.mira(this.x + dx, this.z + dz, dt); this.arrel.position.set(rx, 0, rz); this.anim('Run');
      if (this.fugint <= 0) this.nouCamiProper();
      return;
    }
    if (this.parlant) { this.anim('Idle'); this.mira(jugador.x, jugador.z, dt, 6); return; }
    if (this.pausa > 0) { this.pausa -= dt; this.anim('Idle'); return; }
    const p = this.cami[this.i];
    const dx = p[0] - this.x, dz = p[1] - this.z, d = Math.hypot(dx, dz);
    if (d < 0.6) {
      this.i += this.dir;
      if (this.i < 0 || this.i >= this.cami.length) { this.dir *= -1; this.i += this.dir * 2; this.i = Math.max(0, Math.min(this.cami.length - 1, this.i)); if (Math.random() < 0.4) this.pausa = 1 + Math.random() * 4; }
      return;
    }
    const v = this.velBase;
    this.arrel.position.x += dx / d * v * dt; this.arrel.position.z += dz / d * v * dt;
    this.mira(p[0], p[1], dt, 6); this.anim('Walk');
  }
  nouCamiProper() {
    // torna a la vorera més propera
    let millor = null, bd = Infinity;
    for (const c of this.camins) for (let i = 0; i < c.length; i++) { const d = Math.hypot(c[i][0] - this.x, c[i][1] - this.z); if (d < bd) { bd = d; millor = [c, i]; } }
    if (millor) { this.cami = millor[0]; this.i = millor[1]; this.dir = Math.random() < 0.5 ? 1 : -1; }
  }
}
