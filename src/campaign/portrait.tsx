// Getekende portretten: een buste in zachte verf, opgebouwd uit gezichtskenmerken.
// Bekende Romeinen hebben een vast gezicht; familieleden krijgen er een uit hun "look"-getal en hun ouders.
import React from "react";

export type Face = {
  skin: number; hair: number; style: "kort" | "krul" | "kaal" | "kuif" | "wild" | "inham" | "kam" | "vrouw" | "meisje";
  wd: number; jaw: number; nose: number; hook: number; brow: number; frown: number; mouth: number; smile: number;
  eye: number; heavy: number; mole?: boolean; stubble?: number; greyAt: number;
  /** Extra lengte van het gezicht (een lang, smal hoofd). */
  long?: number;
  /** Diepliggende ogen: schaduw in de oogkassen en zware oogleden (0–1). */
  deep?: number;
  /** Ingevallen wangen onder de jukbeenderen (0–1). */
  hollow?: number;
  /** Lijnen die het gezicht altijd heeft, ook als hij nog jong is (0–1), zoals op een oud borstbeeld. */
  lined?: number;
  /** Kleinere ogen (1 = gewoon, 0.8 = klein), zoals de spleetogen van Pompeius. */
  eyeSize?: number;
  /** Pezige, gerimpelde hals (0–1), zoals bij Caesar. */
  neck?: number;
};

const SKIN = ["#EEC9A4", "#E4B892", "#D9A880", "#CB9672", "#F2D3B3", "#D3A17A"];
const HAIR = ["#2E2118", "#4A3222", "#6B4A2E", "#1F1A17", "#8A5A34", "#5A3C22"];
const EYES = ["#5B4330", "#3E5A4E", "#4C5F78", "#6E5634"];

/** Vaste gezichten voor de bekende personages, naar hun borstbeelden. */
const KNOWN: Record<string, Face> = {
  // Cato naar de bronzen buste uit Volubilis: dik, onrustig haar, een smal streng gezicht, rechte neus en smalle lippen.
  // In 49 v.Chr. liet hij zich uit rouw om de burgeroorlog niet meer scheren.
  cato: { skin: 1, hair: 3, style: "wild", wd: 14.6, jaw: 10.6, nose: 1.2, hook: 0.2, brow: 1.3, frown: 1, mouth: 4.1, smile: -1, eye: 1, heavy: 0, stubble: 0.3, greyAt: 50, long: 2.5, deep: 0.5, hollow: 0.5 },
  // Pompeius naar de buste in Kopenhagen: een breed, vlezig gezicht, kleine ogen, een korte neus,
  // een klein mondje en de opstaande lok boven het voorhoofd waarmee hij op Alexander de Grote wilde lijken.
  pompeius: { skin: 4, hair: 4, style: "kuif", wd: 17.8, jaw: 16, nose: 0.85, hook: 0, brow: 0.8, frown: 0.2, mouth: 3.5, smile: 0.5, eye: 0, heavy: 0.9, greyAt: 50, eyeSize: 0.78, lined: 0.3 },
  // Crassus naar de buste in het Louvre: zwaar en hoekig, kortgeknipt dunner wordend haar, diepe rimpels en een brede, neergetrokken mond.
  crassus: { skin: 2, hair: 5, style: "kort", wd: 17, jaw: 15.5, nose: 1.15, hook: 0.6, brow: 1, frown: 0.7, mouth: 5.4, smile: -0.7, eye: 0, heavy: 1, greyAt: 40, deep: 0.5, lined: 0.6 },
  // Cicero naar de marmeren buste (Musei Capitolini): hoog, wijkend voorhoofd met kort naar voren gekamd haar,
  // diepliggende ogen, een lange sterke neus, ingevallen wangen met diepe groeven en een smalle mond.
  cicero: { skin: 0, hair: 2, style: "inham", wd: 14.8, jaw: 10.6, nose: 1.45, hook: 0.7, brow: 0.6, frown: 0.6, mouth: 4.1, smile: -0.5, eye: 0, heavy: 0, mole: true, greyAt: 40, long: 4, deep: 1, hollow: 1, lined: 0.55 },
  // Caesar naar de buste uit Tusculum: een mager, benig gezicht, hoog voorhoofd met dun haar dat naar voren is gekamd,
  // uitstekende jukbeenderen, diepe groeven, smalle lippen met een lichte glimlach en een lange, pezige hals.
  caesar: { skin: 0, hair: 2, style: "kam", wd: 14.3, jaw: 10.2, nose: 1.35, hook: 0.8, brow: 0.7, frown: 0.3, mouth: 4.4, smile: 0.4, eye: 3, heavy: 0, greyAt: 46, long: 3.5, deep: 0.6, hollow: 0.8, lined: 0.5, neck: 1 },
  clodius: { skin: 4, hair: 0, style: "krul", wd: 15, jaw: 12.5, nose: 0.95, hook: 0, brow: 1, frown: 0, mouth: 4.6, smile: 1.1, eye: 1, heavy: 0, stubble: 0.25, greyAt: 60 },
  catilina: { skin: 3, hair: 3, style: "kort", wd: 14, jaw: 10, nose: 1.15, hook: 0.3, brow: 1.3, frown: 0.8, mouth: 4.3, smile: -0.3, eye: 0, heavy: 0, stubble: 0.3, greyAt: 50 },
};

