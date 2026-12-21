// Muziek voor Cursus Honorum: eigen composities, live gespeeld met Web Audio.
// Geen geluidsbestanden: de instrumenten worden hier zelf nagebootst.
//   lier (kithara)  – getokkelde snaar (Karplus-Strong), vooraf berekend per toon
//   aulos           – dubbele rietfluit: twee zaagtanden door een formantfilter, met vibrato en glijtonen
//   bourdon         – de lange grondtoon van de tweede aulospijp
//   tympanon        – lijsttrom: "dum" (laag, midden van het vel) en "tek" (rand)
//   sistrum         – rammelaar met metalen plaatjes
//   cornu           – gebogen bronzen hoorn voor de zegefanfare
// Elk stuk is een korte compositie in een oude modus (dorisch, mixolydisch, frygisch),
// met een vaste melodie en daarna een vrij spelende lier, zodat het niet eentonig rondjes draait.
//
// Gebruik: speel("kaart"), spanning(0..1), slot(true|false) en de knop in MuziekKnop.tsx.
// Geluidseffecten per moment kunnen later hier bij: zelfde context en instrumenten.

export type Stuk = "titel" | "kaart" | "forum" | "senaat" | "proces" | "stemming";

// ---------- instellingen (bewaard in localStorage) ----------
type Inst = { volume: number; uit: boolean };
const SLEUTEL = "cursus-honorum-muziek";
let inst: Inst = { volume: 0.55, uit: false };
try {
  const r = JSON.parse(localStorage.getItem(SLEUTEL) ?? "null");
  if (r && typeof r.volume === "number") inst = { volume: Math.min(1, Math.max(0, r.volume)), uit: !!r.uit };
} catch { /* geen opslag */ }
const luisteraars = new Set<() => void>();
export const instellingen = (): Inst => inst;
export function abonneer(f: () => void) { luisteraars.add(f); return () => { luisteraars.delete(f); }; }
function zet(n: Partial<Inst>) {
  inst = { ...inst, ...n };
  try { localStorage.setItem(SLEUTEL, JSON.stringify(inst)); } catch { /* geen opslag */ }
  if (master && ctx) master.gain.setTargetAtTime(niveau(), ctx.currentTime, 0.08);
  luisteraars.forEach((f) => f());
}
export const zetVolume = (v: number) => zet({ volume: v, uit: v <= 0 });
export const zetUit = (uit: boolean) => zet({ uit });
const niveau = () => (inst.uit ? 0 : inst.volume * inst.volume * 0.9);

// ---------- audiocontext: pas na het eerste klikken (regels van de browser) ----------
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let galm: ConvolverNode | null = null;
let ruis: AudioBuffer | null = null;
let gewekt = false;

function maakContext() {
  if (ctx) return;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  bouwKetting(ctx);
  document.addEventListener("visibilitychange", () => {
    if (!ctx) return;
    if (document.hidden) void ctx.suspend(); else void ctx.resume();
  });
}

// hoofdvolume, compressor, galm en ruis voor een (live of offline) context
function bouwKetting(c: BaseAudioContext) {
  master = c.createGain();
  master.gain.value = niveau();
  const comp = c.createDynamicsCompressor();
  comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.25;
  const hp = c.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 45;   // geen gerommel op kleine luidsprekers
  master.connect(hp).connect(comp).connect(c.destination);
  // galm van een stenen zaal: stereo-ruis die exponentieel uitsterft en dof wordt
  const sr = c.sampleRate, n = Math.floor(sr * 2.6);
  const ir = c.createBuffer(2, n, sr);
  for (let k = 0; k < 2; k++) {
    const d = ir.getChannelData(k); let lp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / n, a = 0.25 + 0.7 * t;          // hoe later, hoe doffer
      lp = lp + (1 - a) * ((Math.random() * 2 - 1) - lp);
      d[i] = lp * Math.pow(1 - t, 2.6) * (i < sr * 0.012 ? i / (sr * 0.012) : 1);
    }
  }
  galm = c.createConvolver(); galm.buffer = ir;
  const terug = c.createGain(); terug.gain.value = 0.55;
  galm.connect(terug).connect(master);
  ruis = c.createBuffer(1, sr, sr);
  const r = ruis.getChannelData(0);
  for (let i = 0; i < sr; i++) r[i] = Math.random() * 2 - 1;
}

function wek() {
  if (gewekt) return;
  gewekt = true;
  maakContext();
  if (!ctx) return;
  void ctx.resume();
  if (!klok) klok = setInterval(tik, 40);
  kies();
}
if (typeof window !== "undefined") {
  const eerste = () => { wek(); removeEventListener("pointerdown", eerste, true); removeEventListener("keydown", eerste, true); };
  addEventListener("pointerdown", eerste, true);
  addEventListener("keydown", eerste, true);
}

// ---------- toonhoogtes en modi ----------
const MODUS = {
  dorisch: [0, 2, 3, 5, 7, 9, 10],
  mixolydisch: [0, 2, 4, 5, 7, 9, 10],
  frygisch: [0, 1, 3, 5, 7, 8, 10],
  hijaz: [0, 1, 4, 5, 7, 8, 10],     // frygisch met grote terts: het Oosten op het Forum
} as const;
type Modus = readonly number[];
const toon = (grond: number, m: Modus, trap: number) => grond + m[((trap % 7) + 7) % 7] + 12 * Math.floor(trap / 7);
const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

