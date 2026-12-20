// Diepgang in de campagne: facties met een geheugen, keerpunten uit de geschiedenis,
// deugden (dignitas, pietas, gloria) en beloften en vetes die je erfgenaam overneemt.
// Alles hier zijn pure regels op de wereldtoestand, zodat de sims ze kunnen draaien.
import { CARDS, upgradeCard, type Card } from "../zitting/logic";
import { CHARS, charDef, news, rnd, applyRelPublic, strongestRival, type World, type ActiveEvent, type EventChoice, type Encounter } from "./world";

const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
const sgn = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "±0");
const alive = (w: World, id: string) => !!w.chars[id]?.alive;

// ---------- nieuwe kaarten ----------
// Kaarten die je verdient met keerpunten, deugden en de steun van een factie.
const NEW_CARDS: Record<string, Card> = {
  // facties
  f_opt: { id: "f_opt", name: "Steun van de optimaten", latin: "Auctoritas patrum", cost: 1, rhet: "arg", appeal: "traditie",
    zaal: { sway: 1, pledge: 2 }, gangName: "Een woord van de oude families", gang: { pledge: 3, scandal: 1 } },
  f_pop: { id: "f_pop", name: "Het volk achter je", latin: "Vox populi", cost: 2, rhet: "arg", appeal: "veiligheid",
    zaal: { swayAppeal: 1, draw: 1 }, gangName: "Een volle Forum", gang: { swayAppeal: 2, scandal: 2 } },
  f_eq: { id: "f_eq", name: "Geld van de publicani", latin: "Societates publicanorum", cost: 0, rhet: null, appeal: "geld",
    zaal: { denarii: 20, draw: 1 }, gangName: "Een lening zonder rente", gang: { sway: 4, denarii: -20, scandal: 1 } },
  // deugden
  dignitas: { id: "dignitas", name: "Dignitas", latin: "Je aanzien spreekt voor je", cost: 1, rhet: "ex", appeal: "traditie",
    zaal: { sway: 2, pledge: 1 }, gangName: "Je rang laten voelen", gang: { sway: 3, scandal: 1 } },
  pietas: { id: "pietas", name: "Pietas", latin: "Plicht tegenover goden, vaderland en familie", cost: 0, rhet: null, appeal: null,
    zaal: { pledge: 1, draw: 1 }, gangName: "Een gelofte in de tempel", gang: { pledge: 2, ap: 1, scandal: 1 } },
  gloria: { id: "gloria", name: "Gloria", latin: "Je naam klinkt overal", cost: 1, rhet: "per", appeal: "eer",
    zaal: { swayAppeal: 1 }, gangName: "Je veteranen op de tribune", gang: { swayAppeal: 2, scandal: 1 } },
  // keerpunten
  slavenoorlog: { id: "slavenoorlog", name: "Veteraan van de slavenoorlog", latin: "Bellum servile", cost: 1, rhet: "arg", appeal: "veiligheid",
    zaal: { sway: 2 }, gangName: "Oud-soldaten met een verhaal", gang: { swayAppeal: 1, scandal: 1 } },
  misericordia: { id: "misericordia", name: "Misericordia", latin: "Genade voor de overwonnenen", cost: 1, rhet: "ex", appeal: "eer",
    zaal: { sway: 1, pledge: 1, draw: 1 }, gangName: "Vrijgelaten slaven als cliënten", gang: { pledge: 2, scandal: 1 } },
  consultum: { id: "consultum", name: "Het uiterste besluit", latin: "Videant consules", cost: 1, rhet: "per", appeal: "traditie",
    zaal: { sway: 2, pledge: 1 }, gangName: "Lictoren bij de kerker", gang: { sway: 3, ap: 1, scandal: 2 } },
  custodia: { id: "custodia", name: "Geen straf zonder proces", latin: "Provocatio ad populum", cost: 1, rhet: "arg", appeal: "traditie",
    zaal: { sway: 1, draw: 1 }, gangName: "Een beroep op het volk", gang: { swayAppeal: 1, scandal: 1 } },
  indicium: { id: "indicium", name: "De lijst van samenzweerders", latin: "Indicium", cost: 1, rhet: null, appeal: null,
    zaal: { cancel: true, draw: 1 }, gangName: "Een naam laten vallen", gang: { sway: 4, cancel: true, scandal: 2 } },
  alea: { id: "alea", name: "Alea iacta est", latin: "De teerling is geworpen", cost: 2, rhet: "per", appeal: "eer",
    zaal: { sway: 3, draw: 1 }, gangName: "Legioenen bij de brug", gang: { swayAppeal: 3, scandal: 3 } },
  respublica: { id: "respublica", name: "Pro re publica", latin: "Voor de staat, tegen één man", cost: 1, rhet: "arg", appeal: "traditie",
    zaal: { sway: 2, pledge: 2 }, gangName: "Een lijst van verdachten", gang: { pledge: 3, sway: 1, scandal: 1 } },
  otium: { id: "otium", name: "Otium cum dignitate", latin: "Rust met waardigheid", cost: 0, rhet: "ex", appeal: null,
    zaal: { draw: 2 }, gangName: "Brieven naar beide kampen", gang: { pledge: 1, ap: 1, scandal: 1 } },
};
for (const c of Object.values(NEW_CARDS)) { CARDS[c.id] = c; CARDS[c.id + "+"] = upgradeCard(c); }

// ---------- facties ----------
export type Party = "opt" | "pop" | "eq";
export const PARTY_IDS: Party[] = ["opt", "pop", "eq"];
export const PARTIES: Record<Party, { name: string; short: string; leaders: string[]; wants: string; card: string; color: string; hostile: string; friendly: string }> = {
  opt: { name: "Optimaten", short: "optimaten", leaders: ["cato", "cicero"], color: "#9DB4C0",
    wants: "Het gezag van de senaat, de zeden van de voorouders, en geen man boven de wet.", card: "f_opt",
    friendly: "In de senaat en in de jury buigen de oude families naar je toe.", hostile: "Ze zoeken een reden om je aan te klagen. Al bij 2 Infamia ben je kwetsbaar." },
  pop: { name: "Populares", short: "populares", leaders: ["caesar", "clodius", "catilina"], color: "#E3A587",
    wants: "Graan, land en schuldkwijtschelding voor het volk, en macht voor de tribunen.", card: "f_pop",
    friendly: "Het stadsvolk en de jonge senatoren staan achter je.", hostile: "Het volk jouwt je uit op het Forum: je verliest soms Faam." },
  eq: { name: "Ridders", short: "ridders", leaders: ["crassus"], color: "#E6C86E",
    wants: "Belastingpacht, veilige handel in het oosten en een plaats in de rechtbanken.", card: "f_eq",
    friendly: "De belastingpachters sturen je elk jaar een deel van de winst.", hostile: "De bankiers eisen hun leningen op: elk jaar −15 denarii." },
};

