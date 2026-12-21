// Zet een moment uit de campagne om in een speelbare zitting (senaat, proces of verkiezing).
import { PREP_POOL, START_GROUPS, TRIAL, type Venue, type Group, type Power, type Scenario, type Setup } from "../zitting/logic";
import { trialSetup } from "../zitting/proloog";
import { CHARS, LAWS, armyStrength, OFFICE_LABEL, charDef, provDef, deckOf, relicsOf, myBuildings, friendIds, enemyIds, inProloog, HOMES, TEACHER, tries, type Encounter, type World } from "./world";
import { partyLean, politicsSenate } from "./politics";

const foeTitle = (id: string) => {
  const f = charDef(id).faction;
  return f === "opt" ? "Toespraak over de voorouders" : f === "pop" ? "Beroep op het volk" : "Herinnering aan zijn overwinningen";
};
const clampL = (n: number) => Math.max(-5, Math.min(5, n));

function mod(groups: Group[], m: Record<string, number>) {
  for (const g of groups) if (m[g.id]) g.lean = clampL(g.lean + m[g.id]);
}

function friendLean(w: World, groups: Group[]) {
  for (const f of friendIds(w)) { const g = charDef(f).group; if (g) mod(groups, { [g]: 2 }); }
  for (const f of enemyIds(w)) { const g = charDef(f).group; if (g) mod(groups, { [g]: -1 }); }
}


/** Zaken in de proloog spelen in je eigen stadje, met lokale namen. Rome en Publius komen pas in stap 6. */
function localScenario(w: World, tag: string): (Partial<Omit<Scenario, "groups">> & { groups: (sc: Scenario) => Group[] }) | null {
  const town = w.home?.town ?? "je stad";
  const cap = provDef(HOMES.find((h) => h.prov === w.home?.prov)?.capital ?? "umbria").city?.name ?? "de hoofdstad";
  const groups = (names: [string, string][]) => (sc: Scenario) => sc.groups.map((g, i) => ({ ...g, name: names[i][0], who: names[i][1] }));
  const raad = groups([["Raadsleden", "Oudere notabelen van het stadje, hechten aan de oude gebruiken"], ["Handelaren", "Kooplieden op de markt, denken aan de handel"], ["Boeren", "Landeigenaren uit de omgeving, willen rust en orde"]]);
  const hof = groups([["Rechters", "Plaatselijke rechters, hechten aan de oude gebruiken"], ["Handelaren", "Kooplieden die als gezworenen dienen"], ["Burgers", "Brave burgers die orde willen"]]);
  switch (tag) {
    case "c1": return { venue: "markt" as const, title: "Het grensgeschil", place: `Markt van ${town}, 75 v.Chr. · Je oom twist met zijn buurman over een grenssteen`, intro: `Je oom Gaius ligt overhoop met zijn buurman Titus Vettius over de grens tussen hun akkers. Het stadsbestuur van ${town} luistert. ${TEACHER} spreekt voor je oom, jij kijkt mee.`, foe: "Titus Vettius", foeFull: "Titus Vettius, de buurman", foeTitle: "Aanspraak op de grens", yes: "Voor je oom", no: "Voor de buurman", winText: "De grens blijft zoals je oom wil", loseText: "De buurman krijgt zijn zin", groups: raad };
    case "c2": return { venue: "basilica" as const, title: "Je buurman voor de rechter", place: `Rechtbank van ${town}, 75 v.Chr. · Je buurman staat terecht`, intro: `Je buurman wordt beschuldigd van het verplaatsen van een grenssteen. Marcus Gellius klaagt hem aan. Jij verdedigt hem, met tips onderweg.`, foe: "Marcus Gellius", foeFull: "Marcus Gellius (aanklager)", foeTitle: "Aanklacht", winText: "Je buurman is vrijgesproken", loseText: "Je buurman is veroordeeld", groups: hof };
    case "c3": return { venue: "raadhuis" as const, title: `De gemeenteraad van ${town}`, place: `Raadhuis van ${town}, 75 v.Chr. · De raad stemt over jouw voorstel`, intro: `Je wilt in de raad van ${town}. Lucius Tettius, een zittend raadslid, verzet zich tegen je voorstel.`, foe: "Lucius Tettius", foeFull: "Lucius Tettius (raadslid)", foeTitle: "Tegenvoorstel", yes: "Voor jouw voorstel", no: "Tegen", winText: "De raad volgt jou", loseText: "De raad volgt Tettius", groups: raad };
    case "c5": return { venue: "basilica" as const, title: `Proces in ${cap}`, place: `Rechtbank van ${cap}, 75 v.Chr. · Je verdedigt een handelaar uit ${town}`, intro: `Een handelaar uit ${town} wordt in ${cap} aangeklaagd. Sextus Naevius leidt de aanklacht en onderbreekt je graag.`, foe: "Sextus Naevius", foeFull: "Sextus Naevius (aanklager)", foeTitle: "Aanklacht", winText: "De handelaar is vrijgesproken", loseText: "De handelaar is veroordeeld", groups: hof };
  }
  return null;
}
function applyLocal(w: World, tag: string, sc: Scenario): Scenario {
  const l = localScenario(w, tag);
  return l ? ({ ...sc, ...l, groups: l.groups(sc) } as Scenario) : sc;
}

