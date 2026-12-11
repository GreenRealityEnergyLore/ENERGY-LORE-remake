(function () {
  "use strict";

  function zaznam(hodnota, jednotka, zdroj, rok, poznamka, extra) {
    return Object.assign({
      hodnota: hodnota,
      jednotka: jednotka,
      zdroj: zdroj,
      rok: rok,
      poznamka: poznamka,
      overit: true
    }, extra || {});
  }

  var zdroje = {
    icct: {
      nazov: "ICCT — životný cyklus vozidiel v Európe",
      odkaz: "https://theicct.org/publication/electric-car-lifecycle-analysis-emissions-europe-jul24/"
    },
    battery: {
      nazov: "Geotab — analýza degradácie batérií",
      odkaz: "https://www.geotab.com/blog/ev-battery-health/"
    },
    electricityMaps: {
      nazov: "Electricity Maps — uhlíková intenzita elektriny",
      odkaz: "https://app.electricitymaps.com/map"
    },
    ember: {
      nazov: "Ember — Electricity Data Explorer",
      odkaz: "https://ember-energy.org/data/electricity-data-explorer/"
    },
    epa: {
      nazov: "US EPA — výpočty emisií palív",
      odkaz: "https://www.epa.gov/greenvehicles/greenhouse-gas-emissions-typical-passenger-vehicle"
    },
    energy: {
      nazov: "Pracovný odhad pre vzdelávaciu hru",
      odkaz: "https://ember-energy.org/data/electricity-data-explorer/"
    },
    eia: {
      nazov: "US EIA — energia v palivách",
      odkaz: "https://www.eia.gov/energyexplained/units-and-calculators/"
    },
    car: {
      nazov: "Orientačný rozsah podľa bežných údajov výrobcov a spotreby",
      odkaz: "https://www.spritmonitor.de/"
    },
    tree: {
      nazov: "US EPA — kalkulačka ekvivalentov skleníkových plynov",
      odkaz: "https://www.epa.gov/energy/greenhouse-gas-equivalencies-calculator"
    },
    flight: {
      nazov: "ICAO — kalkulačka emisií z letov",
      odkaz: "https://www.icao.int/environmental-protection/CarbonOffset/Pages/default.aspx"
    }
  };

  var krajiny = {
    Slovensko: { kod: "SK", intenzita: 120, podiel: { slnko: [3, 5], voda: [15, 20], vietor: [0, 1] } },
    "Francúzsko": { kod: "FR", intenzita: 55, podiel: { slnko: [4, 6], voda: [11, 14], vietor: [9, 11] } },
    Nemecko: { kod: "DE", intenzita: 380, podiel: { slnko: [14, 17], voda: [3, 5], vietor: [28, 32] } },
    "Poľsko": { kod: "PL", intenzita: 650, podiel: { slnko: [10, 13], voda: [1, 2], vietor: [13, 16] } },
    "Nórsko": { kod: "NO", intenzita: 30, podiel: { slnko: [0, 1], voda: [88, 92], vietor: [10, 13] } },
    EU: { kod: "EU", intenzita: null, podiel: { slnko: [10, 12], voda: [12, 14], vietor: [17, 19] } }
  };

  var zdrojMixu = function (kod) {
    return kod === "EU" ? zdroje.ember : zdroje.electricityMaps;
  };

  Object.keys(krajiny).forEach(function (nazov) {
    var krajina = krajiny[nazov];
    var zdroj = zdrojMixu(krajina.kod);
    krajina.emisieNabijania = zaznam(
      krajina.intenzita,
      "g CO2/kWh",
      zdroj,
      "2024–2025",
      "Orientačná intenzita výroby elektriny. Overiť aktuálny ročný priemer pred vydaním."
    );
    krajina.podielyVyroby = {};
    ["slnko", "voda", "vietor"].forEach(function (zdrojEnergie) {
      krajina.podielyVyroby[zdrojEnergie] = zaznam(
        krajina.podiel[zdrojEnergie],
        "%",
        zdroje.ember,
        "2024",
        "Orientačný podiel na výrobe elektriny; rozsah je odhad a vyžaduje overenie."
      );
    });
    delete krajina.intenzita;
    delete krajina.podiel;
  });

  window.GameData = {
    gameName: "Energy Lore",
    gameNameUpper: "ENERGY LORE",
    headerKickers: {
      intro: "KVÍZ O ELEKTROMOBILOCH",
      vehicleChoice: "KVÍZ O ELEKTROMOBILOCH",
      garage: "KVÍZ O ELEKTROMOBILOCH",
      tutorial: "KVÍZ O ELEKTROMOBILOCH",
      phase1: "FÁZA 1 · ČÍSLA",
      phase2: "FÁZA 2 · FAKT ALEBO MÝTUS",
      phase3: "FÁZA 3 · AI ASISTENT",
      results: "VÝSLEDKY"
    },
    transitions: {
      phase1: {
        kicker: "FÁZA 1 · ČÍSLA",
        title: "Začíname s číslami",
        body: "Odhadneš päť čísel o elektromobiloch a emisiách. Každé kolo ti ukáže, ako blízko si bol.",
        button: "PREJSŤ NA FÁZU 1"
      },
      phase2: {
        kicker: "FÁZA 2 · FAKT ALEBO MÝTUS",
        title: "Teraz posúdiš 6 tvrdení",
        body: "Uvidíš tvrdenia z rôznych zdrojov. Rozhodni, či ide o FAKT, MÝTUS alebo NEVIEM.",
        button: "PREJSŤ NA FÁZU 2"
      },
      phase3: {
        kicker: "FÁZA 3 · AI ASISTENT",
        title: "Overme aj odpovede AI",
        body: "AI môže znieť presvedčivo a predsa sa mýliť. Skontroluješ tri tvrdenia o elektromobiloch.",
        button: "PREJSŤ NA FÁZU 3"
      },
      results: {
        kicker: "VÝSLEDKY",
        title: "Dokončil si všetky tri fázy",
        body: "Pozri si výsledok a pripomeň si, ako si overovať tvrdenia.",
        button: "ZOBRAZIŤ VÝSLEDKY"
      }
    },
    progressSteps: [
      "Čísla 1", "Čísla 2", "Čísla 3", "Čísla 4", "Čísla 5",
      "Tvrdenie 1", "Tvrdenie 2", "Tvrdenie 3", "Tvrdenie 4",
      "Tvrdenie 5", "Tvrdenie 6", "Tvrdenie 7", "Tvrdenie 8", "Tvrdenie 9"
    ],
    screens: {
      intro: {
        kicker: "Začíname",
        title: "Energia mení svet. Over si, čo je fakt.",
        body: "Odhadni čísla o elektromobiloch a emisiách. Rozhodni, či sú tvrdenia fakt alebo mýtus. Každá odpoveď ti ukáže, čo hovoria údaje.",
        button: "ZAČAŤ HRU"
      },
      vehicleChoice: {
        kicker: "Porovnávanie",
        title: "Chceš v hre porovnávať s autom?",
        body: "Voľbu môžeš kedykoľvek zmeniť.",
        choices: [
          {
            id: "yes",
            title: "ÁNO, VYBRAŤ AUTO",
            description: "Vyber auto zo zoznamu alebo zadaj vlastnú spotrebu."
          },
          {
            id: "no",
            title: "NIE, BEZ AUTA",
            description: "Hra bude pokračovať bez porovnávania s autom."
          }
        ]
      },
      garage: {
        kicker: "Garáž",
        title: "Vyber si svoje vozidlo",
        body: "Tu si neskôr vyberieš auto, s ktorým sa vydáš na cestu. Výber zatiaľ slúži len na ukážku obrazovky.",
        button: "POKRAČOVAŤ"
      },
      tutorial: {
        kicker: "Ako sa hrá",
        title: "Tipuj, čítaj, overuj",
        body: "Najprv odhadneš niekoľko čísel. Potom rozhodneš, či sú tvrdenia fakt alebo mýtus. Po každej odpovedi dostaneš vysvetlenie.",
        button: "ZAČAŤ VÝZVU"
      },
      transition: {
        kicker: "Pokračovanie",
        title: "Ďalšia časť hry",
        body: "Pokračuj, keď budeš pripravený.",
        button: "POKRAČOVAŤ"
      },
      phase1: {
        kicker: "Fáza 1 · Odhady",
        title: "Tipni číslo",
        body: "Päť kôl s orientačnými bodmi, nápovedami a vysvetlením každého výsledku.",
        button: "ĎALEJ"
      },
      phase2: {
        kicker: "Fáza 2 · Tvrdenia",
        title: "Fakt alebo mýtus?",
        body: "Tu budeš posudzovať tvrdenia z rôznych zdrojov a po každej voľbe uvidíš vysvetlenie.",
        button: "ĎALEJ"
      },
      phase3: {
        kicker: "Fáza 3 · AI asistent",
        title: "Over aj odpoveď umelej inteligencie",
        body: "Aj odpoveď od AI sa oplatí skontrolovať. V tejto časti budeš hľadať dôkazy a zdroje.",
        button: "K VÝSLEDKOM"
      },
      results: {
        kicker: "Cieľ",
        title: "Každá cesta vedie k poznaniu",
        body: "Hotovo! Body sú len pre radosť. Najdôležitejšie je, čo si sa naučil a ako si vieš overiť ďalšie tvrdenie.",
        button: "HRAŤ ZNOVU"
      }
    },
    zdroje: zdroje,
    hlavneCisla: {
      emisieBenzin: zaznam(
        23.5, "kg CO2e/100 km", zdroje.icct, "2025–2044",
        "Orientačný celoživotný priemer EÚ: výroba auta a paliva, údržba a 20 rokov prevádzky. Zodpovedá 235 g/km."
      ),
      emisieElektro: zaznam(
        6.3, "kg CO2e/100 km", zdroje.icct, "2025–2044",
        "Orientačný celoživotný priemer EÚ vrátane batérie, údržby a elektriny z priemerného mixu EÚ. Mix budúcich rokov je neistý."
      ),
      rocnaStrataKapacityBaterie: zaznam(
        2.3, "%/rok", zdroje.battery, "2024",
        "Zjednodušený priemerný odhad; skutočná degradácia závisí od batérie, používania a klímy."
      ),
      predvolenyRocnyNajazd: zaznam(
        15000, "km/rok", zdroje.icct, "2024",
        "Predvolená hodnota pre výpočty hry. Nie je to univerzálny priemer pre každého vodiča."
      ),
      rocnaUsporaModelova: zaznam(
        2.58, "t CO2e/rok", zdroje.icct, "2025–2044",
        "Výsledok modelového výpočtu pri nájazde 15 000 km za rok; zaokrúhlene približne 2,6 t."
      ),
      spotrebaElektromobilu: zaznam(
        17, "kWh/100 km", zdroje.car, "2024",
        "Orientačná spotreba na porovnávacie výpočty; mení sa podľa auta, počasia a jazdy."
      )
    },
    emisiePodlaKrajinyNabijania: krajiny,
    uvod: {
      temaNadpis: "VYBER SI TÉMU",
      temy: [
        { id: "elektromobily", nazov: "Elektromobily", dostupna: true, stav: "AKTÍVNA" },
        { id: "slnko", nazov: "Slnko", dostupna: false, stav: "ČOSKORO" },
        { id: "vietor", nazov: "Vietor", dostupna: false, stav: "ČOSKORO" },
        { id: "voda", nazov: "Voda", dostupna: false, stav: "ČOSKORO" }
      ],
      tutorialButton: "SKÚSIŤ TUTORIÁL"
    },
    garaz: {
      title: "Čím jazdíš?",
      description: "Vyber auto zo zoznamu alebo zadaj vlastnú spotrebu. Odhad ukáže emisie pri jazde, nie pri výrobe auta.",
      chooseCar: "VYBER AUTO",
      customCar: "ZADAŤ VLASTNÉ AUTO",
      customName: "Názov auta",
      fuelType: "DRUH POHONU",
      consumption: "SPOTREBA",
      annualMileage: "ROČNÝ NÁJAZD",
      chargingCountry: "MIX ELEKTRINY NA NABÍJANIE",
      emissionsPer100: "EMISIE NA 100 KM",
      emissionsPerYear: "EMISIE ZA ROK",
      energyComparison: "JE TO AKO…",
      compareHeading: "VYSKÚŠAJ INÉ AUTO",
      compareSelect: "Vyber auto na porovnanie",
      compareButton: "POROVNAŤ AUTO",
      skipButton: "PRESKOČIŤ GARÁŽ",
      continueButton: "POKRAČOVAŤ DO HRY",
      customButton: "VYPOČÍTAŤ MOJE AUTO",
      emissionsNote: "Odhad emisií z paliva alebo nabíjania. Nezahŕňa výrobu auta ani batérie.",
      combustionNote: "Emisie z priameho spaľovania paliva. Nezahŕňajú výrobu auta ani paliva.",
      electricNote: "Pri elektromobile ide o emisie výroby elektriny pre nabíjanie. Predvolené je Slovensko.",
      pluginNote: "Emisie závisia od toho, koľko kilometrov jazdíš na elektrinu a koľko na benzín.",
      pluginShareLabel: "PODIEL JÁZD NA ELEKTRINU",
      pluginShareHelp: "Zvyšok trasy sa počíta ako jazda na benzín.",
      fuelEmissions: "EMISIE Z BENZÍNU",
      chargingEmissions: "EMISIE Z NABÍJANIA",
      customValidation: "Zadaj názov a platnú spotrebu väčšiu ako nula."
    },
    tutor: {
      title: "Ako sa hrá",
      steps: [
        {
          title: "Odhadni číslo",
          text: "Posuň jazdec tam, kde podľa teba leží správna hodnota. Počas hry môžeš použiť aj šípky na klávesnici.",
          visual: "slider"
        },
        {
          title: "Zbieraj body",
          text: "Čím bližšie je tvoj odhad k správnemu číslu, tým viac bodov získaš. Body sú len pre radosť.",
          visual: "points"
        },
        {
          title: "Rozhodni sa",
          text: "Prečítaj tvrdenie a vyber FAKT alebo MÝTUS. Potom si pozri vysvetlenie.",
          visual: "claim"
        }
      ],
      promise: "Nemôžeš prehrať. Za každú odpoveď sa niečo naučíš.",
      nextButton: "ĎALŠÍ KROK",
      finishButton: "VYBRAŤ POROVNÁVANIE"
    },
    paliva: {
      benzin: zaznam(2.3, "kg CO2/l", zdroje.epa, "2024", "Približné emisie CO2 pri spálení jedného litra benzínu; nezahŕňa celý životný cyklus."),
      nafta: zaznam(2.65, "kg CO2/l", zdroje.epa, "2024", "Približné emisie CO2 pri spálení jedného litra nafty; nezahŕňa celý životný cyklus."),
      energiaBenzinu: zaznam(8.9, "kWh/l", zdroje.eia, "2024", "Orientačný energetický obsah benzínu; použitý len na prirovnanie spotrebovanej energie."),
      energiaNafty: zaznam(9.8, "kWh/l", zdroje.eia, "2024", "Orientačný energetický obsah nafty; použitý len na prirovnanie spotrebovanej energie.")
    },
    prirovnaniaEnergie: [
      {
        id: "pranie-40",
        hodnota: [0.8, 1],
        jednotka: "kWh/pranie",
        zdroj: zdroje.energy,
        rok: "2024",
        poznamka: "Spotreba závisí od práčky a programu. Pri 17 kWh približne 17 až 21 praní.",
        overit: true,
        tvary: {
          jeden: "pranie pri 40 °C",
          niekolko: "prania pri 40 °C",
          vela: "praní pri 40 °C"
        }
      },
      {
        id: "nabitie-telefonu",
        hodnota: 0.015,
        jednotka: "kWh/nabitie",
        zdroj: zdroje.energy,
        rok: "2024",
        poznamka: "Hrubý odhad vrátane strát pri nabíjaní; závisí od telefónu a nabíjačky.",
        overit: true,
        tvary: {
          jeden: "nabitie telefónu",
          niekolko: "nabitia telefónu",
          vela: "nabití telefónu"
        }
      },
      {
        id: "led-svietenie",
        hodnota: 0.01,
        jednotka: "kWh/hodinu",
        zdroj: zdroje.energy,
        rok: "2024",
        poznamka: "Desaťwattová žiarovka spotrebuje za hodinu 0,01 kWh.",
        overit: true,
        tvary: {
          jeden: "hodina svietenia LED žiarovky",
          niekolko: "hodiny svietenia LED žiarovky",
          vela: "hodín svietenia LED žiarovky"
        }
      },
      {
        id: "chladnicka",
        hodnota: 300,
        jednotka: "kWh/rok",
        zdroj: zdroje.energy,
        rok: "2024",
        poznamka: "Orientačná ročná spotreba; výrazne závisí od modelu a používania.",
        overit: true,
        tvary: {
          jeden: "deň chodu chladničky",
          niekolko: "dni chodu chladničky",
          vela: "dní chodu chladničky"
        },
        prepocetKWhNaDen: 300 / 365
      },
      {
        id: "televizia",
        hodnota: 0.1,
        jednotka: "kWh/hodinu",
        zdroj: zdroje.energy,
        rok: "2024",
        poznamka: "Orientačná spotreba televízora za hodinu; závisí od modelu a jasu.",
        overit: true,
        tvary: {
          jeden: "hodina sledovania TV",
          niekolko: "hodiny sledovania TV",
          vela: "hodín sledovania TV"
        }
      },
      {
        id: "notebook",
        hodnota: 0.05,
        jednotka: "kWh/hodinu",
        zdroj: zdroje.energy,
        rok: "2024",
        poznamka: "Orientačná spotreba notebooku počas práce; závisí od zariadenia a záťaže.",
        overit: true,
        tvary: {
          jeden: "hodina práce na notebooku",
          niekolko: "hodiny práce na notebooku",
          vela: "hodín práce na notebooku"
        }
      },
      {
        id: "umyvacka-riadu",
        hodnota: 1,
        jednotka: "kWh/cyklus",
        zdroj: zdroje.energy,
        rok: "2024",
        poznamka: "Orientačná spotreba jedného cyklu; závisí od programu a spotrebiča.",
        overit: true,
        tvary: {
          jeden: "cyklus umývačky riadu",
          niekolko: "cykly umývačky riadu",
          vela: "cyklov umývačky riadu"
        }
      }
    ],
    prirovnaniaEmisii: [
      zaznam(
        { min: 10, max: 15 }, "letov",
        zdroje.flight, "2024",
        "Hrubý odhad pre úsporu 2,6 t CO2e; trasa Bratislava–Londýn a výsledok kalkulačky treba overiť.",
        {
          tvary: {
            jeden: "spiatočný let z Bratislavy do Londýna",
            niekolko: "spiatočné lety z Bratislavy do Londýna",
            vela: "spiatočných letov z Bratislavy do Londýna"
          },
          overit: true
        }
      ),
      zaznam(
        { min: 100, max: 130 }, "stromorokov",
        zdroje.tree, "2024",
        "Približne 20–25 kg CO2 zachytených jedným stromom za rok; závisí od druhu a veku stromu.",
        {
          tvary: {
            jeden: "rok viazania CO2 jedným stromom",
            niekolko: "roky viazania CO2 jedným stromom",
            vela: "rokov viazania CO2 jedným stromom"
          },
          overit: true
        }
      )
    ],
    porovnanieSpotreby: {
      benzinNa100Km: zaznam(
        6.5, "l/100 km", zdroje.car, "2024",
        "Orientačná spotreba benzínového auta použitá na porovnanie energie."
      ),
      energiaBenzinuNa100Km: zaznam(
        58, "kWh/100 km", zdroje.eia, "2024",
        "Odhad energie v 6,5 litroch benzínu; závisí od zvoleného energetického prepočtu."
      ),
      pomerEnergieBenzinKuElektro: zaznam(
        58 / 17, "násobok", zdroje.eia, "2024",
        "Pri porovnaní 58 kWh v benzíne a 17 kWh spotreby elektromobilu vychádza približne 3,4-násobok."
      )
    },
    auta: [
      {
        id: "male-benzinove-mestske",
        nazov: "Malé benzínové mestské auto",
        priklady: ["Toyota Aygo X", "Hyundai i10"],
        spotreba: zaznam({ min: 4.5, max: 6.5 }, "l/100 km", zdroje.car, "2024", "Orientačný rozsah; overiť pre konkrétny model a jazdné podmienky.")
      },
      {
        id: "kompakt-benzin",
        nazov: "Kompaktné benzínové auto",
        priklady: ["Škoda Octavia", "Toyota Corolla"],
        spotreba: zaznam({ min: 5, max: 8 }, "l/100 km", zdroje.car, "2024", "Rozsah pre bežné verzie; motorizácia a jazda menia výsledok.")
      },
      {
        id: "kompakt-diesel",
        nazov: "Kompaktné dieselové auto",
        priklady: ["Škoda Octavia", "Volkswagen Golf"],
        spotreba: zaznam({ min: 4, max: 7 }, "l/100 km", zdroje.car, "2024", "Rozsah pre bežné verzie; motorizácia a jazda menia výsledok.")
      },
      {
        id: "suv-benzin",
        nazov: "SUV s benzínovým motorom",
        priklady: ["Škoda Karoq", "Toyota RAV4"],
        spotreba: zaznam({ min: 6, max: 11 }, "l/100 km", zdroje.car, "2024", "Široký orientačný rozsah podľa veľkosti, motora a podmienok.")
      },
      {
        id: "suv-diesel",
        nazov: "SUV s dieselovým motorom",
        priklady: ["Škoda Kodiaq", "Volkswagen Tiguan"],
        spotreba: zaznam({ min: 5, max: 9 }, "l/100 km", zdroje.car, "2024", "Široký orientačný rozsah podľa veľkosti, motora a podmienok.")
      },
      {
        id: "maly-elektromobil",
        nazov: "Malý elektromobil",
        priklady: ["Dacia Spring", "Fiat 500e"],
        spotreba: zaznam({ min: 13, max: 19 }, "kWh/100 km", zdroje.car, "2024", "Spotreba z batérie; v zime a na diaľnici môže byť vyššia.")
      },
      {
        id: "stredny-elektromobil",
        nazov: "Stredný elektromobil",
        priklady: ["Tesla Model 3", "Škoda Enyaq"],
        spotreba: zaznam({ min: 15, max: 23 }, "kWh/100 km", zdroje.car, "2024", "Rozsah závisí od karosérie, rýchlosti, počasia a výbavy.")
      },
      {
        id: "velky-elektromobil",
        nazov: "Veľký elektromobil",
        priklady: ["Tesla Model S", "BMW iX"],
        spotreba: zaznam({ min: 19, max: 30 }, "kWh/100 km", zdroje.car, "2024", "Rozsah závisí od hmotnosti, rýchlosti, počasia a výbavy.")
      },
      {
        id: "hybrid",
        nazov: "Hybrid bez nabíjania zo zásuvky",
        priklady: ["Toyota Corolla Hybrid", "Toyota Yaris Hybrid"],
        spotreba: zaznam({ min: 3.5, max: 6.5 }, "l/100 km", zdroje.car, "2024", "Orientačný rozsah; mesto a diaľnica môžu mať odlišnú spotrebu.")
      },
      {
        id: "plug-in-hybrid",
        nazov: "Plug-in hybrid",
        priklady: ["Škoda Superb iV", "Toyota Prius Plug-in"],
        spotreba: zaznam({ min: 1, max: 9 }, "l/100 km", zdroje.car, "2024", "Závisí od pravidelného nabíjania a dĺžky jázd; tento zmiešaný údaj nie je samostatnou spotrebou benzínu."),
        spotrebaPaliva: zaznam({ min: 5, max: 9 }, "l/100 km", zdroje.car, "2024", "Orientačná spotreba pri jazde na benzín; overiť pre konkrétny model."),
        spotrebaElektriny: zaznam({ min: 15, max: 22 }, "kWh/100 km", zdroje.car, "2024", "Orientačná spotreba pri jazde na elektrinu; overiť pre konkrétny model.")
      }
    ]
  };

  var data = window.GameData;
  var euRenewables = ["slnko", "voda", "vietor"].reduce(function (sum, sourceType) {
    var range = data.emisiePodlaKrajinyNabijania.EU.podielyVyroby[sourceType].hodnota;
    return sum + (range[0] + range[1]) / 2;
  }, 0);
  var chargingUse = data.hlavneCisla.spotrebaElektromobilu.hodnota;
  var slovakiaCharging = chargingUse *
    data.emisiePodlaKrajinyNabijania.Slovensko.emisieNabijania.hodnota / 1000;
  var polandCharging = chargingUse *
    data.emisiePodlaKrajinyNabijania["Poľsko"].emisieNabijania.hodnota / 1000;

  data.phase1 = {
    helpMaxScore: 70,
    helpButton: "POTREBUJEŠ POMÔCKU?",
    compareButton: "POROVNAŤ S DÁTAMI",
    nextButton: "ĎALEJ",
    summaryButton: "POKRAČOVAŤ DO FÁZY 2",
    summaryTitle: "SÚHRN FÁZY 1",
    closeEstimateMinimumPoints: 80,
    scoreLabel: "BODY ZA KOLO",
    estimateLabel: "TVOJ ODHAD",
    actualLabel: "SKUTOČNÉ ÚDAJE",
    helpUsedNote: "Použil/a si pomôcku. Za toto kolo môžeš získať najviac 70 bodov.",
    pointsNote: "Čím bližšie bol tvoj odhad, tým viac bodov.",
    bestLabel: "NAJLEPŠÍ ODHAD",
    worstLabel: "ODHAD NA PRECVIČENIE",
    questions: [
      {
        id: "celozivotne-emisie",
        title: "Ktoré auto má nižšie emisie za celý život?",
        context: "Porovnávame výrobu auta aj batérie, výrobu paliva alebo elektriny, údržbu a 20 rokov jazdy. Elektromobil používa priemerný mix elektriny EÚ v rokoch 2025 až 2044.",
        anchor: {
          text: "Elektromobil spotrebuje približne 17 kWh na 100 km. Koľko energie je to v bežnom živote?",
          data: data.hlavneCisla.spotrebaElektromobilu,
          zdroj: data.zdroje.car,
          rok: "2024"
        },
        hint: "Výroba elektromobilu môže začať s vyššími emisiami. Počas jazdy však zvyčajne emituje menej. Porovnaj celý život, nie iba výrobu.",
        zdroj: data.zdroje.icct,
        rok: "2024 · model 2025–2044",
        explanation: [
          "Elektromobil má vyššie emisie pri výrobe, najmä pre batériu.",
          "Pri jazde však používa elektrinu namiesto benzínu. V tomto modeli sú preto jeho emisie za celý život nižšie.",
          "Výsledok závisí od veľkosti auta, batérie a energetického mixu."
        ],
        analogyMode: "energy",
        analogyValue: chargingUse,
        measures: [
          {
            id: "benzin",
            label: "Benzínové auto",
            data: data.hlavneCisla.emisieBenzin,
            min: 0,
            max: 50,
            step: 0.1,
            tolerance: 10,
            intervals: [
              { label: "a", min: 0, max: 10 },
              { label: "b", min: 10, max: 20 },
              { label: "c", min: 20, max: 30 },
              { label: "d", min: 30, max: 50 }
            ]
          },
          {
            id: "elektro",
            label: "Elektromobil",
            data: data.hlavneCisla.emisieElektro,
            min: 0,
            max: 20,
            step: 0.1,
            tolerance: 5,
            intervals: [
              { label: "a", min: 0, max: 3 },
              { label: "b", min: 3, max: 6 },
              { label: "c", min: 6, max: 10 },
              { label: "d", min: 10, max: 20 }
            ]
          }
        ]
      },
      {
        id: "nabijanie-krajiny",
        title: "Koľko emisií spôsobí nabíjanie?",
        context: "Porovnávame rovnaký elektromobil a rovnakú trasu 100 km. Mení sa iba elektrina, ktorou auto nabíjame. Výsledok závisí od energetického mixu krajiny.",
        anchor: {
          text: "Elektromobil spotrebuje asi 17 kWh na 100 km. Uhlíková stopa elektriny sa v každej krajine líši.",
          data: data.hlavneCisla.spotrebaElektromobilu,
          zdroj: data.zdroje.electricityMaps,
          rok: "2024–2025"
        },
        hint: "Násob spotrebu auta uhlíkovou intenzitou elektriny. Na Slovensku je intenzita nižšia než v Poľsku.",
        zdroj: data.zdroje.electricityMaps,
        rok: "2024–2025",
        explanation: [
          "Elektromobil potrebuje v oboch krajinách rovnakú energiu.",
          "Rozdiel spôsobuje to, ako sa elektrina vyrába. Čistejší mix znamená menej emisií pri nabíjaní.",
          "Toto porovnanie zahŕňa iba nabíjanie, nie výrobu auta ani batérie."
        ],
        analogyMode: "energy",
        analogyValue: chargingUse,
        measures: [
          {
            id: "slovensko",
            label: "Nabíjanie na Slovensku",
            data: zaznam(
              slovakiaCharging, "kg CO2/100 km", data.zdroje.electricityMaps, "2024–2025",
              "17 kWh/100 km × 120 g CO2/kWh ÷ 1 000."
            ),
            min: 0,
            max: 15,
            step: 0.01,
            tolerance: 2
          },
          {
            id: "polsko",
            label: "Nabíjanie v Poľsku",
            data: zaznam(
              polandCharging, "kg CO2/100 km", data.zdroje.electricityMaps, "2024–2025",
              "17 kWh/100 km × 650 g CO2/kWh ÷ 1 000."
            ),
            min: 0,
            max: 20,
            step: 0.01,
            tolerance: 5
          }
        ]
      },
      {
        id: "mix-eu",
        title: "Koľko percent elektriny, ktorou sa nabíjajú elektromobily v EÚ, pochádza z obnoviteľných zdrojov (slnko, vietor, voda)?",
        context: "Spočítajme podiel slnka, vody a vetra na výrobe elektriny v EÚ. Predstav si 100 rovnakých dielov elektriny.",
        anchor: {
          text: "Zo 100 kWh elektriny predstavuje každý percentuálny bod jeden kWh.",
          data: zaznam(100, "kWh", data.zdroje.ember, "2024", "Pomôcka na predstavenie percent z celku.")
        },
        hint: "Slnko, voda a vietor spolu tvoria približne dve pätiny výroby elektriny v EÚ.",
        zdroj: data.zdroje.ember,
        rok: "2024",
        explanation: [
          "V roku 2024 pochádzalo približne 42 % elektriny vyrobenej v EÚ zo slnka, vetra a vody.",
          "Táto elektrina tvorí súčasť energetického mixu, z ktorého sa nabíjajú aj elektromobily.",
          "Podiel je orientačný a mení sa podľa roka a použitej metodiky."
        ],
        analogyMode: "energy",
        analogyValue: euRenewables,
        measures: [
          {
            id: "spolu",
            label: "Slnko + voda + vietor",
            data: zaznam(
              euRenewables, "%", data.zdroje.ember, "2024",
              "Súčet stredov orientačných rozsahov: slnko, voda a vietor."
            ),
            min: 0,
            max: 100,
            step: 1,
            tolerance: 10
          }
        ]
      },
      {
        id: "kapacita-baterie",
        title: "Koľko kapacity zostane batérii?",
        context: "Použijeme zjednodušený model. Batéria každý rok stratí 2,3 % pôvodnej kapacity. Počítame osem rokov.",
        anchor: {
          text: "Predstav si novú batériu s kapacitou 60 kWh.",
          data: zaznam(60, "kWh", data.zdroje.battery, "2024", "Modelová veľkosť batérie na prirovnanie.")
        },
        hint: "V tomto jednoduchom modeli odpočítaj od 100 % osemkrát stratu 2,3 percentuálneho bodu.",
        zdroj: data.zdroje.battery,
        rok: "2024",
        explanation: [
          "Pri lineárnom modeli odpočítame 8 × 2,3 percentuálneho bodu.",
          "Výpočet je 100 − 18,4 = 81,6 % pôvodnej kapacity.",
          "Skutočná batéria sa môže opotrebovať rýchlejšie alebo pomalšie."
        ],
        analogyMode: "energy",
        analogyValue: 60 * 0.816,
        measures: [
          {
            id: "kapacita",
            label: "Zostávajúca kapacita",
            data: zaznam(
              100 - 8 * data.hlavneCisla.rocnaStrataKapacityBaterie.hodnota,
              "%", data.zdroje.battery, "2024",
              "Zjednodušený lineárny model: 100 − 8 × 2,3."
            ),
            min: 0,
            max: 100,
            step: 0.1,
            tolerance: 10
          }
        ]
      },
      {
        id: "rocna-uspora",
        title: "Koľko CO2e ušetríš za rok?",
        context: "Porovnávame benzínové auto a elektromobil počas jazdy 15 000 km za rok. Použijeme emisie za celý život z prvého kola.",
        anchor: {
          text: "15 000 km je 150 úsekov po 100 km. Každý úsek má rozdielne emisie benzínového auta a elektromobilu.",
          data: data.hlavneCisla.predvolenyRocnyNajazd,
          zdroj: data.zdroje.icct,
          rok: "2024"
        },
        hint: "Najprv odpočítaj emisie elektromobilu od benzínového auta. Potom vynásob počet jázd po 100 km.",
        zdroj: data.zdroje.icct,
        rok: "2024 · model 2025–2044",
        explanation: [
          "Rozdiel je 23,5 − 6,3 = 17,2 kg CO2e na každých 100 km.",
          "Pri 15 000 km je to 150 úsekov po 100 km: 17,2 × 150 = 2 580 kg.",
          "Po prepočte na tony vychádza ročná úspora 2,58 t CO2e, teda približne 2,6 t."
        ],
        formula: [
          "(emisie benzín − emisie elektro) × ročný nájazd ÷ 100 ÷ 1 000",
          "(23,5 − 6,3) × 15 000 ÷ 100 ÷ 1 000",
          "= 2,58 t CO2e za rok"
        ],
        analogyMode: "emissions",
        analogyValue: data.hlavneCisla.rocnaUsporaModelova.hodnota,
        measures: [
          {
            id: "uspora",
            label: "Ročná úspora",
            data: data.hlavneCisla.rocnaUsporaModelova,
            min: 0,
            max: 5,
            step: 0.01,
            tolerance: 1.5,
            intervals: [
              { label: "a", min: 0, max: 1 },
              { label: "b", min: 1, max: 2 },
              { label: "c", min: 2, max: 3 },
              { label: "d", min: 3, max: 5 }
            ]
          }
        ]
      }
    ]
  };

  data.phase2 = {
    title: "Fakt alebo mýtus?",
    summaryTitle: "SÚHRN FÁZY 2",
    summaryButton: "POKRAČOVAŤ",
    questionCount: 6,
    answerLabels: {
      fact: "FAKT",
      myth: "MÝTUS",
      unknown: "NEVIEM"
    },
    scoreLabel: "BODY ZA KOLO",
    verifyHeading: "AKO SA TO DALO OVERIŤ?",
    sources: {
      social: { ikona: "📱", nazov: "Príspevok na sociálnej sieti" },
      seller: { ikona: "🚘", nazov: "Reklama predajcu áut" },
      news: { ikona: "📰", nazov: "Titulok z novín" },
      official: { ikona: "📊", nazov: "Oficiálna štatistika" },
      forum: { ikona: "💬", nazov: "Kamarát na fóre" },
      ai: { ikona: "✦", nazov: "AI asistent" }
    },
    questions: [
      {
        id: "emisie-1",
        tema: "Emisie",
        progressIndex: 5,
        zdrojTyp: "social",
        text: "Elektromobil nemá žiadne emisie, takže jeho výroba je tiež bez emisií.",
        pravda: false,
        vysvetlenie: [
          "Elektromobil pri jazde nevypúšťa výfukové plyny.",
          "Emisie však vznikajú pri výrobe auta a batérie aj pri výrobe elektriny.",
          "Preto treba rozlišovať emisie z výfuku a emisie za celý život auta."
        ],
        overenie: "Rozlíš emisie z výfuku od emisií z výroby a porovnaj celý životný cyklus vozidla.",
        zdroj: {
          nazov: zdroje.icct.nazov,
          odkaz: zdroje.icct.odkaz,
          rok: "2024"
        },
        overit: true,
        dalsiPoSpravnej: "emisie-2a",
        dalsiPoZlej: "emisie-2b",
        poznamka: "Tvrdenie bolo spresnené: elektromobil nemá pri jazde výfukové emisie, nie však nulové emisie počas celého životného cyklu."
      },
      {
        id: "emisie-2a",
        tema: "Emisie",
        progressIndex: 6,
        zdrojTyp: "news",
        text: "Elektromobil má pri výrobe väčšiu uhlíkovú stopu než benzínové auto, ale počas jazdy ju môže dobehnúť.",
        pravda: true,
        vysvetlenie: [
          "Výroba elektromobilu má zvyčajne vyššiu uhlíkovú stopu, najmä pre batériu.",
          "Počas jazdy má však v európskom priemere nižšie emisie než benzínové auto.",
          "Počet kilometrov, po ktorom sa rozdiel vyrovná, závisí od auta aj elektriny."
        ],
        overenie: "Porovnaj celý životný cyklus rovnakých áut a pozri si, aký mix elektriny použil výpočet.",
        zdroj: {
          nazov: zdroje.icct.nazov,
          odkaz: zdroje.icct.odkaz,
          rok: "2024"
        },
        overit: true,
        dalsiPoSpravnej: "emisie-3",
        dalsiPoZlej: "emisie-3",
        poznamka: "Hranica vyrovnania emisií nie je jedno pevné číslo; závisí od vozidla, batérie, nájazdu a elektriny."
      },
      {
        id: "emisie-2b",
        tema: "Emisie",
        progressIndex: 6,
        zdrojTyp: "forum",
        text: "Elektromobil spotrebuje na 100 km zhruba trikrát menej energie než benzínové auto.",
        pravda: true,
        vysvetlenie: [
          "Orientačne, 6,5 litra benzínu obsahuje asi 58 kWh energie.",
          "Elektromobil spotrebuje približne 17 kWh na 100 km, teda asi tretinu tejto energie.",
          "Skutočná spotreba sa mení podľa modelu, rýchlosti, počasia a spôsobu jazdy."
        ],
        overenie: "Porovnaj energiu v spotrebovanom palive s kWh na 100 km a skontroluj rovnakú dĺžku trasy.",
        zdroj: {
          nazov: zdroje.eia.nazov,
          odkaz: zdroje.eia.odkaz,
          rok: "2024"
        },
        overit: true,
        dalsiPoSpravnej: "emisie-3",
        dalsiPoZlej: "emisie-3",
        prirovnanie: { hodnota: 17, typ: "energy" }
      },
      {
        id: "emisie-3",
        tema: "Emisie",
        progressIndex: 7,
        zdrojTyp: "official",
        text: "Nabíjanie elektromobilu v Poľsku má vyššie emisie ako nabíjanie na Slovensku.",
        pravda: true,
        vysvetlenie: [
          "Emisie z nabíjania závisia od spôsobu výroby elektriny.",
          "V orientačných údajoch použitých v tejto hre má poľská elektrina vyššiu uhlíkovú intenzitu než slovenská.",
          "Ročné priemery sa menia, preto si pri presnom porovnaní over obdobie aj použitý zdroj."
        ],
        overenie: "Porovnaj údaje pre obe krajiny za rovnaký rok v jednom zdroji a skontroluj jednotku g CO₂/kWh.",
        zdroj: {
          nazov: zdroje.electricityMaps.nazov,
          odkaz: zdroje.electricityMaps.odkaz,
          rok: "2024–2025"
        },
        overit: true,
        dalsiPoSpravnej: "elektrina-1",
        dalsiPoZlej: "elektrina-1",
        prirovnanie: { hodnota: chargingUse, typ: "energy" }
      },
      {
        id: "elektrina-1",
        tema: "Elektrina",
        progressIndex: 8,
        zdrojTyp: "social",
        text: "Elektromobil nabíjaný na Slovensku má z nabíjania výrazne menej emisií než v Poľsku.",
        pravda: true,
        vysvetlenie: [
          "Pri spotrebe približne 17 kWh/100 km vychádza orientačne asi 2,0 kg CO2/100 km na Slovensku a 11,1 kg v Poľsku.",
          "Pri rovnakom elektromobile sú teda emisie z nabíjania na Slovensku zhruba päťkrát nižšie.",
          "Výsledok je orientačný a mení sa podľa roka a použitej metodiky."
        ],
        overenie: "Pozri si rozdelenie výroby elektriny podľa zdrojov pre Slovensko, nie iba spotrebu alebo dovoz.",
        zdroj: {
          nazov: zdroje.electricityMaps.nazov,
          odkaz: zdroje.electricityMaps.odkaz,
          rok: "2024–2025"
        },
        overit: true,
        dalsiPoSpravnej: "elektrina-2a",
        dalsiPoZlej: "elektrina-2b",
        poznamka: "Tvrdenie sa týka domácej výroby elektriny; výroba a celková spotreba vrátane dovozu nie sú to isté."
      },
      {
        id: "elektrina-2a",
        tema: "Elektrina",
        progressIndex: 9,
        zdrojTyp: "official",
        text: "Ak sa elektromobil nabíja zo slnka alebo vetra, emisie z jeho nabíjania sú blízko nuly.",
        pravda: true,
        vysvetlenie: [
          "Pri výrobe elektriny zo slnka alebo vetra nevznikajú priame emisie zo spaľovania paliva.",
          "Preto sú priame emisie z takto vyrobenej elektriny blízke nule.",
          "Výroba panelov a turbín má vlastnú uhlíkovú stopu, nejde teda o nulové emisie za celý životný cyklus."
        ],
        overenie: "Skontroluj ročný prehľad výroby elektriny v EÚ a sčítaj slnko, vietor a vodu.",
        zdroj: {
          nazov: "IPCC — emisie počas životného cyklu zdrojov elektriny",
          odkaz: "https://www.ipcc.ch/report/ar6/wg3/chapter/chapter-6/",
          rok: "2022"
        },
        overit: true,
        dalsiPoSpravnej: "elektrina-3",
        dalsiPoZlej: "elektrina-3",
        poznamka: "Podiel 42 % je orientačný súčet údajov za rok 2024; metodika zaokrúhľovania môže výsledok mierne zmeniť."
      },
      {
        id: "elektrina-2b",
        tema: "Elektrina",
        progressIndex: 9,
        zdrojTyp: "forum",
        text: "Elektromobil nabíjaný zo solárnych panelov nemá žiadne emisie.",
        pravda: false,
        vysvetlenie: [
          "Solárne panely pri výrobe elektriny nevypúšťajú spaliny, no ich výroba a doprava vytvárajú emisie.",
          "Emisie vznikajú aj pri výrobe elektromobilu a jeho batérie.",
          "Preto je tvrdenie o úplne nulových emisiách príliš absolútne."
        ],
        overenie: "Porovnaj tvrdenie s ročnými štatistikami výroby elektriny podľa jednotlivých zdrojov.",
        zdroj: {
          nazov: "IPCC — emisie počas životného cyklu zdrojov elektriny",
          odkaz: "https://www.ipcc.ch/report/ar6/wg3/chapter/chapter-6/",
          rok: "2022"
        },
        overit: true,
        dalsiPoSpravnej: "elektrina-3",
        dalsiPoZlej: "elektrina-3",
        poznamka: "Tvrdenie je zámerne všeobecné; podiel jednotlivých obnoviteľných zdrojov sa v EÚ mení."
      },
      {
        id: "elektrina-3",
        tema: "Elektrina",
        progressIndex: 10,
        zdrojTyp: "seller",
        text: "Elektromobil je čistý vždy a všade rovnako, bez ohľadu na to, odkiaľ pochádza elektrina.",
        pravda: false,
        vysvetlenie: [
          "Emisie z nabíjania závisia od zdrojov, z ktorých sa elektrina vyrába, a líšia sa podľa krajiny aj času.",
          "Pri rovnakom elektromobile preto môžu byť emisie z nabíjania na rôznych miestach odlišné.",
          "Celkovú uhlíkovú stopu ovplyvňuje aj výroba auta a batérie."
        ],
        overenie: "Porovnaj uhlíkovú intenzitu elektriny v rôznych krajinách a odlišuj emisie z jazdy od celého životného cyklu.",
        zdroj: {
          nazov: zdroje.electricityMaps.nazov,
          odkaz: zdroje.electricityMaps.odkaz,
          rok: "2024–2025"
        },
        overit: true,
        dalsiPoSpravnej: "phase3",
        dalsiPoZlej: "phase3",
        prirovnanie: { hodnota: chargingUse, typ: "energy" }
      }
    ]
  };

  data.phase3 = {
    finalQuestion: "Ako spoznať, či je tvrdenie o energii pravdivé, aj keď ho povie AI?",
    summaryButton: "POKRAČOVAŤ",
    overenieKroky: [
      "Nájdi pôvodný zdroj.",
      "Skontroluj, či zdroj existuje a či tam naozaj je uvedené číslo.",
      "Pozri rok, krajinu a podmienky.",
      "Porovnaj tvrdenie s ďalším nezávislým zdrojom.",
      "Opýtaj sa AI „Aký je zdroj? Daj odkaz.“ Odkaz otvor a over sám/sama."
    ],
    questions: [
      {
        id: "ai-emisie-vyroba",
        tema: "Emisie",
        progressIndex: 11,
        zdrojTyp: "ai",
        text: "Batérie z elektromobilov sa dajú recyklovať a časť materiálov z nich sa dá použiť znova.",
        pravda: true,
        vysvetlenie: [
          "Nariadenie EÚ o batériách stanovuje do konca roka 2027 ciele zhodnotenia aspoň 50 % lítia a 90 % kobaltu, medi, olova a niklu.",
          "Do konca roka 2031 sa tieto ciele zvyšujú na 80 % lítia a 95 % kobaltu, medi, olova a niklu.",
          "Ide o ciele pre materiály získané recykláciou batérií, nie o záruku, že každá batéria už dnes dosahuje tieto hodnoty."
        ],
        overenie: "Pri tvrdeniach o pravidlách a cieľoch hľadaj priamo dokument EÚ, nielen článok, ktorý ho spomína.",
        zdroj: {
          nazov: "Nariadenie EÚ o batériách (EÚ) 2023/1542",
          odkaz: "https://eur-lex.europa.eu/eli/reg/2023/1542/oj",
          rok: "2023"
        },
        overit: true,
        dalsiPoSpravnej: "ai-elektrina",
        dalsiPoZlej: "ai-elektrina"
      },
      {
        id: "ai-elektrina",
        tema: "Batéria",
        progressIndex: 12,
        zdrojTyp: "ai",
        text: "Batéria elektromobilu stratí po piatich rokoch približne polovicu kapacity.",
        pravda: false,
        vysvetlenie: [
          "V tejto hre používame orientačnú priemernú stratu kapacity 2,3 % ročne.",
          "V zjednodušenom výpočte po piatich rokoch zostáva asi 88,5 % kapacity, nie polovica.",
          "Po ôsmich rokoch vychádza približne 81,6 %, hoci skutočná degradácia závisí od používania a podmienok."
        ],
        overenie: "Číslo, ktoré znie dramaticky, porovnaj s údajmi z veľkých meraní, nie s jedným príbehom.",
        zdroj: { nazov: zdroje.battery.nazov, odkaz: zdroje.battery.odkaz, rok: "2024" },
        overit: true,
        dalsiPoSpravnej: "ai-obnovitelne-zdroje",
        dalsiPoZlej: "ai-obnovitelne-zdroje"
      },
      {
        id: "ai-obnovitelne-zdroje",
        tema: "Emisie",
        progressIndex: 13,
        zdrojTyp: "ai",
        text: "Podľa správy Európskej agentúry pre batérie z roku 2023 elektromobily vypúšťajú pri nabíjaní vždy menej CO2 ako benzínové autá.",
        pravda: false,
        vysvetlenie: [
          "„Európska agentúra pre batérie“ a uvedená správa sú vymyslený zdroj, preto sa na ne nedá odkázať.",
          "Tvrdenie je aj príliš všeobecné: emisie z nabíjania závisia od elektriny a porovnanie musí používať rovnaké podmienky.",
          "Ak AI uvedie zdroj, treba ho nájsť a skontrolovať, nie veriť iba presvedčivému názvu."
        ],
        overenie: "Ak sa zdroj nedá nájsť, tvrdenie neber ako overené, aj keď znie dôveryhodne.",
        zdroj: {
          nazov: "Fiktívny zdroj uvedený AI: „Európska agentúra pre batérie“",
          odkaz: null,
          rok: "2023"
        },
        overit: true,
        dalsiPoSpravnej: "results",
        dalsiPoZlej: "results",
        prirovnanie: { hodnota: chargingUse, typ: "energy" }
      }
    ]
  };

  data.results = {
    maxScore: 1400,
    phase1Max: 500,
    phase2Max: 600,
    phase3Max: 300,
    ratingBands: [
      {
        minimumPercent: 0,
        title: "Energetický začiatočník",
        message: "Každá odpoveď je príležitosť naučiť sa niečo nové."
      },
      {
        minimumPercent: 40,
        title: "Pozorný čitateľ",
        message: "Už vieš spozornieť pri mnohých energetických tvrdeniach."
      },
      {
        minimumPercent: 70,
        title: "Overovač",
        message: "Vieš hľadať dôkazy a pozerať sa na zdroje."
      },
      {
        minimumPercent: 90,
        title: "Majster mýtov",
        message: "Výborne! Presvedčivé tvrdenia si preveruješ s istotou."
      }
    ],
    methodologyNote: "Čísla sú orientačné. Všeobecné porovnania platia pre EÚ; pri nabíjaní v konkrétnej krajine sa používa jej uvedený energetický mix. Emisie aj spotreba sa menia podľa roku a podmienok."
  };
}());