export type Vote = { year: number; item: string; name: string; side: "voor" | "tegen"; by: string; d: Partial<Record<Party, number>> };

// ---------- deugden ----------
export type Virtue = "dignitas" | "pietas" | "gloria";
export const VIRTUE_IDS: Virtue[] = ["dignitas", "pietas", "gloria"];
export const VIRTUES: Record<Virtue, { name: string; text: string; from: string }> = {
  dignitas: { name: "Dignitas", text: "Je rang en aanzien", from: "ambten, wetten en winnen in de senaat" },
  pietas: { name: "Pietas", text: "Plicht tegenover goden, familie en vrienden", from: "beloften houden, trouwen, tempels en graan voor het volk" },
  gloria: { name: "Gloria", text: "Roem door daden", from: "overwinningen, veroveringen, spelen en theaters" },
};
export const VIRTUE_CARD_AT = 5;
export const VIRTUE_MAX = 10;
/** Wie welke deugd waardeert (+) of juist niet kan uitstaan (−). */
export const VALUES: Record<string, Partial<Record<Virtue, 1 | -1>>> = {
  cato: { dignitas: 1, pietas: 1, gloria: -1 },
  cicero: { dignitas: 1, pietas: 1 },
  pompeius: { gloria: 1 },
  caesar: { gloria: 1, pietas: 1 },
  crassus: { gloria: -1 },
  clodius: { dignitas: -1, gloria: 1 },
  catilina: { dignitas: -1 },
};
/** Welke kaarten je na een overwinning vaker aangeboden krijgt, per deugd. */
const VIRTUE_THEME: Record<Virtue, string[]> = {
  dignitas: ["exemplum", "cincinnatus", "gezag", "getuige", "veto"],
  pietas: ["clientela", "peroratio", "getuige", "cincinnatus"],
  gloria: ["triomf", "eer", "galliers", "brood"],
};

// ---------- beloften en keerpunten ----------
export type Promise = { id: string; kind: string; to: string; text: string; due: number; by: string; amount?: number; vote?: string };
export type Mark = { id: string; year: number; text: string; by: string };

export type Politics = {
  standing: Record<Party, number>;
  votes: Vote[];
  virtues: Record<Virtue, number>;
  promises: Promise[];
  marks: Mark[];
  feuds: string[];
};

/** Oude opgeslagen spellen hadden dit nog niet. */
export function ensurePolitics(w: World): Politics {
  if (!w.pol) w.pol = { standing: { opt: 0, pop: 0, eq: 0 }, votes: [], virtues: { dignitas: 1, pietas: 1, gloria: 0 }, promises: [], marks: [], feuds: [] };
  return w.pol;
}

export function initPolitics(w: World, origin: string, factio: number) {
  const pol = ensurePolitics(w);
  pol.standing = { opt: factio < 0 ? 1 : factio > 0 ? -1 : 0, pop: factio > 0 ? 1 : factio < 0 ? -1 : 0, eq: origin === "novus" ? 1 : 0 };
  pol.virtues = { dignitas: origin === "patricier" ? 3 : 1, pietas: 1, gloria: origin === "soldaat" ? 2 : 0 };
}

// ---------- deugden ----------
export function addVirtue(w: World, v: Virtue, n: number, lines?: string[]) {
  const pol = ensurePolitics(w);
  const before = pol.virtues[v];
  pol.virtues[v] = clamp(before + n, 0, VIRTUE_MAX);
  const d = pol.virtues[v] - before;
  if (!d) return;
  const card = before < VIRTUE_CARD_AT && pol.virtues[v] >= VIRTUE_CARD_AT ? ` Kaart erbij: ${CARDS[v].name}.` : before >= VIRTUE_CARD_AT && pol.virtues[v] < VIRTUE_CARD_AT ? ` Je verliest de kaart ${CARDS[v].name}.` : "";
  const t = `${sgn(d)} ${VIRTUES[v].name}.${card}`;
  if (lines) lines.push(t); else if (card) news(w, t.trim(), d > 0 ? "good" : "bad");
}

/** De sterkste deugd vanaf 4: daar gaan je beloningen naartoe. */
export function rewardBias(w: World): string[] | undefined {
  const pol = ensurePolitics(w);
  const best = [...VIRTUE_IDS].sort((a, b) => pol.virtues[b] - pol.virtues[a])[0];
  return pol.virtues[best] >= 4 ? VIRTUE_THEME[best] : undefined;
}

// ---------- facties ----------
export function standing(w: World, p: Party) { return ensurePolitics(w).standing[p]; }

function shiftParty(w: World, d: Partial<Record<Party, number>>, lines: string[]) {
  const pol = ensurePolitics(w);
  const bits: string[] = [];
  for (const p of PARTY_IDS) {
    const n = d[p]; if (!n) continue;
    const before = pol.standing[p];
    pol.standing[p] = clamp(before + n, -5, 5);
    const got = pol.standing[p] - before; if (!got) continue;
    let tail = "";
    if (before < 3 && pol.standing[p] >= 3) tail = ` (kaart erbij: ${CARDS[PARTIES[p].card].name})`;
    else if (before > -3 && pol.standing[p] <= -3) tail = " (nu tegen je)";
    bits.push(`${PARTIES[p].name} ${sgn(got)}${tail}`);
  }
  if (bits.length) lines.push(bits.join(", ") + ".");
}
export const shiftPartyPublic = shiftParty;

/** Hoe de facties de zalen kleuren: per groep een verschuiving. */
export function partyLean(w: World, kind: "senate" | "trial" | "election"): Record<string, number> {
  const s = (p: Party) => clamp(Math.trunc(standing(w, p) / 3), -2, 2);
  if (kind === "senate") return { adel: s("opt"), ridders: s("eq"), jongeren: s("pop"), twijfelaars: Math.abs(standing(w, "pop")) >= 4 ? Math.sign(standing(w, "pop")) : 0 };
  if (kind === "trial") return { senatoren: s("opt"), jridders: s("eq"), aerarii: s("pop") };
  return { midden: s("opt"), eqcent: s("eq"), klasse1: Math.abs(standing(w, "eq")) >= 4 ? Math.sign(standing(w, "eq")) : 0, twijfelaars: s("pop") };
}

/** Kaarten die bij je reputatie horen: steun van facties en sterke deugden. */
export function politicsCards(w: World): string[] {
  const pol = ensurePolitics(w);
  const out: string[] = [];
  for (const p of PARTY_IDS) if (pol.standing[p] >= 3) out.push(PARTIES[p].card);
  for (const v of VIRTUE_IDS) if (pol.virtues[v] >= VIRTUE_CARD_AT) out.push(v);
  return out;
}

