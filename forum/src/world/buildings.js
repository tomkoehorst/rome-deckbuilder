// Gebouwen van het Forum Romanum zoals ze er in 14 n.Chr. bij stonden.
// Elk gebouw wordt in een lokaal frame gebouwd: oorsprong = midden van de layout-rechthoek,
// voorgevel kijkt naar lokaal +Z, y = 0 is de grond ter plaatse.
//
// Bronnen voor maten en vorm: Vitruvius III-IV; Richardson, A New Topographical Dictionary (1992);
// Claridge, Rome: An Oxford Archaeological Guide (2010); Coarelli, Rome and Environs (2007);
// Digital Augustan Rome (Gorski & Packer). Waar gegevens ontbreken is gekozen voor de gangbare reconstructie.

import * as THREE from 'three/webgpu';
import { Builder, T, boxB, boxM, lathe, arcadeWall, archSoffit, slab, profileExtrude } from './builder.js';
import { ORDER, column, entablature, entablatureHeights, podium, stairs, pedimentAndRoof, statueProto, pedestal, cached, merge, columnCapital } from './arch.js';
import { inscription, paintedFrieze } from '../render/textures.js';

// ---------- hulpfuncties ----------

function inscMat(mats, key, text, widthM, heightM, opts = {}) {
  const k = 'insc:' + key;
  if (!mats.cache.has(k)) {
    const map = inscription(text, { widthM, heightM, ...opts });
    mats.set(k, new THREE.MeshStandardMaterial({ map, roughness: 0.45, metalness: 0.0 }));
  }
  return k;
}
function friezeMat(mats, key, opts) {
  const k = 'frieze:' + key;
  if (!mats.cache.has(k)) {
    const map = paintedFrieze(opts);
    map.repeat.set(opts.repeat || 8, 1);
    mats.set(k, new THREE.MeshStandardMaterial({ map, roughness: 0.7 }));
  }
  return k;
}

// Zadeldak zonder fronton-sculptuur (voor basilica's en zalen). Nok langs lokale X.
function gableRoof(b, W, L, y0, { pitch = 0.22, mat = 'roof', gable = 'marble', overhang = 0.6 } = {}) {
  const hw = L / 2 + overhang;
  const ridge = (L / 2) * pitch * 2 * 0.5;
  const ang = Math.atan2(ridge, L / 2);
  const slope = Math.hypot(hw, hw * Math.tan(ang));
  for (const sz of [-1, 1]) {
    const g = boxM(W + overhang * 2, 0.25, slope);
    g.rotateX(sz * ang);
    g.translate(0, y0 + ridge / 2 - (overhang * Math.tan(ang)) / 2 + 0.12, sz * hw / 2);
    b.add(mat, g);
  }
  // topgevels
  for (const sx of [-1, 1]) {
    const tri = slab([[-L / 2, 0], [L / 2, 0], [0, ridge]], 0.5);
    tri.rotateY(Math.PI / 2);
    b.add(gable, tri, T(sx * (W / 2 - 0.25), y0, 0));
  }
  return y0 + ridge;
}

// Lessenaarsdak (lean-to) tussen twee hoogtes over breedte `span`, lengte L langs X; laag aan +Z-kant.
function leanTo(b, L, span, yLow, yHigh, mat = 'roof') {
  const ang = Math.atan2(yHigh - yLow, span);
  const len = Math.hypot(span, yHigh - yLow) + 0.6;
  const g = boxM(L, 0.22, len);
  g.rotateX(ang);
  g.translate(0, (yLow + yHigh) / 2 + 0.1, 0);
  b.add(mat, g);
}

// Scheepssnavel (rostrum) van brons: ram met drie vinnen.
function rostrumProto() {
  return cached('rostrum', () => {
    const parts = [];
    const ram = new THREE.ConeGeometry(0.35, 1.6, 8); ram.rotateX(Math.PI / 2); ram.translate(0, 0, 0.8); parts.push(ram);
    for (const y of [-0.22, 0, 0.22]) { const fin = boxM(0.9, 0.06, 1.3); fin.translate(0, y, 0.55); parts.push(fin); }
    const head = boxB(0.7, 0.6, 0.25); head.translate(0, -0.3, 0); parts.push(head);
    return merge(parts);
  });
}

// Bronzen deur met panelen en marmeren omlijsting, in vlak z=0, buitenkant +Z.
function door(b, w, h, { frame = 'marble', leaf = 'bronze', open = 0 } = {}) {
  const f = Math.max(0.35, w * 0.12);
  b.add(frame, boxB(f, h + f, 0.5), T(-w / 2 - f / 2, 0, 0.1));
  b.add(frame, boxB(f, h + f, 0.5), T(w / 2 + f / 2, 0, 0.1));
  b.add(frame, boxB(w + 2 * f + 0.6, f * 1.1, 0.7), T(0, h, 0.12));
  // twee deurvleugels met panelen
  for (const sx of [-1, 1]) {
    b.add(leaf, boxB(w / 2, h, 0.12), T(sx * w / 4, 0, -0.15));
    for (let r = 0; r < 4; r++) b.add(leaf, boxB(w / 2 * 0.7, h / 4 * 0.7, 0.05), T(sx * w / 4, (r + 0.15) * h / 4, -0.07));
    const stud = cached('door_stud', () => new THREE.SphereGeometry(0.05, 6, 4));
    for (let r = 0; r <= 4; r++) for (let c = 0; c < 4; c++) b.addInstance(stud, 'gilded', T(sx * (w / 4 - w * 0.17 + (c / 3) * w * 0.34), (r / 4) * h * 0.96 + 0.05, -0.08));
  }
}

