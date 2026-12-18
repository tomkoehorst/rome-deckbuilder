/*
 * Cursus Honorum — spellogica (pure functies + reducer).
 *
 * Kern: een deckbuilder. De strategische laag werkt via je stapel:
 *  - Bondgenoten (Amici) zijn kaarten met Trouw en een Wens (Crusader Kings).
 *  - De factiemeter (Optimaten ↔ Populares) bepaalt welke kaarten je aangeboden krijgt.
 *  - De dynastie (Gens) laat een erfgenaam verder spelen met erfstukken uit je stapel.
 */

/* ================================================================== */
/*  TYPES                                                              */
/* ================================================================== */

export type Arena = "senate" | "battle";
export type Color = "oratory" | "intrigue" | "legion" | "ally" | "curse";
export type Faction = "pop" | "opt";
export type AllyId = "crassus" | "clodius" | "cicero" | "labienus" | "julia";
export type CardId =
  | "oratio" | "gravitas" | "filippica" | "mosmaiorum"
  | "omkoping" | "chantage" | "plebs" | "graanwet"
  | "pilum" | "testudo" | "veteranen"
  | "tribunen" | "rubicon" | "proscriptie" | "scu"
  | AllyId
  | "tirannie" | "verraad";
export type RelicId = "stem" | "kroon" | "augur" | "aquila";
export type EnemyId = "catulus" | "celtillus" | "crixus" | "cato" | "pompeius";
export type Office = "quaestor" | "praetor" | "consul" | "dictator";
export type NodeKind = "debate" | "battle" | "event" | "villa" | "market" | "boss";
export type EventId = "verkiezing" | "rubicon";
export type ArchId = "populares" | "optimaat" | "generaal";

export type Effect =
  | { k: "dmg"; n: number; times?: number; pierce?: boolean }
  | { k: "block"; n: number }
  | { k: "draw"; n: number }
  | { k: "ap"; n: number }
  | { k: "weak"; n: number }
  | { k: "vuln"; n: number }
  | { k: "enemyStr"; n: number }
  | { k: "str"; n: number }
  | { k: "heal"; n: number }
  | { k: "denarii"; n: number }
  | { k: "tyranny"; n: number };

export interface CardDef {
  id: CardId;
  name: string;
  latin: string;
  color: Color;
  cost: number;
  base: Effect[];
  up: Effect[];
  faction?: Faction;
  exhaust?: boolean;
  unplayable?: boolean;
  flavor: string;
}

export interface Intent { name: string; attack?: number; times?: number; block?: number; str?: number; weak?: number }

export interface EnemyDef {
  id: EnemyId;
  name: string;
  title: string;
  arena: Arena;
  maxHp: number;
  pattern: Intent[];
  phase2?: { pattern: Intent[]; block: number; str: number; line: string };
  intro: string;
  look: { fur: string; stripe?: string; cloak?: string; hat?: "none" | "laurel" | "helmet" };
}

export interface CardInst { uid: number; id: CardId; up: boolean; who?: AllyId }

export interface EnemyState { id: EnemyId; hp: number; max: number; block: number; str: number; weak: number; vuln: number; idx: number; phase: 1 | 2 }

export type Tone = "good" | "bad" | "tyr" | "info" | "ally";
export interface LogLine { t: string; tone: Tone }

export interface Combat {
  enemy: EnemyState;
  hand: CardInst[];
  draw: CardInst[];
  discard: CardInst[];
  exhaust: CardInst[];
  ap: number;
  block: number;
  str: number;
  weak: number;
  turn: number;
  oratoryUsed: boolean;
  playedTurn: CardId[];
  playedCombat: CardId[];
  tyrannyCombat: number;
  log: LogLine[];
}

export interface Generation { name: string; arch: ArchId; office: Office; end: EndKind; prestige: number }
export interface Dynasty {
  gens: string;
  generation: number;
  prestige: number;
  history: Generation[];
  heirlooms: { id: CardId; up: boolean }[];
  friend: AllyId | null;
  sin: number; // erfzonde: Tirannie in het startdeck
}

export type Screen = "start" | "map" | "combat" | "reward" | "villa" | "market" | "event" | "end";
export type VillaMode = "choose" | "upgrade" | "remove" | "relic";
export type EndKind = "triumph" | "tyrant" | "defeat" | "assassinated";
export interface Note { t: string; tone: Tone }

export interface State {
  v: 3;
  screen: Screen;
  seed: number;
  rng: number;
  arch: ArchId;
  name: string;
  deck: CardInst[];
  hp: number;
  maxHp: number;
  relics: RelicId[];
  denarii: number;
  factio: number; // −3 (Optimaten) … +3 (Populares)
  trouw: Partial<Record<AllyId, number>>;
  betrayed: AllyId[];
  office: Office;
  bossBonus: number;
  at: string | null;
  visited: string[];
  nextUid: number;
  combat: Combat | null;
  reward: CardInst[] | null;
  rewardAlly: CardInst | null;
  gains: string[];
  notes: Note[];
  villa: VillaMode | null;
  market: { cards: CardInst[]; ally: CardInst | null; sold: number[]; removed: boolean } | null;
  removing: boolean;
  eventResult: string | null;
  end: { kind: EndKind; arena: Arena } | null;
  event: { dmg: number } | null;
  stats: { tyrannyPlayed: number; attempts: number; turns: number; cardsPlayed: number };
  dyn: Dynasty;
}

export type Action =
  | { type: "START"; seed: number; arch: ArchId }
  | { type: "GO"; node: string }
  | { type: "PLAY"; uid: number }
  | { type: "END_TURN" }
  | { type: "PICK_REWARD"; index: number | "ally" | null }
  | { type: "EVENT_CHOOSE"; index: number }
  | { type: "TO_MAP" }
  | { type: "VILLA_MODE"; mode: VillaMode }
  | { type: "VILLA_REST" }
  | { type: "VILLA_UPGRADE"; uid: number }
  | { type: "VILLA_REMOVE"; uid: number }
  | { type: "VILLA_RELIC"; id: RelicId }
  | { type: "BUY"; uid: number }
  | { type: "MARKET_REMOVE_MODE"; on: boolean }
  | { type: "MARKET_REMOVE"; uid: number }
  | { type: "DISMISS_EVENT" }
  | { type: "LEGACY"; heirlooms: number[] }
  | { type: "TO_START" }
  | { type: "SET_DYN"; dyn: Dynasty };

/* ================================================================== */
/*  BALANS                                                             */
/* ================================================================== */

export const RULES = {
  maxHp: 50,
  apPerTurn: 3,
  handSize: 5,
  maxHand: 10,
  attemptAt: 2,
  deathAt: 3,
  attemptDmg: 10,
  attemptDmgAugur: 3,
  restHeal: 15,
  kroonBlock: 8,
  stemBonus: 3,
  aquilaBonus: 1,
  tyrantEnding: 3,
  startDenarii: 30,
  praetorHp: 10,
  trouwStart: 3,
  trouwMax: 5,
  verraadDmg: 4,
  labienusBetrayal: 15,
  price: { card: 30, rare: 45, ally: 60, remove: 40 },
};

