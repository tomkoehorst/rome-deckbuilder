// De Zitting: een senaatsstrijd als bord met senatorgroepen, een klok en kaarten met twee gebruikswijzen.

import { relicFx, RELICS } from "./relics";

export type Interest = "traditie" | "geld" | "veiligheid" | "eer";
export type Rhet = "ex" | "arg" | "per";
export type GroupId = string;

export const INTEREST_LABEL: Record<Interest, string> = {
  traditie: "Traditie", geld: "Geld", veiligheid: "Veiligheid", eer: "Eer",
};
export const RHET_LABEL: Record<Rhet, string> = { ex: "Opening", arg: "Argument", per: "Slot" };

export type Group = {
  id: GroupId; name: string; who: string; votes: number;
  interest: Interest | null; lean: number; pledge: number;
};

export const LEAN_MAX = 5;

export const START_GROUPS: Group[] = [
  { id: "adel", name: "Oude adel", who: "Consulaire families, hoeders van de mos maiorum", votes: 80, interest: "traditie", lean: -3, pledge: 0 },
  { id: "ridders", name: "Ridders", who: "Rijk geworden senatoren met belangen in de handel", votes: 50, interest: "geld", lean: 0, pledge: 0 },
  { id: "pompeianen", name: "Pompeianen", who: "Mannen van Pompeius, gevoelig voor zijn aanzien", votes: 60, interest: "eer", lean: -1, pledge: 0 },
  { id: "veteranen", name: "Oud-officieren", who: "Willen land voor hun soldaten", votes: 40, interest: "veiligheid", lean: 2, pledge: 0 },
  { id: "jongeren", name: "Jonge honden", who: "Ambitieuze nieuwkomers op zoek naar naam", votes: 30, interest: "eer", lean: 1, pledge: 0 },
  { id: "twijfelaars", name: "Achterbank", who: "Pedarii: stemmen met wie op dat moment wint", votes: 40, interest: null, lean: 0, pledge: 0 },
];

// Effect van één helft van een kaart.
export type Effect = {
  sway?: number;        // verschuif doelgroep naar jou
  pledge?: number;      // toezegging op doelgroep: vangt Cato's verschuivingen op
  swayAppeal?: number;  // verschuif alle groepen met het belang van de kaart
  cancel?: boolean;     // verijdel een plan van Cato
  draw?: number;
  ap?: number;
  denarii?: number;     // + krijgen, - kosten
  scandal?: number;
  scandalDown?: number;       // haal Schandaal weg (niet onder nul)
  swayPerScandal?: number;    // extra verschuiving per punt Schandaal dat je nu hebt
  swayPerPlayed?: number;     // extra verschuiving per kaart die je al deze beurt speelde (max. 4)
  swayPerDenarii?: number;    // extra verschuiving per 30 denarii die je bezit (max. 4)
  cashPledge?: number;        // wissel de toezegging op de doelgroep in: per toezegging extra verschuiving
  swayAll?: number;           // verschuif alle groepen
  pledgeLeaning?: number;     // toezegging bij elke groep die al naar jou overhelt
};
/** Bouwplannen: waar je stapel naartoe groeit. */
export type Plan = "schandaal" | "traditie" | "redenaar" | "patronaat";
export const PLAN_INFO: Record<Plan, { name: string; latin: string; what: string; color: string }> = {
  schandaal: { name: "Wandelgang", latin: "Ambitus", what: "Je speelt kaarten in de wandelgang en leeft op de rand van het schandaal. Elk punt Schandaal maakt je kaarten sterker, tot het je opbreekt.", color: "#D9826A" },
  traditie: { name: "Mos maiorum", latin: "Auctoritas", what: "Je verzamelt toezeggingen en wisselt ze op het juiste moment in. Traag, maar de tegenstander raakt je moeilijk.", color: "#8E7CC3" },
  redenaar: { name: "Redenaar", latin: "Eloquentia", what: "Je bouwt ketens: veel kaarten in één beurt, openingen en sloten die applaus oogsten.", color: "#5E9C8F" },
  patronaat: { name: "Patronaat", latin: "Clientela", what: "Je zet je denarii om in stemmen. Hoe rijker je binnenkomt, hoe harder je kaarten slaan.", color: "#D4A537" },
};
/** Sleutelwoorden: Eenmalig = na het spelen weg voor de rest van deze zitting. Behoud = blijft in je hand als je je beurt eindigt. */
export type Keyword = "eenmalig" | "behoud";
export type Card = {
  id: string; name: string; latin?: string; cost: number;
  rhet: Rhet | null; appeal: Interest | null;
  zaal: Effect; gang: Effect; gangName: string;
  plan?: Plan; keywords?: Keyword[];
};

