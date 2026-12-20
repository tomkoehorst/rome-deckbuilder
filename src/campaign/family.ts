// Familie en erfgenamen: een Romeins huis met vader, moeder, echtgenote, kinderen en adoptie.
// Sterft of vlucht de speler, dan speelt de oudste zoon (of geadopteerde zoon) verder.
import { SKILLS, type Skill } from "../zitting/proloog";
import { CARDS } from "../zitting/logic";
import { inheritDeck } from "./deck";
import { CHARS, charDef, ageOf, news, rnd, applyRelPublic, type ActiveEvent, type World } from "./world";
import { inheritPolitics } from "./politics";

export type Kin = {
  id: string; name: string; sex: "m" | "f"; born: number; alive: boolean; fate?: string;
  father?: string; mother?: string; spouse?: string;   // kin-id's binnen het huis
  from?: string;                                       // personage-id van de familie waar zij/hij vandaan komt
  married?: string;                                    // naam van een partner buiten het huis
  look: number; traits: string[]; skills: Record<Skill, number>; edu?: string; adopted?: boolean;
};

const ZERO = (): Record<Skill, number> => ({ spreken: 0, recht: 0, handel: 0, krijg: 0, faam: 0, sluw: 0 });
const PRAENOMINA = ["Gaius", "Lucius", "Marcus", "Publius", "Quintus", "Titus", "Sextus", "Gnaeus", "Decimus"];
const ORDINAL = ["Maior", "Minor", "Tertia", "Quarta"];
const MOTHERS = ["Cornelia", "Aurelia", "Licinia", "Sempronia", "Claudia", "Mucia"];
const TRAITS_KID = [["Leergierig"], ["Eerzuchtig"], ["Vroom"], ["Driftig"], ["Charmant"], ["Verlegen"], ["Sluw"], ["Sterk"]];

export const gensOf = (w: World) => w.family.find((k) => k.id === w.playerKin)!.name.split(" ")[1];
export const kin = (w: World, id: string | undefined) => (id ? w.family.find((k) => k.id === id) : undefined);
export const me = (w: World) => kin(w, w.playerKin)!;
const fem = (nomen: string) => nomen.replace(/us$/, "a");
const nextId = (w: World) => `k${++w.kinSeq}`;

export function initFamily(w: World, name: string, origin: string) {
  const [prae, nomen] = name.split(" ");
  const fatherPrae = PRAENOMINA[(prae.length * 3) % PRAENOMINA.length];
  const dad: Kin = { id: nextId(w), name: `${fatherPrae} ${nomen}`, sex: "m", born: 140, alive: false, fate: origin === "soldaat" ? "Centurio onder Marius, gesneuveld in 87 v.Chr." : "Stierf in 82 v.Chr., in de jaren van Sulla", look: 31 + prae.length, traits: ["Voorvader"], skills: ZERO() };
  const mum: Kin = { id: nextId(w), name: MOTHERS[(nomen.length + prae.length) % MOTHERS.length], sex: "f", born: 122, alive: true, look: 41 + nomen.length, traits: ["Matrona"], skills: ZERO() };
  dad.spouse = mum.id; mum.spouse = dad.id;
  const self: Kin = { id: nextId(w), name, sex: "m", born: 100, alive: true, father: dad.id, mother: mum.id, look: origin === "patricier" ? 11 : origin === "novus" ? 12 : 13, traits: [], skills: { ...w.player.skills } };
  const sis: Kin = { id: nextId(w), name: fem(nomen), sex: "f", born: 103, alive: true, father: dad.id, mother: mum.id, look: 51 + prae.length, traits: ["Trouw"], skills: ZERO() };
  w.family = [dad, mum, self, sis];
  w.playerKin = self.id;
}

export function spouseOf(w: World): Kin | undefined { return kin(w, me(w).spouse); }

