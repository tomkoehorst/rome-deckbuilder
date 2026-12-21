// Eén leven: een korte campagne van 75 tot 49 v.Chr.
// Licht kaartbeheer, vrije geschiedenis met bekende personages. Alle belangrijke momenten
// worden uitgespeeld met je kaartstapel (zie encounters.ts); de rest gebeurt hier.
import { SKILLS, SKILL_MAX, type Skill } from "../zitting/proloog";
import { startDeck, rewardOffers, MIN_DECK, PLAN_CARDS, PLAN_RELICS, PLAN_IDS, planCount, type Offer } from "./deck";
import { RELICS } from "../zitting/relics";
import { CARDS, effectText } from "../zitting/logic";
import { initFamily, familyYear, familyEvent, familyChoice, succeed, marry, brideOptions, dynastyScore, spouseOf, type Kin } from "./family";
import {
  ensurePolitics, initPolitics, politicsCards, politicsQueue, politicsEvent, politicsChoice, politicsResolve, politicsTrial, politicsYear,
  politicsScore, accuserFor, accuseAt, addVirtue, rewardBias, promiseOnMarriage, makePromise, shiftPartyPublic, type Politics,
} from "./politics";

export type Faction = "opt" | "pop" | "mil";
export const FACTION_LABEL: Record<Faction, string> = { opt: "Optimaat", pop: "Populaar", mil: "Generaal" };

export type ProvKind = "italia" | "provincia" | "vrij";
export type ProvDef = {
  id: string; name: string; kind: ProvKind; seeds: [number, number][]; label: [number, number];
  city?: { name: string; lon: number; lat: number };
  enemy?: string; enemyStr?: number; borders?: string[];
};

export const PROVINCES: ProvDef[] = [
  { id: "latium", name: "Latium", kind: "italia", seeds: [[12.6, 41.8], [13.3, 41.55]], label: [12.9, 41.75], city: { name: "Roma", lon: 12.48, lat: 41.9 } },
  { id: "etruria", name: "Etruria", kind: "italia", seeds: [[11.3, 43.3], [11.8, 42.6], [10.6, 43.7]], label: [11.3, 43.0], city: { name: "Pisae", lon: 10.4, lat: 43.72 } },
  { id: "umbria", name: "Umbria et Picenum", kind: "italia", seeds: [[12.9, 43.3], [13.6, 42.8], [12.5, 42.7]], label: [13.1, 43.15], city: { name: "Ariminum", lon: 12.57, lat: 44.06 } },
  { id: "campania", name: "Campania", kind: "italia", seeds: [[14.3, 41.0], [14.9, 40.55]], label: [14.6, 40.85], city: { name: "Capua", lon: 14.25, lat: 41.08 } },
  { id: "samnium", name: "Samnium", kind: "italia", seeds: [[14.6, 41.75], [15.2, 41.5], [14.0, 42.1]], label: [14.7, 41.65] },
  { id: "apulia", name: "Apulia", kind: "italia", seeds: [[16.0, 41.2], [17.2, 40.65], [15.6, 41.6]], label: [16.4, 41.05], city: { name: "Brundisium", lon: 17.94, lat: 40.64 } },
  { id: "bruttium", name: "Lucania et Bruttium", kind: "italia", seeds: [[16.1, 39.6], [16.1, 38.7], [15.8, 40.4]], label: [16.2, 39.5], city: { name: "Tarentum", lon: 17.24, lat: 40.47 } },
  { id: "cisalpina", name: "Gallia Cisalpina", kind: "provincia", seeds: [[9.8, 45.2], [11.2, 45.0], [8.3, 45.1], [12.0, 44.5], [12.8, 45.8], [11.4, 46.1]], label: [10.4, 45.3], city: { name: "Mediolanum", lon: 9.19, lat: 45.46 } },
  { id: "liguria", name: "Liguria", kind: "italia", seeds: [[8.4, 44.3], [7.6, 44.1]], label: [8.2, 44.35], city: { name: "Genua", lon: 8.93, lat: 44.41 } },
  { id: "transalpina", name: "Gallia Transalpina", kind: "provincia", seeds: [[6.0, 43.8], [6.3, 44.8], [5.8, 45.6]], label: [6.1, 44.4], city: { name: "Massilia", lon: 5.6, lat: 43.3 }, borders: ["helvetii"] },
  { id: "helvetii", name: "Helvetii", kind: "vrij", seeds: [[7.2, 46.9], [8.4, 47.2], [6.3, 46.6], [9.6, 46.9]], label: [7.8, 47.0], enemy: "Helvetiërs", enemyStr: 7 },
  { id: "noricum", name: "Noricum", kind: "vrij", seeds: [[13.6, 47.0], [15.2, 46.8], [12.0, 47.2]], label: [14.0, 47.0], enemy: "Norici", enemyStr: 5 },
  { id: "illyricum", name: "Illyricum", kind: "provincia", seeds: [[15.6, 44.6], [17.2, 43.6], [19.0, 42.4], [14.6, 45.3]], label: [16.6, 44.0], city: { name: "Salona", lon: 16.48, lat: 43.54 }, borders: ["pannonia", "dacia"] },
  { id: "pannonia", name: "Pannonia", kind: "vrij", seeds: [[17.0, 46.3], [19.0, 45.8], [16.0, 45.9], [18.6, 44.9]], label: [17.8, 45.7], enemy: "Pannoniërs", enemyStr: 6 },
  { id: "dacia", name: "Dacia et Moesia", kind: "vrij", seeds: [[21.5, 44.6], [23.5, 44.0], [22.0, 43.2], [20.6, 45.5], [23.8, 42.7]], label: [22.4, 44.1], enemy: "Daciërs", enemyStr: 8 },
  { id: "macedonia", name: "Macedonia", kind: "provincia", seeds: [[20.8, 41.0], [22.4, 40.8], [21.4, 40.1], [20.0, 41.6], [23.6, 41.2]], label: [21.6, 40.8], city: { name: "Thessalonica", lon: 22.94, lat: 40.64 }, borders: ["thracia", "dacia"] },
  { id: "thracia", name: "Thracia", kind: "vrij", seeds: [[24.0, 42.0], [23.2, 41.8], [24.3, 41.3]], label: [23.8, 41.8], enemy: "Thraciërs", enemyStr: 5 },
  { id: "achaea", name: "Achaea", kind: "provincia", seeds: [[22.0, 37.7], [23.4, 38.3], [22.4, 38.9], [21.4, 39.4]], label: [22.3, 38.4], city: { name: "Athenae", lon: 23.72, lat: 37.98 } },
  { id: "sicilia", name: "Sicilia", kind: "provincia", seeds: [[14.0, 37.5], [13.0, 37.8], [15.0, 37.3]], label: [14.1, 37.55], city: { name: "Syracusae", lon: 15.29, lat: 37.07 } },
  { id: "sardinia", name: "Sardinia et Corsica", kind: "provincia", seeds: [[9.0, 40.0], [9.0, 39.3], [9.1, 42.2]], label: [9.0, 40.1], city: { name: "Caralis", lon: 9.11, lat: 39.22 } },
  { id: "africa", name: "Africa", kind: "provincia", seeds: [[9.6, 36.6], [10.3, 36.7], [8.7, 36.6]], label: [9.6, 36.55], city: { name: "Utica", lon: 10.06, lat: 37.06 } },
];
export const provDef = (id: string) => PROVINCES.find((p) => p.id === id)!;

// ---------- landschap ----------
export type Landscape = "vlakte" | "heuvels" | "bergen" | "kust" | "moeras" | "vulkaan";
export type Good = "graan" | "wijn" | "olijven" | "wol" | "hout" | "ijzer" | "zilver" | "goud" | "marmer" | "vis" | "paarden";
export const LAND_LABEL: Record<Landscape, string> = { vlakte: "Vlakte", heuvels: "Heuvelland", bergen: "Bergland", kust: "Kustland", moeras: "Rivieren en moerassen", vulkaan: "Vulkanische grond" };
export const PROV_INFO: Record<string, { land: Landscape; goods: Good[]; note: string }> = {
  latium: { land: "heuvels", goods: ["wijn", "olijven"], note: "De Albaanse heuvels, de Tiber en in het zuiden de Pontijnse moerassen. Hier woont wie meetelt." },
  etruria: { land: "heuvels", goods: ["wijn", "hout", "ijzer"], note: "Oude Etruskische steden op heuveltoppen, eikenbossen en het ijzer van Elba." },
  umbria: { land: "bergen", goods: ["wol", "graan"], note: "De ruggengraat van de Apennijnen en de vlakten van Picenum, vol cliënten van Pompeius." },
  campania: { land: "vulkaan", goods: ["wijn", "graan", "olijven"], note: "De vruchtbaarste grond van Italië, aan de voet van de Vesuvius. Rijke villa's langs de baai." },
  samnium: { land: "bergen", goods: ["wol", "paarden"], note: "Ruige bergdorpen. De Samnieten zijn de slachtingen van Sulla niet vergeten." },
  apulia: { land: "vlakte", goods: ["olijven", "wol", "graan"], note: "Eindeloze olijfgaarden en kudden op de winterweiden. Brundisium is de poort naar het oosten." },
  bruttium: { land: "bergen", goods: ["hout", "wol"], note: "De wouden van de Sila leveren pek en hout voor de vloot. Grieks Tarentum aan zee." },
  cisalpina: { land: "vlakte", goods: ["graan", "wijn"], note: "De brede vlakte van de Padus: rijk en dichtbevolkt, maar nog zonder Romeins burgerrecht." },
  liguria: { land: "kust", goods: ["hout", "vis"], note: "Steile kusten, smalle dalen en weerbarstige bergstammen. Genua handelt over zee." },
  transalpina: { land: "kust", goods: ["wijn", "olijven"], note: "Grieks Massilia en de weg naar Hispania. Daarachter begint het onbekende Gallië." },
  helvetii: { land: "bergen", goods: ["paarden"], note: "Hoge Alpendalen en meren. Een volk dat al jaren praat over verhuizen naar het westen." },
  noricum: { land: "bergen", goods: ["ijzer", "goud"], note: "Het beste ijzer van de bekende wereld, gesmeed in de bergen." },
  illyricum: { land: "kust", goods: ["hout", "vis"], note: "Een grillige kust vol eilanden en piratennesten. Salona is het steunpunt." },
  pannonia: { land: "moeras", goods: ["paarden", "hout"], note: "Brede rivieren en moerassen langs de Savus en de Danuvius." },
  dacia: { land: "bergen", goods: ["goud", "zilver"], note: "Goudmijnen in de bergen en een koning met grote plannen: Burebista." },
  macedonia: { land: "bergen", goods: ["zilver", "hout"], note: "De Via Egnatia loopt hier van zee tot zee. De oude zilvermijnen van koning Philippus." },
  thracia: { land: "heuvels", goods: ["paarden", "graan"], note: "Land van ruiters, wijnboeren en vorsten die met iedereen onderhandelen." },
  achaea: { land: "kust", goods: ["marmer", "olijven"], note: "Athene en Korinthe. De scholen van de wereld, en marmer voor elke tempel in Rome." },
  sicilia: { land: "vlakte", goods: ["graan"], note: "De graanschuur van Rome, onder de rokende Etna. Gouverneurs worden hier rijk, of aangeklaagd." },
  sardinia: { land: "heuvels", goods: ["graan", "zilver"], note: "Graan, zilvermijnen en koortsige moerassen." },
  africa: { land: "vlakte", goods: ["graan", "olijven"], note: "Het land van het verwoeste Carthago. Tarwevelden tot aan de woestijn." },
};

// ---------- eigendommen en schenkingen ----------
export type BuildKind = "tempel" | "aquaduct" | "theater" | "haven" | "markt" | "basiliek" | "bad";
/** Elk gebouw geeft een kaart voor je stapel zolang het van jou is (`card`, zie logic.ts). */
export const BUILDS: { id: BuildKind; name: string; cost: number; faam: number; detail: string; coast?: boolean }[] = [
  { id: "tempel", name: "Een tempel", cost: 60, faam: 1, detail: "Gewijd aan de goden van de stad." },
  { id: "aquaduct", name: "Een aquaduct", cost: 100, faam: 2, detail: "Vers water uit de bergen." },
  { id: "theater", name: "Een stenen theater", cost: 140, faam: 3, detail: "Iets wat Rome zelf nog niet heeft." },
  { id: "haven", name: "Een haven", cost: 90, faam: 1, coast: true, detail: "Kaden en pakhuizen aan zee. Kaart: Schepen uit het oosten." },
  { id: "markt", name: "Een marktplein", cost: 70, faam: 1, detail: "Kooplieden zweren bij jouw naam. Kaart: Het marktplein." },
  { id: "basiliek", name: "Een basiliek", cost: 110, faam: 2, detail: "Een rechtszaal met jouw naam. Kaart: De rechtszaal." },
  { id: "bad", name: "Een badhuis", cost: 80, faam: 1, detail: "Politiek begint in het warme water. Kaart: Een gesprek in het bad." },
];
/** Buren op de plattegrond (links, rechts, boven, onder) versterken elkaar. Elk paar levert een relic op. */
export const ADJACENT: { a: BuildKind; b: BuildKind; relic: string }[] = [
  { a: "tempel", b: "basiliek", relic: "recht_goden" },
  { a: "haven", b: "markt", relic: "handelsroute" },
  { a: "theater", b: "markt", relic: "brood_spelen" },
  { a: "aquaduct", b: "bad", relic: "stromend_water" },
];
export const neighbours = (slot: number) => [slot - 3, slot + 3, slot % 3 > 0 ? slot - 1 : -1, slot % 3 < 2 ? slot + 1 : -1].filter((x) => x >= 0 && x < 9);
export const GRID = 9; // 3 bij 3 vakjes per plek
/** Eigenaar van een gebouw: "player" of een personage-id (na een overname of een rivaal die zelf bouwt). */
export type Building = { prov: string; kind: BuildKind; slot: number; owner: string };
export const buildDef = (k: BuildKind) => BUILDS.find((b) => b.id === k)!;
export const myBuildings = (w: World) => w.buildings.filter((b) => b.owner === "player");
export const buildingsIn = (w: World, prov: string) => w.buildings.filter((b) => b.prov === prov);
export const freeSlot = (w: World, prov: string) => { const used = new Set(buildingsIn(w, prov).map((b) => b.slot)); for (let i = 0; i < GRID; i++) if (!used.has(i)) return i; return -1; };
export const ESTATE_COST = 60;
export const estateIncome = (prov: string) => 12 + (PROV_INFO[prov].goods.some((g) => g === "wijn" || g === "olijven" || g === "graan") ? 10 : 0);
export const cityOf = (prov: string) => provDef(prov).city?.name;
export const GOVERNABLE = PROVINCES.filter((p) => p.kind === "provincia").map((p) => p.id);