/** Woorden per speelveld: in de Senaat praat je als redenaar, op het slagveld als generaal. */
export const TERMS: Record<Arena, {
  dmg: string; block: string; attack: string; str: string; weak: string; vuln: string; foeHp: string; pierce: string;
  weakTip: string; vulnTip: string; strTip: string;
}> = {
  senate: {
    dmg: "Overtuiging", block: "Weerlegging", attack: "Tegenargument", str: "Pathos",
    weak: "Van slag", vuln: "Ontmaskerd", foeHp: "Vastberadenheid", pierce: "negeert Weerlegging",
    weakTip: "Van slag: overtuigt 25% minder", vulnTip: "Ontmaskerd: 50% vatbaarder voor Overtuiging",
    strTip: "Pathos: extra Overtuiging per argument",
  },
  battle: {
    dmg: "Verliezen", block: "Formatie", attack: "Opmars", str: "Elan",
    weak: "Gedemoraliseerd", vuln: "Flank open", foeHp: "Sterkte", pierce: "negeert Formatie",
    weakTip: "Gedemoraliseerd: brengt 25% minder verliezen toe", vulnTip: "Flank open: lijdt 50% meer verliezen",
    strTip: "Elan: extra Verliezen per aanval",
  },
};

/* ================================================================== */
/*  KAARTEN                                                            */
/* ================================================================== */

export const CARDS: Record<CardId, CardDef> = {
  oratio: {
    id: "oratio", name: "Oratio", latin: "Redevoering", color: "oratory", cost: 1,
    base: [{ k: "dmg", n: 6 }], up: [{ k: "dmg", n: 9 }],
    flavor: "Een goede rede begint met geduld en eindigt met applaus.",
  },
  gravitas: {
    id: "gravitas", name: "Gravitas", latin: "Waardigheid tonen", color: "oratory", cost: 1, faction: "opt",
    base: [{ k: "block", n: 5 }], up: [{ k: "block", n: 8 }],
    flavor: "Een Romein verheft zijn stem niet. Hij verheft één wenkbrauw.",
  },
  filippica: {
    id: "filippica", name: "Filippica", latin: "Scheldrede", color: "oratory", cost: 2, faction: "opt",
    base: [{ k: "dmg", n: 11 }, { k: "vuln", n: 2 }], up: [{ k: "dmg", n: 15 }, { k: "vuln", n: 2 }],
    flavor: "Quousque tandem abutere patientia nostra?",
  },
  mosmaiorum: {
    id: "mosmaiorum", name: "Mos maiorum", latin: "De zeden der vaderen", color: "oratory", cost: 1, faction: "opt",
    base: [{ k: "str", n: 2 }, { k: "block", n: 4 }], up: [{ k: "str", n: 3 }, { k: "block", n: 6 }], exhaust: true,
    flavor: "Zo deden onze grootvaders het, en kijk eens hoe goed het met hen afliep.",
  },
  omkoping: {
    id: "omkoping", name: "Largitio", latin: "Omkoping", color: "intrigue", cost: 1,
    base: [{ k: "weak", n: 2 }, { k: "draw", n: 1 }], up: [{ k: "weak", n: 3 }, { k: "draw", n: 2 }],
    flavor: "Elke stem heeft een prijs. De kunst is de wisselkoers.",
  },
  chantage: {
    id: "chantage", name: "Chantage", latin: "Brieven van de Bona Dea", color: "intrigue", cost: 0,
    base: [{ k: "enemyStr", n: -2 }], up: [{ k: "enemyStr", n: -3 }], exhaust: true,
    flavor: "Hij weet dat jij het weet.",
  },
  plebs: {
    id: "plebs", name: "Plebs in de straat", latin: "Turba", color: "intrigue", cost: 1, faction: "pop",
    base: [{ k: "dmg", n: 4, times: 2 }], up: [{ k: "dmg", n: 5, times: 2 }],
    flavor: "Een bende uit de Subura heeft weinig retoriek nodig.",
  },
  graanwet: {
    id: "graanwet", name: "Graanwet", latin: "Lex frumentaria", color: "oratory", cost: 1, faction: "pop",
    base: [{ k: "dmg", n: 4 }, { k: "block", n: 4 }, { k: "heal", n: 2 }],
    up: [{ k: "dmg", n: 6 }, { k: "block", n: 6 }, { k: "heal", n: 3 }],
    flavor: "Brood voor het volk, hoofdpijn voor de schatkist.",
  },
  pilum: {
    id: "pilum", name: "Pilumsalvo", latin: "Pila iacite", color: "legion", cost: 1,
    base: [{ k: "dmg", n: 7 }], up: [{ k: "dmg", n: 10 }],
    flavor: "Werp, trek je gladius, sluit de rijen.",
  },
  testudo: {
    id: "testudo", name: "Testudo", latin: "Schildpadformatie", color: "legion", cost: 1,
    base: [{ k: "block", n: 8 }], up: [{ k: "block", n: 11 }],
    flavor: "Van boven lijkt het een schildpad. Van binnen ruikt het naar zweet.",
  },
  veteranen: {
    id: "veteranen", name: "Muilezels van Marius", latin: "Veterani", color: "legion", cost: 2, faction: "pop",
    base: [{ k: "dmg", n: 12 }, { k: "block", n: 6 }], up: [{ k: "dmg", n: 16 }, { k: "block", n: 8 }],
    flavor: "Ze dragen hun eigen bepakking, en hun eigen wrok.",
  },
  tribunen: {
    id: "tribunen", name: "Tribunen omkopen", latin: "Intercessio te koop", color: "intrigue", cost: 0, faction: "pop",
    base: [{ k: "ap", n: 2 }, { k: "draw", n: 2 }, { k: "tyranny", n: 1 }],
    up: [{ k: "ap", n: 3 }, { k: "draw", n: 2 }, { k: "tyranny", n: 1 }], exhaust: true,
    flavor: "Een veto is goedkoper dan een legioen.",
  },
  rubicon: {
    id: "rubicon", name: "Over de Rubicon", latin: "Alea iacta est", color: "legion", cost: 2, faction: "pop",
    base: [{ k: "dmg", n: 28 }, { k: "str", n: 2 }, { k: "tyranny", n: 1 }],
    up: [{ k: "dmg", n: 36 }, { k: "str", n: 3 }, { k: "tyranny", n: 1 }], exhaust: true,
    flavor: "Een riviertje van niks. Een grens van alles.",
  },
  proscriptie: {
    id: "proscriptie", name: "Proscriptielijst", latin: "Tabula proscriptionis", color: "intrigue", cost: 1, faction: "opt",
    base: [{ k: "dmg", n: 15, pierce: true }, { k: "tyranny", n: 1 }],
    up: [{ k: "dmg", n: 20, pierce: true }, { k: "tyranny", n: 1 }], exhaust: true,
    flavor: "Een naam op het Forum. Een prijs op een hoofd.",
  },
  scu: {
    id: "scu", name: "Noodbesluit", latin: "Senatus consultum ultimum", color: "oratory", cost: 2, faction: "opt",
    base: [{ k: "dmg", n: 22, pierce: true }, { k: "block", n: 8 }, { k: "tyranny", n: 1 }],
    up: [{ k: "dmg", n: 28, pierce: true }, { k: "block", n: 10 }, { k: "tyranny", n: 1 }], exhaust: true,
    flavor: "Laat de consuls ervoor zorgen dat de staat geen schade lijdt. Hoe dan ook.",
  },
  // ---- Bondgenoten ----
  crassus: {
    id: "crassus", name: "Crassus", latin: "Hebzuchtig", color: "ally", cost: 0,
    base: [{ k: "ap", n: 1 }, { k: "denarii", n: 6 }], up: [{ k: "ap", n: 1 }, { k: "draw", n: 1 }, { k: "denarii", n: 8 }],
    flavor: "De rijkste man van Rome. Hij koopt brandende huizen, en de brandweer erbij.",
  },
  clodius: {
    id: "clodius", name: "Clodius", latin: "Opruier", color: "ally", cost: 1, faction: "pop",
    base: [{ k: "dmg", n: 5, times: 2 }, { k: "weak", n: 1 }], up: [{ k: "dmg", n: 6, times: 2 }, { k: "weak", n: 2 }],
    flavor: "Patriciër die zich liet adopteren door een plebejer, om tribuun te kunnen worden.",
  },
  cicero: {
    id: "cicero", name: "Cicero", latin: "Welbespraakt", color: "ally", cost: 1, faction: "opt",
    base: [{ k: "block", n: 9 }, { k: "draw", n: 1 }], up: [{ k: "block", n: 12 }, { k: "draw", n: 2 }],
    flavor: "O tempora, o mores! (En o, wat een ego.)",
  },
  labienus: {
    id: "labienus", name: "Labienus", latin: "Ervaren legaat", color: "ally", cost: 2, faction: "pop",
    base: [{ k: "dmg", n: 13 }, { k: "block", n: 6 }], up: [{ k: "dmg", n: 17 }, { k: "block", n: 8 }],
    flavor: "Je beste legaat. Zolang jij de Republiek dient.",
  },
  julia: {
    id: "julia", name: "Julia", latin: "Familie", color: "ally", cost: 1,
    base: [{ k: "heal", n: 3 }, { k: "draw", n: 1 }], up: [{ k: "heal", n: 5 }, { k: "draw", n: 2 }],
    flavor: "Zolang zij er is, praten de facties nog met elkaar.",
  },
  // ---- Vloeken ----
  tirannie: {
    id: "tirannie", name: "Tirannie", latin: "Odium tyranni", color: "curse", cost: 0, base: [], up: [], unplayable: true,
    flavor: "Twee in je hand: een aanslag. Drie: de Iden van Maart.",
  },
  verraad: {
    id: "verraad", name: "Verraad", latin: "Proditio", color: "curse", cost: 0, base: [], up: [], unplayable: true,
    flavor: "Et tu?",
  },
};