// ---------- instrumenten ----------
type Bus = { droog: GainNode; nat: GainNode };

function maakBus(natNiveau = 0.35): Bus {
  const droog = ctx!.createGain(); droog.gain.value = 0; droog.connect(master!);
  const nat = ctx!.createGain(); nat.gain.value = natNiveau; droog.connect(nat).connect(galm!);
  return { droog, nat };
}

// Lier: Karplus-Strong. Toon wordt eenmalig berekend en daarna hergebruikt.
const snaren = new Map<string, { buf: AudioBuffer; rate: number }>();
function snaar(midi: number) {
  const m = Math.round(midi), sleutel = `${m}@${ctx!.sampleRate}`;
  let s = snaren.get(sleutel);
  if (s) return s;
  const sr = ctx!.sampleRate, f = hz(m), L = Math.max(2, Math.floor(sr / f));
  const duur = Math.min(3.2, 1.6 + 220 / f), n = Math.floor(sr * duur);
  const buf = ctx!.createBuffer(1, n, sr), out = buf.getChannelData(0);
  const ring = new Float32Array(L);
  let lp = 0;
  for (let i = 0; i < L; i++) { lp = lp * 0.45 + (Math.random() * 2 - 1) * 0.55; ring[i] = lp; }   // zachte aanslag met de vinger
  const p0 = sr / (L + 0.5), g = Math.pow(10, -3 / (duur * 1.15 * p0));
  let idx = 0;
  for (let i = 0; i < n; i++) {
    const a = ring[idx], b = ring[(idx + 1) % L];
    out[i] = a;
    ring[idx] = g * 0.5 * (a + b);
    idx = (idx + 1) % L;
  }
  for (let i = 0; i < 64 && i < n; i++) out[i] *= i / 64;
  s = { buf, rate: f / p0 };
  snaren.set(sleutel, s);
  return s;
}
function lier(bus: Bus, t: number, midi: number, vel = 0.5, pan = 0) {
  const s = snaar(midi);
  const src = ctx!.createBufferSource(); src.buffer = s.buf; src.playbackRate.value = s.rate;
  const body = ctx!.createBiquadFilter(); body.type = "peaking"; body.frequency.value = 380; body.Q.value = 1.2; body.gain.value = 4;
  const lp = ctx!.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 3600;
  const g = ctx!.createGain(); g.gain.value = vel * 0.7;
  const p = ctx!.createStereoPanner(); p.pan.value = pan;
  src.connect(body).connect(lp).connect(g).connect(p).connect(bus.droog);
  src.start(t);
}

// Aulos: één ademstroom per frase, met glijtonen tussen de noten en een tongstoot per noot.
type Noot = { t: number; d: number; m: number; orn?: boolean };
function aulos(bus: Bus, frase: Noot[], vel = 0.4, pan = 0.1) {
  if (!frase.length) return;
  const c = ctx!, start = frase[0].t - 0.05, eind = Math.max(...frase.map((n) => n.t + n.d)) + 0.4;
  const o1 = c.createOscillator(), o2 = c.createOscillator();
  o1.type = "sawtooth"; o2.type = "sawtooth"; o2.detune.value = 7;
  const vib = c.createOscillator(); vib.frequency.value = 5.3;
  const vd = c.createGain(); vd.gain.value = 0;
  vib.connect(vd); vd.connect(o1.frequency); vd.connect(o2.frequency);
  const f1 = c.createBiquadFilter(); f1.type = "lowpass"; f1.frequency.value = 2300; f1.Q.value = 0.7;
  const f2 = c.createBiquadFilter(); f2.type = "peaking"; f2.frequency.value = 1250; f2.Q.value = 1.6; f2.gain.value = 7;
  const f3 = c.createBiquadFilter(); f3.type = "highpass"; f3.frequency.value = 220;
  const g = c.createGain(); g.gain.value = 0;
  const p = c.createStereoPanner(); p.pan.value = pan;
  o1.connect(f1); o2.connect(f1); f1.connect(f2).connect(f3).connect(g).connect(p).connect(bus.droog);
  // adem: een beetje ruis door hetzelfde filter
  const adem = c.createBufferSource(); adem.buffer = ruis; adem.loop = true;
  const ag = c.createGain(); ag.gain.value = 0.025;
  const abp = c.createBiquadFilter(); abp.type = "bandpass"; abp.frequency.value = 1800; abp.Q.value = 0.8;
  adem.connect(abp).connect(ag).connect(g);
  const A = vel * 0.21;
  let vorig = -1;
  for (const n of frase) {
    const f = hz(n.m);
    if (n.orn) {   // voorslag: de toon erboven, heel kort
      const fo = hz(n.m + 2);
      o1.frequency.setValueAtTime(fo, n.t - 0.07); o2.frequency.setValueAtTime(fo, n.t - 0.07);
    }
    const glij = vorig > 0 && !n.orn ? 0.025 : 0.004;
    o1.frequency.setTargetAtTime(f, n.t, glij); o2.frequency.setTargetAtTime(f, n.t, glij);
    if (vorig < 0) { o1.frequency.setValueAtTime(f, start); o2.frequency.setValueAtTime(f, start); }
    // tongstoot en zwellen
    g.gain.setTargetAtTime(A * 0.55, n.t - 0.01, 0.008);
    g.gain.setTargetAtTime(A, n.t + 0.02, 0.05);
    g.gain.setTargetAtTime(A * 0.85, n.t + n.d * 0.6, 0.2);
    // vibrato groeit pas op langere noten
    vd.gain.setTargetAtTime(0, n.t, 0.02);
    if (n.d > 0.35) vd.gain.setTargetAtTime(f * 0.007, n.t + 0.18, 0.15);
    // rust na deze noot? dan adem halen
    const volgende = frase[frase.indexOf(n) + 1];
    if (!volgende || volgende.t > n.t + n.d + 0.05) g.gain.setTargetAtTime(0, n.t + n.d - 0.03, 0.06);
    vorig = f;
  }
  for (const o of [o1, o2, vib, adem]) { o.start(start); o.stop(eind); }
}

