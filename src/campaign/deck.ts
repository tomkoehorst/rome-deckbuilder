// Je eigen stapel: de kaarten die je zelf kiest, verbetert en schrapt.
// Pure regels, zodat de sims ze ook kunnen draaien.
import { CARDS, PREP_POOL, isUpgraded } from "../zitting/logic";
import { BASE_DECK, SKILLS, type Skill } from "../zitting/proloog";

/** De beginstapel van een personage: de basiskaarten plus één kaart per vaardigheidspunt. */
export function startDeck(skills: Record<Skill, number>): string[] {
  const d = [...BASE_DECK];
  for (const sk of SKILLS) for (let i = 0; i < skills[sk.id]; i++) d.push(sk.cards[i]);
  return d;
}

/** Kaarten die horen bij vrienden, huwelijk en ambt. Die komen en gaan met je situatie. */
export const SITUATION_CARDS = ["gravitas", "pompeius", "filippica", "clementia", "huwelijk", "fasces", "praetexta", "b_tempel", "b_aquaduct", "b_theater", "b_haven", "b_markt", "b_basiliek", "b_bad"];

export const MIN_DECK = 6;

// Welke kaarten je na een overwinning aangeboden kunnen krijgen, en hoe zeldzaam ze zijn.
const COMMON = ["captatio", "exemplum", "schatkist", "galliers", "eer", "peroratio", "interruptie", "ars", "getuige"];
const UNCOMMON = ["tong", "clientela", "veto", ...PREP_POOL];
const RARE = ["brood", "filippica", "cincinnatus+", "tong+"];

// Per soort confrontatie trekken sommige kaarten meer.
const THEME: Record<string, string[]> = {
  senate: ["exemplum", "cincinnatus", "gezag", "veto", "eer", "triomf"],
  trial: ["getuige", "exemplum", "interruptie", "cincinnatus", "schatkist"],
  election: ["clientela", "brood", "eer", "triomf", "schatkist", "forum"],
};

/** Drie verschillende kaarten om uit te kiezen. `r` levert getallen in [0,1). */
/** `bias`: kaarten die bij je sterkste deugd horen; die komen vaker langs. */
export function rewardOptions(kind: string, owned: string[], r: () => number, bias?: string[]): string[] {
  const out: string[] = [];
  const pool = (): string[] => {
    const x = r();
    return x < 0.12 ? RARE : x < 0.45 ? UNCOMMON : COMMON;
  };
  for (let tries = 0; out.length < 3 && tries < 60; tries++) {
    const list = tries === 0 && THEME[kind] ? THEME[kind] : tries === 1 && bias ? bias : pool();
    let id = list[Math.floor(r() * list.length)];
    // Soms ligt er al een verbeterde versie klaar
    if (!isUpgraded(id) && r() < 0.1) id = id + "+";
    if (!CARDS[id] || out.includes(id) || out.includes(id.replace(/\+$/, ""))) continue;
    // Situatiekaarten (zoals Cicero's redevoering) mag je zelf houden als zeldzame beloning, maar niet dubbel
    if (SITUATION_CARDS.includes(id.replace(/\+$/, "")) && owned.includes(id)) continue;
    out.push(id);
  }
  return out;
}

/** Bij een opvolging: het nieuwe hoofd van het huis begint met zijn eigen beginstapel,
 *  en erft maximaal drie kaarten die de familie verdiende (verbeterde eerst). */
export function inheritDeck(old: string[], oldSkills: Record<Skill, number>, heirSkills: Record<Skill, number>): { deck: string[]; kept: string[] } {
  const rest = [...old];
  for (const id of startDeck(oldSkills)) {
    const i = rest.indexOf(id);
    if (i >= 0) rest.splice(i, 1);
  }
  rest.sort((a, b) => Number(isUpgraded(b)) - Number(isUpgraded(a)));
  const kept = rest.slice(0, 3);
  return { deck: [...startDeck(heirSkills), ...kept], kept };
}