export const CARDS: Record<string, Card> = {
  captatio: { id: "captatio", name: "Captatio benevolentiae", latin: "De zaal welwillend stemmen", cost: 1, rhet: "ex", appeal: null,
    zaal: { sway: 1, draw: 1 }, gangName: "Vleierij", gang: { sway: 2, scandal: 1 } },
  exemplum: { id: "exemplum", name: "Exemplum", latin: "Een voorbeeld uit de voorouders", cost: 1, rhet: "arg", appeal: "traditie",
    zaal: { sway: 1 }, gangName: "Familiebanden", gang: { sway: 2, pledge: 1, scandal: 1 } },
  schatkist: { id: "schatkist", name: "Cijfers van de schatkist", cost: 1, rhet: "arg", appeal: "geld",
    zaal: { sway: 1 }, gangName: "Omkoping", gang: { sway: 4, denarii: -20, scandal: 1 } },
  galliers: { id: "galliers", name: "Dreiging uit Gallië", cost: 1, rhet: "arg", appeal: "veiligheid",
    zaal: { sway: 1 }, gangName: "Veteranen voor de deur", gang: { sway: 3, scandal: 1 } },
  eer: { id: "eer", name: "De eer van Rome", cost: 1, rhet: "arg", appeal: "eer",
    zaal: { sway: 1 }, gangName: "Belofte van een ambt", gang: { sway: 3, scandal: 1 } },
  peroratio: { id: "peroratio", name: "Peroratio", latin: "Het slot dat de zaal doet opstaan", cost: 1, rhet: "per", appeal: null,
    zaal: { sway: 1 }, gangName: "Vriendendienst", gang: { pledge: 2, scandal: 1 } },
  interruptie: { id: "interruptie", name: "Interruptie", latin: "Hem in de rede vallen", cost: 1, rhet: null, appeal: null,
    zaal: { cancel: true }, gangName: "Roepers op de galerij", gang: { cancel: true, ap: 1, scandal: 1 } },
  tong: { id: "tong", name: "Gouden tong", latin: "Wie spreekt als jij, wordt onthouden", cost: 1, rhet: "per", appeal: null,
    zaal: { sway: 2, draw: 1 }, gangName: "Fluistercampagne", gang: { sway: 3, scandal: 1 } },
  // Voorbereiding: extra kaarten
  cincinnatus: { id: "cincinnatus", name: "Het voorbeeld van Cincinnatus", cost: 2, rhet: "arg", appeal: "traditie",
    zaal: { sway: 3, pledge: 1 }, gangName: "Oude schulden innen", gang: { pledge: 3, scandal: 1 } },
  crassus: { id: "crassus", name: "Het geld van Crassus", cost: 1, rhet: null, appeal: "geld",
    zaal: { denarii: 30, draw: 1 }, gangName: "Grote omkoping", gang: { sway: 5, denarii: -30, scandal: 1 } },
  forum: { id: "forum", name: "De menigte op het forum", cost: 2, rhet: "arg", appeal: "veiligheid",
    zaal: { swayAppeal: 1 }, gangName: "Knokploeg van Clodius", gang: { swayAppeal: 2, scandal: 2 } },
  gezag: { id: "gezag", name: "Gezag van de consul", cost: 0, rhet: null, appeal: null,
    zaal: { ap: 1 }, gangName: "Lictoren in de deuropening", gang: { ap: 2, scandal: 1 } },
  triomf: { id: "triomf", name: "Herinnering aan een triomf", cost: 1, rhet: "per", appeal: "eer",
    zaal: { sway: 2 }, gangName: "Gladiatorenspelen beloven", gang: { swayAppeal: 1, denarii: -20, scandal: 1 } },
  // Kaarten van vrienden, familie en ambten (campagne)
  gravitas: { id: "gravitas", name: "Gravitas van Cato", latin: "Een knik van de strengste man van Rome", cost: 1, rhet: "arg", appeal: "traditie",
    zaal: { sway: 2, pledge: 1 }, gangName: "Een stil woord met de oude families", gang: { pledge: 3, scandal: 1 } },
  pompeius: { id: "pompeius", name: "Veteranen van Pompeius", latin: "Zijn mannen staan achter je", cost: 1, rhet: "arg", appeal: "veiligheid",
    zaal: { sway: 2 }, gangName: "Soldaten op het forum", gang: { swayAppeal: 2, scandal: 1 } },
  filippica: { id: "filippica", name: "Een redevoering van Cicero", latin: "Quo usque tandem…", cost: 2, rhet: "per", appeal: null,
    zaal: { sway: 3, draw: 1 }, gangName: "Een venijnig pamflet", gang: { sway: 4, scandal: 1 } },
  clementia: { id: "clementia", name: "Clementia", latin: "De mildheid van Caesar", cost: 1, rhet: "ex", appeal: "eer",
    zaal: { sway: 1, pledge: 1, draw: 1 }, gangName: "Schulden kwijtschelden", gang: { sway: 3, denarii: -20, scandal: 1 } },
  huwelijk: { id: "huwelijk", name: "Schoonfamilie", latin: "Een huwelijk is een verbond", cost: 0, rhet: null, appeal: null,
    zaal: { pledge: 1, draw: 1 }, gangName: "Familieberaad", gang: { pledge: 2, ap: 1, scandal: 1 } },
  fasces: { id: "fasces", name: "De fasces van de consul", latin: "Twaalf lictoren gaan je voor", cost: 0, rhet: "ex", appeal: null,
    zaal: { ap: 1, draw: 1 }, gangName: "Lictoren voor de deur", gang: { ap: 2, scandal: 1 } },
  praetexta: { id: "praetexta", name: "Toga praetexta", latin: "De purperen zoom van het ambt", cost: 0, rhet: null, appeal: null,
    zaal: { draw: 2 }, gangName: "Ambtelijke gunsten", gang: { sway: 2, scandal: 1 } },
  // Kaarten van gebouwen die je op de kaart neerzet (campagne). Weg als een rivaal de plek overneemt.
  b_haven: { id: "b_haven", name: "Schepen uit het oosten", latin: "De kaden liggen vol", cost: 0, rhet: null, appeal: "geld", plan: "patronaat",
    zaal: { denarii: 15, draw: 1 }, gangName: "Smokkelwaar", gang: { denarii: 30, scandal: 2 } },
  b_markt: { id: "b_markt", name: "Het marktplein", latin: "Kooplieden kennen je naam", cost: 1, rhet: "arg", appeal: "geld", plan: "patronaat",
    zaal: { sway: 1, denarii: 10 }, gangName: "Krediet voor vrienden", gang: { sway: 3, pledge: 1, scandal: 1 } },
  b_basiliek: { id: "b_basiliek", name: "De rechtszaal", latin: "Recht spreken onder je eigen dak", cost: 1, rhet: "arg", appeal: "traditie", plan: "traditie",
    zaal: { sway: 1, cashPledge: 1 }, gangName: "Getuigen kopen", gang: { sway: 4, scandal: 2 } },
  b_bad: { id: "b_bad", name: "Een gesprek in het bad", latin: "Wie samen badt, wordt het eens", cost: 0, rhet: null, appeal: null, plan: "schandaal", keywords: ["behoud"],
    zaal: { pledge: 1, draw: 1 }, gangName: "Fluisteren in de stoom", gang: { pledge: 2, ap: 1, scandal: 1 } },
};

// Beloningskaarten: komen alleen in je stapel als je ze na een gewonnen confrontatie kiest.
Object.assign(CARDS, {
  getuige: { id: "getuige", name: "Een betrouwbare getuige", latin: "Testis fide dignus", cost: 1, rhet: "arg", appeal: "traditie",
    zaal: { sway: 1, pledge: 1 }, gangName: "Een omgekochte getuige", gang: { sway: 3, denarii: -10, scandal: 1 } },
  veto: { id: "veto", name: "Veto van een tribuun", latin: "Intercessio", cost: 1, rhet: null, appeal: null,
    zaal: { cancel: true, draw: 1 }, gangName: "De tribuun en zijn knokploeg", gang: { cancel: true, ap: 1, draw: 1, scandal: 1 } },
  clientela: { id: "clientela", name: "Je cliënten", latin: "De ochtendgroet in je atrium", cost: 1, rhet: "ex", appeal: null,
    zaal: { pledge: 2 }, gangName: "Cliënten met knuppels", gang: { sway: 2, pledge: 1, scandal: 1 } },
  brood: { id: "brood", name: "Brood en spelen", latin: "Panem et circenses", cost: 2, rhet: "arg", appeal: "eer",
    zaal: { swayAppeal: 1, draw: 1 }, gangName: "Gratis graan uitdelen", gang: { swayAppeal: 2, denarii: -25, scandal: 1 } },
  ars: { id: "ars", name: "Ars rhetorica", latin: "Een opening uit het handboek", cost: 0, rhet: "ex", appeal: null,
    zaal: { draw: 1 }, gangName: "Een gehuurde claque", gang: { sway: 1, scandal: 1 } },
} satisfies Record<string, Card>);

