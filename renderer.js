'use strict';
/* Pigeon Tower — برج الحمام الراقص
   Pixel-art pigeons drawn entirely in code. No external assets.
   Works in Electron (transparent overlay) and directly in a browser (demo). */

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const toastEl = document.getElementById('toast');
const isElectron = !!(window.pigeonAPI && window.pigeonAPI.isElectron);
document.body.classList.add(isElectron ? 'electron-mode' : 'browser-mode');

const settings = {
  danceToMusic: true,
  demoDance: false,
  mode: 'tower', // tower | free | disco
  pigeonCount: 10,
  puffer: true,
  theme: 'night', // day | sunset | night
  batterySaver: false,
};

let W = 0, H = 0, DPR = 1;
const mouse = { x: -9999, y: -9999 };
let pigeons = [];
let seeds = [];
let sparkles = [];
let time = 0;
let lastTs = 0;
let beat = 0;          // 0..1 pulse on each beat
let beatCount = 0;
let dancing = false;
let formation = 'circle';
const FORMATIONS = ['circle', 'heart', 'line', 'star'];
let formationTimer = 0;

const BODY_COLORS = ['#b8bcc4', '#9aa0ab', '#c9cdd4', '#8d929e', '#d6d3cb', '#a89f96', '#7e8592'];
const NECK_COLORS = ['#3fae7a', '#7a4fae', '#2e8fb8', '#3fae7a'];

function rand(a, b) { return a + Math.random() * (b - a); }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function dist(x1, y1, x2, y2) { return Math.hypot(x2 - x1, y2 - y1); }

function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastEl._t);
  toastEl._t = setTimeout(() => toastEl.classList.remove('show'), 2600);
}

function reportMusicStatus(text) {
  if (isElectron) window.pigeonAPI.sendStatus({ musicStatus: text });
}

/* ---------------- Tower geometry ---------------- */
function towerGeom() {
  const w = clamp(W * 0.13, 120, 190);
  const x = W - w - 26;
  const top = H * 0.30;
  const base = H - 6;
  return { x, w, top, base, cx: x + w / 2 };
}

function perchPoints() {
  const t = towerGeom();
  const pts = [];
  // Roof ridge + ledges + hole rows
  pts.push({ x: t.cx - 34, y: t.top - 34 });
  pts.push({ x: t.cx, y: t.top - 46 });
  pts.push({ x: t.cx + 34, y: t.top - 34 });
  const rows = 5;
  for (let r = 0; r < rows; r++) {
    const y = t.top + 44 + r * ((t.base - t.top - 90) / rows);
    pts.push({ x: t.x + t.w * 0.28, y });
    pts.push({ x: t.x + t.w * 0.72, y });
    pts.push({ x: t.x - 8, y: y + 6 });       // side ledge
    pts.push({ x: t.x + t.w + 8, y: y + 6 }); // side ledge
  }
  // Ground spots near tower
  pts.push({ x: t.x - 60, y: H - 26 });
  pts.push({ x: t.x - 120, y: H - 26 });
  return pts;
}

/* ---------------- Pigeon ---------------- */
let pigeonId = 0;
class Pigeon {
  constructor(isPuffer) {
    this.id = pigeonId++;
    this.isPuffer = !!isPuffer;
    this.scale = isPuffer ? 1.65 : rand(0.85, 1.12);
    this.body = BODY_COLORS[this.id % BODY_COLORS.length];
    this.neck = NECK_COLORS[this.id % NECK_COLORS.length];
    this.x = rand(W * 0.15, W * 0.7);
    this.y = rand(H * 0.15, H * 0.5);
    this.vx = rand(-40, 40);
    this.vy = rand(-20, 20);
    this.state = 'flying'; // perched | flying | landing | pecking | dancing
    this.perch = null;
    this.target = null;
    this.flap = rand(0, Math.PI * 2);
    this.bobPhase = rand(0, Math.PI * 2);
    this.facing = 1;
    this.flyTimer = rand(3, 9);
    this.peckTimer = 0;
    this.spin = 0;
    this.seedTarget = null;
  }

  takeOff(panic) {
    if (this.state !== 'perched' && this.state !== 'pecking') return;
    this.state = 'flying';
    this.perch = null;
    this.seedTarget = null;
    const away = this.x < mouse.x ? -1 : 1;
    this.vx = (panic ? away * rand(160, 260) : rand(-90, 90));
    this.vy = rand(-260, -170);
    this.flyTimer = rand(4, 10);
    burst(this.x, this.y, 5, '#ffffff');
  }