export function marry(w: World, charId: string | null, lines: string[]) {
  const p = w.player, m = me(w);
  const c = charId ? charDef(charId) : null;
  const wife: Kin = {
    id: nextId(w), name: c ? c.daughter! : ["Terentia", "Fulvia", "Calpurnia", "Servilia"][(w.turn + m.name.length) % 4], sex: "f",
    born: w.year + 17 + Math.floor(rnd(w) * 5), alive: true, from: charId ?? undefined, look: 60 + (c?.look ?? w.turn),
    traits: [c ? `Dochter van ${c.short}` : "Rijke ridderfamilie"], skills: ZERO(),
  };
  m.spouse = wife.id; wife.spouse = m.id;
  w.family.push(wife);
  p.spouse = wife.name; p.spouseOf = charId;
  if (c) {
    w.chars[c.id].rel = Math.max(w.chars[c.id].rel, 0);
    applyRelPublic(w, { [c.id]: 2 }, lines);
    lines.push(`Je trouwt met ${wife.name}. Kaart erbij: Schoonfamilie.`);
    news(w, `Je trouwt met ${wife.name}, dochter van ${c.short}.`, "good", { who: c.id });
  } else {
    p.denarii += 60;
    lines.push(`Je trouwt met ${wife.name}. Haar bruidsschat: +60 denarii. Kaart erbij: Schoonfamilie.`);
    news(w, `Je trouwt met ${wife.name}, uit een rijke ridderfamilie.`, "good");
  }
}

export const brideOptions = (w: World) => CHARS.filter((c) => c.daughter && w.chars[c.id].alive && w.chars[c.id].rel >= 0 && !w.family.some((k) => k.from === c.id && k.spouse));

function childName(w: World, sex: "m" | "f"): string {
  const m = me(w), nomen = m.name.split(" ")[1];
  const kids = w.family.filter((k) => k.father === m.id && k.sex === sex);
  if (sex === "m") {
    const used = new Set(kids.map((k) => k.name.split(" ")[0]));
    const prae = !used.has(m.name.split(" ")[0]) ? m.name.split(" ")[0] : PRAENOMINA.find((x) => !used.has(x))!;
    return `${prae} ${nomen}`;
  }
  return `${fem(nomen)} ${ORDINAL[Math.min(kids.length, 3)]}`;
}

export function heir(w: World, minAge = 0): Kin | undefined {
  const m = me(w);
  return w.family.filter((k) => k.alive && k.sex === "m" && k.father === m.id && ageOf(k.born, w.year) >= minAge).sort((a, b) => b.born - a.born).reverse()[0];
}

/** Elke beurt (3 jaar): kinderen, ziekte, ouderdom, en de gebeurtenissen die daaruit volgen. */
export function familyYear(w: World) {
  const m = me(w), wife = spouseOf(w);
  // geboortes
  if (wife?.alive && m.alive && ageOf(wife.born, w.year) < 40 && rnd(w) < 0.62) {
    const sex: "m" | "f" = rnd(w) < 0.5 ? "m" : "f";
    const k: Kin = { id: nextId(w), name: childName(w, sex), sex, born: w.year - 1 - Math.floor(rnd(w) * 2), alive: true, father: m.id, mother: wife.id,
      look: (m.look * 7 + wife.look * 3 + w.kinSeq * 11) % 97, traits: TRAITS_KID[Math.floor(rnd(w) * TRAITS_KID.length)], skills: ZERO() };
    w.family.push(k);
    news(w, `${wife.name} schenkt je een ${sex === "m" ? "zoon" : "dochter"}: ${k.name}.`, "good");
    if (rnd(w) < 0.06) { wife.alive = false; wife.fate = `Stierf in het kraambed, ${w.year} v.Chr.`; w.player.spouse = null; news(w, `${wife.name} sterft in het kraambed. Het huis is in rouw.`, "bad"); }
  }
  // sterfte in de familie (niet de speler zelf: dat regelt world.ts)
  for (const k of w.family) {
    if (!k.alive || k.id === m.id) continue;
    const age = ageOf(k.born, w.year);
    const risk = age < 6 ? 0.06 : age > 62 ? 0.3 : age > 50 ? 0.08 : 0.01;
    if (rnd(w) < risk) {
      k.alive = false; k.fate = age < 6 ? `Stierf als kind aan een koorts, ${w.year} v.Chr.` : `Stierf in ${w.year} v.Chr.`;
      news(w, age < 6 ? `Je kleine ${k.name} overlijdt aan een koorts.` : `${k.name} is gestorven.`, "bad");
      if (k.id === m.spouse) w.player.spouse = null;
    }
  }
  // gebeurtenissen voor de kinderen
  for (const k of w.family) {
    if (!k.alive || k.father !== m.id) continue;
    const age = ageOf(k.born, w.year);
    if (!k.edu && age >= 9 && !w.queue.some((q) => q.endsWith(k.id))) { w.queue.push(`opvoeding:${k.id}`); break; }
    if (k.sex === "f" && !k.married && age >= 14 && !w.flags[`aanzoek:${k.id}`] && !w.queue.some((q) => q.endsWith(k.id))) { w.queue.push(`aanzoek:${k.id}`); w.flags[`aanzoek:${k.id}`] = true; break; }
  }
  // geen zoon en op leeftijd: adopteren?
  if (!heir(w) && ageOf(m.born, w.year) >= 38 && !w.flags.adoptieGevraagd && !w.queue.includes("adoptie")) { w.queue.push("adoptie"); w.flags.adoptieGevraagd = true; }
}