export type Office = "quaestor" | "praetor" | "consul" | "propraetor" | "proconsul";
export const OFFICE_LABEL: Record<Office, string> = { quaestor: "Quaestor", praetor: "Praetor", consul: "Consul", propraetor: "Propraetor", proconsul: "Proconsul" };

export type CharDef = {
  id: string; name: string; short: string; born: number; faction: Faction; traits: string[];
  group?: string; card?: string; mil: number; ambition: number; daughter?: string; look: number;
};
export const CHARS: CharDef[] = [
  { id: "cato", name: "Marcus Porcius Cato", short: "Cato", born: 95, faction: "opt", traits: ["Stoïcijn", "Onomkoopbaar", "Koppig"], group: "adel", card: "gravitas", mil: 1, ambition: 0.6, daughter: "Porcia", look: 1 },
  { id: "pompeius", name: "Gnaeus Pompeius Magnus", short: "Pompeius", born: 106, faction: "mil", traits: ["Groot generaal", "IJdel", "Geliefd bij veteranen"], group: "pompeianen", card: "pompeius", mil: 5, ambition: 0.9, daughter: "Pompeia", look: 2 },
  { id: "crassus", name: "Marcus Licinius Crassus", short: "Crassus", born: 115, faction: "mil", traits: ["Rijkste man van Rome", "Hebzuchtig", "Jaloers"], group: "ridders", card: "crassus", mil: 3, ambition: 0.8, look: 3 },
  { id: "cicero", name: "Marcus Tullius Cicero", short: "Cicero", born: 106, faction: "opt", traits: ["Redenaar", "Homo novus", "Twijfelaar"], card: "filippica", mil: 0, ambition: 0.8, daughter: "Tullia", look: 4 },
  { id: "caesar", name: "Gaius Julius Caesar", short: "Caesar", born: 100, faction: "pop", traits: ["Ambitieus", "Mild", "Diep in de schulden"], group: "jongeren", card: "clementia", mil: 5, ambition: 1, daughter: "Julia", look: 5 },
  { id: "clodius", name: "Publius Clodius Pulcher", short: "Clodius", born: 93, faction: "pop", traits: ["Volksmenner", "Losbandig", "Gewelddadig"], group: "twijfelaars", card: "forum", mil: 0, ambition: 0.5, look: 6 },
  { id: "catilina", name: "Lucius Sergius Catilina", short: "Catilina", born: 108, faction: "pop", traits: ["Samenzweerder", "Verarmd patriciër", "Roekeloos"], mil: 2, ambition: 0.9, look: 7 },
];
export const charDef = (id: string) => CHARS.find((c) => c.id === id)!;

export type CharState = {
  alive: boolean; fate?: string; office: Office | null; termEnd: number; was: Office[];
  power: number; rel: number; infamia: number; loc: string;
};

export type Law = { id: string; name: string; text: string; faction: Faction; lean: Record<string, number>; reward: { faam: number; factio: number; rel?: Record<string, number>; power?: Record<string, number> } };
export const LAWS: Law[] = [
  { id: "agraria", name: "Lex agraria", text: "Land voor de veteranen.", faction: "pop", lean: { veteranen: 1, adel: -1 }, reward: { faam: 2, factio: 1, rel: { pompeius: 1, cato: -1 } } },
  { id: "frumentaria", name: "Lex frumentaria", text: "Goedkoop graan voor het volk van Rome.", faction: "pop", lean: { adel: -1, jongeren: 1, twijfelaars: 1 }, reward: { faam: 2, factio: 2, rel: { clodius: 1, cato: -2 } } },
  { id: "repetundis", name: "Lex de repetundis", text: "Zware straffen voor gouverneurs die afpersen.", faction: "opt", lean: { adel: 1, ridders: -1 }, reward: { faam: 2, factio: -1, rel: { cato: 1, crassus: -1 } } },
  { id: "ambitu", name: "Lex de ambitu", text: "Een verbod op het kopen van stemmen.", faction: "opt", lean: { adel: 1, jongeren: -1 }, reward: { faam: 1, factio: -1, rel: { cato: 1, cicero: 1 } } },
  { id: "imperium", name: "Lex de imperio", text: "Een groot buitengewoon commando, voor jezelf.", faction: "mil", lean: { pompeianen: -2, veteranen: 1, adel: -1 }, reward: { faam: 3, factio: 0, rel: { pompeius: -1, cato: -1 } } },
];

export type PlayerState = {
  name: string; origin: string; born: number; skills: Record<Skill, number>; lifestyle: Skill; xp: number;
  denarii: number; faam: number; infamia: number; factio: number; office: Office | null; termEnd: number; was: Office[];
  loc: string; spouse: string | null; spouseOf: string | null; laws: string[]; conquests: string[]; victories: number; alive: boolean;
};

export type Encounter =
  | { kind: "senate"; law: string; foe: string; source: string; side?: "voor" | "tegen" }
  | { kind: "trial"; role: "prosecute" | "defend" | "tutorial" | "demo"; who: string; source: string; claim?: string }
  | { kind: "election"; office: Office; foe: string; source: string }
  | { kind: "battle"; prov: string; enemy: string; str: number; source: string; conquer: boolean };

export type EventChoice = { id: string; label: string; detail: string; disabled?: string };
/** kind: een keerpunt uit de geschiedenis, een stemming van de facties of een belofte die wordt opgeëist. */
export type ActiveEvent = { id: string; title: string; text: string; choices: EventChoice[]; who?: string; kind?: "keerpunt" | "stemming" | "belofte" };

export type News = { year: number; text: string; tone?: "good" | "bad" | "note"; prov?: string; who?: string };

export type World = {
  v: 1; seed: number; rng: number; turn: number; year: number;
  phase: "turn" | "event" | "encounter" | "province" | "end";
  actions: number;
  player: PlayerState;
  chars: Record<string, CharState>;
  provs: Record<string, { owner: "rome" | "vrij"; governor: string | null; pop: number }>;
  event: ActiveEvent | null; queue: string[];
  encounter: Encounter | null;
  lastResult: { title: string; lines: string[]; good: boolean } | null;
  news: News[]; flags: Record<string, boolean>; lost?: number;
  tension: number; selected: string;
  ending: { title: string; text: string; score: number } | null;
  used: Record<string, number>;   // acties die dit jaar al gebruikt zijn
  family: Kin[]; playerKin: string; kinSeq: number;
  estates: string[]; patron: string[]; buildings: Building[];
  succession: { from: string; to: string; reason: string; inherit?: string[] } | null;
  nseq?: number;                  // telt alle berichten, ook als oude worden weggegooid
  deck: string[];                 // je eigen stapel (zonder de kaarten van vrienden, huwelijk en ambt)
  reward: Reward | null;          // keuze na een gewonnen confrontatie
  chapter?: number;               // begeleide proloog: 1 tot 6 = nobody in de provincie op weg naar Rome, 7 = vrij spel. Ontbreekt in oude spellen.
  home?: { town: string; prov: string };
  leerweg?: number;               // RPG-opbouw: 0 = loop mee met je leraar, 1 = je eerste zaak, 2 = vrij. Ontbreekt in oude spellen (alles vrij).
  relics?: string[];              // relics die je als beloning won (relics van ambt, vrienden en gebouwen komen uit relicsOf)
  pol?: Politics;                 // facties, deugden, beloften, keerpunten en vetes (zie politics.ts)
};

/** Na een overwinning: kies 1 van 3 kaarten, en verbeter of schrap daarna één kaart. */
export type Reward = { kind: string; offers: Offer[]; title: string; lines: string[] };
export type RewardEdit = { op: "upgrade" | "remove"; index: number };

export const ACTIONS = 3;
export const TURNS = 9; // 75, 72, … 51; daarna de crisis van 49
export const yearOf = (turn: number) => 75 - (turn - 1) * 3;
export const ageOf = (born: number, year: number) => born - year;

export function rnd(w: World) {
  let t = (w.rng += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const pick = <T,>(w: World, a: T[]) => a[Math.floor(rnd(w) * a.length)];
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));

export type Start = { name: string; origin: string; skills: Record<Skill, number>; denarii: number; lifestyle: Skill; factio: number; lean: Record<string, number> };

export function newWorld(seed: number, st: Start): World {
  const home = HOMES[(seed >>> 0) % HOMES.length];
  const chars: Record<string, CharState> = {};
  for (const c of CHARS) {
    const rel = c.faction === "opt" ? (st.factio < 0 ? 1 : st.factio > 0 ? -1 : 0) : c.faction === "pop" ? (st.factio > 0 ? 1 : st.factio < 0 ? -1 : 0) : 0;
    chars[c.id] = { alive: true, office: null, termEnd: 0, was: [], power: c.id === "pompeius" ? 5 : c.id === "crassus" ? 4 : 1, rel, infamia: c.id === "catilina" || c.id === "clodius" ? 2 : 0, loc: "latium" };
  }
  chars.pompeius.office = "proconsul"; chars.pompeius.loc = "transalpina"; chars.pompeius.termEnd = 2; chars.pompeius.was = ["quaestor", "praetor"];
  chars.crassus.was = ["quaestor", "praetor"];
  const provs: World["provs"] = {};
  for (const p of PROVINCES) provs[p.id] = { owner: p.kind === "vrij" ? "vrij" : "rome", governor: null, pop: 0 };
  provs.transalpina.governor = "pompeius";
  const w: World = {
    v: 1, seed, rng: seed >>> 0, turn: 1, year: 75, phase: "turn", actions: ACTIONS,
    player: {
      name: st.name, origin: st.origin, born: 100, skills: { ...st.skills }, lifestyle: st.lifestyle, xp: 0,
      denarii: st.denarii, faam: 0, infamia: 0, factio: st.factio, office: null, termEnd: 0, was: [], loc: home.prov,
      spouse: null, spouseOf: null, laws: [], conquests: [], victories: 0, alive: true,
    },
    chars, provs, event: null, queue: [], leerweg: 2, chapter: 1, home, encounter: null, lastResult: null,
    news: [{ year: 75, text: "75 v.Chr. Je bent 25 en staat aan het begin van je loopbaan. Pompeius strijdt in Hispania, Crassus is de rijkste man van Rome.", tone: "note" }],
    flags: {}, tension: 0, selected: home.prov, ending: null, used: {},
    family: [], playerKin: "", kinSeq: 0, estates: [], patron: [], buildings: [], succession: null,
    deck: startDeck(st.skills), reward: null,
  };
  initFamily(w, st.name, st.origin);
  initPolitics(w, st.origin, st.factio);
  w.news = [{ year: 75, text: `75 v.Chr. Je bent een nobody uit ${home.town}. Rome is ver weg, maar iedereen begint ergens.`, tone: "note" }];
  w.actions = ACTIONS;
  return w;
}

// ---------- vaardigheden en stapel ----------
export function friendIds(w: World) { return CHARS.filter((c) => w.chars[c.id].alive && w.chars[c.id].rel >= 2).map((c) => c.id); }
export function enemyIds(w: World) { return CHARS.filter((c) => w.chars[c.id].alive && w.chars[c.id].rel <= -2).map((c) => c.id); }

/** Je eigen stapel. Oude opgeslagen spellen hadden er nog geen: die beginnen met de afgeleide beginstapel. */
export function ownDeck(w: World): string[] {
  if (!w.deck) w.deck = startDeck(w.player.skills);
  return w.deck;
}

/** Kaarten die bij je situatie horen: vrienden, huwelijk en ambt. */
export function situationCards(w: World): string[] {
  const p = w.player;
  const d: string[] = [];
  for (const f of friendIds(w)) { const c = charDef(f).card; if (c) d.push(c); }
  if (p.spouse && spouseOf(w)?.alive) d.push("huwelijk");
  if (p.office === "consul") d.push("fasces");
  else if (p.office) d.push("praetexta");
  d.push(...politicsCards(w));
  for (const b of myBuildings(w)) { const c = BUILDING_GRANTS[b.kind]?.card; if (c && !d.includes(c)) d.push(c); }
  return d;
}

// ---------- relics ----------
/** Wat een gebouw je geeft: een relic en een kaart. Zolang het gebouw staat, werkt het in elke zitting. */
export const BUILDING_GRANTS: Record<BuildKind, { relic: string; card: string }> = {
  tempel: { relic: "tempelrelic", card: "mos" },
  aquaduct: { relic: "aquaductrelic", card: "mecenas" },
  theater: { relic: "theaterrelic", card: "crescendo" },
  haven: { relic: "havenrelic", card: "b_haven" },
  markt: { relic: "marktrelic", card: "b_markt" },
  basiliek: { relic: "basilieksrelic", card: "b_basiliek" },
  bad: { relic: "badrelic", card: "b_bad" },
};
export const OFFICE_RELIC: Record<Office, string> = { quaestor: "kas", praetor: "tribunaal", consul: "fasces", propraetor: "curulis", proconsul: "curulis" };
export const FRIEND_RELIC: Record<string, string> = {
  cato: "catosegel", crassus: "crassuskluis", pompeius: "pompeiusbrief", cicero: "ciceropen", caesar: "caesarcharme", clodius: "clodiusbende",
};
/** Alle relics die je nu bezit, met waar ze vandaan komen. */
export function relicSources(w: World): { id: string; from: string }[] {
  const out: { id: string; from: string }[] = [];
  const add = (id: string | undefined, from: string) => { if (id && RELICS[id] && !out.some((x) => x.id === id)) out.push({ id, from }); };
  if (w.player.office) add(OFFICE_RELIC[w.player.office], `ambt: ${OFFICE_LABEL[w.player.office]}`);
  for (const f of friendIds(w)) add(FRIEND_RELIC[f], `vriend: ${charDef(f).short}`);
  for (const b of myBuildings(w)) add(BUILDING_GRANTS[b.kind]?.relic, `bouwwerk: ${BUILDS.find((x) => x.id === b.kind)?.name ?? b.kind}`);
  for (const b of myBuildings(w)) for (const n of neighbours(b.slot)) {
    const o = w.buildings.find((x) => x.prov === b.prov && x.slot === n && x.owner === "player"); if (!o) continue;
    const pr = ADJACENT.find((x) => (x.a === b.kind && x.b === o.kind) || (x.b === b.kind && x.a === o.kind));
    if (pr) add(pr.relic, `buren: ${buildDef(b.kind).name} naast ${buildDef(o.kind).name.toLowerCase()}`);
  }
  for (const id of w.relics ?? []) add(id, "beloning");
  return out;
}
export function relicsOf(w: World): string[] { return relicSources(w).map((x) => x.id); }