// Bourdon: lange, ademende grondtoon(en)
function bourdon(bus: Bus, t: number, dur: number, midis: number[], vel = 0.25) {
  const c = ctx!;
  const g = c.createGain(); g.gain.value = 0;
  const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 650; lp.Q.value = 0.5;
  g.connect(lp).connect(bus.droog);
  midis.forEach((m, i) => {
    const o = c.createOscillator(); o.type = i ? "triangle" : "sawtooth"; o.frequency.value = hz(m); o.detune.value = (i - 0.5) * 6;
    const og = c.createGain(); og.gain.value = i ? 0.8 : 0.5;
    o.connect(og).connect(g); o.start(t); o.stop(t + dur + 0.1);
  });
  const A = vel * 0.055;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(A, t + Math.min(0.9, dur * 0.3));
  g.gain.setValueAtTime(A, t + dur - Math.min(0.9, dur * 0.3));
  g.gain.linearRampToValueAtTime(0, t + dur);
}

function ruisBron(t: number, dur: number) {
  const s = ctx!.createBufferSource(); s.buffer = ruis; s.start(t, Math.random() * 0.8); s.stop(t + dur);
  return s;
}

// Tympanon
function dum(bus: Bus, t: number, vel = 0.7) {
  const c = ctx!;
  const o = c.createOscillator(); o.type = "sine";
  o.frequency.setValueAtTime(118, t); o.frequency.exponentialRampToValueAtTime(54, t + 0.2);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vel * 0.42, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.5);
  o.connect(g).connect(bus.droog); o.start(t); o.stop(t + 0.65);
  const n = ruisBron(t, 0.08), lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 500;
  const ng = c.createGain(); ng.gain.setValueAtTime(vel * 0.35, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
  n.connect(lp).connect(ng).connect(bus.droog);
}
function tek(bus: Bus, t: number, vel = 0.4, pan = -0.2) {
  const c = ctx!;
  const n = ruisBron(t, 0.1), bp = c.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 2400; bp.Q.value = 1.1;
  const g = c.createGain(); g.gain.setValueAtTime(vel * 0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
  const p = c.createStereoPanner(); p.pan.value = pan;
  n.connect(bp).connect(g).connect(p).connect(bus.droog);
  const o = c.createOscillator(); o.frequency.value = 410;
  const og = c.createGain(); og.gain.setValueAtTime(vel * 0.25, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
  o.connect(og).connect(p); o.start(t); o.stop(t + 0.06);
}
function sistrum(bus: Bus, t: number, vel = 0.25, pan = 0.35) {
  const c = ctx!;
  const hp = c.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 5500;
  const pk = c.createBiquadFilter(); pk.type = "peaking"; pk.frequency.value = 8200; pk.Q.value = 4; pk.gain.value = 9;
  const p = c.createStereoPanner(); p.pan.value = pan;
  hp.connect(pk).connect(p).connect(bus.droog);
  for (let k = 0; k < 3; k++) {
    const tk = t + k * 0.022, n = ruisBron(tk, 0.06);
    const g = c.createGain(); g.gain.setValueAtTime(vel * 0.35 * (1 - k * 0.3), tk); g.gain.exponentialRampToValueAtTime(0.001, tk + 0.05);
    n.connect(g).connect(hp);
  }
}

// Cornu: koperen hoorn, met een kleine opzwaai in toonhoogte
function cornu(bus: Bus, t: number, d: number, midi: number, vel = 0.5, pan = 0) {
  const c = ctx!, f = hz(midi);
  const o = c.createOscillator(), o2 = c.createOscillator(); o.type = "sawtooth"; o2.type = "sawtooth"; o2.detune.value = -5;
  o.frequency.setValueAtTime(f * 0.965, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.06);
  o2.frequency.setValueAtTime(f * 0.965, t); o2.frequency.exponentialRampToValueAtTime(f, t + 0.07);
  const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.Q.value = 1.4;
  lp.frequency.setValueAtTime(300, t); lp.frequency.linearRampToValueAtTime(2800, t + 0.06); lp.frequency.setTargetAtTime(1300, t + 0.1, 0.25);
  const g = c.createGain(); const A = vel * 0.16;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(A, t + 0.04); g.gain.setTargetAtTime(A * 0.75, t + 0.1, 0.2);
  g.gain.setValueAtTime(A * 0.75, t + d); g.gain.linearRampToValueAtTime(0, t + d + 0.12);
  const p = c.createStereoPanner(); p.pan.value = pan;
  o.connect(lp); o2.connect(lp); lp.connect(g).connect(p).connect(bus.droog);
  for (const x of [o, o2]) { x.start(t); x.stop(t + d + 0.15); }
}

// ---------- composities ----------
// Een melodie: [trap, tellen, voorslag?]; trap null = rust.
type M = [number | null, number, 1?][];
type Maat = { t: number; spb: number; nr: number; sp: number; rnd: () => number; bus: Bus };
type Comp = { tempo: (sp: number) => number; tellen: number; maat: (m: Maat) => void; galm?: number };

function speelMelodie(m: Maat, mel: M, grond: number, mod: Modus, vel: number, inst: "aulos" | "lier", oct = 0, pan = 0.1) {
  let b = 0; const frase: Noot[] = [];
  for (const [tr, d, o] of mel) {
    if (tr !== null) {
      const midi = toon(grond, mod, tr) + oct;
      const t = m.t + b * m.spb;
      if (inst === "aulos") frase.push({ t, d: d * m.spb, m: midi, orn: !!o });
      else lier(m.bus, t, midi, vel, pan);
    }
    b += d;
  }
  if (inst === "aulos") aulos(m.bus, frase, vel, pan);
}

// De lier speelt zelf: stapjes door de modus, met voorkeur voor akkoordtonen
function vrijeLier(m: Maat, stappen: number, stap: number, grond: number, mod: Modus, akk: number, laag: number, hoog: number, dicht: number, vel = 0.42) {
  let tr = akk + 7 + Math.floor(m.rnd() * 3) * 2;
  for (let k = 0; k < stappen; k++) {
    if (m.rnd() > dicht && k % 2 === 1) continue;
    const st = m.rnd() < 0.55 ? (m.rnd() < 0.5 ? -1 : 1) : (m.rnd() < 0.5 ? -2 : 2);
    tr = Math.min(hoog, Math.max(laag, tr + st));
    if (((tr - akk) % 7 + 7) % 7 % 2 === 1 && k % 2 === 0) tr += 1;   // op de tel: akkoordtoon
    lier(m.bus, m.t + k * stap + (m.rnd() - 0.5) * 0.012, toon(grond, mod, tr), vel * (k % 2 ? 0.75 : 1), 0.25);
  }
}

// TITEL – "Hymne van de Republiek", D dorisch, rustig en statig
const TITEL: Comp = (() => {
  const G = 50, MOD = MODUS.dorisch;
  const akk = [0, -1, 3, 0, 2, -1, 3, 4];
  const mel: M[] = [
    [[11, 1.5], [10, 0.5], [9, 1], [7, 1]],
    [[8, 1.5], [9, 0.5], [10, 1], [8, 1]],
    [[10, 1], [11, 1], [12, 1.5], [11, 0.5]],
    [[11, 1], [9, 1], [7, 2]],
    [[9, 1], [11, 1], [13, 2]],
    [[11, 1.5], [10, 0.5], [8, 2]],
    [[10, 1], [9, 1], [8, 1], [10, 1]],
    [[9, 1], [8, 3, 1]],
  ];
  return {
    tempo: () => 64, tellen: 4, galm: 0.45,
    maat(m) {
      const i = m.nr % 8, deel = Math.floor(m.nr / 8) % 3, r = akk[i];
      [0, 4, 7, 9, 11, 9, 7, 4].forEach((d, k) => lier(m.bus, m.t + k * m.spb * 0.5, toon(G, MOD, r - 7 + d), k ? 0.32 : 0.45, -0.25));
      if (i === 0) bourdon(m.bus, m.t, m.spb * 32, [G - 12, G - 5], 0.8);
      if (deel === 1) speelMelodie(m, mel[i], G, MOD, 0.5, "lier", 12, 0.3);
      else speelMelodie(m, mel[i], G, MOD, deel === 2 ? 0.45 : 0.38, "aulos");
      dum(m.bus, m.t, 0.3);
      if (i % 2 === 1) dum(m.bus, m.t + 2 * m.spb, 0.18);
      if (i === 7) tek(m.bus, m.t + 3.5 * m.spb, 0.15);
    },
  };
})();

// KAART – "Over de Via Appia", G mixolydisch in 6/8, een reislied
const KAART: Comp = (() => {
  const G = 43, MOD = MODUS.mixolydisch;
  const akk = [0, 0, 6, 6, 3, 3, 4, 0];
  const mel: M[] = [
    [[16, 2], [15, 1], [14, 3]],
    [[16, 1], [17, 1], [18, 1], [16, 3]],
    [[17, 2], [15, 1], [13, 3]],
    [[15, 1], [13, 1], [12, 1], [13, 3]],
    [[14, 2], [16, 1], [17, 3]],
    [[18, 1], [17, 1], [16, 1], [15, 3]],
    [[15, 2], [16, 1], [18, 3, 1]],
    [[16, 3], [14, 3]],
  ];
  return {
    tempo: () => 192, tellen: 6, galm: 0.3,   // tempo in achtsten
    maat(m) {
      const i = m.nr % 8, deel = Math.floor(m.nr / 8) % 2, r0 = akk[i], r = r0 > 3 ? r0 - 7 : r0;
      [0, 4, 7, 4, 9, 4].forEach((d, k) => lier(m.bus, m.t + k * m.spb, toon(G, MOD, r + 7 + d), k ? 0.3 : 0.42, -0.3));
      if (m.nr % 4 === 0) bourdon(m.bus, m.t, m.spb * 24, [G, G + 7], 0.7);
      if (deel === 0) speelMelodie(m, mel[i], G, MOD, 0.36, "aulos");
      else vrijeLier(m, 6, m.spb, G, MOD, r, 12, 21, 0.5, 0.36);   // vrij: de lier improviseert over hetzelfde akkoordschema
      dum(m.bus, m.t, 0.38);
      tek(m.bus, m.t + 3 * m.spb, 0.22);
      if (m.rnd() < 0.5) tek(m.bus, m.t + 5 * m.spb, 0.12);
      if (i === 7) { tek(m.bus, m.t + 4 * m.spb, 0.14); dum(m.bus, m.t + 5 * m.spb, 0.2); }
    },
  };
})();

// FORUM – "Markt en Rostra", E hijaz, levendig: de stad, handelaars uit het Oosten, redenaars
const FORUM: Comp = (() => {
  const G = 52, MOD = MODUS.hijaz;
  const A: M[] = [
    [[11, 1], [10, 0.5], [9, 0.5], [8, 1], [9, 1]],
    [[7, 3, 1], [null, 1]],
    [[8, 0.5], [9, 0.5], [10, 1], [11, 1], [12, 1]],
    [[11, 2, 1], [10, 1], [9, 1]],
    [[12, 1], [13, 1], [14, 1], [13, 0.5], [12, 0.5]],
    [[11, 1], [12, 0.5], [11, 0.5], [10, 2]],
    [[9, 1], [10, 1], [8, 1], [9, 1]],
    [[7, 4, 1]],
  ];
  const bas = [0, 0, 1, 0, -1, -1, 0, 0];
  return {
    tempo: () => 104, tellen: 4, galm: 0.22,
    maat(m) {
      const i = m.nr % 8, deel = Math.floor(m.nr / 8) % 3, h = m.spb * 0.5;
      const verschuif = i >= 4 && i < 6 ? 3 : 0;   // in maat 5-6 schuift de bas naar A
      bas.forEach((d, k) => lier(m.bus, m.t + k * h, toon(G, MOD, d - 7 + verschuif), k % 2 ? 0.25 : 0.38, -0.35));
      // maqsum: dum tek . tek dum . tek .
      dum(m.bus, m.t, 0.5); tek(m.bus, m.t + h, 0.3); tek(m.bus, m.t + 3 * h, 0.3); dum(m.bus, m.t + 4 * h, 0.42); tek(m.bus, m.t + 6 * h, 0.3);
      if (i === 7) { tek(m.bus, m.t + 6.5 * h, 0.2); tek(m.bus, m.t + 7 * h, 0.25); tek(m.bus, m.t + 7.5 * h, 0.3); }
      sistrum(m.bus, m.t + 2 * h, 0.2); sistrum(m.bus, m.t + 6 * h, 0.16);
      if (deel === 0) speelMelodie(m, A[i], G, MOD, 0.38, "aulos");
      else if (deel === 1) speelMelodie(m, A[i], G, MOD, 0.4, "lier", 12, 0.3);
      else {
        vrijeLier(m, 8, h, G, MOD, verschuif, 7, 15, 0.65, 0.38);
        if (i % 4 === 3) speelMelodie(m, A[7], G, MOD, 0.3, "aulos", -12);
      }
    },
  };
})();

// SENAAT – "De Curia", A frygisch, laag en gespannen. Spanning (0-1) maakt het voller en sneller.
function senaatAchtig(G: number, basis: number, metSistrum: boolean): Comp {
  const MOD = MODUS.frygisch;
  const mel: M[] = [
    [[11, 2], [12, 1], [11, 1]],
    [[10, 2], [9, 2]],
    [[8, 1], [9, 1], [10, 1], [8, 1]],
    [[7, 4]],
    [[14, 2], [15, 1, 1], [14, 1]],
    [[13, 1], [12, 1], [11, 2]],
    [[12, 1], [11, 1], [10, 1], [9, 1]],
    [[8, 2], [7, 2]],
  ];
  const ost = [0, 1, 0, -2];
  return {
    tempo: (sp) => basis + 16 * sp, tellen: 4, galm: 0.4,
    maat(m) {
      const i = m.nr % 8, sp = m.sp, s = m.spb;
      if (m.nr % 2 === 0) bourdon(m.bus, m.t, s * 8, [G - 12, G - 5], 0.9 + sp * 0.4);
      ost.forEach((d, k) => {
        const tr = d + (i >= 4 && i < 6 ? 1 : 0);
        lier(m.bus, m.t + k * s, toon(G, MOD, tr), 0.4, -0.3);
        if (sp > 0.45) lier(m.bus, m.t + (k + 0.5) * s, toon(G, MOD, tr + (k % 2 ? 4 : 7)), 0.22, 0.3);
      });
      // hartslag
      dum(m.bus, m.t, 0.55 + sp * 0.2); dum(m.bus, m.t + 0.32 * s, 0.3 + sp * 0.15);
      if (sp > 0.3) { tek(m.bus, m.t + 2 * s, 0.22); tek(m.bus, m.t + 3 * s, 0.18); }
      if (sp > 0.6) { dum(m.bus, m.t + 2 * s, 0.35); for (let k = 0; k < 8; k++) if (k % 4) tek(m.bus, m.t + k * s * 0.5, 0.08 + sp * 0.1, 0.3); }
      if (metSistrum) sistrum(m.bus, m.t + 1.5 * s, 0.12);
      if (Math.floor(m.nr / 8) % 2 === 0 || sp > 0.5) speelMelodie(m, mel[i], G, MOD, 0.3 + sp * 0.12, "aulos");
    },
  };
}
const SENAAT = senaatAchtig(45, 64, false);
const PROCES = senaatAchtig(50, 74, true);

// STEMMING – de telling: roffel die aanzwelt, de lier klimt steeds een trap
const STEMMING: Comp = {
  tempo: () => 92, tellen: 4, galm: 0.4,
  maat(m) {
    const G = 45, MOD = MODUS.frygisch, i = m.nr % 4, s = m.spb;
    if (i === 0) bourdon(m.bus, m.t, s * 16, [G - 12, G - 5], 1.2);
    for (let k = 0; k < 8; k++) lier(m.bus, m.t + k * s * 0.5, toon(G, MOD, 7 + i + (k % 2 ? 4 : 0)), 0.22 + k * 0.03, k % 2 ? 0.3 : -0.3);
    dum(m.bus, m.t, 0.6);
    for (let k = 0; k < 16; k++) tek(m.bus, m.t + k * s * 0.25, 0.05 + (k / 16) * 0.14 + i * 0.04, k % 2 ? 0.25 : -0.25);
  },
};

const STUKKEN: Record<Stuk, Comp> = { titel: TITEL, kaart: KAART, forum: FORUM, senaat: SENAAT, proces: PROCES, stemming: STEMMING };

// ---------- de speler: kiest het stuk, plant maten vooruit en laat stukken in elkaar overvloeien ----------
type Loopt = { stuk: Stuk; comp: Comp; bus: Bus; volgende: number; nr: number; rnd: () => number };
let loopt: Loopt | null = null;
let klok: ReturnType<typeof setInterval> | null = null;
let gewenst: Stuk | null = null;
let sp = 0;
let stilTot = 0;   // tijdens een slotstuk zwijgt de gewone muziek even

function zaad(n: number) { let s = n >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 10000) / 10000; }; }