  steerTo(tx, ty, speed, dt, arrive) {
    const dx = tx - this.x, dy = ty - this.y;
    const d = Math.hypot(dx, dy) || 1;
    const want = arrive ? clamp(d * 2.2, 30, speed) : speed;
    const dvx = (dx / d) * want - this.vx;
    const dvy = (dy / d) * want - this.vy;
    const k = clamp(dt * 2.4, 0, 1);
    this.vx += dvx * k;
    this.vy += dvy * k;
    return d;
  }

  update(dt) {
    this.bobPhase += dt * (dancing ? 10 : 3);
    const mouseDist = dist(this.x, this.y, mouse.x, mouse.y);

    // Mouse scares a standing pigeon -> it flies away (core request).
    if ((this.state === 'perched' || this.state === 'pecking') && mouseDist < 95) {
      this.takeOff(true);
      return;
    }

    if (dancing || settings.mode === 'disco') {
      this.state = 'dancing';
    } else if (this.state === 'dancing') {
      this.state = 'flying';
      this.flyTimer = rand(1, 3);
    }

    switch (this.state) {
      case 'perched': {
        if (this.perch) { this.x = this.perch.x; this.y = this.perch.y; }
        this.vx = 0; this.vy = 0;
        if (Math.random() < dt * 0.05 && settings.mode !== 'tower') this.takeOff(false);
        else if (Math.random() < dt * 0.015) this.takeOff(false);
        break;
      }
      case 'pecking': {
        this.peckTimer -= dt;
        if (this.seedTarget) {
          const d = this.steerTo(this.seedTarget.x, this.seedTarget.y - 4, 190, dt, true);
          if (d < 16) {
            this.vx *= 0.7; this.vy *= 0.7;
            if (Math.random() < dt * 2.2) {
              const i = seeds.indexOf(this.seedTarget);
              if (i >= 0) seeds.splice(i, 1);
              this.seedTarget = null;
              this.peckTimer = rand(0.6, 1.6);
            }
          }
        } else if (this.peckTimer <= 0) {
          this.state = 'flying';
          this.flyTimer = rand(2, 5);
          this.vy = -140;
        }
        break;
      }
      case 'dancing': {
        const idx = pigeons.indexOf(this);
        const p = formationPoint(idx, pigeons.length);
        const bounce = Math.abs(Math.sin(beatCount * Math.PI + idx)) * 26 * (0.4 + beat);
        this.steerTo(p.x, p.y - bounce, 340, dt, true);
        this.spin += dt * (2 + beat * 6);
        // Fleeing still applies mid-dance if mouse charges in.
        if (mouseDist < 60) { this.vx += (this.x - mouse.x) * 6 * dt; this.vy -= 220 * dt; }
        break;
      }
      default: { // flying / landing
        this.flyTimer -= dt;
        // Seeds attract hungry pigeons.
        if (seeds.length && !this.seedTarget && Math.random() < dt * 1.5) {
          this.seedTarget = seeds[Math.floor(Math.random() * seeds.length)];
          this.state = 'pecking';
          break;
        }
        if (this.flyTimer <= 0 && settings.mode === 'tower') {
          const free = perchPoints().filter(pt => !pigeons.some(q => q !== this && q.perch === pt));
          if (free.length) {
            // Match by coordinates so occupancy works across frames.
            const occupied = pigeons.filter(q => q !== this && q.perch).map(q => q.perch.x + ',' + Math.round(q.perch.y));
            const candidates = perchPoints().filter(pt => !occupied.includes(pt.x + ',' + Math.round(pt.y)));
            if (candidates.length) this.target = candidates[Math.floor(Math.random() * candidates.length)];
          }
        }
        if (this.target) {
          const d = this.steerTo(this.target.x, this.target.y - 6, 260, dt, true);
          if (d < 14) {
            this.perch = this.target;
            this.target = null;
            this.state = 'perched';
            this.x = this.perch.x; this.y = this.perch.y;
            this.vx = 0; this.vy = 0;
          }
        } else {
          // Gentle circling around the tower / screen.
          const t = towerGeom();
          const cx = settings.mode === 'free' ? W * 0.45 : t.cx - 170;
          const cy = H * 0.34;
          const ang = Math.atan2(this.y - cy, this.x - cx) + dt * 0.55;
          const radius = 150 + (this.id % 5) * 46;
          this.steerTo(cx + Math.cos(ang) * radius, cy + Math.sin(ang) * radius * 0.55, 210, dt, false);
          if (this.flyTimer <= 0) this.flyTimer = rand(3, 8);
        }
        if (mouseDist < 110) {
          this.vx += (this.x - mouse.x) * 5 * dt;
          this.vy += (this.y - mouse.y) * 5 * dt - 60 * dt;
        }
      }
    }

    if (this.state !== 'perched') {
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.flap += dt * (this.state === 'dancing' ? 26 : 18);
      if (Math.abs(this.vx) > 12) this.facing = this.vx > 0 ? 1 : -1;
      // Soft bounds
      if (this.x < 30) this.vx += 320 * dt;
      if (this.x > W - 30) this.vx -= 320 * dt;
      if (this.y < 46) this.vy += 320 * dt;
      if (this.y > H - 24) { this.y = H - 24; this.vy = -Math.abs(this.vy) * 0.5; }
    }
  }