// Kaarten van de bouwplannen: ze komen alleen via beloningen en relics in je stapel.
Object.assign(CARDS, {
  // Wandelgang
  dossier: { id: "dossier", name: "Het dossier", latin: "Wat hij liever verzwijgt", cost: 1, rhet: "arg", appeal: null, plan: "schandaal",
    zaal: { sway: 1, draw: 1 }, gangName: "Compromat", gang: { sway: 2, swayPerScandal: 1, scandal: 1 } },
  opruiing: { id: "opruiing", name: "Opruiing", latin: "De straat luistert", cost: 2, rhet: null, appeal: null, plan: "schandaal",
    zaal: { sway: 2 }, gangName: "De straat opzetten", gang: { swayAll: 1, scandal: 2 } },
  reiniging: { id: "reiniging", name: "Een reinigingsoffer", latin: "Lustratio", cost: 1, rhet: null, appeal: null, plan: "schandaal",
    zaal: { scandalDown: 2, draw: 1 }, gangName: "Een dankbare vriend", gang: { sway: 2, scandal: 1 } },
  // Mos maiorum
  mos: { id: "mos", name: "Mos maiorum", latin: "De zeden van de voorouders", cost: 1, rhet: "arg", appeal: "traditie", plan: "traditie",
    zaal: { pledge: 2 }, gangName: "Een stille afspraak", gang: { pledge: 3, scandal: 1 } },
  schuld: { id: "schuld", name: "Een oude schuld", latin: "Gratia referenda", cost: 1, rhet: null, appeal: null, plan: "traditie",
    zaal: { cashPledge: 2 }, gangName: "Schuld innen met rente", gang: { cashPledge: 3, scandal: 1 } },
  vertrouwen: { id: "vertrouwen", name: "Het vertrouwen van de adel", latin: "Fides", cost: 2, rhet: null, appeal: "traditie", plan: "traditie",
    zaal: { pledgeLeaning: 1, draw: 1 }, gangName: "Een gezamenlijke verklaring", gang: { pledgeLeaning: 2, scandal: 1 } },
  // Redenaar
  crescendo: { id: "crescendo", name: "Crescendo", latin: "Steeds luider", cost: 1, rhet: null, appeal: null, plan: "redenaar",
    zaal: { swayPerPlayed: 1 }, gangName: "Een verborgen claque", gang: { sway: 2, scandal: 1 } },
  improvisatie: { id: "improvisatie", name: "Improvisatie", latin: "Ex tempore", cost: 0, rhet: "ex", appeal: null, plan: "redenaar", keywords: ["eenmalig"],
    zaal: { draw: 2, ap: 1 }, gangName: "Een toegestoken briefje", gang: { draw: 2, ap: 2, scandal: 1 } },
  voorbereid: { id: "voorbereid", name: "Voorbereide opening", latin: "Exordium meditatum", cost: 1, rhet: "ex", appeal: null, plan: "redenaar", keywords: ["behoud"],
    zaal: { sway: 1, draw: 1 }, gangName: "Een gehuurde claque", gang: { sway: 2, scandal: 1 } },
  // Patronaat
  mecenas: { id: "mecenas", name: "Mecenaat", latin: "Wie betaalt, bepaalt", cost: 1, rhet: "arg", appeal: "geld", plan: "patronaat",
    zaal: { sway: 2, swayPerDenarii: 1 }, gangName: "Schenking in het geheim", gang: { sway: 3, swayPerDenarii: 2, denarii: -20, scandal: 1 } },
  uitdeling: { id: "uitdeling", name: "Uitdeling aan de cliënten", latin: "Sportula", cost: 1, rhet: null, appeal: "geld", plan: "patronaat",
    zaal: { denarii: -20, pledge: 2 }, gangName: "Een zak zilver in het donker", gang: { denarii: -30, pledge: 3, scandal: 1 } },
  lastercampagne: { id: "lastercampagne", name: "Lastercampagne", latin: "Calumnia", cost: 1, rhet: "arg", appeal: null, plan: "schandaal",
    zaal: { sway: 1 }, gangName: "Pamfletten in de nacht", gang: { sway: 3, swayPerScandal: 1, scandal: 1 } },
  gelekt: { id: "gelekt", name: "Een gelekte brief", latin: "Epistula", cost: 2, rhet: null, appeal: null, plan: "schandaal",
    zaal: { cancel: true }, gangName: "Alles publiek maken", gang: { cancel: true, draw: 2, scandal: 2 } },
  bloedvete: { id: "bloedvete", name: "Bloedvete", latin: "Inimicitia", cost: 0, rhet: null, appeal: null, plan: "schandaal", keywords: ["eenmalig"],
    zaal: { sway: 1 }, gangName: "Een afrekening in het donker", gang: { sway: 6, scandal: 2 } },
  amnestie: { id: "amnestie", name: "Amnestie", latin: "Oblivio", cost: 2, rhet: null, appeal: null, plan: "schandaal",
    zaal: { scandalDown: 3, ap: 1 }, gangName: "Een stille afkoop", gang: { swayAll: 1, scandal: 1 } },
  senaatsbesluit: { id: "senaatsbesluit", name: "Een oud senaatsbesluit", latin: "Senatus consultum", cost: 1, rhet: "arg", appeal: "traditie", plan: "traditie",
    zaal: { sway: 1, pledge: 1 }, gangName: "Een verdraaide precedent", gang: { sway: 1, pledge: 2, scandal: 1 } },
  ereschuld: { id: "ereschuld", name: "Een ereschuld", latin: "Beneficium", cost: 2, rhet: null, appeal: null, plan: "traditie",
    zaal: { cashPledge: 3, draw: 1 }, gangName: "Schuld met rente", gang: { cashPledge: 4, scandal: 1 } },
  genealogie: { id: "genealogie", name: "Stamboom van de gens", latin: "Imagines", cost: 0, rhet: null, appeal: "traditie", plan: "traditie", keywords: ["behoud"],
    zaal: { pledge: 1 }, gangName: "Een vervalste stamboom", gang: { pledge: 2, scandal: 1 } },
  princeps: { id: "princeps", name: "Princeps senatus", latin: "De eerste die spreekt", cost: 1, rhet: null, appeal: "traditie", plan: "traditie", keywords: ["eenmalig"],
    zaal: { pledgeLeaning: 2 }, gangName: "Een verklaring zonder bewijs", gang: { pledgeLeaning: 3, scandal: 1 } },
  retorisch: { id: "retorisch", name: "Retorische vraag", latin: "Quo usque tandem?", cost: 1, rhet: "arg", appeal: null, plan: "redenaar",
    zaal: { swayPerPlayed: 1 }, gangName: "Een ingestudeerde vraag", gang: { sway: 1, scandal: 1 } },
  pathos: { id: "pathos", name: "Pathos", latin: "Een traan op het juiste moment", cost: 1, rhet: "per", appeal: null, plan: "redenaar",
    zaal: { sway: 1, swayPerPlayed: 1 }, gangName: "Gehuurde klaagvrouwen", gang: { sway: 3, scandal: 1 } },
  staatsrede: { id: "staatsrede", name: "De grote rede", latin: "Oratio perpetua", cost: 3, rhet: "per", appeal: null, plan: "redenaar",
    zaal: { sway: 4, pledge: 2 }, gangName: "Een rede op bestelling", gang: { sway: 6, scandal: 1 } },
  lofrede: { id: "lofrede", name: "Lofrede", latin: "Laudatio", cost: 1, rhet: "ex", appeal: null, plan: "redenaar",
    zaal: { sway: 1, pledge: 1, draw: 1 }, gangName: "Overdreven lof", gang: { sway: 3, scandal: 1 } },
  landgoed: { id: "landgoed", name: "De oogst van je landgoed", latin: "Fructus", cost: 0, rhet: null, appeal: "geld", plan: "patronaat",
    zaal: { denarii: 30 }, gangName: "De boeken bijwerken", gang: { denarii: 50, scandal: 1 } },
  gastmaal: { id: "gastmaal", name: "Een gastmaal", latin: "Convivium", cost: 2, rhet: "arg", appeal: "geld", plan: "patronaat",
    zaal: { sway: 2, swayPerDenarii: 1, denarii: -20 }, gangName: "Een orgie voor de adel", gang: { swayAll: 1, denarii: -30, scandal: 1 } },
  beschermheer: { id: "beschermheer", name: "Beschermheer van de stad", latin: "Patronus", cost: 1, rhet: null, appeal: "geld", plan: "patronaat",
    zaal: { denarii: -30, pledge: 3 }, gangName: "Een heimelijke schenking", gang: { denarii: -20, pledge: 3, ap: 1, scandal: 1 } },
  bankier: { id: "bankier", name: "Een bankier uit Puteoli", latin: "Argentarius", cost: 1, rhet: null, appeal: "geld", plan: "patronaat",
    zaal: { denarii: 30, draw: 1 }, gangName: "Een lening zonder voorwaarden", gang: { denarii: 50, scandal: 1 } },
  // Neutraal en krachtig
  ultimatum: { id: "ultimatum", name: "Ultimatum", latin: "Nu of nooit", cost: 2, rhet: "per", appeal: null, keywords: ["eenmalig"],
    zaal: { sway: 5 }, gangName: "Een dreigement", gang: { sway: 7, scandal: 2 } },
} satisfies Record<string, Card>);