function kies() {
  if (!ctx || !master) return;
  if (loopt?.stuk === gewenst) return;
  const nu = ctx.currentTime;
  if (loopt) {
    const oud = loopt.bus;
    oud.droog.gain.cancelScheduledValues(nu);
    oud.droog.gain.setTargetAtTime(0, nu, 0.6);
    setTimeout(() => { oud.droog.disconnect(); oud.nat.disconnect(); }, 5000);
    loopt = null;
  }
  if (!gewenst) return;
  const comp = STUKKEN[gewenst];
  const bus = maakBus(comp.galm ?? 0.35);
  const start = Math.max(nu + 0.15, stilTot);
  bus.droog.gain.setValueAtTime(0, nu);
  bus.droog.gain.setTargetAtTime(1, start, 0.5);
  loopt = { stuk: gewenst, comp, bus, volgende: start, nr: 0, rnd: zaad((Math.random() * 1e9) | 0) };
}

function tik() {
  if (!ctx || !loopt || ctx.state !== "running") return;
  const horizon = ctx.currentTime + 0.35;
  while (loopt.volgende < horizon) {
    const L = loopt, spb = 60 / L.comp.tempo(sp);
    if (L.volgende >= stilTot - 0.01) {
      const m: Maat = { t: L.volgende, spb, nr: L.nr, sp, rnd: L.rnd, bus: L.bus };
      try { L.comp.maat(m); } catch (e) { console.warn("muziek", e); }
      L.nr++;
    }
    L.volgende += spb * L.comp.tellen;
    if (L.volgende < ctx.currentTime) L.volgende = ctx.currentTime + 0.05;   // na een pauze niet inhalen
  }
}