/** Wat een factie nog weet: de laatste stemmingen die hen raakten. */
export function memoryOf(w: World, p: Party, n = 3): Vote[] {
  return ensurePolitics(w).votes.filter((v) => (v.d[p] ?? 0) !== 0).slice(-n).reverse();
}
export function voteLine(v: Vote, p: Party, w: World) {
  const who = v.by === w.player.name ? "je" : `je vader ${v.by.split(" ")[0]}`;
  return `In ${v.year} v.Chr. stemde ${who} ${v.side === "voor" ? "vóór" : "tegen"} ${v.name} (${PARTIES[p].name} ${sgn(v.d[p] ?? 0)}).`;
}

// ---------- de agenda van de facties: stemmingen in de senaat ----------
export type AgendaItem = {
  id: string; name: string; text: string; from: number; to: number;
  stance: Partial<Record<Party, number>>; rel?: Record<string, number>; needs?: string[];
};
export const AGENDA: AgendaItem[] = [
  { id: "tribuni", name: "het herstel van de tribunen", from: 72, to: 70,
    text: "Sulla brak de macht van de volkstribunen. Nu willen de populares hun veto en hun wetten terug. De optimaten zien er het begin van de chaos in.",
    stance: { pop: 2, opt: -2 }, rel: { caesar: 1, cato: -1 } },
  { id: "iudicia", name: "de Lex Aurelia iudiciaria", from: 69, to: 67,
    text: "Na het schandaal rond Verres in Sicilië: de jury's worden gedeeld tussen senatoren, ridders en schatkistburgers. De senaat verliest zijn rechtbanken.",
    stance: { eq: 2, pop: 1, opt: -2 }, rel: { crassus: 1, cicero: 1 } },
  { id: "manilia", name: "de Lex Manilia", from: 66, to: 64, needs: ["pompeius"],
    text: "Pompeius moet het opperbevel krijgen tegen koning Mithridates in het oosten. De ridders willen hun handel in Asia veilig; Cato vreest een koning in wording.",
    stance: { eq: 2, pop: 1, opt: -2 }, rel: { pompeius: 1, cato: -1 } },
  { id: "rullus", name: "de landwet van Rullus", from: 63, to: 61,
    text: "Tien commissarissen krijgen vijf jaar macht om land te kopen en te verdelen onder arme burgers. Cicero noemt het een koningschap in vermomming.",
    stance: { pop: 2, opt: -2, eq: -1 }, rel: { caesar: 1, cicero: -1 } },
  { id: "asia", name: "de korting voor de publicani", from: 60, to: 58,
    text: "De belastingpachters van Asia boden te veel voor hun contract en willen een derde terug. Crassus steunt ze. Cato vindt dat een contract een contract is.",
    stance: { eq: 3, opt: -2 }, rel: { crassus: 1, cato: -1 } },
  { id: "julia", name: "de Lex Julia agraria", from: 57, to: 55,
    text: "Land in Campania voor de veteranen van Pompeius en voor arme burgers met drie kinderen. Caesar dient de wet in; Cato spreekt tot de zon ondergaat.",
    stance: { pop: 2, eq: 1, opt: -3 }, rel: { caesar: 1, pompeius: 1, cato: -1 } },
  { id: "trebonia", name: "de Lex Trebonia", from: 54, to: 52,
    text: "Vijf jaar commando voor Pompeius in Hispania en voor Crassus in Syrië. Cato laat zich liever van het Forum slepen dan dat hij zwijgt.",
    stance: { eq: 1, pop: 1, opt: -2 }, rel: { pompeius: 1, crassus: 1, cato: -1 } },
  { id: "terugroeping", name: "de terugroeping van Caesar", from: 51, to: 49, needs: ["caesar"],
    text: "De consul Marcellus wil Caesar een opvolger in Gallië geven voor zijn tijd erop zit. Zonder commando kan Caesar worden aangeklaagd, en dat weet hij.",
    stance: { opt: 3, pop: -3 }, rel: { cato: 1, caesar: -2, pompeius: 1 } },
];
const agendaItem = (id: string) => AGENDA.find((a) => a.id === id)!;

function voteEffect(it: AgendaItem, side: "voor" | "tegen", mult: number) {
  const k = (side === "voor" ? 1 : -1) * mult;
  const d: Partial<Record<Party, number>> = {};
  for (const p of PARTY_IDS) if (it.stance[p]) d[p] = it.stance[p]! * k;
  const rel: Record<string, number> = {};
  for (const [c, n] of Object.entries(it.rel ?? {})) rel[c] = side === "voor" ? n : -n;
  return { d, rel };
}
const effText = (d: Partial<Record<Party, number>>) => PARTY_IDS.filter((p) => d[p]).map((p) => `${PARTIES[p].name} ${sgn(d[p]!)}`).join(", ");

/** Een stem uitbrengen: de facties onthouden het. */
export function castVote(w: World, id: string, side: "voor" | "tegen", mult: number, lines: string[]) {
  const it = agendaItem(id);
  const pol = ensurePolitics(w);
  const { d, rel } = voteEffect(it, side, mult);
  shiftParty(w, d, lines);
  applyRelPublic(w, rel, lines);
  pol.votes.push({ year: w.year, item: id, name: it.name, side, by: w.player.name, d });
  // De oude as tussen optimaten en populares schuift mee
  const tilt = (d.pop ?? 0) - (d.opt ?? 0);
  if (Math.abs(tilt) >= 3) w.player.factio = clamp(w.player.factio + Math.sign(tilt), -3, 3);
  // Beloften die aan deze stemming hangen
  for (const pr of [...pol.promises]) if (pr.vote === id) settlePromise(w, pr, side === "voor", lines);
  news(w, `Je stemt ${side === "voor" ? "vóór" : "tegen"} ${it.name}.`, "note");
}