/** De stapel waarmee je een confrontatie ingaat. */
export function deckOf(w: World): string[] {
  return [...ownDeck(w), ...situationCards(w)];
}

/** Een kaart verbeteren kost les bij een Griekse leraar. Schrappen is gratis. */
export const UPGRADE_COST = 30;
/** Kan deze kaart nog verbeterd worden? */
export const canUpgrade = (id: string) => !id.endsWith("+") && !!CARDS[id + "+"];

function gainSkill(w: World, sk: Skill, n = 1, why = ""): string | null {
  const p = w.player; let got: string | null = null;
  const before = p.skills[sk];
  p.skills[sk] = Math.min(SKILL_MAX, p.skills[sk] + n);
  if (p.skills[sk] > before) {
    const def = SKILLS.find((s) => s.id === sk)!;
    for (let i = before; i < p.skills[sk]; i++) if (def.cards[i]) { ownDeck(w).push(def.cards[i]); got = def.cards[i]; }
    news(w, `${why ? why + ": " : ""}+${p.skills[sk] - before} ${def.name}. Nieuwe kaart: ${def.cards[p.skills[sk] - 1] ? cardName(def.cards[p.skills[sk] - 1]) : "—"}.`, "good");
  }
  return got;
}
let cardName = (id: string) => id;
export function setCardNamer(f: (id: string) => string) { cardName = f; }

export function news(w: World, text: string, tone: News["tone"] = "note", extra: Partial<News> = {}) {
  w.news.push({ year: w.year, text, tone, ...extra });
  w.nseq = (w.nseq ?? 0) + 1;
  if (w.news.length > 80) w.news.splice(0, w.news.length - 80);
}

export function playerPower(w: World) {
  const p = w.player;
  return Math.round(p.faam / 2 + p.victories * 1.5 + (p.office === "proconsul" ? 3 : 0) + p.conquests.length * 2);
}

// ---------- ambten ----------
export function nextOffice(w: World): Office | null {
  const p = w.player;
  if (p.office) return null;
  if (!p.was.includes("quaestor")) return "quaestor";
  if (!p.was.includes("praetor")) return "praetor";
  if (!p.was.includes("consul")) return "consul";
  return null;
}
export const FAAM_NEEDED: Record<string, number> = { quaestor: 0, praetor: 3, consul: 7 };

function rivalFor(w: World, office: Office): string {
  const age = (c: CharDef) => ageOf(c.born, w.year);
  const cands = CHARS.filter((c) => {
    const s = w.chars[c.id];
    if (!s.alive || s.office) return false;
    if (office === "quaestor") return age(c) < 40;
    if (office === "praetor") return s.was.includes("quaestor") || age(c) >= 35;
    return s.was.includes("praetor") || age(c) >= 40;
  });
  if (!cands.length) {
    // Zijn alle bekende Romeinen dood of in functie, dan is de rest van de senaat een tegenstander: nooit een lege lijst
    const alive = CHARS.filter((c) => w.chars[c.id].alive);
    return pick(w, alive.length ? alive : CHARS).id;
  }
  cands.sort((a, b) => w.chars[b.id].power - w.chars[a.id].power + (rnd(w) - 0.5) * 3);
  return cands[0].id;
}

function takeOffice(w: World, who: string, office: Office) {
  const dur = office === "proconsul" ? 2 : 1;
  if (who === "player") {
    const p = w.player;
    p.office = office; p.termEnd = w.turn + dur; if (!p.was.includes(office)) p.was.push(office);
  } else {
    const c = w.chars[who];
    c.office = office; c.termEnd = w.turn + dur; if (!c.was.includes(office)) c.was.push(office);
    c.power = clamp(c.power + (office === "consul" ? 2 : 1), 0, 12);
  }
}

// ---------- acties ----------
export type ActionDef = { id: string; label: string; detail: string; cost?: number; disabled?: string; target?: string; kind: "rome" | "prov" | "any" };

export const canTravel = (w: World) => w.player.office !== "propraetor" && w.player.office !== "proconsul";
export const overSea = (a: string, b: string) => [a, b].some((x) => provDef(x).kind === "provincia" && x !== "cisalpina");

/** De begeleide proloog: je begint als nobody in een klein stadje en bereikt in zes stappen Rome. */
export const TEACHER = "Lucius Varro";
export const HOMES = [
  { town: "Arretium", prov: "etruria", capital: "umbria" },
  { town: "Asculum", prov: "umbria", capital: "etruria" },
  { town: "Capua", prov: "campania", capital: "apulia" },
];
export const inProloog = (w: World) => w.chapter != null && w.chapter < 7;
const capitalOf = (w: World) => HOMES.find((h) => h.prov === w.home?.prov)?.capital ?? "umbria";
const capName = (w: World) => provDef(capitalOf(w)).city?.name ?? provDef(capitalOf(w)).name;
export const tries = (w: World, tag: string) => ["1", "2", "3"].filter((n) => w.flags[`try:${tag}:${n}`]).length;
export const CHAPTER_GOAL: Record<number, (w: World) => { title: string; goal: string }> = {
  1: (w) => ({ title: `1. Het landgoed in ${w.home?.town}`, goal: "Help je oom met het grensgeschil. Je leraar speelt voor, jij kijkt mee." }),
  2: () => ({ title: "2. De redenaarsles", goal: "Volg de les en verdedig daarna je buurman voor de rechter." }),
  3: (w) => ({ title: `3. De gemeenteraad van ${w.home?.town}`, goal: "Win de raad voor je en kies je eerste bouwplan." }),
  4: (w) => ({ title: "4. Reizen en een beschermheer", goal: `Reis naar ${capName(w)} en vind een beschermheer. Eerlijk of met een gunst: dat kies jij.` }),
  5: (w) => ({ title: `5. Het proces in ${capName(w)}`, goal: "Verdedig een cliënt in de regiohoofdstad. Let op Interrupties." }),
  6: () => ({ title: "6. Rome", goal: "Reis naar Rome en win daar je eerste echte zaak." }),
};
function chapterActions(w: World, provId: string): ActionDef[] {
  const p = w.player, here = p.loc === provId;
  if (!here) return [];
  const ch = w.chapter!;
  const home = w.home!.prov, cap = capitalOf(w);
  const free = "Kost geen actie.";
  switch (ch) {
    case 1: return provId === home ? [{ id: "c1", label: "Help je oom met het grensgeschil", detail: `Je leraar ${TEACHER} speelt de zaak voor; jij kijkt mee en leert. ${free}`, kind: "prov" }] : [];
    case 2: return provId === home ? [
      { id: "c2les", label: "Volg de redenaarsles", detail: `Je leert een eerste kaart voor je stapel. ${free}`, kind: "prov", disabled: w.flags.c2les ? "Les gevolgd" : undefined },
      { id: "c2zaak", label: "Verdedig je buurman", detail: `Je eerste eigen zaak, met tips onderweg. ${free}`, kind: "prov", disabled: !w.flags.c2les ? "Volg eerst de les" : undefined }] : [];
    case 3: return provId === home ? [{ id: "c3raad", label: `Win de gemeenteraad van ${w.home!.town}`, detail: `Een debat met de raadsleden. Winst: je kiest een bouwplan. ${free}`, kind: "prov" }] : [];
    case 4: return provId === home ? [{ id: "c4reis", label: `Reis naar ${capName(w)}`, detail: `De regiohoofdstad, met een beschermheer die je verder helpt. ${free}`, kind: "prov" }]
      : provId === cap ? [
        { id: "c4eerlijk", label: "Vraag een eerlijke beschermheer", detail: "Kost 30 denarii. +1 Faam en geen risico.", kind: "prov", cost: 30, disabled: p.denarii < 30 ? "Te weinig denarii" : undefined },
        { id: "c4gunst", label: "Neem de gunst van een twijfelachtige beschermheer", detail: "Gratis en machtig, maar het kost je Infamia. Je stapel krijgt een kaart met een wandelgangkant (risico op Schandaal).", kind: "prov" }] : [];
    case 5: return provId === cap ? [{ id: "c5proces", label: `Verdedig je cliënt in ${capName(w)}`, detail: `Een proces met Interrupties. Winst: tweede bouwplan en een verbeterde kaart. ${free}`, kind: "prov" }] : [];
    case 6: return provId === cap ? [{ id: "c6reis", label: "Reis naar Rome", detail: `Je bent klaar voor de hoofdstad. ${free}`, kind: "prov" }]
      : provId === "latium" ? [{ id: "c6zaak", label: "Je eerste echte zaak in Rome", detail: `Het Forum wacht. Na deze zaak staat de hele Republiek voor je open. ${free}`, kind: "rome" }] : [];
  }
  return [];
}
/** Voor testen (?debug=chapter=N): zet de wereld in hoofdstuk N met de stapel en vlaggen die een normale speler dan heeft. */
export function proloogAt(w: World, n: number): World {
  w.chapter = n;
  if (n >= 3) { w.flags.c2les = true; gainSkill(w, w.player.lifestyle, 1, "Les"); }
  if (n >= 4) ownDeck(w).push(...PLAN_CARDS.redenaar.slice(0, 2));
  if (n >= 5) { w.player.loc = capitalOf(w); w.selected = w.player.loc; w.player.faam += 1; w.player.denarii -= 30; }
  if (n >= 6) {
    const d = ownDeck(w); d.push(...PLAN_CARDS.redenaar.slice(2, 4));
    const i = d.findIndex((c) => !c.endsWith("+") && !!CARDS[c + "+"]); if (i >= 0) d[i] += "+";
    (w.relics ??= []).push(PLAN_RELICS.redenaar[0]);
  }
  return w;
}
/** Voor testen (?debug=chapter=7): vrij spel in Rome met de stapel en relic van een normale speler. */
export function vrijAt(w: World): World {
  proloogAt(w, 6);
  w.chapter = 7; w.turn = 1; w.year = 75; w.player.loc = "latium"; w.selected = "latium"; w.actions = ACTIONS; w.used = {};
  return w;
}
function startVrij(w: World) {
  w.chapter = 7; w.turn = 1; w.year = 75; w.used = {};
  w.news.push({ year: 75, text: "Je bent in Rome. De Republiek staat voor je open.", tone: "good" });
  w.actions = ACTIONS;
}
/** Na een zaak in de proloog: naar het volgende hoofdstuk, of nog een keer proberen met een zwakkere tegenstander. */
function chapterAfter(w: World, tag: string, won: boolean) {
  const lines: string[] = [];
  if (!won) {
    w.flags[`try:${tag}:${tries(w, tag) + 1}`] = true;
    w.lastResult = { title: "Dit ging niet goed", lines: ["Bekijk de terugblik en probeer het nog eens: je tegenstander is nu iets zwakker."], good: false };
    return;
  }
  const next: Record<string, number> = { c2: 3, c3: 4, c5: 6, c6: 7 };
  const n = next[tag];
  if (n === 7) { lines.push("Je eerste echte zaak in Rome is gewonnen. Nu begint je loopbaan."); startVrij(w); }
  else { w.chapter = n; lines.push(`Volgende stap: ${CHAPTER_GOAL[n](w).title}.`); }
  w.lastResult = { title: "Gewonnen", lines, good: true };
}

/** De leerweg: je begint met één keuze en elke stap ontsluit meer. */
export const LEERWEG_LERAAR = "Quintus Mucius Scaevola";
export function unlockLevel(w: World): number {
  const lw = w.leerweg ?? 9;
  if (lw < 2) return lw;           // 0 of 1: één enkele mogelijkheid
  if (lw >= 9) return 4;
  if (w.turn >= 3 || w.player.office || w.player.faam >= 4) return 4;
  if (w.turn >= 2 || w.player.victories >= 1 || w.player.faam >= 1) return 3;
  return 2;
}
const UNLOCKED: Record<number, string[]> = { 2: ["study", "network"], 3: ["study", "network", "election", "games", "estate", "none"] };
export function unlockNote(w: World): string | null {
  if (inProloog(w)) return CHAPTER_GOAL[w.chapter!](w).goal;
  switch (unlockLevel(w)) {
    case 0: return "Je bent nieuw in Rome. Loop eerst mee met je leraar: hij speelt een zitting, jij kijkt en leert. Daarna komen er stap voor stap meer keuzes bij.";
    case 1: return "Je hebt gezien hoe het werkt. Nu verdedig je zelf je eerste zaak, met tips onderweg.";
    case 2: return "Je eerste zaak is gedaan. Studeren en netwerken staan open. Na een volgende beurt, een overwinning of je eerste Faam komen verkiezingen, spelen en landgoederen vrij.";
    case 3: return "Verkiezingen, spelen en landgoederen zijn vrij. Vanaf de derde beurt of met een ambt komen wetten, aanklachten, huwelijk, patronaat en bouwen erbij.";
    default: return null;
  }
}