export interface AllyDef { id: AllyId; trait: string; wish: string; faction?: Faction }
export const ALLIES: Record<AllyId, AllyDef> = {
  crassus: { id: "crassus", trait: "Hebzuchtig", wish: "Wil in elk gevecht minstens één keer gespeeld worden." },
  clodius: { id: "clodius", trait: "Opruier", wish: "Wil samen met een andere Intrige-kaart in dezelfde beurt gespeeld worden.", faction: "pop" },
  cicero: { id: "cicero", trait: "Welbespraakt", wish: "Haat Tirannie. Waardeert een debat dat je eerlijk wint.", faction: "opt" },
  labienus: { id: "labienus", trait: "Ervaren legaat", wish: "Wil veldslagen winnen. Over de Rubicon gaan kan hij niet verdragen.", faction: "pop" },
  julia: { id: "julia", trait: "Familie", wish: "Geen wens. Blijft je altijd trouw." },
};
export const isAlly = (id: CardId): id is AllyId => id in ALLIES;

export const RELICS: Record<RelicId, { id: RelicId; name: string; latin: string; text: string }> = {
  stem: { id: "stem", name: "Stem van het volk", latin: "Vox populi", text: `Je eerste Retoriek-kaart per beurt doet +${RULES.stemBonus}.` },
  kroon: { id: "kroon", name: "Burgerkroon", latin: "Corona civica", text: `Begin elk gevecht met ${RULES.kroonBlock} Weerlegging of Formatie.` },
  augur: { id: "augur", name: "Zegen van de augur", latin: "Auspicia", text: `Aanslagen doen ${RULES.attemptDmgAugur} in plaats van ${RULES.attemptDmg}.` },
  aquila: { id: "aquila", name: "Zilveren adelaar", latin: "Aquila", text: `Legioen-kaarten doen +${RULES.aquilaBonus}.` },
};

export const OFFICES: Record<Office, { name: string; text: string; prestige: number }> = {
  quaestor: { name: "Quaestor", text: "Je eerste stap op de Cursus Honorum.", prestige: 0 },
  praetor: { name: "Praetor", text: `+${RULES.praetorHp} maximale Dignitas.`, prestige: 1 },
  consul: { name: "Consul", text: "+1 Auctoritas in de eerste beurt van elk gevecht.", prestige: 2 },
  dictator: { name: "Dictator", text: "Het hoogste ambt. En het gevaarlijkste.", prestige: 4 },
};

export const ARCHETYPES: Record<ArchId, { name: string; text: string; need: number; deck: CardId[]; relic: RelicId; factio: number; fur: string }> = {
  populares: {
    name: "Populares-volkstribuun", text: "Vurige redevoeringen en de steun van de straat.", need: 0, relic: "stem", factio: 1, fur: "#F3C892",
    deck: ["oratio", "oratio", "oratio", "oratio", "gravitas", "gravitas", "gravitas", "pilum", "testudo", "omkoping", "tribunen", "julia"],
  },
  optimaat: {
    name: "Optimaat-traditionalist", text: "Gravitas, procedure en een sterke verdediging.", need: 3, relic: "kroon", factio: -1, fur: "#CFCAD6",
    deck: ["oratio", "oratio", "oratio", "gravitas", "gravitas", "gravitas", "gravitas", "filippica", "pilum", "testudo", "omkoping", "julia"],
  },
  generaal: {
    name: "Grensgeneraal", text: "Legioenen eerst, praten later.", need: 7, relic: "aquila", factio: 0, fur: "#EFE6D8",
    deck: ["oratio", "oratio", "oratio", "gravitas", "gravitas", "pilum", "pilum", "testudo", "testudo", "veteranen", "omkoping", "julia"],
  },
};