const r = (look: number, salt: number, n: number) => { const x = Math.sin(look * 12.9898 + salt * 78.233) * 43758.5453; return (x - Math.floor(x)) * n; };

export function faceFor(look: number, sex: "m" | "f", key?: string): Face {
  if (key && KNOWN[key]) return KNOWN[key];
  const male = sex === "m";
  const styles: Face["style"][] = male ? ["kort", "krul", "kort", "kuif", "wild"] : ["vrouw", "vrouw"];
  return {
    skin: Math.floor(r(look, 1, SKIN.length)), hair: Math.floor(r(look, 2, HAIR.length)), style: styles[Math.floor(r(look, 3, styles.length))],
    wd: male ? 14.5 + r(look, 4, 3) : 13.5 + r(look, 4, 1.8), jaw: male ? 10.5 + r(look, 5, 4) : 9.5 + r(look, 5, 2),
    nose: male ? 0.9 + r(look, 6, 0.45) : 0.8 + r(look, 6, 0.25), hook: r(look, 7, 0.7), brow: male ? 0.8 + r(look, 8, 0.6) : 0.6 + r(look, 8, 0.3),
    frown: r(look, 9, 0.6), mouth: male ? 4.2 + r(look, 10, 1) : 3.8 + r(look, 10, 0.7), smile: -0.3 + r(look, 11, 1.3), eye: Math.floor(r(look, 12, EYES.length)),
    heavy: r(look, 13, 1) > 0.8 ? 0.5 : 0, greyAt: 44 + r(look, 14, 14), stubble: male && r(look, 15, 1) > 0.7 ? 0.25 : 0,
  };
}

function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(k < 0 ? c * (1 + k) : c + (255 - c) * k)));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => f(c).toString(16).padStart(2, "0")).join("")}`;
}
const mixHex = (a: string, b: string, t: number) => {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const c = [16, 8, 0].map((s) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t));
  return `#${c.map((x) => x.toString(16).padStart(2, "0")).join("")}`;
};

let uid = 0;

export type PortraitProps = {
  look: number; sex?: "m" | "f"; age: number; who?: string; tint?: string; dead?: boolean;
  /** "senator" geeft de purperen streep, "ridder" een smalle streep; kinderen dragen een bulla. */
  rank?: "senator" | "ridder" | "burger"; laurel?: boolean; size?: number; className?: string; title?: string;
};