// ---------- tempel ----------
// spec: { w, d, P, order, n (zuilen voor), ic (tussenruimte in D), peripteral, sinePostico,
//         pronaos (rijen), pronaosFull, front: 'stairs'|'rostra'|'tribunal', inscription, friezePaint,
//         roofMat, cellaMat, tympanum, shaftMat }
export function temple(b, mats, s) {
  const O = ORDER[s.order];
  const m = 0.45;
  const P = s.P;
  let zFront = s.d / 2;
  // voorzijde: trap of platform
  if (s.front === 'rostra' || s.front === 'tribunal') {
    const pd = s.platformDepth || 7, hp = s.platformH || P * 0.62;
    const zp0 = s.d / 2 - pd;
    const nr = s.front === 'rostra' ? 3.4 : 0;
    // platform in drie delen rond de nis
    b.push(T(0, 0, 0));
    if (nr) {
      b.add('marbleAshlar', boxB(s.w, hp, pd - nr), T(0, 0, zp0 + (pd - nr) / 2));
      for (const sx of [-1, 1]) {
        const ww = s.w / 2 - nr;
        b.add('marbleAshlar', boxB(ww, hp, nr), T(sx * (nr + ww / 2), 0, s.d / 2 - nr / 2));
        // bronzen scheepssnavels van Actium op de voorkant
        for (let i = 0; i < 3; i++) b.addInstance(rostrumProto(), 'bronze', T(sx * (nr + 1 + i * (ww - 2) / 2), hp * 0.55, s.d / 2));
      }
      // halfronde nis met het altaar op de plek van Caesars lijkverbranding
      const niche = new THREE.CylinderGeometry(nr, nr, hp, 24, 1, true, Math.PI / 2, Math.PI);
      b.add('nicheWall', niche, T(0, hp / 2, s.d / 2));
      b.add('marble', boxB(nr * 2, 0.08, nr), T(0, 0, s.d / 2 - nr / 2));
      b.add('marble', lathe([[0.001, 0], [0.9, 0], [0.9, 0.2], [0.75, 0.3], [0.75, 1.0], [0.9, 1.1], [0.9, 1.25], [0.001, 1.25]], 24), T(0, 0, s.d / 2 - nr * 0.55));
    } else {
      b.add('marbleAshlar', boxB(s.w, hp, pd), T(0, 0, zp0 + pd / 2));
    }
    // kroonlijst van het platform
    b.add('marble', boxB(s.w + 0.4, 0.35, pd + 0.2), T(0, hp - 0.35, zp0 + pd / 2));
    // zijtrappen naar het platform
    for (const sx of [-1, 1]) { b.push(T(sx * s.w / 2, 0, zp0 + pd / 2, sx * Math.PI / 2)); stairs(b, pd - 1.2, hp, hp * 1.2); b.pop(); }
    // trap van platform naar podium
    const sd2 = (P - hp) * 1.2;
    b.push(T(0, hp, zp0)); stairs(b, s.w * 0.55, P - hp, sd2); b.pop();
    zFront = zp0 - sd2;
  } else {
    const sd = P * 1.15;
    const sw = s.w - 2 * Math.max(1.2, s.w * 0.08);
    b.push(T(0, 0, s.d / 2)); stairs(b, sw, P, sd); b.pop();
    // wangen naast de trap (voortzetting van het podium)
    const cheek = (s.w - sw) / 2;
    for (const sx of [-1, 1]) b.add('marbleAshlar', boxB(cheek, P, sd), T(sx * (sw / 2 + cheek / 2), 0, s.d / 2 - sd / 2));
    zFront = s.d / 2 - sd;
  }
  const zBack = -s.d / 2;
  const dp = zFront - zBack;
  b.push(T(0, 0, (zFront + zBack) / 2)); podium(b, s.w, dp, P, { mat: 'marble' }); b.pop();
  // aerarium-deur in het podium (Saturnus)
  if (s.aerarium) { b.push(T(-s.w / 2 + 0.01, 0, zFront - 4, -Math.PI / 2)); door(b, 1.6, 2.6, { leaf: 'darkBronze' }); b.pop(); }

  // zuilen
  const n = s.n, ic = s.ic || 1.5;
  const cw = s.w - 2 * m;
  const D = cw / (n + (n - 1) * ic);
  const sp = D * (1 + ic);
  const ax = cw / 2 - D / 2;
  const H = O.h * D;
  const zf = zFront - m - D / 2;
  const zbAxis = zBack + m + D / 2;
  const y0 = P;
  const cols = [];
  for (let i = 0; i < n; i++) cols.push([-ax + i * sp, zf]);
  const pr = s.pronaos ?? (s.peripteral ? 0 : 2);
  for (let r = 1; r <= pr; r++) {
    if (s.pronaosFull) for (let i = 0; i < n; i++) cols.push([-ax + i * sp, zf - r * sp]);
    else { cols.push([-ax, zf - r * sp]); cols.push([ax, zf - r * sp]); }
  }
  let cellaFront = zf - pr * sp - D / 2 - 0.3;
  let cellaHalf = ax;
  if (s.peripteral) {
    const nf = Math.max(2, Math.round((zf - zbAxis) / sp) + 1);
    const spz = (zf - zbAxis) / (nf - 1);
    for (let j = 1 + pr; j < nf; j++) { cols.push([-ax, zf - j * spz]); cols.push([ax, zf - j * spz]); }
    if (!s.sinePostico) for (let i = 1; i < n - 1; i++) cols.push([-ax + i * sp, zbAxis]);
    cellaHalf = ax - sp * (s.sinePostico ? 1 : 1);
    if (!pr) cellaFront = zf - spz * (s.pronaosDepth || 2) - D / 2;
  }
  for (const [x, z] of cols) column(b, x, y0, z, D, s.order, H, { shaftMat: s.shaftMat });

  // cella
  const tw = Math.max(0.9, D * 0.85);
  const cellaBack = s.peripteral && !s.sinePostico ? zbAxis + sp * 0.9 : zBack + m + tw / 2;
  const cellaLen = cellaFront - cellaBack;
  const cm = s.cellaMat || 'marbleAshlar';
  for (const sx of [-1, 1]) b.add(cm, boxB(tw, H, cellaLen + tw), T(sx * cellaHalf, y0, (cellaFront + cellaBack) / 2));
  b.add(cm, boxB(cellaHalf * 2 + tw, H, tw), T(0, y0, cellaBack));
  const dw = Math.min(cellaHalf * 0.55, 4.5), dh = Math.min(H * 0.66, dw * 2.4);
  const sideW = cellaHalf - dw / 2 - 0.4;
  for (const sx of [-1, 1]) b.add(cm, boxB(sideW + tw / 2, H, tw), T(sx * (dw / 2 + 0.4 + (sideW + tw / 2) / 2), y0, cellaFront));
  b.add(cm, boxB(dw + 0.8, H - dh - 0.6, tw), T(0, y0 + dh + 0.6, cellaFront));
  b.push(T(0, y0, cellaFront + tw / 2)); door(b, dw, dh); b.pop();
  b.add('interiorDark', boxB(cellaHalf * 2, 0.05, cellaLen), T(0, y0, (cellaFront + cellaBack) / 2));

  // hoofdgestel
  const E = entablatureHeights(D, s.order);
  const yE = y0 + H;
  const zFF = zf + 0.42 * D;
  const zBF = s.peripteral && !s.sinePostico ? zbAxis - 0.42 * D : cellaBack - tw / 2;
  const xF = ax + 0.42 * D;
  const Lf = 2 * xF;
  const ins = s.inscription ? inscMat(mats, s.id, s.inscription, Lf * 0.92, E.frieze * 0.95) : null;
  const paint = s.friezePaint ? friezeMat(mats, s.id, s.friezePaint) : null;
  b.push(T(0, yE, zFF)); entablature(b, Lf + 1.7 * D, D, s.order, { friezeMat: ins || paint }); b.pop();
  b.push(T(0, yE, zBF, Math.PI)); entablature(b, Lf + 1.7 * D, D, s.order, { friezeMat: paint }); b.pop();
  for (const sx of [-1, 1]) { b.push(T(sx * xF, yE, (zFF + zBF) / 2, sx * Math.PI / 2)); entablature(b, zFF - zBF, D, s.order, { friezeMat: paint }); b.pop(); }
  // plafond van de zuilenhal (cassetten)
  b.add('coffers', boxB(Lf - 0.2, 0.3, zFF - zBF - 0.2), T(0, yE + E.arch * 0.7, (zFF + zBF) / 2));
  // vulling onder het dak
  b.add('marble', boxB(Lf, E.total * 0.6, zFF - zBF), T(0, yE + E.arch, (zFF + zBF) / 2));
  // fronton en dak
  b.push(T(0, 0, zFF));
  const top = pedimentAndRoof(b, Lf, zFF - zBF, D, s.order, yE + E.total - E.cornice * 0.28, {
    roofMat: s.roofMat || 'roof', tympanumMat: s.tympanum || 'paintBlue', statues: s.pedimentStatues ?? 7, back: true,
  });
  b.pop();
  if (s.quadriga) b.addInstance(statueProto('quadriga'), 'gilded', T(0, top - 0.2, zFF - 1.5, Math.PI / 2, 0, 0, D * 1.6));
  return { D, H, top, zFront };
}