const PRAENOMINA = ["Gaius", "Lucius", "Marcus", "Quintus", "Titus", "Publius", "Gnaeus", "Sextus", "Aulus", "Decimus"];
export const newDynasty = (): Dynasty => ({ gens: "Felicia", generation: 1, prestige: 0, history: [], heirlooms: [], friend: null, sin: 0 });
export const heirName = (d: Dynasty) => `${PRAENOMINA[(d.generation - 1) % PRAENOMINA.length]} Felicius${d.generation > 1 ? ` ${["", "", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"][d.generation] ?? d.generation}` : ""}`;

/* ================================================================== */
/*  TEGENSTANDERS                                                      */
/* ================================================================== */

export const ENEMIES: Record<EnemyId, EnemyDef> = {
  catulus: {
    id: "catulus", name: "Catulus", title: "Leider van de Optimaten", arena: "senate", maxHp: 50,
    intro: "De oude garde wil je wetsvoorstel begraven.",
    look: { fur: "#CFCAD6", stripe: "#9C8FD0" },
    pattern: [
      { name: "Spot", attack: 9 },
      { name: "Procedurekwestie", block: 9, attack: 5 },
      { name: "Beroep op de voorvaderen", str: 2, block: 5 },
      { name: "Interruptie", attack: 5, times: 2 },
    ],
  },
  celtillus: {
    id: "celtillus", name: "Celtillus", title: "Opperhoofd der Arverni", arena: "battle", maxHp: 48,
    intro: "Een Gallische stam plundert de Povlakte.",
    look: { fur: "#E8B98F", cloak: "#B8D8C8" },
    pattern: [
      { name: "Strijdkreet", str: 2 },
      { name: "Strijdwagens", attack: 12 },
      { name: "Hinderlaag bij de bosrand", attack: 4, times: 3 },
      { name: "Schildwal", block: 10, attack: 5 },
    ],
  },
  crixus: {
    id: "crixus", name: "Crixus", title: "Gladiator, luitenant van Spartacus", arena: "battle", maxHp: 52,
    intro: "Ontsnapte gladiatoren trekken plunderend door Campanië.",
    look: { fur: "#D9B48A", cloak: "#C9C2B4", hat: "helmet" },
    pattern: [
      { name: "Gladiatorenduel", attack: 7, times: 2 },
      { name: "Net en drietand", attack: 6, weak: 2 },
      { name: "Opstandige woede", str: 3 },
      { name: "Slavenleger", block: 8, attack: 10 },
    ],
  },
  cato: {
    id: "cato", name: "Cato", title: "De onbuigzame stoïcijn", arena: "senate", maxHp: 56,
    intro: "Cato praat tot de zon ondergaat, zodat er niet gestemd kan worden.",
    look: { fur: "#B9B4A8", stripe: "#9C8FD0" },
    pattern: [
      { name: "Filibuster", block: 14, attack: 4 },
      { name: "Stoïcijnse preek", attack: 9, weak: 1 },
      { name: "Onkreukbaar", str: 2, block: 6 },
      { name: "Tot zonsondergang", attack: 3, times: 4 },
    ],
  },
  pompeius: {
    id: "pompeius", name: "Pompeius", title: "Magnus, generaal van de Senaat", arena: "battle", maxHp: 96,
    intro: "De Senaat heeft je tot vijand van de staat verklaard. Pompeius wacht in Griekenland.",
    look: { fur: "#EFE6D8", cloak: "#E9A9A0", hat: "helmet" },
    pattern: [
      { name: "Cavaleriecharge", attack: 11 },
      { name: "Schildmuur", block: 12, attack: 5 },
      { name: "Flankering", attack: 4, times: 3 },
      { name: "Adelaars heffen", str: 2 },
    ],
    phase2: {
      block: 10, str: 1, line: "Pompeius roept zijn veteranen uit Hispania!",
      pattern: [
        { name: "Pijlenregen", attack: 5, times: 3, weak: 1 },
        { name: "Laatste charge", attack: 14 },
        { name: "Hergroeperen", block: 14, attack: 6 },
      ],
    },
  },
};

/* ================================================================== */
/*  KAART VAN ITALIË                                                   */
/* ================================================================== */

export interface MapNode {
  id: string; kind: NodeKind; enemy?: EnemyId; eventId?: EventId;
  label: string; place: string; year: string; lon: number; lat: number; layer: number; next: string[]; blurb: string;
}

export const MAP: Record<string, MapNode> = {
  roma: { id: "roma", layer: 0, kind: "debate", enemy: "catulus", label: "Senaatsdebat", place: "Curia, Roma", year: "88 v.Chr.", lon: 12.48, lat: 41.9, next: ["mediolanum", "ostia"], blurb: "Win en word Praetor." },
  mediolanum: { id: "mediolanum", layer: 1, kind: "battle", enemy: "celtillus", label: "Grensoorlog", place: "Mediolanum", year: "78 v.Chr.", lon: 9.19, lat: 45.46, next: ["baiae"], blurb: "Buit, en Labienus wil met je mee." },
  ostia: { id: "ostia", layer: 1, kind: "market", label: "Markt", place: "Ostia", year: "75 v.Chr.", lon: 12.29, lat: 41.75, next: ["baiae"], blurb: "Koop kaarten en bondgenoten, of laat er een verdwijnen." },
  baiae: { id: "baiae", layer: 2, kind: "villa", label: "Villa", place: "Baiae", year: "72 v.Chr.", lon: 14.07, lat: 40.82, next: ["capua", "campus", "curia"], blurb: "Rust, oefen, ruim op of offer." },
  capua: { id: "capua", layer: 3, kind: "battle", enemy: "crixus", label: "Slavenopstand", place: "Capua", year: "71 v.Chr.", lon: 14.25, lat: 41.08, next: ["ariminum"], blurb: "Crassus betaalt goed voor wie de opstand neerslaat." },
  campus: { id: "campus", layer: 3, kind: "event", eventId: "verkiezing", label: "Verkiezing", place: "Campus Martius", year: "59 v.Chr.", lon: 12.05, lat: 42.3, next: ["ariminum"], blurb: "Word Consul via je factie, je geld of niet." },
  curia: { id: "curia", layer: 3, kind: "debate", enemy: "cato", label: "Debat met Cato", place: "Curia, Roma", year: "60 v.Chr.", lon: 12.95, lat: 42.3, next: ["ariminum"], blurb: "Versla Cato en de Senaat maakt je Consul." },
  ariminum: { id: "ariminum", layer: 4, kind: "event", eventId: "rubicon", label: "De Rubicon", place: "Ariminum", year: "49 v.Chr.", lon: 12.4, lat: 44.15, next: ["pharsalus"], blurb: "Steek je over?" },
  pharsalus: { id: "pharsalus", layer: 5, kind: "boss", enemy: "pompeius", label: "Burgeroorlog", place: "Pharsalus", year: "48 v.Chr.", lon: 22.4, lat: 39.3, next: [], blurb: "De laatste veldslag van de Republiek." },
};
export const MAP_START = "roma";

/* ================================================================== */
/*  KEUZEMOMENTEN                                                      */
/* ================================================================== */

export interface EventOption { label: string; text: string; req?: (s: State) => string | null; apply: (s: State) => string }
export interface GameEventDef { id: EventId; title: string; latin: string; text: string; options: EventOption[] }

export const EVENTS: Record<EventId, GameEventDef> = {
  verkiezing: {
    id: "verkiezing", title: "Consulsverkiezing", latin: "Comitia centuriata",
    text: "De centuriën verzamelen zich op het Marsveld. Wie hier wint, leidt volgend jaar de Republiek.",
    options: [
      {
        label: "Campagne bij het volk", text: "Kan als je naar de Populares neigt. Je wordt Consul. Factie +1.",
        req: (s) => (s.factio >= 1 ? null : "Je moet naar de Populares neigen"),
        apply: (s) => { setOffice(s, "consul"); shiftFactio(s, 1); return "De lagere klassen stemmen massaal. Je bent Consul van Rome."; },
      },
      {
        label: "Steun van de Senaat", text: "Kan als je naar de Optimaten neigt. Je wordt Consul, Factie −1, en je krijgt Mos maiorum.",
        req: (s) => (s.factio <= -1 ? null : "Je moet naar de Optimaten neigen"),
        apply: (s) => { setOffice(s, "consul"); shiftFactio(s, -1); s.deck.push(inst(s, "mosmaiorum")); return "De eerste klasse stemt eerst, en stemt voor jou. Je bent Consul."; },
      },
      {
        label: "Stemmen kopen", text: "−50 Denarii, +1 Tirannie. Je wordt Consul.",
        req: (s) => (s.denarii >= 50 ? null : `${s.denarii} Denarii, nodig 50`),
        apply: (s) => { s.denarii -= 50; addTyranny(s, 1); setOffice(s, "consul"); return "Ambitus heet dat. Iedereen doet het, maar jij doet het zichtbaar. Je bent Consul."; },
      },
      {
        label: "Je terugtrekken", text: "+10 Dignitas.",
        apply: (s) => { s.hp = Math.min(s.maxHp, s.hp + 10); return "Je trekt je terug naar je boeken. Rust is ook een overwinning, zegt men."; },
      },
    ],
  },
  rubicon: {
    id: "rubicon", title: "De Rubicon", latin: "Alea iacta est",
    text: "Een smal riviertje bij Ariminum. Achter je staan je legioenen, voor je ligt Italië. De Senaat eist dat je je leger ontbindt.",
    options: [
      {
        label: "Oversteken", text: "Krijg Over de Rubicon+ en 1 Tirannie. Factie +1. Labienus verliest 2 Trouw.",
        apply: (s) => {
          s.deck.push(inst(s, "rubicon", true)); addTyranny(s, 1); shiftFactio(s, 1); changeTrouw(s, "labienus", -2, "kan niet verdragen dat je de Rubicon overstak");
          return "De teerling is geworpen. Rome vlucht, en Pompeius scheept zich in naar Griekenland.";
        },
      },
      {
        label: "Wachten op de Senaat", text: "+12 Dignitas, Factie −1. Pompeius krijgt tijd: +12 Sterkte.",
        apply: (s) => { s.hp = Math.min(s.maxHp, s.hp + 12); shiftFactio(s, -1); s.bossBonus += 12; return "Je wacht. De Senaat wacht ook, en Pompeius rekruteert ondertussen drie legioenen."; },
      },
    ],
  },
};

const NEUTRAL: CardId[] = ["oratio", "omkoping", "chantage", "pilum", "testudo"];
const POOL: Record<Faction, CardId[]> = {
  pop: ["plebs", "graanwet", "veteranen", "tribunen", "rubicon"],
  opt: ["gravitas", "filippica", "mosmaiorum", "proscriptie", "scu"],
};

export const COLOR_LABEL: Record<Color, string> = { oratory: "Retoriek", intrigue: "Intrige", legion: "Legioen", ally: "Bondgenoot", curse: "Vloek" };
export const FACTION_LABEL: Record<Faction, string> = { pop: "Populares", opt: "Optimaten" };

/* ================================================================== */
/*  RNG                                                                */
/* ================================================================== */

function rnd(s: State): number {
  let t = (s.rng = (s.rng + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function shuffle<T>(s: State, arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const pick = <T,>(s: State, arr: T[]): T => arr[Math.floor(rnd(s) * arr.length)];

/* ================================================================== */
/*  HELPERS                                                            */
/* ================================================================== */

export const effectsOf = (c: CardInst): Effect[] => (c.up ? CARDS[c.id].up : CARDS[c.id].base);
export const isTyrannyCard = (id: CardId): boolean => CARDS[id].base.some((e) => e.k === "tyranny");
export const isCurse = (id: CardId) => CARDS[id].color === "curse";
export const tyrannyInDeck = (s: State): number => s.deck.filter((c) => c.id === "tirannie").length;
export const tyrannyInHand = (s: State): number => (s.combat ? s.combat.hand.filter((c) => c.id === "tirannie").length : 0);
export const currentArena = (s: State): Arena | null => (s.combat ? ENEMIES[s.combat.enemy.id].arena : null);
export const termsFor = (s: State | null, color: Color) =>
  TERMS[(s && currentArena(s)) ?? (color === "legion" ? "battle" : "senate")];
export const factionLean = (s: State): Faction | null => (s.factio > 0 ? "pop" : s.factio < 0 ? "opt" : null);
export const allyName = (id: AllyId) => CARDS[id].name;

/** Kosten, met korting voor kaarten van je factie aan het uiterste van de meter. */
export function costOf(c: CardInst, s?: State | null): number {
  const def = CARDS[c.id];
  if (s && def.faction && Math.abs(s.factio) >= 3 && factionLean(s) === def.faction) return Math.max(0, def.cost - 1);
  return def.cost;
}

export function priceOf(c: CardInst): number {
  if (isAlly(c.id)) return RULES.price.ally;
  return isTyrannyCard(c.id) || c.id === "veteranen" || c.id === "filippica" ? RULES.price.rare : RULES.price.card;
}

function shiftFactio(s: State, n: number) { s.factio = Math.max(-3, Math.min(3, s.factio + n)); }

function setOffice(s: State, o: Office) {
  const order: Office[] = ["quaestor", "praetor", "consul", "dictator"];
  if (order.indexOf(o) <= order.indexOf(s.office)) return;
  if (s.office === "quaestor" && o !== "quaestor") { s.maxHp += RULES.praetorHp; s.hp += RULES.praetorHp; }
  s.office = o;
}

function note(s: State, t: string, tone: Tone) {
  s.notes.push({ t, tone });
  if (s.combat) log(s, t, tone);
}

function addTyranny(s: State, n: number) {
  for (let t = 0; t < n; t++) {
    const curse = inst(s, "tirannie");
    s.deck.push(curse);
    if (s.combat) s.combat.discard.push({ ...curse });
  }
}

function allPiles(s: State): CardInst[][] {
  const c = s.combat;
  return c ? [s.deck, c.hand, c.draw, c.discard, c.exhaust] : [s.deck];
}

/** Verander de Trouw van een bondgenoot. Op 5: Toegewijd (verbeterd). Op 0: Verraad. */
export function changeTrouw(s: State, who: AllyId, n: number, why: string) {
  if (s.trouw[who] === undefined || s.betrayed.includes(who) || who === "julia") return;
  const before = s.trouw[who]!;
  const after = Math.max(0, Math.min(RULES.trouwMax, before + n));
  if (after === before) return;
  s.trouw[who] = after;
  note(s, `${allyName(who)} ${why}: Trouw ${before} → ${after}.`, n > 0 ? "ally" : "bad");
  if (after >= RULES.trouwMax && before < RULES.trouwMax) {
    for (const pile of allPiles(s)) for (const c of pile) if (c.id === who) c.up = true;
    note(s, `${allyName(who)} is je nu Toegewijd: de kaart is verbeterd.`, "ally");
  }
  if (after === 0) {
    s.betrayed.push(who);
    for (const pile of allPiles(s)) for (const c of pile) if (c.id === who) { c.id = "verraad"; c.who = who; c.up = false; }
    note(s, who === "labienus"
      ? `${allyName(who)} verraadt je en loopt over naar Pompeius (+${RULES.labienusBetrayal} Sterkte in de eindstrijd).`
      : `${allyName(who)} verraadt je! De kaart wordt Verraad.`, "tyr");
  }
}

function contextMult(color: Color, kind: "dmg" | "block", arena: Arena | null): number {
  if (!arena) return 1;
  if (arena === "senate" && color === "legion") return 0.5;
  if (arena === "battle" && color === "oratory" && kind === "dmg") return 0.5;
  return 1;
}

export function previewDamage(s: State, card: CardInst, base: number): number {
  const def = CARDS[card.id];
  const c = s.combat;
  let v = Math.floor(base * contextMult(def.color, "dmg", currentArena(s)));
  if (!c) return v;
  v += c.str;
  if (def.color === "oratory" && !c.oratoryUsed && s.relics.includes("stem")) v += RULES.stemBonus;
  if (def.color === "legion" && s.relics.includes("aquila")) v += RULES.aquilaBonus;
  if (c.weak > 0) v = Math.floor(v * 0.75);
  if (c.enemy.vuln > 0) v = Math.floor(v * 1.5);
  return Math.max(0, v);
}

export function previewBlock(s: State, card: CardInst, base: number): number {
  return Math.floor(base * contextMult(CARDS[card.id].color, "block", currentArena(s)));
}

export function currentIntent(e: EnemyState): Intent {
  const def = ENEMIES[e.id];
  const pat = e.phase === 2 && def.phase2 ? def.phase2.pattern : def.pattern;
  return pat[e.idx % pat.length];
}

export function intentDamage(e: EnemyState, it: Intent): number {
  if (it.attack === undefined) return 0;
  let v = it.attack + e.str;
  if (e.weak > 0) v = Math.floor(v * 0.75);
  return Math.max(0, v);
}

function log(s: State, t: string, tone: Tone = "info") {
  if (!s.combat) return;
  s.combat.log.push({ t, tone });
  if (s.combat.log.length > 60) s.combat.log.splice(0, s.combat.log.length - 60);
}

function inst(s: State, id: CardId, up = false): CardInst { return { uid: s.nextUid++, id, up }; }

export const availableNodes = (s: State): string[] => (s.at ? MAP[s.at].next : [MAP_START]);
export const pompeiusHp = (s: State) => ENEMIES.pompeius.maxHp + s.bossBonus + (s.betrayed.includes("labienus") ? RULES.labienusBetrayal : 0);

/* ================================================================== */
/*  SPELVERLOOP                                                        */
/* ================================================================== */

export function initialState(seed = 1, dyn: Dynasty = newDynasty()): State {
  return {
    v: 3, screen: "start", seed, rng: seed >>> 0, arch: "populares", name: heirName(dyn),
    deck: [], hp: RULES.maxHp, maxHp: RULES.maxHp, relics: [], denarii: RULES.startDenarii, factio: 0,
    trouw: {}, betrayed: [], office: "quaestor", bossBonus: 0, at: null, visited: [],
    nextUid: 1, combat: null, reward: null, rewardAlly: null, gains: [], notes: [], villa: null, market: null, removing: false,
    eventResult: null, end: null, event: null,
    stats: { tyrannyPlayed: 0, attempts: 0, turns: 0, cardsPlayed: 0 },
    dyn,
  };
}

function addAlly(s: State, id: AllyId, trouw = RULES.trouwStart) {
  if (s.trouw[id] !== undefined) return;
  s.trouw[id] = id === "julia" ? RULES.trouwMax : trouw;
  s.deck.push(inst(s, id));
}

function newRun(seed: number, arch: ArchId, dyn: Dynasty): State {
  const s = initialState(seed, dyn);
  const a = ARCHETYPES[arch];
  s.arch = arch;
  s.name = heirName(dyn);
  for (const id of a.deck) {
    if (isAlly(id)) addAlly(s, id);
    else s.deck.push(inst(s, id));
  }
  for (const h of dyn.heirlooms) s.deck.push(inst(s, h.id, h.up));
  if (dyn.friend) addAlly(s, dyn.friend, 4);
  addTyranny(s, dyn.sin);
  s.relics = [a.relic];
  s.factio = a.factio;
  s.screen = "map";
  return s;
}

function go(s: State, id: string) {
  if (s.screen !== "map" || !availableNodes(s).includes(id)) return;
  const n = MAP[id];
  s.at = id;
  s.visited.push(id);
  s.gains = [];
  s.notes = [];
  s.eventResult = null;
  // Een factie aan het uiterste maakt de bondgenoten van de andere kant onrustig.
  if (s.factio >= 3) changeTrouw(s, "cicero", -1, "vindt je veel te populistisch");
  if (s.factio <= -3) { changeTrouw(s, "clodius", -1, "vindt je een slaaf van de Senaat"); changeTrouw(s, "labienus", -1, "mist je oude idealen"); }
  if (n.kind === "event") s.screen = "event";
  else if (n.kind === "villa") { s.screen = "villa"; s.villa = "choose"; }
  else if (n.kind === "market") openMarket(s);
  else startCombat(s, n.enemy!);
}

function offerCards(s: State, n: number): CardInst[] {
  const lean = factionLean(s);
  const other: Faction = lean === "pop" ? "opt" : "pop";
  const main = lean ? [...POOL[lean], ...NEUTRAL] : [...POOL.pop, ...POOL.opt, ...NEUTRAL];
  const ids = shuffle(s, main).slice(0, n - 1);
  const overloper = pick(s, POOL[lean ? other : pick(s, ["pop", "opt"] as Faction[])].filter((x) => !ids.includes(x)));
  return shuffle(s, [...ids, overloper]).map((id) => inst(s, id));
}

function openMarket(s: State) {
  const owned = (id: AllyId) => s.trouw[id] !== undefined;
  const allyChoice: AllyId[] = (["crassus", "clodius", "cicero"] as AllyId[]).filter((a) => !owned(a) && (a !== "clodius" || s.factio >= 0) && (a !== "cicero" || s.factio <= 1));
  s.market = { cards: offerCards(s, 4), ally: allyChoice.length ? inst(s, pick(s, allyChoice)) : null, sold: [], removed: false };
  s.screen = "market";
  s.removing = false;
}

function drawCards(s: State, n: number) {
  const c = s.combat!;
  for (let i = 0; i < n; i++) {
    if (c.hand.length >= RULES.maxHand) return;
    if (c.draw.length === 0) {
      if (c.discard.length === 0) return;
      c.draw = shuffle(s, c.discard);
      c.discard = [];
      log(s, "Je schudt je aflegstapel opnieuw.");
    }
    c.hand.push(c.draw.pop()!);
  }
}

function startCombat(s: State, id: EnemyId) {
  const def = ENEMIES[id];
  const max = id === "pompeius" ? pompeiusHp(s) : def.maxHp;
  const T = TERMS[def.arena];
  s.screen = "combat";
  s.combat = {
    enemy: { id, hp: max, max, block: 0, str: 0, weak: 0, vuln: 0, idx: 0, phase: 1 },
    hand: [], draw: shuffle(s, s.deck.map((c) => ({ ...c }))), discard: [], exhaust: [],
    ap: 0, block: 0, str: 0, weak: 0, turn: 0, oratoryUsed: false, playedTurn: [], playedCombat: [], tyrannyCombat: 0, log: [],
  };
  log(s, `${def.name}, ${def.title}. ${def.intro}`);
  if (id === "pompeius" && max > def.maxHp) log(s, `Pompeius is sterker dan verwacht: ${max} ${T.foeHp}.`, "bad");
  startPlayerTurn(s);
  if (s.screen !== "combat") return;
  const c = s.combat;
  if (s.relics.includes("kroon")) { c.block += RULES.kroonBlock; log(s, `Burgerkroon: +${RULES.kroonBlock} ${T.block}.`, "good"); }
  if (s.office === "consul") { c.ap += 1; log(s, "Als Consul begin je met +1 Auctoritas.", "good"); }
}

function finish(s: State, kind: EndKind) {
  const arena = currentArena(s) ?? "senate";
  if (s.combat) s.stats.turns += s.combat.turn;
  s.screen = "end";
  s.end = { kind, arena };
}

function startPlayerTurn(s: State) {
  const c = s.combat!;
  c.turn++;
  c.ap = RULES.apPerTurn;
  c.block = 0;
  c.oratoryUsed = false;
  c.playedTurn = [];
  drawCards(s, RULES.handSize);
  const t = c.hand.filter((x) => x.id === "tirannie").length;
  if (t >= RULES.deathAt) {
    log(s, `${t} Tirannie-kaarten in je hand. De senatoren trekken hun dolken.`, "tyr");
    finish(s, "assassinated");
  } else if (t >= RULES.attemptAt) {
    const dmg = s.relics.includes("augur") ? RULES.attemptDmgAugur : RULES.attemptDmg;
    s.hp -= dmg;
    s.stats.attempts++;
    s.event = { dmg };
    log(s, `Aanslag! Een dolk in de menigte: −${dmg} Dignitas (niets houdt hem tegen).`, "tyr");
    if (s.hp <= 0) finish(s, "assassinated");
  }
}

function dealDamage(s: State, amount: number, pierce: boolean) {
  const e = s.combat!.enemy;
  let d = amount;
  if (!pierce) { const a = Math.min(e.block, d); e.block -= a; d -= a; }
  e.hp = Math.max(0, e.hp - d);
  const def = ENEMIES[e.id];
  if (def.phase2 && e.phase === 1 && e.hp > 0 && e.hp <= e.max / 2) {
    const T = TERMS[def.arena];
    e.phase = 2; e.idx = 0; e.block += def.phase2.block; e.str += def.phase2.str;
    log(s, `${def.phase2.line} (+${def.phase2.block} ${T.block}, +${def.phase2.str} ${T.str})`, "bad");
  }
}

function playCard(s: State, uid: number) {
  const c = s.combat;
  if (!c || s.screen !== "combat" || s.event) return;
  const i = c.hand.findIndex((x) => x.uid === uid);
  if (i < 0) return;
  const card = c.hand[i];
  const def = CARDS[card.id];
  const cost = costOf(card, s);
  if (def.unplayable || cost > c.ap) return;
  const T = TERMS[currentArena(s)!];
  c.ap -= cost;
  c.hand.splice(i, 1);
  s.stats.cardsPlayed++;
  const parts: string[] = [];
  for (const ef of effectsOf(card)) {
    if (c.enemy.hp <= 0) break;
    switch (ef.k) {
      case "dmg": {
        const v = previewDamage(s, card, ef.n);
        const times = ef.times ?? 1;
        for (let t = 0; t < times && c.enemy.hp > 0; t++) dealDamage(s, v, !!ef.pierce);
        parts.push(`${times > 1 ? `${times}× ` : ""}${v} ${T.dmg}${ef.pierce ? ` (${T.pierce})` : ""}`);
        break;
      }
      case "block": { const v = previewBlock(s, card, ef.n); c.block += v; parts.push(`+${v} ${T.block}`); break; }
      case "draw": drawCards(s, ef.n); parts.push(`trek ${ef.n}`); break;
      case "ap": c.ap += ef.n; parts.push(`+${ef.n} Auctoritas`); break;
      case "weak": c.enemy.weak += ef.n; parts.push(`rivaal ${ef.n} ${T.weak}`); break;
      case "vuln": c.enemy.vuln += ef.n; parts.push(`rivaal ${ef.n} ${T.vuln}`); break;
      case "enemyStr": c.enemy.str += ef.n; parts.push(`rivaal ${ef.n} ${T.str}`); break;
      case "str": c.str += ef.n; parts.push(`+${ef.n} ${T.str}`); break;
      case "heal": s.hp = Math.min(s.maxHp, s.hp + ef.n); parts.push(`+${ef.n} Dignitas`); break;
      case "denarii": s.denarii += ef.n; parts.push(`+${ef.n} Denarii`); break;
      case "tyranny": addTyranny(s, ef.n); s.stats.tyrannyPlayed++; c.tyrannyCombat++; break;
    }
  }
  if (def.color === "oratory") c.oratoryUsed = true;
  c.playedTurn.push(card.id);
  c.playedCombat.push(card.id);
  (def.exhaust ? c.exhaust : c.discard).push(card);
  log(s, `${def.name}${card.up ? "+" : ""}: ${parts.join(", ")}.`, isAlly(card.id) ? "ally" : "good");
  if (isTyrannyCard(card.id)) {
    log(s, `Er gaat Tirannie in je stapel (nu ${tyrannyInDeck(s)}).`, "tyr");
    changeTrouw(s, "cicero", -1, "keurt je tirannie af");
    if (card.id === "rubicon") changeTrouw(s, "labienus", -2, "kan niet verdragen dat je de Rubicon overstak");
  }
  if (c.enemy.hp <= 0) winCombat(s);
}

function winCombat(s: State) {
  const c = s.combat!;
  const def = ENEMIES[c.enemy.id];
  log(s, `${def.name} is verslagen!`, "good");
  s.stats.turns += c.turn;
  s.notes = [];
  // Wensen van bondgenoten
  if (s.trouw.crassus !== undefined) changeTrouw(s, "crassus", c.playedCombat.includes("crassus") ? 1 : -1, c.playedCombat.includes("crassus") ? "is blij dat je zijn geld gebruikte" : "voelt zich genegeerd");
  if (def.arena === "senate" && c.tyrannyCombat === 0) changeTrouw(s, "cicero", 1, "bewondert je eerlijke overwinning");
  if (def.arena === "battle") changeTrouw(s, "labienus", 1, "viert de overwinning met je");
  const g: string[] = [];
  let ally: AllyId | null = null;
  switch (def.id) {
    case "catulus":
      s.denarii += 20; setOffice(s, "praetor");
      g.push("+20 Denarii", `Je bent nu Praetor: +${RULES.praetorHp} maximale Dignitas`);
      ally = s.factio >= 2 ? "clodius" : "cicero";
      break;
    case "celtillus":
      s.denarii += 45; g.push("+45 Denarii aan buit"); ally = "labienus"; break;
    case "crixus":
      s.denarii += 30; g.push("+30 Denarii"); ally = "crassus"; break;
    case "cato":
      setOffice(s, "consul"); shiftFactio(s, -1);
      g.push("De Senaat benoemt je tot Consul: +1 Auctoritas in beurt 1", "Factie schuift richting de Optimaten");
      ally = s.trouw.cicero === undefined ? "cicero" : "clodius";
      break;
    case "pompeius":
      setOffice(s, "dictator");
      s.screen = "end";
      s.end = { kind: tyrannyInDeck(s) >= RULES.tyrantEnding ? "tyrant" : "triumph", arena: def.arena };
      return;
  }
  s.gains = g;
  s.reward = offerCards(s, 3);
  s.rewardAlly = ally && s.trouw[ally] === undefined ? inst(s, ally) : null;
  s.screen = "reward";
}

function endTurn(s: State) {
  const c = s.combat;
  if (!c || s.screen !== "combat" || s.event) return;
  // Wens van Clodius
  if (c.playedTurn.includes("clodius")) {
    const others = c.playedTurn.filter((id) => id !== "clodius" && CARDS[id].color === "intrigue").length;
    changeTrouw(s, "clodius", others > 0 ? 1 : -1, others > 0 ? "geniet van de chaos die jullie samen stoken" : "vindt je te braaf");
  }
  // Verraad in de hand doet pijn
  const traitors = c.hand.filter((x) => x.id === "verraad");
  if (traitors.length) {
    const dmg = traitors.length * RULES.verraadDmg;
    s.hp -= dmg;
    log(s, `Verraad in je hand (${traitors.map((t) => (t.who ? allyName(t.who) : "?")).join(", ")}): −${dmg} Dignitas.`, "tyr");
  }
  c.discard.push(...c.hand);
  c.hand = [];
  c.weak = Math.max(0, c.weak - 1);
  const e = c.enemy;
  const def = ENEMIES[e.id];
  const T = TERMS[def.arena];
  const it = currentIntent(e);
  e.block = 0;
  if (it.block) e.block += it.block;
  if (it.str) { e.str += it.str; log(s, `${def.name}: ${it.name}, +${it.str} ${T.str}.`, "bad"); }
  if (it.attack !== undefined) {
    const per = intentDamage(e, it);
    const times = it.times ?? 1;
    let taken = 0;
    for (let t = 0; t < times; t++) { const a = Math.min(c.block, per); c.block -= a; taken += per - a; }
    s.hp -= taken;
    log(s, `${def.name}: ${it.name}, ${T.attack.toLowerCase()} ${times > 1 ? `${times}× ${per}` : per}. Je verliest ${taken} Dignitas.`, taken > 0 ? "bad" : "info");
  } else if (it.block) log(s, `${def.name}: ${it.name}, +${it.block} ${T.block}.`, "bad");
  if (it.weak) { c.weak += it.weak; log(s, `Je bent ${it.weak} beurt ${T.weak}.`, "bad"); }
  e.weak = Math.max(0, e.weak - 1);
  e.vuln = Math.max(0, e.vuln - 1);
  e.idx++;
  if (s.hp <= 0) { s.hp = 0; finish(s, "defeat"); return; }
  startPlayerTurn(s);
}

/** Wat een run oplevert voor de dynastie. */
export function runPrestige(s: State): number {
  let p = OFFICES[s.office].prestige;
  if (s.end?.kind === "triumph") p += 1;
  return p;
}

function legacy(s: State, heirlooms: number[]) {
  const d = s.dyn;
  const p = runPrestige(s);
  const cards = s.deck.filter((c) => heirlooms.includes(c.uid) && !isCurse(c.id) && !isAlly(c.id)).slice(0, 2);
  const friends = (Object.entries(s.trouw) as [AllyId, number][])
    .filter(([id, t]) => id !== "julia" && !s.betrayed.includes(id) && t >= 4)
    .sort((a, b) => b[1] - a[1]);
  const kind = s.end?.kind ?? "defeat";
  return {
    gens: d.gens,
    generation: d.generation + 1,
    prestige: d.prestige + p,
    history: [...d.history, { name: s.name, arch: s.arch, office: s.office, end: kind, prestige: p }],
    heirlooms: cards.map((c) => ({ id: c.id, up: c.up })),
    friend: friends[0]?.[0] ?? null,
    sin: kind === "tyrant" || kind === "assassinated" ? 1 : 0,
  } satisfies Dynasty;
}

export function reducer(prev: State, a: Action): State {
  if (a.type === "START") {
    if (ARCHETYPES[a.arch].need > prev.dyn.prestige) return prev;
    return newRun(a.seed, a.arch, prev.dyn);
  }
  if (a.type === "TO_START") return initialState(prev.seed, prev.dyn);
  if (a.type === "SET_DYN") return { ...prev, dyn: a.dyn, name: heirName(a.dyn) };
  if (a.type === "LEGACY") {
    if (prev.screen !== "end") return prev;
    const dyn = legacy(prev, a.heirlooms);
    return initialState(prev.seed, dyn);
  }
  const s: State = JSON.parse(JSON.stringify(prev));
  switch (a.type) {
    case "GO": go(s, a.node); break;
    case "PLAY": playCard(s, a.uid); break;
    case "END_TURN": endTurn(s); break;
    case "DISMISS_EVENT": s.event = null; break;
    case "PICK_REWARD": {
      if (s.screen !== "reward" || !s.reward) return prev;
      if (a.index === "ally" && s.rewardAlly && isAlly(s.rewardAlly.id)) {
        addAlly(s, s.rewardAlly.id);
      } else if (typeof a.index === "number" && s.reward[a.index]) {
        const card = s.reward[a.index];
        s.deck.push(card);
        const f = CARDS[card.id].faction;
        if (f) shiftFactio(s, f === "pop" ? 1 : -1);
      }
      s.reward = null; s.rewardAlly = null; s.combat = null; s.screen = "map";
      break;
    }
    case "EVENT_CHOOSE": {
      const n = s.at ? MAP[s.at] : null;
      if (s.screen !== "event" || !n?.eventId || s.eventResult) return prev;
      const opt = EVENTS[n.eventId].options[a.index];
      if (!opt || (opt.req && opt.req(s))) return prev;
      s.notes = [];
      s.eventResult = opt.apply(s);
      break;
    }
    case "TO_MAP":
      if (s.screen === "event" && s.eventResult) { s.eventResult = null; s.screen = "map"; }
      else if (s.screen === "market") { s.market = null; s.screen = "map"; }
      else return prev;
      break;
    case "BUY": {
      const m = s.market;
      if (s.screen !== "market" || !m) return prev;
      const card = m.ally?.uid === a.uid ? m.ally : m.cards.find((c) => c.uid === a.uid);
      if (!card || m.sold.includes(card.uid) || s.denarii < priceOf(card)) return prev;
      s.denarii -= priceOf(card);
      m.sold.push(card.uid);
      if (isAlly(card.id)) addAlly(s, card.id);
      else {
        s.deck.push(card);
        const f = CARDS[card.id].faction;
        if (f) shiftFactio(s, f === "pop" ? 1 : -1);
      }
      break;
    }
    case "MARKET_REMOVE_MODE": if (s.screen === "market" && s.market && !s.market.removed) s.removing = a.on; break;
    case "MARKET_REMOVE": {
      const m = s.market;
      const i = s.deck.findIndex((x) => x.uid === a.uid);
      if (s.screen !== "market" || !m || m.removed || i < 0 || s.denarii < RULES.price.remove) return prev;
      const c = s.deck[i];
      if (isAlly(c.id)) { delete s.trouw[c.id]; }
      s.denarii -= RULES.price.remove;
      s.deck.splice(i, 1);
      m.removed = true;
      s.removing = false;
      break;
    }
    case "VILLA_MODE": if (s.screen === "villa") s.villa = a.mode; break;
    case "VILLA_REST":
      if (s.screen !== "villa") return prev;
      s.hp = Math.min(s.maxHp, s.hp + RULES.restHeal); s.villa = null; s.screen = "map"; break;
    case "VILLA_UPGRADE": {
      const c = s.deck.find((x) => x.uid === a.uid);
      if (s.screen !== "villa" || !c || c.up || isCurse(c.id)) return prev;
      c.up = true; s.villa = null; s.screen = "map"; break;
    }
    case "VILLA_REMOVE": {
      const i = s.deck.findIndex((x) => x.uid === a.uid);
      if (s.screen !== "villa" || i < 0) return prev;
      const c = s.deck[i];
      if (isAlly(c.id)) delete s.trouw[c.id];
      s.deck.splice(i, 1); s.villa = null; s.screen = "map"; break;
    }
    case "VILLA_RELIC":
      if (s.screen !== "villa" || s.relics.includes(a.id)) return prev;
      s.relics.push(a.id); s.villa = null; s.screen = "map"; break;
  }
  return s;
}