export function Portrait({ look, sex = "m", age, who, tint = "#E8DCC4", dead, rank = "burger", laurel, size = 96, className = "", title }: PortraitProps) {
  const id = React.useMemo(() => `pt${++uid}`, []);
  const f = faceFor(look, sex, who);
  const male = sex === "m", child = age < 15;
  const skin = SKIN[f.skin], skinD = shade(skin, -0.2), skinDD = shade(skin, -0.38);
  const grey = Math.max(0, Math.min(1, (age - f.greyAt) / 18));
  const hair = mixHex(HAIR[f.hair], "#C9C4BC", grey * 0.85), hairD = shade(hair, -0.3);
  const wd = child ? f.wd + 1 : f.wd, jaw = child ? wd - 3.5 : f.jaw + f.heavy * 1.5;
  const lg = child ? 0 : f.long ?? 0, deep = child ? 0 : f.deep ?? 0, hollow = child ? 0 : f.hollow ?? 0;
  const cx = 50, eyeY = child ? 54 : 51, chin = child ? 74 : 75 + f.heavy + lg;
  const old = Math.max(child ? 0 : f.lined ?? 0, Math.min(1, (age - 38) / 25));
  const toga = male ? (rank === "senator" ? "#F3EEE3" : "#EDE6D6") : mixHex("#D9C3E6", "#BFD8E0", r(look, 20, 1));
  const togaD = shade(toga, -0.12);
  const style = child && !male ? "meisje" : f.style;
  // gezicht
  const facePath = `M${cx} ${eyeY - 25} C${cx + wd + 3} ${eyeY - 25} ${cx + wd} ${eyeY - 8} ${cx + wd} ${eyeY + 1}
    C${cx + wd} ${eyeY + 11} ${cx + jaw} ${chin - 6} ${cx} ${chin} C${cx - jaw} ${chin - 6} ${cx - wd} ${eyeY + 11} ${cx - wd} ${eyeY + 1}
    C${cx - wd} ${eyeY - 8} ${cx - wd - 3} ${eyeY - 25} ${cx} ${eyeY - 25}Z`;
  const capTop = eyeY - 27 - (style === "kuif" ? 1 : 0);
  const cap = (drop: number) => `M${cx - wd - 1.2} ${eyeY + 1} C${cx - wd - 2.5} ${capTop + 4} ${cx - 9} ${capTop} ${cx} ${capTop}
    C${cx + 9} ${capTop} ${cx + wd + 2.5} ${capTop + 4} ${cx + wd + 1.2} ${eyeY + 1}
    C${cx + wd - 0.5} ${eyeY - 8} ${cx + 8} ${eyeY - 13 + drop} ${cx} ${eyeY - 13 + drop} C${cx - 8} ${eyeY - 13 + drop} ${cx - wd + 0.5} ${eyeY - 8} ${cx - wd - 1.2} ${eyeY + 1}Z`;
  const eye = (side: -1 | 1) => {
    const es = child ? 1 : f.eyeSize ?? 1;
    const x = cx + side * 6.8, y = eyeY, w = (child ? 4.2 : 3.8) * es;
    const lid = (2.9 - deep * 0.9) * es;
    return (
      <g key={side}>
        {deep > 0 && <>
          {/* oogkas: schaduw onder de wenkbrauw en een wal onder het oog */}
          <path d={`M${x - w - 1.4} ${y + 0.4} C${x - w - 1} ${y - 4.6} ${x + w + 1} ${y - 4.8} ${x + w + 1.6} ${y + 0.2} C${x + w} ${y - 2.6} ${x - w} ${y - 2.6} ${x - w - 1.4} ${y + 0.4}Z`} fill={skinDD} opacity={0.3 * deep} />
          <path d={`M${x - w - 0.5} ${y + 2.4} Q${x} ${y + 4.6} ${x + w + 0.8} ${y + 2}`} fill="none" stroke={skinD} strokeWidth={0.8} opacity={0.7 * deep} strokeLinecap="round" />
        </>}
        <path d={`M${x - w} ${y} Q${x} ${y - lid} ${x + w} ${y} Q${x} ${y + 2.2} ${x - w} ${y}Z`} fill="#F7F0E6" />
        <circle cx={x + side * 0.2} cy={y} r={child ? 1.9 : 1.65} fill={EYES[f.eye]} />
        <circle cx={x + side * 0.2} cy={y} r={0.75} fill="#1E1712" />
        <circle cx={x - 0.5} cy={y - 0.6} r={0.45} fill="#fff" opacity={0.9} />
        <path d={`M${x - w - 0.3} ${y + 0.1} Q${x} ${y - lid - 0.4} ${x + w + 0.3} ${y + 0.1}`} fill="none" stroke={skinDD} strokeWidth={0.9 + deep * 0.5} strokeLinecap="round" />
        {deep > 0 && <path d={`M${x - w + 0.2} ${y - 1.6} Q${x} ${y - 3.6} ${x + w} ${y - 1.4}`} fill="none" stroke={skinDD} strokeWidth={0.6} opacity={0.55 * deep} strokeLinecap="round" />}
        {old > 0.2 && <path d={`M${x - 2.8} ${y + 2.8} Q${x} ${y + 3.9} ${x + 2.8} ${y + 2.6}`} fill="none" stroke={skinD} strokeWidth={0.5} opacity={old} />}
        {!male && <path d={`M${x + side * w} ${y - 0.2} l${side * 1.2} -0.9`} stroke="#3A2A20" strokeWidth={0.6} />}
        <path d={`M${x - side * 4.6} ${y - 4.6 + f.frown * 1.3} Q${x} ${y - 6.8 - (child ? 0.5 : 0)} ${x + side * 4.8} ${y - 4.4}`} fill="none" stroke={hairD} strokeWidth={0.9 + f.brow * (male ? 0.9 : 0.5)} strokeLinecap="round" />
      </g>
    );
  };
  const ny = eyeY + (child ? 8 : 10.5) * f.nose, nb = 2.6 + f.nose * 0.6;
  const my = child ? eyeY + 14 : eyeY + 15.5 + f.nose + lg * 0.6;
  return (
    <svg viewBox="0 0 100 120" width={size} height={size * 1.2} className={`${dead ? "grayscale opacity-60" : ""} ${className}`} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <defs>
        <radialGradient id={`${id}bg`} cx="50%" cy="35%" r="75%">
          <stop offset="0" stopColor={mixHex(tint, "#FFFFFF", 0.55)} /><stop offset="1" stopColor={mixHex(tint, "#B9A98A", 0.25)} />
        </radialGradient>
        <radialGradient id={`${id}sk`} cx="42%" cy="38%" r="70%">
          <stop offset="0" stopColor={shade(skin, 0.12)} /><stop offset="0.7" stopColor={skin} /><stop offset="1" stopColor={skinD} />
        </radialGradient>
        <linearGradient id={`${id}tg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={shade(toga, 0.25)} /><stop offset="1" stopColor={togaD} />
        </linearGradient>
        <filter id={`${id}paper`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={look % 50} result="n" />
          <feColorMatrix type="matrix" values="0 0 0 0 0.35  0 0 0 0 0.28  0 0 0 0 0.2  0 0 0 0.09 0" />
          <feComposite in2="SourceGraphic" operator="in" />
        </filter>
      </defs>
      <rect width="100" height="120" fill={`url(#${id}bg)`} />
      {/* achtergrond: een zuil of boog in de verte */}
      <path d="M8 120V40a14 14 0 0 1 28 0v80" fill="none" stroke={mixHex(tint, "#FFFFFF", 0.2)} strokeWidth="3" opacity=".5" />
      <path d="M78 120V30" stroke={mixHex(tint, "#FFFFFF", 0.25)} strokeWidth="7" opacity=".35" />
      <g transform={`translate(50 ${child ? 70 : 64}) scale(${child ? 1.15 : 1.3}) translate(-50 -64)`}>
      {/* knot achter het hoofd */}
      {style === "vrouw" && <ellipse cx={cx + wd - 1} cy={eyeY - 14} rx="7.5" ry="6.5" fill={hair} />}
      {/* hals */}
      <path d={`M${cx - 7.5} ${chin - 8} L${cx - 8} ${child ? 95 : 90} Q${cx} ${child ? 99 : 95} ${cx + 8} ${child ? 95 : 90} L${cx + 7.5} ${chin - 8}Z`} fill={skinD} />
      <path d={`M${cx - 7} ${chin - 1} Q${cx} ${chin + 4} ${cx + 7} ${chin - 1}`} fill={skinDD} opacity=".35" />
      {!child && (f.neck ?? 0) > 0 && <g fill="none" stroke={skinDD} strokeWidth="0.7" strokeLinecap="round" opacity={0.55 * f.neck!}>
        {/* pezen en plooien in de hals */}
        <path d={`M${cx - 4.5} ${chin + 1} Q${cx - 3.2} ${chin + 6} ${cx - 1.2} ${chin + 10}`} /><path d={`M${cx + 4.5} ${chin + 1} Q${cx + 3.2} ${chin + 6} ${cx + 1.2} ${chin + 10}`} />
        <path d={`M${cx - 6} ${chin + 4.5} Q${cx} ${chin + 6.5} ${cx + 6} ${chin + 4.5}`} />
      </g>}
      {/* oren */}
      <ellipse cx={cx - wd + 0.3} cy={eyeY + 2.5} rx="2.6" ry="5" fill={skinD} />
      <ellipse cx={cx + wd - 0.3} cy={eyeY + 2.5} rx="2.6" ry="5" fill={skinD} />
      {!male && !child && <><circle cx={cx - wd} cy={eyeY + 8.4} r="1.1" fill="#D9B45A" /><circle cx={cx + wd} cy={eyeY + 8.4} r="1.1" fill="#D9B45A" /></>}
      {/* hoofd */}
      <path d={facePath} fill={`url(#${id}sk)`} />
      {f.stubble ? <path d={`M${cx - wd + 1.5} ${eyeY + 6} C${cx - wd + 2} ${eyeY + 13} ${cx - jaw + 1} ${chin - 5} ${cx} ${chin - 0.5} C${cx + jaw - 1} ${chin - 5} ${cx + wd - 2} ${eyeY + 13} ${cx + wd - 1.5} ${eyeY + 6} C${cx + 6} ${my + 4} ${cx - 6} ${my + 4} ${cx - wd + 1.5} ${eyeY + 6}Z`} fill={HAIR[f.hair]} opacity={f.stubble} /> : null}
      {f.heavy > 0 && <path d={`M${cx - jaw + 2} ${chin - 10} Q${cx - jaw + 3} ${chin - 3} ${cx - 5} ${chin - 1.8} M${cx + jaw - 2} ${chin - 10} Q${cx + jaw - 3} ${chin - 3} ${cx + 5} ${chin - 1.8}`} fill="none" stroke={skinD} strokeWidth="0.9" opacity={0.5 * f.heavy + 0.3} />}
      {/* wangen */}
      <ellipse cx={cx - 9.5} cy={eyeY + 8} rx="4.2" ry="2.8" fill="#E38C80" opacity={(male ? 0.16 : 0.3) * (1 - hollow * 0.6)} />
      <ellipse cx={cx + 9.5} cy={eyeY + 8} rx="4.2" ry="2.8" fill="#E38C80" opacity={(male ? 0.16 : 0.3) * (1 - hollow * 0.6)} />
      {hollow > 0 && [-1, 1].map((s) => (
        <g key={`h${s}`}>
          {/* schaduw onder het jukbeen en een lichte plek erboven */}
          <path d={`M${cx + s * (wd - 1)} ${eyeY + 5} C${cx + s * (wd - 4)} ${eyeY + 9} ${cx + s * (jaw - 1)} ${eyeY + 14} ${cx + s * (jaw - 2.5)} ${my + 4}
            C${cx + s * (jaw - 0.5)} ${eyeY + 15} ${cx + s * (wd - 0.6)} ${eyeY + 10} ${cx + s * (wd - 0.3)} ${eyeY + 5}Z`} fill={skinD} opacity={0.32 * hollow} />
          <ellipse cx={cx + s * (wd - 5)} cy={eyeY + 4.2} rx="3" ry="1.4" fill={shade(skin, 0.3)} opacity={0.4 * hollow} />
        </g>
      ))}
      {/* ogen en wenkbrauwen */}
      {eye(-1)}{eye(1)}
      {/* neus */}
      <path d={`M${cx - 1.6} ${eyeY - 1} C${cx - 1} ${eyeY + 4} ${cx - nb - f.hook * 1.2} ${ny - 3} ${cx - nb} ${ny - 0.6} Q${cx - nb + 0.2} ${ny + 1.8} ${cx} ${ny + 1.3} Q${cx + nb - 0.4} ${ny + 1.8} ${cx + nb - 0.6} ${ny - 0.4}`} fill="none" stroke={skinDD} strokeWidth="0.9" strokeLinecap="round" opacity=".8" />
      <path d={`M${cx + 0.4} ${eyeY + 1} L${cx + 1.2} ${ny - 2}`} stroke={shade(skin, 0.3)} strokeWidth="1.2" opacity=".55" strokeLinecap="round" />
      {f.nose > 1.35 && !child && <>
        <path d={`M${cx + 1.8} ${eyeY + 1} C${cx + 2.6} ${eyeY + 6} ${cx + nb + 0.6} ${ny - 4} ${cx + nb + 0.4} ${ny - 0.4} L${cx + nb - 0.8} ${ny} C${cx + nb - 1.2} ${ny - 4} ${cx + 1.4} ${eyeY + 6} ${cx + 0.8} ${eyeY + 1}Z`} fill={skinD} opacity=".45" />
        <path d={`M${cx - nb - 0.4} ${ny - 1.6} q-0.9 1.8 0.7 2.6 M${cx + nb - 0.2} ${ny - 1.4} q0.9 1.8 -0.7 2.6`} fill="none" stroke={skinDD} strokeWidth="0.7" opacity=".6" strokeLinecap="round" />
      </>}
      {f.mole && <circle cx={cx + nb + 2.6} cy={ny - 3.4} r="0.75" fill={skinDD} opacity=".8" />}
      {/* lijnen van de jaren */}
      {old > 0 && <g fill="none" stroke={skinD} strokeWidth="0.7" opacity={0.25 + old * 0.6} strokeLinecap="round">
        <path d={`M${cx - nb - 2} ${ny + 1} Q${cx - nb - 4.5} ${my} ${cx - f.mouth - 2} ${my + 2.4}`} />
        <path d={`M${cx + nb + 2} ${ny + 1} Q${cx + nb + 4.5} ${my} ${cx + f.mouth + 2} ${my + 2.4}`} />
        {old > 0.35 && <path d={`M${cx - 7} ${eyeY - 12} Q${cx} ${eyeY - 13.5} ${cx + 7} ${eyeY - 12} M${cx - 5} ${eyeY - 9.6} Q${cx} ${eyeY - 10.6} ${cx + 5} ${eyeY - 9.6}`} />}
        {old > 0.35 && style === "inham" && <path d={`M${cx - 8} ${eyeY - 14.8} Q${cx - 3} ${eyeY - 16.2} ${cx} ${eyeY - 15.4} Q${cx + 4} ${eyeY - 14.6} ${cx + 8} ${eyeY - 15.6}`} />}
        {hollow > 0 && <path d={`M${cx - f.mouth - 1.2} ${my + 1.6} q-0.6 2.6 0.6 5 M${cx + f.mouth + 1.2} ${my + 1.6} q0.6 2.6 -0.6 5`} />}
        {f.frown > 0.5 && <path d={`M${cx - 1.3} ${eyeY - 6} v3 M${cx + 1.3} ${eyeY - 6} v3`} />}
      </g>}
      {/* mond */}
      <path d={`M${cx - f.mouth} ${my} Q${cx} ${my + 1.2 + f.smile} ${cx + f.mouth} ${my}`} fill="none" stroke={male ? shade(skin, -0.45) : "#A8545A"} strokeWidth={male ? 1 : 1.3} strokeLinecap="round" />
      <path d={`M${cx - f.mouth * 0.6} ${my + 1.6 - hollow * 0.4} Q${cx} ${my + 3.4 - hollow * 1} ${cx + f.mouth * 0.6} ${my + 1.6 - hollow * 0.4}`} fill="none" stroke={male ? skinD : "#C9727A"} strokeWidth="0.9" opacity=".6" strokeLinecap="round" />
      {/* haar */}
      {style === "kort" && <><path d={cap(0)} fill={hair} />{[-9, -5, -1, 3, 7].map((x, i) => <path key={i} d={`M${cx + x} ${eyeY - 14} q1.6 2.6 0.6 5.2`} stroke={hairD} strokeWidth="1.1" fill="none" strokeLinecap="round" />)}</>}
      {style === "wild" && <><path d={cap(1)} fill={hair} />
        {/* dikke, onrustige lokken die alle kanten op krullen */}
        {[-10, -7, -4, -1, 2, 5, 8, 11].map((x, i) => <path key={`w${i}`} d={`M${cx + x - 1} ${capTop + 4 + (i % 3)} q${i % 2 ? 2.4 : -2} 2.2 ${i % 2 ? 0.6 : 1} 4.6`} stroke={shade(hair, 0.28)} strokeWidth="0.8" fill="none" strokeLinecap="round" opacity=".8" />)}{[-10, -6, -2, 2, 6, 10].map((x, i) => <path key={i} d={`M${cx + x} ${eyeY - 14} l${i % 2 ? 2 : -1.5} 5`} stroke={hair} strokeWidth="2.4" strokeLinecap="round" />)}</>}
      {style === "krul" && <><path d={cap(-1)} fill={hair} />{Array.from({ length: 11 }, (_, i) => { const a = Math.PI * (0.05 + (i / 10) * 0.9); return <circle key={i} cx={cx - Math.cos(a) * (wd + 0.5)} cy={eyeY - 11 - Math.sin(a) * 13 + (i % 2) * 1.2} r="3.1" fill={i % 2 ? hair : hairD} />; })}</>}
      {style === "kuif" && <><path d={cap(-1)} fill={hair} />
        {/* anastole: boven het midden van het voorhoofd staat het haar op en valt naar links en rechts opzij, als bij Alexander */}
        <path d={`M${cx - 3.2} ${eyeY - 14.5} C${cx - 4.6} ${eyeY - 19} ${cx - 3} ${eyeY - 25.5} ${cx + 1.5} ${eyeY - 27} C${cx + 4.5} ${eyeY - 27.6} ${cx + 6.5} ${eyeY - 25.5} ${cx + 6} ${eyeY - 23.5} C${cx + 3.5} ${eyeY - 25} ${cx + 1} ${eyeY - 23} ${cx + 1.4} ${eyeY - 19} L${cx + 2.6} ${eyeY - 14.5}Z`} fill={shade(hair, 0.1)} stroke={hairD} strokeWidth="0.7" />
        <path d={`M${cx - 1.2} ${eyeY - 15.5} C${cx - 2.4} ${eyeY - 19.5} ${cx - 1} ${eyeY - 24} ${cx + 2.5} ${eyeY - 25.6}`} stroke={hairD} strokeWidth="0.6" fill="none" strokeLinecap="round" />
        {[-1, 1].map((s) => <path key={`k${s}`} d={`M${cx + s * 1.2} ${eyeY - 15} C${cx + s * 2} ${eyeY - 21} ${cx + s * 7} ${eyeY - 22} ${cx + s * 11} ${eyeY - 17}`} stroke={hairD} strokeWidth="1" fill="none" strokeLinecap="round" />)}
        {[-1, 1].map((s) => <path key={`l${s}`} d={`M${cx + s * 2.5} ${eyeY - 14} C${cx + s * 4} ${eyeY - 18} ${cx + s * 8} ${eyeY - 18} ${cx + s * 10.5} ${eyeY - 13.5}`} stroke={hairD} strokeWidth="0.8" fill="none" strokeLinecap="round" opacity=".8" />)}
      </>}
      {style === "kam" && <>
        {/* dun haar dat van de kruin naar voren is gekamd over een hoog voorhoofd, met kale slapen (Caesar) */}
        <path d={`M${cx - wd - 1.2} ${eyeY} C${cx - wd - 2.5} ${capTop + 4} ${cx - 9} ${capTop} ${cx} ${capTop} C${cx + 9} ${capTop} ${cx + wd + 2.5} ${capTop + 4} ${cx + wd + 1.2} ${eyeY}
          C${cx + wd - 0.2} ${eyeY - 6} ${cx + wd - 1.4} ${eyeY - 14} ${cx + wd - 4.6} ${eyeY - 22} Q${cx + 4} ${eyeY - 22.5} ${cx} ${eyeY - 19.5}
          Q${cx - 4} ${eyeY - 22.5} ${cx - wd + 4.6} ${eyeY - 22} C${cx - wd + 1.4} ${eyeY - 14} ${cx - wd + 0.2} ${eyeY - 6} ${cx - wd - 1.2} ${eyeY}Z`} fill={hair} opacity=".72" />
        {[-8.5, -6, -3.5, -1, 1.5, 4, 6.5, 9].map((x, i) => <path key={`k${i}`} d={`M${cx + x * 0.6} ${capTop + 2.2} Q${cx + x * 0.85} ${capTop + 4} ${cx + x - 0.6} ${eyeY - 19.6 - Math.abs(x) * 0.28 + (i % 2) * 0.6}`} stroke={hairD} strokeWidth="0.7" fill="none" strokeLinecap="round" opacity=".85" />)}
      </>}
      {style === "inham" && <>
        {/* wijkende haarlijn: hoog voorhoofd met inhammen bij de slapen, korte lokken naar voren gekamd */}
        <path d={`M${cx - wd - 1.2} ${eyeY} C${cx - wd - 2.5} ${capTop + 4} ${cx - 9} ${capTop} ${cx} ${capTop} C${cx + 9} ${capTop} ${cx + wd + 2.5} ${capTop + 4} ${cx + wd + 1.2} ${eyeY}
          C${cx + wd - 0.2} ${eyeY - 6} ${cx + wd - 1.4} ${eyeY - 15} ${cx + wd - 4.4} ${eyeY - 21.4} Q${cx + 5} ${eyeY - 21} ${cx} ${eyeY - 18.4}
          Q${cx - 5} ${eyeY - 21} ${cx - wd + 4.4} ${eyeY - 21.4} C${cx - wd + 1.4} ${eyeY - 15} ${cx - wd + 0.2} ${eyeY - 6} ${cx - wd - 1.2} ${eyeY}Z`} fill={hair} />
        {/* lokken van de kruin naar voren */}
        {[-8, -4.5, -1, 2.5, 6].map((x, i) => <path key={`c${i}`} d={`M${cx + x * 0.5} ${capTop + 1.5} Q${cx + x * 0.95} ${eyeY - 22} ${cx + x + (i % 2 ? 1.2 : -0.6)} ${eyeY - 19}`} stroke={hairD} strokeWidth="0.8" fill="none" strokeLinecap="round" opacity=".75" />)}
        {/* de franje: korte puntige lokken die naar voren en iets opzij over de haarlijn vallen */}
        {[-7, -4.2, -1.4, 1.4, 4.2, 7].map((x, i) => { const y = eyeY - 18.8 - Math.abs(x) * 0.28 + (i % 2) * 0.3; return (
          <g key={`f${i}`}>
            <path d={`M${cx + x - 1.6} ${y - 1.2} C${cx + x - 1.4} ${y + 0.6} ${cx + x - 1.2} ${y + 1.8} ${cx + x - 2} ${y + 2.6} C${cx + x} ${y + 2.2} ${cx + x + 1.6} ${y + 0.8} ${cx + x + 1.9} ${y - 1.2}Z`} fill={hair} />
            <path d={`M${cx + x + 0.6} ${y - 3.4} Q${cx + x + 0.2} ${y} ${cx + x - 1.4} ${y + 2}`} stroke={hairD} strokeWidth="0.6" fill="none" strokeLinecap="round" opacity=".8" />
          </g>); })}
        {/* korte haren boven de oren */}
        {[-1, 1].map((s) => <path key={`o${s}`} d={`M${cx + s * (wd + 0.6)} ${eyeY - 9} q${s * 0.8} 3 ${s * 0.2} 6 M${cx + s * (wd - 1.4)} ${eyeY - 14} q${s * 0.9} 2.6 ${s * 0.5} 5`} stroke={hairD} strokeWidth="0.8" fill="none" strokeLinecap="round" opacity=".8" />)}
      </>}
      {style === "kaal" && <><path d={`M${cx - wd - 1.2} ${eyeY + 1} C${cx - wd - 2} ${eyeY - 12} ${cx - wd + 2} ${eyeY - 19} ${cx - wd + 5} ${eyeY - 18} C${cx - wd + 3} ${eyeY - 10} ${cx - wd + 1} ${eyeY - 5} ${cx - wd - 1.2} ${eyeY + 1}Z M${cx + wd + 1.2} ${eyeY + 1} C${cx + wd + 2} ${eyeY - 12} ${cx + wd - 2} ${eyeY - 19} ${cx + wd - 5} ${eyeY - 18} C${cx + wd - 3} ${eyeY - 10} ${cx + wd - 1} ${eyeY - 5} ${cx + wd + 1.2} ${eyeY + 1}Z`} fill={hair} />
        {[-6, -2, 2, 6].map((x, i) => <path key={i} d={`M${cx + x * 0.6} ${eyeY - 24} Q${cx + x} ${eyeY - 19} ${cx + x * 1.2} ${eyeY - 15}`} stroke={hair} strokeWidth="1.1" fill="none" strokeLinecap="round" opacity=".85" />)}</>}
      {style === "vrouw" && <><path d={cap(2)} fill={hair} />
        <path d={`M${cx} ${eyeY - 26} C${cx - 4} ${eyeY - 20} ${cx - 10} ${eyeY - 15} ${cx - wd - 1} ${eyeY - 2} M${cx} ${eyeY - 26} C${cx + 4} ${eyeY - 20} ${cx + 10} ${eyeY - 15} ${cx + wd + 1} ${eyeY - 2}`} stroke={hairD} strokeWidth="1" fill="none" />
        {[-1, 1].map((s) => [0, 1, 2].map((k) => <path key={`${s}${k}`} d={`M${cx + s * (5 + k * 3.2)} ${eyeY - 19 + k * 3.5} q${s * 2} 1 ${s * 1.6} 3.4`} stroke={hairD} strokeWidth="0.8" fill="none" />))}
        <path d={`M${cx - wd} ${eyeY - 11} Q${cx} ${eyeY - 17} ${cx + wd} ${eyeY - 11}`} stroke="#E6C46A" strokeWidth="1.1" fill="none" opacity=".9" /></>}
      {style === "meisje" && <><path d={cap(1)} fill={hair} /><circle cx={cx - wd - 2} cy={eyeY - 6} r="4" fill={hair} /><circle cx={cx + wd + 2} cy={eyeY - 6} r="4" fill={hair} /></>}
      {laurel && <g fill="#6E8F4E">{Array.from({ length: 7 }, (_, i) => { const a = Math.PI * (0.1 + i * 0.13); return <ellipse key={i} cx={cx - Math.cos(a) * (wd + 1)} cy={eyeY - 9 - Math.sin(a) * 15} rx="3.4" ry="1.5" transform={`rotate(${(a * 180) / Math.PI - 60} ${cx - Math.cos(a) * (wd + 1)} ${eyeY - 9 - Math.sin(a) * 15})`} />; })}
        {Array.from({ length: 7 }, (_, i) => { const a = Math.PI * (0.9 - i * 0.13); return <ellipse key={`b${i}`} cx={cx - Math.cos(a) * (wd + 1)} cy={eyeY - 9 - Math.sin(a) * 15} rx="3.4" ry="1.5" transform={`rotate(${(a * 180) / Math.PI + 60} ${cx - Math.cos(a) * (wd + 1)} ${eyeY - 9 - Math.sin(a) * 15})`} />; })}</g>}
      </g>
      {/* lijf */}
      <path d={child ? "M14 120C17 101 31 94 50 93C69 94 83 101 86 120Z" : "M4 120C7 98 25 89 50 88C75 89 93 98 96 120Z"} fill={`url(#${id}tg)`} />
      {male ? (
        <>
          <path d={child ? "M22 104C38 107 54 112 64 120H50C42 114 30 110 20 109Z" : "M14 100C34 104 54 110 70 120H52C42 113 26 108 11 107Z"} fill={togaD} opacity=".8" />
          <path d={child ? "M30 99C40 103 52 104 60 99" : "M24 95C38 101 56 102 70 95"} fill="none" stroke={togaD} strokeWidth="1.2" opacity=".7" />
          {(rank === "senator" || child) && <path d={child ? "M20 108C34 111 50 116 60 120" : "M12 104C32 108 52 114 66 120"} fill="none" stroke="#7A3E7E" strokeWidth={child ? 2 : 3} opacity=".85" />}
          {rank === "ridder" && <path d="M62 120V96" stroke="#7A3E7E" strokeWidth="1.6" opacity=".8" />}
          {child && <circle cx="50" cy="101" r="3.6" fill="#D9B45A" stroke="#9C7A2E" strokeWidth="0.8" />}
        </>
      ) : (
        <>
          <path d={child ? "M16 120C22 104 34 98 50 98" : "M6 120C12 100 28 92 46 90C40 98 36 108 34 120Z"} fill={shade(toga, -0.08)} opacity=".9" />
          <path d={child ? "M38 98C44 102 56 102 62 98" : "M36 92C42 97 58 97 64 92"} fill="none" stroke={shade(toga, -0.2)} strokeWidth="1" />
          {!child && <path d="M42 94c2 3 14 3 16 0" fill="none" stroke="#D9B45A" strokeWidth="1.1" />}
        </>
      )}
      {/* papierkorrel over alles, zodat het als een geschilderde kaart oogt */}
      <rect width="100" height="120" filter={`url(#${id}paper)`} fill="#fff" />
    </svg>
  );
}

/** Een personage als speelkaart: portret, naam, en daaronder wat je over hem weet. */
export function PortraitCard({ children, name, sub, tint, dead, portrait, onClick, highlight }: {
  children?: React.ReactNode; name: string; sub?: string; tint: string; dead?: boolean; portrait: React.ReactNode; onClick?: () => void; highlight?: boolean;
}) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag onClick={onClick} className={`group flex w-full flex-col overflow-hidden rounded-2xl border-2 bg-bg text-left shadow-soft transition ${onClick ? "hover:-translate-y-0.5" : ""} ${highlight ? "ring-2 ring-[#D4A537]" : ""}`} style={{ borderColor: tint }}>
      <div className="relative" style={{ background: tint }}>
        <div className="m-1.5 overflow-hidden rounded-xl border border-white/60">{portrait}</div>
        {dead && <span className="absolute right-3 top-3 rounded-full bg-ink/70 px-2 text-xs font-bold text-white">†</span>}
      </div>
      <div className="px-2.5 pb-2.5 pt-1.5">
        <b className="block font-display leading-tight">{name}</b>
        {sub && <span className="block text-xs text-mute">{sub}</span>}
        {children}
      </div>
    </Tag>
  );
}