export function actionsFor(w: World, provId: string): ActionDef[] {
  if (inProloog(w)) return chapterActions(w, provId);
  const lv = unlockLevel(w);
  if (lv === 0 || lv === 1) {
    if (provId !== "latium") return [];
    return lv === 0
      ? [{ id: "leraar", label: "Loop mee met je leraar", detail: `${LEERWEG_LERAAR} neemt je mee naar het Forum. Hij speelt een zitting en legt uit wat hij doet. Jij kijkt, en leert.`, kind: "rome" }]
      : [{ id: "eerstezaak", label: "Verdedig Publius, je eerste zaak", detail: "Je vriend Publius staat terecht. Nu speel je zelf, met tips. Winst: +1 Faam.", kind: "rome" }];
  }
  const all = actionsFor0(w, provId);
  const ok = UNLOCKED[lv];
  return ok ? all.filter((a) => ok.includes(a.id)) : all;
}
function actionsFor0(w: World, provId: string): ActionDef[] {
  const p = w.player;
  const out: ActionDef[] = [];
  const here = p.loc === provId, pv = w.provs[provId];
  const used = (id: string) => (w.used[id] ?? 0) > 0;
  const cnt = (id: string) => w.used[id] ?? 0;
  if (!here && pv.owner === "rome") {
    const sea = overSea(p.loc, provId);
    out.push({ id: "travel", target: provId, label: `Reis naar ${provId === "latium" ? "Rome" : provDef(provId).name}`, kind: "any",
      detail: `Kost een actie.${sea ? ` Over zee: kans op piraten (−20 denarii)${w.flags.gabinia ? ", al is de zee veiliger sinds Pompeius" : ""}.` : " Over de Romeinse wegen."}${provId === "latium" ? " Ambten, wetten en processen zijn in Rome." : ""}`,
      disabled: !canTravel(w) ? `Als ${OFFICE_LABEL[p.office!]} blijf je in je provincie` : cnt("travel") >= 2 ? "Genoeg gereisd dit jaar" : undefined });
  }
  if (provId === "latium" && here) {
    const off = nextOffice(w);
    if (off) {
      const need = FAAM_NEEDED[off];
      out.push({ id: "election", label: `Kandidaat voor ${OFFICE_LABEL[off]}`, detail: `Een verkiezing op het Campus Martius. Nodig: ${need} Faam.`, kind: "rome",
        disabled: p.faam < need ? `Je hebt ${need} Faam nodig` : used("election") ? "Al gedaan dit jaar" : undefined });
    } else if (!p.office && p.was.includes("consul")) {
      out.push({ id: "none", label: "Je bent consul geweest", detail: "Het hoogste gewone ambt heb je al bekleed.", disabled: "Klaar", kind: "rome" });
    }
    if (p.office === "consul" || p.office === "praetor") {
      out.push({ id: "law", label: "Een wet indienen in de senaat", detail: p.office === "consul" ? "Als consul breng je een grote wet in. Je speelt een senaatszitting uit." : "Als praetor breng je een kleinere wet in. Minder Faam bij winst.", kind: "rome",
        disabled: used("law") ? "Al gedaan dit jaar" : LAWS.every((l) => p.laws.includes(l.id)) ? "Geen wetten meer" : undefined });
    }
    out.push({ id: "prosecute", label: "Een rivaal aanklagen", detail: "Een proces op het forum. Win je, dan gaat hij in ballingschap of verliest hij macht.", kind: "rome",
      disabled: used("prosecute") ? "Al gedaan dit jaar" : !CHARS.some((c) => canProsecute(w, c.id)) ? "Niemand met genoeg Infamia" : undefined });
    out.push({ id: "games", label: "Spelen geven", detail: "Gladiatoren en wagenrennen. 40 denarii: +1 Faam, het volk houdt van je.", cost: 40, kind: "rome",
      disabled: p.denarii < 40 ? "Te weinig denarii" : used("games") ? "Al gedaan dit jaar" : undefined });
    if (!p.spouse) out.push({ id: "marry", label: "Een huwelijk sluiten", detail: "Trouw in een machtige familie (hun steun en een kaart) of met een rijke ridderdochter (bruidsschat). Kinderen volgen.", kind: "rome",
      disabled: used("marry") ? "Al gedaan dit jaar" : undefined });
  }
  if (here && provId !== "latium") {
    const pd = provDef(provId);
    if (pv.governor === "player") out.push({ id: "govern", label: "Besturen", detail: "Belastingen innen en recht spreken. Eerlijk: +1 Faam en 25 denarii. Uitpersen: 70 denarii en +1 Infamia.", kind: "prov", disabled: used("govern") ? "Al gedaan dit jaar" : undefined });
    const targets = (pd.borders ?? []).filter((b) => w.provs[b].owner === "vrij");
    if (pv.governor === "player") for (const t of targets) out.push({ id: "campaign", target: t, label: `Veldtocht tegen ${provDef(t).enemy}`, detail: `Trek met je legioenen ${provDef(t).name} binnen. Winst: verovering, buit en veel Faam.`, kind: "prov",
      disabled: p.office !== "proconsul" ? "Alleen als proconsul" : used("campaign") ? "Al gedaan dit jaar" : undefined });
    if (pv.governor === "player" && !targets.length && p.office === "proconsul") out.push({ id: "bandits", label: "Rovers en piraten verjagen", detail: "Een kleine veldtocht in je eigen provincie. +1 Faam bij winst.", kind: "prov", disabled: used("bandits") ? "Al gedaan dit jaar" : undefined });
    if (provId === "achaea") out.push({ id: "athens", label: "Studeren in Athene", detail: "25 denarii. Filosofie en retorica bij de beste leraren: +1 in een vaardigheid naar keuze.", cost: 25, kind: "prov",
      disabled: p.denarii < 25 ? "Te weinig denarii" : used("athens") ? "Al gedaan dit jaar" : undefined });
  }
  if (here && pv.owner === "rome") {
    const info = PROV_INFO[provId], city = cityOf(provId);
    out.push({ id: "estate", label: w.estates.includes(provId) ? "Je landgoed" : `Een landgoed kopen`, cost: ESTATE_COST, kind: "prov",
      detail: `${ESTATE_COST} denarii. Een villa met ${info.goods.join(" en ")}: +${estateIncome(provId)} denarii per beurt.${provDef(provId).kind === "italia" ? " Boeren in de buurt stemmen op je." : ""}`,
      disabled: w.estates.includes(provId) ? "Al van jou" : p.denarii < ESTATE_COST ? "Te weinig denarii" : used("estate") ? "Al gedaan dit jaar" : undefined });
    if (city) {
      out.push({ id: "patron", label: `Beschermheer van ${city}`, cost: 30, kind: "prov",
        detail: `30 denarii aan feesten en gunsten. De stad kiest je tot patronus: +1 Faam, en haar burgers ${provDef(provId).kind === "italia" ? "stemmen voor je in Rome" : "en handelaren steunen je bij de ridders"}.`,
        disabled: w.patron.includes(provId) ? "Je bent al patronus" : p.denarii < 30 ? "Te weinig denarii" : used("patron") ? "Al gedaan dit jaar" : undefined });
      const full = freeSlot(w, provId) < 0, mineHere = buildingsIn(w, provId).filter((b) => b.owner === "player").map((b) => b.kind);
      out.push({ id: "build", label: `Een gebouw neerzetten in ${city}`, kind: "prov", detail: "Kies een vakje op de plattegrond. Elk gebouw geeft een kaart voor je stapel, tot iemand de plek overneemt.",
        disabled: full ? "De plattegrond is vol" : mineHere.length >= BUILDS.length ? "Alles al gebouwd" : used("build") ? "Al gedaan dit jaar" : p.denarii < 60 ? "Te weinig denarii" : undefined });
    }
  }
  // overal
  out.push({ id: "network", label: "Netwerken", detail: "Een diner, een brief, een gunst. 15 denarii: +1 relatie met iemand. Bij 2 wordt hij een vriend en geeft hij je zijn kaart.", cost: 15, kind: "any",
    disabled: p.denarii < 15 ? "Te weinig denarii" : (w.used.network ?? 0) >= 2 ? "Al twee keer dit jaar" : undefined });
  out.push({ id: "study", label: `Je leefstijl volgen`, detail: `Tijd voor ${SKILLS.find((s) => s.id === p.lifestyle)!.name.toLowerCase()}: +1 punt (een kaart erbij).`, kind: "any",
    disabled: used("study") ? "Al gedaan dit jaar" : p.skills[p.lifestyle] >= SKILL_MAX ? "Al op het hoogste niveau" : undefined });
  return out;
}

export function canProsecute(w: World, id: string) {
  const c = w.chars[id];
  return c.alive && c.infamia >= 2 && c.loc === "latium";
}

// ---------- events ----------
type EventDef = {
  id: string; title: string; when: (w: World) => boolean; once?: boolean; who?: string;
  text: (w: World) => string; choices: (w: World) => EventChoice[];
};
const alive = (w: World, id: string) => w.chars[id].alive;

export const EVENTS: EventDef[] = [
  { id: "pleidooi", title: "Je eerste pleidooi", when: () => false, once: true,
    text: () => "Je vriend Publius wordt beschuldigd van afpersing in Sicilië en vraagt jou hem te verdedigen. Een eerste zaak op het forum is dé manier om naam te maken. Het is ook een goede oefening: tijdens dit proces krijg je tips.",
    choices: () => [
      { id: "ja", label: "Verdedig Publius", detail: "Oefenproces met uitleg. Winst: +1 Faam." },
      { id: "nee", label: "Sla over, ik ken het spel al", detail: "Je begint zonder extra Faam." },
    ] },
  { id: "spartacus", title: "Opstand van Spartacus", who: "crassus", once: true, when: () => false, // nu een keerpunt (politics.ts)
    text: () => "Een gladiator uit Capua, Spartacus, heeft een leger van slaven op de been gebracht. Campania brandt. Crassus biedt aan de opstand neer te slaan, als de senaat hem het commando geeft.",
    choices: (w) => [
      { id: "legaat", label: "Dien als legaat in het leger", detail: "Een veldslag tegen Spartacus. Winst: +2 Faam, Crassus waardeert je.", disabled: w.player.loc !== "latium" ? "Je bent niet in Rome" : undefined },
      { id: "crassus", label: "Steun het commando van Crassus", detail: "Crassus +1 relatie, maar hij wordt machtiger." },
      { id: "landgoed", label: "Bescherm je eigen landgoederen", detail: "+20 denarii, −1 Faam." },
    ] },
  { id: "piraten", title: "Piraten op zee", who: "pompeius", once: true, when: (w) => w.year <= 69 && alive(w, "pompeius"),
    text: () => "Piraten blokkeren de graanvloot. Rome hongert. Een tribuun stelt voor Pompeius een enorm commando over de hele Middellandse Zee te geven: de Lex Gabinia. Cato noemt het het begin van een koningschap.",
    choices: (w) => [
      { id: "steun", label: "Spreek vóór de Lex Gabinia", detail: "Een senaatszitting tegen Cato. Winst: Pompeius wordt een vriend (+2).", disabled: w.player.loc !== "latium" ? "Je bent niet in Rome" : undefined },
      { id: "tegen", label: "Sluit je aan bij Cato", detail: "Cato +1, Pompeius −2." },
      { id: "weg", label: "Houd je erbuiten", detail: "Niets." },
    ] },
  { id: "catilina", title: "Een gevaarlijk aanbod", who: "catilina", once: true, when: () => false, // nu een keerpunt (politics.ts)
    text: () => "Catilina, verarmd en verbitterd na zijn verloren verkiezingen, nodigt je uit voor een nachtelijke bijeenkomst. Hij belooft schuldkwijtschelding voor het volk en ambten voor zijn vrienden. Het ruikt naar een staatsgreep.",
    choices: () => [
      { id: "mee", label: "Sluit je aan", detail: "+2 Infamia, +60 denarii, de populares zien je als een van hen. Als het uitkomt…" },
      { id: "verraad", label: "Waarschuw Cicero", detail: "Cicero wordt een vriend (+2), +1 Faam. Catilina is je vijand." },
      { id: "zwijg", label: "Zeg niets", detail: "Niets, voorlopig." },
    ] },
  { id: "graan", title: "Graantekort", when: (w) => w.year <= 66, once: true,
    text: () => "De graanschepen uit Sicilië blijven uit. In de Subura breken rellen uit. Iedereen kijkt naar wie iets doet.",
    choices: (w) => [
      { id: "deel", label: "Deel graan uit (40 denarii)", detail: "+1 Faam, het volk houdt van je.", disabled: w.player.denarii < 40 ? "Te weinig denarii" : undefined },
      { id: "markt", label: "Laat het aan de markt", detail: "De optimaten knikken goedkeurend; −1 Faam bij het volk." },
    ] },
  { id: "huwelijk", title: "Een huwelijksaanbod", when: (w) => !w.player.spouse && w.turn >= 2 && CHARS.some((c) => c.daughter && alive(w, c.id) && w.chars[c.id].rel >= 0), once: true,
    text: () => "Huwelijken zijn verbonden. Verschillende families laten weten dat er een dochter is die een goede partij zoekt.",
    choices: (w) => [
      ...CHARS.filter((c) => c.daughter && alive(w, c.id) && w.chars[c.id].rel >= 0).slice(0, 3).map((c) => ({
        id: c.id, label: `Trouw met ${c.daughter}, dochter van ${c.short}`, detail: `${c.short} wordt je schoonvader (+2, een vriend). Kaart: Schoonfamilie.`,
      })),
      { id: "nee", label: "Blijf vrijgezel", detail: "Je houdt je handen vrij." },
    ] },
  { id: "filosoof", title: "Een Griekse filosoof", when: () => true, once: true,
    text: () => "Een beroemde Griekse leraar is in Rome aangekomen en zoekt een beschermheer. Een paar jaar studie scherpt de geest.",
    choices: (w) => [
      { id: "ja", label: "Neem hem in huis (25 denarii)", detail: "+1 in je leefstijl en +1 Welsprekendheid.", disabled: w.player.denarii < 25 ? "Te weinig denarii" : undefined },
      { id: "nee", label: "Stuur hem weg", detail: "Niets." },
    ] },
  { id: "bonadea", title: "Schandaal bij de Bona Dea", who: "clodius", once: true, when: (w) => w.year <= 63 && w.year >= 61 - 3 && alive(w, "clodius"),
    text: () => "Clodius is, verkleed als vrouw, betrapt op het heilige vrouwenfeest van de Bona Dea, in het huis van Caesar. Er komt een proces. Iedereen wil weten wat jij gezien hebt.",
    choices: () => [
      { id: "getuig", label: "Getuig tegen Clodius", detail: "Clodius −3, Cato +1, +1 Faam." },
      { id: "zwijg", label: "Je weet van niets", detail: "Clodius +1, Cato −1." },
    ] },
  { id: "triumviraat", title: "Een geheim verbond", who: "caesar", once: true,
    when: (w) => w.year <= 60 && alive(w, "pompeius") && alive(w, "crassus") && alive(w, "caesar") && (w.chars.pompeius.rel >= 1 || w.chars.crassus.rel >= 1 || w.chars.caesar.rel >= 1),
    text: () => "Caesar, Pompeius en Crassus sluiten in het geheim een verbond: niets mag gebeuren in de staat dat een van hen niet bevalt. Ze willen jou erbij.",
    choices: () => [
      { id: "ja", label: "Sluit je aan bij het driemanschap", detail: "Pompeius, Crassus en Caesar +2. Cato −3. De spanning in de Republiek stijgt." },
      { id: "nee", label: "Weiger", detail: "Cato +1. De drie onthouden het." },
    ] },
  { id: "clodiusbendes", title: "De bendes van Clodius", who: "clodius", once: true, when: (w) => w.year <= 57 && alive(w, "clodius"),
    text: () => "Clodius beheerst de straten van Rome met gewapende bendes. Zijn tegenstander Milo biedt je gladiatoren aan om terug te slaan.",
    choices: (w) => [
      { id: "milo", label: "Huur de gladiatoren van Milo (30 denarii)", detail: "+1 Infamia. Clodius −2 en loopt gevaar.", disabled: w.player.denarii < 30 ? "Te weinig denarii" : undefined },
      { id: "deal", label: "Sluit een deal met Clodius", detail: "Clodius +2, Cato −1." },
      { id: "niets", label: "Wacht af", detail: "−1 Faam: je lijkt machteloos." },
    ] },
  { id: "gallie", title: "De Helvetiërs trekken", once: true, when: (w) => w.player.office === "proconsul" && w.player.loc === "transalpina" && w.provs.helvetii.owner === "vrij",
    text: () => "Boodschappers melden dat de Helvetiërs met hun hele volk naar het westen trekken, dwars door jouw provincie. Een kans, of een ramp.",
    choices: () => [
      { id: "slag", label: "Val ze aan", detail: "Een grote veldslag. Winst: Helvetii wordt Romeins, veel Faam en buit." },
      { id: "laat", label: "Laat ze passeren", detail: "Niets, maar Rome vindt je slap: −1 Faam." },
    ] },
  { id: "schulden", title: "Schuldeisers aan de deur", when: (w) => w.player.denarii < 0,
    text: () => "Je hebt meer uitgegeven dan je hebt. Woekeraars staan voor je deur.",
    choices: (w) => [
      { id: "crassus", label: "Leen bij Crassus", detail: "+60 denarii. Crassus wordt je schuldeiser: hij verwacht steun.", disabled: !alive(w, "crassus") ? "Crassus is dood" : undefined },
      { id: "verkoop", label: "Verkoop een landgoed", detail: "+40 denarii, −1 Faam." },
    ] },
];

