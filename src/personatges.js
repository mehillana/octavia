// Personatges: models de Mixamo (via exemples de three.js) amb animacions compartides.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const carregador = new GLTFLoader();
const carrega = (url) => new Promise((res, rej) => carregador.load(url, res, undefined, rej));

export async function carregaModels(base) {
  const [noia, soldat] = await Promise.all([carrega(base + 'models/Michelle.glb'), carrega(base + 'models/Soldier.glb')]);
  // Només rotacions: així les animacions del soldat serveixen per a qualsevol esquelet de Mixamo
  const neteja = (c) => { c = c.clone(); c.tracks = c.tracks.filter(t => t.name.endsWith('.quaternion') && !/Hips\.quaternion$/.test(t.name)); return c; };
  const clips = {};
  for (const c of soldat.animations) clips[c.name] = neteja(c);
  return { noia, soldat, clips };
}

function normalitza(obj, alcada) {
  obj.updateMatrixWorld(true);
  const caixa = new THREE.Box3().setFromObject(obj);
  const h = caixa.max.y - caixa.min.y || 1;
  return alcada / h;
}

// Canvia només el color de la roba (els píxels saturats i clars de la textura),
// sense tocar la pell ni els cabells.
function roba(material, color, llavor) {
  material.onBeforeCompile = (sh) => {
    sh.uniforms.uRoba = { value: color };
    sh.uniforms.uTop = { value: new THREE.Color().setHSL(llavor, 0.35 + llavor * 0.3, 0.35 + (1 - llavor) * 0.35) };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uRoba; uniform vec3 uTop;')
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
        }`);
  };
  material.customProgramCacheKey = () => 'roba' + color.getHexString() + llavor.toFixed(2);
}

export class Persona {
  constructor(models, { tipus = 'noia', color = null, alcada = 1.7, nom = null } = {}) {
    const font = tipus === 'soldat' ? models.soldat : models.noia;
    this.arrel = new THREE.Group();
    this.model = SkeletonUtils.clone(font.scene);
    const s = normalitza(this.model, alcada);
    this.model.scale.setScalar(s);
    this.arrel.add(this.model);
    this.model.traverse(o => {
      if (o.isMesh) {
        o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false;
        if (color) {
          o.material = o.material.clone();
          if (tipus === 'soldat') o.material.color.multiply(new THREE.Color(color));
          else roba(o.material, new THREE.Color(color), Math.random());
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
    for (const [k, c] of Object.entries(models.clips)) this.accions[k] = this.mixer.clipAction(c);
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