// Tactiekkaarten voor de krijgsraad: de oude veldslagkeuzes (frontaal of flank) als kaarten.
Object.assign(CARDS, {
  aanval: { id: "aanval", name: "Frontale aanval", latin: "Impetus", cost: 2, rhet: "arg", appeal: "veiligheid",
    zaal: { swayAppeal: 2 }, gangName: "Buit en plundering beloven", gang: { swayAppeal: 3, scandal: 2 } },
  flank: { id: "flank", name: "Flankbeweging", latin: "Krijgsdienst telt dubbel", cost: 1, rhet: "arg", appeal: "veiligheid",
    zaal: { sway: 3 }, gangName: "Een gewaagde omtrekkende beweging", gang: { sway: 5, scandal: 1 } },
} satisfies Record<string, Card>);

// ---------- verbeterde kaarten ----------
// Een verbeterde kaart heeft hetzelfde id met een "+" erachter. De zaalkant wordt sterker,
// de wandelgang blijft hetzelfde.
export const isUpgraded = (id: string) => id.endsWith("+");
export function upgradeCard(c: Card): Card {
  const z: Effect = { ...c.zaal };
  let cost = c.cost;
  if (z.cancel) z.draw = (z.draw ?? 0) + 1;
  else if (z.cashPledge) z.cashPledge += 1;
  else if (z.swayPerPlayed || z.swayPerScandal || z.swayPerDenarii) z.sway = (z.sway ?? 0) + 1;
  else if (z.scandalDown) z.scandalDown += 1;
  else if (z.pledgeLeaning) cost = Math.max(0, cost - 1);
  else if (z.swayAppeal) cost = Math.max(0, cost - 1);
  else if (z.sway) z.sway += 1;
  else if (z.pledge) z.pledge += 1;
  else if (z.denarii && z.denarii > 0) z.denarii += 20;
  else z.draw = (z.draw ?? 0) + 1;
  return { ...c, id: c.id + "+", name: c.name + "+", cost, zaal: z };
}
// De wandelgang loont: wie het risico neemt, krijgt er bij de basiskaarten één verschuiving bij.
for (const c of Object.values(CARDS)) if (!c.plan && c.gang.sway && !c.id.startsWith("b_")) c.gang = { ...c.gang, sway: c.gang.sway + 1 };
for (const c of Object.values(CARDS)) CARDS[c.id + "+"] = upgradeCard(c);

export const STARTER = ["captatio", "captatio", "exemplum", "schatkist", "galliers", "eer", "peroratio", "peroratio", "interruptie", "interruptie"];
export const PREP_POOL = ["cincinnatus", "crassus", "forum", "gezag", "triomf"];

export type Intent =
  | { kind: "speech"; target: GroupId; amount: number; title: string }
  | { kind: "glare"; targets: GroupId[]; title: string }
  | { kind: "filibuster"; title: string }
  | { kind: "expose"; title: string };

export type Power = { speech: number; final: number; second: number; secondFrom: number; glare: number; filibuster: boolean };
export type Scenario = {
  id: string; title: string; place: string; intro: string;
  foe: string; foeFull: string; foeTitle: string;
  rounds: number; roundNames: string[]; groups: Group[]; power: Power;
  yes: string; no: string; winText: string; loseText: string;
  venue?: Venue;
  winNote?: string; loseNote?: string;
};

export const SENATE: Scenario = {
  id: "senaat", title: "De Zitting", place: "Curia Hostilia, 59 v.Chr. · Stemming over de Lex agraria",
  intro: "59 v.Chr. Je brengt de Lex agraria in: land voor de veteranen. Cato zal alles doen om haar tegen te houden.",
  foe: "Cato", foeFull: "Marcus Porcius Cato", foeTitle: "Toespraak over de voorouders",
  rounds: 5, roundNames: ["Ochtend", "Voormiddag", "Middag", "Namiddag", "Zonsondergang"],
  groups: START_GROUPS, power: { speech: 4, final: 5, second: 3, secondFrom: 2, glare: 3, filibuster: true },
  yes: "Voor de wet", no: "Tegen", winText: "De Lex agraria is aangenomen", loseText: "De Lex agraria is verworpen",
};

export type Venue = "curia" | "forum" | "herberg" | "markt" | "raadhuis" | "villa" | "basilica" | "tent";
export const TRIAL: Scenario = {
  id: "proces", title: "Je eerste pleidooi", place: "Forum Romanum, 70 v.Chr. · Rechtszaak om afpersing",
  intro: "70 v.Chr. Je vriend Publius wordt beschuldigd van afpersing in Sicilië. Jij verdedigt hem. De jury bestaat uit drie blokken.",
  foe: "de aanklager", foeFull: "De aanklager, Sextus Naevius", foeTitle: "Aanklacht",
  rounds: 3, roundNames: ["Ochtend", "Middag", "Avond"],
  groups: [
    { id: "senatoren", name: "Senatoren", who: "Juryleden uit de senaat, hechten aan het oude recht", votes: 25, interest: "traditie", lean: -1, pledge: 0 },
    { id: "jridders", name: "Ridders", who: "Juryleden uit de ridderstand, denken aan de handel", votes: 25, interest: "geld", lean: 0, pledge: 0 },
    { id: "aerarii", name: "Schatkistburgers", who: "Tribuni aerarii: brave burgers die orde willen", votes: 25, interest: "veiligheid", lean: 0, pledge: 0 },
  ],
  power: { speech: 3, final: 3, second: 0, secondFrom: 99, glare: 2, filibuster: false },
  yes: "Vrijspraak", no: "Schuldig", winText: "Publius is vrijgesproken", loseText: "Publius is veroordeeld", venue: "forum",
};

export type Setup = { zaalOnly?: boolean; scenario: Scenario; deck: string[]; denarii: number; scandal: number; lean: Record<string, number>; prep: boolean; relics?: string[] };

export type CardInst = { uid: number; id: string };
export type Phase = "prep" | "play" | "end";
export type LogLine = { text: string; tone?: "good" | "bad" | "note" };

/** Eén moment uit de beurt van de tegenstander, om na te spelen als animatie. */
export type FoeHit = { group: GroupId; before: number; after: number; absorbed: number };
export type FoeStep = {
  kind: Intent["kind"] | "cancelled" | "backbench";
  title: string; text: string; hits: FoeHit[];
};

/** Eén beurt, voor de terugblik. `before` = stand na jouw kaarten, `after` = stand na de tegenstander. */
export type Turn = { round: number; before: number; after: number; apLeft: number; played: number; handLeft: number; foeCost: number; foeTitle: string; scandal: number; cancelInHand: boolean };
export const margin = (groups: Group[]) => { const t = tally(groups); return t.you - t.cato; };