export function familyEvent(w: World, id: string): ActiveEvent | null {
  const [kind, kid] = id.split(":");
  const k = kin(w, kid);
  if (kind === "opvoeding" && k) {
    const son = k.sex === "m";
    return { id, title: `De opvoeding van ${k.name}`, text: `${k.name} is ${ageOf(k.born, w.year)}. Een Romeins kind leert van zijn vader, maar wie het zich kan veroorloven zoekt een leraar. ${son ? "Wat je hem meegeeft, neemt hij mee als hij ooit je erfgenaam wordt." : "Een ontwikkelde dochter is een begeerde partij, en een stem in het huis."}`,
      choices: [
        { id: "grieks", label: "Een Griekse leraar (30 denarii)", detail: "+2 Welsprekendheid", disabled: w.player.denarii < 30 ? "Te weinig denarii" : undefined },
        { id: "recht", label: "Bij een oude jurist", detail: "+2 Recht" },
        ...(son ? [{ id: "kamp", label: "Mee naar het legerkamp", detail: "+2 Krijgsdienst" }] : [{ id: "huis", label: "Huishouden en boeken", detail: "+1 Handel, +1 Sluwheid" }]),
        { id: "zelf", label: "Je voedt het zelf op", detail: "Krijgt de helft van jouw beste vaardigheid mee" },
      ] };
  }
  if (kind === "aanzoek" && k) {
    const opts = CHARS.filter((c) => w.chars[c.id].alive && c.id !== w.player.spouseOf).slice().sort((a, b) => w.chars[b.id].power - w.chars[a.id].power).slice(0, 3);
    return { id, title: `Een man voor ${k.name}`, text: `${k.name} is ${ageOf(k.born, w.year)}. Er komen aanzoeken. Een huwelijk bindt twee huizen aan elkaar: kies goed.`,
      choices: [
        ...opts.map((c) => ({ id: c.id, label: `Een zoon van ${c.short}`, detail: `${c.short} +2 relatie. ${w.chars[c.id].rel < 0 ? "Het verzoent jullie misschien." : "Een sterk verbond."}` })),
        { id: "ridder", label: "Een rijke ridder", detail: "Een bruidsschat terug: +40 denarii" },
        { id: "wacht", label: "Nog niet", detail: "Ze blijft voorlopig thuis." },
      ] };
  }
  if (kind === "adoptie") {
    const friends = CHARS.filter((c) => w.chars[c.id].alive && w.chars[c.id].rel >= 1).slice(0, 2);
    return { id, title: "Een erfgenaam", text: "Je hebt geen zoon. Zonder erfgenaam sterft je naam met jou. Romeinen adopteren gewoon een volwassen jongeman: hij neemt je naam aan en wordt je zoon.",
      choices: [
        ...friends.map((c) => ({ id: c.id, label: `Adopteer een neef van ${c.short}`, detail: `Een jongen van 16 uit zijn huis. ${c.short} +1 relatie.` })),
        { id: "neef", label: "Adopteer de zoon van je zus", detail: "Familie blijft familie." },
        { id: "nee", label: "Nog niet", detail: "Misschien komt er nog een zoon." },
      ] };
  }
  return null;
}

