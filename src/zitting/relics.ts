// Relics: blijvende voordelen uit ambten, vrienden, gebouwen en beloningen.
// Pure gegevens, zodat de Zitting ze kan toepassen zonder iets van de campagne te weten.
// De campagne bepaalt welke relics je bezit (zie src/campaign/relics.ts).

export type RelicEffect = {
  ap?: number;            // extra Auctoritas in de eerste beurt
  apEvery?: number;       // extra Auctoritas in elke beurt
  hand?: number;          // extra kaarten in je hand
  denarii?: number;       // extra denarii aan het begin
  pledgeAll?: number;     // elke groep begint met deze toezegging
  lean?: Record<string, number>; // groepen die vanaf het begin dichter bij jou staan
  rumorShield?: boolean;  // geruchten over Schandaal laten de zaal koud
  exposeShield?: number;  // de onthulling van de tegenstander kost zoveel stemmen minder
  applause?: number;      // extra stemmen bij Applaus
  retain?: number;        // zoveel kaarten blijven aan het eind van de beurt in je hand
  discount?: boolean;     // de eerste kaart van elke beurt kost 1 minder
  scandalStart?: number;  // je begint met minder (negatief) of meer Schandaal
  // Relics die maar bij één bouwplan werken
  gangBonus?: boolean;    // Wandelgang: bij Schandaal 3 of hoger krijgen je wandelgang-kaarten +1 verschuiving
  cashBonus?: number;     // Mos maiorum: ingewisselde toezeggingen leveren zoveel extra op
  rhythm?: boolean;       // Redenaar: je derde kaart van de beurt geeft +1 Auctoritas en trekt 1 kaart
  richCap?: boolean;      // Patronaat: je denarii tellen tot 6 keer 30 mee, en je begint met +20 denarii
};
export type Relic = { id: string; name: string; latin?: string; text: string; fx: RelicEffect; plan?: "schandaal" | "traditie" | "redenaar" | "patronaat" };