  draw() {
    const s = this.scale;
    const flying = this.state !== 'perched' && this.state !== 'pecking';
    const bob = this.state === 'perched' ? Math.sin(this.bobPhase) * 1.6
      : this.state === 'pecking' ? Math.abs(Math.sin(this.bobPhase * 2.4)) * 5
      : Math.sin(this.bobPhase) * 2.5;
    const danceTilt = this.state === 'dancing' ? Math.sin(this.spin) * 0.45 : clamp(this.vy * 0.0006, -0.3, 0.3);

    ctx.save();
    ctx.translate(Math.round(this.x), Math.round(this.y + bob));
    ctx.scale(this.facing * s, s);
    ctx.rotate(danceTilt * this.facing);
    ctx.imageSmoothingEnabled = false;

    const px = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };

    // Tail
    px(-22, -4, 13, 5, '#6d727c');
    px(-24, -1, 13, 4, '#7d838e');
    // Body (chunky pixel blocks)
    px(-14, -10, 26, 15, this.body);
    px(-11, -14, 20, 6, this.body);
    px(-8, 3, 18, 5, shade(this.body, -18));
    // Wing: flaps when flying, folded when perched
    const wingLift = flying ? Math.sin(this.flap) * 13 : 2;
    ctx.save();
    ctx.translate(-2, -8);
    ctx.rotate(flying ? -wingLift * 0.045 : 0.12);
    px(-13, -3, 22, 8, shade(this.body, -34));
    px(-10, 3, 17, 4, shade(this.body, -48));
    ctx.restore();
    // Neck (iridescent) + head
    px(8, -16, 9, 11, this.neck);
    px(10, -22, 11, 10, '#8d939e');
    px(12, -24, 8, 4, '#9aa0ab');
    // Beak + eye
    px(21, -18, 6, 3, '#e8a13a');
    px(15, -19, 3, 3, '#14161a');
    px(16, -19, 1, 1, '#fff');
    // Feet when standing
    if (!flying) {
      px(-4, 7, 3, 6, '#d96a5a');
      px(4, 7, 3, 6, '#d96a5a');
      px(-6, 12, 7, 2, '#d96a5a');
      px(2, 12, 7, 2, '#d96a5a');
    }
    if (this.isPuffer) {
      // Little party hat for the fat one
      px(11, -33, 9, 4, '#e94f7a');
      px(13, -38, 5, 6, '#f7c948');
      px(14, -41, 3, 3, '#ffffff');
    }
    ctx.restore();
  }
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amt, 0, 255);
  const g = clamp(((n >> 8) & 0xff) + amt, 0, 255);
  const b = clamp((n & 0xff) + amt, 0, 255);
  return `rgb(${r},${g},${b})`;
}

/* ---------------- Formations (shapes while dancing) ---------------- */
function formationPoint(i, total) {
  const cx = W * 0.42, cy = H * 0.40;
  const t = (i / Math.max(total, 1)) * Math.PI * 2;
  switch (formation) {
    case 'heart': {
      const s = clamp(Math.min(W, H) * 0.016, 7, 15);
      return {
        x: cx + s * 16 * Math.pow(Math.sin(t), 3),
        y: cy - s * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)),
      };
    }
    case 'line': {
      const spread = clamp(W * 0.55, 300, 900);
      return { x: cx - spread / 2 + (total <= 1 ? spread / 2 : (i / (total - 1)) * spread), y: cy + Math.sin(t * 3 + time * 4) * 34 };
    }
    case 'star': {
      const r = (i % 2 === 0 ? 1 : 0.45) * clamp(Math.min(W, H) * 0.30, 120, 300);
      const a = t - Math.PI / 2 + time * 0.25;
      return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
    }
    default: { // circle, slowly rotating
      const r = clamp(Math.min(W, H) * 0.27, 110, 280);
      const a = t + time * 0.35;
      return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r * 0.82 };
    }
  }
}

