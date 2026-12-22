// Minijocs de la fira de Nadal: «Fes cagar el tió» i «La castanyera».
// Es juguen en una finestra sobre el joc; en acabar criden fi(punts).
const $ = (id) => document.getElementById(id);

function obre(titol, ajuda) {
  const cont = $('minijoc');
  cont.hidden = false;
  $('minijoc-titol').textContent = titol;
  $('minijoc-ajuda').textContent = ajuda;
  $('minijoc-punts').textContent = '';
  const cv = $('minijoc-canvas'), x = cv.getContext('2d');
  return { cv, x, W: cv.width, H: cv.height };
}
function tanca() { $('minijoc').hidden = true; }
const millor = (clau, p) => { let m = 0; try { m = +localStorage.getItem(clau) || 0; if (p > m) localStorage.setItem(clau, p); } catch { } return Math.max(m, p); };

class Minijoc {
  constructor(fi) { this.fi = fi; this.viu = true; this.tecles = {}; this.ultim = performance.now(); }
  tecla(e, avall) { this.tecles[e.code] = avall; }
  bucle = () => {
    if (!this.viu) return;
    const ara = performance.now(), dt = Math.min(0.05, (ara - this.ultim) / 1000); this.ultim = ara;
    this.pas(dt); this.pinta();
    requestAnimationFrame(this.bucle);
  };
  acaba(punts, text) {
    this.viu = false;
    const rec = millor(this.clau, punts);
    $('minijoc-punts').textContent = `${text} · Rècord: ${rec}`;
    setTimeout(() => { tanca(); this.fi(punts); }, 2200);
  }
  surt() { if (!this.viu) return; this.viu = false; tanca(); this.fi(null); }
}

// ---------- Fes cagar el tió: pica quan la marca és a la zona verda ----------
export class CagaTio extends Minijoc {
  constructor(fi) {
    super(fi); this.clau = 'octavia-tio';
    Object.assign(this, obre('Fes cagar el tió', 'Prem Espai (o toca) quan la marca sigui a la zona verda. Tens 10 cops de bastó.'));
    this.pos = 0; this.dir = 1; this.vel = 0.9; this.cops = 0; this.punts = 0; this.zona = [0.42, 0.58]; this.anim = 0; this.regals = []; this.text = '';
    this.cv.onpointerdown = () => this.pica();
    requestAnimationFrame(this.bucle);
  }
  tecla(e, avall) { if (avall && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); this.pica(); } if (avall && e.code === 'Escape') this.surt(); }
  pica() {
    if (!this.viu || this.cops >= 10) return;
    this.cops++; this.anim = 0.35;
    const c = (this.zona[0] + this.zona[1]) / 2, dins = this.pos > this.zona[0] && this.pos < this.zona[1];
    if (dins) {
      const p = Math.abs(this.pos - c) < 0.025 ? 3 : 2; this.punts += p;
      const REGALS = ['torró', 'neules', 'mandarina', 'xocolata', 'barreja', 'polvoró'];
      this.regals.push({ x: 0.5 + (Math.random() - 0.5) * 0.3, y: 0.62, vy: -0.5, n: REGALS[Math.floor(Math.random() * REGALS.length)] });
      this.text = p === 3 ? 'Perfecte!' : 'Bé!';
    } else { this.text = 'Fora!'; }
    // cada cop és una mica més difícil
    this.vel += 0.12; const w = Math.max(0.06, (this.zona[1] - this.zona[0]) * 0.9); const cc = 0.25 + Math.random() * 0.5; this.zona = [cc - w / 2, cc + w / 2];
    $('minijoc-punts').textContent = `Punts: ${this.punts} · Cops: ${this.cops}/10`;
    if (this.cops >= 10) setTimeout(() => this.acaba(this.punts, `El tió ha cagat ${this.punts} punts de regals`), 600);
  }
  pas(dt) {
    this.pos += this.dir * this.vel * dt; if (this.pos > 1) { this.pos = 1; this.dir = -1; } if (this.pos < 0) { this.pos = 0; this.dir = 1; }
    this.anim = Math.max(0, this.anim - dt);
    for (const r of this.regals) { r.vy += 1.2 * dt; r.y += r.vy * dt * 0.5; if (r.y > 0.8) { r.y = 0.8; r.vy = 0; } }
  }
  pinta() {
    const { x, W, H } = this;
    x.fillStyle = '#2b1d14'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#c89a6a'; x.fillRect(0, H * 0.82, W, H * 0.18);
    // manta i tió
    const sac = this.anim > 0 ? Math.sin(this.anim * 40) * 4 : 0;
    x.save(); x.translate(W / 2 + sac, H * 0.62);
    x.fillStyle = '#7a4d2a'; x.beginPath(); x.ellipse(0, 0, 150, 52, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#a06a3c'; x.beginPath(); x.ellipse(130, -6, 34, 46, 0, 0, Math.PI * 2); x.fill();
    x.strokeStyle = '#6b4022'; x.lineWidth = 3; for (let r = 10; r < 34; r += 8) { x.beginPath(); x.ellipse(130, -6, r * 0.75, r, 0, 0, Math.PI * 2); x.stroke(); }
    x.fillStyle = '#c0392b'; x.beginPath(); x.ellipse(-20, -30, 150, 44, 0, Math.PI, Math.PI * 2); x.fill();     // manta
    x.fillStyle = '#c0392b'; x.beginPath(); x.moveTo(110, -46); x.quadraticCurveTo(150, -110, 175, -70); x.lineTo(150, -40); x.fill();  // barretina
    x.fillStyle = '#fff'; x.beginPath(); x.arc(118, -14, 6, 0, 7); x.arc(146, -14, 6, 0, 7); x.fill();
    x.fillStyle = '#111'; x.beginPath(); x.arc(119, -13, 3, 0, 7); x.arc(147, -13, 3, 0, 7); x.fill();
    x.strokeStyle = '#111'; x.lineWidth = 3; x.beginPath(); x.arc(132, 4, 10, 0.2, Math.PI - 0.2); x.stroke();
    for (const s of [-110, 60]) { x.fillStyle = '#5b3a20'; x.fillRect(s, 40, 16, 40); }
    x.restore();
    // regals
    x.font = '600 16px "Mona Sans", sans-serif'; x.textAlign = 'center';
    for (const r of this.regals) { x.fillStyle = '#f4d35e'; x.fillRect(r.x * W - 26, r.y * H - 12, 52, 22); x.fillStyle = '#2b1d14'; x.fillText(r.n, r.x * W, r.y * H + 4); }
    // barra
    const bx = W * 0.1, bw = W * 0.8, by = 40;
    x.fillStyle = '#4a3528'; x.fillRect(bx, by, bw, 22);
    x.fillStyle = '#4caf50'; x.fillRect(bx + this.zona[0] * bw, by, (this.zona[1] - this.zona[0]) * bw, 22);
    x.fillStyle = '#fff'; x.fillRect(bx + this.pos * bw - 3, by - 6, 6, 34);
    if (this.text) { x.font = '700 26px "Mona Sans", sans-serif'; x.fillStyle = '#f4d35e'; x.fillText(this.text, W / 2, 110); }
    x.font = 'italic 15px "Mona Sans", sans-serif'; x.fillStyle = 'rgba(255,255,255,.7)'; x.fillText('«Caga tió, avellanes i torró…»', W / 2, H - 14);
  }
}