// ---------- tholos (Aedes Vestae) ----------
export function tholos(b, mats, s) {
  const R = s.r, P = s.P, n = s.n || 20, order = 'corinthian';
  // rond podium met profiel
  const pod = [[0.001, 0], [R + 0.3, 0], [R + 0.3, 0.3], [R + 0.1, 0.5], [R, 0.6], [R, P - 0.4], [R + 0.2, P - 0.3], [R + 0.25, P], [0.001, P]];
  b.add('marble', lathe(pod, 48));
  b.push(T(0, 0, R)); stairs(b, 3.2, P, P * 1.2); b.pop();
  const rc = R - 0.6;
  const D = (2 * Math.PI * rc) / n / 2.6;
  const H = ORDER[order].h * D;
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; column(b, Math.sin(a) * rc, P, Math.cos(a) * rc, D, order, H, { ry: a }); }
  // ronde cella
  const ri = rc - 1.6;
  const cel = new THREE.CylinderGeometry(ri, ri, H, 40, 1, true);
  b.add('marbleAshlar', cel, T(0, P + H / 2, 0));
  const inner = new THREE.CylinderGeometry(ri - 0.6, ri - 0.6, H, 40, 1, true); inner.scale(-1, 1, 1);
  b.add('interiorDark', inner, T(0, P + H / 2, 0));
  b.push(T(0, P, ri + 0.05)); door(b, 1.8, 4); b.pop();
  // rond hoofdgestel: het profiel gedraaid rond de as
  const prof = [[rc - 0.5 * D, 0], ...[[0, 0], [0, 0.3], [0.05, 0.62], [0.08, 0.72], [0.02, 0.73], [0.02, 1.4], [0.3, 1.65], [0.65, 1.8], [0.7, 2.25], [0.001, 2.3]].map(([s2, y]) => [rc + 0.42 * D + s2 * D, y * D])];
  prof.push([rc - 0.5 * D, 2.3 * D]);
  b.add('marble', lathe(prof, 64), T(0, P + H, 0));
  // kegeldak met bronzen pannen en rookopening
  const rr = rc + 0.42 * D + 0.75 * D, yr = P + H + 2.3 * D;
  const roof = lathe([[rr, 0], [rr * 0.2, rr * 0.55], [rr * 0.16, rr * 0.6]], 48);
  b.add('roofBronze', roof, T(0, yr, 0));
  b.addInstance(statueProto('togate'), 'gilded', T(0, yr + rr * 0.6, 0, 0, 0, 0, 1.8));
}