/* ---------------- Particles / seeds ---------------- */
function burst(x, y, n, color) {
  for (let i = 0; i < n; i++) {
    sparkles.push({ x, y, vx: rand(-60, 60), vy: rand(-80, 10), life: rand(0.4, 0.9), color });
  }
}

function dropSeeds(count) {
  const t = towerGeom();
  for (let i = 0; i < count; i++) {
    seeds.push({
      x: clamp(t.cx - rand(60, 340), 40, W - 40),
      y: rand(-30, H * 0.3),
      vy: rand(60, 140),
      landed: false,
      groundY: H - rand(14, 44),
    });
  }
  // Perched pigeons notice the food and come down.
  pigeons.forEach(p => { if (p.state === 'perched' && Math.random() < 0.8) p.takeOff(false); });
  toast('🌾 أكل يا حمام!');
}

/* ---------------- Drawing the tower & disco ---------------- */
function drawTower() {
  const t = towerGeom();
  const palettes = {
    day:    { brick: '#b06a4a', dark: '#8a4f35', roof: '#7a4a35', hole: '#3a2a20', trim: '#e8d8b8' },
    sunset: { brick: '#a05a44', dark: '#7c4230', roof: '#5d3550', hole: '#2e1f26', trim: '#f0c9a0' },
    night:  { brick: '#7d4f3d', dark: '#5f3a2c', roof: '#46304f', hole: '#1d1626', trim: '#cbb7e8' },
  };
  const c = palettes[settings.theme] || palettes.night;
  ctx.imageSmoothingEnabled = false;

  // Body
  ctx.fillStyle = c.brick;
  ctx.fillRect(t.x, t.top, t.w, t.base - t.top);
  // Brick lines
  ctx.fillStyle = c.dark;
  for (let y = t.top + 14; y < t.base; y += 16) ctx.fillRect(t.x, y, t.w, 2);
  for (let y = t.top, row = 0; y < t.base; y += 16, row++) {
    for (let x = t.x + (row % 2 ? 18 : 4); x < t.x + t.w - 6; x += 34) ctx.fillRect(x, y, 2, 14);
  }
  // Side shading
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(t.x + t.w - 22, t.top, 22, t.base - t.top);
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(t.x, t.top, 14, t.base - t.top);

  // Conical roof
  ctx.fillStyle = c.roof;
  ctx.beginPath();
  ctx.moveTo(t.x - 16, t.top + 4);
  ctx.lineTo(t.cx, t.top - 72);
  ctx.lineTo(t.x + t.w + 16, t.top + 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = c.trim;
  ctx.fillRect(t.cx - 3, t.top - 86, 6, 16);
  ctx.beginPath(); ctx.arc(t.cx, t.top - 90, 6, 0, Math.PI * 2); ctx.fill();

  // Pigeon holes with little ledges (perches)
  const rows = 5;
  for (let r = 0; r < rows; r++) {
    const y = t.top + 44 + r * ((t.base - t.top - 90) / rows);
    [0.28, 0.72].forEach(fx => {
      const hx = t.x + t.w * fx;
      ctx.fillStyle = c.hole;
      ctx.beginPath(); ctx.arc(hx, y - 18, 15, Math.PI, 0); ctx.fill();
      ctx.fillRect(hx - 15, y - 18, 30, 16);
      ctx.fillStyle = c.trim;
      ctx.fillRect(hx - 20, y - 2, 40, 5); // ledge pigeons stand on
    });
    // Side ledges
    ctx.fillStyle = c.trim;
    ctx.fillRect(t.x - 22, y + 4, 26, 5);
    ctx.fillRect(t.x + t.w - 4, y + 4, 26, 5);
  }

  // Door at the base
  ctx.fillStyle = c.hole;
  const dw = 44, dh = 74;
  ctx.beginPath(); ctx.arc(t.cx, t.base - dh + 22, dw / 2, Math.PI, 0); ctx.fill();
  ctx.fillRect(t.cx - dw / 2, t.base - dh + 22, dw, dh - 22);
  ctx.fillStyle = c.trim;
  ctx.fillRect(t.cx - dw / 2 - 4, t.base - 4, dw + 8, 4);

  // Warm window glow at night/sunset
  if (settings.theme !== 'day') {
    const glow = ctx.createRadialGradient(t.cx, t.top + 30, 4, t.cx, t.top + 30, 90);
    glow.addColorStop(0, 'rgba(255,190,90,0.35)');
    glow.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(t.x - 60, t.top - 60, t.w + 120, 190);
  }
}

function drawDisco() {
  if (!dancing && settings.mode !== 'disco' && settings.theme !== 'night') return;
  const cx = W * 0.42, cy = 64;
  const active = dancing || settings.mode === 'disco';
  const colors = ['#ff4fa3', '#37c8ff', '#ffe14f', '#7dff6a', '#b46aff', '#ff8a3d'];

  if (active && !settings.batterySaver) {
    // Rotating colored light cones
    for (let i = 0; i < 6; i++) {
      const a = time * 0.7 + (i / 6) * Math.PI * 2;
      const tx = cx + Math.cos(a) * W * 0.42;
      const ty = H * 0.78 + Math.sin(a * 1.3) * 60;
      const grad = ctx.createLinearGradient(cx, cy, tx, ty);
      grad.addColorStop(0, colors[i] + '55');
      grad.addColorStop(1, colors[i] + '00');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(tx - 70, ty);
      ctx.lineTo(tx + 70, ty);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = colors[i] + '88';
      ctx.beginPath(); ctx.ellipse(tx, ty, 74, 18, 0, 0, Math.PI * 2); ctx.fill();
    }
  }

  // String + mirror ball
  ctx.strokeStyle = 'rgba(200,200,220,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, cy - 26); ctx.stroke();
  const r = 27 + beat * 3;
  ctx.fillStyle = '#c9cede';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 46; i++) {
    const a = i * 2.399 + time * 0.9;
    const rr = r * Math.sqrt((i % 13) / 13);
    const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr * 0.92;
    ctx.fillStyle = colors[i % colors.length];
    ctx.globalAlpha = active ? 0.55 + 0.45 * Math.sin(time * 6 + i) : 0.35;
    ctx.fillRect(x - 3, y - 3, 6, 6);
  }
  ctx.globalAlpha = 1;

  // Sparkles on the beat
  if (active && beat > 0.75 && Math.random() < 0.5) {
    burst(cx + rand(-160, 160), cy + rand(0, 130), 2, colors[Math.floor(Math.random() * colors.length)]);
  }
}

