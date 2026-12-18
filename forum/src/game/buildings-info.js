// Beschrijvingen van de gebouwen op het Forum Romanum, toestand ca. 14 n.Chr.
// Elke bron is een echte antieke tekst of een standaard moderne naslag.
// Afkortingen: RG = Res Gestae Divi Augusti; Suet. = Suetonius; Dio = Cassius Dio.
// Modern: Richardson = L. Richardson jr., A New Topographical Dictionary of Ancient Rome (1992);
// Platner-Ashby = S.B. Platner & T. Ashby, A Topographical Dictionary of Ancient Rome (1929);
// Claridge = A. Claridge, Rome. An Oxford Archaeological Guide (2e dr. 2010);
// Gorski & Packer = G.J. Gorski & J.E. Packer, The Roman Forum. A Reconstruction and Architectural Guide (2015).

export const PERIOD = {
  title: 'Forum Romanum',
  when: 'Augustus 14 n.Chr.',
  intro:
    'Je staat op het Forum in de zomer van het jaar 14, de maand waarin keizer Augustus sterft. ' +
    'In veertig jaar heeft hij, samen met zijn familie, bijna elk gebouw rond het plein laten herbouwen of afmaken. ' +
    'Veel wat je vandaag als ruïne ziet, bestaat nog niet: geen boog van Septimius Severus, geen tempel van Vespasianus, ' +
    'geen tempel van Antoninus en Faustina, geen zuil van Phocas, geen basilica van Maxentius.',
};