function startTurn(w: World) {
  w.actions = ACTIONS; w.used = {};
  // Ambtstermijnen lopen af
  const p = w.player;
  if (p.office && w.turn > p.termEnd) {
    const old = p.office;
    p.office = null;
    w.flags.proFromConsul = old === "consul" || (old === "praetor" && !!w.flags.imperium && false);
    if (old === "praetor" || old === "consul") { w.phase = "province"; news(w, `Je termijn als ${OFFICE_LABEL[old]} is voorbij. De senaat wijst je een provincie toe.`, "note"); }
    else { p.loc = "latium"; news(w, `Je termijn als ${OFFICE_LABEL[old]} is voorbij. Je keert terug naar Rome.`, "note"); }
  }
  // Een aanklacht?
  const accuser = accuserFor(w);
  if (accuser && p.infamia >= accuseAt(w) && !p.office && rnd(w) < 0.6 + p.infamia * 0.08) w.queue.unshift(`aanklacht:${accuser.id}`);
  const claim = buildingClaim(w); if (claim) w.queue.unshift(claim);
  if (p.denarii < 0) w.queue.push("schulden");
  // Keerpunten uit de geschiedenis nemen de plaats in van een gewone gebeurtenis
  const pq = politicsQueue(w);
  w.queue.push(...pq.front);
  // Eén gebeurtenis per beurt
  const big = w.queue.filter((q) => !/^(opvoeding|aanzoek|adoptie)/.test(q));
  // Tijdens de leerweg (je leraar, je eerste zaak) komen er geen losse gebeurtenissen tussendoor
  if ((w.leerweg ?? 9) >= 2 && (!big.length || (big.length === 1 && big[0] === "schulden" && rnd(w) < 0.5))) {
    const pool = EVENTS.filter((e) => e.id !== "pleidooi" && e.id !== "schulden" && !(e.once && w.flags["ev:" + e.id]) && e.when(w));
    if (pool.length) w.queue.push(pick(w, pool).id);
  }
  // Beloften die worden opgeëist en de stemming van dit jaar
  w.queue.push(...pq.back);
  if (w.phase !== "province") nextEvent(w);
}

function nextEvent(w: World) {
  const id = w.queue.shift();
  if (!id) { w.event = null; w.phase = "turn"; return; }
  const fam = familyEvent(w, id);
  if (fam) { w.event = fam; w.phase = "event"; return; }
  const pol = politicsEvent(w, id);
  if (pol) { w.event = pol; w.phase = "event"; return; }
  if (pol === null) { nextEvent(w); return; }
  if (id.startsWith("bezit:")) {
    const [, who, prov, slot] = id.split(":");
    const b = w.buildings.find((x) => x.prov === prov && x.slot === Number(slot) && x.owner === "player");
    if (!b) { nextEvent(w); return; }
    const why = w.chars[who].loc === prov ? `${charDef(who).short} heeft invloed in ${cityOf(prov)}` : w.player.infamia >= 3 ? `je Infamia (${w.player.infamia}) maakt je kwetsbaar` : `${charDef(who).short} zoekt een zwak punt`;
    w.event = { id, who, title: "Een claim op je gebouw", text: `${charDef(who).short} eist ${buildDef(b.kind).name.toLowerCase()} in ${cityOf(prov)} op: ${why}. Verdedig je bezit in een proces, of laat het gaan en verlies de kaart "${cardNameOf(BUILDING_GRANTS[b.kind].card)}" en de relic.`,
      choices: [{ id: "verdedig", label: "Verdedig je bezit", detail: "Een proces op het forum. Verlies: het gebouw is van hem, met zijn naam erop." },
        { id: "laat", label: "Laat het gaan", detail: "Geen proces, geen schandaal, maar het gebouw en zijn kaart zijn weg." }] };
    w.phase = "event"; return;
  }
  if (id.startsWith("aanklacht:")) {
    const who = id.split(":")[1];
    w.event = { id, who, title: "Een aanklacht", text: `${charDef(who).short} klaagt je aan wegens corruptie. Je Infamia (${w.player.infamia}) maakt je kwetsbaar. Je moet je verdedigen op het forum.`,
      choices: [{ id: "verdedig", label: "Verdedig jezelf", detail: "Een proces. Verlies: −3 Faam en je Infamia wordt het gesprek van de dag. Bij 5 of meer Infamia: ballingschap." },
        { id: "vlucht", label: "Vlucht naar Massilia", detail: "Ballingschap. Je loopbaan is voorbij." }] };
    w.phase = "event"; return;
  }
  const def = EVENTS.find((e) => e.id === id);
  if (!def) { nextEvent(w); return; }
  w.event = { id, who: def.who, title: def.title, text: def.text(w), choices: def.choices(w) };
  w.flags["ev:" + id] = true;
  w.phase = "event";
}

// ---------- resultaten van confrontaties ----------
export type EncResult = { won: boolean; scandal: number; margin: number };

function infamiaFromScandal(w: World, scandal: number, lines: string[]) {
  const add = scandal >= 5 ? 2 : scandal >= 3 ? 1 : 0;
  if (add) { w.player.infamia = clamp(w.player.infamia + add, 0, 9); lines.push(`Wat je in de wandelgang deed, lekt uit: +${add} Infamia.`); addVirtue(w, "dignitas", -1, lines); }
}

export function applyRelPublic(w: World, rel: Record<string, number> | undefined, lines: string[]) { applyRel(w, rel, lines); }
function applyRel(w: World, rel: Record<string, number> | undefined, lines: string[]) {
  for (const [id, d] of Object.entries(rel ?? {})) {
    if (!w.chars[id]?.alive || !d) continue;
    const c = w.chars[id];
    const before = c.rel;
    c.rel = clamp(c.rel + d, -3, 3);
    if (c.rel !== before) lines.push(`${charDef(id).short} ${d > 0 ? "+" : ""}${c.rel - before} relatie${c.rel >= 2 && before < 2 ? " — een vriend! Zijn kaart gaat in je stapel." : c.rel <= -2 && before > -2 ? " — een vijand." : ""}`);
  }
}

function resolveEncounter(w: World, e: Encounter, r: EncResult) {
  const p = w.player;
  const lines: string[] = [];
  let title = "";
  if (e.kind === "election") {
    title = r.won ? `Gekozen tot ${OFFICE_LABEL[e.office]}` : `Verloren van ${charDef(e.foe).short}`;
    if (r.won) { takeOffice(w, "player", e.office); p.faam += 1; lines.push(`Je bent ${OFFICE_LABEL[e.office]}. +1 Faam.`); if (e.office !== "quaestor") addVirtue(w, "dignitas", 1, lines); news(w, `Je wordt gekozen tot ${OFFICE_LABEL[e.office]}.`, "good"); }
    else { takeOffice(w, e.foe, e.office); lines.push(`${charDef(e.foe).short} wint de verkiezing. Volgende beurt kun je het opnieuw proberen.`); news(w, `${charDef(e.foe).short} wint de verkiezing voor ${OFFICE_LABEL[e.office]}.`, "bad", { who: e.foe }); }
  } else if (e.kind === "senate") {
    const law = LAWS.find((l) => l.id === e.law);
    const pt = politicsResolve(w, e, r.won, lines);
    if (pt) title = pt;
    else if (e.law === "gabinia") {
      title = r.won ? "De Lex Gabinia is aangenomen" : "De Lex Gabinia is verworpen";
      if (r.won) { w.flags.gabinia = true; p.faam += 1; w.chars.pompeius.power += 2; applyRel(w, { pompeius: 2, cato: -1 }, lines); lines.push("+1 Faam. Pompeius krijgt zijn commando en veegt de zee schoon."); }
      else { applyRel(w, { pompeius: 1 }, lines); lines.push("Pompeius waardeert je inzet toch."); }
    } else if (e.law === "scu") {
      title = r.won ? "De senaat neemt het noodbesluit aan" : "De senaat durft niet";
    } else if (law) {
      const big = p.office === "consul";
      title = r.won ? `${law.name} is aangenomen` : `${law.name} is verworpen`;
      if (r.won) {
        const f = big ? law.reward.faam : Math.max(1, law.reward.faam - 1);
        p.faam += f; p.factio = clamp(p.factio + law.reward.factio, -3, 3); p.laws.push(law.id);
        lines.push(`+${f} Faam.${law.reward.factio ? ` Je schuift ${law.reward.factio > 0 ? "richting de populares" : "richting de optimaten"}.` : ""}`);
        applyRel(w, law.reward.rel, lines);
        addVirtue(w, "dignitas", 1, lines);
        shiftPartyPublic(w, law.faction === "opt" ? { opt: 1, pop: -1 } : law.faction === "pop" ? { pop: 1, opt: -1 } : { eq: 1, opt: -1 }, lines);
        if (law.id === "imperium") { lines.push("Je krijgt een buitengewoon commando: na je consulaat ben je proconsul met legioenen."); w.flags.imperium = true; }
        news(w, `De senaat neemt jouw ${law.name} aan.`, "good");
      } else { applyRel(w, { [e.foe]: -1 }, lines); lines.push("Je wet sneuvelt. Volgend jaar kun je een andere proberen."); }
    }
  } else if (e.kind === "trial") {
    if (e.role === "tutorial") {
      w.leerweg = 2;
      title = r.won ? "Publius is vrijgesproken" : "Publius is veroordeeld";
      if (r.won) { p.faam += 1; lines.push("+1 Faam. Het forum praat over je."); } else { gainSkill(w, "spreken", 1, "Je leert van je nederlaag"); }
    } else if (e.role === "defend" && e.source.startsWith("bezit:")) {
      const [, , prov, slot] = e.source.split(":");
      const b = w.buildings.find((x) => x.prov === prov && x.slot === Number(slot));
      title = r.won ? "Je bezit is verdedigd" : "Het gebouw is verloren";
      if (r.won) { p.faam += 1; applyRel(w, { [e.who]: -1 }, lines); lines.push("+1 Faam. Het gebouw blijft van jou."); }
      else if (b) { takeBuilding(w, b, e.who); lines.push(`${charDef(e.who).short} zet zijn naam op ${buildDef(b.kind).name.toLowerCase()} in ${cityOf(b.prov)}. Je verliest de kaart en de relic.`); }
    } else if (e.role === "prosecute" && e.claim) {
      const [prov, slot] = e.claim.split(":");
      const b = w.buildings.find((x) => x.prov === prov && x.slot === Number(slot));
      title = r.won ? "Het gebouw is weer van jou" : "Je claim is afgewezen";
      if (r.won && b) { b.owner = "player"; p.faam += 1; applyRel(w, { [e.who]: -1 }, lines); lines.push(`+1 Faam. ${buildDef(b.kind).name} in ${cityOf(prov)} is weer van jou, met kaart en relic.`); news(w, `Je wint ${buildDef(b.kind).name.toLowerCase()} in ${cityOf(prov)} terug.`, "good", { prov }); }
      else { p.faam = Math.max(0, p.faam - 1); lines.push("−1 Faam. De rechter wijst je claim af."); }
    } else if (e.role === "prosecute") {
      const c = w.chars[e.who];
      title = r.won ? `${charDef(e.who).short} is veroordeeld` : `${charDef(e.who).short} is vrijgesproken`;
      if (r.won) {
        p.faam += 2; lines.push("+2 Faam.");
        if (c.power >= 8) { c.power -= 3; c.infamia = 0; lines.push(`${charDef(e.who).short} is te machtig om te verbannen, maar verliest veel invloed.`); }
        else { c.alive = false; c.fate = `Verbannen in ${w.year} v.Chr. na jouw aanklacht`; c.office = null; lines.push(`${charDef(e.who).short} gaat in ballingschap. Hij is uit het spel.`); news(w, `${charDef(e.who).short} wordt veroordeeld en verbannen.`, "good", { who: e.who }); }
        for (const o of CHARS) if (o.faction === charDef(e.who).faction && o.id !== e.who && w.chars[o.id].alive) applyRel(w, { [o.id]: -1 }, lines);
      } else { p.faam = Math.max(0, p.faam - 1); applyRel(w, { [e.who]: -2 }, lines); lines.push("−1 Faam."); addVirtue(w, "dignitas", -1, lines); }
    } else {
      title = r.won ? "Vrijgesproken" : "Veroordeeld";
      politicsTrial(w, e.source, r.won, lines);
      if (!r.won) addVirtue(w, "dignitas", -2, lines);
      if (r.won) { p.faam += 1; p.infamia = Math.max(0, p.infamia - 2); lines.push("+1 Faam, −2 Infamia: je naam is gezuiverd."); applyRel(w, { [e.who]: -1 }, lines); }
      else if (p.infamia >= 5) { exile(w, `Veroordeeld na een aanklacht van ${charDef(e.who).short}`); return; }
      else { p.faam = Math.max(0, p.faam - 3); p.office = null; p.loc = "latium"; lines.push("−3 Faam en je verliest je ambt."); }
    }
  } else if (e.kind === "battle") {
    // afgehandeld in resolveBattle
  }
  infamiaFromScandal(w, r.scandal, lines);
  w.lastResult = { title, lines, good: r.won };
}