// ---------- arcadegevel (basilica's, Tabularium) ----------
// Frame: gevel langs X (lengte L), buitenvlak op z=0, muur loopt naar -Z (dikte t).
function arcadeStorey(b, mats, L, Htot, bays, order, t, { y0 = 0, balustrade = false, wallMat = 'marbleAshlar', triglyphs = false, friezeMat: fm = null, rect = false } = {}) {
  const O = ORDER[order];
  const D = Htot / (O.h + O.ent);
  const Hc = O.h * D;
  const bw = L / bays;
  const aw = bw - Math.max(1.6, D * 1.9);
  const ah = Math.min(Hc - D * 0.9, aw / 2 + Hc * 0.62);
  const arches = [];
  for (let i = 0; i < bays; i++) arches.push({ x: -L / 2 + bw * (i + 0.5), w: aw, h: ah, rect });
  b.add(wallMat, arcadeWall(L, Hc, t, arches), T(0, y0, -t / 2));
  for (const a of arches) {
    if (!rect) b.add(wallMat, archSoffit(a.w, a.h, t), T(a.x, y0, -t / 2));
    b.add('marble', boxB(0.5, 0.7, 0.25), T(a.x, y0 + a.h - 0.45, 0.1)); // sluitsteen
    if (!rect) for (const sx of [-1, 1]) b.add('marble', boxB(0.3, 0.3, t + 0.2), T(a.x + sx * (a.w / 2 + 0.15), y0 + a.h - a.w / 2 - 0.3, -t / 2)); // kämpfer
    if (balustrade) b.add('marble', boxB(a.w, 1.05, 0.3), T(a.x, y0, -0.3));
  }
  for (let i = 0; i <= bays; i++) column(b, -L / 2 + i * bw, y0, D * 0.1, D, order, Hc);
  b.push(T(0, y0 + Hc, D * 0.52));
  entablature(b, L + D * 1.2, D, order, { triglyphs: triglyphs ? bw / 2 : null, friezeMat: fm });
  b.pop();
  // muur achter het hoofdgestel
  b.add(wallMat, boxB(L, O.ent * D, t), T(0, y0 + Hc, -t / 2));
  return { D, top: y0 + Htot, bw, aw, ah };
}

export function basilicaJulia(b, mats, s) {
  const W = s.w, Dd = s.d, st = s.steps || 1.6;
  const sd = st * 1.6;
  const zF = Dd / 2 - sd;
  // treden over de hele voorkant en het verhoogde plateau
  b.push(T(0, 0, Dd / 2)); stairs(b, W, st, sd, 'marble'); b.pop();
  b.add('travertine', boxB(W, st, Dd - sd), T(0, 0, (zF - Dd / 2) / 2));
  const H1 = 10, H2 = 8, t = 1.4;
  const front = { L: W - 0.6, bays: 18 };
  const side = { L: Dd - sd, bays: 8 };
  // voorgevel en zijgevels, twee verdiepingen: Toscaans onder, Ionisch boven
  const place = (x, z, ry, L, bays) => {
    b.push(T(x, 0, z, ry));
    arcadeStorey(b, mats, L, H1, bays, 'tuscan', t, { y0: st });
    arcadeStorey(b, mats, L, H2, bays, 'ionic', t, { y0: st + H1, balustrade: true });
    b.pop();
  };
  place(0, zF, 0, front.L, front.bays);
  place(-W / 2 + 0.3, (zF - Dd / 2) / 2, -Math.PI / 2, side.L, side.bays);
  place(W / 2 - 0.3, (zF - Dd / 2) / 2, Math.PI / 2, side.L, side.bays);
  // achterwand (tabernae aan de Vicus Tuscus-kant) in baksteen
  b.add('brick', boxB(W, H1 + H2, 1.2), T(0, st, -Dd / 2 + 0.6));
  // binnen: vloer van gekleurd marmer, pijlerrijen, galerijvloer
  const yTop = st + H1 + H2;
  b.add('floorSectile', boxB(W - 2, 0.06, Dd - sd - 2), T(0, st, (zF - Dd / 2) / 2));
  const inner = [];
  const nx = 16;
  for (const off of [6.5, 13]) {
    for (let i = 0; i <= nx; i++) {
      const x = -W / 2 + off + (i / nx) * (W - 2 * off);
      inner.push([x, zF - off]); inner.push([x, -Dd / 2 + off]);
    }
    for (let j = 1; j < 4; j++) { const z = zF - off - (j / 4) * (zF - off - (-Dd / 2 + off)); inner.push([-W / 2 + off, z]); inner.push([W / 2 - off, z]); }
  }
  const pier = cached('julia_pier', () => boxB(1.4, H1, 1.4));
  for (const [x, z] of inner) b.addInstance(pier, 'marble', T(x, st, z));
  const pier2 = cached('julia_pier2', () => boxB(1.1, H2, 1.1));
  for (const [x, z] of inner) b.addInstance(pier2, 'marble', T(x, st + H1, z));
  // galerijvloeren (plafond onder) rond het middenschip
  const band = 14;
  const cz = (zF - Dd / 2) / 2, innerD = Dd - sd - 2 * band, innerW = W - 2 * band;
  for (const [x, z, w, d] of [[0, zF - band / 2, W - 1, band], [0, -Dd / 2 + band / 2, W - 1, band], [-W / 2 + band / 2, cz, band, innerD], [W / 2 - band / 2, cz, band, innerD]]) {
    b.add('coffers', boxB(w, 0.5, d), T(x, st + H1 - 0.2, z));
    b.add('coffers', boxB(w, 0.5, d), T(x, yTop - 0.3, z));
  }
  // middenschip: lichtbeuk met boogvensters
  const clerH = 7;
  for (const [x, z, ry, L] of [[0, zF - band, 0, innerW], [0, -Dd / 2 + band, Math.PI, innerW], [-W / 2 + band, cz, -Math.PI / 2, innerD], [W / 2 - band, cz, Math.PI / 2, innerD]]) {
    const n = Math.max(2, Math.round(L / 5.5));
    const arches = []; for (let i = 0; i < n; i++) arches.push({ x: -L / 2 + (L / n) * (i + 0.5), w: 2.2, h: 5.2, y0: 1.8 });
    b.add('stuccoMarble', arcadeWall(L + 1, clerH, 0.9, arches), T(x, yTop, z, ry));
    b.add('marble', boxB(L + 1.6, 0.6, 1.4), T(x, yTop + clerH, z, ry));
  }
  // daken: lessenaarsdaken over de zijbeuken, zadeldak over het middenschip
  const eave = yTop + 0.4;
  b.push(T(0, 0, zF - band / 2)); leanTo(b, W, band, eave, yTop + 1.8); b.pop();
  b.push(T(0, 0, -Dd / 2 + band / 2, Math.PI)); leanTo(b, W, band, eave, yTop + 1.8); b.pop();
  b.push(T(-W / 2 + band / 2, 0, cz, -Math.PI / 2)); leanTo(b, innerD + 2 * band, band, eave, yTop + 1.8); b.pop();
  b.push(T(W / 2 - band / 2, 0, cz, Math.PI / 2)); leanTo(b, innerD + 2 * band, band, eave, yTop + 1.8); b.pop();
  b.push(T(0, 0, cz)); gableRoof(b, innerW + 1.4, innerD + 1.4, yTop + clerH + 0.6, { pitch: 0.24 }); b.pop();
}

