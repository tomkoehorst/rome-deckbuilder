// Het Forum als plek in de campagne: welke gebouwen deuren zijn naar welke spelmomenten,
// en waar de bekende Romeinen graag rondhangen. Pure gegevens, geen three.js.
// Coördinaten zijn die van de Forum-wandeling (forum/src/shared/layout.js): 1 = 1 m, +X oost, -Z noord.

export type Door = {
  title: string;            // wat je hier doet, in één regel
  text: string;             // korte uitleg
  actions: string[];        // actie-id's uit world.ts (actionsFor) die hier horen
  closed?: string;          // tekst als geen van die acties nu kan
};

// Gebouw-id (layout.js) -> deur. Gebouwen zonder deur tonen alleen hun beschrijving.
export const DOORS: Record<string, Door> = {
  "curia-julia": {
    title: "De Senaat",
    text: "Hier vergadert de Senaat. Als praetor of consul dien je hier een wet in en speel je de zitting uit met je kaarten.",
    actions: ["law"],
    closed: "Alleen een praetor of consul kan hier een wet indienen.",
  },
  rostra: {
    title: "Verkiezingen en het volk",
    text: "Vanaf de Rostra spreek je het volk toe. Hier begint je campagne voor een ambt, en hier kondig je spelen aan.",
    actions: ["election", "games"],
    closed: "Je hebt alle ambten al bekleed, of je moet eerst meer Faam verdienen.",
  },
  "basilica-julia": {
    title: "De rechtbank",
    text: "Onder de zuilen zitten de rechtbanken. Hier klaag je een rivaal aan en voer je een proces voor de jury.",
    actions: ["prosecute", "leraar", "eerstezaak", "c6zaak"],
    closed: "Er is nu niemand in Rome met genoeg Infamia om aan te klagen.",
  },
  "basilica-aemilia": {
    title: "De rechtbank",
    text: "Advocaten, geldwisselaars en getuigen. Ook hier kun je een proces beginnen.",
    actions: ["prosecute"],
    closed: "Er is nu niemand in Rome met genoeg Infamia om aan te klagen.",
  },
  "templum-castoris": {
    title: "Een bouwproject",
    text: "Tempels werden door rijke Romeinen gebouwd en hersteld, met hun naam op de gevel. Zet in Rome een gebouw neer: elk gebouw geeft je een kaart en een relic, tot een rivaal het opeist.",
    actions: ["build"],
  },
  "templum-concordiae": {
    title: "Een huwelijk",
    text: "De tempel van Concordia, de eendracht. Hier sluit je een huwelijk dat je huis met een machtige familie verbindt.",
    actions: ["marry"],
    closed: "Je bent al getrouwd.",
  },
  tabularium: {
    title: "Studeren",
    text: "Het staatsarchief: wetten, verdragen en senaatsbesluiten. Een goede plek om je vaardigheden te oefenen.",
    actions: ["study"],
  },
};

// Waar iemand graag staat (punt op of bij het plein).
export const SPOTS: Record<string, [number, number]> = {
  curia: [-36, -29],
  rostra: [-43, 3],
  aemilia: [18, -24],
  julia: [4, 19],
  castor: [50, 18],
  concordia: [-62, -14],
  regia: [84, -6],
  lacus: [-8, -4],
  saturnus: [-60, 22],
  family: [16, 10],
};

// Bekende personages: in de buurt van welk gebouw ze rondlopen.
export const HAUNTS: Record<string, keyof typeof SPOTS> = {
  cato: "curia",         // altijd in de Senaat
  pompeius: "rostra",    // houdt van het volk en de aandacht
  crassus: "castor",     // de bankiers zaten bij de tempel van Castor
  cicero: "aemilia",     // advocaat
  caesar: "regia",       // pontifex maximus vanaf 63 v.Chr.
  clodius: "lacus",      // midden tussen het volk
  catilina: "saturnus",  // bij de schatkist, altijd in geldnood
};