function agendaEvent(w: World, it: AgendaItem): ActiveEvent {
  const inRome = w.player.loc === "latium";
  const vEff = voteEffect(it, "voor", 1), tEff = voteEffect(it, "tegen", 1);
  // De facties herinneren je eraan wat je eerder deed
  const pol = ensurePolitics(w);
  const last = [...pol.votes].reverse().find((v) => PARTY_IDS.some((p) => (v.d[p] ?? 0) !== 0 && (it.stance[p] ?? 0) !== 0));
  const p = last ? PARTY_IDS.find((x) => (last.d[x] ?? 0) !== 0 && (it.stance[x] ?? 0) !== 0)! : null;
  const mem = last && p ? ` De ${PARTIES[p].short} zijn niet vergeten dat ${last.by === w.player.name ? "je" : `je vader ${last.by.split(" ")[0]}`} in ${last.year} v.Chr. ${last.side === "voor" ? "vóór" : "tegen"} ${last.name} stemde.` : "";
  const leader = (side: "voor" | "tegen") => foeFor(w, it, side);
  const away = inRome ? undefined : "Je bent niet in Rome; je stemt via een vriend";
  const chs: EventChoice[] = [
    { id: "voor", label: "Stem vóór", detail: `${effText(vEff.d)}.` },
    { id: "tegen", label: "Stem tegen", detail: `${effText(tEff.d)}.` },
    { id: "spreekvoor", label: "Spreek vóór de wet", detail: `Een senaatszitting tegen ${charDef(leader("voor")).short}. Winst telt dubbel, en +1 Dignitas.`, disabled: away },
    { id: "spreektegen", label: "Spreek tegen de wet", detail: `Een senaatszitting tegen ${charDef(leader("tegen")).short}. Winst telt dubbel, en +1 Dignitas.`, disabled: away },
    { id: "weg", label: "Blijf weg", detail: "Niemand onthoudt iets, maar je laat ook niets zien: −1 Dignitas." },
  ];
  return { id: `stemming:${it.id}`, kind: "stemming", title: `Stemming: ${it.name[0].toUpperCase() + it.name.slice(1)}`,
    text: `${it.text}${mem}`, choices: chs, who: Object.keys(it.rel ?? {}).find((c) => alive(w, c)) };
}

/** Tegen wie je spreekt: de leider van de factie die het meest verliest. */
function foeFor(w: World, it: AgendaItem, side: "voor" | "tegen"): string {
  const { d } = voteEffect(it, side, 1);
  const worst = [...PARTY_IDS].sort((a, b) => (d[a] ?? 0) - (d[b] ?? 0))[0];
  return PARTIES[worst].leaders.find((c) => alive(w, c)) ?? strongestRival(w) ?? "cato";
}

// ---------- beloften ----------
let pseq = 0;
export function promise(w: World, kind: string, to: string, text: string, dueIn: number, extra: Partial<Promise> = {}) {
  const pol = ensurePolitics(w);
  if (pol.promises.some((p) => p.kind === kind && p.to === to)) return;
  pol.promises.push({ id: `${kind}-${w.turn}-${pseq++ % 1000}`, kind, to, text, due: w.turn + dueIn, by: w.player.name, ...extra });
}

function settlePromise(w: World, pr: Promise, kept: boolean, lines: string[]) {
  const pol = ensurePolitics(w);
  pol.promises = pol.promises.filter((x) => x.id !== pr.id);
  const to = charDef(pr.to).short;
  if (kept) {
    lines.push(`Je houdt je woord aan ${to}.`);
    applyRelPublic(w, { [pr.to]: 1 }, lines);
    addVirtue(w, "pietas", 1, lines);
  } else {
    lines.push(`Je breekt je belofte aan ${to}. Dat vergeet hij niet, en zijn familie ook niet.`);
    applyRelPublic(w, { [pr.to]: -3 }, lines);
    addVirtue(w, "pietas", -2, lines);
    if (!pol.feuds.includes(pr.to)) pol.feuds.push(pr.to);
    news(w, `Je breekt je belofte aan ${to}.`, "bad", { who: pr.to });
  }
}

function promiseEvent(w: World, pr: Promise): ActiveEvent {
  const to = charDef(pr.to);
  const dad = pr.by !== w.player.name ? `Je vader ${pr.by.split(" ")[0]} beloofde het ooit. ${to.short} vindt dat de belofte nu op jou rust. ` : "";
  const p = w.player;
  let text = "", keep: EventChoice, brk: EventChoice;
  const extra: EventChoice[] = [];
  switch (pr.kind) {
    case "lening":
      text = `${dad}${to.short} komt zijn geld halen: ${pr.amount} denarii, met rente.`;
      keep = { id: "houd", label: `Betaal ${pr.amount} denarii`, detail: `${to.short} +1, +1 Pietas.`, disabled: p.denarii < (pr.amount ?? 0) ? "Te weinig denarii" : undefined };
      extra.push({ id: "uitstel", label: "Vraag uitstel", detail: `${to.short} −1. Over drie jaar komt hij terug, voor ${Math.round((pr.amount ?? 0) * 1.25)} denarii.` });
      brk = { id: "breek", label: "Weiger te betalen", detail: `${to.short} −3 en een vete, Ridders −2, −2 Pietas.` };
      break;
    case "crassus-consul":
      text = `${dad}${to.short} wil consul worden, samen met Pompeius. Hij herinnert je aan je belofte toen hij Spartacus versloeg: je stemmen en je geld voor zijn campagne.`;
      keep = { id: "houd", label: "Steun zijn campagne (25 denarii)", detail: `${to.short} +1, Ridders +1, +1 Pietas.`, disabled: p.denarii < 25 ? "Te weinig denarii" : undefined };
      brk = { id: "breek", label: "Laat hem vallen", detail: `${to.short} −3 en een vete, −2 Pietas.` };
      break;
    case "schoonvader":
      text = `${dad}Je schoonvader ${to.short} vraagt je om steun: hij wil een wet door de senaat krijgen en rekent op de stemmen van zijn schoonfamilie.`;
      keep = { id: "houd", label: "Sta naast je schoonvader", detail: `${to.short} +1, +1 Pietas. De tegenpartij van ${to.short} onthoudt het.` };
      brk = { id: "breek", label: "Je hebt je eigen koers", detail: `${to.short} −3 en een vete, −2 Pietas.` };
      break;
    default:
      text = `${dad}${to.short} herinnert je aan je belofte: ${pr.text}`;
      keep = { id: "houd", label: "Houd je woord", detail: "+1 Pietas." };
      brk = { id: "breek", label: "Breek je woord", detail: `${to.short} −3, −2 Pietas.` };
  }
  return { id: `belofte:${pr.id}`, kind: "belofte", who: pr.to, title: "Een belofte wordt opgeëist", text, choices: [keep, ...extra, brk] };
}

function promiseChoice(w: World, pr: Promise, choice: string, lines: string[]) {
  const p = w.player;
  if (choice === "uitstel") {
    pr.due = w.turn + 1; pr.amount = Math.round((pr.amount ?? 0) * 1.25);
    applyRelPublic(w, { [pr.to]: -1 }, lines);
    lines.push(`${charDef(pr.to).short} geeft je uitstel, tegen rente.`);
    return;
  }
  const kept = choice === "houd";
  if (kept) {
    if (pr.kind === "lening") { p.denarii -= pr.amount ?? 0; lines.push(`−${pr.amount} denarii.`); }
    if (pr.kind === "crassus-consul") { p.denarii -= 25; shiftParty(w, { eq: 1 }, lines); }
    if (pr.kind === "schoonvader") {
      const f = charDef(pr.to).faction;
      shiftParty(w, f === "opt" ? { opt: 1, pop: -1 } : f === "pop" ? { pop: 1, opt: -1 } : { eq: 1 }, lines);
    }
  } else if (pr.kind === "lening") shiftParty(w, { eq: -2 }, lines);
  settlePromise(w, pr, kept, lines);
}