export const RELICS: Record<string, Relic> = {
  // ambten
  curulis: { id: "curulis", name: "Curulische zetel", latin: "Sella curulis", text: "Eerste beurt: +1 Auctoritas.", fx: { ap: 1 } },
  fasces: { id: "fasces", name: "Fasces", latin: "Twaalf lictoren", text: "Elke beurt +1 Auctoritas.", fx: { apEvery: 1 } },
  kas: { id: "kas", name: "De sleutel van het aerarium", text: "Begin elke zitting met +30 denarii.", fx: { denarii: 30 } },
  tribunaal: { id: "tribunaal", name: "Tribunaal van de praetor", text: "Elke groep begint met toezegging 1.", fx: { pledgeAll: 1 } },
  // vrienden
  catosegel: { id: "catosegel", name: "Cato's goedkeuring", text: "Geruchten over Schandaal laten de zaal koud.", fx: { rumorShield: true } },
  crassuskluis: { id: "crassuskluis", name: "Kluis van Crassus", text: "Begin elke zitting met +40 denarii.", fx: { denarii: 40 } },
  pompeiusbrief: { id: "pompeiusbrief", name: "Brief van Pompeius", text: "Pompeianen en Oud-officieren staan 1 dichter bij jou.", fx: { lean: { pompeianen: 1, veteranen: 1 } } },
  ciceropen: { id: "ciceropen", name: "Cicero's schrijfstift", text: "Je hand heeft 1 kaart extra.", fx: { hand: 1 } },
  caesarcharme: { id: "caesarcharme", name: "Caesars charme", text: "Jonge honden en Achterbank staan 1 dichter bij jou.", fx: { lean: { jongeren: 1, twijfelaars: 1 } } },
  clodiusbende: { id: "clodiusbende", name: "Bende van Clodius", text: "Applaus levert +1 extra stem op, de onthulling van je tegenstander kost 1 minder.", fx: { applause: 1, exposeShield: 1 } },
  // gebouwen (zie src/campaign/relics.ts)
  tempelrelic: { id: "tempelrelic", name: "Zegen van de tempel", text: "Elke groep begint met toezegging 1.", fx: { pledgeAll: 1 } },
  aquaductrelic: { id: "aquaductrelic", name: "Het water van Rome", text: "De eerste kaart van elke beurt kost 1 minder.", fx: { discount: true } },
  theaterrelic: { id: "theaterrelic", name: "Applaus van het theater", text: "Applaus levert +1 extra stem op, en Stadsvolk en Achterbank staan 1 dichter bij jou.", fx: { applause: 1, lean: { twijfelaars: 1 } } },
  // plan-relics: alleen sterk met het bijbehorende bouwplan
  vuilehanden: { id: "vuilehanden", name: "Vuile handen", plan: "schandaal", text: "Bij Schandaal 3 of hoger krijgen je wandelgang-kaarten +1 verschuiving. Schandaal wordt een wapen.", fx: { gangBonus: true } },
  ereschuld: { id: "ereschuld", name: "Het schuldboek van de gens", plan: "traditie", text: "Elke toezegging die je inwisselt levert 1 extra op.", fx: { cashBonus: 1 } },
  ritme: { id: "ritme", name: "Cadans van Hortensius", plan: "redenaar", text: "Je derde kaart van elke beurt geeft +1 Auctoritas en trekt een kaart.", fx: { rhythm: true } },
  register: { id: "register", name: "Cliëntenregister", plan: "patronaat", text: "Je denarii tellen tot 6 keer 30 mee en je begint met +20 denarii.", fx: { richCap: true, denarii: 20 } },
  havenrelic: { id: "havenrelic", name: "Kaden vol schepen", text: "Begin elke zitting met +20 denarii.", fx: { denarii: 20 } },
  marktrelic: { id: "marktrelic", name: "Het oor van de kooplui", text: "Ridders staan 1 dichter bij jou.", fx: { lean: { ridders: 1 } } },
  basilieksrelic: { id: "basilieksrelic", name: "Een eigen rechtszaal", text: "De onthulling van je tegenstander kost 1 stem minder.", fx: { exposeShield: 1 } },
  badrelic: { id: "badrelic", name: "Gesprekken in het bad", text: "Oude adel en Achterbank staan 1 dichter bij jou.", fx: { lean: { adel: 1, twijfelaars: 1 } } },
  // buren op de plattegrond
  recht_goden: { id: "recht_goden", name: "Geheiligd recht", text: "Tempel naast basiliek: geruchten over Schandaal laten de zaal koud.", fx: { rumorShield: true } },
  handelsroute: { id: "handelsroute", name: "Handelsroute", text: "Haven naast marktplein: begin elke zitting met +30 denarii.", fx: { denarii: 30 } },
  brood_spelen: { id: "brood_spelen", name: "Brood en spelen", text: "Theater naast marktplein: Applaus levert +1 extra stem op.", fx: { applause: 1 } },
  stromend_water: { id: "stromend_water", name: "Stromend water", text: "Aquaduct naast badhuis: Stadsvolk en Platteland staan 1 dichter bij jou.", fx: { lean: { midden: 1, platteland: 1 } } },
  // beloningen
  voorbereid: { id: "voorbereid", name: "Wasplaatje met aantekeningen", text: "Eén kaart blijft aan het eind van je beurt in je hand.", fx: { retain: 1 } },
  bondgenoten: { id: "bondgenoten", name: "Ring van een bondgenoot", text: "Oude adel en Ridders staan 1 dichter bij jou.", fx: { lean: { adel: 1, ridders: 1 } } },
  schild: { id: "schild", name: "Een schone naam", text: "Je begint met 1 Schandaal minder (nooit onder nul).", fx: { scandalStart: -1 } },
  gouden: { id: "gouden", name: "Gouden tong van Hortensius", text: "Je hand heeft 1 kaart extra.", fx: { hand: 1 } },
  wasmasker: { id: "wasmasker", name: "Wasmasker van een voorvader", latin: "Imago", text: "Applaus levert +1 extra stem op.", fx: { applause: 1 } },
};

/** Optelsom van alle effecten van de relics die je bezit. */
export function relicFx(ids: string[] | undefined): Required<Omit<RelicEffect, "lean">> & { lean: Record<string, number> } {
  const t = { gangBonus: false, cashBonus: 0, rhythm: false, richCap: false, ap: 0, apEvery: 0, hand: 0, denarii: 0, pledgeAll: 0, lean: {} as Record<string, number>, rumorShield: false, exposeShield: 0, applause: 0, retain: 0, discount: false, scandalStart: 0 };
  for (const id of ids ?? []) {
    const f = RELICS[id]?.fx; if (!f) continue;
    t.ap += f.ap ?? 0; t.apEvery += f.apEvery ?? 0; t.hand += f.hand ?? 0; t.denarii += f.denarii ?? 0;
    t.pledgeAll += f.pledgeAll ?? 0; t.exposeShield += f.exposeShield ?? 0; t.applause += f.applause ?? 0; t.retain += f.retain ?? 0; t.scandalStart += f.scandalStart ?? 0;
    if (f.rumorShield) t.rumorShield = true;
    if (f.discount) t.discount = true;
    if (f.gangBonus) t.gangBonus = true; if (f.rhythm) t.rhythm = true; if (f.richCap) t.richCap = true; t.cashBonus += f.cashBonus ?? 0;
    for (const [g, n] of Object.entries(f.lean ?? {})) t.lean[g] = (t.lean[g] ?? 0) + n;
  }
  return t;
}