export type State = {
  v: 2; zaalOnly?: boolean; sc: Scenario; deck: string[]; phase: Phase; seed: number; rng: number;
  round: number; rounds: number;
  groups: Group[];
  relics: string[];
  draw: CardInst[]; hand: CardInst[]; discard: CardInst[]; exhausted: CardInst[]; nextUid: number;
  played: number;           // kaarten die je deze beurt al speelde
  ap: number; apNext: number; denarii: number; scandal: number;
  speech: number;           // 0 = niets, 1 = geopend, 2 = beargumenteerd
  targeted: GroupId[];      // groepen die je deze beurt in de zaal toesprak
  intents: (Intent & { cancelled?: boolean })[];
  prepOffer: string[]; prepPicked: string[];
  log: LogLine[];
  result?: { you: number; cato: number; abstain: number; won: boolean };
  foeTurn?: { round: number; steps: FoeStep[] };   // wat de tegenstander net deed
  history: Turn[];                                 // per beurt: de stand voor en na, om een nederlaag te kunnen uitleggen
  start: number;                                   // verschil in stemmen aan het begin (jij min de tegenstander)
};

const AP = 3, HAND = 6;

function rnd(s: State): number {
  let t = (s.rng += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function shuffle<T>(s: State, a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export const RUMOR_AT = [3, 5];
const cap = (t: string) => t[0].toUpperCase() + t.slice(1);
const clamp = (n: number) => Math.max(-LEAN_MAX, Math.min(LEAN_MAX, n));
export const groupOf = (s: State, id: GroupId) => s.groups.find((g) => g.id === id)!;

/** Hoeveel van een groep stemt voor jou: 50% bij gelijke stand, 10% meer per punt voorsprong. */
export const share = (g: Group) => Math.max(0, Math.min(1, 0.5 + g.lean * 0.1));
export const sharePct = (g: Group) => Math.round(share(g) * 100);
/** De stemmen: elke groep verdeelt zich naar haar stand, er is geen alles-of-niets meer. `abstain` blijft 0 (oude code leest het nog). */
export function tally(groups: Group[]) {
  let you = 0, total = 0;
  for (const g of groups) { you += Math.round(g.votes * share(g)); total += g.votes; }
  return { you, cato: total - you, abstain: 0 };
}

export const DEFAULT_SETUP: Setup = { scenario: SENATE, deck: STARTER, denarii: 40, scandal: 0, lean: {}, prep: true };

/** Hoeveel voorbereidingskaarten je moet kiezen (2, of minder als er minder te kiezen valt). */
export const prepNeeded = (s: State) => Math.min(2, s.prepOffer.length);

export function newGame(seed: number, setup: Setup = DEFAULT_SETUP): State {
  const sc = setup.scenario;
  const s: State = {
    v: 2, zaalOnly: setup.zaalOnly, sc, deck: [...setup.deck], phase: "prep", seed, rng: seed >>> 0, round: 1, rounds: sc.rounds,
    groups: sc.groups.map((g) => ({ ...g, lean: clamp(g.lean + (setup.lean[g.id] ?? 0)) })),
    relics: [...(setup.relics ?? [])],
    draw: [], hand: [], discard: [], exhausted: [], nextUid: 1, played: 0,
    ap: AP, apNext: AP, denarii: setup.denarii, scandal: setup.scandal, speech: 0, targeted: [],
    intents: [], prepOffer: [], prepPicked: [], history: [], start: 0,
    log: [{ text: sc.intro, tone: "note" }],
  };
  // Relics die bij het begin werken
  const rf = relicFx(s.relics);
  s.denarii += rf.denarii; s.scandal = Math.max(0, s.scandal + rf.scandalStart);
  for (const g of s.groups) {
    if (rf.lean[g.id]) g.lean = clamp(g.lean + rf.lean[g.id]);
    g.pledge += rf.pledgeAll;
  }
  if (setup.prep) s.prepOffer = shuffle(s, PREP_POOL.filter((id) => !setup.deck.some((d) => d.replace(/\+$/, "") === id))).slice(0, 4);
  // Heb je alle voorbereidingskaarten al in je stapel, dan begint de zitting meteen
  if (!setup.prep || !s.prepOffer.length) begin(s);
  return s;
}

function begin(s: State) {
  const ids = [...s.deck, ...s.prepPicked];
  s.draw = shuffle(s, ids.map((id) => ({ uid: s.nextUid++, id })));
  s.phase = "play"; s.start = margin(s.groups);
  s.log.push({ text: s.sc.id === "senaat" ? "De zitting wordt geopend. Bij zonsondergang wordt gestemd." : "De zaak wordt geopend. 's Avonds spreekt de jury haar oordeel uit.", tone: "note" });
  startRound(s);
}

function drawCards(s: State, n: number) {
  for (let i = 0; i < n; i++) {
    if (!s.draw.length) { if (!s.discard.length) return; s.draw = shuffle(s, s.discard); s.discard = []; }
    s.hand.push(s.draw.pop()!);
  }
}

// Waar zou Cato het liefst aanvallen? Groepen die net naar jou overhellen, gewogen naar stemmen.
function catoTargets(s: State, n: number): GroupId[] {
  const scored = s.groups.map((g) => {
    const lean = g.lean - Math.min(g.pledge, 2) * 0.5;
    let w = lean >= 3 ? 0.6 : lean >= 1 ? 2 : lean === 0 ? 1.6 : lean >= -2 ? 0.9 : 0.15;
    return { id: g.id, score: g.votes * w * (0.75 + rnd(s) * 0.5) };
  }).sort((a, b) => b.score - a.score);
  return scored.slice(0, n).map((x) => x.id);
}

function planIntents(s: State) {
  const P = s.sc.power;
  const last = s.round === s.rounds;
  const out: Intent[] = [];
  const t = catoTargets(s, Math.min(s.groups.length, 2 + P.glare));
  if (s.scandal >= 2) out.push({ kind: "expose", title: "Onthulling" });
  out.push({ kind: "speech", target: t[0], amount: last ? P.final : P.speech, title: last ? "Slotpleidooi" : s.sc.foeTitle });
  if (P.filibuster && !last && s.round >= 2 && rnd(s) < 0.35) out.push({ kind: "filibuster", title: "Hij houdt het woord" });
  else out.push({ kind: "glare", targets: t.slice(1, 1 + P.glare), title: "Strenge blik" });
  if (P.second && s.round >= P.secondFrom) out.push({ kind: "speech", target: last ? t[1] : t[1 + P.glare] ?? t[1], amount: P.second, title: "Beroep op de mos maiorum" });
  s.intents = out;
}

export function intentText(s: State, it: Intent): string {
  switch (it.kind) {
    case "speech": return `${groupOf(s, it.target).name} −${it.amount}`;
    case "glare": return it.targets.map((t) => `${groupOf(s, t).name} −1`).join(", ");
    case "filibuster": return "Volgende beurt 1 Auctoritas minder";
    case "expose": return `Groepen met belang Traditie of Eer −${Math.floor(s.scandal / 2)} (1 per 2 Schandaal)`;
  }
}

function shift(s: State, id: GroupId, amount: number, by: string): FoeHit {
  const g = groupOf(s, id);
  const before = g.lean;
  let absorbed = 0;
  if (amount < 0 && g.pledge > 0) {
    absorbed = Math.min(g.pledge, -amount);
    g.pledge -= absorbed; amount += absorbed;
    if (absorbed) s.log.push({ text: `${g.name}: toezegging vangt ${absorbed} op.`, tone: "note" });
  }
  if (amount) {
    g.lean = clamp(g.lean + amount);
    const d = g.lean - before;
    if (d) s.log.push({ text: `${by}: ${g.name} ${d > 0 ? "+" : ""}${d}.`, tone: d > 0 ? "good" : "bad" });
  }
  return { group: id, before, after: g.lean, absorbed };
}

function startRound(s: State) {
  const rf = relicFx(s.relics);
  s.ap = s.apNext + (s.round === 1 ? rf.ap : 0) + rf.apEvery; s.apNext = AP; s.speech = 0; s.targeted = []; s.played = 0;
  drawCards(s, HAND + rf.hand - s.hand.length);
  planIntents(s);
}

export function needsTarget(c: Card, mode: "zaal" | "gang"): "group" | "intent" | null {
  const e = mode === "zaal" ? c.zaal : c.gang;
  if (e.cancel) return "intent";
  if (e.sway || e.pledge || e.swayPerScandal || e.swayPerPlayed || e.swayPerDenarii || e.cashPledge) return "group";
  return null;
}
/** Wat een kaart nu kost: een relic kan de eerste kaart van je beurt goedkoper maken. */
export function costOf(s: State, c: Card): number {
  return Math.max(0, c.cost - (s.played === 0 && relicFx(s.relics).discount ? 1 : 0));
}
export function canPlay(s: State, c: Card, mode: "zaal" | "gang"): string | null {
  if (s.phase !== "play") return "Niet nu";
  if (mode === "gang" && s.zaalOnly) return "Nog niet";
  if (costOf(s, c) > s.ap) return "Te weinig Auctoritas";
  const e = mode === "zaal" ? c.zaal : c.gang;
  if (e.denarii && e.denarii < 0 && s.denarii < -e.denarii) return `Kost ${-e.denarii} denarii`;
  if (e.cancel && !s.intents.some((i) => !i.cancelled && i.kind !== "expose")) return `Geen plan meer om te verijdelen`;
  return null;
}

export type Action =
  | { type: "PREP_PICK"; id: string }
  | { type: "BEGIN" }
  | { type: "PLAY"; uid: number; mode: "zaal" | "gang"; target?: GroupId; intent?: number }
  | { type: "END_TURN" }
  | { type: "RESTART"; seed: number };

export function reduce(prev: State, a: Action): State {
  const s: State = structuredClone(prev);
  s.log = prev.log.slice(-60);
  switch (a.type) {
    case "RESTART": return prev;
    case "PREP_PICK": {
      if (s.phase !== "prep") return prev;
      const i = s.prepPicked.indexOf(a.id);
      if (!s.prepOffer.includes(a.id)) return prev;
      if (i >= 0) s.prepPicked.splice(i, 1); else if (s.prepPicked.length < prepNeeded(s)) s.prepPicked.push(a.id);
      return s;
    }
    case "BEGIN": {
      if (s.phase !== "prep" || s.prepPicked.length !== prepNeeded(s)) return prev;
      begin(s);
      return s;
    }
    case "PLAY": {
      const idx = s.hand.findIndex((c) => c.uid === a.uid);
      if (idx < 0) return prev;
      const card = CARDS[s.hand[idx].id];
      if (canPlay(s, card, a.mode)) return prev;
      const need = needsTarget(card, a.mode);
      if (need === "group" && !a.target) return prev;
      if (need === "intent" && (a.intent == null || !s.intents[a.intent] || s.intents[a.intent].cancelled || s.intents[a.intent].kind === "expose")) return prev;
      const e = a.mode === "zaal" ? card.zaal : card.gang;
      const label = a.mode === "zaal" ? card.name : card.gangName;
      s.ap -= costOf(s, card);
      const [inst] = s.hand.splice(idx, 1);
      if (card.keywords?.includes("eenmalig")) { s.exhausted.push(inst); s.log.push({ text: `${card.name} is gebruikt: die kaart is weg voor de rest van deze zitting.`, tone: "note" }); }
      else s.discard.push(inst);
      // Wat deze kaart extra waard is, bepaalt de toestand van vóór het spelen
      let extra = 0;
      if (a.target) {
        extra += (e.swayPerScandal ?? 0) * s.scandal;
        extra += (e.swayPerPlayed ?? 0) * Math.min(3, s.played);
        const rfx = relicFx(s.relics);
        extra += (e.swayPerDenarii ?? 0) * Math.min(rfx.richCap ? 6 : 4, Math.floor(s.denarii / 30));
        if (a.mode === "gang" && rfx.gangBonus && s.scandal >= 3 && (e.sway || extra)) { extra += 1; s.log.push({ text: "Vuile handen: +1 verschuiving.", tone: "note" }); }
        if (e.cashPledge) { const g0 = groupOf(s, a.target); extra += (e.cashPledge + (g0.pledge ? rfx.cashBonus : 0)) * g0.pledge; if (g0.pledge) s.log.push({ text: `${g0.name}: ${g0.pledge} toezegging${g0.pledge > 1 ? "en" : ""} ingewisseld.`, tone: "good" }); g0.pledge = 0; }
      }
      s.played += 1;
      if (s.played === 3 && relicFx(s.relics).rhythm) { s.ap += 1; drawCards(s, 1); s.log.push({ text: "Cadans: je derde kaart geeft +1 Auctoritas en een kaart.", tone: "good" }); }
      if (e.denarii) s.denarii += e.denarii;
      if (e.ap) s.ap += e.ap;
      if (e.cancel && a.intent != null) {
        s.intents[a.intent].cancelled = true;
        s.log.push({ text: `${label}: "${s.intents[a.intent].title}" van ${s.sc.foe} gaat niet door.`, tone: "good" });
      }
      if (a.target) {
        const g = groupOf(s, a.target);
        let sway = (e.sway ?? 0) + extra;
        const match = a.mode === "zaal" && card.appeal && g.interest === card.appeal;
        if (match) sway *= 2;
        if (sway) shift(s, a.target, sway, match ? `${label} (raakt hun belang)` : label);
        if (e.pledge) { g.pledge += e.pledge; s.log.push({ text: `${label}: ${g.name} krijgt toezegging ${e.pledge}.`, tone: "good" }); }
        if (a.mode === "zaal" && !s.targeted.includes(a.target)) s.targeted.push(a.target);
      }
      if (e.swayAll) for (const g of s.groups) shift(s, g.id, e.swayAll, label);
      if (e.pledgeLeaning) for (const g of s.groups) if (g.lean > 0) { g.pledge += e.pledgeLeaning; s.log.push({ text: `${label}: ${g.name} krijgt toezegging ${e.pledgeLeaning}.`, tone: "good" }); }
      if (e.scandalDown && s.scandal) { s.scandal = Math.max(0, s.scandal - e.scandalDown); s.log.push({ text: `${label}: Schandaal daalt naar ${s.scandal}.`, tone: "good" }); }
      if (e.swayAppeal && card.appeal) {
        for (const g of s.groups) if (g.interest === card.appeal) shift(s, g.id, e.swayAppeal, label);
      }
      if (e.scandal) {
        const before = s.scandal;
        s.scandal += e.scandal;
        s.log.push({ text: `In de wandelgang: Schandaal ${s.scandal}.`, tone: "bad" });
        // Geruchten: bij 3 en 5 Schandaal reageert de zaal meteen
        for (const t of RUMOR_AT) if (before < t && s.scandal >= t) {
          s.log.push({ text: "Er gaan geruchten door de zaal over wat je in de wandelgang doet.", tone: "bad" });
          if (!relicFx(s.relics).rumorShield) for (const g of s.groups) if (g.interest === "traditie" || g.interest === "eer") shift(s, g.id, -1, "Geruchten");
        }
        // Wie nu pas schandaal maakt, krijgt de onthulling nog deze beurt over zich heen
        if (s.scandal >= 2 && !s.intents.some((i) => i.kind === "expose")) {
          s.intents.unshift({ kind: "expose", title: "Onthulling" });
          s.log.push({ text: `${cap(s.sc.foe)} heeft je gezien. Hij bereidt een onthulling voor.`, tone: "bad" });
        }
      }
      // De toespraak: opening, argument, slot
      if (a.mode === "zaal" && card.rhet) {
        if (card.rhet === "ex") s.speech = Math.max(s.speech, 1);
        else if (card.rhet === "arg" && s.speech >= 1) s.speech = 2;
        else if (card.rhet === "per" && s.speech === 2) {
          s.log.push({ text: "Applaus! Je toespraak is af: +1 bij elke groep die je deze beurt toesprak.", tone: "good" });
          for (const id of s.targeted) shift(s, id, 1 + relicFx(s.relics).applause, "Applaus");
          s.speech = 0; s.targeted = [];
        }
      }
      if (e.draw) drawCards(s, e.draw);
      return s;
    }
    case "END_TURN": {
      if (s.phase !== "play") return prev;
      // Behoud: kaarten met dat sleutelwoord (en wat een relic je laat houden) blijven in je hand
      const keepMax = relicFx(s.relics).retain;
      const kept: CardInst[] = [], tossed: CardInst[] = [];
      let free = keepMax;
      for (const c of s.hand) {
        if (CARDS[c.id].keywords?.includes("behoud")) kept.push(c);
        else if (free > 0) { kept.push(c); free--; } else tossed.push(c);
      }
      s.discard.push(...tossed); s.hand = kept;
      const steps: FoeStep[] = [];
      const turn: Turn = { round: s.round, before: margin(s.groups), after: 0, apLeft: s.ap, played: s.played, handLeft: s.hand.length + 0, foeCost: 0, foeTitle: "", scandal: s.scandal, cancelInHand: s.hand.some((c) => CARDS[c.id].zaal.cancel || CARDS[c.id].gang.cancel) };
      turn.handLeft = prev.hand.length;
      let worst = 0;
      for (const it of s.intents) {
        const text = intentText(s, it);
        if (it.cancelled) { steps.push({ kind: "cancelled", title: it.title, text, hits: [] }); continue; }
        const step: FoeStep = { kind: it.kind, title: it.title, text, hits: [] };
        if (it.kind === "speech") step.hits.push(shift(s, it.target, -it.amount, `${cap(s.sc.foe)}, ${it.title.toLowerCase()}`));
        else if (it.kind === "glare") for (const t of it.targets) step.hits.push(shift(s, t, -1, `Strenge blik van ${s.sc.foe}`));
        else if (it.kind === "filibuster") { s.apNext = AP - 1; s.log.push({ text: `${cap(s.sc.foe)} houdt het woord: volgende beurt heb je 1 Auctoritas minder.`, tone: "bad" }); }
        else if (it.kind === "expose") {
          const n = Math.max(0, Math.floor(s.scandal / 2) - relicFx(s.relics).exposeShield);
          s.log.push({ text: `${cap(s.sc.foe)} onthult je praktijken in de wandelgang.`, tone: "bad" });
          for (const g of s.groups) if (g.interest === "traditie" || g.interest === "eer") step.hits.push(shift(s, g.id, -n, "Onthulling"));
        }
        steps.push(step);
        const swing = step.hits.reduce((n, h) => n + (groupOf(s, h.group).votes * (h.after - h.before) * 0.1), 0);
        if (swing < worst) { worst = swing; turn.foeTitle = it.title; }
      }
      // De achterbank volgt wie op dat moment wint
      if (s.groups.some((g) => g.id === "twijfelaars")) {
        const others = tally(s.groups.filter((g) => g.id !== "twijfelaars"));
        if (others.you !== others.cato) {
          const up = others.you > others.cato;
          const hit = shift(s, "twijfelaars", up ? 1 : -1, "De achterbank volgt de winnaar");
          if (hit.after !== hit.before) steps.push({ kind: "backbench", title: "De achterbank kiest kant", text: up ? "Ze schuiven op naar jou: jij hebt de meeste stemmen." : `Ze schuiven op naar ${s.sc.foe}: hij heeft de meeste stemmen.`, hits: [hit] });
        }
      }
      turn.after = margin(s.groups); turn.foeCost = Math.round(-worst);
      (s.history ??= []).push(turn);
      s.foeTurn = { round: s.round, steps };
      if (s.round >= s.rounds) {
        const t = tally(s.groups);
        s.result = { ...t, won: t.you > t.cato };
        s.phase = "end";
        s.log.push({ text: `${s.result.won ? s.sc.winText : s.sc.loseText}: ${t.you} tegen ${t.cato}.`, tone: s.result.won ? "good" : "bad" });
        return s;
      }
      s.round += 1;
      s.log.push({ text: `${s.sc.roundNames[s.round - 1]}.`, tone: "note" });
      startRound(s);
      return s;
    }
  }
}

export function effectText(c: Card, mode: "zaal" | "gang"): string {
  const e = mode === "zaal" ? c.zaal : c.gang;
  const p: string[] = [];
  if (e.cancel) p.push("Verijdel één plan van je tegenstander");
  if (e.sway) p.push(`+${e.sway} bij een groep`);
  if (e.swayPerScandal) p.push(`+${e.swayPerScandal} per Schandaal dat je hebt`);
  if (e.swayPerPlayed) p.push(`+${e.swayPerPlayed} per kaart die je al speelde (max. 3)`);
  if (e.swayPerDenarii) p.push(`+${e.swayPerDenarii} per 30 denarii (max. 4)`);
  if (e.cashPledge) p.push(`wissel hun toezegging in: +${e.cashPledge} per toezegging`);
  if (e.swayAll) p.push(`+${e.swayAll} bij alle groepen`);
  if (e.pledgeLeaning) p.push(`toezegging ${e.pledgeLeaning} bij elke groep die naar jou overhelt`);
  if (e.scandalDown) p.push(`−${e.scandalDown} Schandaal`);
  if (e.swayAppeal && c.appeal) p.push(`+${e.swayAppeal} bij elke groep met belang ${INTEREST_LABEL[c.appeal]}`);
  if (e.pledge) p.push(`Toezegging ${e.pledge}`);
  if (e.draw) p.push(`trek ${e.draw}`);
  if (e.ap) p.push(`+${e.ap} Auctoritas`);
  if (e.denarii) p.push(e.denarii > 0 ? `+${e.denarii} denarii` : `kost ${-e.denarii} denarii`);
  if (e.scandal) p.push(`+${e.scandal} Schandaal`);
  return p.join(", ");
}

/** De sleutelwoorden van een kaart, voor onder de naam. */
export const KEYWORD_TEXT: Record<Keyword, string> = {
  eenmalig: "Eenmalig: na het spelen weg voor de rest van deze zitting",
  behoud: "Behoud: blijft in je hand als je je beurt eindigt",
};
export const relicName = (id: string) => RELICS[id]?.name ?? id;

/** Wat gebeurt er als je nu niets meer speelt? De tegenstander speelt zijn resterende beurten uit. */
export function forecast(s: State): { you: number; cato: number; won: boolean } {
  let x: State = s;
  for (let i = 0; i < 12 && x.phase === "play"; i++) x = reduce(x, { type: "END_TURN" });
  const tl = tally(x.groups);
  return { you: tl.you, cato: tl.cato, won: tl.you > tl.cato };
}

/** Terugblik na een zitting: welke beurt gaf de doorslag, en wat had je kunnen doen? Ook bij een nipte winst. */
export function lessons(s: State): string[] {
  const h = s.history;
  if (!h.length) return [];
  const out: string[] = [];
  const won = !!s.result?.won;
  const total = s.result ? s.result.you + s.result.cato : 1;
  const close = !!s.result && Math.abs(s.result.you - s.result.cato) < total * 0.1;
  // De beslissende beurt: de grootste val, maar een beurt waarin je kaarten liet liggen telt zwaarder dan het zware slotpleidooi
  let prev = s.start, pick = 0, worst = Infinity;
  h.forEach((x, i) => {
    const waste = x.apLeft > 0 && x.handLeft > 0 ? 12 * x.apLeft : 0;
    const score = (x.after - prev) - waste - (x.cancelInHand && x.foeCost ? 8 : 0);
    if (score < worst) { worst = score; pick = i; }
    prev = x.after;
  });
  const w = h[pick];
  const before = pick ? h[pick - 1].after : s.start;
  const name = s.sc.roundNames[w.round - 1];
  if (!won || close) {
    out.push(`${won ? "Je won nipt. " : ""}Beurt ${w.round} (${name}) gaf de doorslag: het verschil ging van ${fmt(before)} naar ${fmt(w.after)} stemmen.`);
    if (w.foeCost) out.push(`${cap(w.foeTitle)} van ${s.sc.foe} kostte je daar ${w.foeCost} stemmen. Had je dat verijdeld, dan stond je ${fmt(w.after + w.foeCost)} in plaats van ${fmt(w.after)}.${w.cancelInHand ? " Je had een kaart in je hand om het te verijdelen." : ""}`);
    if (w.apLeft > 0 && w.handLeft > 0) out.push(`Je liet ${w.apLeft} Auctoritas ongebruikt terwijl je nog ${w.handLeft} kaarten in je hand had. Twee extra kaarten in die beurt waren ongeveer ${w.apLeft * 2}–${w.apLeft * 4} stemmen waard geweest.`);
    else if (w.played <= 1) out.push(`Je speelde die beurt maar ${w.played} kaart${w.played === 1 ? "" : "en"}. Zo'n beurt is bijna weggegooid.`);
    const sc = h.find((x) => x.scandal >= 2);
    if (sc) out.push(`Vanaf beurt ${sc.round} had je Schandaal ${sc.scandal}: dat gaf ${s.sc.foe} een onthulling in handen.`);
  } else {
    let p2 = s.start, bestV = -Infinity, bestR = 1;
    h.forEach((x) => { const v = x.before - p2; if (v > bestV) { bestV = v; bestR = x.round; } p2 = x.after; });
    out.push(`Beurt ${bestR} (${s.sc.roundNames[bestR - 1]}) was je sterkste: daar won je ${fmt(bestV)} stemmen.`);
  }
  return out;
}
const fmt = (n: number) => (n > 0 ? `+${n}` : `${n}`);

// ---------- de leraar: een voorbeeldspeler voor de eerste zitting ----------
const coachValue = (s: State) => {
  let v = 0;
  for (const g of s.groups) v += g.votes * (g.lean * 0.2 + Math.min(g.pledge, 3) * 0.08);
  return v - s.scandal * 30 + s.speech * 6;
};
/** De volgende zet van de leraar met uitleg (één zin). `null` = beurt beëindigen.
 *  Hij laat één keer het risico zien (een wandelgangkaart met Schandaal) en daarna het herstel (Reinigingsoffer). */
export function coachMove(s: State): { action: Action; why: string } | null {
  if (s.phase !== "play") return null;
  const base = coachValue(reduce(s, { type: "END_TURN" })) + s.ap * 3;
  let best: { a: Action; v: number; risk?: boolean } | null = null;
  const showRisk = !s.zaalOnly && s.round === 2 && s.scandal === 0 && !s.log.some((l) => l.text.startsWith("In de wandelgang"));
  const repair = s.scandal > 0 ? s.hand.find((h) => CARDS[h.id].zaal.scandalDown) : undefined;
  for (const h of s.hand) {
    const c = CARDS[h.id];
    for (const mode of ["zaal", "gang"] as const) {
      const risky = mode === "gang";
      if (risky && !(showRisk && c.gang.scandal === 1 && c.gang.sway)) continue;
      if (canPlay(s, c, mode)) continue;
      const n = needsTarget(c, mode);
      const opts: Action[] = n === "group" ? s.groups.map((g) => ({ type: "PLAY", uid: h.uid, mode, target: g.id }) as Action)
        : n === "intent" ? s.intents.map((it, i) => (it.cancelled || it.kind === "expose" ? null : ({ type: "PLAY", uid: h.uid, mode, intent: i } as Action))).filter(Boolean) as Action[]
        : [{ type: "PLAY", uid: h.uid, mode }];
      for (const a of opts) {
        const nx = reduce(s, a); if (nx === s) continue;
        let v = coachValue(reduce(nx, { type: "END_TURN" })) + nx.ap * 3;
        if (risky) v += 40;                                   // de leraar neemt dit risico bewust, één keer
        if (repair && h.uid === repair.uid) v += 80;          // en herstelt het meteen daarna
        if (v > base && (!best || v > best.v)) best = { a, v, risk: risky };
      }
    }
  }
  if (!best) return null;
  const a = best.a as Extract<Action, { type: "PLAY" }>;
  const card = CARDS[s.hand.find((h) => h.uid === a.uid)!.id];
  const g = a.target ? groupOf(s, a.target) : null;
  const name = a.mode === "gang" ? card.gangName : card.name;
  let why: string;
  if (a.mode === "gang") why = `Hij kiest "${name}" in de wandelgang: sterker, maar +1 Schandaal. Kijk naar de rode meter.`;
  else if (card.zaal.scandalDown) why = `"${name}": het Reinigingsoffer haalt het Schandaal weer weg. Risico nemen mag, als je het kunt herstellen.`;
  else if (card.rhet === "ex") why = `Hij opent met "${name}": een Opening begint de toespraak${g ? ` bij ${g.name}` : ""}.`;
  else if (card.rhet === "arg") why = g && card.appeal && g.interest === card.appeal ? `"${name}" bij ${g.name}: hun belang past bij de kaart, dus dubbel effect.` : `"${name}" als Argument, na zijn Opening.`;
  else if (card.rhet === "per") why = s.speech === 2 ? `Het Slot "${name}" rondt de toespraak af en geeft applaus bij elke groep die hij toesprak.` : `"${name}" als Slot.`;
  else if (card.zaal.cancel) why = `"${name}": hij verijdelt een plan van ${s.sc.foe}.`;
  else why = `Hij speelt "${name}"${g ? ` bij ${g.name}` : ""}.`;
  return { action: best.a, why };
}
export const coachEndWhy = (s: State) => `Zijn Auctoritas is op, of er is niets nuttigs meer te spelen. Hij beëindigt de beurt: nu voert ${s.sc.foe} zijn plannen uit (zie het rode vak) en begint een nieuwe beurt.`;