/* ---------------- Music: listen + demo beat ---------------- */
let audioCtx = null, analyser = null, micStream = null, micLevel = 0, lastBeatAt = 0;
let demoTimer = null, demoSynthOn = false;

function onBeat() {
  beat = 1;
  beatCount++;
  formationTimer++;
  if (formationTimer >= 16) { // change shape every 16 beats
    formationTimer = 0;
    formation = FORMATIONS[(FORMATIONS.indexOf(formation) + 1) % FORMATIONS.length];
    const names = { circle: '⭕ دايرة', heart: '❤️ قلب', line: '〰️ صف بيرقص', star: '⭐ نجمة' };
    if (dancing) toast('تشكيل جديد: ' + names[formation]);
  }
}

async function startListening() {
  if (micStream) return true;
  try {
    // NOTE: browsers/Electron cannot silently capture Windows system audio.
    // We listen to the microphone, which hears the speakers in most setups.
    // Demo dance is the guaranteed fallback.
    micStream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const src = audioCtx.createMediaStreamSource(micStream);
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 512;
    src.connect(analyser);
    reportMusicStatus('Music: Listening (dancing)');
    return true;
  } catch (e) {
    reportMusicStatus('Music: Mic blocked — use Demo dance');
    toast('🎤 المايك مقفول، شغّل Demo dance من القايمة');
    return false;
  }
}

function stopListening() {
  if (micStream) { micStream.getTracks().forEach(t => t.stop()); micStream = null; analyser = null; }
}