export type Built = { setup: Setup; hints: boolean; demo?: boolean };

/** Hoe zwaar de tegenstanders zijn: elk drietal jaren worden ze sterker, net zoals jouw stapel groeit. */
export function escalation(w: World): number {
  return w.turn >= 8 ? 4 : w.turn >= 6 ? 3 : w.turn >= 4 ? 2 : w.turn >= 2 ? 1 : 0;
}

/** Waar de zitting speelt: in Rome de Curia, het Forum of een basilica; in de provincie een villa, herberg of marktplein; een krijgsraad in een tent. */
export function venueFor(w: World, e: Encounter): Venue {
  if (e.kind === "battle") return "tent";
  if (w.player.loc === "latium") return e.kind === "senate" ? "curia" : e.kind === "trial" && e.role === "defend" && w.turn % 2 === 0 ? "basilica" : "forum";
  if (w.estates.includes(w.player.loc) || w.patron.includes(w.player.loc)) return "villa";
  return w.turn % 2 === 0 ? "markt" : "herberg";
}

export function buildEncounter(w: World, e: Encounter): Built {
  const b = buildBase(w, e);
  // Een debat over de agenda van een factie is zwaarder: je staat tegenover haar leider zelf
  // Sinds de grotere hand en de percentages staan de tegenstanders er een punt sterker voor
  const x = escalation(w) + 2 + (e.kind === "senate" && e.source === "stemming" ? 1 : 0);
  if (x && !(e.kind === "trial" && (e.role === "tutorial" || e.role === "demo"))) {
    const pw = b.setup.scenario.power;
    b.setup.scenario = { ...b.setup.scenario, power: { ...pw, speech: pw.speech + x, final: pw.final + x, glare: pw.glare + (x >= 3 ? 1 : 0) + (x >= 5 ? 1 : 0) } };
  }
  if (inProloog(w) && w.chapter! <= 3) b.setup.zaalOnly = true;
  if (!inProloog(w)) {
    const venue = venueFor(w, e), sc = b.setup.scenario, pn = provDef(w.player.loc).name;
    const plek = venue === "herberg" ? `Herberg in ${pn}` : venue === "markt" ? `Marktplein in ${pn}` : venue === "villa" ? `Villa in ${pn}` : venue === "tent" ? "De veldtent" : venue === "basilica" ? "Basilica, Rome" : null;
    b.setup.scenario = { ...sc, venue, place: plek ? `${plek}, ${w.year} v.Chr.${sc.place.includes(" · ") ? " · " + sc.place.split(" · ").slice(1).join(" · ") : ""}` : sc.place };
  }
  return b;
}