export function basilicaAemilia(b, mats, s) {
  const W = s.w, Dd = s.d;
  const st = 0.9, sd = 1.6;
  b.push(T(0, 0, Dd / 2)); stairs(b, W, st, sd, 'marble'); b.pop();
  b.add('travertine', boxB(W, st, Dd - sd), T(0, 0, -sd / 2));
  const zF = Dd / 2 - sd;
  const H1 = 9.5, H2 = 7, t = 1.2, bays = 16;
  // Porticus Gai et Luci: Dorisch met trigliefenfries onder, Ionisch boven
  b.push(T(0, 0, zF));
  arcadeStorey(b, mats, W - 0.4, H1, bays, 'doric', t, { y0: st, triglyphs: true });
  const up = arcadeStorey(b, mats, W - 0.4, H2, bays, 'ionic', t, { y0: st + H1, balustrade: true });
  // attiek met de inscriptie voor Lucius Caesar (CIL VI 36908)
  const txt = 'L·CAESARI·AVGVSTI·F·DIVI·N·PRINCIPI·IVVENTVTIS·COS·DESIG·CVM·ESSET·ANN·NAT·XIIII·AVG·SENATVS';
  const insW = 34, insH = 1.5;
  const k = inscMat(mats, 'aemilia', txt, insW, insH);
  b.add('marble', boxB(insW + 1, insH + 0.6, 1), T(0, up.top + 0.3, -0.6));
  b.add(k, new THREE.PlaneGeometry(insW, insH), T(0, up.top + 0.3 + (insH + 0.6) / 2, -0.09));
  b.pop();
  // zijkanten van de porticus
  const pd = 6;
  for (const sx of [-1, 1]) {
    b.push(T(sx * (W / 2 - 0.2), 0, zF - pd / 2, sx * Math.PI / 2));
    arcadeStorey(b, mats, pd, H1, 1, 'doric', t, { y0: st, triglyphs: true });
    arcadeStorey(b, mats, pd, H2, 1, 'ionic', t, { y0: st + H1, balustrade: true });
    b.pop();
  }
  // tabernae novae: winkels achter de porticus, deuren met houten luiken
  const zT = zF - pd;
  const shops = 16;
  const ops = []; for (let i = 0; i < shops; i++) ops.push({ x: -W / 2 + (W / shops) * (i + 0.5), w: 2.6, h: 4.2, rect: true });
  b.add('tufa', arcadeWall(W, H1, 0.9, ops), T(0, st, zT));
  for (const o of ops) b.add('wood', boxB(o.w, o.h * 0.4, 0.1), T(o.x, st + o.h * 0.6, zT - 0.2));
  b.add('stuccoMarble', boxB(W, H2, 0.9), T(0, st + H1, zT));
  b.add('coffers', boxB(W, 0.4, pd), T(0, st + H1 - 0.2, zF - pd / 2));
  b.add('coffers', boxB(W, 0.4, pd), T(0, st + H1 + H2 - 0.2, zF - pd / 2));
  // grote zaal achter: buitenmuren en lichtbeuk
  const zHallF = zT - 6, zHallB = -Dd / 2;
  const hallD = zHallF - zHallB;
  b.add('stuccoMarble', boxB(W, H1 + H2, 1), T(0, st, zHallB + 0.5));
  for (const sx of [-1, 1]) b.add('stuccoMarble', boxB(1, H1 + H2, zT - zHallB), T(sx * (W / 2 - 0.5), st, (zT + zHallB) / 2));
  const yTop = st + H1 + H2;
  // dak over porticus en winkels
  b.push(T(0, 0, zF - pd / 2 - 1)); leanTo(b, W, pd + 8, yTop + 0.4, yTop + 2.4); b.pop();
  // lichtbeuk van het middenschip met vensters
  const nave = { z: (zHallF + zHallB) / 2 + 1, d: hallD - 8 };
  const clerH = 6;
  for (const sz of [-1, 1]) {
    const n = 14, arches = []; for (let i = 0; i < n; i++) arches.push({ x: -W / 2 + 4 + ((W - 8) / n) * (i + 0.5), w: 2, h: 4.2, y0: 1.4 });
    b.add('stuccoMarble', arcadeWall(W - 6, clerH, 0.8, arches.map((a) => ({ ...a, x: a.x }))), T(0, yTop, nave.z + sz * nave.d / 2));
  }
  b.push(T(0, 0, nave.z)); gableRoof(b, W - 5, nave.d + 1, yTop + clerH, { pitch: 0.25 }); b.pop();
  b.push(T(0, 0, zHallB + 2.5, Math.PI)); leanTo(b, W, 5, yTop + 0.4, yTop + 2); b.pop();
  // binnenzuilen van Africano en Pavonazzetto (zichtbaar door de deuren)
  for (let i = 0; i < 18; i++) {
    const x = -W / 2 + 4 + (i / 17) * (W - 8);
    for (const z of [nave.z - nave.d / 2, nave.z + nave.d / 2]) column(b, x, st, z, 0.9, 'corinthian', 9, { shaftMat: i % 2 ? 'africano' : 'pavonazzetto' });
  }
  b.add('floorSectile', boxB(W - 2, 0.05, hallD - 1), T(0, st, (zHallF + zHallB) / 2));
}