export const INFO = {
  'rostra': {
    name: 'Rostra Augusti',
    nl: 'Sprekersgestoelte',
    date: 'verplaatst door Caesar 44 v.Chr., voltooid onder Augustus',
    text: [
      'Het verhoogde podium waarvandaan magistraten het volk toespraken. De naam komt van de bronzen scheepssnavels (rostra) die er sinds 338 v.Chr. aan bevestigd waren, buit van de vloot van Antium.',
      'Caesar liet het gestoelte van de oude plek bij het Comitium naar de westkant van het plein verplaatsen, zodat de redenaar voortaan over de lengte van het Forum keek, recht op de plek waar later zijn eigen tempel kwam. Augustus maakte het af met een marmeren bekleding en een nieuwe rij snavels, misschien van de schepen van Actium.',
      'In 14 n.Chr. werd hier waarschijnlijk ook een van de lijkredes voor Augustus uitgesproken, door Drusus de Jongere.',
    ],
    certainty: 'Plek en afmetingen (ca. 24 x 12 m, ruim 3 m hoog) zijn goed bekend uit de opgraving; de precieze vorm van de bekroning is reconstructie.',
    sources: ['Livius 8.14.12', 'Cassius Dio 43.49', 'Suetonius, Augustus 100', 'Richardson, s.v. Rostra Augusti', 'Claridge pp. 77-79'],
  },
  'templum-saturni': {
    name: 'Aedes Saturni',
    nl: 'Tempel van Saturnus',
    date: 'gesticht 497 v.Chr., herbouwd 42 v.Chr. door L. Munatius Plancus',
    text: [
      'Een van de oudste tempels van Rome, gewijd aan Saturnus, god van de zaaiing en van de gouden tijd. In december begon hier het feest van de Saturnalia.',
      'In het hoge podium lag het aerarium, de staatskas van de Republiek, waar ook wetten en archiefstukken werden bewaard. Munatius Plancus, een veldheer van Caesar, liet de tempel met zijn oorlogsbuit herbouwen, een van de vele prestigeprojecten die Augustus bij zijn vrienden aanmoedigde.',
      'De acht zuilen die nu nog overeind staan zijn van een herbouw uit de vierde eeuw; in 14 n.Chr. stond hier nog de tempel van Plancus.',
    ],
    certainty: 'Podium en plattegrond zijn zeker; de zuilorde van de tempel van Plancus is onzeker (hier Ionisch, naar de latere herbouw).',
    sources: ['Suetonius, Augustus 29.5', 'Macrobius, Saturnalia 1.8.1', 'Platner-Ashby, s.v. Saturnus, Aedes', 'Richardson, s.v. Saturnus, Aedes'],
  },
  'templum-concordiae': {
    name: 'Aedes Concordiae Augustae',
    nl: 'Tempel van Concordia',
    date: 'herbouwd door Tiberius, ingewijd 16 januari 10 n.Chr.',
    text: [
      'De tempel van Eendracht stond tegen de helling van het Capitolium en had een ongewone vorm: de cella was breder dan diep (ca. 45 x 24 m), met een smallere voorhal ervoor. Zo paste een groot gebouw op een krappe plek.',
      'Tiberius herbouwde haar van de buit uit Germanië en wijdde haar in onder de naam Concordia Augusta. Ze was een museum op zich: Plinius somt schilderijen en beelden op die er stonden, van onder anderen Zeuxis en Nikias.',
      'De senaat vergaderde hier soms; in 63 v.Chr. hield Cicero hier, in de vorige tempel, zijn vierde rede tegen Catilina.',
    ],
    certainty: 'Plattegrond goed bekend uit opgraving en de marmeren stadsplattegrond (Forma Urbis); opstand en versiering deels gereconstrueerd uit bewaarde fragmenten van de kroonlijst.',
    sources: ['Ovidius, Fasti 1.637-650', 'Cassius Dio 55.8 en 56.25', 'Plinius, Naturalis Historia 34.73, 35.66, 36.196', 'Richardson, s.v. Concordia, Aedes', 'Claridge pp. 80-81'],
  },
  'tabularium': {
    name: 'Tabularium',
    nl: 'Staatsarchief (onderbouw van het Capitolium)',
    date: 'gebouwd 78 v.Chr. door Q. Lutatius Catulus',
    text: [
      'Een enorme muur van tufsteen en travertijn die de helling van het Capitolium tussen de twee toppen afsluit. Bovenop liep een galerij met arcaden, omlijst door halfzuilen: een van de vroegste voorbeelden van de combinatie boog en zuil die later het Colosseum kenmerkt.',
      'Een inscriptie noemt het "substructio et tabularium". Of hier echt het staatsarchief lag, is omstreden, maar de naam is gebleven. Het Palazzo Senatorio van Rome staat er vandaag bovenop.',
    ],
    certainty: 'Onderbouw en een deel van de arcade bestaan nog; de functie en de bovenste verdieping zijn onzeker.',
    sources: ['Inscriptie CIL VI 1314', 'Richardson, s.v. Tabularium', 'Claridge pp. 264-266'],
  },
  'carcer': {
    name: 'Carcer Tullianum',
    nl: 'Staatsgevangenis',
    date: 'kern 3e-2e eeuw v.Chr., gevel gerestaureerd ca. 40 v.Chr.',
    text: [
      'De enige gevangenis van Rome lag aan de voet van het Capitolium. Gevangenen zaten er niet om een straf uit te zitten, maar wachtten op hun proces of hun executie.',
      'Sallustius beschrijft het onderste vertrek, het Tullianum, als een ruimte van twaalf voet diep onder de grond, "afschrikwekkend door verwaarlozing, duisternis en stank". Daar werden de medeplichtigen van Catilina in 63 v.Chr. gewurgd, en daar stierven ook Jugurtha en Vercingetorix.',
    ],
    certainty: 'Het gebouw bestaat nog, nu onder de kerk San Giuseppe dei Falegnami.',
    sources: ['Sallustius, Catilina 55', 'Livius 1.33.8', 'Richardson, s.v. Carcer', 'Claridge p. 81'],
  },
  'curia-julia': {
    name: 'Curia Iulia',
    nl: 'Senaatsgebouw',
    date: 'begonnen door Caesar 44 v.Chr., ingewijd door Octavianus 28 augustus 29 v.Chr.',
    text: [
      'Hier vergaderde de senaat. Caesar liet de oude Curia Hostilia slopen en een nieuw gebouw neerzetten, dichter bij zijn eigen forum. Octavianus maakte het af en zette er na de zege bij Actium een gouden beeld van Victoria op een altaar in, buit uit Tarente.',
      'Het gebouw was hoog en eenvoudig: een rechthoekige zaal met aan weerszijden lage treden voor de zetels van de senatoren, een vloer van gekleurd marmer en een gevel van baksteen bekleed met stucwerk dat marmer nabootste. In 14 n.Chr. bespraken de senatoren hier het testament en de begrafenis van Augustus.',
      'De Curia die nu nog staat, is de herbouw door Diocletianus na een brand in 283, maar volgt de vorm van die van Augustus.',
    ],
    certainty: 'Maten (ca. 18 x 26 m, ruim 30 m hoog) van het bestaande gebouw; de Augustaanse voorganger had dezelfde plattegrond.',
    sources: ['Res Gestae 19', 'Cassius Dio 47.19, 51.22 en 56.31', 'Richardson, s.v. Curia Iulia', 'Claridge pp. 70-73'],
  },
  'comitium': {
    name: 'Comitium en Lapis Niger',
    nl: 'Vergaderplein van het volk',
    date: 'heiligdom 6e eeuw v.Chr., heringericht door Caesar en Augustus',
    text: [
      'Het oudste politieke hart van Rome: hier kwamen de burgers per curia bijeen, hier stond vroeger het sprekersgestoelte en voor de Curia het oude senaatsgebouw. Met de nieuwe Curia en de verplaatste Rostra is het in 14 n.Chr. vooral een plein voor de senaatstrap.',
      'In het plaveisel ligt een vak van zwart marmer, de Lapis Niger. Romeinen zagen het als een onheilsplek, volgens sommigen het graf van Romulus. Eronder ligt een zuiltje met de oudste bekende Latijnse inscriptie, een heilige wet uit de 6e eeuw v.Chr.',
    ],
    certainty: 'De zwarte plaveiing en het heiligdom eronder zijn opgegraven; de vorm van het Augustaanse Comitium is schematisch weergegeven.',
    sources: ['Festus p. 184 L', 'Dionysius van Halicarnassus 1.87.2', 'Inscriptie CIL I² 1', 'Richardson, s.v. Comitium en Niger Lapis'],
  },
  'basilica-aemilia': {
    name: 'Basilica Paulli (Aemilia)',
    nl: 'Basilica van de Aemilii',
    date: 'gesticht 179 v.Chr., herbouwd na brand van 14 v.Chr.',
    text: [
      'Een overdekte hal voor rechtspraak, handel en geldzaken. De familie Aemilius onderhield haar eeuwenlang. Na een brand in 14 v.Chr. betaalden Augustus en vrienden van Paullus Aemilius Lepidus de herbouw.',
      'Aan de pleinkant liep een portiek met twee verdiepingen van bogen. Daarachter lagen winkeltjes (tabernae), vooral van geldwisselaars. Augustus wijdde de portiek aan zijn kleinzoons en erfgenamen Gaius en Lucius Caesar, die beiden jong stierven.',
      'Plinius de Oudere rekende de basilica tot de drie mooiste gebouwen ter wereld, om haar zuilen van Phrygisch marmer.',
    ],
    certainty: 'Plattegrond (ca. 90 x 30 m) en delen van de gevel zijn bekend; het aantal bogen en de dakvorm zijn hier vereenvoudigd.',
    sources: ['Cassius Dio 54.24', 'Plinius, Naturalis Historia 36.102', 'Inscriptie CIL VI 36908 (Gaius en Lucius)', 'Gorski & Packer, hfst. Basilica Paulli'],
  },
  'basilica-julia': {
    name: 'Basilica Iulia',
    nl: 'Basilica van Julius',
    date: 'begonnen door Caesar 54 v.Chr., ingewijd 46 v.Chr., herbouwd en heringewijd 12 n.Chr.',
    text: [
      'Met ongeveer 100 bij 49 m het grootste gebouw aan het Forum. Hier zat het gerecht van de centumviri, dat erfeniszaken behandelde; vier rechtbanken konden er tegelijk zitting houden, gescheiden door gordijnen.',
      'Caesar liet de oude Basilica Sempronia slopen voor dit gebouw. Na een brand liet Augustus het vergroten en herbouwen; in zijn testament schreef hij dat het op naam van zijn kleinzoons Gaius en Lucius ingewijd moest worden, wat in 12 n.Chr. gebeurde.',
      'In de marmeren treden aan de pleinkant zijn nog spelborden gekrast: wachtenden speelden hier bordspellen.',
    ],
    certainty: 'Plattegrond zeker uit opgraving; de opstand met twee verdiepingen bogen en het aantal traveeën zijn hier vereenvoudigd.',
    sources: ['Res Gestae 20', 'Cassius Dio 56.27', 'Plinius de Jongere, Epistulae 6.33', 'Richardson, s.v. Basilica Iulia', 'Claridge pp. 87-89'],
  },
  'templum-divi-iuli': {
    name: 'Aedes Divi Iulii',
    nl: 'Tempel van de vergoddelijkte Julius Caesar',
    date: 'ingewijd 18 augustus 29 v.Chr.',
    text: [
      'Op de plek waar Caesar in 44 v.Chr. werd gecremeerd, bouwde Octavianus een tempel voor zijn adoptievader, die door de senaat tot god was verklaard. Het was de eerste tempel in Rome voor een vergoddelijkt mens.',
      'In de voorkant van het podium zat een halfronde nis met een altaar op de plek van de brandstapel. Het podium zelf was een tweede sprekersgestoelte, de Rostra ad Divi Iulii, versierd met de scheepssnavels van Actium. Zo keken de twee Rostra elkaar over het plein aan.',
      'In de cella stond een beeld van Caesar met een ster boven zijn hoofd, het sidus Iulium: de komeet die in 44 v.Chr. tijdens zijn spelen verscheen.',
    ],
    certainty: 'Alleen de betonnen kern van het podium bestaat nog. De zuilorde is onzeker (hier Ionisch); Vitruvius noemt de zuilen dicht opeen geplaatst (pycnostylos).',
    sources: ['Res Gestae 19 en 21', 'Cassius Dio 51.19 en 51.22', 'Vitruvius 3.3.2', 'Plinius, Naturalis Historia 2.93-94', 'Richardson, s.v. Divus Iulius, Aedes'],
  },
  'arcus-augusti': {
    name: 'Arcus Augusti',
    nl: 'Boog van Augustus',
    date: 'waarschijnlijk 19 v.Chr.',
    text: [
      'Een drievoudige triomfboog tussen de tempel van Caesar en die van Castor. Hij vierde de diplomatieke overwinning van 20 v.Chr., toen de Parthen de veldtekens teruggaven die zij in 53 v.Chr. van Crassus hadden buitgemaakt.',
      'Op de boog stond waarschijnlijk Augustus in een vierspan. Mogelijk hingen in de doorgangen de marmeren lijsten met alle consuls en triomfators (Fasti Capitolini), maar dat is omstreden.',
    ],
    certainty: 'Alleen funderingen zijn bewaard. Of dit de Actium-boog van 29 v.Chr. of de Parthische boog van 19 v.Chr. is, is in het onderzoek omstreden.',
    sources: ['Cassius Dio 51.19 en 54.8', 'Res Gestae 29', 'Richardson, s.v. Arcus Augusti', 'Claridge pp. 101-102'],
  },
  'templum-castoris': {
    name: 'Aedes Castoris',
    nl: 'Tempel van Castor en Pollux',
    date: 'gesticht 484 v.Chr., herbouwd door Tiberius, ingewijd 6 n.Chr.',
    text: [
      'De Dioscuren, tweelingzonen van Jupiter, zouden in 496 v.Chr. bij het meer Regillus voor Rome hebben meegevochten en daarna hun paarden hebben gedrenkt bij de bron van Juturna, hier vlakbij. Op die plek kwam hun tempel.',
      'Tiberius herbouwde haar in zijn naam en die van zijn overleden broer Drusus. Ze is groot en prachtig: acht Korinthische zuilen aan de voorkant, rondom zuilen, op een podium van zo\'n 7 m hoog. In het podium zaten kluizen waar het ijkbureau voor maten en gewichten en de bankkluizen van burgers lagen.',
      'De drie zuilen die nu nog staan, met hun kroonlijst, zijn van deze herbouw: wat je hier ziet, zie je in Rome nog steeds.',
    ],
    certainty: 'Goed bekend: drie zuilen staan nog (ca. 12,5 m hoog), plattegrond ca. 32 x 50 m uit opgraving.',
    sources: ['Livius 2.20 en 2.42', 'Cassius Dio 55.27', 'Suetonius, Tiberius 20', 'Richardson, s.v. Castor, Aedes', 'Claridge pp. 95-97'],
  },
  'regia': {
    name: 'Regia',
    nl: 'Ambtswoning van de pontifex maximus',
    date: 'oorsprong koningstijd, herbouwd 36 v.Chr. door Cn. Domitius Calvinus',
    text: [
      'Volgens de overlevering het huis van koning Numa. Later het kantoor van de pontifex maximus, de opperpriester. Caesar was pontifex maximus en woonde vlakbij; Augustus nam het ambt in 12 v.Chr. over.',
      'Het kleine, onregelmatige gebouw bewaarde de heilige schilden van Mars (ancilia) en de lansen van Mars. Domitius Calvinus herbouwde het in marmer met zijn buit uit Spanje.',
    ],
    certainty: 'De trapeziumvormige plattegrond is opgegraven; de opstand is reconstructie.',
    sources: ['Cassius Dio 48.42', 'Ovidius, Fasti 6.263-264', 'Richardson, s.v. Regia', 'Claridge pp. 102-103'],
  },
  'aedes-vestae': {
    name: 'Aedes Vestae',
    nl: 'Tempel van Vesta',
    date: 'heiligdom uit de koningstijd, hersteld na brand van 14 v.Chr.',
    text: [
      'Een ronde tempel met een eeuwig brandend vuur, het haardvuur van de staat. De ronde vorm herinnerde aan de hutten van het vroegste Rome. Er stond geen godenbeeld; wel bewaarde men er heilige voorwerpen, zoals het Palladium dat Aeneas uit Troje zou hebben meegebracht.',
      'Zes Vestaalse maagden hielden het vuur brandend. Ging het uit, dan was dat een onheilsteken voor heel Rome.',
    ],
    certainty: 'Ronde plattegrond (ca. 15 m doorsnee) zeker; de zichtbare resten zijn van de herbouw onder Julia Domna (ca. 200 n.Chr.).',
    sources: ['Ovidius, Fasti 6.257-282', 'Cassius Dio 54.24', 'Richardson, s.v. Vesta, Aedes', 'Claridge pp. 103-105'],
  },
  'atrium-vestae': {
    name: 'Atrium Vestae',
    nl: 'Huis van de Vestaalse maagden',
    date: 'Augustaanse fase na 12 v.Chr.',
    text: [
      'Hier woonden de zes Vestalinnen, rond een binnenhof. Toen Augustus in 12 v.Chr. pontifex maximus werd, bleef hij op de Palatijn wonen en schonk hij de oude ambtswoning, de domus publica, aan de Vestalen.',
      'Het grote atrium met vijvers dat je vandaag ziet, is veel later; in 14 n.Chr. was het complex kleiner.',
    ],
    certainty: 'De Augustaanse vorm is maar deels bekend; hier schematisch weergegeven.',
    sources: ['Cassius Dio 54.27', 'Richardson, s.v. Atrium Vestae', 'Claridge pp. 105-107'],
  },
  'lacus-curtius': {
    name: 'Lacus Curtius',
    nl: 'Het meer van Curtius',
    date: 'heiligdom uit de vroege Republiek, plaveisel herlegd ca. 9 v.Chr.',
    text: [
      'Een omheind, onbestraat vak midden op het plein. De Romeinen kenden er drie verhalen bij. Volgens het bekendste opende zich hier in 362 v.Chr. een afgrond die pas sloot toen de jonge Marcus Curtius zich met paard en wapens erin stortte, als offer voor Rome.',
      'In Augustus\' tijd wierpen mensen hier elk jaar munten in, als gelofte voor zijn gezondheid. De praetor L. Naevius Surdinus liet rond deze plek het plaveisel van het Forum vernieuwen; zijn inscriptie ligt er nog.',
    ],
    certainty: 'Plek en omheining zijn opgegraven.',
    sources: ['Livius 1.13 en 7.6', 'Varro, De lingua Latina 5.148-150', 'Suetonius, Augustus 57', 'Inscriptie CIL VI 1468'],
  },
  'milliarium-aureum': {
    name: 'Milliarium Aureum',
    nl: 'Gouden mijlpaal',
    date: 'opgericht door Augustus 20 v.Chr.',
    text: [
      'Een zuil bekleed met verguld brons, waarop de afstanden van Rome naar de belangrijkste steden van het rijk stonden. Augustus zette hem neer toen hij opzichter van de wegen rond Rome werd.',
      'Het gezegde dat alle wegen naar Rome leiden, past hier: symbolisch begonnen ze bij deze zuil.',
    ],
    certainty: 'De plek bij de Rostra is bekend uit bronnen; vorm en hoogte zijn onzeker.',
    sources: ['Cassius Dio 54.8', 'Plinius, Naturalis Historia 3.66', 'Richardson, s.v. Miliarium Aureum'],
  },
  'templum-iovis': {
    name: 'Aedes Iovis Optimi Maximi Capitolini',
    nl: 'Tempel van Jupiter op het Capitolium',
    date: 'gesticht 509 v.Chr., herbouwd en ingewijd 69 v.Chr. door Q. Lutatius Catulus',
    text: [
      'De belangrijkste tempel van Rome, voor Jupiter, Juno en Minerva samen, elk met een eigen cella. Hier eindigde elke triomftocht en hier legden de nieuwe consuls op 1 januari hun eerste offer.',
      'Na een brand in 83 v.Chr. werd ze herbouwd op het oude, zeer brede Etruskische plan (ca. 53 x 63 m). Catulus gaf het dak vergulde bronzen dakpannen, zodat de tempel boven het Forum uit glinsterde.',
    ],
    certainty: 'Het podium is deels opgegraven; de opstand is omstreden. Hier staat hij in de verte, op de zuidelijke top van het Capitolium.',
    sources: ['Livius 1.38 en 1.55', 'Plutarchus, Publicola 15', 'Tacitus, Historiae 3.72', 'Richardson, s.v. Iuppiter Optimus Maximus Capitolinus, Aedes'],
  },
};

export const GENERAL_SOURCES = [
  'Res Gestae Divi Augusti (Augustus\' eigen verslag van zijn daden)',
  'Suetonius, Het leven van Augustus',
  'Cassius Dio, Romeinse geschiedenis, boeken 43-56',
  'L. Richardson jr., A New Topographical Dictionary of Ancient Rome (1992)',
  'S.B. Platner & T. Ashby, A Topographical Dictionary of Ancient Rome (1929), online via LacusCurtius',
  'A. Claridge, Rome. An Oxford Archaeological Guide (2e dr. 2010)',
  'G.J. Gorski & J.E. Packer, The Roman Forum. A Reconstruction and Architectural Guide (2015)',
];
