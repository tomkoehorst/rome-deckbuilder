// Proloog: kies een personage, maak keuzes in je jonge jaren en bouw zo vaardigheden op.
// Elke vaardigheidspunt levert een kaart op voor je stapel in de senaat.
import { SENATE, TRIAL, type Setup } from "./logic";

export type Skill = "spreken" | "recht" | "handel" | "krijg" | "faam" | "sluw";
export const SKILLS: { id: Skill; name: string; latin: string; what: string; cards: string[] }[] = [
  { id: "spreken", name: "Welsprekendheid", latin: "Eloquentia", what: "Openingen en sloten: je bouwt sneller een toespraak", cards: ["captatio", "peroratio", "tong", "tong"] },
  { id: "recht", name: "Recht", latin: "Iurisprudentia", what: "Argumenten die Traditie raken", cards: ["exemplum", "cincinnatus", "exemplum", "cincinnatus"] },
  { id: "handel", name: "Handel", latin: "Pecunia", what: "Argumenten die Geld raken, en geld voor omkoping", cards: ["schatkist", "crassus", "schatkist", "crassus"] },
  { id: "krijg", name: "Krijgsdienst", latin: "Militia", what: "Argumenten die Veiligheid raken", cards: ["galliers", "forum", "galliers", "forum"] },
  { id: "faam", name: "Faam", latin: "Gloria", what: "Argumenten die Eer raken", cards: ["eer", "triomf", "eer", "triomf"] },
  { id: "sluw", name: "Sluwheid", latin: "Astutia", what: "Interrupties en gezag: de tegenstander dwarszitten", cards: ["interruptie", "gezag", "interruptie", "gezag"] },
];
export const SKILL_MAX = 4;
export const BASE_DECK = ["captatio", "peroratio", "interruptie"];

export type Bonus = { skills?: Partial<Record<Skill, number>>; denarii?: number; scandal?: number; lean?: Record<string, number> };
export type Option = { id: string; title: string; text: string; bonus: Bonus; flavor?: string };
export type Step = { id: string; age: string; title: string; text: string; options: Option[] };

export const CHARACTERS: Option[] = [
  { id: "patricier", title: "Gaius Valerius Flaccus", text: "Patriciër uit een oude, verarmde familie. Je naam opent deuren bij de adel, je beurs niet.",
    bonus: { skills: { recht: 1, faam: 1 }, denarii: 0, lean: { adel: 1 } }, flavor: "Oude adel begint 1 dichter bij jou" },
  { id: "novus", title: "Aulus Fabricius", text: "Homo novus: zoon van een rijke ridder uit een provinciestad. Niemand in je familie zat ooit in de senaat.",
    bonus: { skills: { spreken: 1, handel: 1 }, denarii: 20 } },
  { id: "soldaat", title: "Lucius Septimius", text: "Zoon van een centurio van Marius. Je groeide op tussen veteranen en kent hun taal.",
    bonus: { skills: { krijg: 1, sluw: 1 }, lean: { veteranen: 1 } }, flavor: "Oud-officieren beginnen 1 dichter bij jou" },
];