// ---------- Curia Julia ----------
export function curia(b, mats, s) {
  const W = s.w, Dd = s.d;
  const st = 1.4;
  const Hw = 21; // hoogte van de muren tot kroonlijst (Diocletiaanse herbouw volgt het Augusteïsche plan)
  const zF = Dd / 2 - 5.5; // voorgevel achter de zuilenhal
  // zuilenhal (chalcidicum) voor de ingang
  b.push(T(0, 0, Dd / 2)); stairs(b, W + 2, st, 2.2); b.pop();
  b.add('travertine', boxB(W + 2, st, Dd - 2.2), T(0, 0, -1.1));
  const n = 6, D = 0.8, H = ORDER.ionic.h * D;
  const zc = zF + 2.6;
  for (let i = 0; i < n; i++) column(b, -W / 2 + 0.6 + (i / (n - 1)) * (W - 1.2), st, zc, D, 'ionic', H);
  b.push(T(0, st + H, zc + 0.35)); const eh = entablature(b, W + 0.8, D, 'ionic', {}); b.pop();
  b.add('marble', boxB(W + 0.8, 0.5, 3.4), T(0, st + H + eh - 0.5, zF + 1.5));
  b.add('marble', boxB(W, 1.2, 0.3), T(0, st + H + eh, zc + 0.5)); // balustrade op het dak van de zuilenhal
  // hoofdvolume: onderste deel met marmeren bekleding, bovenste deel stucwerk dat marmerblokken nabootst
  const body = Dd - 5.5;
  const zMid = zF - body / 2;
  b.add('marbleAshlar', boxB(W, 8, body), T(0, st, zMid));
  b.add('stuccoMarble', boxB(W, Hw - 8, body), T(0, st + 8, zMid));
  // steunberen op de hoeken
  for (const sx of [-1, 1]) for (const zz of [zF, zF - body]) b.add('stuccoMarble', boxB(1.4, Hw, 1.4), T(sx * (W / 2 + 0.1), st, zz + (zz === zF ? -0.6 : 0.6)));
  // bronzen deur
  b.push(T(0, st, zF + 0.01)); door(b, 3.4, 7.2, { leaf: 'bronze' }); b.pop();
  // drie hoge vensters in de voorgevel
  for (const x of [-5, 0, 5]) {
    b.add('interiorDark', boxB(2.4, 5.4, 0.1), T(x, st + 12.5, zF + 0.02));
    b.add('travertine', boxB(3, 0.4, 0.6), T(x, st + 12.2, zF + 0.1));
  }
  // kroonlijst op travertijnen consoles en fronton
  b.add('travertine', boxB(W + 1.6, 0.9, body + 1.6), T(0, st + Hw, zMid));
  const consoles = cached('curia_console', () => boxB(0.4, 0.6, 0.8));
  for (let i = 0; i < 16; i++) b.addInstance(consoles, 'travertine', T(-W / 2 + (i + 0.5) * (W / 16), st + Hw - 0.6, zF + 0.4));
  b.push(T(0, 0, zF + 0.6));
  pedimentAndRoof(b, W + 0.8, body + 1.2, 1.1, 'tuscan', st + Hw + 0.9, { tympanumMat: 'stuccoMarble', statues: 0, roofMat: 'roof', acroteria: true, mat: 'travertine' });
  b.pop();
}

// ---------- Rostra Augusti ----------
export function rostra(b, mats, s) {
  const W = s.w, Dd = s.d, H = s.h;
  b.add('marbleAshlar', boxB(W, H, Dd), T(0, 0, 0));
  b.add('marble', boxB(W + 0.5, 0.4, Dd + 0.5), T(0, H - 0.4, 0));
  b.add('marble', boxB(W + 0.5, 0.35, Dd + 0.4), T(0, 0, 0));
  // twee rijen bronzen scheepssnavels (van Antium, 338 v.Chr., later ook van Actium)
  for (let row = 0; row < 2; row++) {
    const n = row ? 9 : 10;
    for (let i = 0; i < n; i++) b.addInstance(rostrumProto(), 'bronze', T(-W / 2 + 1.4 + (i + row * 0.5) * ((W - 2.8) / 9.5), H * (0.38 + row * 0.3), Dd / 2));
  }
  // balustrade (pluteus)
  b.add('marble', boxB(W, 1.1, 0.25), T(0, H, Dd / 2 - 0.2));
  for (const sx of [-1, 1]) b.add('marble', boxB(0.25, 1.1, Dd), T(sx * (W / 2 - 0.15), H, 0));
  // halfronde trap aan de achterzijde
  for (let i = 0; i < 10; i++) {
    const r = 6 - i * 0.4;
    const g = new THREE.CylinderGeometry(r, r, H * (i + 1) / 10, 32, 1, false, Math.PI / 2, Math.PI);
    b.add('marble', g, T(0, (H * (i + 1)) / 20, -Dd / 2));
  }
  // eerbeelden op de rostra: ruiterstandbeelden van Octavianus, Sulla en Pompeius
  b.addInstance(statueProto('equestrian'), 'gilded', T(-6, H, 1, Math.PI / 2 * 0, 0, 0, 1.9));
  b.addInstance(statueProto('equestrian'), 'gilded', T(6, H, 1, Math.PI, 0, 0, 1.9));
  b.addInstance(statueProto('equestrian'), 'bronze', T(0, H, -3, Math.PI / 2, 0, 0, 1.9));
  for (const x of [-9, -3, 3, 9]) {
    pedestal(b, x, H, -4.5, 0.9, 1.2, 0.9);
    b.addInstance(statueProto('togate'), 'bronze', T(x, H + 1.2, -4.5, 0, 0, 0, 2.1));
  }
}

