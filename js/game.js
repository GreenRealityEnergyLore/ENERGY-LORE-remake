(function () {
  "use strict";

  var storageKey = "energy-lore-state";
  var legacyStorageKey = "energeticke-myty-state";
  var preferencesStorageKey = "energy-lore-preferences";
  var legacyPreferencesStorageKey = "energeticke-myty-preferences";
  var initialState = {
    screen: "intro",
    resumeScreen: "intro",
    transitionTo: null,
    completed: false,
    selectedCar: null,
    vehicleMode: null,
    vehicleChoiceFlow: null,
    vehicleChoiceReturnScreen: null,
    vehicleChoiceReturnReviewId: null,
    comparisonCarId: null,
    annualMileage: 15000,
    chargingCountry: "Slovensko",
    selectedTopic: "elektromobily",
    tutorialStep: 0,
    phase1Round: 0,
    phase1Draft: null,
    phase1Result: null,
    phase1Answers: [],
    phase2NodeId: "emisie-1",
    phase2Path: [],
    phase2Result: null,
    phase2Score: 0,
    phase2Correct: 0,
    phase2Summary: null,
    phase2Complete: false,
    phase3NodeId: "ai-emisie-vyroba",
    phase3Path: [],
    phase3Result: null,
    phase3Score: 0,
    phase3Correct: 0,
    phase3Summary: null,
    phase3Complete: false,
    historia: [],
    reviewingHistoryId: null,
    historyReviewReturnScreen: null,
    phase1Score: 0,
    phase1Summary: null,
    score: 0,
    answers: {}
  };
  function loadPreferences() {
    try {
      var saved = window.localStorage.getItem(preferencesStorageKey);
      if (!saved) saved = window.localStorage.getItem(legacyPreferencesStorageKey);
      if (!saved) return {};
      var parsed = JSON.parse(saved);
      if (!parsed || typeof parsed !== "object") return {};
      var selectedCar = normaliseSavedVehicle(parsed.selectedCar);
      var vehicleMode = parsed.vehicleMode === "no" || parsed.vehicleMode === "yes"
        ? parsed.vehicleMode
        : (selectedCar ? "yes" : null);
      return {
        selectedCar: selectedCar,
        vehicleMode: vehicleMode,
        annualMileage: Number.isFinite(parsed.annualMileage)
          ? Math.min(40000, Math.max(5000, parsed.annualMileage))
          : initialState.annualMileage,
        chargingCountry: window.GameData.emisiePodlaKrajinyNabijania[parsed.chargingCountry]
          ? parsed.chargingCountry
          : initialState.chargingCountry,
        comparisonCarId: typeof parsed.comparisonCarId === "string" ? parsed.comparisonCarId : null,
        selectedTopic: parsed.selectedTopic === "elektromobily"
          ? parsed.selectedTopic
          : initialState.selectedTopic
      };
    } catch (error) {
      return {};
    }
  }

  var savedState = loadState();
  var state = savedState || Object.assign({}, initialState, loadPreferences());
  var resumeAvailable = !!savedState && canResume(savedState);
  if (savedState) {
    state.resumeScreen = savedState.resumeScreen || savedState.screen;
    state.screen = "intro";
  }

  function requireFiniteNumber(value, name) {
    if (!Number.isFinite(value)) {
      throw new TypeError(name + " musí byť konečné číslo.");
    }
  }

  function savePreferences() {
    try {
      window.localStorage.setItem(preferencesStorageKey, JSON.stringify({
        selectedCar: state.selectedCar,
        vehicleMode: state.vehicleMode,
        annualMileage: state.annualMileage,
        chargingCountry: state.chargingCountry,
        comparisonCarId: state.comparisonCarId,
        selectedTopic: state.selectedTopic
      }));
    } catch (error) {
      return false;
    }
    return true;
  }

  function isValidVehicle(car) {
    var validBase = !!car &&
      typeof car === "object" &&
      typeof car.name === "string" &&
      car.name.trim().length > 0 &&
      Number.isFinite(car.consumption) &&
      car.consumption > 0 &&
      ["benzín", "nafta", "elektrina", "plug-in-hybrid"].indexOf(car.fuelType) !== -1;
    if (!validBase) return false;
    if (car.fuelType !== "plug-in-hybrid") return true;
    return Number.isFinite(car.electricConsumption) &&
      car.electricConsumption > 0 &&
      Number.isFinite(car.electricShare) &&
      car.electricShare >= 0 &&
      car.electricShare <= 100;
  }

  function normaliseSavedVehicle(car) {
    if (car && car.id === "plug-in-hybrid" && car.fuelType !== "plug-in-hybrid") {
      var preset = window.GameData.auta.find(function (item) {
        return item.id === "plug-in-hybrid";
      });
      var fuelRange = preset.spotrebaPaliva.hodnota;
      var electricRange = preset.spotrebaElektriny.hodnota;
      return {
        kind: "preset",
        id: preset.id,
        name: preset.nazov,
        fuelType: "plug-in-hybrid",
        consumption: (fuelRange.min + fuelRange.max) / 2,
        electricConsumption: (electricRange.min + electricRange.max) / 2,
        electricShare: 50
      };
    }
    return isValidVehicle(car) ? car : null;
  }

  function bodyZaKolo(odhad, skutocnost, tolerancia) {
    requireFiniteNumber(odhad, "Odhad");
    requireFiniteNumber(skutocnost, "Skutočnosť");
    requireFiniteNumber(tolerancia, "Tolerancia");
    if (tolerancia <= 0) throw new RangeError("Tolerancia musí byť väčšia ako nula.");

    return Math.round(Math.max(0, 1 - Math.abs(odhad - skutocnost) / tolerancia) * 100);
  }

  function rocnaUsporaCO2_t(emisieBenzin, emisieElektro, rocnyNajazd) {
    requireFiniteNumber(emisieBenzin, "Emisie benzínového auta");
    requireFiniteNumber(emisieElektro, "Emisie elektromobilu");
    requireFiniteNumber(rocnyNajazd, "Ročný nájazd");
    return (emisieBenzin - emisieElektro) * rocnyNajazd / 100 / 1000;
  }

  function kapacitaBateriePercent(pocetRokov, rocnaStrata) {
    requireFiniteNumber(pocetRokov, "Počet rokov");
    requireFiniteNumber(rocnaStrata, "Ročná strata");
    return 100 - pocetRokov * rocnaStrata;
  }

  function emisieNabijania_g100km(spotrebaKWh100Km, intenzitaGkWh) {
    requireFiniteNumber(spotrebaKWh100Km, "Spotreba elektromobilu");
    requireFiniteNumber(intenzitaGkWh, "Uhlíková intenzita elektriny");
    return spotrebaKWh100Km * intenzitaGkWh / 1000;
  }

  function prirovnanie(kWh, nahodnyVyber) {
    requireFiniteNumber(kWh, "Energia");
    if (kWh < 0) throw new RangeError("Energia nemôže byť záporná.");

    var nahoda = nahodnyVyber || Math.random;
    var moznosti = window.GameData.prirovnaniaEnergie.map(function (polozka) {
      var zaklad = polozka.prepocetKWhNaDen || polozka.hodnota;
      var minZaklad = Array.isArray(zaklad) ? zaklad[0] : zaklad;
      var maxZaklad = Array.isArray(zaklad) ? zaklad[1] : zaklad;
      var minPocet = kWh / maxZaklad;
      var maxPocet = kWh / minZaklad;
      var zaokruhlenie = Math.max(1, Math.pow(10, Math.floor(Math.log10(Math.max(maxPocet, 1))) - 1));

      return {
        id: polozka.id,
        nazov: polozka.nazov,
        pocet: [
          Math.round(minPocet / zaokruhlenie) * zaokruhlenie,
          Math.round(maxPocet / zaokruhlenie) * zaokruhlenie
        ],
        minPocet: minPocet,
        maxPocet: maxPocet,
        tvary: polozka.tvary,
        overit: polozka.overit,
        zdroj: polozka.zdroj
      };
    }).filter(function (polozka) {
      return polozka.minPocet >= 1 && polozka.maxPocet <= 5000;
    });

    var hlavne = moznosti.find(function (polozka) {
      return polozka.id === "nabitie-telefonu";
    });
    var dalsie = moznosti.filter(function (polozka) {
      return polozka.id !== "nabitie-telefonu";
    });
    for (var i = dalsie.length - 1; i > 0; i -= 1) {
      var j = Math.floor(nahoda() * (i + 1));
      var docasne = dalsie[i];
      dalsie[i] = dalsie[j];
      dalsie[j] = docasne;
    }

    var pocetDalsich = hlavne
      ? 1 + Math.floor(nahoda() * 2)
      : 2 + Math.floor(nahoda() * 2);
    var vybrane = (hlavne ? [hlavne] : []).concat(dalsie.slice(0, pocetDalsich));
    return vybrane.map(function (polozka) {
      return {
        nazov: polozka.nazov,
        pocet: polozka.pocet,
        tvary: polozka.tvary,
        overit: polozka.overit,
        zdroj: polozka.zdroj
      };
    });
  }

  function prirovnanieEmisii(tonyCO2, nahodnyVyber) {
    requireFiniteNumber(tonyCO2, "Emisie CO2");
    if (tonyCO2 < 0) throw new RangeError("Emisie CO2 nemôžu byť záporné.");
    var nahoda = nahodnyVyber || Math.random;
    var moznosti = window.GameData.prirovnaniaEmisii.slice();
    for (var i = moznosti.length - 1; i > 0; i -= 1) {
      var j = Math.floor(nahoda() * (i + 1));
      var docasne = moznosti[i];
      moznosti[i] = moznosti[j];
      moznosti[j] = docasne;
    }
    return moznosti.slice(0, Math.min(2 + Math.floor(nahoda() * 2), moznosti.length))
      .map(function (polozka) {
        var pomer = tonyCO2 / 2.6;
        return {
          nazov: polozka.nazov,
          pocet: [
            Math.round(polozka.hodnota.min * pomer),
            Math.round(polozka.hodnota.max * pomer)
          ],
          tvary: polozka.tvary,
          zdroj: polozka.zdroj,
          overit: polozka.overit
        };
      });
  }

  function tvarPodlaPoctu(n, tvary) {
    if (n === 1) return tvary.jeden;
    if (n >= 2 && n <= 4) return tvary.niekolko;
    return tvary.vela;
  }

  function formatujPrirovnanie(kWh, typ, nahodnyVyber) {
    var porovnania = typ === "emissions"
      ? prirovnanieEmisii(kWh, nahodnyVyber)
      : prirovnanie(kWh, nahodnyVyber);

    return porovnania.map(function (polozka) {
      var dolnaHranica = Math.round(polozka.pocet[0]);
      var hornaHranica = Math.round(polozka.pocet[1]);
      var tvar = tvarPodlaPoctu(hornaHranica, polozka.tvary);
      var formatCelehoCisla = function (cislo) {
        return new Intl.NumberFormat("sk-SK", { maximumFractionDigits: 0 })
          .format(cislo)
          .replace(/[ \u00A0\u202F]/g, "\u00A0");
      };

      if (hornaHranica < 1) return "menej ako 1 " + polozka.tvary.jeden;
      if (dolnaHranica === hornaHranica) {
        return formatCelehoCisla(hornaHranica) + " " + tvar;
      }
      if (dolnaHranica < 1) {
        return "menej ako 1 až " + formatCelehoCisla(hornaHranica) + " " + tvar;
      }
      return formatCelehoCisla(dolnaHranica) + " až " +
        formatCelehoCisla(hornaHranica) + " " + tvar;
    }).join("; ");
  }

  function createPhase1Draft(round) {
    var estimates = {};
    round.measures.forEach(function (measure) {
      if (!measure.intervals) estimates[measure.id] = (measure.min + measure.max) / 2;
    });
    return {
      estimates: estimates,
      intervals: {},
      helpUsed: false,
      helpShown: false
    };
  }

  function createPhase1HistoryEntry(result, questionIndex, pathIndex) {
    var question = window.GameData.phase1.questions[questionIndex];
    var estimates = {};
    result.components.forEach(function (component) {
      estimates[component.id] = component.estimate;
    });
    return {
      id: "phase1:" + question.id,
      phase: "phase1",
      questionId: question.id,
      progressIndex: questionIndex,
      pathIndex: pathIndex,
      answer: {
        estimates: estimates,
        intervals: Object.assign({}, result.intervals || {}),
        helpUsed: !!result.helpUsed
      },
      points: result.points,
      time: Number.isFinite(result.time) ? result.time : Date.now(),
      result: result
    };
  }

  function getPhase2Question(questionId) {
    return window.GameData.phase2.questions.find(function (question) {
      return question.id === questionId;
    }) || null;
  }

  function findPhase2HistoryEntry(questionId) {
    return state.historia.find(function (entry) {
      return entry.phase === "phase2" && entry.questionId === questionId;
    }) || null;
  }

  function createPhase2HistoryEntry(question, result, pathIndex) {
    return {
      id: "phase2:" + question.id,
      phase: "phase2",
      questionId: question.id,
      progressIndex: question.progressIndex,
      pathIndex: pathIndex,
      answer: result.playerAnswer,
      points: result.points,
      time: result.time,
      result: result
    };
  }

  function getPhase3Question(questionId) {
    return window.GameData.phase3.questions.find(function (question) {
      return question.id === questionId;
    }) || null;
  }

  function findPhase3HistoryEntry(questionId) {
    return state.historia.find(function (entry) {
      return entry.phase === "phase3" && entry.questionId === questionId;
    }) || null;
  }

  function createPhase3HistoryEntry(question, result, pathIndex) {
    return {
      id: "phase3:" + question.id,
      phase: "phase3",
      questionId: question.id,
      progressIndex: question.progressIndex,
      pathIndex: pathIndex,
      answer: result.playerAnswer,
      points: result.points,
      time: result.time,
      result: result
    };
  }

  function normaliseHistory(savedHistory, phase1Answers) {
    var history = Array.isArray(savedHistory)
      ? savedHistory.filter(function (entry) {
        return entry && typeof entry.id === "string" &&
          typeof entry.phase === "string" &&
          typeof entry.questionId === "string";
      }).map(function (entry, index) {
        return Object.assign({}, entry, {
          pathIndex: Number.isInteger(entry.pathIndex) ? entry.pathIndex : index
        });
      })
      : [];

    phase1Answers.forEach(function (answer, index) {
      if (!answer || !window.GameData.phase1.questions[index]) return;
      var questionId = window.GameData.phase1.questions[index].id;
      var alreadyStored = history.some(function (entry) {
        return entry.phase === "phase1" && entry.questionId === questionId;
      });
      if (!alreadyStored) {
        history.push(createPhase1HistoryEntry(answer, index, history.length));
      }
    });
    return history;
  }

  function findPhase1HistoryEntry(questionIndex) {
    var question = window.GameData.phase1.questions[questionIndex];
    if (!question) return null;
    return state.historia.find(function (entry) {
      return entry.phase === "phase1" && entry.questionId === question.id;
    }) || null;
  }

  function ensurePhase1HistoryEntry(questionIndex) {
    var entry = findPhase1HistoryEntry(questionIndex);
    if (entry) return entry;
    var result = state.phase1Answers[questionIndex];
    if (!result) return null;
    entry = createPhase1HistoryEntry(result, questionIndex, state.historia.length);
    state.historia.push(entry);
    saveState();
    return entry;
  }

  function openPhase1Review(questionIndex) {
    var entry = ensurePhase1HistoryEntry(questionIndex);
    return entry ? openHistoryReview(entry.id) : false;
  }

  function openHistoryReview(entryId) {
    var entry = state.historia.find(function (item) {
      return item.id === entryId;
    });
    if (!entry || !window.GameData.screens[entry.phase]) return false;
    if (!state.reviewingHistoryId &&
        (state.screen === "phase3" || state.screen === "transition")) {
      state.historyReviewReturnScreen = state.screen;
    }
    state.reviewingHistoryId = entry.id;
    state.screen = entry.phase;
    saveState();
    window.dispatchEvent(new CustomEvent("game:screenchange", { detail: getState() }));
    return true;
  }

  function restartToIntro() {
    var preferences = {
      selectedCar: state.selectedCar,
      vehicleMode: state.vehicleMode,
      annualMileage: state.annualMileage,
      chargingCountry: state.chargingCountry,
      comparisonCarId: state.comparisonCarId,
      selectedTopic: state.selectedTopic
    };
    state = Object.assign({}, initialState, preferences);
    resumeAvailable = false;
    try {
      window.localStorage.removeItem(storageKey);
    } catch (error) {
      resumeAvailable = false;
    }
    savePreferences();
    window.dispatchEvent(new CustomEvent("game:screenchange", { detail: getState() }));
    return true;
  }

  function openProgressReview(progressIndex) {
    var entry = state.historia.find(function (item) {
      return item.progressIndex === progressIndex;
    });
    if (!entry && progressIndex < window.GameData.phase1.questions.length) {
      entry = ensurePhase1HistoryEntry(progressIndex);
    }
    return entry ? openHistoryReview(entry.id) : false;
  }

  function canGoBackHistory() {
    if (state.reviewingHistoryId) {
      var currentPosition = state.historia.findIndex(function (entry) {
        return entry.id === state.reviewingHistoryId;
      });
      return currentPosition > 0;
    }
    if (state.screen === "phase2") {
      var activeEntry = state.phase2NodeId
        ? findPhase2HistoryEntry(state.phase2NodeId)
        : null;
      var activePosition = activeEntry
        ? state.historia.findIndex(function (entry) { return entry.id === activeEntry.id; })
        : state.historia.length;
      return activePosition > 0;
    }
    if (state.screen === "phase3") {
      var activePhase3Entry = state.phase3NodeId
        ? findPhase3HistoryEntry(state.phase3NodeId)
        : null;
      var activePhase3Position = activePhase3Entry
        ? state.historia.findIndex(function (entry) { return entry.id === activePhase3Entry.id; })
        : state.historia.length;
      return activePhase3Position > 0;
    }
    if (state.screen !== "phase1") return state.historia.length > 0;

    var lastPreviousIndex = Math.min(state.phase1Round - 1, window.GameData.phase1.questions.length - 1);
    for (var questionIndex = lastPreviousIndex; questionIndex >= 0; questionIndex -= 1) {
      if (ensurePhase1HistoryEntry(questionIndex)) return true;
    }
    return false;
  }

  function goBackHistory() {
    if (state.reviewingHistoryId) {
      var currentPosition = state.historia.findIndex(function (entry) {
        return entry.id === state.reviewingHistoryId;
      });
      for (var historyIndex = currentPosition - 1; historyIndex >= 0; historyIndex -= 1) {
        var previousEntry = state.historia[historyIndex];
        return openHistoryReview(previousEntry.id);
      }
      return false;
    }
    if (state.screen === "phase2") {
      var activeEntry = state.phase2NodeId
        ? findPhase2HistoryEntry(state.phase2NodeId)
        : null;
      var activePosition = activeEntry
        ? state.historia.findIndex(function (entry) { return entry.id === activeEntry.id; })
        : state.historia.length;
      if (activePosition > 0) return openHistoryReview(state.historia[activePosition - 1].id);
      return false;
    }
    if (state.screen === "phase3") {
      var activePhase3Entry = state.phase3NodeId
        ? findPhase3HistoryEntry(state.phase3NodeId)
        : null;
      var activePhase3Position = activePhase3Entry
        ? state.historia.findIndex(function (entry) { return entry.id === activePhase3Entry.id; })
        : state.historia.length;
      if (activePhase3Position > 0) {
        return openHistoryReview(state.historia[activePhase3Position - 1].id);
      }
      return false;
    }
    if (state.screen !== "phase1" && state.historia.length) {
      return openHistoryReview(state.historia[state.historia.length - 1].id);
    }

    var lastPreviousIndex = Math.min(state.phase1Round - 1, window.GameData.phase1.questions.length - 1);
    for (var questionIndex = lastPreviousIndex; questionIndex >= 0; questionIndex -= 1) {
      if (ensurePhase1HistoryEntry(questionIndex)) return openPhase1Review(questionIndex);
    }
    return false;
  }

  function advanceHistoryReview() {
    if (!state.reviewingHistoryId) return false;
    var currentPosition = state.historia.findIndex(function (entry) {
      return entry.id === state.reviewingHistoryId;
    });
    for (var historyIndex = currentPosition + 1; historyIndex < state.historia.length; historyIndex += 1) {
      var nextEntry = state.historia[historyIndex];
      return openHistoryReview(nextEntry.id);
    }

    var returnScreen = state.historyReviewReturnScreen;
    state.reviewingHistoryId = null;
    state.historyReviewReturnScreen = null;
    if (returnScreen && window.GameData.screens[returnScreen]) {
      state.screen = returnScreen;
    }
    saveState();
    window.dispatchEvent(new CustomEvent("game:screenchange", { detail: getState() }));
    return true;
  }

  function canResume(savedState) {
    var screen = savedState.resumeScreen || savedState.screen;
    return !!window.GameData.screens[screen] && screen !== "intro" && screen !== "results";
  }

  function getResumeInfo() {
    var screen = state.screen === "intro"
      ? (state.resumeScreen || "intro")
      : state.screen;
    var available = resumeAvailable && screen !== "intro" && screen !== "results";
    var detail = "";
    var historyEntry = state.reviewingHistoryId
      ? state.historia.find(function (entry) { return entry.id === state.reviewingHistoryId; })
      : null;

    if (historyEntry && historyEntry.phase === "phase1") {
      var reviewedQuestion = window.GameData.phase1.questions.find(function (question) {
        return question.id === historyEntry.questionId;
      });
      detail = reviewedQuestion
        ? "Prezeráš si odpoveď: " + reviewedQuestion.title
        : "Prezeráš si uloženú odpoveď.";
    } else if (historyEntry && historyEntry.phase === "phase2") {
      var reviewedClaim = getPhase2Question(historyEntry.questionId);
      detail = reviewedClaim
        ? "Prezeráš si odpoveď: " + reviewedClaim.text
        : "Prezeráš si uloženú odpoveď.";
    } else if (historyEntry && historyEntry.phase === "phase3") {
      var reviewedAiClaim = getPhase3Question(historyEntry.questionId);
      detail = reviewedAiClaim
        ? "Prezeráš si odpoveď: " + reviewedAiClaim.text
        : "Prezeráš si uloženú odpoveď.";
    } else if (screen === "phase1" &&
        state.phase1Round < window.GameData.phase1.questions.length) {
      detail = "Skončil/a si pri otázke: " +
        window.GameData.phase1.questions[state.phase1Round].title;
    } else if (screen === "phase1") {
      detail = "Skončil/a si po otázkach fázy 1.";
    } else if (screen === "phase2" && state.phase2Complete) {
      detail = "Skončil/a si po tvrdeniach fázy 2.";
    } else if (screen === "phase2" && state.phase2NodeId) {
      var currentClaim = getPhase2Question(state.phase2NodeId);
      detail = currentClaim
        ? "Skončil/a si pri tvrdení: " + currentClaim.text
        : "Skončil/a si vo fáze 2.";
    } else if (screen === "phase3" && state.phase3Complete) {
      detail = "Skončil/a si po tvrdeniach AI asistenta.";
    } else if (screen === "phase3" && state.phase3NodeId) {
      var currentAiClaim = getPhase3Question(state.phase3NodeId);
      detail = currentAiClaim
        ? "Skončil/a si pri tvrdení: " + currentAiClaim.text
        : "Skončil/a si vo fáze 3.";
    } else if (screen === "transition" && window.GameData.transitions[state.transitionTo]) {
      detail = "Skončil/a si pred pokračovaním: " +
        window.GameData.transitions[state.transitionTo].title + ".";
    } else if (screen === "tutorial") {
      detail = "Skončil/a si v tutoriáli, krok " +
        (state.tutorialStep + 1) + " z " + window.GameData.tutor.steps.length + ".";
    } else if (screen === "garage") {
      detail = "Skončil/a si v garáži.";
    } else if (screen === "vehicleChoice") {
      detail = "Vyber si spôsob porovnávania.";
    } else if (window.GameData.screens[screen]) {
      detail = "Skončil/a si v časti: " + window.GameData.screens[screen].title;
    }

    return { available: available, detail: detail };
  }

  function continueGame() {
    var info = getResumeInfo();
    if (!info.available) return false;
    state.screen = state.resumeScreen;
    saveState();
    window.dispatchEvent(new CustomEvent("game:screenchange", { detail: getState() }));
    return true;
  }

  function beginVehicleChoice(flow) {
    state.vehicleChoiceFlow = flow;
    state.vehicleChoiceReturnScreen = flow === "settings"
      ? state.screen
      : null;
    state.vehicleChoiceReturnReviewId = flow === "settings"
      ? state.reviewingHistoryId
      : null;
    goTo("vehicleChoice");
  }

  function openVehicleChoice() {
    if (state.screen === "vehicleChoice") return;
    if (state.screen === "intro" && resumeAvailable &&
        state.resumeScreen !== "results" && state.resumeScreen !== "intro") {
      var isSetup = state.vehicleChoiceFlow === "new-game" ||
        (state.resumeScreen === "garage" && state.vehicleChoiceFlow !== "settings");
      var flow = isSetup ? "new-game" : "settings";
      state.screen = state.resumeScreen;
      beginVehicleChoice(flow);
      return;
    }
    beginVehicleChoice(
      state.screen === "intro" || state.vehicleChoiceFlow === "new-game"
        ? "new-game"
        : "settings"
    );
  }

  function returnFromVehicleChoice() {
    var returnScreen = state.vehicleChoiceReturnScreen;
    var returnReviewId = state.vehicleChoiceReturnReviewId;
    state.vehicleChoiceFlow = null;
    state.vehicleChoiceReturnScreen = null;
    state.vehicleChoiceReturnReviewId = null;
    state.reviewingHistoryId = returnReviewId && state.historia.some(function (entry) {
      return entry.id === returnReviewId;
    }) ? returnReviewId : null;
    state.screen = window.GameData.screens[returnScreen] ? returnScreen : "phase1";
    saveState();
    window.dispatchEvent(new CustomEvent("game:screenchange", { detail: getState() }));
  }

  function beginTransition(target) {
    if (!window.GameData.transitions[target] || !window.GameData.screens.transition) return false;
    state.transitionTo = target;
    state.reviewingHistoryId = null;
    state.historyReviewReturnScreen = null;
    goTo("transition");
    return true;
  }

  function continueTransition() {
    if (state.screen !== "transition" ||
        !window.GameData.transitions[state.transitionTo]) return false;
    var target = state.transitionTo;
    state.transitionTo = null;
    goTo(target);
    return true;
  }

  function chooseVehicleMode(mode) {
    if (mode !== "yes" && mode !== "no") return false;
    state.vehicleMode = mode;

    if (mode === "no") {
      if (state.vehicleChoiceFlow === "settings") {
        returnFromVehicleChoice();
      } else {
        state.vehicleChoiceFlow = null;
        state.vehicleChoiceReturnScreen = null;
        state.vehicleChoiceReturnReviewId = null;
        startPhase1();
      }
      return true;
    }

    goTo("garage");
    return true;
  }

  function finishVehicleChoice() {
    if (state.vehicleChoiceFlow === "settings") {
      returnFromVehicleChoice();
      return true;
    }
    state.vehicleChoiceFlow = null;
    state.vehicleChoiceReturnScreen = null;
    state.vehicleChoiceReturnReviewId = null;
    startPhase1();
    return true;
  }

  function startNewGame() {
    var preferences = {
      selectedCar: state.selectedCar,
      vehicleMode: state.vehicleMode,
      annualMileage: state.annualMileage,
      chargingCountry: state.chargingCountry,
      comparisonCarId: state.comparisonCarId,
      selectedTopic: state.selectedTopic
    };
    state = Object.assign({}, initialState, preferences, {
      screen: "vehicleChoice",
      resumeScreen: "vehicleChoice",
      vehicleChoiceFlow: "new-game",
      phase1Draft: null,
      phase1Result: null,
      phase1Answers: [],
      phase2NodeId: window.GameData.phase2.questions[0].id,
      phase2Path: [],
      phase2Result: null,
      phase2Score: 0,
      phase2Correct: 0,
      phase2Summary: null,
      phase2Complete: false,
      phase3NodeId: window.GameData.phase3.questions[0].id,
      phase3Path: [],
      phase3Result: null,
      phase3Score: 0,
      phase3Correct: 0,
      phase3Summary: null,
      phase3Complete: false,
      historia: [],
      reviewingHistoryId: null,
      historyReviewReturnScreen: null,
      phase1Summary: null,
      answers: {}
    });
    saveState();
    window.dispatchEvent(new CustomEvent("game:screenchange", { detail: getState() }));
    return true;
  }

  function getPhase1Measure(measureId) {
    var round = window.GameData.phase1.questions[state.phase1Round];
    if (!round) return null;
    for (var i = 0; i < round.measures.length; i += 1) {
      if (round.measures[i].id === measureId) return round.measures[i];
    }
    return null;
  }

  function startPhase1() {
    state.vehicleChoiceFlow = null;
    state.vehicleChoiceReturnScreen = null;
    state.vehicleChoiceReturnReviewId = null;
    state.phase1Round = 0;
    state.phase1Answers = [];
    state.phase2NodeId = window.GameData.phase2.questions[0].id;
    state.phase2Path = [];
    state.phase2Result = null;
    state.phase2Score = 0;
    state.phase2Correct = 0;
    state.phase2Summary = null;
    state.phase2Complete = false;
    state.phase3NodeId = window.GameData.phase3.questions[0].id;
    state.phase3Path = [];
    state.phase3Result = null;
    state.phase3Score = 0;
    state.phase3Correct = 0;
    state.phase3Summary = null;
    state.phase3Complete = false;
    state.historia = [];
    state.reviewingHistoryId = null;
    state.historyReviewReturnScreen = null;
    state.phase1Result = null;
    state.phase1Summary = null;
    state.phase1Score = 0;
    state.phase1Draft = createPhase1Draft(window.GameData.phase1.questions[0]);
    state.score = 0;
    state.transitionTo = "phase1";
    goTo("transition");
  }

  function setPhase1Interval(measureId, intervalIndex) {
    if (state.reviewingHistoryId) return false;
    var measure = getPhase1Measure(measureId);
    if (!measure || !measure.intervals || !Number.isInteger(intervalIndex) ||
        intervalIndex < 0 || intervalIndex >= measure.intervals.length) return false;
    if (!state.phase1Draft) state.phase1Draft = createPhase1Draft(
      window.GameData.phase1.questions[state.phase1Round]
    );

    var interval = measure.intervals[intervalIndex];
    var currentEstimate = state.phase1Draft.estimates[measureId];
    state.phase1Draft.intervals[measureId] = intervalIndex;
    state.phase1Draft.estimates[measureId] =
      Number.isFinite(currentEstimate) && currentEstimate >= interval.min && currentEstimate <= interval.max
        ? currentEstimate
        : (interval.min + interval.max) / 2;
    saveState();
    window.dispatchEvent(new CustomEvent("game:screenchange", { detail: getState() }));
    return true;
  }

  function setPhase1Estimate(measureId, value) {
    if (state.reviewingHistoryId) return false;
    requireFiniteNumber(value, "Odhad");
    var measure = getPhase1Measure(measureId);
    if (!measure) return false;
    var minimum = measure.min;
    var maximum = measure.max;
    if (measure.intervals) {
      var intervalIndex = state.phase1Draft && state.phase1Draft.intervals[measureId];
      var interval = Number.isInteger(intervalIndex) ? measure.intervals[intervalIndex] : null;
      if (!interval) return false;
      minimum = interval.min;
      maximum = interval.max;
    }
    if (value < minimum || value > maximum) return false;
    if (!state.phase1Draft) state.phase1Draft = createPhase1Draft(
      window.GameData.phase1.questions[state.phase1Round]
    );
    state.phase1Draft.estimates[measureId] = value;
    saveState();
    return true;
  }

  function showPhase1Hint() {
    if (state.reviewingHistoryId || state.phase1Result ||
        state.phase1Round >= window.GameData.phase1.questions.length) return false;
    if (!state.phase1Draft) {
      state.phase1Draft = createPhase1Draft(window.GameData.phase1.questions[state.phase1Round]);
    }
    state.phase1Draft.helpUsed = true;
    state.phase1Draft.helpShown = true;
    saveState();
    window.dispatchEvent(new CustomEvent("game:screenchange", { detail: getState() }));
    return true;
  }

  function submitPhase1Round() {
    var round = window.GameData.phase1.questions[state.phase1Round];
    if (state.reviewingHistoryId || !round || state.phase1Result ||
        state.phase1Answers[state.phase1Round] ||
        findPhase1HistoryEntry(state.phase1Round) || !state.phase1Draft) return false;
    var components = [];
    var totalPoints = 0;

    for (var i = 0; i < round.measures.length; i += 1) {
      var measure = round.measures[i];
      var estimate = state.phase1Draft.estimates[measure.id];
      if (!Number.isFinite(estimate) ||
          (measure.intervals && !Number.isInteger(state.phase1Draft.intervals[measure.id]))) return false;
      var actual = measure.data.hodnota;
      var points = bodyZaKolo(estimate, actual, measure.tolerance);
      components.push({
        id: measure.id,
        label: measure.label,
        estimate: estimate,
        actual: actual,
        unit: measure.data.jednotka,
        points: points,
        difference: Math.abs(estimate - actual)
      });
      totalPoints += points;
    }

    var pointsForRound = Math.round(totalPoints / components.length);
    if (state.phase1Draft.helpUsed) {
      pointsForRound = Math.min(pointsForRound, window.GameData.phase1.helpMaxScore);
    }
    var result = {
      questionId: round.id,
      points: pointsForRound,
      helpUsed: state.phase1Draft.helpUsed,
      components: components,
      intervals: Object.assign({}, state.phase1Draft.intervals),
      vehicleComparison: getVehicleComparisonSnapshot(),
      time: Date.now()
    };
    state.phase1Result = result;
    state.phase1Answers[state.phase1Round] = result;
    state.historia.push(createPhase1HistoryEntry(result, state.phase1Round, state.historia.length));
    state.phase1Score += pointsForRound;
    state.score += pointsForRound;
    saveState();
    window.dispatchEvent(new CustomEvent("game:screenchange", { detail: getState() }));
    return result;
  }

  function advancePhase1() {
    if (state.reviewingHistoryId || !state.phase1Result) return false;
    state.phase1Result = null;
    if (state.phase1Round >= window.GameData.phase1.questions.length - 1) {
      var bestIndex = 0;
      var worstIndex = 0;
      state.phase1Answers.forEach(function (answer, index) {
        if (answer.points > state.phase1Answers[bestIndex].points) bestIndex = index;
        if (answer.points < state.phase1Answers[worstIndex].points) worstIndex = index;
      });
      state.phase1Round = window.GameData.phase1.questions.length;
      state.phase1Summary = {
        score: state.phase1Score,
        bestIndex: bestIndex,
        worstIndex: worstIndex
      };
      saveState();
      beginTransition("phase2");
      return true;
    } else {
      state.phase1Round += 1;
      state.phase1Draft = createPhase1Draft(
        window.GameData.phase1.questions[state.phase1Round]
      );
    }
    saveState();
    window.dispatchEvent(new CustomEvent("game:screenchange", { detail: getState() }));
    return true;
  }

  function submitPhase2Answer(answer) {
    var question = getPhase2Question(state.phase2NodeId);
    if (state.screen !== "phase2" || state.reviewingHistoryId ||
        state.phase2Complete || state.phase2Result || !question ||
        ["fact", "myth", "unknown"].indexOf(answer) === -1 ||
        findPhase2HistoryEntry(question.id)) return false;

    var correct = (answer === "fact" && question.pravda) ||
      (answer === "myth" && !question.pravda);
    var result = {
      questionId: question.id,
      playerAnswer: window.GameData.phase2.answerLabels[answer],
      correctAnswer: question.pravda
        ? window.GameData.phase2.answerLabels.fact
        : window.GameData.phase2.answerLabels.myth,
      correct: correct,
      points: correct ? 100 : 0,
      time: Date.now()
    };

    state.phase2Result = result;
    state.phase2Path.push(question.id);
    state.phase2Score += result.points;
    if (correct) state.phase2Correct += 1;
    state.score += result.points;
    state.historia.push(createPhase2HistoryEntry(question, result, state.historia.length));
    saveState();
    window.dispatchEvent(new CustomEvent("game:screenchange", { detail: getState() }));
    return result;
  }

  function advancePhase2() {
    var question = getPhase2Question(state.phase2NodeId);
    if (state.screen !== "phase2" || state.reviewingHistoryId ||
        state.phase2Complete || !question || !state.phase2Result ||
        state.phase2Result.questionId !== question.id) return false;

    var nextQuestionId = state.phase2Result.correct
      ? question.dalsiPoSpravnej
      : question.dalsiPoZlej;
    if (nextQuestionId !== "phase3" && !getPhase2Question(nextQuestionId)) return false;
    state.phase2Result = null;
    if (nextQuestionId === "phase3") {
      state.phase2NodeId = null;
      state.phase2Complete = true;
      state.phase2Summary = {
        score: state.phase2Score,
        correctAnswers: state.phase2Correct,
        totalAnswers: state.phase2Path.length
      };
      saveState();
      beginTransition("phase3");
      return true;
    } else {
      state.phase2NodeId = nextQuestionId;
    }

    saveState();
    window.dispatchEvent(new CustomEvent("game:screenchange", { detail: getState() }));
    return true;
  }

  function submitPhase3Answer(answer) {
    var question = getPhase3Question(state.phase3NodeId);
    if (state.screen !== "phase3" || state.reviewingHistoryId ||
        state.phase3Complete || state.phase3Result || !question ||
        ["fact", "myth", "unknown"].indexOf(answer) === -1 ||
        findPhase3HistoryEntry(question.id)) return false;

    var correct = (answer === "fact" && question.pravda) ||
      (answer === "myth" && !question.pravda);
    var result = {
      questionId: question.id,
      playerAnswer: window.GameData.phase2.answerLabels[answer],
      correctAnswer: question.pravda
        ? window.GameData.phase2.answerLabels.fact
        : window.GameData.phase2.answerLabels.myth,
      correct: correct,
      points: correct ? 100 : 0,
      time: Date.now()
    };

    state.phase3Result = result;
    state.phase3Path.push(question.id);
    state.phase3Score += result.points;
    if (correct) state.phase3Correct += 1;
    state.score += result.points;
    state.historia.push(createPhase3HistoryEntry(question, result, state.historia.length));
    saveState();
    window.dispatchEvent(new CustomEvent("game:screenchange", { detail: getState() }));
    return result;
  }

  function advancePhase3() {
    var question = getPhase3Question(state.phase3NodeId);
    if (state.screen !== "phase3" || state.reviewingHistoryId ||
        state.phase3Complete || !question || !state.phase3Result ||
        state.phase3Result.questionId !== question.id) return false;

    var nextQuestionId = state.phase3Result.correct
      ? question.dalsiPoSpravnej
      : question.dalsiPoZlej;
    if (nextQuestionId !== "results" && !getPhase3Question(nextQuestionId)) return false;
    state.phase3Result = null;
    if (nextQuestionId === "results") {
      state.phase3NodeId = null;
      state.phase3Complete = true;
      state.phase3Summary = {
        score: state.phase3Score,
        correctAnswers: state.phase3Correct,
        totalAnswers: state.phase3Path.length
      };
      saveState();
      beginTransition("results");
      return true;
    } else {
      state.phase3NodeId = nextQuestionId;
    }

    saveState();
    window.dispatchEvent(new CustomEvent("game:screenchange", { detail: getState() }));
    return true;
  }

  function spustitKontroly() {
    console.assert(bodyZaKolo(8, 10, 5) === 60, "Kontrola bodov za kolo: očakáva sa 60.");
    console.assert(Math.abs(rocnaUsporaCO2_t(23.5, 6.3, 15000) - 2.58) < 0.000001,
      "Kontrola ročnej úspory: očakáva sa 2,58 t CO2e.");
    console.assert(kapacitaBateriePercent(8, 2.3) === 81.6,
      "Kontrola kapacity batérie: očakáva sa 81,6 %.");
    var testTvary = { jeden: "jeden", niekolko: "niekoľko", vela: "veľa" };
    console.assert(tvarPodlaPoctu(1, testTvary) === "jeden", "Kontrola jednotného tvaru.");
    console.assert(tvarPodlaPoctu(3, testTvary) === "niekoľko", "Kontrola tvaru pre 2 až 4.");
    console.assert(tvarPodlaPoctu(5, testTvary) === "veľa", "Kontrola množného tvaru.");
    var results = window.GameData.results;
    var possibleScore = window.GameData.phase1.questions.length * 100 +
      window.GameData.phase2.questionCount * 100 +
      window.GameData.phase3.questions.length * 100;
    console.assert(window.GameData.phase1.questions.length * 100 === results.phase1Max,
      "Kontrola maxima fázy 1.");
    console.assert(window.GameData.phase2.questionCount * 100 === results.phase2Max,
      "Kontrola maxima fázy 2.");
    console.assert(window.GameData.phase3.questions.length * 100 === results.phase3Max,
      "Kontrola maxima fázy 3.");
    console.assert(results.phase1Max + results.phase2Max + results.phase3Max === results.maxScore &&
      possibleScore === results.maxScore && results.maxScore === 1400,
    "Kontrola celkového maxima 1 400 bodov.");
  }

  function loadState() {
    try {
      var saved = window.localStorage.getItem(storageKey);
      if (!saved) saved = window.localStorage.getItem(legacyStorageKey);
      if (!saved) return null;

      var parsed = JSON.parse(saved);
      if (!parsed || typeof parsed !== "object") return null;
      var selectedCar = normaliseSavedVehicle(parsed.selectedCar);
      var vehicleMode;
      if (parsed.vehicleMode === "no" || parsed.vehicleMode === "none") {
        vehicleMode = "no";
      } else if (parsed.vehicleMode === "yes" ||
          parsed.vehicleMode === "own" ||
          parsed.vehicleMode === "other") {
        vehicleMode = "yes";
      } else {
        vehicleMode = selectedCar ? "yes" : null;
      }
      var annualMileage = Number.isFinite(parsed.annualMileage)
        ? Math.min(40000, Math.max(5000, parsed.annualMileage))
        : initialState.annualMileage;
      var chargingCountry = window.GameData.emisiePodlaKrajinyNabijania[parsed.chargingCountry]
        ? parsed.chargingCountry
        : initialState.chargingCountry;
      var comparisonSnapshot = buildVehicleComparisonSnapshot(
        vehicleMode,
        selectedCar,
        annualMileage,
        chargingCountry
      );
      function savedAnswerWithComparison(answer) {
        if (!answer || typeof answer !== "object") return answer;
        var savedComparison = answer.vehicleComparison;
        if (vehicleMode !== "yes" || (savedComparison && savedComparison.mode === "none")) {
          return Object.assign({}, answer, { vehicleComparison: null });
        }
        return Object.assign({}, answer, {
          vehicleComparison: savedComparison
            ? Object.assign({}, savedComparison, { mode: "yes" })
            : comparisonSnapshot
        });
      }
      var phase1Answers = Array.isArray(parsed.phase1Answers) ? parsed.phase1Answers : [];
      phase1Answers = phase1Answers.map(savedAnswerWithComparison);
      var history = normaliseHistory(parsed.historia, phase1Answers).map(function (entry) {
        if (!entry.result || entry.phase !== "phase1") return entry;
        return Object.assign({}, entry, {
          result: savedAnswerWithComparison(entry.result)
        });
      });
      var phase1Result = parsed.phase1Result && typeof parsed.phase1Result === "object"
        ? savedAnswerWithComparison(parsed.phase1Result)
        : null;
      var phase2History = history.filter(function (entry) {
        return entry.phase === "phase2" && getPhase2Question(entry.questionId);
      });
      var phase2Path = phase2History.map(function (entry) { return entry.questionId; });
      var phase2NodeId = getPhase2Question(parsed.phase2NodeId)
        ? parsed.phase2NodeId
        : initialState.phase2NodeId;
      var phase2Complete = parsed.phase2Complete === true;
      if (!getPhase2Question(parsed.phase2NodeId) && phase2History.length) {
        var lastPhase2Entry = phase2History[phase2History.length - 1];
        var lastQuestion = getPhase2Question(lastPhase2Entry.questionId);
        var nextQuestionId = lastPhase2Entry.result && lastPhase2Entry.result.correct
          ? lastQuestion.dalsiPoSpravnej
          : lastQuestion.dalsiPoZlej;
        if (nextQuestionId === "phase3") {
          phase2Complete = true;
          phase2NodeId = null;
        } else if (getPhase2Question(nextQuestionId)) {
          phase2NodeId = nextQuestionId;
        }
      }
      if (phase2Complete) phase2NodeId = null;
      var activePhase2Entry = phase2NodeId
        ? phase2History.find(function (entry) { return entry.questionId === phase2NodeId; })
        : null;
      var phase2Result = activePhase2Entry && activePhase2Entry.result &&
        activePhase2Entry.result.questionId === phase2NodeId
        ? activePhase2Entry.result
        : null;
      var phase2Score = phase2History.reduce(function (sum, entry) {
        return sum + (Number.isFinite(entry.points) ? entry.points : 0);
      }, 0);
      var phase2Correct = phase2History.reduce(function (sum, entry) {
        return sum + (entry.result && entry.result.correct ? 1 : 0);
      }, 0);
      var phase3History = history.filter(function (entry) {
        return entry.phase === "phase3" && getPhase3Question(entry.questionId);
      });
      var phase3Path = phase3History.map(function (entry) { return entry.questionId; });
      var phase3NodeId = getPhase3Question(parsed.phase3NodeId)
        ? parsed.phase3NodeId
        : initialState.phase3NodeId;
      var phase3Complete = parsed.phase3Complete === true;
      if (!getPhase3Question(parsed.phase3NodeId) && phase3History.length) {
        var lastPhase3Entry = phase3History[phase3History.length - 1];
        var lastAiQuestion = getPhase3Question(lastPhase3Entry.questionId);
        var nextAiQuestionId = lastPhase3Entry.result && lastPhase3Entry.result.correct
          ? lastAiQuestion.dalsiPoSpravnej
          : lastAiQuestion.dalsiPoZlej;
        if (nextAiQuestionId === "results") {
          phase3Complete = true;
          phase3NodeId = null;
        } else if (getPhase3Question(nextAiQuestionId)) {
          phase3NodeId = nextAiQuestionId;
        }
      }
      if (phase3Complete) phase3NodeId = null;
      var activePhase3Entry = phase3NodeId
        ? phase3History.find(function (entry) { return entry.questionId === phase3NodeId; })
        : null;
      var phase3Result = activePhase3Entry && activePhase3Entry.result &&
        activePhase3Entry.result.questionId === phase3NodeId
        ? activePhase3Entry.result
        : null;
      var phase3Score = phase3History.reduce(function (sum, entry) {
        return sum + (Number.isFinite(entry.points) ? entry.points : 0);
      }, 0);
      var phase3Correct = phase3History.reduce(function (sum, entry) {
        return sum + (entry.result && entry.result.correct ? 1 : 0);
      }, 0);
      var reviewingHistoryId = typeof parsed.reviewingHistoryId === "string" &&
        history.some(function (entry) { return entry.id === parsed.reviewingHistoryId; })
        ? parsed.reviewingHistoryId
        : null;
      var transitionTo = window.GameData.transitions[parsed.transitionTo]
        ? parsed.transitionTo
        : null;
      var screen = window.GameData.screens[parsed.screen] ? parsed.screen : initialState.screen;
      if (screen === "transition" && !transitionTo) screen = initialState.screen;
      var resumeScreen = window.GameData.screens[parsed.resumeScreen]
        ? parsed.resumeScreen
        : screen;
      if (resumeScreen === "transition" && !transitionTo) resumeScreen = screen;

      return {
        screen: screen,
        resumeScreen: resumeScreen,
        transitionTo: transitionTo,
        completed: false,
        selectedCar: selectedCar,
        vehicleMode: vehicleMode,
        vehicleChoiceFlow: parsed.vehicleChoiceFlow === "new-game" ||
          parsed.vehicleChoiceFlow === "settings" ? parsed.vehicleChoiceFlow : null,
        vehicleChoiceReturnScreen: window.GameData.screens[parsed.vehicleChoiceReturnScreen]
          ? parsed.vehicleChoiceReturnScreen
          : null,
        vehicleChoiceReturnReviewId: typeof parsed.vehicleChoiceReturnReviewId === "string" &&
          history.some(function (entry) { return entry.id === parsed.vehicleChoiceReturnReviewId; })
          ? parsed.vehicleChoiceReturnReviewId
          : null,
        comparisonCarId: parsed.comparisonCarId || null,
        annualMileage: annualMileage,
        chargingCountry: chargingCountry,
        selectedTopic: parsed.selectedTopic === "elektromobily" ? parsed.selectedTopic : initialState.selectedTopic,
        tutorialStep: Number.isInteger(parsed.tutorialStep)
          ? Math.min(window.GameData.tutor.steps.length - 1, Math.max(0, parsed.tutorialStep))
          : initialState.tutorialStep,
        phase1Round: Number.isInteger(parsed.phase1Round)
          ? Math.min(window.GameData.phase1.questions.length, Math.max(0, parsed.phase1Round))
          : initialState.phase1Round,
        phase1Draft: parsed.phase1Draft && typeof parsed.phase1Draft === "object" ? parsed.phase1Draft : null,
        phase1Result: phase1Result,
        phase1Answers: phase1Answers,
        phase2NodeId: phase2NodeId,
        phase2Path: phase2Path,
        phase2Result: phase2Result,
        phase2Score: phase2Score,
        phase2Correct: phase2Correct,
        phase2Summary: parsed.phase2Summary && typeof parsed.phase2Summary === "object"
          ? parsed.phase2Summary
          : null,
        phase2Complete: phase2Complete,
        phase3NodeId: phase3NodeId,
        phase3Path: phase3Path,
        phase3Result: phase3Result,
        phase3Score: phase3Score,
        phase3Correct: phase3Correct,
        phase3Summary: parsed.phase3Summary && typeof parsed.phase3Summary === "object"
          ? parsed.phase3Summary
          : null,
        phase3Complete: phase3Complete,
        historia: history,
        reviewingHistoryId: reviewingHistoryId,
        historyReviewReturnScreen: parsed.historyReviewReturnScreen === "phase3" ||
          parsed.historyReviewReturnScreen === "transition"
          ? parsed.historyReviewReturnScreen
          : null,
        phase1Score: Number.isFinite(parsed.phase1Score) ? parsed.phase1Score : initialState.phase1Score,
        phase1Summary: parsed.phase1Summary && typeof parsed.phase1Summary === "object" ? parsed.phase1Summary : null,
        score: Number.isFinite(parsed.score) ? parsed.score : initialState.score,
        answers: parsed.answers && typeof parsed.answers === "object" ? parsed.answers : {}
      };
    } catch (error) {
      return null;
    }
  }

  function saveState() {
    savePreferences();
    if (state.completed) {
      try {
        window.localStorage.removeItem(storageKey);
      } catch (error) {
        resumeAvailable = false;
        return;
      }
      resumeAvailable = false;
      return;
    }
    try {
      if (state.screen !== "intro") state.resumeScreen = state.screen;
      var persistedState = Object.assign({}, state, {
        screen: state.resumeScreen || state.screen
      });
      window.localStorage.setItem(storageKey, JSON.stringify(persistedState));
      resumeAvailable = canResume(persistedState);
    } catch (error) {
      // Hra zostáva hrateľná aj vtedy, keď prehliadač úložisko nepovolí.
    }
  }

  function goTo(screen) {
    if (!window.GameData.screens[screen]) return;
    if (screen !== "phase1" && screen !== "phase2" && screen !== "phase3") {
      state.reviewingHistoryId = null;
    }
    if (screen === "results") state.completed = true;
    state.screen = screen;
    if (screen !== "intro") state.resumeScreen = screen;
    saveState();
    window.dispatchEvent(new CustomEvent("game:screenchange", { detail: getState() }));
  }

  function setSelectedCar(car) {
    if (!isValidVehicle(car)) {
      throw new TypeError("Auto musí mať názov, platnú spotrebu a druh pohonu.");
    }
    state.selectedCar = {
      kind: car.kind === "custom" ? "custom" : "preset",
      id: car.id || null,
      name: car.name.trim(),
      fuelType: car.fuelType,
      consumption: car.consumption,
      electricConsumption: car.fuelType === "plug-in-hybrid" ? car.electricConsumption : null,
      electricShare: car.fuelType === "plug-in-hybrid" ? car.electricShare : null
    };
    saveState();
  }

  function setPluginElectricShare(value) {
    requireFiniteNumber(value, "Podiel jázd na elektrinu");
    if (value < 0 || value > 100) throw new RangeError("Podiel jázd na elektrinu musí byť od 0 do 100 %.");
    if (!state.selectedCar || state.selectedCar.fuelType !== "plug-in-hybrid") return;
    state.selectedCar.electricShare = value;
    saveState();
  }

  function setAnnualMileage(value) {
    requireFiniteNumber(value, "Ročný nájazd");
    if (value < 5000 || value > 40000) throw new RangeError("Ročný nájazd musí byť od 5 000 do 40 000 km.");
    state.annualMileage = value;
    saveState();
  }

  function setChargingCountry(countryName) {
    if (!window.GameData.emisiePodlaKrajinyNabijania[countryName] ||
        window.GameData.emisiePodlaKrajinyNabijania[countryName].emisieNabijania.hodnota === null) {
      throw new RangeError("Pre túto krajinu nie je dostupný údaj o intenzite elektriny.");
    }
    state.chargingCountry = countryName;
    saveState();
  }

  function setComparisonCarId(id) {
    state.comparisonCarId = id || null;
    saveState();
  }

  function setSelectedTopic(topicId) {
    var topic = window.GameData.uvod.temy.find(function (item) {
      return item.id === topicId;
    });
    if (!topic || !topic.dostupna) return false;
    state.selectedTopic = topic.id;
    saveState();
    window.dispatchEvent(new CustomEvent("game:screenchange", { detail: getState() }));
    return true;
  }

  function startTutorial() {
    state.tutorialStep = 0;
    state.vehicleChoiceFlow = null;
    state.vehicleChoiceReturnScreen = null;
    state.vehicleChoiceReturnReviewId = null;
    goTo("tutorial");
  }

  function finishTutorial() {
    state.tutorialStep = 0;
    beginVehicleChoice("new-game");
  }

  function nextTutorialStep() {
    if (state.tutorialStep < window.GameData.tutor.steps.length - 1) {
      state.tutorialStep += 1;
      saveState();
      window.dispatchEvent(new CustomEvent("game:screenchange", { detail: getState() }));
      return;
    }
    finishTutorial();
  }

  function calculateVehicleStats(car, annualMileage, countryName) {
    if (!car) return null;
    var chargingCountry = window.GameData.emisiePodlaKrajinyNabijania[countryName];
    var emissionPer100;
    var energyPer100;
    var fuelEmissionPer100 = 0;
    var chargingEmissionPer100 = 0;
    var fuelLitresPer100 = 0;
    var chargingKwhPer100 = 0;

    if (car.fuelType === "elektrina") {
      if (!chargingCountry || chargingCountry.emisieNabijania.hodnota === null) {
        throw new RangeError("Pre túto krajinu nie je dostupný údaj o intenzite elektriny.");
      }
      chargingKwhPer100 = car.consumption;
      chargingEmissionPer100 = emisieNabijania_g100km(
        car.consumption,
        chargingCountry.emisieNabijania.hodnota
      );
      emissionPer100 = chargingEmissionPer100;
      energyPer100 = chargingKwhPer100;
    } else if (car.fuelType === "plug-in-hybrid") {
      var electricShare = car.electricShare / 100;
      var fuelShare = 1 - electricShare;
      if (electricShare > 0 && (!chargingCountry || chargingCountry.emisieNabijania.hodnota === null)) {
        throw new RangeError("Pre túto krajinu nie je dostupný údaj o intenzite elektriny.");
      }
      fuelLitresPer100 = car.consumption * fuelShare;
      chargingKwhPer100 = car.electricConsumption * electricShare;
      fuelEmissionPer100 = fuelLitresPer100 * window.GameData.paliva.benzin.hodnota;
      chargingEmissionPer100 = electricShare > 0
        ? emisieNabijania_g100km(chargingKwhPer100, chargingCountry.emisieNabijania.hodnota)
        : 0;
      emissionPer100 = fuelEmissionPer100 + chargingEmissionPer100;
      energyPer100 = fuelLitresPer100 * window.GameData.paliva.energiaBenzinu.hodnota +
        chargingKwhPer100;
    } else {
      var isDiesel = car.fuelType === "nafta";
      var fuelData = isDiesel ? window.GameData.paliva.nafta : window.GameData.paliva.benzin;
      var energyData = isDiesel
        ? window.GameData.paliva.energiaNafty
        : window.GameData.paliva.energiaBenzinu;
      fuelLitresPer100 = car.consumption;
      fuelEmissionPer100 = car.consumption * fuelData.hodnota;
      emissionPer100 = fuelEmissionPer100;
      energyPer100 = car.consumption * energyData.hodnota;
    }

    return {
      emissionPer100Km: emissionPer100,
      annualEmission: emissionPer100 * annualMileage / 100,
      energyPer100Km: energyPer100,
      fuelEmissionPer100Km: fuelEmissionPer100,
      chargingEmissionPer100Km: chargingEmissionPer100,
      annualFuelEmission: fuelEmissionPer100 * annualMileage / 100,
      annualChargingEmission: chargingEmissionPer100 * annualMileage / 100,
      fuelLitresPer100Km: fuelLitresPer100,
      chargingKwhPer100Km: chargingKwhPer100
    };
  }

  function comparisonCarSummary(car, annualMileage, countryName) {
    var stats = calculateVehicleStats(car, annualMileage, countryName);
    return {
      name: car.name,
      fuelType: car.fuelType,
      emissionPer100Km: stats.emissionPer100Km,
      annualEmission: stats.annualEmission
    };
  }

  function buildVehicleComparisonSnapshot(mode, selectedCar, annualMileage, chargingCountry) {
    if (mode !== "yes" || !selectedCar) return null;
    return {
      mode: "yes",
      annualMileage: annualMileage,
      cars: [comparisonCarSummary(selectedCar, annualMileage, chargingCountry)]
    };
  }

  function getVehicleComparisonSnapshot() {
    return buildVehicleComparisonSnapshot(
      state.vehicleMode,
      state.selectedCar,
      state.annualMileage,
      state.chargingCountry
    );
  }

  function getVehicleComparisonLabel() {
    if (state.vehicleMode === "no") return "Nie";
    if (state.vehicleMode === "yes") {
      return state.selectedCar ? state.selectedCar.name : "Áno";
    }
    return "Nevybrané";
  }

  function getState() {
    return {
      screen: state.screen,
      resumeScreen: state.resumeScreen,
      transitionTo: state.transitionTo,
      completed: state.completed,
      selectedCar: state.selectedCar,
      vehicleMode: state.vehicleMode,
      vehicleChoiceFlow: state.vehicleChoiceFlow,
      comparisonCarId: state.comparisonCarId,
      annualMileage: state.annualMileage,
      chargingCountry: state.chargingCountry,
      selectedTopic: state.selectedTopic,
      tutorialStep: state.tutorialStep,
      phase1Round: state.phase1Round,
      phase1Draft: state.phase1Draft,
      phase1Result: state.phase1Result,
      phase1Answers: state.phase1Answers,
      phase2NodeId: state.phase2NodeId,
      phase2Path: state.phase2Path,
      phase2Result: state.phase2Result,
      phase2Score: state.phase2Score,
      phase2Correct: state.phase2Correct,
      phase2Summary: state.phase2Summary,
      phase2Complete: state.phase2Complete,
      phase3NodeId: state.phase3NodeId,
      phase3Path: state.phase3Path,
      phase3Result: state.phase3Result,
      phase3Score: state.phase3Score,
      phase3Correct: state.phase3Correct,
      phase3Summary: state.phase3Summary,
      phase3Complete: state.phase3Complete,
      historia: state.historia,
      reviewingHistoryId: state.reviewingHistoryId,
      historyReviewReturnScreen: state.historyReviewReturnScreen,
      phase1Score: state.phase1Score,
      phase1Summary: state.phase1Summary,
      score: state.score,
      answers: state.answers
    };
  }

  window.Game = {
    getState: getState,
    getResumeInfo: getResumeInfo,
    getVehicleComparisonLabel: getVehicleComparisonLabel,
    getVehicleComparisonSnapshot: getVehicleComparisonSnapshot,
    goTo: goTo,
    beginTransition: beginTransition,
    continueTransition: continueTransition,
    openVehicleChoice: openVehicleChoice,
    chooseVehicleMode: chooseVehicleMode,
    finishVehicleChoice: finishVehicleChoice,
    continueGame: continueGame,
    startNewGame: startNewGame,
    restartToIntro: restartToIntro,
    startTutorial: startTutorial,
    finishTutorial: finishTutorial,
    nextTutorialStep: nextTutorialStep,
    startPhase1: startPhase1,
    setPhase1Interval: setPhase1Interval,
    setPhase1Estimate: setPhase1Estimate,
    showPhase1Hint: showPhase1Hint,
    submitPhase1Round: submitPhase1Round,
    advancePhase1: advancePhase1,
    submitPhase2Answer: submitPhase2Answer,
    advancePhase2: advancePhase2,
    submitPhase3Answer: submitPhase3Answer,
    advancePhase3: advancePhase3,
    openPhase1Review: openPhase1Review,
    openProgressReview: openProgressReview,
    openHistoryReview: openHistoryReview,
    canGoBackHistory: canGoBackHistory,
    goBackHistory: goBackHistory,
    advanceHistoryReview: advanceHistoryReview,
    setSelectedTopic: setSelectedTopic,
    setSelectedCar: setSelectedCar,
    setPluginElectricShare: setPluginElectricShare,
    setAnnualMileage: setAnnualMileage,
    setChargingCountry: setChargingCountry,
    setComparisonCarId: setComparisonCarId,
    calculateVehicleStats: calculateVehicleStats,
    save: saveState,
    bodyZaKolo: bodyZaKolo,
    rocnaUsporaCO2_t: rocnaUsporaCO2_t,
    kapacitaBateriePercent: kapacitaBateriePercent,
    emisieNabijania_g100km: emisieNabijania_g100km,
    prirovnanie: prirovnanie,
    prirovnanieEmisii: prirovnanieEmisii,
    tvarPodlaPoctu: tvarPodlaPoctu,
    formatujPrirovnanie: formatujPrirovnanie
  };

  spustitKontroly();
}());