function pollMusic(now) {
  if (!settings.danceToMusic || settings.demoDance) return;
  if (!analyser) return;
  const data = new Uint8Array(analyser.frequencyBinCount);
  analyser.getByteFrequencyData(data);
  let bass = 0;
  for (let i = 1; i < 14; i++) bass += data[i];
  bass /= 13 * 255;
  micLevel = micLevel * 0.85 + bass * 0.15;
  const musicPlaying = micLevel > 0.16;
  if (musicPlaying && !dancing) { dancing = true; toast('🎵 الموسيقى اشتغلت، الحمام بيرقص!'); }
  if (!musicPlaying && dancing && now - lastBeatAt > 3500) dancing = false;
  if (bass > 0.42 && now - lastBeatAt > 280) { lastBeatAt = now; onBeat(); }
}

function setDemoDance(on) {
  settings.demoDance = on;
  if (on) {
    dancing = true;
    toast('🪩 Demo dance — يلا رقص!');
    reportMusicStatus('Music: Demo dance');
    startDemoSynth();
    clearInterval(demoTimer);
    demoTimer = setInterval(onBeat, 500); // 120 BPM
  } else {
    clearInterval(demoTimer);
    demoTimer = null;
    stopDemoSynth();
    if (settings.mode !== 'disco') dancing = false;
    reportMusicStatus('Music: Listening (dancing)');
  }
}

/* Tiny synthesized disco loop for Demo dance (no audio files). */
let synthNodes = null;
function startDemoSynth() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    stopDemoSynth();
    const gain = audioCtx.createGain();
    gain.gain.value = 0.10;
    gain.connect(audioCtx.destination);
    let step = 0;
    const notes = [110, 110, 130.81, 110, 98, 98, 146.83, 164.81];
    const tick = () => {
      const t = audioCtx.currentTime;
      // Kick on every beat
      const kick = audioCtx.createOscillator(), kg = audioCtx.createGain();
      kick.frequency.setValueAtTime(140, t);
      kick.frequency.exponentialRampToValueAtTime(45, t + 0.12);
      kg.gain.setValueAtTime(0.9, t);
      kg.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      kick.connect(kg); kg.connect(gain); kick.start(t); kick.stop(t + 0.15);
      // Bass note
      const bass = audioCtx.createOscillator(), bg = audioCtx.createGain();
      bass.type = 'triangle';
      bass.frequency.value = notes[step % notes.length];
      bg.gain.setValueAtTime(0.5, t);
      bg.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      bass.connect(bg); bg.connect(gain); bass.start(t); bass.stop(t + 0.45);
      step++;
    };
    tick();
    const iv = setInterval(tick, 500);
    synthNodes = { gain, iv };
    demoSynthOn = true;
  } catch (e) { /* visual-only demo is fine */ }
}
function stopDemoSynth() {
  if (synthNodes) { clearInterval(synthNodes.iv); try { synthNodes.gain.disconnect(); } catch (e) {} synthNodes = null; }
  demoSynthOn = false;
}

/* ---------------- Flock management ---------------- */
function setPigeonCount(n) {
  settings.pigeonCount = n;
  while (pigeons.length < n) {
    const p = new Pigeon(false);
    pigeons.push(p);
  }
  while (pigeons.length > n) pigeons.pop();
  applyPuffer();
}
function applyPuffer() {
  pigeons.forEach((p, i) => {
    p.isPuffer = settings.puffer && i === 0;
    p.scale = p.isPuffer ? 1.65 : clamp(p.scale, 0.85, 1.12);
  });
}

/* ---------------- Commands (tray menu / keyboard) ---------------- */
function handleCommand(cmd) {
  if (!cmd || !cmd.type) return;
  switch (cmd.type) {
    case 'init': {
      Object.assign(settings, cmd.value || {});
      document.body.className = (isElectron ? 'electron-mode' : 'browser-mode') + ' ' + settings.theme;
      setPigeonCount(settings.pigeonCount || 10);
      if (settings.danceToMusic) startListening();
      if (settings.demoDance) setDemoDance(true);
      if (settings.mode === 'disco') dancing = true;
      break;
    }
    case 'dance-to-music':
      settings.danceToMusic = !!cmd.value;
      if (settings.danceToMusic) startListening();
      else { stopListening(); if (!settings.demoDance && settings.mode !== 'disco') dancing = false; }
      break;
    case 'demo-dance': setDemoDance(!!cmd.value); break;
    case 'mode':
      settings.mode = cmd.value;
      if (cmd.value === 'disco') { dancing = true; toast('🪩 وضع الديسكو!'); }
      else if (!settings.demoDance) dancing = false;
      if (cmd.value === 'tower') pigeons.forEach(p => { if (p.state === 'flying') p.flyTimer = Math.min(p.flyTimer, rand(0.5, 2.5)); });
      if (cmd.value === 'free') pigeons.forEach(p => p.takeOff(false));
      break;
    case 'feeding-frenzy': dropSeeds(46); break;
    case 'drop-seeds': dropSeeds(16); break;
    case 'pigeon-count': setPigeonCount(cmd.value); break;
    case 'puffer': settings.puffer = !!cmd.value; applyPuffer(); break;
    case 'theme':
      settings.theme = cmd.value;
      document.body.className = (isElectron ? 'electron-mode' : 'browser-mode') + ' ' + settings.theme;
      break;
    case 'battery-saver': settings.batterySaver = !!cmd.value; resize(); break;
  }
}