/** Na een huwelijk in een machtige familie verwacht je schoonvader iets terug. */
export function promiseOnMarriage(w: World) {
  const f = w.player.spouseOf;
  if (f && alive(w, f)) promise(w, "schoonvader", f, "steun voor je schoonvader in de senaat", 2);
}

// ---------- keerpunten uit de geschiedenis ----------
// Op vaste momenten dwingt de geschiedenis je tot een keuze. Die kleurt de rest van je leven:
// een kaart in je stapel, een plek in het geheugen van de facties, soms een rekening die later komt.
type KP = { id: string; year: number; title: string; when?: (w: World) => boolean };
export const KEERPUNTEN: KP[] = [
  { id: "spartacus", year: 72, title: "De opstand van Spartacus" },
  { id: "catilina", year: 66, title: "Een nachtelijke uitnodiging", when: (w) => alive(w, "catilina") },
  { id: "catilinarii", year: 63, title: "Wat te doen met de samenzweerders?" },
  { id: "clodia", year: 57, title: "De wraak van Clodius", when: (w) => !!w.flags.doodvonnis && alive(w, "clodius") },
  { id: "burgeroorlog", year: 51, title: "Caesar of Pompeius", when: (w) => alive(w, "caesar") && alive(w, "pompeius") },
];

function mark(w: World, id: string, text: string) {
  ensurePolitics(w).marks.push({ id, year: w.year, text, by: w.player.name });
}
function giveCard(w: World, id: string, lines: string[]) {
  w.deck.push(id);
  lines.push(`Kaart erbij: ${CARDS[id].name}.`);
}

function kpEvent(w: World, id: string): ActiveEvent | null {
  const kp = KEERPUNTEN.find((k) => k.id === id);
  if (!kp) return null;
  const inRome = w.player.loc === "latium";
  const notRome = inRome ? undefined : "Je bent niet in Rome";
  const base = { id: `kp:${id}`, kind: "keerpunt" as const, title: kp.title };
  switch (id) {
    case "spartacus":
      return { ...base, who: "crassus",
        text: "Een gladiator uit Capua, Spartacus, heeft zeventigduizend slaven op de been gebracht. Twee consulaire legers zijn verslagen, Campania brandt. Crassus biedt aan de opstand neer te slaan als de senaat hem het commando geeft, en hij vraagt wie er achter hem staat.",
        choices: [
          { id: "legaat", label: "Dien als legaat in het leger", detail: "Een veldslag tegen Spartacus. Winst: +2 Faam, Gloria, en de kaart Veteraan van de slavenoorlog.", disabled: notRome },
          { id: "crassus", label: "Beloof Crassus je steun", detail: "Crassus +1 en machtiger. Hij zal je er later aan herinneren." },
          { id: "genade", label: "Pleit voor genade voor de gevangenen", detail: "Populares +2, Optimaten −1, Crassus −1, +1 Pietas. Kaart: Misericordia." },
          { id: "landgoed", label: "Bescherm je eigen landgoederen", detail: "+20 denarii, −1 Faam, −1 Gloria." },
        ] };
    case "catilina":
      return { ...base, who: "catilina",
        text: "Catilina, verarmd en verbitterd na zijn verloren verkiezingen, nodigt je uit voor een nachtelijke bijeenkomst in het huis van Laeca. Hij belooft schuldkwijtschelding voor het volk en ambten voor zijn vrienden. Wie meedoet, zweert een eed. Het ruikt naar een staatsgreep.",
        choices: [
          { id: "mee", label: "Zweer de eed", detail: "+2 Infamia, +60 denarii, Populares +1. Je belooft te zwijgen. Als het uitkomt…" },
          { id: "verraad", label: "Waarschuw Cicero", detail: "Cicero wordt een vriend (+2), +1 Faam, Optimaten +1. Catilina is je vijand." },
          { id: "zwijg", label: "Zeg niets", detail: "Niets, voorlopig." },
        ] };
    case "catilinarii":
      if (w.flags.samenzweerder && !w.flags.eedGebroken) return { ...base, who: "cicero", title: "Je naam staat op de lijst",
        text: "De samenzwering is ontmaskerd. Gallische gezanten hebben brieven met zegels aan Cicero gegeven, en jouw naam staat erin. De senaat vergadert in de tempel van Concordia. Wat doe je?",
        choices: [
          { id: "verraad", label: "Getuig tegen je kameraden", detail: "Je redt jezelf: −1 Infamia, Populares −3, −2 Pietas, Catilina −3. Kaart: De lijst van samenzweerders." },
          { id: "ontken", label: "Ontken alles", detail: `Een proces op het Forum tegen ${alive(w, "cicero") ? "Cicero" : "de consul"}. Verlies je met 5 of meer Infamia, dan volgt ballingschap.` },
          { id: "vlucht", label: "Vlucht naar het leger van Catilina", detail: "Je loopbaan is voorbij. Je erfgenaam neemt het over." },
        ] };
      return { ...base, who: "cato",
        text: `December 63 v.Chr. De samenzweerders van Catilina zitten gevangen.${w.flags.catilinaVerraden ? " Dankzij jouw waarschuwing wist Cicero alles op tijd." : ""} Moeten ze sterven zonder proces? Caesar pleit voor levenslange bewaking in Italiaanse steden. Dan staat Cato op.`,
        choices: [
          { id: "spreek", label: "Spreek als Cato: de doodstraf", detail: "Een senaatszitting tegen Caesar. Winst: Optimaten +3, +2 Dignitas, kaart Het uiterste besluit. Maar Clodius onthoudt wie burgers zonder proces doodde.", disabled: notRome },
          { id: "dood", label: "Stem voor de doodstraf", detail: "Optimaten +2, Populares −2, kaart Het uiterste besluit. Iemand zal dit later tegen je gebruiken." },
          { id: "mild", label: "Steun Caesar: geen straf zonder proces", detail: "Populares +2, Optimaten −1, Caesar +1, +1 Pietas. Kaart: Geen straf zonder proces." },
        ] };
    case "clodia":
      return { ...base, who: "clodius",
        text: `Clodius is volkstribuun en laat een wet aannemen: wie een Romeins burger zonder proces ter dood bracht, wordt verbannen. Hij noemt geen namen. Dat hoeft ook niet: iedereen weet hoe ${w.flags.doodvonnisErf ? "je vader" : "je"} in december 63 stemde.`,
        choices: [
          { id: "proces", label: "Verdedig je op het Forum", detail: "Een proces tegen Clodius. Verlies je met 5 of meer Infamia, dan volgt ballingschap." },
          { id: "ballingschap", label: "Ga een jaar naar Thessalonica", detail: "Je slaat dit jaar over (geen acties), −1 Faam. Je komt terug als martelaar: +1 Pietas, Optimaten +1." },
          { id: "omkopen", label: "Koop zijn bendes af (50 denarii)", detail: "Clodius +1, −2 Dignitas.", disabled: w.player.denarii < 50 ? "Te weinig denarii" : undefined },
        ] };
    case "burgeroorlog":
      return { ...base, who: "caesar",
        text: "Caesar staat met zijn legioenen in Gallië, Pompeius met de zijne in Italië. Iedere senator moet kiezen. Wie nu twijfelt, wordt door beide kanten gewantrouwd.",
        choices: [
          { id: "caesar", label: "Kies Caesar", detail: "Caesar +2, Pompeius −2, Cato −2, Populares +2, Optimaten −3. Kaart: Alea iacta est." },
          { id: "senaat", label: "Kies Pompeius en de senaat", detail: "Pompeius +2, Cato +1, Caesar −2, Optimaten +2, Populares −2. Kaart: Pro re publica." },
          { id: "midden", label: "Bemiddel, zoals Cicero", detail: "Cicero +1, +1 Dignitas. Kaart: Otium cum dignitate." },
        ] };
  }
  return null;
}