// ---------- La castanyera: recull castanyes i evita les brases ----------
export class Castanyera extends Minijoc {
  constructor(fi) {
    super(fi); this.clau = 'octavia-castanyes';
    Object.assign(this, obre('La castanyera', 'Mou la paperina amb ← → (o el ratolí) i recull les castanyes. Les brases cremen! 40 segons.'));
    this.px = 0.5; this.coses = []; this.t = 40; this.punts = 0; this.gen = 0; this.vides = 3;
    this.cv.onpointermove = (e) => { const r = this.cv.getBoundingClientRect(); this.px = Math.max(0.06, Math.min(0.94, (e.clientX - r.left) / r.width)); };
    requestAnimationFrame(this.bucle);
  }
  tecla(e, avall) { super.tecla(e, avall); if (avall && e.code === 'Escape') this.surt(); }
  pas(dt) {
    if (!this.viu) return;
    const dir = (this.tecles.ArrowRight || this.tecles.KeyD ? 1 : 0) - (this.tecles.ArrowLeft || this.tecles.KeyA ? 1 : 0);
    this.px = Math.max(0.06, Math.min(0.94, this.px + dir * dt * 0.9));
    this.t -= dt; this.gen -= dt;
    if (this.gen <= 0) { this.gen = Math.max(0.25, 0.7 - (40 - this.t) * 0.01); const brasa = Math.random() < 0.22; this.coses.push({ x: 0.05 + Math.random() * 0.9, y: -0.05, v: 0.35 + Math.random() * 0.25 + (40 - this.t) * 0.006, brasa }); }
    for (const c of this.coses) {
      c.y += c.v * dt;
      if (!c.fet && c.y > 0.84 && c.y < 0.92 && Math.abs(c.x - this.px) < 0.07) {
        c.fet = true;
        if (c.brasa) { this.vides--; this.flaix = 0.3; } else this.punts++;
      }
    }
    this.coses = this.coses.filter(c => !c.fet && c.y < 1.05);
    this.flaix = Math.max(0, (this.flaix || 0) - dt);
    $('minijoc-punts').textContent = `Castanyes: ${this.punts} · Vides: ${'♥'.repeat(Math.max(0, this.vides))} · ${Math.ceil(Math.max(0, this.t))} s`;
    if (this.t <= 0 || this.vides <= 0) this.acaba(this.punts, this.vides <= 0 ? `T’has cremat! ${this.punts} castanyes` : `Has recollit ${this.punts} castanyes`);
  }
  pinta() {
    const { x, W, H } = this;
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1d2a44'); g.addColorStop(1, '#3a2a2a'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    if (this.flaix > 0) { x.fillStyle = `rgba(255,80,0,${this.flaix})`; x.fillRect(0, 0, W, H); }
    for (const c of this.coses) {
      if (c.brasa) { x.fillStyle = '#ff6a00'; x.beginPath(); x.arc(c.x * W, c.y * H, 10, 0, 7); x.fill(); x.fillStyle = '#ffd000'; x.beginPath(); x.arc(c.x * W, c.y * H, 5, 0, 7); x.fill(); }
      else { x.fillStyle = '#6b3a1e'; x.beginPath(); x.ellipse(c.x * W, c.y * H, 11, 9, 0, 0, 7); x.fill(); x.fillStyle = '#d9b48a'; x.fillRect(c.x * W - 6, c.y * H + 4, 12, 4); }
    }
    // paperina de diari
    const px = this.px * W, py = H * 0.88;
    x.fillStyle = '#e8e2d0'; x.beginPath(); x.moveTo(px - 36, py - 18); x.lineTo(px + 36, py - 18); x.lineTo(px, py + 30); x.closePath(); x.fill();
    x.strokeStyle = '#9a927e'; x.lineWidth = 1; for (let k = -24; k < 24; k += 6) { x.beginPath(); x.moveTo(px + k, py - 14); x.lineTo(px + k * 0.5, py + 6); x.stroke(); }
  }
}