if (isElectron) window.pigeonAPI.onCommand(handleCommand);

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') { e.preventDefault(); setDemoDance(!settings.demoDance); }
  else if (e.key === 'f' || e.key === 'F') dropSeeds(16);
  else if (e.key === 'g' || e.key === 'G') dropSeeds(46);
  else if (e.key === '1') handleCommand({ type: 'mode', value: 'tower' });
  else if (e.key === '2') handleCommand({ type: 'mode', value: 'free' });
  else if (e.key === '3') handleCommand({ type: 'mode', value: 'disco' });
  else if (e.key === 'm' || e.key === 'M') handleCommand({ type: 'dance-to-music', value: !settings.danceToMusic });
});

window.addEventListener('mousemove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
window.addEventListener('mouseleave', () => { mouse.x = -9999; mouse.y = -9999; });

/* ---------------- Main loop ---------------- */
function resize() {
  DPR = settings.batterySaver ? 1 : clamp(window.devicePixelRatio || 1, 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
window.addEventListener('resize', resize);
resize();
document.body.classList.add(settings.theme);
setPigeonCount(settings.pigeonCount);
// Start cozy: most pigeons perched on the tower, a few already flying.
(function seedScene() {
  const pts = perchPoints();
  pigeons.forEach((p, i) => {
    if (i < Math.min(pts.length, Math.ceil(pigeons.length * 0.7))) {
      p.perch = pts[i % pts.length];
      p.x = p.perch.x; p.y = p.perch.y;
      p.state = 'perched';
    }
  });
})();
if (!isElectron) {
  toast('🕊️ برج الحمام — دوس Space للرقص');
  setTimeout(() => { const h = document.getElementById('hint'); if (h) h.style.opacity = '0.35'; }, 9000);
}

function frame(ts) {
  requestAnimationFrame(frame);
  if (settings.batterySaver && ts - lastTs < 33) return; // ~30fps
  const dt = clamp((ts - lastTs) / 1000, 0, 0.05) || 0.016;
  lastTs = ts;
  time += dt;
  beat = Math.max(0, beat - dt * 3.2);

  pollMusic(ts);
  if (settings.mode === 'disco' && !dancing) dancing = true;

  ctx.clearRect(0, 0, W, H);

  // Ground shadow strip (browser mode only, overlay stays transparent)
  if (!isElectron) {
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.fillRect(0, H - 34, W, 34);
  }

  drawDisco();
  drawTower();

  // Seeds
  for (const s of seeds) {
    if (!s.landed) {
      s.y += s.vy * dt;
      if (s.y >= s.groundY) { s.y = s.groundY; s.landed = true; }
    }
    ctx.fillStyle = '#e9c46a';
    ctx.fillRect(s.x - 2, s.y - 2, 4, 3);
    ctx.fillStyle = '#c98f2e';
    ctx.fillRect(s.x - 1, s.y - 1, 2, 1);
  }

  // Pigeons sorted so lower ones draw in front
  const sorted = [...pigeons].sort((a, b) => a.y - b.y);
  for (const p of pigeons) p.update(dt);
  for (const p of sorted) p.draw();

  // Sparkles / feathers
  sparkles = sparkles.filter(s => (s.life -= dt) > 0);
  for (const s of sparkles) {
    s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 130 * dt;
    ctx.globalAlpha = clamp(s.life, 0, 1);
    ctx.fillStyle = s.color;
    ctx.fillRect(s.x - 2, s.y - 2, 4, 4);
  }
  ctx.globalAlpha = 1;
}
requestAnimationFrame(frame);