function buildBase(w: World, e: Encounter): Built {
  const p = w.player;
  const deck = deckOf(w);
  const scandal = p.infamia >= 4 ? 1 : 0;
  if (e.kind === "trial" && e.role === "demo") {
    // Je leraar speelt, jij kijkt. In de proloog zonder wandelgang; later laat hij ook één keer risico (Schandaal) en herstel (Reinigingsoffer) zien.
    const s = trialSetup();
    if (inProloog(w)) { s.scenario = applyLocal(w, "c1", s.scenario); s.deck = s.deck.filter((c) => c !== "reiniging"); }
    else s.deck = [...s.deck, "dossier"];
    return { setup: s, hints: false, demo: true };
  }
  if (e.kind === "trial" && e.role === "tutorial") {
    const s = trialSetup();
    const tag = e.claim ?? "c2";
    const withLoc = (sc: Scenario) => (inProloog(w) ? applyLocal(w, tag, sc) : sc);
    if (tag === "c2" || !inProloog(w)) { s.scenario = withLoc(s.scenario); if (inProloog(w)) s.deck = s.deck.filter((c) => c !== "reiniging"); return { setup: s, hints: true }; }
    // Hoofdstuk 3 tot 6: je speelt met je eigen stapel; elke mislukte poging maakt de tegenstander zwakker
    const town = w.home?.town ?? "je stad", cap = provDef(HOMES.find((h) => h.prov === w.home?.prov)?.capital ?? "umbria").city?.name ?? "de hoofdstad";
    const easy = tries(w, tag);
    const base = tag === "c3" ? { speech: 3, final: 4, second: 1, secondFrom: 3, glare: 1 } : tag === "c5" ? { speech: 4, final: 5, second: 2, secondFrom: 2, glare: 2 } : { speech: 5, final: 6, second: 2, secondFrom: 2, glare: 2 };
    const pw: Power = { ...base, speech: Math.max(1, base.speech - easy), final: Math.max(2, base.final - easy), filibuster: false };
    const title = tag === "c3" ? `De gemeenteraad van ${town}` : tag === "c5" ? `Proces in ${cap}` : "Je eerste zaak in Rome";
    const place = tag === "c3" ? `${town}, 75 v.Chr. · De raad stemt over jouw voorstel` : tag === "c5" ? `${cap}, 75 v.Chr. · Je verdedigt een cliënt` : "Forum Romanum, 75 v.Chr. · Je eerste echte zaak";
    s.scenario = withLoc({ ...s.scenario, title, place, intro: place, power: pw });
    s.deck = deck; s.relics = relicsOf(w); s.denarii = Math.max(0, p.denarii);
    return { setup: s, hints: tag !== "c6" };
  }
  if (e.kind === "senate") {
    const law = LAWS.find((l) => l.id === e.law);
    const ps = politicsSenate(w, e.law, e.side ?? "voor");
    const name = ps?.name ?? law?.name ?? (e.law === "gabinia" ? "Lex Gabinia" : "Senatus consultum ultimum");
    const text = ps?.text ?? law?.text ?? (e.law === "gabinia" ? "Een groot commando tegen de piraten voor Pompeius." : `${charDef(e.foe).short} tot vijand van de staat verklaren.`);
    const groups = START_GROUPS.map((g) => ({ ...g }));
    // De facties onthouden wat je deed
    mod(groups, partyLean(w, "senate"));
    if (ps) mod(groups, ps.lean);
    // jouw positie tussen optimaten en populares
    mod(groups, { adel: p.factio <= -2 ? 1 : p.factio >= 2 ? -1 : 0, jongeren: p.factio >= 2 ? 1 : 0, ridders: p.faam >= 8 ? 1 : 0 });
    if (law) mod(groups, law.lean);
    if (e.law === "gabinia") mod(groups, { pompeianen: 3, adel: -1 });
    if (e.law === "scu") { mod(groups, { adel: 3 }); const g = charDef(e.foe).group; if (g) mod(groups, { [g]: -2 }); if (w.flags.kantSenaat) mod(groups, { adel: 1, pompeianen: 1 }); }
    if (w.flags.triumviraat) mod(groups, { pompeianen: 1, ridders: 1, adel: -1 });
    friendLean(w, groups);
    const fg = charDef(e.foe).group; if (fg && e.law !== "scu") mod(groups, { [fg]: -1 });
    const finale = e.law === "scu";
    const sc: Scenario = {
      id: "senaat", title: name, place: `Curia Hostilia, ${w.year} v.Chr. · ${text}`,
      intro: `${w.year} v.Chr. ${text} ${charDef(e.foe).short} leidt het verzet.`,
      foe: charDef(e.foe).short, foeFull: charDef(e.foe).name, foeTitle: foeTitle(e.foe),
      rounds: 5, roundNames: ["Ochtend", "Voormiddag", "Middag", "Namiddag", "Zonsondergang"],
      groups, power: finale ? { speech: 4, final: 6, second: 3, secondFrom: 2, glare: 3, filibuster: true } : { speech: 4, final: 5, second: 3, secondFrom: 2, glare: 3, filibuster: true },
      yes: ps?.yes ?? "Voor", no: ps?.no ?? "Tegen", winText: ps ? `Jouw kant wint: ${name}` : `${name} is aangenomen`, loseText: ps ? `Jouw kant verliest: ${name}` : `${name} is verworpen`, venue: "curia",
      winNote: "De zaal is gevolgd. Je naam groeit in de senaat.", loseNote: "De zaal koos tegen je. Op de kaart ga je verder, met een nederlaag op je naam.",
    };
    return { setup: { scenario: sc, deck, denarii: Math.max(0, p.denarii), scandal, lean: {}, prep: true, relics: relicsOf(w) }, hints: false };
  }
  if (e.kind === "trial") {
    const groups = TRIAL.groups.map((g) => ({ ...g, lean: 0 }));
    const who = charDef(e.who);
    let sc: Scenario;
    const pw: Power = { speech: 4, final: 5, second: 2, secondFrom: 2, glare: 2, filibuster: false };
    mod(groups, partyLean(w, "trial"));
    if (e.role === "prosecute") {
      const inf = w.chars[e.who].infamia;
      mod(groups, { senatoren: Math.floor(inf / 2) - (w.chars[e.who].power >= 6 ? 1 : 0), jridders: inf >= 3 ? 1 : 0, aerarii: Math.floor(inf / 3) });
      friendLean(w, groups);
      sc = { ...TRIAL, id: "proces", title: `Aanklacht tegen ${who.short}`, place: `Forum Romanum, ${w.year} v.Chr. · Jij klaagt ${who.short} aan wegens corruptie`,
        intro: `${w.year} v.Chr. Jij klaagt ${who.name} aan. Hij verdedigt zich zelf, met al zijn welsprekendheid.`,
        foe: who.short, foeFull: `${who.name} (verdediging)`, foeTitle: "Verdedigingsrede", groups, power: pw,
        yes: "Schuldig", no: "Vrijspraak", winText: `${who.short} is schuldig bevonden`, loseText: `${who.short} is vrijgesproken`,
        winNote: `${who.short} gaat in ballingschap. Een machtige rivaal minder.`, loseNote: `${who.short} loopt vrij rond en vergeet dit niet.` };
    } else {
      mod(groups, { senatoren: -Math.floor(p.infamia / 2) + (p.factio <= -1 ? 1 : 0), jridders: p.denarii >= 60 ? 1 : 0, aerarii: p.faam >= 5 ? 1 : -1 });
      sc = { ...TRIAL, id: "proces", title: "Je verdediging", place: `Forum Romanum, ${w.year} v.Chr. · ${who.short} klaagt jou aan`,
        intro: `${w.year} v.Chr. ${who.name} klaagt je aan. Je hele loopbaan staat op het spel.`,
        foe: who.short, foeFull: `${who.name} (aanklager)`, foeTitle: "Aanklacht", groups, power: pw,
        yes: "Vrijspraak", no: "Schuldig", winText: "Je bent vrijgesproken", loseText: "Je bent veroordeeld",
        winNote: "Je naam is gezuiverd, voorlopig.", loseNote: "Een veroordeling kost je faam en geld. Je loopbaan wankelt." };
    }
    return { setup: { scenario: sc, deck, denarii: Math.max(0, p.denarii), scandal, lean: {}, prep: false, relics: relicsOf(w) }, hints: false };
  }
  if (e.kind === "battle") {
    // De krijgsraad: de legaten stemmen over jouw plan van aanval. Je leger telt mee in hun houding.
    const army = armyStrength(w), gap = Math.max(-2, Math.min(2, Math.round((army - e.str) / 2)));
    const groups: Group[] = [
      { id: "legaten", name: "Legaten", who: "Senatoriale officieren: houden zich aan de regels van de senaat", votes: 30, interest: "traditie", lean: gap - 3 + (p.office === "proconsul" ? 1 : 0), pledge: 0 },
      { id: "veteranen", name: "Veteranen", who: "Centurio's en oud-soldaten: weten wat hun mannen aankunnen", votes: 35, interest: "veiligheid", lean: gap - 2 + (p.skills.krijg >= 2 ? 1 : 0), pledge: 0 },
      { id: "twijfelaars", name: "Hulptroepen", who: "Volgen wie het kamp op dat moment achter zich heeft", votes: 20, interest: null, lean: 0, pledge: 0 },
    ];
    mod(groups, partyLean(w, "senate"));
    friendLean(w, groups);
    if (friendIds(w).includes("pompeius")) mod(groups, { veteranen: 1 });
    const sc: Scenario = {
      id: "krijgsraad", title: `Krijgsraad: ${e.enemy}`, place: `Het veldheerstent, ${provDef(e.prov).name} · ${e.enemy} (kracht ${e.str}, jouw leger ${army})`,
      intro: `${w.year} v.Chr. De legaten verzamelen zich in je tent. De ${e.enemy} staan in ${provDef(e.prov).name}. Een legaat die liever wacht, probeert de officieren te overtuigen. Jij wilt aanvallen.`,
      foe: "Legaat Fabius", foeFull: "Quintus Fabius, legaat die liever wacht", foeTitle: "Een voorzichtig advies",
      rounds: 2, roundNames: ["Beraad", "Het bevel"], groups,
      power: { speech: 6 + Math.max(0, Math.round((e.str - army) / 3)), final: 7, second: 0, secondFrom: 99, glare: 1, filibuster: false },
      yes: "Aanvallen", no: "Wachten", winText: "De legaten volgen je plan: aanvallen", loseText: "De legaten wilden niet aanvallen", venue: "curia",
      winNote: "Het leger trekt ten strijde.", loseNote: "Je laat het plan varen. Dat kost je aanzien.",
    };
    // Frontaal of flank: de oude tactieken zijn nu kaarten. Wie Krijgsdienst heeft, speelt de verbeterde flank.
    const tactics = ["aanval", p.skills.krijg >= 2 ? "flank+" : "flank"];
    return { setup: { scenario: sc, deck: [...deck, ...tactics], denarii: Math.max(0, p.denarii), scandal, lean: {}, prep: false, relics: relicsOf(w) }, hints: false };
  }
  // verkiezing
  const foe = charDef(e.foe);
  const fp = w.chars[e.foe].power;
  const base = Math.max(-2, Math.min(2, Math.round((p.faam - fp) / 3)));
  const groups: Group[] = [
    { id: "klasse1", name: "Eerste klasse", who: "De rijkste burgers stemmen als eerste, en wegen het zwaarst", votes: 30, interest: "geld", lean: base, pledge: 0 },
    { id: "eqcent", name: "Ridder-centuriën", who: "Ridders te paard, trots op hun stand", votes: 18, interest: "eer", lean: base, pledge: 0 },
    { id: "midden", name: "Middenklassen", who: "Boeren en ambachtslieden met een eigen huis", votes: 25, interest: "traditie", lean: base, pledge: 0 },
    { id: "platteland", name: "Plattelandstribus", who: "Veteranen en boeren die voor de stemming naar Rome reizen", votes: 15, interest: "veiligheid", lean: base, pledge: 0 },
    { id: "twijfelaars", name: "Stadsvolk", who: "Het volk van de Subura: stemt met wie wint", votes: 12, interest: null, lean: 0, pledge: 0 },
  ];
  mod(groups, { klasse1: p.factio <= -1 ? 1 : 0, twijfelaars: p.factio >= 1 ? 1 : 0, platteland: p.victories ? 1 : 0 });
  mod(groups, partyLean(w, "election"));
  const fr = friendIds(w);
  if (fr.includes("crassus")) mod(groups, { klasse1: 1 });
  if (fr.includes("pompeius")) mod(groups, { platteland: 2 });
  if (fr.includes("caesar") || fr.includes("clodius")) mod(groups, { twijfelaars: 1 });
  if (fr.includes("cato") || fr.includes("cicero")) mod(groups, { midden: 1 });
  // Wat je op de kaart hebt opgebouwd: landgoederen, cliëntsteden en schenkingen
  const it = (id: string) => provDef(id).kind === "italia";
  mod(groups, {
    platteland: Math.min(2, w.estates.filter(it).length),
    midden: Math.min(2, w.patron.filter(it).length),
    eqcent: Math.min(1, w.patron.filter((x) => !it(x)).length),
    twijfelaars: myBuildings(w).some((b) => b.kind === "theater") ? 1 : 0,
    klasse1: myBuildings(w).length >= 3 ? 1 : 0,
  });
  const sc: Scenario = {
    id: "verkiezing", title: `Verkiezing: ${OFFICE_LABEL[e.office]}`, place: `Campus Martius, ${w.year} v.Chr. · Jij tegen ${foe.short}`,
    intro: `${w.year} v.Chr. De comitia komen bijeen op het Campus Martius. ${foe.name} is je tegenkandidaat.`,
    foe: foe.short, foeFull: foe.name, foeTitle: "Campagnetoespraak",
    rounds: 4, roundNames: ["Ochtend", "Middag", "Namiddag", "Stemming"], groups,
    power: { speech: 4, final: 5, second: 3, secondFrom: 2, glare: 2, filibuster: false },
    yes: "Voor jou", no: `Voor ${foe.short}`, winText: `Je bent gekozen tot ${OFFICE_LABEL[e.office]}`, loseText: `${foe.short} wint de verkiezing`, venue: "forum",
    winNote: "Het volk heeft gesproken. Je ambt begint volgend jaar.", loseNote: "Over een jaar mag je het opnieuw proberen.",
  };
  return { setup: { scenario: sc, deck, denarii: Math.max(0, p.denarii), scandal, lean: {}, prep: false, relics: relicsOf(w) }, hints: false };
}

export const PREP = PREP_POOL;
export { CHARS };