function exile(w: World, why: string): boolean {
  const old = w.player.name;
  if (succeed(w, `${why}. In ballingschap in Massilia vanaf ${w.year} v.Chr.`, `ballingschap van ${old}: ${why.toLowerCase()}`)) {
    w.encounter = null; w.event = null; w.phase = "turn";
    return true;
  }
  w.player.alive = false;
  w.ending = { title: "In ballingschap", text: `${why}. Je brengt je laatste jaren door in Massilia, ver van Rome. Je brieven aan vrienden worden steeds korter.`, score: score(w) };
  w.phase = "end";
  w.encounter = null; w.event = null;
  return false;
}

export function armyStrength(w: World) {
  const p = w.player;
  return 3 + p.skills.krijg + (p.office === "proconsul" ? 2 : 0) + (friendIds(w).includes("pompeius") ? 1 : 0);
}
/** Hoe de krijgsraad afliep: `margin` is het verschil in stemmen tussen jouw plan en dat van de aarzelaars. */
export type BattleResult = { won: boolean; margin: number; scandal: number };
function resolveBattle(w: World, e: Extract<Encounter, { kind: "battle" }>, r: BattleResult) {
  const p = w.player;
  const won = r.won;
  const big = r.margin >= 20;   // een duidelijke meerderheid: het leger trekt als één man ten strijde
  const lines: string[] = [];
  if (won) {
    p.victories += 1;
    const faam = e.conquer ? 3 : e.source === "spartacus" ? 2 : 1;
    const loot = Math.round((e.conquer ? 70 : 30) * (big ? 1 : 0.6));
    p.faam += faam; p.denarii += loot;
    lines.push(`+${faam} Faam, +${loot} denarii buit.`);
    addVirtue(w, "gloria", e.conquer ? 2 : 1, lines);
    if (e.source === "spartacus") { w.deck.push("slavenoorlog"); lines.push("Kaart erbij: Veteraan van de slavenoorlog."); }
    if (e.conquer) { w.provs[e.prov].owner = "rome"; w.provs[e.prov].governor = "player"; p.conquests.push(e.prov); lines.push(`${provDef(e.prov).name} wordt een Romeinse provincie.`); news(w, `Je verovert ${provDef(e.prov).name}.`, "good", { prov: e.prov }); }
    if (e.source === "spartacus") applyRel(w, { crassus: 1 }, lines);
    lines.push(big ? "De krijgsraad stond achter je: een snelle, schone overwinning." : "De krijgsraad was verdeeld: een nipte overwinning met meer verliezen.");
    infamiaFromScandal(w, r.scandal, lines);
  } else {
    p.faam = Math.max(0, p.faam - 1);
    lines.push("−1 Faam. Je trekt je terug.");
    addVirtue(w, "gloria", -1, lines);
    lines.push("De legaten wilden niet. Je laat het plan varen en trekt je terug.");
    infamiaFromScandal(w, r.scandal, lines);
  }
  w.lastResult = { title: won ? `Overwinning op de ${e.enemy}` : `Nederlaag tegen de ${e.enemy}`, lines, good: won };
}

// ---------- gebouwen wisselen van eigenaar ----------
function takeBuilding(w: World, b: Building, who: string) {
  b.owner = who; w.lost = (w.lost ?? 0) + 1;
  news(w, `${charDef(who).short} neemt ${buildDef(b.kind).name.toLowerCase()} in ${cityOf(b.prov)} over. De kaart "${cardNameOf(BUILDING_GRANTS[b.kind].card)}" en de relic zijn niet meer van jou.`, "bad", { prov: b.prov });
}
const cardNameOf = (id: string) => cardName(id);
const buildFoes = (w: World) => CHARS.filter((c) => w.chars[c.id].alive && (w.chars[c.id].rel < 0 || w.chars[c.id].infamia > 2) && w.chars[c.id].power >= 3);
/** Een vijand eist een van je gebouwen op. De kans hangt af van zijn macht in die stad en van jouw Infamia. Geeft een wachtrij-id terug. */
function buildingClaim(w: World): string | null {
  const foes = buildFoes(w); if (!foes.length) return null;
  for (const b of myBuildings(w)) {
    const near = foes.filter((f) => w.chars[f.id].loc === b.prov);
    const risk = 0.05 + (near.length ? 0.2 : 0) + w.player.infamia * 0.02;
    if (rnd(w) > risk) continue;
    const f = near[0] ?? foes[Math.floor(rnd(w) * foes.length)];
    return `bezit:${f.id}:${b.prov}:${b.slot}`;
  }
  return null;
}
/** Elk jaar bouwt een vijand soms zelf op een vrij vakje. */
function buildingsYear(w: World) {
  const foes = buildFoes(w);
  if (foes.length && rnd(w) < 0.12) {
    const f = foes[Math.floor(rnd(w) * foes.length)];
    const loc = w.chars[f.id].loc;
    if (cityOf(loc) && provDef(loc).kind !== "vrij" && freeSlot(w, loc) >= 0) {
      const ok = BUILDS.filter((b) => !b.coast || PROV_INFO[loc]?.land === "kust");
      const k = ok[Math.floor(rnd(w) * ok.length)];
      w.buildings.push({ prov: loc, kind: k.id, slot: freeSlot(w, loc), owner: f.id });
      news(w, `${f.short} laat ${k.name.toLowerCase()} bouwen in ${cityOf(loc)}.`, "note", { prov: loc });
    }
  }
}

// ---------- einde van het jaar: de wereld leeft ----------
function endYear(w: World) {
  const p = w.player;
  // inkomsten
  const governing = Object.values(w.provs).some((pv) => pv.governor === "player");
  const income = 15 + (p.office ? 10 : 0) + (governing ? 15 : 0) + w.estates.reduce((a, e) => a + estateIncome(e), 0);
  p.denarii += income;
  // leefstijl
  p.xp += 1;
  if (p.xp >= 2) { p.xp = 0; gainSkill(w, p.lifestyle, 1, "Je leefstijl werpt vrucht af"); }
  buildingsYear(w);
  // Familie
  familyYear(w);
  // Facties en deugden
  politicsYear(w);
  // Je eigen sterfelijkheid
  const myAge = ageOf(p.born, w.year);
  const myRisk = myAge < 40 ? 0.002 : myAge < 48 ? 0.008 : 0.03;
  if (w.turn >= 3 && rnd(w) < myRisk) {
    const how = pick(w, ["Een koorts in de zomerhitte", "Een val van je paard op de Via Appia", "Een slepende ziekte"]);
    if (!succeed(w, `Stierf in ${w.year} v.Chr. ${how.toLowerCase()} werd hem fataal`, `${how} kost je vader het leven`)) {
      p.alive = false;
      w.ending = { title: "Het einde van je huis", text: `${how} wordt je fataal, ${myAge} jaar oud. Er is geen zoon om je naam voort te zetten.`, score: score(w) };
      w.phase = "end"; return;
    }
  }
  // Rivalen
  const yearsPassed = 3;
  for (const c of CHARS) {
    const s = w.chars[c.id];
    if (!s.alive) continue;
    const age = ageOf(c.born, w.year - yearsPassed);
    // dood
    let death = age > 60 ? 0.2 : age > 52 ? 0.08 : w.turn <= 2 ? 0 : 0.012;
    let cause = "sterft aan een koorts";
    if (c.id === "clodius" && w.year <= 55) { death += 0.25; cause = "wordt vermoord door de bendes van Milo op de Via Appia"; }
    if (c.id === "catilina" && w.flags.catilinaVerraden) { death = 0.9; cause = "sneuvelt bij Pistoria met zijn laatste getrouwen"; }
    if (c.id === "crassus" && s.office === "proconsul" && s.loc === "macedonia") { death += 0.35; cause = "sneuvelt bij Carrhae tegen de Parthen"; }
    if (rnd(w) < death) {
      s.alive = false; s.fate = `Stierf in ${w.year - 2} v.Chr.: ${cause}`; s.office = null;
      news(w, `${c.short} ${cause}.`, "note", { who: c.id });
      if (w.provs[s.loc]?.governor === c.id) w.provs[s.loc].governor = null;
      if (p.spouseOf === c.id) news(w, `Je schoonvader ${c.short} is dood. Het verbond met zijn familie verzwakt.`, "bad");
      continue;
    }
    // ambt afgelopen
    if (s.office && w.turn >= s.termEnd) {
      const old = s.office; s.office = null;
      if (w.provs[s.loc]?.governor === c.id) w.provs[s.loc].governor = null;
      s.loc = "latium";
      if (old === "praetor" || old === "consul") {
        const free = GOVERNABLE.filter((g) => !w.provs[g].governor && p.loc !== g);
        if (free.length) {
          const g = c.mil >= 4 ? (free.find((f) => (provDef(f).borders ?? []).some((b) => w.provs[b].owner === "vrij")) ?? pick(w, free)) : pick(w, free);
          s.office = old === "consul" ? "proconsul" : "propraetor"; s.termEnd = w.turn + (old === "consul" ? 2 : 1); s.loc = g; w.provs[g].governor = c.id;
          news(w, `${c.short} vertrekt als ${OFFICE_LABEL[s.office]} naar ${provDef(g).name}.`, "note", { who: c.id, prov: g });
        }
      }
    }
    // nieuwe ambten
    if (!s.office && rnd(w) < c.ambition * 0.55) {
      const next: Office | null = !s.was.includes("quaestor") ? "quaestor" : !s.was.includes("praetor") ? "praetor" : !s.was.includes("consul") || rnd(w) < 0.25 ? "consul" : null;
      const minAge: Record<string, number> = { quaestor: 28, praetor: 36, consul: 40 };
      if (next && age >= minAge[next] && !(p.office === next)) { takeOffice(w, c.id, next); news(w, `${c.short} wordt gekozen tot ${OFFICE_LABEL[next]}.`, "note", { who: c.id }); }
    }
    // veroveringen
    if (s.office === "proconsul" && c.mil >= 3) {
      const targets = (provDef(s.loc).borders ?? []).filter((b) => w.provs[b].owner === "vrij");
      if (targets.length && rnd(w) < 0.18 * c.mil) {
        const t = pick(w, targets);
        w.provs[t].owner = "rome"; w.provs[t].governor = c.id; s.power = clamp(s.power + 3, 0, 12);
        news(w, `${c.short} verovert ${provDef(t).name}! Rome jubelt; de senaat maakt zich zorgen.`, "bad", { who: c.id, prov: t });
      }
    }
    // macht en schandaal
    s.power = clamp(s.power + (s.office ? 0.5 : -0.3), 0, 12);
    if (["catilina", "clodius", "crassus", "caesar"].includes(c.id) && rnd(w) < 0.4) s.infamia = clamp(s.infamia + 1, 0, 5);
    // relaties drijven met de factie mee
    if (c.faction === "opt" && p.factio >= 2 && rnd(w) < 0.4) s.rel = clamp(s.rel - 1, -3, 3);
    if (c.faction === "pop" && p.factio <= -2 && rnd(w) < 0.4) s.rel = clamp(s.rel - 1, -3, 3);
  }
  // spanning in de Republiek
  const strong = CHARS.filter((c) => w.chars[c.id].alive && w.chars[c.id].power >= 8).length + (playerPower(w) >= 9 ? 1 : 0);
  w.tension = clamp(w.tension + strong + (w.flags.triumviraat ? 1 : 0), 0, 12);
  // Crassus naar het oosten?
  const cr = w.chars.crassus;
  if (cr.alive && cr.was.includes("consul") && w.year <= 57 && !cr.office && rnd(w) < 0.5) {
    cr.office = "proconsul"; cr.loc = "macedonia"; cr.termEnd = w.turn + 2; w.provs.macedonia.governor = "crassus";
    news(w, "Crassus vertrekt met zeven legioenen naar het oosten om de Parthen te verslaan.", "note", { who: "crassus", prov: "macedonia" });
  }
}

export function score(w: World) {
  const p = w.player;
  const off = p.was.includes("consul") ? 6 : p.was.includes("praetor") ? 3 : p.was.includes("quaestor") ? 1 : 0;
  return p.faam * 2 + off * 3 + p.laws.length * 3 + p.conquests.length * 4 + p.victories * 2 - p.infamia * 2 + dynastyScore(w) + myBuildings(w).length * 2 + w.estates.length + politicsScore(w);
}

// ---------- de crisis van 49 ----------
export function strongestRival(w: World) {
  const live = CHARS.filter((c) => w.chars[c.id].alive);
  live.sort((a, b) => w.chars[b.id].power + b.mil * 0.3 - (w.chars[a.id].power + a.mil * 0.3));
  return live[0]?.id ?? null;
}