export const STEPS: Step[] = [
  { id: "jeugd", age: "16 jaar · 90 v.Chr.", title: "Je opleiding", text: "Je vader wil dat je iets wordt. Waar breng je je jonge jaren door?",
    options: [
      { id: "rhodos", title: "Retorica op Rhodos", text: "Je leert spreken bij de beste Griekse leraren.", bonus: { skills: { spreken: 2 } } },
      { id: "jurist", title: "In de leer bij een jurist", text: "Je zit dag in dag uit bij een oude jurist en leert het recht van de voorouders.", bonus: { skills: { recht: 2 } } },
      { id: "leger", title: "Contubernalis in het leger", text: "Je dient als jonge officier in de Bondgenotenoorlog.", bonus: { skills: { krijg: 1, faam: 1 } } },
      { id: "oom", title: "Bij je oom in de handel", text: "Graan, slaven en leningen in Puteoli. Je leert hoe geld werkt, en hoe je het verbergt.", bonus: { skills: { handel: 1, sluw: 1 } } },
    ] },
  { id: "proces", age: "26 jaar · 70 v.Chr.", title: "Je eerste pleidooi", text: "Een jonge Romein maakt naam op het forum. Je vriend Publius staat terecht en vraagt jou hem te verdedigen. Dit is je oefenzitting: tips helpen je op weg.",
    options: [] },
  { id: "patroon", age: "29 jaar · 67 v.Chr.", title: "Een beschermheer", text: "Zonder machtige vrienden kom je niet ver. Wiens cliënt word je?",
    options: [
      { id: "crassus", title: "Marcus Licinius Crassus", text: "De rijkste man van Rome leent je geld, maar wil iets terug.", bonus: { skills: { handel: 1 }, denarii: 30 } },
      { id: "pompeius", title: "Gnaeus Pompeius Magnus", text: "De grote generaal. Zijn mannen in de senaat onthouden wie hem trouw is.", bonus: { skills: { faam: 1 }, lean: { pompeianen: 1 } } },
      { id: "alleen", title: "Je eigen weg", text: "Je bindt je aan niemand en leert iedereen tegen elkaar uit te spelen.", bonus: { skills: { sluw: 1 } } },
    ] },
  { id: "quaestor", age: "31 jaar · 65 v.Chr.", title: "Quaestor van de schatkist", text: "Een graanhandelaar biedt je een buidel zilver als je zijn rekening ‘vergeet’ na te kijken.",
    options: [
      { id: "aannemen", title: "Aannemen", text: "Niemand zal het merken. Toch?", bonus: { skills: { sluw: 1 }, denarii: 40, scandal: 1 }, flavor: "Je begint de zitting met 1 Schandaal" },
      { id: "weigeren", title: "Weigeren", text: "Je stuurt hem weg. De oude families horen ervan.", bonus: { skills: { recht: 1 }, lean: { adel: 1 } } },
      { id: "aanklagen", title: "Hem publiek aanklagen", text: "Je maakt er een zaak van op het forum. Het volk juicht, de handelaren vergeten het niet.", bonus: { skills: { faam: 1 }, lean: { ridders: -1 } } },
    ] },
];

export type Pro = {
  step: number;                  // 0 = personage, 1.. = STEPS[step-1], STEPS.length+1 = overzicht
  char: string | null;
  choices: Record<string, string>;
  skills: Record<Skill, number>;
  denarii: number; scandal: number; lean: Record<string, number>;
  trial: "won" | "lost" | null;
  last: string | null;           // korte melding van de laatste keuze
};

export const newPro = (): Pro => ({
  step: 0, char: null, choices: {}, skills: { spreken: 0, recht: 0, handel: 0, krijg: 0, faam: 0, sluw: 0 },
  denarii: 30, scandal: 0, lean: {}, trial: null, last: null,
});

export function applyBonus(p: Pro, b: Bonus): Pro {
  const n: Pro = structuredClone(p);
  for (const [k, v] of Object.entries(b.skills ?? {})) n.skills[k as Skill] = Math.min(SKILL_MAX, n.skills[k as Skill] + (v ?? 0));
  n.denarii += b.denarii ?? 0;
  n.scandal += b.scandal ?? 0;
  for (const [k, v] of Object.entries(b.lean ?? {})) n.lean[k] = (n.lean[k] ?? 0) + v;
  return n;
}

export function bonusText(b: Bonus): string[] {
  const out: string[] = [];
  for (const [k, v] of Object.entries(b.skills ?? {})) out.push(`+${v} ${SKILLS.find((s) => s.id === k)!.name}`);
  if (b.denarii) out.push(`+${b.denarii} denarii`);
  return out;
}

export function deckOf(p: Pro): string[] {
  const d = [...BASE_DECK];
  for (const sk of SKILLS) for (let i = 0; i < p.skills[sk.id]; i++) d.push(sk.cards[i]);
  return d;
}

export function trialSetup(): Setup {
  // De oefenzitting is winbaar als je de tips volgt: een zwakkere aanklager en een uitweg uit Schandaal (Reinigingsoffer)
  return {
    scenario: { ...TRIAL, power: { speech: 2, final: 3, second: 0, secondFrom: 99, glare: 1, filibuster: false } }, denarii: 30, scandal: 0, lean: {}, prep: false,
    deck: ["captatio", "captatio", "exemplum", "schatkist", "galliers", "peroratio", "peroratio", "interruptie", "reiniging"],
  };
}
export function senateSetup(p: Pro): Setup {
  return { scenario: SENATE, deck: deckOf(p), denarii: p.denarii, scandal: p.scandal, lean: p.lean, prep: true };
}