/** Een keuze in een keerpunt. Geeft soms een confrontatie terug. */
function kpChoice(w: World, id: string, choice: string, lines: string[]): Encounter | "exile" | null {
  const p = w.player;
  switch (id) {
    case "spartacus":
      if (choice === "legaat") { mark(w, "spartacus", "Vocht als legaat tegen Spartacus"); return { kind: "battle", prov: "campania", enemy: "slaven van Spartacus", str: 6, source: "spartacus", conquer: false }; }
      if (choice === "crassus") {
        applyRelPublic(w, { crassus: 1 }, lines); w.chars.crassus.power += 2;
        promise(w, "crassus-consul", "crassus", "steun voor zijn consulaat", 1);
        lines.push("Crassus verslaat Spartacus. Zesduizend kruizen langs de Via Appia. Hij onthoudt dat je hem steunde, en dat hij nog iets van je tegoed heeft.");
        mark(w, "spartacus", "Steunde het commando van Crassus tegen Spartacus");
      } else if (choice === "genade") {
        shiftParty(w, { pop: 2, opt: -1 }, lines); applyRelPublic(w, { crassus: -1 }, lines); addVirtue(w, "pietas", 1, lines);
        giveCard(w, "misericordia", lines);
        lines.push("Crassus kruisigt ze toch. Maar in de Subura vertellen ze over de senator die het opnam voor slaven.");
        mark(w, "spartacus", "Pleitte voor genade voor de slaven van Spartacus");
      } else {
        p.denarii += 20; p.faam = Math.max(0, p.faam - 1); addVirtue(w, "gloria", -1, lines); lines.push("+20 denarii, −1 Faam.");
      }
      return null;
    case "catilina":
      if (choice === "mee") {
        p.infamia += 2; p.denarii += 60; p.factio = clamp(p.factio + 1, -3, 3); w.flags.samenzweerder = true;
        applyRelPublic(w, { catilina: 2, cicero: -1 }, lines); shiftParty(w, { pop: 1 }, lines); addVirtue(w, "dignitas", -1, lines);
        promise(w, "zwijgplicht", "catilina", "je zwijgt over de samenzwering", 99);
        lines.push("+2 Infamia, +60 denarii.");
        mark(w, "catilina", "Zwoer de eed van Catilina");
      } else if (choice === "verraad") {
        applyRelPublic(w, { cicero: 2, catilina: -3 }, lines); shiftParty(w, { opt: 1 }, lines); p.faam += 1; w.flags.catilinaVerraden = true;
        lines.push("+1 Faam. Cicero laat Catilina in de gaten houden.");
        mark(w, "catilina", "Waarschuwde Cicero voor Catilina");
      }
      return null;
    case "catilinarii":
      if (w.flags.samenzweerder && !w.flags.eedGebroken) {
        if (choice === "verraad") {
          w.flags.eedGebroken = true; p.infamia = Math.max(0, p.infamia - 1);
          shiftParty(w, { pop: -3 }, lines); addVirtue(w, "pietas", -2, lines); applyRelPublic(w, { catilina: -3 }, lines);
          const pr = ensurePolitics(w).promises.find((x) => x.kind === "zwijgplicht");
          if (pr) ensurePolitics(w).promises = ensurePolitics(w).promises.filter((x) => x !== pr);
          if (!ensurePolitics(w).feuds.includes("catilina")) ensurePolitics(w).feuds.push("catilina");
          giveCard(w, "indicium", lines);
          lines.push("Je redt je hachje. Je oude kameraden sterven in de kerker; hun families vergeten het nooit.");
          mark(w, "catilinarii", "Getuigde tegen de samenzweerders om zichzelf te redden");
          return null;
        }
        if (choice === "ontken") { mark(w, "catilinarii", "Stond terecht als samenzweerder"); return { kind: "trial", role: "defend", who: alive(w, "cicero") ? "cicero" : alive(w, "cato") ? "cato" : strongestRival(w) ?? "cicero", source: "kp:catilinarii" }; }
        return "exile";
      }
      if (choice === "spreek") return { kind: "senate", law: "kp:catilinarii", foe: alive(w, "caesar") ? "caesar" : strongestRival(w) ?? "caesar", source: "kp:catilinarii", side: "voor" };
      if (choice === "dood") {
        w.flags.doodvonnis = true; shiftParty(w, { opt: 2, pop: -2 }, lines); giveCard(w, "consultum", lines);
        lines.push("De samenzweerders worden in de kerker gewurgd. ‘Vixerunt’, zegt Cicero op het Forum: ze hebben geleefd.");
        mark(w, "catilinarii", "Stemde voor de dood van de samenzweerders");
      } else {
        shiftParty(w, { pop: 2, opt: -1 }, lines); applyRelPublic(w, { caesar: 1 }, lines); addVirtue(w, "pietas", 1, lines); giveCard(w, "custodia", lines);
        lines.push("Cato wint het debat. De samenzweerders sterven, maar jouw naam staat niet onder het vonnis.");
        mark(w, "catilinarii", "Pleitte met Caesar voor een proces voor de samenzweerders");
      }
      return null;
    case "clodia":
      if (choice === "proces") return { kind: "trial", role: "defend", who: "clodius", source: "kp:clodia" };
      if (choice === "ballingschap") {
        w.actions = 0; p.faam = Math.max(0, p.faam - 1); addVirtue(w, "pietas", 1, lines); shiftParty(w, { opt: 1 }, lines);
        lines.push("Je brengt een jaar door in Thessalonica en schrijft klagende brieven. Bij je terugkeer staat half Italië langs de weg.");
        mark(w, "clodia", "Ging in ballingschap voor de wet van Clodius");
      } else {
        p.denarii -= 50; applyRelPublic(w, { clodius: 1 }, lines); addVirtue(w, "dignitas", -2, lines);
        lines.push("Clodius' mannen vinden een ander doelwit.");
      }
      return null;
    case "burgeroorlog":
      if (choice === "caesar") {
        applyRelPublic(w, { caesar: 2, pompeius: -2, cato: -2 }, lines); shiftParty(w, { pop: 2, opt: -3 }, lines); giveCard(w, "alea", lines);
        w.flags.kantCaesar = true; mark(w, "burgeroorlog", "Koos de kant van Caesar");
      } else if (choice === "senaat") {
        applyRelPublic(w, { pompeius: 2, cato: 1, caesar: -2 }, lines); shiftParty(w, { opt: 2, pop: -2 }, lines); giveCard(w, "respublica", lines);
        w.flags.kantSenaat = true; mark(w, "burgeroorlog", "Koos de kant van Pompeius en de senaat");
      } else {
        applyRelPublic(w, { cicero: 1 }, lines); addVirtue(w, "dignitas", 1, lines); giveCard(w, "otium", lines);
        mark(w, "burgeroorlog", "Probeerde te bemiddelen tussen Caesar en Pompeius");
      }
      return null;
  }
  return null;
}