// ---------- Arcus Augusti (Parthische boog, 19 v.Chr.) ----------
export function arcusAugusti(b, mats, s) {
  const W = s.w, Dd = s.d;
  const cw = 7, sw = (W - cw) / 2;
  // middenboog
  b.add('marble', arcadeWall(cw, 11, Dd, [{ x: 0, w: 4.2, h: 8.5 }]), T(0, 0, 0));
  b.add('marble', archSoffit(4.2, 8.5, Dd), T(0, 0, 0));
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) column(b, sx * 2.9, 0, sz * (Dd / 2 + 0.35), 0.8, 'corinthian', 8.8);
    b.push(T(0, 8.8, sz * (Dd / 2 + 0.7), sz < 0 ? Math.PI : 0)); entablature(b, cw, 0.8, 'corinthian'); b.pop();
  }
  // attiek met inscriptie (CIL VI 873, 29 v.Chr.)
  const k = inscMat(mats, 'arcus', 'SENATVS·POPVLVSQVE·ROMANVS', 6.4, 1.4, { lines: ['SENATVS·POPVLVSQVE·ROMANVS', 'IMP·CAESARI·DIVI·IVLI·F·COS·QVINCT', 'RE·PVBLICA·CONSERVATA'] });
  b.add('marble', boxB(cw, 2.6, Dd + 0.8), T(0, 10.6, 0));
  b.add(k, new THREE.PlaneGeometry(6.4, 2.1), T(0, 11.9, Dd / 2 + 0.41));
  b.addInstance(statueProto('quadriga'), 'gilded', T(0, 13.2, 0, Math.PI / 2, 0, 0, 2.6));
  // zijdoorgangen met fronton op Dorische zuilen
  for (const sx of [-1, 1]) {
    const cx = sx * (cw / 2 + sw / 2);
    b.add('marble', arcadeWall(sw, 7.5, Dd * 0.8, [{ x: 0, w: 3, h: 6, rect: true }]), T(cx, 0, 0));
    for (const sz of [-1, 1]) {
      for (const dx of [-1.6, 1.6]) column(b, cx + dx, 0, sz * (Dd * 0.4 + 0.35), 0.6, 'doric', 6.2);
      b.push(T(cx, 6.2, sz * (Dd * 0.4 + 0.6), sz < 0 ? Math.PI : 0));
      entablature(b, sw, 0.6, 'doric', { triglyphs: 0.9 });
      b.pop();
      const tri = slab([[-sw / 2, 0], [sw / 2, 0], [0, 1.3]], 0.5);
      b.add('marble', tri, T(cx, 7.4, sz * (Dd * 0.4 + 0.3)));
    }
    b.add('roof', boxB(sw, 0.3, Dd * 0.8), T(cx, 7.4, 0));
  }
}

// ---------- Regia ----------
export function regia(b, mats, s) {
  const W = s.w, Dd = s.d;
  b.add('marbleAshlar', boxB(W, 6.5, Dd * 0.55), T(0, 0, -Dd * 0.225));
  b.push(T(0, 0, -Dd * 0.225)); gableRoof(b, W + 0.6, Dd * 0.55 + 0.6, 6.5, { pitch: 0.28 }); b.pop();
  // binnenplaats met muur aan de voorkant
  b.add('marbleAshlar', boxB(W, 3.5, 0.8), T(0, 0, Dd / 2 - 0.4));
  for (const sx of [-1, 1]) b.add('marbleAshlar', boxB(0.8, 3.5, Dd * 0.45), T(sx * (W / 2 - 0.4), 0, Dd * 0.275));
  b.push(T(0, 0, Dd / 2)); door(b, 2.2, 3, { leaf: 'wood' }); b.pop();
  b.push(T(0, 0, Dd * 0.05)); door(b, 2.4, 4.2, { leaf: 'darkBronze' }); b.pop();
}

// ---------- Atrium Vestae ----------
export function atriumVestae(b, mats, s) {
  const W = s.w, Dd = s.d, H = 9;
  const t = 7;
  for (const [x, z, w, d] of [[0, Dd / 2 - t / 2, W, t], [0, -Dd / 2 + t / 2, W, t], [-W / 2 + t / 2, 0, t, Dd - 2 * t], [W / 2 - t / 2, 0, t, Dd - 2 * t]]) {
    b.add('stuccoOchre', boxB(w, H, d), T(x, 0, z));
    b.add('stuccoRed', boxB(w + 0.05, 1.2, d + 0.05), T(x, 0, z));
    b.push(T(x, 0, z, w > d ? 0 : Math.PI / 2)); gableRoof(b, Math.max(w, d), Math.min(w, d), H, { pitch: 0.3, gable: 'stuccoOchre' }); b.pop();
  }
  // binnenhof met vijvers
  b.add('water', boxB(W - 2 * t - 4, 0.15, (Dd - 2 * t) / 2 - 2), T(0, 0, -(Dd - 2 * t) / 4));
  b.add('water', boxB(W - 2 * t - 4, 0.15, (Dd - 2 * t) / 2 - 2), T(0, 0, (Dd - 2 * t) / 4));
  b.push(T(0, 0, Dd / 2)); door(b, 2, 3.4, { leaf: 'wood', frame: 'travertine' }); b.pop();
}

// ---------- Tabularium (78 v.Chr.) ----------
export function tabularium(b, mats, s) {
  const W = s.w, Dd = s.d;
  // massieve onderbouw van peperino met kleine vensters
  const Hb = 16;
  b.add('peperino', boxB(W, Hb, Dd), T(0, -4, 0));
  for (let i = 0; i < 10; i++) b.add('interiorDark', boxB(0.8, 1.4, 0.1), T(-W / 2 + 4 + i * ((W - 8) / 9), 6, Dd / 2 + 0.01));
  // galerij met bogen en Toscaanse halfzuilen (11 bogen)
  b.push(T(0, 0, Dd / 2));
  arcadeStorey(b, mats, W, 9.5, 11, 'tuscan', 1.6, { y0: Hb - 4, wallMat: 'peperino' });
  b.pop();
  b.add('interiorDark', boxB(W - 2, 8, 4), T(0, Hb - 4, Dd / 2 - 3.6));
  // bovenverdieping (Korinthische zuilenhal)
  b.push(T(0, 0, Dd / 2 - 1.2));
  arcadeStorey(b, mats, W - 2, 8, 11, 'corinthian', 1, { y0: Hb + 5.5, wallMat: 'peperino', rect: true });
  b.pop();
  b.add('peperino', boxB(W, 13.5, Dd - 3), T(0, Hb - 4, -1.5));
  b.push(T(0, 0, 0)); gableRoof(b, W, Dd + 1, Hb + 13.6, { pitch: 0.2, gable: 'peperino' }); b.pop();
}

