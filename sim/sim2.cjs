"use strict";

// src/game.ts
var RULES = {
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
  price: { card: 30, rare: 45, ally: 60, remove: 40 }
};
var TERMS = {
  senate: {
    dmg: "Overtuiging",
    block: "Weerlegging",
    attack: "Tegenargument",
    str: "Pathos",
    weak: "Van slag",
    vuln: "Ontmaskerd",
    foeHp: "Vastberadenheid",
    pierce: "negeert Weerlegging",
    weakTip: "Van slag: overtuigt 25% minder",
    vulnTip: "Ontmaskerd: 50% vatbaarder voor Overtuiging",
    strTip: "Pathos: extra Overtuiging per argument"
  },
  battle: {
    dmg: "Verliezen",
    block: "Formatie",
    attack: "Opmars",
    str: "Elan",
    weak: "Gedemoraliseerd",
    vuln: "Flank open",
    foeHp: "Sterkte",
    pierce: "negeert Formatie",
    weakTip: "Gedemoraliseerd: brengt 25% minder verliezen toe",
    vulnTip: "Flank open: lijdt 50% meer verliezen",
    strTip: "Elan: extra Verliezen per aanval"
  }
};
var CARDS = {
  oratio: {
    id: "oratio",
    name: "Oratio",
    latin: "Redevoering",
    color: "oratory",
    cost: 1,
    base: [{ k: "dmg", n: 6 }],
    up: [{ k: "dmg", n: 9 }],
    flavor: "Een goede rede begint met geduld en eindigt met applaus."
  },
  gravitas: {
    id: "gravitas",
    name: "Gravitas",
    latin: "Waardigheid tonen",
    color: "oratory",
    cost: 1,
    faction: "opt",
    base: [{ k: "block", n: 5 }],
    up: [{ k: "block", n: 8 }],
    flavor: "Een Romein verheft zijn stem niet. Hij verheft \xE9\xE9n wenkbrauw."
  },
  filippica: {
    id: "filippica",
    name: "Filippica",
    latin: "Scheldrede",
    color: "oratory",
    cost: 2,
    faction: "opt",
    base: [{ k: "dmg", n: 11 }, { k: "vuln", n: 2 }],
    up: [{ k: "dmg", n: 15 }, { k: "vuln", n: 2 }],
    flavor: "Quousque tandem abutere patientia nostra?"
  },
  mosmaiorum: {
    id: "mosmaiorum",
    name: "Mos maiorum",
    latin: "De zeden der vaderen",
    color: "oratory",
    cost: 1,
    faction: "opt",
    base: [{ k: "str", n: 2 }, { k: "block", n: 4 }],
    up: [{ k: "str", n: 3 }, { k: "block", n: 6 }],
    exhaust: true,
    flavor: "Zo deden onze grootvaders het, en kijk eens hoe goed het met hen afliep."
  },
  omkoping: {
    id: "omkoping",
    name: "Largitio",
    latin: "Omkoping",
    color: "intrigue",
    cost: 1,
    base: [{ k: "weak", n: 2 }, { k: "draw", n: 1 }],
    up: [{ k: "weak", n: 3 }, { k: "draw", n: 2 }],
    flavor: "Elke stem heeft een prijs. De kunst is de wisselkoers."
  },
  chantage: {
    id: "chantage",
    name: "Chantage",
    latin: "Brieven van de Bona Dea",
    color: "intrigue",
    cost: 0,
    base: [{ k: "enemyStr", n: -2 }],
    up: [{ k: "enemyStr", n: -3 }],
    exhaust: true,
    flavor: "Hij weet dat jij het weet."
  },
  plebs: {
    id: "plebs",
    name: "Plebs in de straat",
    latin: "Turba",
    color: "intrigue",
    cost: 1,
    faction: "pop",
    base: [{ k: "dmg", n: 4, times: 2 }],
    up: [{ k: "dmg", n: 5, times: 2 }],
    flavor: "Een bende uit de Subura heeft weinig retoriek nodig."
  },
  graanwet: {
    id: "graanwet",
    name: "Graanwet",
    latin: "Lex frumentaria",
    color: "oratory",
    cost: 1,
    faction: "pop",
    base: [{ k: "dmg", n: 4 }, { k: "block", n: 4 }, { k: "heal", n: 2 }],
    up: [{ k: "dmg", n: 6 }, { k: "block", n: 6 }, { k: "heal", n: 3 }],
    flavor: "Brood voor het volk, hoofdpijn voor de schatkist."
  },
  pilum: {
    id: "pilum",
    name: "Pilumsalvo",
    latin: "Pila iacite",
    color: "legion",
    cost: 1,
    base: [{ k: "dmg", n: 7 }],
    up: [{ k: "dmg", n: 10 }],
    flavor: "Werp, trek je gladius, sluit de rijen."
  },
  testudo: {
    id: "testudo",
    name: "Testudo",
    latin: "Schildpadformatie",
    color: "legion",
    cost: 1,
    base: [{ k: "block", n: 8 }],
    up: [{ k: "block", n: 11 }],
    flavor: "Van boven lijkt het een schildpad. Van binnen ruikt het naar zweet."
  },
  veteranen: {
    id: "veteranen",
    name: "Muilezels van Marius",
    latin: "Veterani",
    color: "legion",
    cost: 2,
    faction: "pop",
    base: [{ k: "dmg", n: 12 }, { k: "block", n: 6 }],
    up: [{ k: "dmg", n: 16 }, { k: "block", n: 8 }],
    flavor: "Ze dragen hun eigen bepakking, en hun eigen wrok."
  },
  tribunen: {
    id: "tribunen",
    name: "Tribunen omkopen",
    latin: "Intercessio te koop",
    color: "intrigue",
    cost: 0,
    faction: "pop",
    base: [{ k: "ap", n: 2 }, { k: "draw", n: 2 }, { k: "tyranny", n: 1 }],
    up: [{ k: "ap", n: 3 }, { k: "draw", n: 2 }, { k: "tyranny", n: 1 }],
    exhaust: true,
    flavor: "Een veto is goedkoper dan een legioen."
  },
  rubicon: {
    id: "rubicon",
    name: "Over de Rubicon",
    latin: "Alea iacta est",
    color: "legion",
    cost: 2,
    faction: "pop",
    base: [{ k: "dmg", n: 28 }, { k: "str", n: 2 }, { k: "tyranny", n: 1 }],
    up: [{ k: "dmg", n: 36 }, { k: "str", n: 3 }, { k: "tyranny", n: 1 }],
    exhaust: true,
    flavor: "Een riviertje van niks. Een grens van alles."
  },
  proscriptie: {
    id: "proscriptie",
    name: "Proscriptielijst",
    latin: "Tabula proscriptionis",
    color: "intrigue",
    cost: 1,
    faction: "opt",
    base: [{ k: "dmg", n: 15, pierce: true }, { k: "tyranny", n: 1 }],
    up: [{ k: "dmg", n: 20, pierce: true }, { k: "tyranny", n: 1 }],
    exhaust: true,
    flavor: "Een naam op het Forum. Een prijs op een hoofd."
  },
  scu: {
    id: "scu",
    name: "Noodbesluit",
    latin: "Senatus consultum ultimum",
    color: "oratory",
    cost: 2,
    faction: "opt",
    base: [{ k: "dmg", n: 22, pierce: true }, { k: "block", n: 8 }, { k: "tyranny", n: 1 }],
    up: [{ k: "dmg", n: 28, pierce: true }, { k: "block", n: 10 }, { k: "tyranny", n: 1 }],
    exhaust: true,
    flavor: "Laat de consuls ervoor zorgen dat de staat geen schade lijdt. Hoe dan ook."
  },
  // ---- Bondgenoten ----
  crassus: {
    id: "crassus",
    name: "Crassus",
    latin: "Hebzuchtig",
    color: "ally",
    cost: 0,
    base: [{ k: "ap", n: 1 }, { k: "denarii", n: 6 }],
    up: [{ k: "ap", n: 1 }, { k: "draw", n: 1 }, { k: "denarii", n: 8 }],
    flavor: "De rijkste man van Rome. Hij koopt brandende huizen, en de brandweer erbij."
  },
  clodius: {
    id: "clodius",
    name: "Clodius",
    latin: "Opruier",
    color: "ally",
    cost: 1,
    faction: "pop",
    base: [{ k: "dmg", n: 5, times: 2 }, { k: "weak", n: 1 }],
    up: [{ k: "dmg", n: 6, times: 2 }, { k: "weak", n: 2 }],
    flavor: "Patrici\xEBr die zich liet adopteren door een plebejer, om tribuun te kunnen worden."
  },
  cicero: {
    id: "cicero",
    name: "Cicero",
    latin: "Welbespraakt",
    color: "ally",
    cost: 1,
    faction: "opt",
    base: [{ k: "block", n: 9 }, { k: "draw", n: 1 }],
    up: [{ k: "block", n: 12 }, { k: "draw", n: 2 }],
    flavor: "O tempora, o mores! (En o, wat een ego.)"
  },
  labienus: {
    id: "labienus",
    name: "Labienus",
    latin: "Ervaren legaat",
    color: "ally",
    cost: 2,
    faction: "pop",
    base: [{ k: "dmg", n: 13 }, { k: "block", n: 6 }],
    up: [{ k: "dmg", n: 17 }, { k: "block", n: 8 }],
    flavor: "Je beste legaat. Zolang jij de Republiek dient."
  },
  julia: {
    id: "julia",
    name: "Julia",
    latin: "Familie",
    color: "ally",
    cost: 1,
    base: [{ k: "heal", n: 3 }, { k: "draw", n: 1 }],
    up: [{ k: "heal", n: 5 }, { k: "draw", n: 2 }],
    flavor: "Zolang zij er is, praten de facties nog met elkaar."
  },
  // ---- Vloeken ----
  tirannie: {
    id: "tirannie",
    name: "Tirannie",
    latin: "Odium tyranni",
    color: "curse",
    cost: 0,
    base: [],
    up: [],
    unplayable: true,
    flavor: "Twee in je hand: een aanslag. Drie: de Iden van Maart."
  },
  verraad: {
    id: "verraad",
    name: "Verraad",
    latin: "Proditio",
    color: "curse",
    cost: 0,
    base: [],
    up: [],
    unplayable: true,
    flavor: "Et tu?"
  }
};
var ALLIES = {
  crassus: { id: "crassus", trait: "Hebzuchtig", wish: "Wil in elk gevecht minstens \xE9\xE9n keer gespeeld worden." },
  clodius: { id: "clodius", trait: "Opruier", wish: "Wil samen met een andere Intrige-kaart in dezelfde beurt gespeeld worden.", faction: "pop" },
  cicero: { id: "cicero", trait: "Welbespraakt", wish: "Haat Tirannie. Waardeert een debat dat je eerlijk wint.", faction: "opt" },
  labienus: { id: "labienus", trait: "Ervaren legaat", wish: "Wil veldslagen winnen. Over de Rubicon gaan kan hij niet verdragen.", faction: "pop" },
  julia: { id: "julia", trait: "Familie", wish: "Geen wens. Blijft je altijd trouw." }
};
var isAlly = (id) => id in ALLIES;
var RELICS = {
  stem: { id: "stem", name: "Stem van het volk", latin: "Vox populi", text: `Je eerste Retoriek-kaart per beurt doet +${RULES.stemBonus}.` },
  kroon: { id: "kroon", name: "Burgerkroon", latin: "Corona civica", text: `Begin elk gevecht met ${RULES.kroonBlock} Weerlegging of Formatie.` },
  augur: { id: "augur", name: "Zegen van de augur", latin: "Auspicia", text: `Aanslagen doen ${RULES.attemptDmgAugur} in plaats van ${RULES.attemptDmg}.` },
  aquila: { id: "aquila", name: "Zilveren adelaar", latin: "Aquila", text: `Legioen-kaarten doen +${RULES.aquilaBonus}.` }
};
var OFFICES = {
  quaestor: { name: "Quaestor", text: "Je eerste stap op de Cursus Honorum.", prestige: 0 },
  praetor: { name: "Praetor", text: `+${RULES.praetorHp} maximale Dignitas.`, prestige: 1 },
  consul: { name: "Consul", text: "+1 Auctoritas in de eerste beurt van elk gevecht.", prestige: 2 },
  dictator: { name: "Dictator", text: "Het hoogste ambt. En het gevaarlijkste.", prestige: 4 }
};
var ARCHETYPES = {
  populares: {
    name: "Populares-volkstribuun",
    text: "Vurige redevoeringen en de steun van de straat.",
    need: 0,
    relic: "stem",
    factio: 1,
    fur: "#F3C892",
    deck: ["oratio", "oratio", "oratio", "oratio", "gravitas", "gravitas", "gravitas", "pilum", "testudo", "omkoping", "tribunen", "julia"]
  },
  optimaat: {
    name: "Optimaat-traditionalist",
    text: "Gravitas, procedure en een sterke verdediging.",
    need: 3,
    relic: "kroon",
    factio: -1,
    fur: "#CFCAD6",
    deck: ["oratio", "oratio", "oratio", "gravitas", "gravitas", "gravitas", "gravitas", "filippica", "pilum", "testudo", "omkoping", "julia"]
  },
  generaal: {
    name: "Grensgeneraal",
    text: "Legioenen eerst, praten later.",
    need: 7,
    relic: "aquila",
    factio: 0,
    fur: "#EFE6D8",
    deck: ["oratio", "oratio", "oratio", "gravitas", "gravitas", "pilum", "pilum", "testudo", "testudo", "veteranen", "omkoping", "julia"]
  }
};
var PRAENOMINA = ["Gaius", "Lucius", "Marcus", "Quintus", "Titus", "Publius", "Gnaeus", "Sextus", "Aulus", "Decimus"];
var newDynasty = () => ({ gens: "Felicia", generation: 1, prestige: 0, history: [], heirlooms: [], friend: null, sin: 0 });
var heirName = (d) => `${PRAENOMINA[(d.generation - 1) % PRAENOMINA.length]} Felicius${d.generation > 1 ? ` ${["", "", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"][d.generation] ?? d.generation}` : ""}`;
var ENEMIES = {
  catulus: {
    id: "catulus",
    name: "Catulus",
    title: "Leider van de Optimaten",
    arena: "senate",
    maxHp: 50,
    intro: "De oude garde wil je wetsvoorstel begraven.",
    look: { fur: "#CFCAD6", stripe: "#9C8FD0" },
    pattern: [
      { name: "Spot", attack: 9 },
      { name: "Procedurekwestie", block: 9, attack: 5 },
      { name: "Beroep op de voorvaderen", str: 2, block: 5 },
      { name: "Interruptie", attack: 5, times: 2 }
    ]
  },
  celtillus: {
    id: "celtillus",
    name: "Celtillus",
    title: "Opperhoofd der Arverni",
    arena: "battle",
    maxHp: 48,
    intro: "Een Gallische stam plundert de Povlakte.",
    look: { fur: "#E8B98F", cloak: "#B8D8C8" },
    pattern: [
      { name: "Strijdkreet", str: 2 },
      { name: "Strijdwagens", attack: 12 },
      { name: "Hinderlaag bij de bosrand", attack: 4, times: 3 },
      { name: "Schildwal", block: 10, attack: 5 }
    ]
  },
  crixus: {
    id: "crixus",
    name: "Crixus",
    title: "Gladiator, luitenant van Spartacus",
    arena: "battle",
    maxHp: 52,
    intro: "Ontsnapte gladiatoren trekken plunderend door Campani\xEB.",
    look: { fur: "#D9B48A", cloak: "#C9C2B4", hat: "helmet" },
    pattern: [
      { name: "Gladiatorenduel", attack: 7, times: 2 },
      { name: "Net en drietand", attack: 6, weak: 2 },
      { name: "Opstandige woede", str: 3 },
      { name: "Slavenleger", block: 8, attack: 10 }
    ]
  },
  cato: {
    id: "cato",
    name: "Cato",
    title: "De onbuigzame sto\xEFcijn",
    arena: "senate",
    maxHp: 56,
    intro: "Cato praat tot de zon ondergaat, zodat er niet gestemd kan worden.",
    look: { fur: "#B9B4A8", stripe: "#9C8FD0" },
    pattern: [
      { name: "Filibuster", block: 14, attack: 4 },
      { name: "Sto\xEFcijnse preek", attack: 9, weak: 1 },
      { name: "Onkreukbaar", str: 2, block: 6 },
      { name: "Tot zonsondergang", attack: 3, times: 4 }
    ]
  },
  pompeius: {
    id: "pompeius",
    name: "Pompeius",
    title: "Magnus, generaal van de Senaat",
    arena: "battle",
    maxHp: 96,
    intro: "De Senaat heeft je tot vijand van de staat verklaard. Pompeius wacht in Griekenland.",
    look: { fur: "#EFE6D8", cloak: "#E9A9A0", hat: "helmet" },
    pattern: [
      { name: "Cavaleriecharge", attack: 11 },
      { name: "Schildmuur", block: 12, attack: 5 },
      { name: "Flankering", attack: 4, times: 3 },
      { name: "Adelaars heffen", str: 2 }
    ],
    phase2: {
      block: 10,
      str: 1,
      line: "Pompeius roept zijn veteranen uit Hispania!",
      pattern: [
        { name: "Pijlenregen", attack: 5, times: 3, weak: 1 },
        { name: "Laatste charge", attack: 14 },
        { name: "Hergroeperen", block: 14, attack: 6 }
      ]
    }
  }
};
var MAP = {
  roma: { id: "roma", layer: 0, kind: "debate", enemy: "catulus", label: "Senaatsdebat", place: "Curia, Roma", year: "88 v.Chr.", lon: 12.48, lat: 41.9, next: ["mediolanum", "ostia"], blurb: "Win en word Praetor." },
  mediolanum: { id: "mediolanum", layer: 1, kind: "battle", enemy: "celtillus", label: "Grensoorlog", place: "Mediolanum", year: "78 v.Chr.", lon: 9.19, lat: 45.46, next: ["baiae"], blurb: "Buit, en Labienus wil met je mee." },
  ostia: { id: "ostia", layer: 1, kind: "market", label: "Markt", place: "Ostia", year: "75 v.Chr.", lon: 12.29, lat: 41.75, next: ["baiae"], blurb: "Koop kaarten en bondgenoten, of laat er een verdwijnen." },
  baiae: { id: "baiae", layer: 2, kind: "villa", label: "Villa", place: "Baiae", year: "72 v.Chr.", lon: 14.07, lat: 40.82, next: ["capua", "campus", "curia"], blurb: "Rust, oefen, ruim op of offer." },
  capua: { id: "capua", layer: 3, kind: "battle", enemy: "crixus", label: "Slavenopstand", place: "Capua", year: "71 v.Chr.", lon: 14.25, lat: 41.08, next: ["ariminum"], blurb: "Crassus betaalt goed voor wie de opstand neerslaat." },
  campus: { id: "campus", layer: 3, kind: "event", eventId: "verkiezing", label: "Verkiezing", place: "Campus Martius", year: "59 v.Chr.", lon: 12.05, lat: 42.3, next: ["ariminum"], blurb: "Word Consul via je factie, je geld of niet." },
  curia: { id: "curia", layer: 3, kind: "debate", enemy: "cato", label: "Debat met Cato", place: "Curia, Roma", year: "60 v.Chr.", lon: 12.95, lat: 42.3, next: ["ariminum"], blurb: "Versla Cato en de Senaat maakt je Consul." },
  ariminum: { id: "ariminum", layer: 4, kind: "event", eventId: "rubicon", label: "De Rubicon", place: "Ariminum", year: "49 v.Chr.", lon: 12.4, lat: 44.15, next: ["pharsalus"], blurb: "Steek je over?" },
  pharsalus: { id: "pharsalus", layer: 5, kind: "boss", enemy: "pompeius", label: "Burgeroorlog", place: "Pharsalus", year: "48 v.Chr.", lon: 22.4, lat: 39.3, next: [], blurb: "De laatste veldslag van de Republiek." }
};
var MAP_START = "roma";
var EVENTS = {
  verkiezing: {
    id: "verkiezing",
    title: "Consulsverkiezing",
    latin: "Comitia centuriata",
    text: "De centuri\xEBn verzamelen zich op het Marsveld. Wie hier wint, leidt volgend jaar de Republiek.",
    options: [
      {
        label: "Campagne bij het volk",
        text: "Kan als je naar de Populares neigt. Je wordt Consul. Factie +1.",
        req: (s) => s.factio >= 1 ? null : "Je moet naar de Populares neigen",
        apply: (s) => {
          setOffice(s, "consul");
          shiftFactio(s, 1);
          return "De lagere klassen stemmen massaal. Je bent Consul van Rome.";
        }
      },
      {
        label: "Steun van de Senaat",
        text: "Kan als je naar de Optimaten neigt. Je wordt Consul, Factie \u22121, en je krijgt Mos maiorum.",
        req: (s) => s.factio <= -1 ? null : "Je moet naar de Optimaten neigen",
        apply: (s) => {
          setOffice(s, "consul");
          shiftFactio(s, -1);
          s.deck.push(inst(s, "mosmaiorum"));
          return "De eerste klasse stemt eerst, en stemt voor jou. Je bent Consul.";
        }
      },
      {
        label: "Stemmen kopen",
        text: "\u221250 Denarii, +1 Tirannie. Je wordt Consul.",
        req: (s) => s.denarii >= 50 ? null : `${s.denarii} Denarii, nodig 50`,
        apply: (s) => {
          s.denarii -= 50;
          addTyranny(s, 1);
          setOffice(s, "consul");
          return "Ambitus heet dat. Iedereen doet het, maar jij doet het zichtbaar. Je bent Consul.";
        }
      },
      {
        label: "Je terugtrekken",
        text: "+10 Dignitas.",
        apply: (s) => {
          s.hp = Math.min(s.maxHp, s.hp + 10);
          return "Je trekt je terug naar je boeken. Rust is ook een overwinning, zegt men.";
        }
      }
    ]
  },
  rubicon: {
    id: "rubicon",
    title: "De Rubicon",
    latin: "Alea iacta est",
    text: "Een smal riviertje bij Ariminum. Achter je staan je legioenen, voor je ligt Itali\xEB. De Senaat eist dat je je leger ontbindt.",
    options: [
      {
        label: "Oversteken",
        text: "Krijg Over de Rubicon+ en 1 Tirannie. Factie +1. Labienus verliest 2 Trouw.",
        apply: (s) => {
          s.deck.push(inst(s, "rubicon", true));
          addTyranny(s, 1);
          shiftFactio(s, 1);
          changeTrouw(s, "labienus", -2, "kan niet verdragen dat je de Rubicon overstak");
          return "De teerling is geworpen. Rome vlucht, en Pompeius scheept zich in naar Griekenland.";
        }
      },
      {
        label: "Wachten op de Senaat",
        text: "+12 Dignitas, Factie \u22121. Pompeius krijgt tijd: +12 Sterkte.",
        apply: (s) => {
          s.hp = Math.min(s.maxHp, s.hp + 12);
          shiftFactio(s, -1);
          s.bossBonus += 12;
          return "Je wacht. De Senaat wacht ook, en Pompeius rekruteert ondertussen drie legioenen.";
        }
      }
    ]
  }
};
var NEUTRAL = ["oratio", "omkoping", "chantage", "pilum", "testudo"];
var POOL = {
  pop: ["plebs", "graanwet", "veteranen", "tribunen", "rubicon"],
  opt: ["gravitas", "filippica", "mosmaiorum", "proscriptie", "scu"]
};
function rnd(s) {
  let t = s.rng = s.rng + 1831565813 >>> 0;
  t = Math.imul(t ^ t >>> 15, t | 1);
  t ^= t + Math.imul(t ^ t >>> 7, t | 61);
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
}
function shuffle(s, arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd(s) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
var pick = (s, arr) => arr[Math.floor(rnd(s) * arr.length)];
var effectsOf = (c) => c.up ? CARDS[c.id].up : CARDS[c.id].base;
var isTyrannyCard = (id) => CARDS[id].base.some((e) => e.k === "tyranny");
var isCurse = (id) => CARDS[id].color === "curse";
var tyrannyInDeck = (s) => s.deck.filter((c) => c.id === "tirannie").length;
var currentArena = (s) => s.combat ? ENEMIES[s.combat.enemy.id].arena : null;
var factionLean = (s) => s.factio > 0 ? "pop" : s.factio < 0 ? "opt" : null;
var allyName = (id) => CARDS[id].name;
function costOf(c, s) {
  const def = CARDS[c.id];
  if (s && def.faction && Math.abs(s.factio) >= 3 && factionLean(s) === def.faction) return Math.max(0, def.cost - 1);
  return def.cost;
}
function priceOf(c) {
  if (isAlly(c.id)) return RULES.price.ally;
  return isTyrannyCard(c.id) || c.id === "veteranen" || c.id === "filippica" ? RULES.price.rare : RULES.price.card;
}
function shiftFactio(s, n) {
  s.factio = Math.max(-3, Math.min(3, s.factio + n));
}
function setOffice(s, o) {
  const order = ["quaestor", "praetor", "consul", "dictator"];
  if (order.indexOf(o) <= order.indexOf(s.office)) return;
  if (s.office === "quaestor" && o !== "quaestor") {
    s.maxHp += RULES.praetorHp;
    s.hp += RULES.praetorHp;
  }
  s.office = o;
}
function note(s, t, tone) {
  s.notes.push({ t, tone });
  if (s.combat) log(s, t, tone);
}
function addTyranny(s, n) {
  for (let t = 0; t < n; t++) {
    const curse = inst(s, "tirannie");
    s.deck.push(curse);
    if (s.combat) s.combat.discard.push({ ...curse });
  }
}
function allPiles(s) {
  const c = s.combat;
  return c ? [s.deck, c.hand, c.draw, c.discard, c.exhaust] : [s.deck];
}
function changeTrouw(s, who, n, why) {
  if (s.trouw[who] === void 0 || s.betrayed.includes(who) || who === "julia") return;
  const before = s.trouw[who];
  const after = Math.max(0, Math.min(RULES.trouwMax, before + n));
  if (after === before) return;
  s.trouw[who] = after;
  note(s, `${allyName(who)} ${why}: Trouw ${before} \u2192 ${after}.`, n > 0 ? "ally" : "bad");
  if (after >= RULES.trouwMax && before < RULES.trouwMax) {
    for (const pile of allPiles(s)) for (const c of pile) if (c.id === who) c.up = true;
    note(s, `${allyName(who)} is je nu Toegewijd: de kaart is verbeterd.`, "ally");
  }
  if (after === 0) {
    s.betrayed.push(who);
    for (const pile of allPiles(s)) for (const c of pile) if (c.id === who) {
      c.id = "verraad";
      c.who = who;
      c.up = false;
    }
    note(s, who === "labienus" ? `${allyName(who)} verraadt je en loopt over naar Pompeius (+${RULES.labienusBetrayal} Sterkte in de eindstrijd).` : `${allyName(who)} verraadt je! De kaart wordt Verraad.`, "tyr");
  }
}
function contextMult(color, kind, arena) {
  if (!arena) return 1;
  if (arena === "senate" && color === "legion") return 0.5;
  if (arena === "battle" && color === "oratory" && kind === "dmg") return 0.5;
  return 1;
}
function previewDamage(s, card, base) {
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
function previewBlock(s, card, base) {
  return Math.floor(base * contextMult(CARDS[card.id].color, "block", currentArena(s)));
}
function currentIntent(e) {
  const def = ENEMIES[e.id];
  const pat = e.phase === 2 && def.phase2 ? def.phase2.pattern : def.pattern;
  return pat[e.idx % pat.length];
}
function intentDamage(e, it) {
  if (it.attack === void 0) return 0;
  let v = it.attack + e.str;
  if (e.weak > 0) v = Math.floor(v * 0.75);
  return Math.max(0, v);
}
function log(s, t, tone = "info") {
  if (!s.combat) return;
  s.combat.log.push({ t, tone });
  if (s.combat.log.length > 60) s.combat.log.splice(0, s.combat.log.length - 60);
}
function inst(s, id, up = false) {
  return { uid: s.nextUid++, id, up };
}
var availableNodes = (s) => s.at ? MAP[s.at].next : [MAP_START];
var pompeiusHp = (s) => ENEMIES.pompeius.maxHp + s.bossBonus + (s.betrayed.includes("labienus") ? RULES.labienusBetrayal : 0);
function initialState(seed = 1, dyn = newDynasty()) {
  return {
    v: 3,
    screen: "start",
    seed,
    rng: seed >>> 0,
    arch: "populares",
    name: heirName(dyn),
    deck: [],
    hp: RULES.maxHp,
    maxHp: RULES.maxHp,
    relics: [],
    denarii: RULES.startDenarii,
    factio: 0,
    trouw: {},
    betrayed: [],
    office: "quaestor",
    bossBonus: 0,
    at: null,
    visited: [],
    nextUid: 1,
    combat: null,
    reward: null,
    rewardAlly: null,
    gains: [],
    notes: [],
    villa: null,
    market: null,
    removing: false,
    eventResult: null,
    end: null,
    event: null,
    stats: { tyrannyPlayed: 0, attempts: 0, turns: 0, cardsPlayed: 0 },
    dyn
  };
}
function addAlly(s, id, trouw = RULES.trouwStart) {
  if (s.trouw[id] !== void 0) return;
  s.trouw[id] = id === "julia" ? RULES.trouwMax : trouw;
  s.deck.push(inst(s, id));
}
function newRun(seed, arch, dyn) {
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
function go(s, id) {
  if (s.screen !== "map" || !availableNodes(s).includes(id)) return;
  const n = MAP[id];
  s.at = id;
  s.visited.push(id);
  s.gains = [];
  s.notes = [];
  s.eventResult = null;
  if (s.factio >= 3) changeTrouw(s, "cicero", -1, "vindt je veel te populistisch");
  if (s.factio <= -3) {
    changeTrouw(s, "clodius", -1, "vindt je een slaaf van de Senaat");
    changeTrouw(s, "labienus", -1, "mist je oude idealen");
  }
  if (n.kind === "event") s.screen = "event";
  else if (n.kind === "villa") {
    s.screen = "villa";
    s.villa = "choose";
  } else if (n.kind === "market") openMarket(s);
  else startCombat(s, n.enemy);
}
function offerCards(s, n) {
  const lean = factionLean(s);
  const other = lean === "pop" ? "opt" : "pop";
  const main = lean ? [...POOL[lean], ...NEUTRAL] : [...POOL.pop, ...POOL.opt, ...NEUTRAL];
  const ids = shuffle(s, main).slice(0, n - 1);
  const overloper = pick(s, POOL[lean ? other : pick(s, ["pop", "opt"])].filter((x) => !ids.includes(x)));
  return shuffle(s, [...ids, overloper]).map((id) => inst(s, id));
}
function openMarket(s) {
  const owned = (id) => s.trouw[id] !== void 0;
  const allyChoice = ["crassus", "clodius", "cicero"].filter((a) => !owned(a) && (a !== "clodius" || s.factio >= 0) && (a !== "cicero" || s.factio <= 1));
  s.market = { cards: offerCards(s, 4), ally: allyChoice.length ? inst(s, pick(s, allyChoice)) : null, sold: [], removed: false };
  s.screen = "market";
  s.removing = false;
}
function drawCards(s, n) {
  const c = s.combat;
  for (let i = 0; i < n; i++) {
    if (c.hand.length >= RULES.maxHand) return;
    if (c.draw.length === 0) {
      if (c.discard.length === 0) return;
      c.draw = shuffle(s, c.discard);
      c.discard = [];
      log(s, "Je schudt je aflegstapel opnieuw.");
    }
    c.hand.push(c.draw.pop());
  }
}
function startCombat(s, id) {
  const def = ENEMIES[id];
  const max = id === "pompeius" ? pompeiusHp(s) : def.maxHp;
  const T = TERMS[def.arena];
  s.screen = "combat";
  s.combat = {
    enemy: { id, hp: max, max, block: 0, str: 0, weak: 0, vuln: 0, idx: 0, phase: 1 },
    hand: [],
    draw: shuffle(s, s.deck.map((c2) => ({ ...c2 }))),
    discard: [],
    exhaust: [],
    ap: 0,
    block: 0,
    str: 0,
    weak: 0,
    turn: 0,
    oratoryUsed: false,
    playedTurn: [],
    playedCombat: [],
    tyrannyCombat: 0,
    log: []
  };
  log(s, `${def.name}, ${def.title}. ${def.intro}`);
  if (id === "pompeius" && max > def.maxHp) log(s, `Pompeius is sterker dan verwacht: ${max} ${T.foeHp}.`, "bad");
  startPlayerTurn(s);
  if (s.screen !== "combat") return;
  const c = s.combat;
  if (s.relics.includes("kroon")) {
    c.block += RULES.kroonBlock;
    log(s, `Burgerkroon: +${RULES.kroonBlock} ${T.block}.`, "good");
  }
  if (s.office === "consul") {
    c.ap += 1;
    log(s, "Als Consul begin je met +1 Auctoritas.", "good");
  }
}
function finish(s, kind) {
  const arena = currentArena(s) ?? "senate";
  if (s.combat) s.stats.turns += s.combat.turn;
  s.screen = "end";
  s.end = { kind, arena };
}
function startPlayerTurn(s) {
  const c = s.combat;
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
    log(s, `Aanslag! Een dolk in de menigte: \u2212${dmg} Dignitas (niets houdt hem tegen).`, "tyr");
    if (s.hp <= 0) finish(s, "assassinated");
  }
}
function dealDamage(s, amount, pierce) {
  const e = s.combat.enemy;
  let d = amount;
  if (!pierce) {
    const a = Math.min(e.block, d);
    e.block -= a;
    d -= a;
  }
  e.hp = Math.max(0, e.hp - d);
  const def = ENEMIES[e.id];
  if (def.phase2 && e.phase === 1 && e.hp > 0 && e.hp <= e.max / 2) {
    const T = TERMS[def.arena];
    e.phase = 2;
    e.idx = 0;
    e.block += def.phase2.block;
    e.str += def.phase2.str;
    log(s, `${def.phase2.line} (+${def.phase2.block} ${T.block}, +${def.phase2.str} ${T.str})`, "bad");
  }
}
function playCard(s, uid) {
  const c = s.combat;
  if (!c || s.screen !== "combat" || s.event) return;
  const i = c.hand.findIndex((x) => x.uid === uid);
  if (i < 0) return;
  const card = c.hand[i];
  const def = CARDS[card.id];
  const cost = costOf(card, s);
  if (def.unplayable || cost > c.ap) return;
  const T = TERMS[currentArena(s)];
  c.ap -= cost;
  c.hand.splice(i, 1);
  s.stats.cardsPlayed++;
  const parts = [];
  for (const ef of effectsOf(card)) {
    if (c.enemy.hp <= 0) break;
    switch (ef.k) {
      case "dmg": {
        const v = previewDamage(s, card, ef.n);
        const times = ef.times ?? 1;
        for (let t = 0; t < times && c.enemy.hp > 0; t++) dealDamage(s, v, !!ef.pierce);
        parts.push(`${times > 1 ? `${times}\xD7 ` : ""}${v} ${T.dmg}${ef.pierce ? ` (${T.pierce})` : ""}`);
        break;
      }
      case "block": {
        const v = previewBlock(s, card, ef.n);
        c.block += v;
        parts.push(`+${v} ${T.block}`);
        break;
      }
      case "draw":
        drawCards(s, ef.n);
        parts.push(`trek ${ef.n}`);
        break;
      case "ap":
        c.ap += ef.n;
        parts.push(`+${ef.n} Auctoritas`);
        break;
      case "weak":
        c.enemy.weak += ef.n;
        parts.push(`rivaal ${ef.n} ${T.weak}`);
        break;
      case "vuln":
        c.enemy.vuln += ef.n;
        parts.push(`rivaal ${ef.n} ${T.vuln}`);
        break;
      case "enemyStr":
        c.enemy.str += ef.n;
        parts.push(`rivaal ${ef.n} ${T.str}`);
        break;
      case "str":
        c.str += ef.n;
        parts.push(`+${ef.n} ${T.str}`);
        break;
      case "heal":
        s.hp = Math.min(s.maxHp, s.hp + ef.n);
        parts.push(`+${ef.n} Dignitas`);
        break;
      case "denarii":
        s.denarii += ef.n;
        parts.push(`+${ef.n} Denarii`);
        break;
      case "tyranny":
        addTyranny(s, ef.n);
        s.stats.tyrannyPlayed++;
        c.tyrannyCombat++;
        break;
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
function winCombat(s) {
  const c = s.combat;
  const def = ENEMIES[c.enemy.id];
  log(s, `${def.name} is verslagen!`, "good");
  s.stats.turns += c.turn;
  s.notes = [];
  if (s.trouw.crassus !== void 0) changeTrouw(s, "crassus", c.playedCombat.includes("crassus") ? 1 : -1, c.playedCombat.includes("crassus") ? "is blij dat je zijn geld gebruikte" : "voelt zich genegeerd");
  if (def.arena === "senate" && c.tyrannyCombat === 0) changeTrouw(s, "cicero", 1, "bewondert je eerlijke overwinning");
  if (def.arena === "battle") changeTrouw(s, "labienus", 1, "viert de overwinning met je");
  const g = [];
  let ally = null;
  switch (def.id) {
    case "catulus":
      s.denarii += 20;
      setOffice(s, "praetor");
      g.push("+20 Denarii", `Je bent nu Praetor: +${RULES.praetorHp} maximale Dignitas`);
      ally = s.factio >= 2 ? "clodius" : "cicero";
      break;
    case "celtillus":
      s.denarii += 45;
      g.push("+45 Denarii aan buit");
      ally = "labienus";
      break;
    case "crixus":
      s.denarii += 30;
      g.push("+30 Denarii");
      ally = "crassus";
      break;
    case "cato":
      setOffice(s, "consul");
      shiftFactio(s, -1);
      g.push("De Senaat benoemt je tot Consul: +1 Auctoritas in beurt 1", "Factie schuift richting de Optimaten");
      ally = s.trouw.cicero === void 0 ? "cicero" : "clodius";
      break;
    case "pompeius":
      setOffice(s, "dictator");
      s.screen = "end";
      s.end = { kind: tyrannyInDeck(s) >= RULES.tyrantEnding ? "tyrant" : "triumph", arena: def.arena };
      return;
  }
  s.gains = g;
  s.reward = offerCards(s, 3);
  s.rewardAlly = ally && s.trouw[ally] === void 0 ? inst(s, ally) : null;
  s.screen = "reward";
}
function endTurn(s) {
  const c = s.combat;
  if (!c || s.screen !== "combat" || s.event) return;
  if (c.playedTurn.includes("clodius")) {
    const others = c.playedTurn.filter((id) => id !== "clodius" && CARDS[id].color === "intrigue").length;
    changeTrouw(s, "clodius", others > 0 ? 1 : -1, others > 0 ? "geniet van de chaos die jullie samen stoken" : "vindt je te braaf");
  }
  const traitors = c.hand.filter((x) => x.id === "verraad");
  if (traitors.length) {
    const dmg = traitors.length * RULES.verraadDmg;
    s.hp -= dmg;
    log(s, `Verraad in je hand (${traitors.map((t) => t.who ? allyName(t.who) : "?").join(", ")}): \u2212${dmg} Dignitas.`, "tyr");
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
  if (it.str) {
    e.str += it.str;
    log(s, `${def.name}: ${it.name}, +${it.str} ${T.str}.`, "bad");
  }
  if (it.attack !== void 0) {
    const per = intentDamage(e, it);
    const times = it.times ?? 1;
    let taken = 0;
    for (let t = 0; t < times; t++) {
      const a = Math.min(c.block, per);
      c.block -= a;
      taken += per - a;
    }
    s.hp -= taken;
    log(s, `${def.name}: ${it.name}, ${T.attack.toLowerCase()} ${times > 1 ? `${times}\xD7 ${per}` : per}. Je verliest ${taken} Dignitas.`, taken > 0 ? "bad" : "info");
  } else if (it.block) log(s, `${def.name}: ${it.name}, +${it.block} ${T.block}.`, "bad");
  if (it.weak) {
    c.weak += it.weak;
    log(s, `Je bent ${it.weak} beurt ${T.weak}.`, "bad");
  }
  e.weak = Math.max(0, e.weak - 1);
  e.vuln = Math.max(0, e.vuln - 1);
  e.idx++;
  if (s.hp <= 0) {
    s.hp = 0;
    finish(s, "defeat");
    return;
  }
  startPlayerTurn(s);
}
function runPrestige(s) {
  let p = OFFICES[s.office].prestige;
  if (s.end?.kind === "triumph") p += 1;
  return p;
}
function legacy(s, heirlooms) {
  const d = s.dyn;
  const p = runPrestige(s);
  const cards = s.deck.filter((c) => heirlooms.includes(c.uid) && !isCurse(c.id) && !isAlly(c.id)).slice(0, 2);
  const friends = Object.entries(s.trouw).filter(([id, t]) => id !== "julia" && !s.betrayed.includes(id) && t >= 4).sort((a, b) => b[1] - a[1]);
  const kind = s.end?.kind ?? "defeat";
  return {
    gens: d.gens,
    generation: d.generation + 1,
    prestige: d.prestige + p,
    history: [...d.history, { name: s.name, arch: s.arch, office: s.office, end: kind, prestige: p }],
    heirlooms: cards.map((c) => ({ id: c.id, up: c.up })),
    friend: friends[0]?.[0] ?? null,
    sin: kind === "tyrant" || kind === "assassinated" ? 1 : 0
  };
}
function reducer(prev, a) {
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
  const s = JSON.parse(JSON.stringify(prev));
  switch (a.type) {
    case "GO":
      go(s, a.node);
      break;
    case "PLAY":
      playCard(s, a.uid);
      break;
    case "END_TURN":
      endTurn(s);
      break;
    case "DISMISS_EVENT":
      s.event = null;
      break;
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
      s.reward = null;
      s.rewardAlly = null;
      s.combat = null;
      s.screen = "map";
      break;
    }
    case "EVENT_CHOOSE": {
      const n = s.at ? MAP[s.at] : null;
      if (s.screen !== "event" || !n?.eventId || s.eventResult) return prev;
      const opt = EVENTS[n.eventId].options[a.index];
      if (!opt || opt.req && opt.req(s)) return prev;
      s.notes = [];
      s.eventResult = opt.apply(s);
      break;
    }
    case "TO_MAP":
      if (s.screen === "event" && s.eventResult) {
        s.eventResult = null;
        s.screen = "map";
      } else if (s.screen === "market") {
        s.market = null;
        s.screen = "map";
      } else return prev;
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
    case "MARKET_REMOVE_MODE":
      if (s.screen === "market" && s.market && !s.market.removed) s.removing = a.on;
      break;
    case "MARKET_REMOVE": {
      const m = s.market;
      const i = s.deck.findIndex((x) => x.uid === a.uid);
      if (s.screen !== "market" || !m || m.removed || i < 0 || s.denarii < RULES.price.remove) return prev;
      const c = s.deck[i];
      if (isAlly(c.id)) {
        delete s.trouw[c.id];
      }
      s.denarii -= RULES.price.remove;
      s.deck.splice(i, 1);
      m.removed = true;
      s.removing = false;
      break;
    }
    case "VILLA_MODE":
      if (s.screen === "villa") s.villa = a.mode;
      break;
    case "VILLA_REST":
      if (s.screen !== "villa") return prev;
      s.hp = Math.min(s.maxHp, s.hp + RULES.restHeal);
      s.villa = null;
      s.screen = "map";
      break;
    case "VILLA_UPGRADE": {
      const c = s.deck.find((x) => x.uid === a.uid);
      if (s.screen !== "villa" || !c || c.up || isCurse(c.id)) return prev;
      c.up = true;
      s.villa = null;
      s.screen = "map";
      break;
    }
    case "VILLA_REMOVE": {
      const i = s.deck.findIndex((x) => x.uid === a.uid);
      if (s.screen !== "villa" || i < 0) return prev;
      const c = s.deck[i];
      if (isAlly(c.id)) delete s.trouw[c.id];
      s.deck.splice(i, 1);
      s.villa = null;
      s.screen = "map";
      break;
    }
    case "VILLA_RELIC":
      if (s.screen !== "villa" || s.relics.includes(a.id)) return prev;
      s.relics.push(a.id);
      s.villa = null;
      s.screen = "map";
      break;
  }
  return s;
}

// sim/sim2.ts
var PREF = ["veteranen", "filippica", "graanwet", "plebs", "pilum", "testudo", "mosmaiorum", "chantage", "oratio"];
var val = (s, c, m) => effectsOf(c).reduce((a, e) => a + (m === "dmg" && e.k === "dmg" ? previewDamage(s, c, e.n) * (e.times ?? 1) : m === "block" && e.k === "block" ? previewBlock(s, c, e.n) : 0), 0);
function act(s, p, seed) {
  if (s.event) return reducer(s, { type: "DISMISS_EVENT" });
  switch (s.screen) {
    case "map": {
      const av = availableNodes(s);
      return reducer(s, { type: "GO", node: av[(seed + s.visited.length) % av.length] });
    }
    case "reward": {
      if (s.rewardAlly) return reducer(s, { type: "PICK_REWARD", index: "ally" });
      const r = s.reward;
      let i = -1;
      if (p === "sometimes") i = r.findIndex((c2) => isTyrannyCard(c2.id));
      if (i < 0) for (const id of PREF) {
        i = r.findIndex((c2) => c2.id === id);
        if (i >= 0) break;
      }
      return reducer(s, { type: "PICK_REWARD", index: i < 0 ? null : i });
    }
    case "market": {
      const m = s.market;
      if (m.ally && !m.sold.includes(m.ally.uid) && s.denarii >= priceOf(m.ally)) return reducer(s, { type: "BUY", uid: m.ally.uid });
      const t = s.deck.find((c2) => c2.id === "tirannie");
      if (t && !m.removed && s.denarii >= 40) return reducer(s, { type: "MARKET_REMOVE", uid: t.uid });
      for (const id of PREF) {
        const c2 = m.cards.find((x) => x.id === id && !m.sold.includes(x.uid));
        if (c2 && s.denarii >= priceOf(c2)) return reducer(s, { type: "BUY", uid: c2.uid });
      }
      return reducer(s, { type: "TO_MAP" });
    }
    case "villa": {
      const t = s.deck.find((c2) => c2.id === "tirannie");
      if (s.hp < 30) return reducer(s, { type: "VILLA_REST" });
      if (t) return reducer(s, { type: "VILLA_REMOVE", uid: t.uid });
      const up = s.deck.find((c2) => ["veteranen", "pilum", "oratio", "testudo"].includes(c2.id) && !c2.up);
      return up ? reducer(s, { type: "VILLA_UPGRADE", uid: up.uid }) : reducer(s, { type: "VILLA_REST" });
    }
    case "event": {
      if (s.eventResult) return reducer(s, { type: "TO_MAP" });
      const ev = EVENTS[MAP[s.at].eventId];
      const order = ev.id === "rubicon" ? p === "sometimes" ? [0, 1] : [1, 0] : [0, 1, 2, 3].filter((i2) => p === "sometimes" || i2 !== 2);
      const i = order.find((k) => !ev.options[k].req || !ev.options[k].req(s));
      return reducer(s, { type: "EVENT_CHOOSE", index: i ?? 3 });
    }
  }
  const c = s.combat;
  const cand = c.hand.filter((x) => !CARDS[x.id].unplayable && costOf(x, s) <= c.ap && (!isTyrannyCard(x.id) || p === "sometimes" && tyrannyInDeck(s) < 2));
  const util = cand.find((x) => ["tribunen", "omkoping", "chantage", "filippica", "crassus", "mosmaiorum", "julia", "clodius"].includes(x.id));
  if (util) return reducer(s, { type: "PLAY", uid: util.uid });
  const it = currentIntent(c.enemy);
  const need = intentDamage(c.enemy, it) * (it.times ?? 1) - c.block;
  const per = (x, m) => val(s, x, m) / Math.max(1, costOf(x, s));
  const byB = cand.filter((x) => val(s, x, "block") > 0).sort((a, b) => per(b, "block") - per(a, "block"));
  const byD = cand.filter((x) => val(s, x, "dmg") > 0).sort((a, b) => per(b, "dmg") - per(a, "dmg"));
  const lethal = byD.find((x) => val(s, x, "dmg") >= c.enemy.hp + c.enemy.block);
  if (lethal) return reducer(s, { type: "PLAY", uid: lethal.uid });
  if (need > 0 && byB.length) return reducer(s, { type: "PLAY", uid: byB[0].uid });
  if (byD.length) return reducer(s, { type: "PLAY", uid: byD[0].uid });
  if (byB.length) return reducer(s, { type: "PLAY", uid: byB[0].uid });
  return reducer(s, { type: "END_TURN" });
}
for (const arch of ["populares", "optimaat", "generaal"]) for (const p of ["never", "sometimes"]) {
  const res = {};
  const where = {};
  let wins = 0, turns = 0, betr = 0, dev = 0;
  const N = 2e3;
  for (let seed = 1; seed <= N; seed++) {
    const dyn = { ...newDynasty(), prestige: 99 };
    let s = reducer(initialState(seed, dyn), { type: "START", seed, arch });
    let g = 0;
    while (s.screen !== "end" && g++ < 3e3) s = act(s, p, seed);
    const k = s.end?.kind ?? "stuck";
    res[k] = (res[k] ?? 0) + 1;
    if (k === "defeat" || k === "assassinated") where[s.at] = (where[s.at] ?? 0) + 1;
    if (k === "triumph" || k === "tyrant") wins++;
    turns += s.stats.turns;
    betr += s.betrayed.length;
    dev += Object.values(s.trouw).filter((t) => t === 5).length;
  }
  console.log(arch.padEnd(10), p.padEnd(9), "win", (wins / N * 100).toFixed(1) + "%", "beurten", (turns / N).toFixed(1), "verraad/run", (betr / N).toFixed(2), "toegewijd/run", (dev / N).toFixed(2), JSON.stringify(res), "verlies@", JSON.stringify(where));
}