function finale(w: World) {
  w.year = 49;
  const top = strongestRival(w);
  const mine = playerPower(w);
  const rivalP = top ? w.chars[top].power : 0;
  const hasArmy = w.player.office === "proconsul" || w.player.victories >= 2;
  if (hasArmy && mine >= rivalP) {
    w.event = { id: "rubicon", who: top ?? undefined, title: "De Rubicon", text: `49 v.Chr. Je staat met je legioenen aan de Rubicon, de grens van Italië. De senaat eist dat je je commando neerlegt, anders word je tot vijand van de staat verklaard.${top ? ` ${charDef(top).short} staat klaar om Rome tegen je te verdedigen.` : ""}`,
      choices: [
        { id: "oversteken", label: "Steek de Rubicon over", detail: "Burgeroorlog. Een beslissende veldslag om Rome." },
        { id: "neerleggen", label: "Leg je commando neer", detail: "Je keert als burger terug. Je vijanden klagen je zeker aan." },
      ] };
  } else if (top) {
    w.event = { id: "scu", who: top, title: "Senatus consultum ultimum", text: `49 v.Chr. ${charDef(top).short} is machtiger dan de Republiek kan verdragen. Cato en de consuls willen het uiterste noodbesluit: hem tot vijand van de staat verklaren. Aan wiens kant sta jij?`,
      choices: [
        { id: "senaat", label: "Spreek voor het noodbesluit", detail: `Een laatste senaatszitting, tegen de vrienden van ${charDef(top).short}.` },
        { id: "rivaal", label: `Kies de kant van ${charDef(top).short}`, detail: w.chars[top].rel >= 1 ? "Hij is je vriend; hij zal je belonen." : "Hij vertrouwt je niet. Een gok." },
      ] };
  } else {
    w.ending = { title: "Een rustige oude dag", text: "Alle grote mannen van je generatie zijn dood of verbannen. De Republiek leeft voort, voorlopig.", score: score(w) };
    w.phase = "end"; return;
  }
  w.phase = "event";
}

function endingFor(w: World, id: string, won: boolean) {
  const p = w.player;
  const top = strongestRival(w);
  const tn = top ? charDef(top).short : "je rivaal";
  let title = "", text = "";
  if (id === "oversteken") {
    title = won ? "Dictator van Rome" : "Gevallen bij de Rubicon";
    text = won ? `Je legioenen verslaan ${tn}. De senaat benoemt je tot dictator. Of je de Republiek redt of begraaft, zullen anderen beslissen.` : `Je leger wordt verslagen. ${tn} laat je naam van elk monument beitelen.`;
  } else if (id === "neerleggen") {
    title = won ? "Pater patriae" : "Verbannen";
    text = won ? "Je legt je commando neer, wint het proces en wordt geëerd als vader des vaderlands. Rome heeft nog één echte republikein." : "Je vijanden winnen het proces. Je vertrekt in ballingschap naar Massilia.";
  } else if (id === "senaat") {
    title = won ? "Verdediger van de Republiek" : "Een verloren zaak";
    text = won ? `De senaat verklaart ${tn} tot vijand van de staat, en jij leidt het verzet. Je naam staat naast die van Cato.` : `De senaat aarzelt. ${tn} trekt Rome binnen. Je vlucht naar Griekenland.`;
  } else if (id === "rivaal") {
    title = won ? `Vriend van ${tn}` : "Verraden";
    text = won ? `${tn} neemt de macht en vergeet zijn vrienden niet. Je wordt consul onder zijn bewind.` : `${tn} wint, maar wantrouwt je. Je wordt aan de kant gezet.`;
  }
  w.ending = { title, text, score: score(w) + (won ? 10 : 0) };
  w.phase = "end";
  void p;
}

// ---------- reducer ----------
export type WAction =
  | { t: "SELECT"; prov: string }
  | { t: "ACT"; id: string; target?: string; choice?: string }
  | { t: "EVENT"; choice: string }
  | { t: "RESOLVE"; r: EncResult }
  | { t: "REWARD"; offer?: number | null; card?: string | null; edit?: RewardEdit }
  | { t: "BATTLE"; r: BattleResult }
  | { t: "CHOOSE_PROVINCE"; prov: string }
  | { t: "DISMISS" }
  | { t: "ACK" }
  | { t: "END_TURN" };