// ---------- Carcer (Tullianum) ----------
export function carcer(b, mats, s) {
  b.add('peperino', boxB(s.w, s.h, s.d), T(0, -1, 0));
  b.add('peperino', boxB(s.w + 0.4, 0.5, s.d + 0.4), T(0, s.h - 1, 0));
  b.push(T(0, 0, s.d / 2)); door(b, 1.4, 2.4, { leaf: 'darkBronze', frame: 'travertine' }); b.pop();
}

// ---------- Comitium met Lapis Niger ----------
export function comitium(b, mats, s) {
  b.add('travertine', boxB(s.w, 0.3, s.d), T(0, 0, 0));
  // Lapis Niger: zwart marmeren plaveisel boven het oude heiligdom, omheind met witte platen
  b.add('nero', boxB(4, 0.32, 3.5), T(s.w / 2 - 4, 0, s.d / 2 - 3));
  for (const [x, z, w, d] of [[0, -1.8, 4.2, 0.15], [0, 1.8, 4.2, 0.15], [-2.1, 0, 0.15, 3.6], [2.1, 0, 0.15, 3.6]]) b.add('marble', boxB(w, 1.0, d), T(s.w / 2 - 4 + x, 0.3, s.d / 2 - 3 + z));
  // Ianus Geminus: klein bronzen heiligdom met twee deuren (door Augustus driemaal gesloten)
  b.add('darkBronze', boxB(3, 4, 4.5), T(-s.w / 2 + 2, 0.3, -s.d / 2 + 3));
  b.add('bronze', boxB(3.4, 0.4, 4.9), T(-s.w / 2 + 2, 4.3, -s.d / 2 + 3));
  for (let i = 0; i < 4; i++) b.add('marble', boxB(s.w - 2, 0.25, 0.6), T(0, 0.3 + i * 0.25, -s.d / 2 + 0.3 + i * 0.6)); // treden naar de Curia
}

// ---------- Lacus Curtius ----------
export function lacusCurtius(b, mats, s) {
  b.add('travertine', boxB(s.w, 0.15, s.d), T(0, 0, 0));
  b.add('marble', boxB(s.w - 2, 0.25, s.d - 2), T(0, 0.15, 0));
  // balustrade rond het putje
  for (const [x, z, w, d] of [[0, -3, 5.5, 0.2], [0, 3, 5.5, 0.2], [-2.75, 0, 0.2, 6], [2.75, 0, 0.2, 6]]) b.add('marble', boxB(w, 0.9, d), T(x, 0.15, z));
  b.add('marble', lathe([[0.001, 0], [0.8, 0], [0.8, 0.9], [0.7, 0.95], [0.6, 0.95], [0.6, 0.2], [0.001, 0.2]], 24), T(0, 0.4, 0));
  b.add('water', new THREE.CircleGeometry(0.58, 20).rotateX(-Math.PI / 2), T(0, 0.85, 0));
  // reliëf van Mettius Curtius te paard die in de afgrond springt
  b.add('marble', boxB(2.2, 1.6, 0.3), T(0, 0.4, -2.7));
  b.addInstance(statueProto('equestrian'), 'marbleWarm', T(0, 0.6, -2.5, 0, 0, -0.35, 0.65));
}

// ---------- Milliarium Aureum ----------
export function milliarium(b, mats, s) {
  pedestal(b, 0, 0, 0, 1.6, 0.8, 1.6);
  b.add('gilded', lathe([[0.001, 0], [0.62, 0], [0.62, 0.1], [0.55, 0.2], [0.52, 2.0], [0.58, 2.1], [0.58, 2.2], [0.001, 2.2]], 32), T(0, 0.8, 0));
}

// ---------- Tempel van Concordia (herbouwd door Tiberius, 10 n.Chr.) ----------
// Bijzondere plattegrond: brede cella dwars op de as, met een smallere pronaos ervoor.
export function concordia(b, mats, s) {
  const W = s.w, Dd = s.d, P = s.P;
  const pw = s.pronaos.w, pd = s.pronaos.d;
  // cella-podium en cella
  b.push(T(0, 0, 0)); podium(b, W, Dd, P); b.pop();
  const H = 15.5;
  b.add('marbleAshlar', boxB(W - 1.5, H, Dd - 1.5), T(0, P, 0));
  b.add('marble', boxB(W - 0.6, 1.8, Dd - 0.6), T(0, P + H, 0));
  b.push(T(0, 0, 0, Math.PI / 2)); gableRoof(b, Dd - 0.4, W - 0.4, P + H + 1.8, { pitch: 0.2 }); b.pop();
  // pronaos: hexastyle, Korinthisch, op hetzelfde podium, met trap
  b.push(T(0, 0, Dd / 2 + pd / 2 - 0.5));
  temple(b, mats, { id: 'concordia', w: pw, d: pd + 1, P, order: 'corinthian', n: 6, ic: 1.5, pronaos: 1, pronaosFull: false, front: 'stairs', pedimentStatues: 7, friezePaint: null });
  b.pop();
}

// ---------- Tempel van Jupiter Optimus Maximus ----------
export function iuppiter(b, mats, s) {
  temple(b, mats, { id: 'iovis', w: s.w, d: s.d, P: 4, order: 'corinthian', n: 6, ic: 1.9, peripteral: true, sinePostico: true, pronaos: 3, pronaosFull: true, front: 'stairs', roofMat: 'roofGilded', quadriga: true, pedimentStatues: 9 });
}