// ---------- wie mag kiezen: het laatst geopende scherm wint ----------
const claims: { id: number; stuk: Stuk | null }[] = [];
let claimNr = 0;
function herbereken() {
  const top = [...claims].reverse().find((c) => c.stuk !== null);
  const g = top?.stuk ?? null;
  if (g !== gewenst) { gewenst = g; if (gewekt) kies(); }
}
export function claim(stuk: Stuk | null) {
  const c = { id: ++claimNr, stuk };
  claims.push(c); herbereken();
  return {
    zet(s: Stuk | null) { if (c.stuk !== s) { c.stuk = s; herbereken(); } },
    los() { const i = claims.indexOf(c); if (i >= 0) claims.splice(i, 1); herbereken(); },
  };
}

export function spanning(x: number) { sp = Math.max(0, Math.min(1, x)); }

// ---------- slotstukken: zege of nederlaag ----------
export function slot(won: boolean) {
  if (!ctx || !master || !galm) return;
  const nu = ctx.currentTime + 0.08, bus = maakBus(0.45);
  bus.droog.gain.value = 1;
  setTimeout(() => { bus.droog.disconnect(); bus.nat.disconnect(); }, 12000);
  let lengte: number;
  if (won) {
    // Fanfare op cornua, D mixolydisch, met roffel en een volle lierslag
    const t = nu, s = 0.5;
    for (let k = 0; k < 6; k++) tek(bus, t + k * 0.12, 0.15 + k * 0.05, k % 2 ? 0.3 : -0.3);
    const v1: [number, number, number][] = [[0.75, 0.6, 62], [1.5, 0.28, 66], [1.8, 0.28, 69], [2.1, 1.9, 74]];
    const v2: [number, number, number][] = [[0.75, 0.6, 57], [1.5, 0.28, 62], [1.8, 0.28, 64], [2.1, 1.9, 69]];
    const v3: [number, number, number][] = [[0.75, 0.6, 50], [2.1, 1.9, 50]];
    for (const [a, d, m] of v1) cornu(bus, t + a * s * 2, d * s * 2, m, 0.6, 0.15);
    for (const [a, d, m] of v2) cornu(bus, t + a * s * 2, d * s * 2, m, 0.45, -0.2);
    for (const [a, d, m] of v3) cornu(bus, t + a * s * 2, d * s * 2, m, 0.5, 0);
    dum(bus, t + 1.5, 0.8); dum(bus, t + 4.2, 0.9); tek(bus, t + 4.45, 0.4); dum(bus, t + 4.7, 0.5);
    [50, 57, 62, 66, 69, 74].forEach((m, k) => lier(bus, t + 4.2 + k * 0.03, m, 0.55, k / 6 - 0.4));
    for (let k = 0; k < 6; k++) sistrum(bus, t + 4.2 + k * 0.25, 0.25 - k * 0.03);
    lengte = 7;
  } else {
    // Klaagzang op de aulos, A frygisch, over een lage bourdon
    const t = nu;
    bourdon(bus, t, 6.5, [33, 40], 1.4);
    dum(bus, t + 0.1, 0.6);
    aulos(bus, [
      { t: t + 0.4, d: 0.75, m: 64 }, { t: t + 1.15, d: 0.45, m: 62 }, { t: t + 1.6, d: 0.75, m: 60, orn: true },
      { t: t + 2.35, d: 0.6, m: 58 }, { t: t + 2.95, d: 2.4, m: 57 },
    ], 0.45, 0);
    dum(bus, t + 2.95, 0.45);
    lier(bus, t + 2.95, 45, 0.5, -0.3); lier(bus, t + 3.0, 52, 0.4, 0.2); lier(bus, t + 3.05, 57, 0.35, 0.4);
    lengte = 6;
  }
  // de gewone muziek zwijgt even en komt daarna zacht terug
  stilTot = nu + lengte;
  if (loopt) {
    const g = loopt.bus.droog.gain;
    g.cancelScheduledValues(ctx.currentTime);
    g.setTargetAtTime(0, ctx.currentTime, 0.25);
    g.setTargetAtTime(1, stilTot, 1.2);
    loopt.volgende = Math.max(loopt.volgende, stilTot);
  }
}