export function wreduce(prev: World, a: WAction): World {
  const w: World = structuredClone(prev);
  ensurePolitics(w);
  const p = w.player;
  switch (a.t) {
    case "SELECT": w.selected = a.prov; return w;
    case "DISMISS": w.lastResult = null; return w;
    case "ACK": w.succession = null; return w;
    case "CHOOSE_PROVINCE": {
      if (w.phase !== "province" || w.reward) return prev;
      const off: Office = w.flags.proFromConsul ? "proconsul" : "propraetor";
      p.office = off; p.termEnd = w.turn + (off === "proconsul" ? 1 : 0); if (!p.was.includes(off)) p.was.push(off);
      if (w.provs[p.loc]?.governor === "player") w.provs[p.loc].governor = null;
      p.loc = a.prov; w.provs[a.prov].governor = "player"; w.selected = a.prov;
      news(w, `Je vertrekt als ${OFFICE_LABEL[off]} naar ${provDef(a.prov).name}.`, "good", { prov: a.prov });
      nextEvent(w);
      return w;
    }
    case "EVENT": {
      const ev = w.event; if (!ev || w.phase !== "event" || w.reward) return prev;
      const ch = ev.choices.find((c) => c.id === a.choice); if (!ch || ch.disabled) return prev;
      const lines: string[] = [];
      const rel = (r: Record<string, number>) => applyRel(w, r, lines);
      let enc: Encounter | null = null;
      if (/^(opvoeding|aanzoek|adoptie)/.test(ev.id)) {
        familyChoice(w, ev.id, a.choice, lines);
        w.event = null;
        if (lines.length) w.lastResult = { title: ev.title, lines, good: true };
        nextEvent(w); return w;
      }
      const pc = politicsChoice(w, ev, a.choice, lines);
      if (pc === "exile") { if (exile(w, "Gevlucht naar het leger van Catilina")) nextEvent(w); return w; }
      if (pc) enc = pc;
      if (ev.id.startsWith("bezit:")) {
        if (a.choice === "verdedig") enc = { kind: "trial", role: "defend", who: ev.who!, source: ev.id };
        else { const [, , prov, slot] = ev.id.split(":"); const b = w.buildings.find((x) => x.prov === prov && x.slot === Number(slot)); if (b) takeBuilding(w, b, ev.who!); w.event = null; nextEvent(w); return w; }
      }
      if (ev.id.startsWith("aanklacht:")) {
        if (a.choice === "verdedig") enc = { kind: "trial", role: "defend", who: ev.who!, source: ev.id };
        else { if (exile(w, "Gevlucht voor een proces")) nextEvent(w); return w; }
      }
      switch (ev.id) {
        case "pleidooi": if (a.choice === "ja") enc = { kind: "trial", role: "tutorial", who: "publius", source: "pleidooi" }; break;
        case "spartacus":
          if (a.choice === "legaat") enc = { kind: "battle", prov: "campania", enemy: "slaven van Spartacus", str: 6, source: "spartacus", conquer: false };
          else if (a.choice === "crassus") { rel({ crassus: 1 }); w.chars.crassus.power += 2; lines.push("Crassus verslaat Spartacus. Zesduizend kruizen langs de Via Appia."); }
          else { p.denarii += 20; p.faam = Math.max(0, p.faam - 1); lines.push("+20 denarii, −1 Faam."); }
          break;
        case "piraten":
          if (a.choice === "steun") enc = { kind: "senate", law: "gabinia", foe: "cato", source: "piraten" };
          else if (a.choice === "tegen") rel({ cato: 1, pompeius: -2 });
          break;
        case "catilina":
          if (a.choice === "mee") { p.infamia += 2; p.denarii += 60; p.factio = clamp(p.factio + 1, -3, 3); w.flags.samenzweerder = true; rel({ catilina: 2, cicero: -1 }); lines.push("+2 Infamia, +60 denarii."); }
          else if (a.choice === "verraad") { rel({ cicero: 2, catilina: -3 }); p.faam += 1; w.flags.catilinaVerraden = true; lines.push("+1 Faam. Cicero ontmaskert de samenzwering in de senaat."); }
          break;
        case "graan":
          if (a.choice === "deel") { p.denarii -= 40; p.faam += 1; p.factio = clamp(p.factio + 1, -3, 3); lines.push("+1 Faam."); addVirtue(w, "pietas", 1, lines); shiftPartyPublic(w, { pop: 1 }, lines); }
          else { p.faam = Math.max(0, p.faam - 1); p.factio = clamp(p.factio - 1, -3, 3); lines.push("−1 Faam."); }
          break;
        case "huwelijk":
          if (a.choice !== "nee" && !p.spouse) { marry(w, a.choice, lines); addVirtue(w, "pietas", 1, lines); promiseOnMarriage(w); }
          break;
        case "filosoof":
          if (a.choice === "ja") { p.denarii -= 25; gainSkill(w, p.lifestyle, 1, "Studie"); gainSkill(w, "spreken", 1, "Retorica"); }
          break;
        case "bonadea":
          if (a.choice === "getuig") { rel({ clodius: -3, cato: 1 }); p.faam += 1; lines.push("+1 Faam."); addVirtue(w, "pietas", 1, lines); } else rel({ clodius: 1, cato: -1 });
          break;
        case "triumviraat":
          if (a.choice === "ja") {
            rel({ pompeius: 2, crassus: 2, caesar: 2, cato: -3 }); w.flags.triumviraat = true; w.tension += 1;
            makePromise(w, "driemanschap", "caesar", "je stemt vóór de landwet van Caesar", 3, { vote: "julia" });
            lines.push("Caesar rekent erop dat je straks vóór zijn landwet stemt.");
          }
          else rel({ cato: 1, caesar: -1 });
          break;
        case "clodiusbendes":
          if (a.choice === "milo") { p.denarii -= 30; p.infamia += 1; rel({ clodius: -2 }); if (rnd(w) < 0.5 && w.chars.clodius.alive) { w.chars.clodius.alive = false; w.chars.clodius.fate = `Vermoord door de bendes van Milo in ${w.year} v.Chr.`; lines.push("Clodius wordt op de Via Appia gedood in een gevecht met Milo's mannen."); news(w, "Clodius is dood, vermoord door de mannen van Milo.", "note", { who: "clodius" }); } }
          else if (a.choice === "deal") rel({ clodius: 2, cato: -1 });
          else { p.faam = Math.max(0, p.faam - 1); lines.push("−1 Faam."); }
          break;
        case "gallie":
          if (a.choice === "slag") enc = { kind: "battle", prov: "helvetii", enemy: "Helvetiërs", str: 7, source: "gallie", conquer: true };
          else { p.faam = Math.max(0, p.faam - 1); lines.push("−1 Faam."); }
          break;
        case "schulden":
          if (a.choice === "crassus") { p.denarii += 60; rel({ crassus: 1 }); w.flags.schuldCrassus = true; lines.push("+60 denarii. Over zes jaar wil Crassus 80 terug."); makePromise(w, "lening", "crassus", "80 denarii terugbetalen", 2, { amount: 80 }); }
          else { p.denarii += 40; p.faam = Math.max(0, p.faam - 1); lines.push("+40 denarii, −1 Faam."); }
          break;
        case "rubicon":
          if (a.choice === "oversteken") enc = { kind: "battle", prov: "latium", enemy: strongestRival(w) ? `legioenen van ${charDef(strongestRival(w)!).short}` : "legioenen van de senaat", str: 8 + Math.round((strongestRival(w) ? w.chars[strongestRival(w)!].power : 4) / 3), source: "rubicon", conquer: false };
          else enc = { kind: "trial", role: "defend", who: alive(w, "cato") ? "cato" : strongestRival(w) ?? "cicero", source: "neerleggen" };
          break;
        case "scu": {
          const top = ev.who!;
          if (a.choice === "senaat") enc = { kind: "senate", law: "scu", foe: top, source: "senaat" };
          else {
            // Wie in 51 al voor deze man koos, wordt niet verraden
            const sided = (top === "caesar" && !!w.flags.kantCaesar) || (top === "pompeius" && !!w.flags.kantSenaat);
            endingFor(w, "rivaal", sided || w.chars[top].rel >= 1 || rnd(w) < 0.35); return w;
          }
          break;
        }
      }
      w.event = null;
      if (lines.length) w.lastResult = { title: ev.title, lines, good: true };
      if (enc) { w.encounter = enc; w.phase = enc.kind === "battle" ? "encounter" : "encounter"; }
      else nextEvent(w);
      return w;
    }
    case "ACT": {
      if (w.phase !== "turn" || w.actions <= 0 || w.reward) return prev;
      const at = inProloog(w) ? p.loc : ["govern", "campaign", "bandits", "estate", "patron", "build", "athens"].includes(a.id) ? p.loc : a.id === "network" || a.id === "study" ? w.selected : a.id === "travel" ? a.target ?? "" : "latium";
      if (!w.provs[at]) return prev;
      const list = actionsFor(w, at);
      const def = list.find((x) => x.id === a.id && (!x.target || x.target === a.target));
      if (!def || def.disabled) return prev;
      w.used[a.id] = (w.used[a.id] ?? 0) + 1;
      const lines: string[] = [];
      switch (a.id) {
        case "c1": w.encounter = { kind: "trial", role: "demo", who: "publius", source: "act" }; w.phase = "encounter"; break;
        case "c2les": {
          w.flags.c2les = true;
          let got = gainSkill(w, p.lifestyle, 1, "Je leert van je leraar");
          if (!got) { got = "exemplum"; ownDeck(w).push(got); }
          lines.push(`Nieuwe kaart voor je stapel: ${CARDS[got].name}. In de zaal: ${effectText(CARDS[got], "zaal")}`); break;
        }
        case "c2zaak": case "c3raad": case "c5proces": case "c6zaak":
          w.encounter = { kind: "trial", role: "tutorial", who: "publius", source: "act", claim: a.id === "c2zaak" ? "c2" : a.id === "c3raad" ? "c3" : a.id === "c5proces" ? "c5" : "c6" };
          w.phase = "encounter"; break;
        case "c4reis": p.loc = capitalOf(w); w.selected = p.loc; lines.push(`Je reist naar ${capName(w)}.`); break;
        case "c4eerlijk": p.denarii -= 30; p.faam += 1; w.chapter = 5; lines.push(`+1 Faam. Een eerlijk man uit ${capName(w)} wordt je beschermheer.`, `Volgende stap: ${CHAPTER_GOAL[5](w).title}.`); break;
        case "c4gunst": p.infamia += 1; ownDeck(w).push("dossier"); w.chapter = 5; lines.push("+1 Infamia. Je beschermheer helpt je, maar hij vraagt iets terug. Kaart erbij: Dossier (met wandelgangkant).", `Volgende stap: ${CHAPTER_GOAL[5](w).title}.`); break;
        case "c6reis": p.loc = "latium"; w.selected = "latium"; lines.push("Je reist naar Rome."); break;
        case "leraar": {
          w.encounter = { kind: "trial", role: "demo", who: "publius", source: "act" };
          w.phase = "encounter"; break;
        }
        case "eerstezaak": {
          w.encounter = { kind: "trial", role: "tutorial", who: "publius", source: "act" };
          w.phase = "encounter"; break;
        }
        case "election": {
          const off = nextOffice(w)!;
          w.encounter = { kind: "election", office: off, foe: rivalFor(w, off), source: "act" };
          w.phase = "encounter"; break;
        }
        case "law": {
          const lawId = a.choice ?? LAWS.find((l) => !p.laws.includes(l.id))!.id;
          if (p.laws.includes(lawId)) return prev;
          const law = LAWS.find((l) => l.id === lawId)!;
          const foe = law.faction === "opt" ? (alive(w, "clodius") ? "clodius" : alive(w, "caesar") ? "caesar" : "catilina") : alive(w, "cato") ? "cato" : alive(w, "cicero") ? "cicero" : "pompeius";
          w.encounter = { kind: "senate", law: lawId, foe: alive(w, foe) ? foe : strongestRival(w) ?? "cato", source: "act" };
          w.phase = "encounter"; break;
        }
        case "prosecute": {
          const who = a.target && canProsecute(w, a.target) ? a.target : CHARS.find((c) => canProsecute(w, c.id))!.id;
          w.encounter = { kind: "trial", role: "prosecute", who, source: "act" };
          w.phase = "encounter"; break;
        }
        case "games": p.denarii -= 40; p.faam += 1; p.factio = clamp(p.factio + 1, -3, 3); lines.push("+1 Faam. Het volk juicht je toe in het Circus Maximus."); addVirtue(w, "gloria", 1, lines); break;
        case "network": {
          const who = a.target;
          if (!who || !w.chars[who]?.alive) return prev;
          p.denarii -= 15; applyRel(w, { [who]: 1 }, lines);
          if (!lines.length) lines.push(`${charDef(who).short} is al je beste vriend.`);
          break;
        }
        case "study": gainSkill(w, p.lifestyle, 1, "Studie"); lines.push("Je stapel groeit met een kaart."); break;
        case "travel": {
          const t = a.target!, sea = overSea(p.loc, t);
          p.loc = t; w.selected = t;
          lines.push(`Je reist naar ${t === "latium" ? "Rome" : provDef(t).name}.`);
          if (sea && rnd(w) < (w.flags.gabinia ? 0.05 : 0.18)) { p.denarii -= 20; lines.push("Onderweg kapen piraten je schip. Je losgeld: 20 denarii."); }
          break;
        }
        case "estate": p.denarii -= ESTATE_COST; w.estates.push(p.loc); lines.push(`Je koopt een villa in ${provDef(p.loc).name}. Vanaf nu +${estateIncome(p.loc)} denarii per beurt.`); news(w, `Je koopt een landgoed in ${provDef(p.loc).name}.`, "good", { prov: p.loc }); break;
        case "patron": p.denarii -= 30; w.patron.push(p.loc); p.faam += 1; lines.push(`${cityOf(p.loc)} kiest je tot patronus. +1 Faam.`); news(w, `${cityOf(p.loc)} kiest je tot beschermheer.`, "good", { prov: p.loc }); break;
        case "build": {
          const [what, slotStr] = String(a.choice ?? "").split(":");
          const here = buildingsIn(w, p.loc);
          // Terugkopen van een plek die een rivaal heeft overgenomen: 1,5 keer de prijs
          if (what === "reclaim") {
            const bl = here.find((x) => x.slot === Number(slotStr) && x.owner !== "player");
            if (!bl) return prev;
            w.encounter = { kind: "trial", role: "prosecute", who: bl.owner, source: "act", claim: `${bl.prov}:${bl.slot}` };
            w.phase = "encounter"; break;
          }
          const b = BUILDS.find((x) => x.id === what);
          const slot = slotStr === undefined ? freeSlot(w, p.loc) : Number(slotStr);
          if (!b || p.denarii < b.cost || slot < 0 || slot >= GRID || here.some((x) => x.slot === slot)) return prev;
          if (here.some((x) => x.kind === b.id && x.owner === "player")) return prev;
          if (b.coast && PROV_INFO[p.loc]?.land !== "kust") return prev;
          p.denarii -= b.cost; p.faam += b.faam; w.buildings.push({ prov: p.loc, kind: b.id, slot, owner: "player" });
          if (b.id === "theater") p.factio = clamp(p.factio + 1, -3, 3);
          addVirtue(w, b.id === "tempel" ? "pietas" : b.id === "aquaduct" || b.id === "basiliek" ? "dignitas" : "gloria", 1, lines);
          lines.push(`${b.name} in ${cityOf(p.loc)} draagt voortaan jouw naam. +${b.faam} Faam. Nieuwe kaart in je stapel: ${cardName(BUILDING_GRANTS[b.id].card)}.`); news(w, `Je zet ${b.name.toLowerCase()} neer in ${cityOf(p.loc)}.`, "good", { prov: p.loc });
          break;
        }
        case "athens": { const sk = (SKILLS.find((x) => x.id === a.choice)?.id ?? "spreken") as Skill; p.denarii -= 25; gainSkill(w, sk, 1, "Athene"); lines.push("Je studeert bij de filosofen van de Academie."); break; }
        case "marry": {
          if (p.spouse) return prev;
          const id = a.choice === "ridder" ? null : a.choice ?? null;
          if (id && !brideOptions(w).some((c) => c.id === id)) return prev;
          marry(w, id, lines); addVirtue(w, "pietas", 1, lines); promiseOnMarriage(w); break;
        }
        case "govern":
          if (a.choice === "uitpersen") { p.denarii += 70; p.infamia += 1; lines.push("+70 denarii, +1 Infamia. De provincialen vervloeken je naam."); addVirtue(w, "dignitas", -1, lines); shiftPartyPublic(w, { eq: 1 }, lines); }
          else { p.denarii += 25; p.faam += 1; lines.push("+25 denarii, +1 Faam. Je wordt geprezen om je rechtvaardigheid."); }
          break;
        case "campaign": {
          const t = a.target!; const d = provDef(t);
          w.encounter = { kind: "battle", prov: t, enemy: d.enemy!, str: d.enemyStr!, source: "campaign", conquer: true };
          w.phase = "encounter"; break;
        }
        case "bandits":
          w.encounter = { kind: "battle", prov: p.loc, enemy: "rovers en piraten", str: 4, source: "bandits", conquer: false };
          w.phase = "encounter"; break;
      }
      if (w.phase !== "encounter") { if (!inProloog(prev)) w.actions -= 1; if (lines.length) w.lastResult = { title: def.label, lines, good: true }; }
      return w;
    }
    case "RESOLVE": {
      const e = w.encounter; if (!e || e.kind === "battle") return prev;
      w.encounter = null;
      if (e.kind === "trial" && e.role === "demo") {
        // Je leraar speelde, jij keek: geen beloning, wel de volgende stap
        if (inProloog(w)) {
          w.chapter = 2;
          w.lastResult = { title: "Je leraar heeft gesproken", lines: [`${TEACHER} legt uit: eerst een Opening, dan een Argument bij een groep waarvan het belang past, dan een Slot voor het applaus.`, `Volgende stap: ${CHAPTER_GOAL[2](w).title}.`], good: true };
          w.phase = "turn"; return w;
        }
        w.leerweg = 1;
        w.lastResult = { title: "Je leraar heeft gesproken", lines: [`${LEERWEG_LERAAR} legt uit: eerst een Opening, dan een Argument bij een groep waarvan het belang past, dan een Slot voor het applaus. Let op wat de tegenstander van plan is.`, "Nu mag je zelf een zaak verdedigen."], good: true };
        news(w, `Je liep mee met ${LEERWEG_LERAAR} naar het Forum en zag hoe hij een zaak won.`, "note");
        w.phase = "turn"; // de lessen van je leraar kosten geen actie
        return w;
      }
      if (e.source === "neerleggen" || e.source === "senaat") { endingFor(w, e.source, a.r.won); return w; }
      const proTag = inProloog(w) && e.kind === "trial" && e.role === "tutorial" ? e.claim ?? "c2" : null;
      resolveEncounter(w, e, a.r);
      if (w.phase === "end") return w;
      if (proTag) chapterAfter(w, proTag, a.r.won);
      if (a.r.won && w.player.alive && proTag !== "c2") {
        // De beloning: de uitkomst verhuist naar het keuzescherm
        const lr = w.lastResult;
        const offers = rewardOffers(e.kind, deckOf(w), relicsOf(w), () => rnd(w));
        // In de proloog bouw je je stapel sneller op: de plannen uit stap 3 en 5 leveren drie kaarten
        if (proTag === "c5") {
          // Je eerder gekozen plan wordt eerst aangeboden, met drie kaarten
          const d0 = deckOf(w);
          const best = [...PLAN_IDS].sort((x, y) => planCount(d0, y) - planCount(d0, x))[0];
          if (planCount(d0, best) >= 2) {
            const own = PLAN_CARDS[best].filter((id) => !d0.includes(id)).slice(0, 3);
            const i = offers.findIndex((o) => o.plan === best);
            const o2 = { plan: best, cards: own } as Offer;
            if (i >= 0) offers.splice(i, 1);
            offers.unshift(o2); if (offers.length > 3) offers.length = 3;
          }
        }
        if (proTag === "c3" || proTag === "c5") for (const o of offers) {
          const extra = o.cards.length === 2 ? PLAN_CARDS[o.plan].find((id) => !deckOf(w).includes(id) && !o.cards.includes(id)) : undefined;
          if (extra) o.cards.push(extra);
        }
        w.reward = { kind: e.kind, offers, title: lr?.title ?? "Gewonnen", lines: lr?.lines ?? [] };
        w.lastResult = null;
      }
      if (e.source === "act") { if (!(e.kind === "trial" && e.role === "tutorial")) w.actions -= 1; w.phase = "turn"; }
      else nextEvent(w);
      return w;
    }
    case "REWARD": {
      const rw = w.reward; if (!rw) return prev;
      const deck = ownDeck(w);
      let removed: string | null = null;
      let got: string[] = [];
      if (a.offer != null) {
        const o = rw.offers[a.offer]; if (!o) return prev;
        deck.push(...o.cards); got = o.cards;
        if (o.relic) { (w.relics ??= []).push(o.relic); news(w, `Nieuwe relic: ${RELICS[o.relic].name}. ${RELICS[o.relic].text}`, "good"); }
      }
      if (a.edit) {
        const id = deck[a.edit.index];
        if (id == null) return prev;
        if (a.edit.op === "upgrade") { if (!canUpgrade(id) || w.player.denarii < UPGRADE_COST) return prev; w.player.denarii -= UPGRADE_COST; deck[a.edit.index] = id + "+"; }
        else { if (deck.length <= MIN_DECK) return prev; removed = deck.splice(a.edit.index, 1)[0]; }
      }
      const bits: string[] = [];
      if (got.length) bits.push(`nieuwe kaarten: ${got.map((c) => CARDS[c].name).join(", ")}`);
      if (a.edit?.op === "upgrade") bits.push(`verbeterd: ${CARDS[deck[a.edit.index]].name}`);
      if (a.edit?.op === "remove") bits.push(`geschrapt: ${CARDS[removed!].name}`);
      if (bits.length) news(w, `Je stapel: ${bits.join(", ")}.`, "good");
      w.reward = null;
      return w;
    }
    case "BATTLE": {
      const e = w.encounter; if (!e || e.kind !== "battle") return prev;
      w.encounter = null;
      resolveBattle(w, e, a.r);
      if (e.source === "rubicon") { endingFor(w, "oversteken", w.lastResult!.good); return w; }
      if (a.r.won && w.player.alive) {
        // Ook een gewonnen krijgsraad levert een keuze voor je stapel op
        const lr = w.lastResult;
        w.reward = { kind: "battle", offers: rewardOffers("battle", deckOf(w), relicsOf(w), () => rnd(w)), title: lr?.title ?? "Gewonnen", lines: lr?.lines ?? [] };
        w.lastResult = null;
      }
      if (e.source === "campaign" || e.source === "bandits") { w.actions -= 1; w.phase = "turn"; }
      else nextEvent(w);
      return w;
    }
    case "END_TURN": {
      if (w.phase !== "turn" || w.reward || inProloog(w)) return prev;
      endYear(w);
      if ((w.phase as World["phase"]) === "end") return w;
      w.turn += 1;
      if (w.turn > TURNS) { finale(w); return w; }
      w.year = yearOf(w.turn);
      news(w, `${w.year} v.Chr.`, "note");
      startTurn(w);
      return w;
    }
  }
}

export const LIFESTYLES: { id: Skill; name: string; text: string }[] = [
  { id: "spreken", name: "Redenaar", text: "Je oefent elke dag op het forum. Je toespraken worden onweerstaanbaar." },
  { id: "recht", name: "Jurist", text: "Je kent elke wet en elk precedent. De oude families vertrouwen je." },
  { id: "handel", name: "Zakenman", text: "Huizen, schepen, leningen. Geld opent alle deuren." },
  { id: "krijg", name: "Krijgsman", text: "Je traint met de legioenen. Op het slagveld ben je op je plek." },
  { id: "faam", name: "Volksheld", text: "Je bent overal te zien. Rome kent je gezicht." },
  { id: "sluw", name: "Intrigant", text: "Je weet altijd net iets meer dan de ander." },
];