export function familyChoice(w: World, id: string, choice: string, lines: string[]) {
  const [kind, kid] = id.split(":");
  const k = kin(w, kid);
  if (kind === "opvoeding" && k) {
    k.edu = choice;
    const add = (s: Skill, n: number) => { k.skills[s] = Math.min(4, k.skills[s] + n); };
    if (choice === "grieks") { w.player.denarii -= 30; add("spreken", 2); }
    else if (choice === "recht") add("recht", 2);
    else if (choice === "kamp") add("krijg", 2);
    else if (choice === "huis") { add("handel", 1); add("sluw", 1); }
    else { const best = SKILLS.slice().sort((a, b) => w.player.skills[b.id] - w.player.skills[a.id])[0]; add(best.id, Math.max(1, Math.ceil(w.player.skills[best.id] / 2))); }
    lines.push(`${k.name} groeit op. ${SKILLS.filter((s) => k.skills[s.id] > 0).map((s) => `${s.name} ${k.skills[s.id]}`).join(", ")}.`);
  } else if (kind === "aanzoek" && k) {
    if (choice === "wacht") { w.flags[`aanzoek:${k.id}`] = false; return; }
    if (choice === "ridder") { k.married = "een rijke ridder"; w.player.denarii += 40; lines.push(`${k.name} trouwt met een rijke ridder. +40 denarii.`); }
    else { const c = charDef(choice); k.married = `een zoon van ${c.short}`; k.from = c.id; applyRelPublic(w, { [c.id]: 2 }, lines); news(w, `${k.name} trouwt met een zoon van ${c.short}.`, "good", { who: c.id }); lines.push(`${k.name} trouwt in het huis van ${c.short}.`); }
  } else if (kind === "adoptie") {
    if (choice === "nee") return;
    const m = me(w), nomen = m.name.split(" ")[1];
    const c = choice !== "neef" ? charDef(choice) : null;
    const son: Kin = { id: nextId(w), name: `${PRAENOMINA[(w.kinSeq * 5) % PRAENOMINA.length]} ${nomen}${c ? ` ${c.name.split(" ")[1].replace(/ius$/, "ianus").replace(/us$/, "ianus")}` : ""}`, sex: "m",
      born: w.year + 16, alive: true, father: m.id, adopted: true, from: c?.id, look: (c?.look ?? 5) * 13 + 7, traits: ["Geadopteerd"], skills: { ...ZERO(), [c ? (c.mil >= 3 ? "krijg" : "spreken") : "recht"]: 2 } as Record<Skill, number>, edu: "adoptie" };
    w.family.push(son);
    if (c) applyRelPublic(w, { [c.id]: 1 }, lines);
    lines.push(`${son.name} is je zoon en erfgenaam.`);
    news(w, `Je adopteert ${son.name}. Je naam leeft voort.`, "good");
  }
}

/** De speler sterft of verdwijnt; de erfgenaam neemt het over. Geeft false als er niemand is. */
export function succeed(w: World, fate: string, reason: string): boolean {
  const m = me(w), p = w.player;
  m.fate = fate;
  if (!reason.startsWith("ballingschap")) m.alive = false;
  const h = heir(w, 12);
  if (!h) return false;
  w.succession = { from: m.id, to: h.id, reason }; w.flags.opvolging = true;
  const relBefore = Object.fromEntries(CHARS.map((c) => [c.id, w.chars[c.id].rel]));
  w.playerKin = h.id;
  const leftover = p.denarii;
  p.name = h.name; p.born = h.born; p.alive = true;
  const sk = { ...h.skills };
  for (const s of SKILLS) sk[s.id] = Math.max(sk[s.id], Math.floor(p.skills[s.id] / 3));
  // De stapel: het nieuwe hoofd begint met zijn eigen vaardigheden en erft hooguit drie familiekaarten
  const inh = inheritDeck(w.deck ?? [], p.skills, sk);
  w.deck = inh.deck; w.reward = null;
  p.skills = sk;
  p.lifestyle = SKILLS.slice().sort((a, b) => sk[b.id] - sk[a.id])[0].id;
  p.xp = 0;
  p.denarii = Math.max(20, Math.floor(leftover * 0.8));
  p.faam = Math.floor(p.faam / 2); p.infamia = Math.floor(p.infamia / 2);
  p.office = null; p.termEnd = 0; p.was = []; p.loc = "latium"; p.victories = 0;
  p.spouse = null; p.spouseOf = null;
  for (const c of CHARS) w.chars[c.id].rel = Math.trunc(w.chars[c.id].rel / 2);
  // Vijanden, beloften en het geheugen van de facties gaan over op de erfgenaam
  w.succession.inherit = inheritPolitics(w, relBefore, h.name);
  for (const pv of Object.values(w.provs)) if (pv.governor === "player") pv.governor = null;
  if (inh.kept.length) news(w, `${h.name} erft uit het familiearchief: ${inh.kept.map((id) => CARDS[id].name).join(", ")}.`, "note");
  news(w, `${h.name} wordt het hoofd van het huis. ${reason[0].toUpperCase() + reason.slice(1)}.`, "note");
  return true;
}

export function dynastyScore(w: World) {
  const m = me(w);
  return w.family.filter((k) => k.alive && k.father === m.id).length * 2 + (w.flags.opvolging ? 3 : 0);
}
