// Je eigen stapel: de kaarten die je zelf kiest, verbetert en schrapt.
// Pure regels, zodat de sims ze ook kunnen draaien.
import { CARDS, PREP_POOL, PLAN_INFO, isUpgraded, type Plan } from "../zitting/logic";
import { RELICS } from "../zitting/relics";
import { BASE_DECK, SKILLS, type Skill } from "../zitting/proloog";

/** De beginstapel van een personage: de basiskaarten plus één kaart per vaardigheidspunt. */
export function startDeck(skills: Record<Skill, number>): string[] {
  const d = [...BASE_DECK];
  for (const sk of SKILLS) for (let i = 0; i < skills[sk.id]; i++) d.push(sk.cards[i]);
  return d;
}

/** Kaarten die horen bij vrienden, huwelijk en ambt. Die komen en gaan met je situatie. */
export const SITUATION_CARDS = ["gravitas", "pompeius", "filippica", "clementia", "huwelijk", "fasces", "praetexta", "b_haven", "b_markt", "b_basiliek", "b_bad"];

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

// ---------- bouwplannen ----------
// Na een overwinning kies je geen losse kaart maar een richting voor je stapel.

export const PLAN_IDS: Plan[] = ["schandaal", "traditie", "redenaar", "patronaat"];
/** Kaarten van elk bouwplan. De eerste is de kern, de andere ondersteunen. */
export const PLAN_CARDS: Record<Plan, string[]> = {
  schandaal: ["dossier", "opruiing", "reiniging", "lastercampagne", "gelekt", "bloedvete", "amnestie", "getuige"],
  traditie: ["mos", "schuld", "vertrouwen", "senaatsbesluit", "ereschuld", "genealogie", "princeps", "cincinnatus"],
  redenaar: ["crescendo", "voorbereid", "improvisatie", "retorisch", "pathos", "staatsrede", "lofrede", "tong"],
  patronaat: ["mecenas", "uitdeling", "landgoed", "gastmaal", "beschermheer", "bankier", "brood", "crassus"],
};
/** Relics die je als beloning kunt winnen, per plan. De eerste werkt alleen met dat plan. */
export const PLAN_RELICS: Record<Plan, string[]> = {
  schandaal: ["vuilehanden", "schild"],
  traditie: ["ereschuld", "wasmasker"],
  redenaar: ["ritme", "voorbereid"],
  patronaat: ["register", "kas"],
};
// Per soort confrontatie trekt een plan meer
const PLAN_THEME: Record<string, Plan[]> = {
  senate: ["traditie", "redenaar"], battle: ["traditie", "patronaat"], trial: ["schandaal", "traditie"], election: ["patronaat", "redenaar"],
};

export type Offer = { plan: Plan; cards: string[]; relic?: string };

/** Hoeveel kaarten van een plan zit er al in je stapel? (Voor de synergiemeter.) */
export function planCount(deck: string[], plan: Plan): number {
  return deck.filter((id) => CARDS[id]?.plan === plan).length;
}

/** Drie bouwplannen om uit te kiezen. Zo nu en dan hoort er een relic bij. `r` levert getallen in [0,1). */
export function rewardOffers(kind: string, deck: string[], relics: string[], r: () => number): Offer[] {
  const theme = PLAN_THEME[kind] ?? [];
  // Eén thematisch plan, de rest willekeurig; wie al een sterk plan heeft, ziet dat plan vaker terug
  const strongest = [...PLAN_IDS].sort((a, b) => planCount(deck, b) - planCount(deck, a))[0];
  const picks: Plan[] = [];
  const first = theme.length ? theme[Math.floor(r() * theme.length)] : PLAN_IDS[Math.floor(r() * 4)];
  picks.push(first);
  if (planCount(deck, strongest) >= 2 && !picks.includes(strongest)) picks.push(strongest);
  for (let i = 0; picks.length < 3 && i < 40; i++) { const p = PLAN_IDS[Math.floor(r() * 4)]; if (!picks.includes(p)) picks.push(p); }
  return picks.map((plan): Offer => {
    // Twee kaarten uit de pool van acht: liefst nog niet bezit, en nooit twee keer dezelfde kern achter elkaar
    const pool = PLAN_CARDS[plan].filter((id) => !(SITUATION_CARDS.includes(id) && deck.includes(id)));
    const ranked = pool.map((id) => ({ id, k: Number(deck.includes(id)) * 0.7 + r() })).sort((x, y) => x.k - y.k).map((x) => x.id);
    const o: Offer = { plan, cards: ranked.slice(0, 2) };
    // Eén op de drie aanbiedingen heeft een relic erbij in plaats van een tweede kaart
    if (r() < 0.33) {
      const rl = PLAN_RELICS[plan].filter((id) => !relics.includes(id));
      if (rl.length) { o.relic = rl[Math.floor(r() * rl.length)]; o.cards = o.cards.slice(0, 1); }
    }
    if (r() < 0.12) o.cards = o.cards.map((id) => (isUpgraded(id) || !CARDS[id + "+"] ? id : id + "+"));
    return o;
  });
}
export const offerTitle = (o: Offer) => PLAN_INFO[o.plan].name;
export const relicLabel = (id: string) => RELICS[id]?.name ?? id;