// ---------- geluidseffecten bij kaartmomenten: zelfde context, galm en instrumenten, volgen dezelfde instelling ----------
export type Effect =
  | "kaartZaal" | "kaartGang" | "groepOp" | "groepNeer" | "raak" | "toezegging"
  | "applaus" | "gerucht" | "meerderheid" | "kwijt" | "verijdeld" | "laatste" | "schandaal"
  | "telJa" | "telNee" | "telNeutraal" | "tegenstander" | "tromgeroffel" | "hartslag" | "uitslagJa" | "uitslagNee";

export function effect(naam: Effect) {
  if (!ctx || !master || !galm || !gewekt) return;
  const nu = ctx.currentTime + 0.02, bus = maakBus(0.3);
  bus.droog.gain.value = 1;
  setTimeout(() => { bus.droog.disconnect(); bus.nat.disconnect(); }, 5000);
  const t = nu;
  switch (naam) {
    case "kaartZaal": tek(bus, t, 0.35, -0.1); lier(bus, t + 0.35, 69, 0.3, 0.1); break;          // kaart op tafel: tik en lierslag
    case "kaartGang": tek(bus, t, 0.3, 0.3); tek(bus, t + 0.07, 0.2, 0.35); lier(bus, t + 0.3, 62, 0.28, 0.3); break;  // fluisterend in de wandelgang
    case "groepOp": lier(bus, t, 64, 0.4, -0.2); lier(bus, t + 0.09, 69, 0.4, 0); lier(bus, t + 0.18, 73, 0.35, 0.2); break;
    case "groepNeer": lier(bus, t, 69, 0.4, 0.2); lier(bus, t + 0.1, 64, 0.38, 0); lier(bus, t + 0.2, 58, 0.35, -0.2); break;
    case "raak": dum(bus, t, 0.5); [64, 69, 73, 76].forEach((m, k) => lier(bus, t + 0.05 + k * 0.05, m, 0.45, k / 3 - 0.5)); sistrum(bus, t + 0.2, 0.3); break;
    case "toezegging": dum(bus, t, 0.35); lier(bus, t + 0.05, 57, 0.35, 0); lier(bus, t + 0.05, 64, 0.3, 0.1); break;
    case "applaus":
      // klappende handen: veel korte ruisstoten die aanzwellen en uitsterven
      for (let k = 0; k < 46; k++) { const tk = t + Math.pow(k / 46, 0.8) * 1.6 + Math.random() * 0.03; tek(bus, tk, 0.18 * Math.sin(Math.PI * Math.min(1, 0.15 + k / 46)) + 0.04, Math.random() * 1.6 - 0.8); }
      sistrum(bus, t + 0.1, 0.2); break;
    case "gerucht": for (let k = 0; k < 7; k++) sistrum(bus, t + k * 0.11 + Math.random() * 0.04, 0.12, Math.random() * 1.4 - 0.7); bourdon(bus, t, 1.4, [45], 0.3); break;
    case "meerderheid": cornu(bus, t, 0.35, 62, 0.5, 0); cornu(bus, t + 0.4, 0.9, 69, 0.55, 0.1); dum(bus, t + 0.4, 0.6); break;
    case "kwijt": cornu(bus, t, 0.4, 62, 0.4, 0); cornu(bus, t + 0.45, 0.9, 55, 0.4, -0.1); break;
    case "verijdeld": tek(bus, t, 0.6, 0); dum(bus, t + 0.1, 0.6); lier(bus, t + 0.12, 74, 0.5, 0.2); lier(bus, t + 0.2, 81, 0.35, -0.2); break;
    case "laatste": dum(bus, t, 0.8); dum(bus, t + 0.55, 0.8); dum(bus, t + 1.1, 0.9); bourdon(bus, t, 2.2, [38, 45], 0.5); break;
    case "schandaal": dum(bus, t, 0.8); bourdon(bus, t, 1.2, [40, 41], 0.5); sistrum(bus, t + 0.05, 0.25); break;   // schurende kleine secunde
    case "telJa": lier(bus, t, 69, 0.45, -0.3); break;
    case "telNee": lier(bus, t, 55, 0.5, 0.3); dum(bus, t, 0.25); break;
    case "telNeutraal": tek(bus, t, 0.35, 0); break;
    case "tegenstander": dum(bus, t, 0.5); tek(bus, t + 0.12, 0.35, 0.2); break;
    case "tromgeroffel": for (let k = 0; k < 14; k++) { dum(bus, t + k * 0.09, 0.25 + k * 0.04); if (k % 2) tek(bus, t + k * 0.09 + 0.04, 0.2, (k % 4) / 2 - 0.5); } dum(bus, t + 1.35, 0.95); break;
    case "hartslag": dum(bus, t, 0.7); dum(bus, t + 0.38, 0.5); bourdon(bus, t, 1.6, [36], 0.3); break;
    case "uitslagJa": cornu(bus, t, 0.35, 62, 0.5, 0); cornu(bus, t + 0.4, 0.9, 69, 0.55, 0.1); dum(bus, t + 0.4, 0.8); [64, 69, 73, 76, 81].forEach((m, k) => lier(bus, t + 0.5 + k * 0.08, m, 0.5, k / 3 - 0.6)); break;
    case "uitslagNee": dum(bus, t, 0.9); cornu(bus, t + 0.1, 1.1, 55, 0.4, -0.1); bourdon(bus, t, 2.2, [38, 41], 0.45); break;
  }
}

// ---------- opname: speelt een stuk offline af naar een AudioBuffer (voor tests en om te beluisteren) ----------
export async function opname(stuk: Stuk | "zege" | "nederlaag", sec: number, spn = 0): Promise<AudioBuffer> {
  const bewaard = { ctx, master, galm, ruis, loopt, stilTot, sp, inst };
  const off = new OfflineAudioContext(2, Math.floor(44100 * sec), 44100);
  try {
    ctx = off as unknown as AudioContext; loopt = null; stilTot = 0; sp = spn; inst = { volume: 1, uit: false };
    bouwKetting(off);
    if (stuk === "zege" || stuk === "nederlaag") slot(stuk === "zege");
    else {
      const comp = STUKKEN[stuk], bus = maakBus(comp.galm ?? 0.35), rnd = zaad(12345);
      bus.droog.gain.value = 1;
      for (let t = 0.05, nr = 0; t < sec; nr++) {
        const spb = 60 / comp.tempo(sp);
        comp.maat({ t, spb, nr, sp, rnd, bus });
        t += spb * comp.tellen;
      }
    }
    return await off.startRendering();
  } finally {
    ({ ctx, master, galm, ruis, loopt, stilTot, sp, inst } = bewaard);
  }
}