// ---------- aansluiting op de wereld ----------
/** Wat er dit jaar aan politiek op je wacht: keerpunten vooraan, beloften en stemmingen achteraan. */
export function politicsQueue(w: World): { front: string[]; back: string[] } {
  const pol = ensurePolitics(w);
  const front: string[] = [], back: string[] = [];
  for (const k of KEERPUNTEN) {
    if (w.flags["kp:" + k.id]) continue;
    if (w.year <= k.year && w.year > k.year - 3 && (!k.when || k.when(w))) front.push(`kp:${k.id}`);
  }
  for (const pr of pol.promises) {
    if (pr.vote) { if (w.turn > pr.due) { pol.promises = pol.promises.filter((x) => x !== pr); } continue; }
    if (pr.kind === "zwijgplicht") { if (!alive(w, "catilina")) pol.promises = pol.promises.filter((x) => x !== pr); continue; }
    if (!alive(w, pr.to)) { pol.promises = pol.promises.filter((x) => x !== pr); continue; }
    if (pr.due <= w.turn) back.push(`belofte:${pr.id}`);
  }
  const it = AGENDA.find((a) => !w.flags["stem:" + a.id] && w.year <= a.from && w.year >= a.to && (a.needs ?? []).every((c) => alive(w, c)));
  if (it) back.push(`stemming:${it.id}`);
  return { front, back };
}

/** Bouwt de gebeurtenis voor een politiek id, of null als het geen politiek is. */
export function politicsEvent(w: World, id: string): ActiveEvent | null | undefined {
  if (id.startsWith("kp:")) { const k = id.slice(3); w.flags[id] = true; return kpEvent(w, k); }
  if (id.startsWith("stemming:")) { const k = id.slice(9); w.flags["stem:" + k] = true; const it = AGENDA.find((a) => a.id === k); return it ? agendaEvent(w, it) : null; }
  if (id.startsWith("belofte:")) { const pr = ensurePolitics(w).promises.find((x) => x.id === id.slice(8)); return pr && alive(w, pr.to) ? promiseEvent(w, pr) : null; }
  return undefined;
}

/** Verwerkt een keuze. Geeft een confrontatie, "exile", of null. undefined: geen politiek event. */
export function politicsChoice(w: World, ev: ActiveEvent, choice: string, lines: string[]): Encounter | "exile" | null | undefined {
  if (ev.id.startsWith("kp:")) return kpChoice(w, ev.id.slice(3), choice, lines);
  if (ev.id.startsWith("stemming:")) {
    const id = ev.id.slice(9), it = agendaItem(id);
    if (choice === "voor" || choice === "tegen") { castVote(w, id, choice, 1, lines); return null; }
    if (choice === "weg") { addVirtue(w, "dignitas", -1, lines); lines.push("Je bent er niet bij. Over je wordt niet gesproken, en dat is ook iets."); return null; }
    const side = choice === "spreekvoor" ? "voor" : "tegen";
    return { kind: "senate", law: `stemming:${id}`, foe: foeFor(w, it, side), source: "stemming", side };
  }
  if (ev.id.startsWith("belofte:")) {
    const pr = ensurePolitics(w).promises.find((x) => x.id === ev.id.slice(8));
    if (pr) promiseChoice(w, pr, choice, lines);
    return null;
  }
  return undefined;
}

/** Naam, tekst en groepsverschuivingen voor een politieke senaatszitting. */
export function politicsSenate(w: World, law: string, side: "voor" | "tegen"): { name: string; text: string; lean: Record<string, number>; yes: string; no: string } | null {
  const P2G: Record<Party, string> = { opt: "adel", eq: "ridders", pop: "jongeren" };
  if (law.startsWith("stemming:")) {
    const it = agendaItem(law.slice(9));
    const { d } = voteEffect(it, side, 1);
    const lean: Record<string, number> = {};
    for (const p of PARTY_IDS) if (d[p]) lean[P2G[p]] = Math.sign(d[p]!);
    const nm = it.name[0].toUpperCase() + it.name.slice(1);
    return { name: nm, text: side === "voor" ? `Jij spreekt vóór ${it.name}.` : `Jij spreekt tegen ${it.name}.`, lean, yes: side === "voor" ? "Voor" : "Tegen", no: side === "voor" ? "Tegen" : "Voor" };
  }
  if (law === "kp:catilinarii") return { name: "De doodstraf voor de samenzweerders", text: "Moeten de mannen van Catilina sterven zonder proces?", lean: { adel: 2, jongeren: -1 }, yes: "Dood", no: "Bewaking" };
  return null;
}

/** Uitkomst van een politieke senaatszitting. Geeft de titel terug. */
export function politicsResolve(w: World, e: Extract<Encounter, { kind: "senate" }>, won: boolean, lines: string[]): string | null {
  if (e.law.startsWith("stemming:")) {
    const id = e.law.slice(9), it = agendaItem(id), side = e.side ?? "voor";
    castVote(w, id, side, won ? 2 : 1, lines);
    if (won) { addVirtue(w, "dignitas", 1, lines); w.player.faam += 1; lines.push("+1 Faam: de zaal volgde jou."); }
    else applyRelPublic(w, { [e.foe]: -1 }, lines);
    const nm = it.name[0].toUpperCase() + it.name.slice(1);
    return won ? `${nm}: jouw kant wint` : `${nm}: je verliest het debat`;
  }
  if (e.law === "kp:catilinarii") {
    w.flags.doodvonnis = true;
    if (won) {
      shiftParty(w, { opt: 3, pop: -2 }, lines); addVirtue(w, "dignitas", 2, lines); giveCard(w, "consultum", lines);
      applyRelPublic(w, { cato: 1, caesar: -1 }, lines);
      lines.push("De samenzweerders worden die avond gewurgd. De senaat noemt je in één adem met Cato.");
      mark(w, "catilinarii", "Sprak in de senaat voor de dood van de samenzweerders");
      return "De senaat kiest voor de doodstraf";
    }
    shiftParty(w, { opt: 1, pop: -1 }, lines);
    lines.push("Caesar haalt de twijfelaars over, maar Cato weet ze terug te winnen. Jouw rede wordt vergeten; je stem niet.");
    mark(w, "catilinarii", "Stemde voor de dood van de samenzweerders");
    return "Cato redt het debat, zonder jou";
  }
  return null;
}

/** Een proces uit een keerpunt: wat er gebeurt naast de gewone uitkomst. */
export function politicsTrial(w: World, source: string, won: boolean, lines: string[]) {
  if (source === "kp:catilinarii" && won) { w.flags.eedGebroken = true; shiftParty(w, { opt: -1 }, lines); lines.push("Niemand kan bewijzen dat jouw zegel echt was."); }
  if (source === "kp:clodia") mark(w, "clodia", won ? "Werd vrijgesproken van de wet van Clodius" : "Werd veroordeeld onder de wet van Clodius");
}

// ---------- het jaar ----------
/** Elk jaar: wat facties en deugden met je doen. */
export function politicsYear(w: World) {
  const pol = ensurePolitics(w), p = w.player;
  if (pol.standing.eq >= 3) { p.denarii += 10; news(w, "De belastingpachters sturen je je deel: +10 denarii.", "good"); }
  if (pol.standing.eq <= -3) { p.denarii -= 15; news(w, "De ridders eisen hun leningen op: −15 denarii.", "bad"); }
  if (pol.standing.pop <= -3 && rnd(w) < 0.4 && p.faam > 0) { p.faam -= 1; news(w, "Het volk jouwt je uit op het Forum: −1 Faam.", "bad"); }
  // Bondgenoten zoeken je op om wie je bent
  for (const c of CHARS) {
    const st = w.chars[c.id];
    if (!st.alive) continue;
    for (const v of VIRTUE_IDS) {
      const like = VALUES[c.id]?.[v];
      if (!like || pol.virtues[v] < 6) continue;
      if (like > 0 && st.rel < 2 && rnd(w) < 0.3) { st.rel += 1; news(w, `${c.short} bewondert je ${VIRTUES[v].name.toLowerCase()}: relatie +1.`, "good", { who: c.id }); break; }
      if (like < 0 && st.rel > -2 && rnd(w) < 0.2) { st.rel -= 1; news(w, `${c.short} ergert zich aan je ${VIRTUES[v].name.toLowerCase()}: relatie −1.`, "bad", { who: c.id }); break; }
    }
  }
}

/** Wie je kan aanklagen: een vijand, of bij vijandige optimaten ook een koele optimaat. */
export function accuserFor(w: World) {
  const opt = standing(w, "opt") <= -3;
  return CHARS.find((c) => {
    const s = w.chars[c.id];
    if (!s.alive || s.loc !== "latium") return false;
    return s.rel <= -2 || (opt && c.faction === "opt" && s.rel <= 0);
  });
}
export const accuseAt = (w: World) => (standing(w, "opt") <= -3 ? 2 : 3);

export function politicsScore(w: World) {
  const pol = ensurePolitics(w);
  return Math.floor((pol.virtues.dignitas + pol.virtues.pietas + pol.virtues.gloria) / 2) + pol.marks.length;
}

// ---------- erfenis ----------
/** Bij een opvolging: vijanden, beloften en het geheugen van de facties gaan mee. Geeft regels voor het opvolgingsvenster. */
export function inheritPolitics(w: World, relBefore: Record<string, number>, heirName: string): string[] {
  const pol = ensurePolitics(w);
  const out: string[] = [];
  // Vijanden blijven vijanden; vriendschap moet de zoon zelf verdienen
  const enemies: string[] = [];
  for (const c of CHARS) {
    const st = w.chars[c.id];
    const r = relBefore[c.id] ?? 0;
    if (r <= -2 && st.alive) { st.rel = r; enemies.push(c.short); if (!pol.feuds.includes(c.id)) pol.feuds.push(c.id); }
  }
  pol.feuds = pol.feuds.filter((id) => alive(w, id));
  if (enemies.length) out.push(`Vetes die hij erft: ${enemies.join(", ")}. Zij haten de zoon zoals ze de vader haatten.`);
  // Beloften rusten nu op hem
  const open = pol.promises.filter((x) => alive(w, x.to) && x.kind !== "zwijgplicht");
  if (open.length) out.push(`Beloften die nu op hem rusten: ${open.map((x) => `${charDef(x.to).short} (${x.text})`).join("; ")}.`);
  // Rome vergeet een gunst sneller dan een belediging
  const st = pol.standing;
  for (const p of PARTY_IDS) st[p] = st[p] > 0 ? Math.trunc(st[p] / 2) : st[p];
  const bad = PARTY_IDS.filter((p) => st[p] <= -2);
  if (bad.length) out.push(`De ${bad.map((p) => PARTIES[p].short).join(" en de ")} zijn niet vergeten wat zijn vader deed.`);
  // Deugden: de wassen maskers van de voorouders in het atrium
  const v = pol.virtues;
  v.dignitas = Math.floor(v.dignitas / 2); v.gloria = Math.floor(v.gloria / 2); v.pietas = Math.min(VIRTUE_MAX, Math.floor(v.pietas / 2) + 1);
  if (w.flags.doodvonnis) w.flags.doodvonnisErf = true;
  out.push(`De maskers van zijn voorouders in het atrium: Dignitas ${v.dignitas}, Pietas ${v.pietas}, Gloria ${v.gloria}.`);
  for (const t of out) news(w, `${heirName}: ${t}`, "note");
  return out;
}

export { promise as makePromise };
