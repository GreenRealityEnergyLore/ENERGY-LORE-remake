(function () {
  "use strict";

  var root = document.getElementById("screen-root");
  var progressTrack = document.getElementById("progress-track");
  var progressCaption = document.getElementById("progress-caption");
  var scoreValue = document.getElementById("score-value");
  var vehicleChoiceButton = document.getElementById("vehicle-choice-button");
  var fontSmallerButton = document.getElementById("font-size-smaller");
  var fontLargerButton = document.getElementById("font-size-larger");
  var flow = ["intro", "vehicleChoice", "garage", "tutorial", "phase1", "phase2", "phase3", "results"];
  var garageMode = "preset";
  var analogyCache = {};
  var scoreAnimationFrame = null;
  var scoreAnimationTarget = null;
  var resultScoreAnimationFrame = null;
  var lastRenderFocusKey = null;
  var fontSizeStorageKey = "energy-lore-font-size";
  var legacyFontSizeStorageKey = "energeticke-myty-font-size";
  var gameName = window.GameData.gameName;
  var gameNameUpper = window.GameData.gameNameUpper;
  var fontSizeLevel = loadFontSizeLevel();

  function createProgress() {
    window.GameData.progressSteps.forEach(function (label, index) {
      var segment = document.createElement("button");
      segment.type = "button";
      segment.className = "progress-segment";
      segment.setAttribute("aria-label", label + " · odpoveď zatiaľ nedostupná");
      segment.setAttribute("aria-disabled", "true");
      segment.disabled = true;
      segment.dataset.step = String(index);
      segment.addEventListener("click", function () {
        window.Game.openProgressReview(Number(segment.dataset.step));
      });
      progressTrack.appendChild(segment);
    });
    progressTrack.setAttribute("role", "group");
    progressTrack.setAttribute("aria-label", "Odpovede, na ktoré sa môžeš vrátiť");
  }

  function carIllustration() {
    return '<div class="intro-art" aria-hidden="true">' +
      '<svg viewBox="0 0 360 150" fill="none" xmlns="http://www.w3.org/2000/svg">' +
      '<path d="M56 104h248" stroke="#52545C" stroke-width="2" stroke-linecap="round"/>' +
      '<g class="drive-by">' +
      '<path d="m88 93 13-27c3-7 9-11 17-11h92c8 0 15 4 20 10l20 28 16 6v17H77V99l11-6Z" fill="#E8B930"/>' +
      '<path d="m114 67-10 23h62V62h-41c-5 0-9 2-11 5Zm62-5v28h64l-16-22c-3-4-7-6-12-6h-36Z" fill="#202126"/>' +
      '<path d="M77 98h190" stroke="#17181B" stroke-width="3"/>' +
      '<circle cx="112" cy="116" r="13" fill="#17181B" stroke="#777A83" stroke-width="4"/>' +
      '<circle cx="237" cy="116" r="13" fill="#17181B" stroke="#777A83" stroke-width="4"/>' +
      '<path d="m264 97 12 4v10h-12V97Z" fill="#F2F3F7"/>' +
      '</g><path d="M56 104h22m196 0h30" stroke="#E8B930" stroke-width="2" stroke-linecap="round"/>' +
      '</svg></div>';
  }

  function formatNumber(value, maximumFractionDigits) {
    return new Intl.NumberFormat("sk-SK", {
      maximumFractionDigits: maximumFractionDigits === undefined ? 1 : maximumFractionDigits
    }).format(value);
  }

  function formatEmissions(value) {
    if (value >= 1000) return formatNumber(value / 1000, 2) + " t CO₂";
    return formatNumber(value, 1) + " kg CO₂";
  }

  function renderPersonalCarLine(snapshot) {
    if (window.Game.getState().vehicleMode !== "yes" || !snapshot ||
        snapshot.mode === "none") return "";
    var annualMileage = formatNumber(snapshot.annualMileage, 0);
    var car = snapshot.cars[0];
    return '<p class="personal-car-line"><strong>A ČO TVOJE AUTO?</strong>' +
      escapeHtml(car.name) + " by pri " + annualMileage +
      " km za rok vypustilo približne " + formatEmissions(car.annualEmission) +
      " pri prevádzke. Tento odhad nezahŕňa výrobu auta.</p>";
  }

  function loadFontSizeLevel() {
    try {
      var savedValue = window.localStorage.getItem(fontSizeStorageKey);
      if (savedValue === null) {
        savedValue = window.localStorage.getItem(legacyFontSizeStorageKey);
      }
      if (savedValue === null) return 1;
      var savedLevel = Number(savedValue);
      return Number.isInteger(savedLevel) ? Math.min(2, Math.max(0, savedLevel)) : 1;
    } catch (error) {
      return 1;
    }
  }

  function updateFontSizeControls() {
    document.body.classList.toggle("reader-text-large", fontSizeLevel === 1);
    document.body.classList.toggle("reader-text-larger", fontSizeLevel === 2);
    fontSmallerButton.disabled = fontSizeLevel === 0;
    fontLargerButton.disabled = fontSizeLevel === 2;
    fontSmallerButton.setAttribute("aria-label", "Zmenšiť veľkosť písma");
    fontLargerButton.setAttribute("aria-label", "Zväčšiť veľkosť písma");
  }

  function changeFontSize(amount) {
    fontSizeLevel = Math.min(2, Math.max(0, fontSizeLevel + amount));
    try {
      window.localStorage.setItem(fontSizeStorageKey, String(fontSizeLevel));
    } catch (error) {
      fontSizeLevel = Math.min(2, Math.max(0, fontSizeLevel));
    }
    updateFontSizeControls();
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (character) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "\"": "&quot;",
        "'": "&#39;"
      }[character];
    });
  }

  function getShareUrl() {
    var url = window.location.href.split("#")[0].split("?")[0];
    return url;
  }

  function roundedRect(context, x, y, width, height, radius) {
    var r = Math.min(radius, width / 2, height / 2);
    context.beginPath();
    context.moveTo(x + r, y);
    context.lineTo(x + width - r, y);
    context.quadraticCurveTo(x + width, y, x + width, y + r);
    context.lineTo(x + width, y + height - r);
    context.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    context.lineTo(x + r, y + height);
    context.quadraticCurveTo(x, y + height, x, y + height - r);
    context.lineTo(x, y + r);
    context.quadraticCurveTo(x, y, x + r, y);
    context.closePath();
  }

  function wrapCanvasText(context, text, maxWidth) {
    var words = String(text).split(/\s+/);
    var lines = [];
    var line = "";
    words.forEach(function (word) {
      var testLine = line ? line + " " + word : word;
      if (context.measureText(testLine).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = testLine;
      }
    });
    if (line) lines.push(line);
    return lines;
  }

  function drawCanvasCard(format, score, maxScore, percent, rating) {
    var isSquare = format === "square";
    var width = 1080;
    var height = isSquare ? 1080 : 1920;
    var canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    var context = canvas.getContext("2d");

    var background = context.createLinearGradient(0, 0, width, height);
    background.addColorStop(0, "#111217");
    background.addColorStop(0.68, "#1C1D23");
    background.addColorStop(1, "#17181D");
    context.fillStyle = background;
    context.fillRect(0, 0, width, height);

    var glow = context.createRadialGradient(width * 0.82, height * 0.18, 20,
      width * 0.82, height * 0.18, isSquare ? 360 : 620);
    glow.addColorStop(0, "rgba(232, 185, 48, 0.22)");
    glow.addColorStop(1, "rgba(232, 185, 48, 0)");
    context.fillStyle = glow;
    context.fillRect(0, 0, width, height);

    context.save();
    context.globalAlpha = 0.32;
    context.strokeStyle = "#E8B930";
    context.lineWidth = 4;
    for (var i = 0; i < 5; i += 1) {
      var radius = (isSquare ? 170 : 280) + i * (isSquare ? 58 : 86);
      context.beginPath();
      context.arc(width * 0.92, height * 0.08, radius, 0.72, 2.18);
      context.stroke();
    }
    context.restore();

    context.fillStyle = "#E8B930";
    context.font = '700 ' + (isSquare ? 30 : 38) + 'px "Barlow Condensed", Impact, "Arial Narrow", sans-serif';
    context.letterSpacing = "4px";
    context.fillText("KVÍZ O ELEKTROMOBILOCH", 86, isSquare ? 88 : 150);

    context.fillStyle = "#F2F3F7";
    context.font = '800 ' + (isSquare ? 72 : 104) + 'px "Barlow Condensed", Impact, "Arial Narrow", sans-serif';
    context.fillText(gameNameUpper, 86, isSquare ? 236 : 380);

    var panelX = 86;
    var panelY = isSquare ? 295 : 520;
    var panelWidth = width - 172;
    var panelHeight = isSquare ? 440 : 760;
    roundedRect(context, panelX, panelY, panelWidth, panelHeight, isSquare ? 36 : 44);
    context.fillStyle = "rgba(30, 31, 36, 0.92)";
    context.fill();
    context.strokeStyle = "rgba(232, 185, 48, 0.48)";
    context.lineWidth = 3;
    context.stroke();

    context.fillStyle = "#AEB2BF";
    context.font = '700 ' + (isSquare ? 28 : 36) + 'px "Barlow Condensed", Impact, "Arial Narrow", sans-serif';
    context.textAlign = "center";
    context.fillText("TVOJE SKÓRE", width / 2, panelY + (isSquare ? 72 : 125));

    context.fillStyle = "#E8B930";
    context.font = '800 ' + (isSquare ? 172 : 260) + 'px "Barlow Condensed", Impact, "Arial Narrow", sans-serif';
    context.fillText(formatNumber(score, 0), width / 2, panelY + (isSquare ? 245 : 390));

    context.fillStyle = "#F2F3F7";
    context.font = '700 ' + (isSquare ? 34 : 48) + 'px "Inter", Arial, sans-serif';
    context.fillText("z " + formatNumber(maxScore, 0) + " bodov", width / 2, panelY + (isSquare ? 310 : 495));

    context.fillStyle = "#AEB2BF";
    context.font = '700 ' + (isSquare ? 28 : 38) + 'px "Inter", Arial, sans-serif';
    context.fillText(percent + " % ÚSPEŠNOSŤ", width / 2, panelY + (isSquare ? 365 : 610));

    context.fillStyle = "#E8B930";
    context.beginPath();
    context.arc(panelX + panelWidth - (isSquare ? 72 : 100),
      panelY + (isSquare ? 72 : 100),
      isSquare ? 44 : 62, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * percent / 100);
    context.lineWidth = isSquare ? 12 : 16;
    context.strokeStyle = "#E8B930";
    context.stroke();

    context.textAlign = "left";
    var ratingY = isSquare ? 790 : 1390;
    context.fillStyle = "#E8B930";
    context.font = '700 ' + (isSquare ? 38 : 54) + 'px "Barlow Condensed", Impact, "Arial Narrow", sans-serif';
    context.fillText(rating.title.toUpperCase(), 86, ratingY);

    context.fillStyle = "#F2F3F7";
    context.font = '500 ' + (isSquare ? 26 : 38) + 'px "Inter", Arial, sans-serif';
    var messageLines = wrapCanvasText(context, rating.message, width - 172);
    messageLines.slice(0, isSquare ? 2 : 3).forEach(function (line, index) {
      context.fillText(line, 86, ratingY + (isSquare ? 58 : 78) + index * (isSquare ? 38 : 54));
    });

    var sloganY = isSquare ? 940 : 1660;
    context.fillStyle = "#E8B930";
    context.font = '700 ' + (isSquare ? 26 : 34) + 'px "Barlow Condensed", Impact, "Arial Narrow", sans-serif';
    context.fillText("UČ SA PÝTAŤ. OVERUJ SI FAKTY.", 86, sloganY);

    return canvas;
  }

  function canvasToBlob(canvas) {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (blob) {
        if (blob) resolve(blob);
        else reject(new Error("PNG sa nepodarilo vytvoriť."));
      }, "image/png");
    });
  }

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
  }

  function openResultShareModal(state, config, percent, rating) {
    var existing = document.querySelector(".result-share-overlay");
    if (existing) existing.remove();

    var overlay = document.createElement("div");
    overlay.className = "result-share-overlay";
    overlay.innerHTML =
      '<div class="result-share-modal" role="dialog" aria-modal="true" aria-labelledby="share-modal-title" tabindex="-1">' +
      '<div class="share-modal-header"><div><p class="share-modal-kicker">TVORÍM TVOJU KARTU</p>' +
      '<h2 id="share-modal-title">Zdieľaj svoj výsledok</h2></div>' +
      '<button class="share-modal-close" type="button" aria-label="Zatvoriť okno zdieľania">&times;</button></div>' +
      '<div class="share-format-switch" role="group" aria-label="Formát výsledkovej karty">' +
      '<button type="button" data-share-format="story" class="is-active" aria-pressed="true">Stories 9:16</button>' +
      '<button type="button" data-share-format="square" aria-pressed="false">Štvorec 1:1</button></div>' +
      '<div class="share-preview-wrap"><img class="share-preview" alt="Náhľad výsledkovej karty ' +
      escapeHtml(gameName) + '"></div>' +
      '<div class="share-modal-actions">' +
      '<button class="button button-secondary" type="button" data-share-action="download">STIAHNUŤ PNG</button>' +
      '<button class="button button-secondary" type="button" data-share-action="copy">KOPÍROVAŤ OBRÁZOK</button></div>' +
      '<p class="share-modal-status" data-share-modal-status aria-live="polite"></p></div>';
    document.body.appendChild(overlay);

    var modal = overlay.querySelector(".result-share-modal");
    var preview = overlay.querySelector(".share-preview");
    var status = overlay.querySelector("[data-share-modal-status]");
    var activeFormat = "story";
    var activeBlob = null;
    var previewUrl = null;
    var previousFocus = document.activeElement;

    function closeModal() {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      overlay.classList.remove("is-open");
      window.setTimeout(function () {
        overlay.remove();
        if (previousFocus && typeof previousFocus.focus === "function") previousFocus.focus();
      }, 180);
    }

    function generateCard() {
      status.textContent = "Pripravujem PNG...";
      var canvas = drawCanvasCard(activeFormat, state.score, config.maxScore, percent, rating);
      return canvasToBlob(canvas).then(function (blob) {
        activeBlob = blob;
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        previewUrl = URL.createObjectURL(blob);
        preview.src = previewUrl;
        preview.classList.toggle("is-square", activeFormat === "square");
        status.textContent = "";
      }).catch(function (error) {
        status.textContent = error.message || "Kartu sa nepodarilo vytvoriť.";
      });
    }

    overlay.querySelector(".share-modal-close").addEventListener("click", closeModal);
    overlay.addEventListener("mousedown", function (event) {
      if (event.target === overlay) closeModal();
    });
    overlay.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        closeModal();
        return;
      }
      if (event.key !== "Tab") return;
      var focusable = Array.prototype.slice.call(modal.querySelectorAll("button:not([disabled]), [href], [tabindex]:not([tabindex='-1'])"));
      if (!focusable.length) return;
      var first = focusable[0];
      var last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });

    overlay.querySelectorAll("[data-share-format]").forEach(function (button) {
      button.addEventListener("click", function () {
        activeFormat = button.dataset.shareFormat;
        overlay.querySelectorAll("[data-share-format]").forEach(function (formatButton) {
          var active = formatButton === button;
          formatButton.classList.toggle("is-active", active);
          formatButton.setAttribute("aria-pressed", String(active));
        });
        generateCard();
      });
    });

    overlay.querySelector('[data-share-action="download"]').addEventListener("click", function () {
      if (!activeBlob) {
        status.textContent = "Karta ešte nie je pripravená.";
        return;
      }
      downloadBlob(activeBlob, "energy-lore-" + (activeFormat === "square" ? "stvorec" : "stories") + ".png");
      status.textContent = "PNG sa začalo sťahovať.";
    });

    overlay.querySelector('[data-share-action="copy"]').addEventListener("click", function () {
      if (!activeBlob) {
        status.textContent = "Karta ešte nie je pripravená.";
        return;
      }
      if (!navigator.clipboard || typeof ClipboardItem === "undefined" ||
          typeof navigator.clipboard.write !== "function") {
        status.textContent = "Kopírovanie obrázka nie je v tomto prehliadači podporované.";
        return;
      }
      var copyItem = new ClipboardItem({ "image/png": activeBlob });
      var copyPromise = navigator.clipboard.write([copyItem]);
      copyPromise.then(function () {
        status.textContent = "Obrázok bol skopírovaný.";
      }).catch(function () {
        status.textContent = "Obrázok sa nepodarilo skopírovať.";
      });
    });

    var fontsReady = document.fonts && typeof document.fonts.load === "function"
      ? Promise.all([
          document.fonts.load('700 96px "Barlow Condensed"'),
          document.fonts.load('500 38px "Inter"')
        ]).catch(function () { return []; })
      : Promise.resolve();
    fontsReady.then(generateCard);
    window.requestAnimationFrame(function () {
      overlay.classList.add("is-open");
      modal.focus();
    });
  }

  function fuelTypeForCar(car) {
    if (car.id.indexOf("elektromobil") !== -1) return "elektrina";
    if (car.id.indexOf("diesel") !== -1) return "nafta";
    if (car.id === "plug-in-hybrid") return "plug-in-hybrid";
    return "benzín";
  }

  function fuelLabel(fuelType) {
    if (fuelType === "elektrina") return "ELEKTRINA";
    if (fuelType === "plug-in-hybrid") return "PLUG-IN HYBRID";
    return fuelType.toUpperCase();
  }

  function carFromData(carData) {
    var isPlugInHybrid = carData.id === "plug-in-hybrid";
    var range = isPlugInHybrid ? carData.spotrebaPaliva.hodnota : carData.spotreba.hodnota;
    var minimum = Array.isArray(range) ? range[0] : range.min;
    var maximum = Array.isArray(range) ? range[1] : range.max;
    var consumption = typeof range === "number" ? range : (minimum + maximum) / 2;
    var car = {
      kind: "preset",
      id: carData.id,
      name: carData.nazov,
      fuelType: fuelTypeForCar(carData),
      consumption: consumption
    };
    if (isPlugInHybrid) {
      var electricRange = carData.spotrebaElektriny.hodnota;
      car.electricConsumption = (electricRange.min + electricRange.max) / 2;
      car.electricShare = 50;
    }
    return car;
  }

  function createCarOptions(excludedId) {
    return window.GameData.auta.filter(function (car) {
      return car.id !== excludedId;
    }).map(function (car) {
      if (car.id === "plug-in-hybrid") {
        var fuelRange = car.spotrebaPaliva.hodnota;
        var electricRange = car.spotrebaElektriny.hodnota;
        return '<option value="' + car.id + '">' + car.nazov + " · " +
          car.priklady.join("/") + " · " + formatNumber(fuelRange.min) + "–" +
          formatNumber(fuelRange.max) + " l/100 km + " + formatNumber(electricRange.min) +
          "–" + formatNumber(electricRange.max) + " kWh/100 km</option>";
      }
      var consumption = car.spotreba.hodnota;
      var isRange = typeof consumption === "object";
      var minimum = Array.isArray(consumption) ? consumption[0] : consumption.min;
      var maximum = Array.isArray(consumption) ? consumption[1] : consumption.max;
      var amount = isRange
        ? formatNumber(minimum) + "–" + formatNumber(maximum)
        : formatNumber(consumption);
      return '<option value="' + car.id + '">' + car.nazov + " · " +
        fuelLabel(fuelTypeForCar(car)) + " · " + car.priklady.join("/") + " · " +
        amount + " " + car.spotreba.jednotka + "</option>";
    }).join("");
  }

  function renderIntro() {
    var screen = window.GameData.screens.intro;
    var resumeInfo = window.Game.getResumeInfo();
    var description = screen.body.split(". ").map(function (sentence) {
      return "<p>" + (sentence.slice(-1) === "." ? sentence : sentence + ".") + "</p>";
    }).join("");
    var topics = window.GameData.uvod.temy.map(function (topic) {
      var activeClass = topic.dostupna ? " topic-card-active" : " topic-card-soon";
      var disabled = topic.dostupna ? "" : " disabled";
      var current = topic.id === window.Game.getState().selectedTopic;
      var activeLabel = current ? '<span class="topic-status">VYBRANÁ TÉMA</span>' :
        '<span class="topic-status">' + topic.stav + "</span>";
      return '<button class="topic-card' + activeClass + '" type="button" data-topic="' +
        topic.id + '"' + disabled + (current ? ' aria-pressed="true"' : ' aria-pressed="false"') + ">" +
        '<span class="topic-name">' + topic.nazov + "</span>" + activeLabel + "</button>";
    }).join("");

    root.innerHTML = '<article class="screen-card intro-screen">' +
      '<div class="intro-copy"><div class="screen-kicker">' + screen.kicker + "</div>" +
      "<h2>" + screen.title + "</h2>" +
      '<div class="intro-description">' + description + "</div>" +
      '<div class="screen-actions">' +
      '<button class="button" type="button" data-action="start-game">ZAČAŤ HRU</button>' +
      (resumeInfo.available
        ? '<div class="resume-action"><button class="button button-secondary" type="button" data-action="continue-saved-game">POKRAČOVAŤ V HRE</button>' +
          '<p class="resume-note">' + escapeHtml(resumeInfo.detail) + "</p></div>"
        : "") +
      '<button class="button button-secondary" type="button" data-action="start-tutorial">' +
      window.GameData.uvod.tutorialButton + "</button>" +
      "</div></div>" + carIllustration() +
      '<section class="topic-section" aria-labelledby="topic-heading">' +
      "<h3 id=\"topic-heading\">" + window.GameData.uvod.temaNadpis + "</h3>" +
      '<div class="topic-grid">' + topics + "</div></section></article>";

    root.querySelector('[data-action="start-game"]').addEventListener("click", function () {
      window.Game.startNewGame();
    });
    var continueButton = root.querySelector('[data-action="continue-saved-game"]');
    if (continueButton) continueButton.addEventListener("click", window.Game.continueGame);
    root.querySelector('[data-action="start-tutorial"]').addEventListener("click", function () {
      window.Game.startTutorial();
    });
    root.querySelectorAll("[data-topic]").forEach(function (button) {
      button.addEventListener("click", function () {
        if (!button.disabled) window.Game.setSelectedTopic(button.dataset.topic);
      });
    });
  }

  function renderVehicleChoice() {
    var screen = window.GameData.screens.vehicleChoice;
    var state = window.Game.getState();
    root.innerHTML = '<article class="screen-card vehicle-choice-screen">' +
      '<div class="screen-kicker">' + screen.kicker + "</div>" +
      "<h2>" + screen.title + "</h2><p>" + screen.body + "</p>" +
      '<div class="vehicle-choice-grid" role="group" aria-label="Spôsob porovnávania">' +
      screen.choices.map(function (choice) {
        var selected = state.vehicleMode === choice.id;
        return '<button class="vehicle-choice-card' + (selected ? " is-selected" : "") +
          '" type="button" data-vehicle-mode="' + choice.id + '" aria-pressed="' +
          selected + '"><span class="vehicle-choice-title">' + choice.title +
          "</span><span class=\"vehicle-choice-description\">" + choice.description +
          "</span></button>";
      }).join("") + "</div>" +
      "</article>";

    root.querySelectorAll("[data-vehicle-mode]").forEach(function (button) {
      button.addEventListener("click", function () {
        window.Game.chooseVehicleMode(button.dataset.vehicleMode);
      });
    });
  }

  function getCountryOptions() {
    return Object.keys(window.GameData.emisiePodlaKrajinyNabijania).filter(function (name) {
      return window.GameData.emisiePodlaKrajinyNabijania[name].emisieNabijania.hodnota !== null;
    }).map(function (name) {
      return '<option value="' + name + '">' + name + "</option>";
    }).join("");
  }

  function renderGarage() {
    var text = window.GameData.garaz;
    var state = window.Game.getState();
    if (!state.selectedCar) {
      window.Game.setSelectedCar(carFromData(window.GameData.auta[0]));
      state = window.Game.getState();
    }

    garageMode = state.selectedCar.kind === "custom" ? "custom" : "preset";
    var presetSelected = state.selectedCar.kind === "preset" ? state.selectedCar.id : window.GameData.auta[0].id;
    var customName = state.selectedCar.kind === "custom" ? state.selectedCar.name : "";
    var customFuel = state.selectedCar.kind === "custom" ? state.selectedCar.fuelType : "benzín";
    var customConsumption = state.selectedCar.kind === "custom" ? state.selectedCar.consumption : 6.5;
    var pluginShare = state.selectedCar.fuelType === "plug-in-hybrid"
      ? state.selectedCar.electricShare
      : 50;
    root.innerHTML = '<article class="screen-card garage-screen">' +
      '<div class="screen-kicker">MOJA GARÁŽ</div><h2>' + text.title + "</h2>" +
      "<p>" + text.description + "</p>" +
      '<div class="garage-mode" role="group" aria-label="Spôsob výberu auta">' +
      '<button class="mode-button" type="button" data-mode="preset">VYBRAŤ ZO ZOZNAMU</button>' +
      '<button class="mode-button" type="button" data-mode="custom">ZADAŤ VLASTNÉ AUTO</button></div>' +
      '<div id="preset-panel" class="garage-panel">' +
      '<label class="field-label" for="preset-car">' + text.chooseCar + "</label>" +
      '<select class="field-control" id="preset-car"></select>' +
      '<p class="field-hint" id="preset-hint"></p></div>' +
      '<form id="custom-car-form" class="garage-panel" hidden>' +
      '<label class="field-label" for="custom-name">' + text.customName + "</label>" +
      '<input class="field-control" id="custom-name" name="name" maxlength="50" autocomplete="off" required>' +
      '<div class="form-grid"><div><label class="field-label" for="custom-fuel">' + text.fuelType + "</label>" +
      '<select class="field-control" id="custom-fuel" name="fuelType">' +
      '<option value="benzín">Benzín</option><option value="nafta">Nafta</option>' +
      '<option value="elektrina">Elektrina</option></select></div>' +
      '<div><label class="field-label" for="custom-consumption">' + text.consumption + "</label>" +
      '<div class="input-with-unit"><input class="field-control" id="custom-consumption" name="consumption" type="number" min="0.1" max="100" step="0.1" required>' +
      '<span id="custom-unit" aria-hidden="true"></span></div></div></div>' +
      '<button class="button button-small" type="submit">' + text.customButton + "</button>" +
      '<p class="form-error" id="custom-error" role="alert" hidden>' + text.customValidation + "</p></form>" +
      '<div class="slider-field"><div class="slider-heading"><label class="field-label" for="annual-mileage">' +
      text.annualMileage + '</label><output id="annual-mileage-value" for="annual-mileage"></output></div>' +
      '<input id="annual-mileage" class="range-control" type="range" min="5000" max="40000" step="500" aria-label="Ročný nájazd v kilometroch">' +
      '<div class="range-limits"><span>5 000 km</span><span>40 000 km</span></div></div>' +
      '<div class="form-grid country-row" id="charging-country-row"><div><label class="field-label" for="charging-country">' +
      text.chargingCountry + '</label><select class="field-control" id="charging-country">' +
      getCountryOptions() + "</select></div></div>" +
      '<div class="slider-field plugin-share-row" id="plugin-share-row" hidden>' +
      '<div class="slider-heading"><label class="field-label" for="plugin-electric-share">' +
      text.pluginShareLabel + '</label><output id="plugin-electric-share-value" for="plugin-electric-share"></output></div>' +
      '<input id="plugin-electric-share" class="range-control" type="range" min="0" max="100" step="5" aria-label="Podiel jázd plug-in hybridu na elektrinu">' +
      '<div class="range-limits"><span>0 %</span><span>100 %</span></div>' +
      '<p class="field-hint">' + text.pluginShareHelp + "</p></div>" +
      '<section class="garage-results" aria-live="polite" aria-labelledby="garage-result-heading">' +
      '<h3 id="garage-result-heading">TVOJ ODHAD</h3>' +
      '<div class="emissions-grid"><div class="emission-result"><span>' + text.emissionsPer100 +
      '</span><strong id="emissions-per-100"></strong></div>' +
      '<div class="emission-result"><span>' + text.emissionsPerYear +
      '</span><strong id="emissions-per-year"></strong></div></div>' +
      '<div id="emission-breakdown" class="emission-breakdown" hidden>' +
      '<div id="fuel-emissions-result"><span id="fuel-emissions-label"></span><strong id="fuel-emissions"></strong></div>' +
      '<div><span id="charging-emissions-label"></span><strong id="charging-emissions"></strong></div></div>' +
      '<p class="result-note" id="emissions-note">' + text.emissionsNote + "</p>" +
      '<div class="analogy-result"><span class="analogy-label">' + text.energyComparison +
      '</span><strong id="energy-analogy"></strong></div></section>' +
      '<section class="comparison-section"><h3>' + text.compareHeading + "</h3>" +
      '<div class="comparison-controls"><label class="visually-hidden" for="comparison-car">' + text.compareSelect + "</label>" +
      '<select class="field-control" id="comparison-car"><option value="">-- ' + text.compareSelect +
      " --</option>" + createCarOptions(presetSelected) + "</select>" +
      '<button class="button button-small" id="compare-car" type="button">' + text.compareButton + "</button></div>" +
      '<div id="comparison-result" class="comparison-result" hidden aria-live="polite"></div></section>' +
      '<div class="screen-actions garage-actions">' +
      '<button class="button button-secondary" type="button" data-action="skip-garage">' + text.skipButton + "</button>" +
      '<button class="button" type="button" data-action="continue-game">' + text.continueButton + "</button>" +
      "</div></article>";

    var presetPanel = document.getElementById("preset-panel");
    var customForm = document.getElementById("custom-car-form");
    var presetSelect = document.getElementById("preset-car");
    var customFuelSelect = document.getElementById("custom-fuel");
    var customConsumption = document.getElementById("custom-consumption");
    var customNameInput = document.getElementById("custom-name");
    var mileage = document.getElementById("annual-mileage");
    var countrySelect = document.getElementById("charging-country");
    var countryRow = document.getElementById("charging-country-row");
    var pluginShareRow = document.getElementById("plugin-share-row");
    var pluginShareSlider = document.getElementById("plugin-electric-share");
    var compareSelect = document.getElementById("comparison-car");

    presetSelect.innerHTML = window.GameData.auta.map(function (car) {
      if (car.id === "plug-in-hybrid") {
        var fuelRange = car.spotrebaPaliva.hodnota;
        var electricRange = car.spotrebaElektriny.hodnota;
        return '<option value="' + car.id + '">' + car.nazov + " · " +
          car.priklady.join("/") + " · " + formatNumber(fuelRange.min) + "–" +
          formatNumber(fuelRange.max) + " l + " + formatNumber(electricRange.min) + "–" +
          formatNumber(electricRange.max) + " kWh/100 km</option>";
      }
      return '<option value="' + car.id + '">' + car.nazov + " · " +
        fuelLabel(fuelTypeForCar(car)) + " · " + car.priklady.join("/") + "</option>";
    }).join("");
    presetSelect.value = presetSelected;
    customFuelSelect.value = customFuel;
    customNameInput.value = customName || "Vlastné auto";
    customConsumption.value = customConsumption;
    mileage.value = state.annualMileage;
    countrySelect.value = state.chargingCountry;
    pluginShareSlider.value = pluginShare;
    if (state.comparisonCarId) compareSelect.value = state.comparisonCarId;

    function updateMode() {
      presetPanel.hidden = garageMode !== "preset";
      customForm.hidden = garageMode !== "custom";
      root.querySelectorAll("[data-mode]").forEach(function (button) {
        var active = button.dataset.mode === garageMode;
        button.classList.toggle("is-active", active);
        button.setAttribute("aria-pressed", String(active));
      });
      updateCustomUnit();
    }

    function updateCustomUnit() {
      document.getElementById("custom-unit").textContent =
        customFuelSelect.value === "elektrina" ? "kWh/100 km" : "l/100 km";
    }

    function currentCar() {
      var currentState = window.Game.getState();
      if (currentState.selectedCar) return currentState.selectedCar;
      return carFromData(window.GameData.auta[0]);
    }

    function getAnalogy(stats) {
      var key = String(stats.energyPer100Km);
      if (!analogyCache[key]) {
        analogyCache[key] = window.Game.formatujPrirovnanie(stats.energyPer100Km);
      }
      return analogyCache[key];
    }

    function statsFor(car) {
      return window.Game.calculateVehicleStats(
        car,
        window.Game.getState().annualMileage,
        window.Game.getState().chargingCountry
      );
    }

    function updateComparison() {
      var result = document.getElementById("comparison-result");
      var comparisonId = window.Game.getState().comparisonCarId;
      var compareCar = window.GameData.auta.find(function (car) {
        return car.id === comparisonId;
      });
      if (!compareCar || (currentCar().id && currentCar().id === compareCar.id)) {
        result.hidden = true;
        result.textContent = "";
        return;
      }

      var primaryStats = statsFor(currentCar());
      var compareStats = statsFor(carFromData(compareCar));
      var difference = Math.abs(primaryStats.annualEmission - compareStats.annualEmission);
      var lowerName = primaryStats.annualEmission <= compareStats.annualEmission
        ? currentCar().name
        : compareCar.nazov;
      result.hidden = false;
      result.innerHTML = "<h4>" + escapeHtml(compareCar.nazov) + "</h4>" +
        '<div class="comparison-grid"><div><span>' + escapeHtml(currentCar().name) + "</span><strong>" +
        formatEmissions(primaryStats.emissionPer100Km) + " / 100 km</strong></div>" +
        "<div><span>" + escapeHtml(compareCar.nazov) + "</span><strong>" +
        formatEmissions(compareStats.emissionPer100Km) + " / 100 km</strong></div></div>" +
        "<p>Za rok vypustí " + escapeHtml(lowerName) + " približne o " +
        formatEmissions(difference) + " menej.</p>";
    }

    function updateResults() {
      var car = currentCar();
      var stats = statsFor(car);
      var isElectric = car.fuelType === "elektrina";
      var isPlugInHybrid = car.fuelType === "plug-in-hybrid";
      var usesChargingMix = isElectric || isPlugInHybrid;
      document.getElementById("emissions-per-100").textContent =
        formatEmissions(stats.emissionPer100Km) + " / 100 km";
      document.getElementById("emissions-per-year").textContent =
        formatEmissions(stats.annualEmission) + " / rok";
      document.getElementById("annual-mileage-value").textContent =
        formatNumber(window.Game.getState().annualMileage, 0) + " km";
      document.getElementById("energy-analogy").textContent = getAnalogy(stats);
      countryRow.hidden = !usesChargingMix;
      pluginShareRow.hidden = !isPlugInHybrid;
      pluginShareSlider.value = isPlugInHybrid ? car.electricShare : 50;
      document.getElementById("plugin-electric-share-value").textContent =
        (isPlugInHybrid ? car.electricShare : 50) + " %";
      var breakdown = document.getElementById("emission-breakdown");
      breakdown.hidden = !usesChargingMix;
      if (usesChargingMix) {
        document.getElementById("fuel-emissions-result").hidden = !isPlugInHybrid;
        document.getElementById("fuel-emissions-label").textContent =
          isPlugInHybrid ? text.fuelEmissions : "";
        document.getElementById("fuel-emissions").textContent =
          isPlugInHybrid ? formatEmissions(stats.fuelEmissionPer100Km) + " / 100 km" : "";
        document.getElementById("charging-emissions-label").textContent = text.chargingEmissions;
        document.getElementById("charging-emissions").textContent =
          formatEmissions(stats.chargingEmissionPer100Km) + " / 100 km";
      }
      var selectedPreset = window.GameData.auta.find(function (item) {
        return item.id === car.id;
      });
      var modelExamples = selectedPreset ? " · " + selectedPreset.priklady.join("/") : "";
      var vehicleConsumption = isPlugInHybrid
        ? formatNumber(car.consumption) + " l/100 km pri jazde na benzín + " +
          formatNumber(car.electricConsumption) + " kWh/100 km pri jazde na elektrinu"
        : formatNumber(car.consumption) + " " +
          (isElectric ? "kWh/100 km" : "l/100 km");
      document.getElementById("preset-hint").textContent = car.name + modelExamples +
        " · " + fuelLabel(car.fuelType) + " · " + vehicleConsumption;
      var note = document.getElementById("emissions-note");
      if (isPlugInHybrid) note.textContent = text.pluginNote;
      else if (isElectric) note.textContent = text.electricNote;
      else note.textContent = text.combustionNote;
      updateComparison();
    }

    root.querySelectorAll("[data-mode]").forEach(function (button) {
      button.addEventListener("click", function () {
        garageMode = button.dataset.mode;
        if (garageMode === "preset") {
          var selectedPreset = window.GameData.auta.find(function (car) {
            return car.id === presetSelect.value;
          });
          window.Game.setSelectedCar(carFromData(selectedPreset || window.GameData.auta[0]));
        }
        updateMode();
        updateResults();
      });
    });

    presetSelect.addEventListener("change", function () {
      var selectedPreset = window.GameData.auta.find(function (car) {
        return car.id === presetSelect.value;
      });
      if (!selectedPreset) return;
      window.Game.setSelectedCar(carFromData(selectedPreset));
      window.Game.setComparisonCarId(null);
      compareSelect.value = "";
      updateResults();
    });

    customFuelSelect.addEventListener("change", updateCustomUnit);
    customForm.addEventListener("submit", function (event) {
      event.preventDefault();
      var name = customNameInput.value.trim();
      var consumption = Number(customConsumption.value);
      var error = document.getElementById("custom-error");
      if (!name || !Number.isFinite(consumption) || consumption <= 0 || consumption > 100) {
        error.hidden = false;
        customNameInput.focus();
        return;
      }
      error.hidden = true;
      window.Game.setSelectedCar({
        kind: "custom",
        name: name,
        fuelType: customFuelSelect.value,
        consumption: consumption
      });
      garageMode = "custom";
      updateMode();
      updateResults();
    });

    mileage.addEventListener("input", function () {
      window.Game.setAnnualMileage(Number(mileage.value));
      updateResults();
    });

    countrySelect.addEventListener("change", function () {
      window.Game.setChargingCountry(countrySelect.value);
      analogyCache = {};
      updateResults();
    });

    pluginShareSlider.addEventListener("input", function () {
      var share = Number(pluginShareSlider.value);
      window.Game.setPluginElectricShare(share);
      document.getElementById("plugin-electric-share-value").textContent = share + " %";
      updateResults();
    });

    document.getElementById("compare-car").addEventListener("click", function () {
      window.Game.setComparisonCarId(compareSelect.value);
      updateComparison();
    });

    root.querySelector('[data-action="skip-garage"]').addEventListener("click", function () {
      window.Game.finishVehicleChoice();
    });
    root.querySelector('[data-action="continue-game"]').addEventListener("click", function () {
      window.Game.finishVehicleChoice();
    });

    updateMode();
    updateResults();
  }

  function renderTutorial() {
    var tutorial = window.GameData.tutor;
    var state = window.Game.getState();
    var stepIndex = state.tutorialStep;
    var step = tutorial.steps[stepIndex];
    var visual = "";

    if (step.visual === "slider") {
      visual = '<div class="tutorial-visual"><label class="field-label" for="tutorial-slider">TVOJ ODHAD</label>' +
        '<output id="tutorial-slider-value" for="tutorial-slider">50</output>' +
        '<input class="range-control" id="tutorial-slider" type="range" min="0" max="100" value="50" aria-label="Ukážkový posuvník">' +
        '<div class="range-limits"><span>0</span><span>100</span></div></div>';
    } else if (step.visual === "points") {
      visual = '<div class="tutorial-visual points-demo"><span>ČÍM BLIŽŠIE, TÝM VIAC</span>' +
        '<strong>ODHAD <i>→</i> BODY</strong><span>Správna odpoveď ti ukáže prečo.</span></div>';
    } else {
      visual = '<div class="tutorial-visual fact-demo" aria-label="Príklad výberu faktu alebo mýtu">' +
        '<span class="demo-claim">Elektromobil pri jazde nevypúšťa výfukové plyny.</span>' +
        '<span class="demo-choice">FAKT</span><span class="demo-choice demo-myth">MÝTUS</span></div>';
    }

    root.innerHTML = '<article class="screen-card tutorial-screen">' +
      '<div class="screen-kicker">TUTORIÁL · KROK ' + (stepIndex + 1) + " Z 3</div>" +
      "<h2>" + step.title + "</h2><p>" + step.text + "</p>" + visual +
      '<p class="tutorial-promise">' + tutorial.promise + "</p>" +
      '<div class="screen-actions">' +
      '<button class="button button-secondary" type="button" data-action="skip-tutorial">PRESKOČIŤ TUTORIÁL</button>' +
      '<button class="button" type="button" data-action="next-tutorial">' +
      (stepIndex === tutorial.steps.length - 1 ? tutorial.finishButton : tutorial.nextButton) +
      "</button></div></article>";

    var slider = document.getElementById("tutorial-slider");
    if (slider) {
      var sliderOutput = document.getElementById("tutorial-slider-value");
      slider.addEventListener("input", function () {
        sliderOutput.value = slider.value;
        sliderOutput.textContent = slider.value;
      });
    }
    root.querySelector('[data-action="skip-tutorial"]').addEventListener("click", function () {
      window.Game.finishTutorial();
    });
    root.querySelector('[data-action="next-tutorial"]').addEventListener("click", function () {
      window.Game.nextTutorialStep();
    });
  }

  function formatMeasureValue(value, step) {
    var decimals = 0;
    var stepText = String(step);
    if (stepText.indexOf(".") !== -1) decimals = stepText.split(".")[1].length;
    return new Intl.NumberFormat("sk-SK", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    }).format(value);
  }

  function renderIntervalChoices(round, measure, selectedIndex, disabled) {
    if (!measure.intervals) return "";
    return '<fieldset class="interval-field"><legend>Najprv vyber interval</legend>' +
      '<div class="interval-options">' + measure.intervals.map(function (interval, index) {
        var selected = selectedIndex === index;
        return '<button class="interval-option' + (selected ? " is-selected" : "") +
          '" type="button" data-interval="' + index + '" data-measure="' + measure.id +
          '" aria-pressed="' + selected + '" aria-disabled="' + !!disabled + '"' +
          (disabled ? " disabled" : "") + "><span>" + interval.label.toUpperCase() +
          "</span><small>" + formatMeasureValue(interval.min, measure.step) + "–" +
          formatMeasureValue(interval.max, measure.step) + " " + measure.data.jednotka +
          "</small></button>";
      }).join("") + "</div></fieldset>";
  }

  function renderEstimateControl(measure, draft, disabled) {
    var selectedIndex = draft.intervals[measure.id];
    if (measure.intervals && !Number.isInteger(selectedIndex)) {
      return '<p class="interval-prompt">Vyber interval a potom posuň jazdec.</p>';
    }

    var bounds = Number.isInteger(selectedIndex)
      ? measure.intervals[selectedIndex]
      : { min: measure.min, max: measure.max };
    var value = draft.estimates[measure.id];
    if (!Number.isFinite(value)) value = (bounds.min + bounds.max) / 2;
    return '<div class="estimate-slider">' +
      '<div class="slider-heading"><label class="field-label" for="estimate-' + measure.id + '">' +
      "TVOJ ODHAD · " + measure.label + '</label><output id="estimate-value-' + measure.id +
      '" for="estimate-' + measure.id + '">' + formatMeasureValue(value, measure.step) +
      " " + measure.data.jednotka + "</output></div>" +
      '<input class="range-control phase1-range" id="estimate-' + measure.id +
      '" data-measure="' + measure.id + '" type="range" min="' + bounds.min +
      '" max="' + bounds.max + '" step="' + measure.step + '" value="' + value + '"' +
      (disabled ? ' disabled aria-disabled="true"' : ' aria-disabled="false"') +
      ' aria-label="Odhad: ' + measure.label + '">' +
      '<div class="range-limits"><span>' + formatMeasureValue(bounds.min, measure.step) +
      " " + measure.data.jednotka + "</span><span>" +
      formatMeasureValue(bounds.max, measure.step) + " " + measure.data.jednotka +
      "</span></div></div>";
  }

  function renderAnswerAxis(measure, component) {
    var span = measure.max - measure.min;
    var estimatePosition = Math.max(0, Math.min(100, (component.estimate - measure.min) / span * 100));
    var actualPosition = Math.max(0, Math.min(100, (component.actual - measure.min) / span * 100));
    return '<section class="answer-measure">' +
      '<h3>' + measure.label + "</h3>" +
      '<div class="answer-axis" role="img" aria-label="Odhad ' +
      formatMeasureValue(component.estimate, measure.step) + "; skutočnosť " +
      formatMeasureValue(component.actual, measure.step) + " " + component.unit + '">' +
      '<span class="axis-marker axis-estimate" style="left:' + estimatePosition + '%"><i>ODHAD</i></span>' +
      '<span class="axis-marker axis-actual" style="left:' + actualPosition + '%"><i>DÁTA</i></span>' +
      "</div><div class=\"axis-limits\"><span>" + formatMeasureValue(measure.min, measure.step) +
      "</span><span>" + formatMeasureValue(measure.max, measure.step) + "</span></div>" +
      '<div class="answer-values"><div><span>TVÔJ ODHAD</span><strong>' +
      formatMeasureValue(component.estimate, measure.step) + " " + component.unit +
      "</strong></div><div><span>SKUTOČNOSŤ</span><strong>" +
      formatMeasureValue(component.actual, measure.step) + " " + component.unit +
      "</strong></div><div><span>BODY ZA TENTO ODHAD</span><strong>" +
      component.points + " / 100</strong></div></div></section>";
  }

  function renderAnalogies(round) {
    var comparisons = window.Game.formatujPrirovnanie(
      round.analogyValue,
      round.analogyMode
    ).split("; ");
    return '<section class="phase1-analogies"><h3>JE TO AKO…</h3><ul>' +
      comparisons.map(function (comparison) {
        return "<li>" + escapeHtml(comparison) + "</li>";
      }).join("") + "</ul></section>";
  }

  function renderPhase1Round(round, state, mod, historyEntry) {
    var isReview = mod === "prezeranie";
    var questionIndex = window.GameData.phase1.questions.findIndex(function (question) {
      return question.id === round.id;
    });
    var result = isReview
      ? historyEntry.result
      : (state.phase1Result || state.phase1Answers[questionIndex] || null);
    var draft = isReview
      ? { estimates: {}, intervals: result.intervals || {}, helpUsed: result.helpUsed, helpShown: false }
      : (state.phase1Draft || { estimates: {}, intervals: {}, helpUsed: false, helpShown: false });
    if (isReview) {
      result.components.forEach(function (component) {
        draft.estimates[component.id] = component.estimate;
      });
      round.measures.forEach(function (measure) {
        if (!measure.intervals || Number.isInteger(draft.intervals[measure.id])) return;
        var estimate = draft.estimates[measure.id];
        var matchingInterval = measure.intervals.findIndex(function (interval) {
          return estimate >= interval.min && estimate <= interval.max;
        });
        if (matchingInterval !== -1) draft.intervals[measure.id] = matchingInterval;
      });
    }
    var anchorSource = round.anchor.zdroj || round.anchor.data.zdroj;
    var anchorYear = round.anchor.rok || round.anchor.data.rok;
    var isAnswered = !!result;
    var controls = round.measures.map(function (measure) {
      return '<div class="phase1-measure"><h3>' + measure.label + "</h3>" +
        renderIntervalChoices(round, measure, draft.intervals[measure.id], isReview) +
        renderEstimateControl(measure, draft, isReview) + "</div>";
    }).join("");
    var resultMarkup = "";

    if (isAnswered) {
      var components = result.components;
      resultMarkup = '<section class="phase1-result" aria-live="polite">' +
        '<div class="round-score"><span>' + window.GameData.phase1.scoreLabel +
        '</span><strong>' + result.points + " / 100</strong></div>" +
        '<p class="points-note">' + window.GameData.phase1.pointsNote + "</p>" +
        (result.helpUsed
          ? '<p class="help-used-note">' + window.GameData.phase1.helpUsedNote + "</p>"
          : "") +
        '<div class="answer-measures">' + round.measures.map(function (measure) {
          var component = components.find(function (item) {
            return item.id === measure.id;
          });
          return renderAnswerAxis(measure, component);
        }).join("") + "</div>" +
        '<section class="phase1-explanation"><h3>ČO HOVORIA DÁTA?</h3>' +
        round.explanation.map(function (sentence) {
          return "<p>" + sentence + "</p>";
        }).join("") + "</section>" +
        (round.formula
          ? '<section class="formula-steps"><h3>VÝPOČET KROK ZA KROKOM</h3>' +
            round.formula.map(function (line, index) {
              return '<p><span>' + (index + 1) + "</span>" + line + "</p>";
            }).join("") + "</section>"
          : "") +
        renderAnalogies(round) +
        '<p class="phase1-source">Zdroj: <a href="' + round.zdroj.odkaz +
        '" target="_blank" rel="noopener noreferrer">' + round.zdroj.nazov +
        "</a> · " + round.rok + "</p>" +
        renderPersonalCarLine(result.vehicleComparison) + "</section>";
    }

    var backButton = window.Game.canGoBackHistory()
      ? '<button class="button button-secondary button-small phase1-back" type="button" data-action="back-phase1">← SPÄŤ</button>'
      : "";
    var actions = isReview
      ? '<div class="screen-actions phase1-actions">' + backButton +
        '<button class="button" type="button" data-action="next-review">ĎALEJ →</button></div>'
      : (isAnswered
        ? '<div class="screen-actions phase1-actions">' + backButton +
          '<button class="button" type="button" data-action="next-round">' +
          window.GameData.phase1.nextButton + "</button></div>"
        : '<div class="screen-actions phase2-actions">' + backButton +
          '<button class="button phase1-submit" type="button" data-action="compare" ' +
          (canSubmitPhase1(round, draft) ? "" : "disabled") + ">" +
          window.GameData.phase1.compareButton + "</button></div>");
    var reviewerNotice = isReview
      ? '<p class="review-notice" aria-live="polite">Prezeráš si odpoveď. Zmena nie je možná.</p>'
      : "";

    root.innerHTML = reviewerNotice + '<article class="screen-card phase1-screen">' +
      '<div class="screen-kicker">FÁZA 1 · TIPNI ČÍSLO · ' + (questionIndex + 1) + " Z 5</div>" +
      "<h2>" + round.title + "</h2><p>" + round.context + "</p>" +
      '<section class="anchor-card" aria-label="Orientačný bod">' +
      '<span class="anchor-label">ORIENTAČNÝ BOD</span><p>' + round.anchor.text + "</p>" +
      '<span class="anchor-source">' + anchorSource.nazov + " · " + anchorYear + "</span></section>" +
      (isReview
        ? '<div class="phase1-measures">' + controls + "</div>" + resultMarkup
        : !isAnswered
        ? '<button class="text-button hint-button" type="button" data-action="show-hint" aria-expanded="' +
          draft.helpShown + '"' + (draft.helpUsed ? " disabled" : "") + ">" +
          window.GameData.phase1.helpButton + "</button>" +
          (draft.helpShown ? '<p class="hint-content" role="status">' + round.hint + "</p>" : "") +
          '<div class="phase1-measures">' + controls + "</div>"
        : resultMarkup) +
      actions +
      "</article>";

    root.querySelectorAll(".phase1-range").forEach(function (slider) {
      slider.addEventListener("input", function () {
        var value = Number(slider.value);
        window.Game.setPhase1Estimate(slider.dataset.measure, value);
        document.getElementById("estimate-value-" + slider.dataset.measure).textContent =
          formatMeasureValue(value, round.measures.find(function (measure) {
            return measure.id === slider.dataset.measure;
          }).step) + " " + round.measures.find(function (measure) {
            return measure.id === slider.dataset.measure;
          }).data.jednotka;
      });
    });

    root.querySelectorAll("[data-interval]").forEach(function (button) {
      button.addEventListener("click", function () {
        window.Game.setPhase1Interval(button.dataset.measure, Number(button.dataset.interval));
      });
    });

    var hintButton = root.querySelector('[data-action="show-hint"]');
    if (hintButton) hintButton.addEventListener("click", window.Game.showPhase1Hint);

    var submitButton = root.querySelector('[data-action="compare"]');
    if (submitButton) submitButton.addEventListener("click", window.Game.submitPhase1Round);

    var nextButton = root.querySelector('[data-action="next-round"]');
    if (nextButton) nextButton.addEventListener("click", window.Game.advancePhase1);

    var backButtonElement = root.querySelector('[data-action="back-phase1"]');
    if (backButtonElement) backButtonElement.addEventListener("click", window.Game.goBackHistory);

    var nextReviewButton = root.querySelector('[data-action="next-review"]');
    if (nextReviewButton) nextReviewButton.addEventListener("click", window.Game.advanceHistoryReview);
  }

  function canSubmitPhase1(round, draft) {
    return round.measures.every(function (measure) {
      return Number.isFinite(draft.estimates[measure.id]) &&
        (!measure.intervals || Number.isInteger(draft.intervals[measure.id]));
    });
  }

  function renderTransition(state) {
    var config = window.GameData.transitions[state.transitionTo];
    if (!config) {
      window.Game.goTo("intro");
      return;
    }

    var backButton = window.Game.canGoBackHistory()
      ? '<button class="button button-secondary button-small phase1-back" type="button" data-action="back-transition">← SPÄŤ</button>'
      : "";
    var summaryMarkup = "";

    if (state.transitionTo === "phase2") {
      var closeThreshold = window.GameData.phase1.closeEstimateMinimumPoints;
      var closeCount = state.phase1Answers.filter(function (answer) {
        return answer && answer.points >= closeThreshold;
      }).length;
      summaryMarkup = '<section class="transition-summary" aria-label="Súhrn fázy 1">' +
        '<div><span>BODY ZA FÁZU 1</span><strong>' +
        state.phase1Score + " / 500</strong></div>" +
        '<div><span>ODHADY BLÍZKO SKUTOČNOSTI</span><strong>' +
        closeCount + " / " + window.GameData.phase1.questions.length + "</strong></div>" +
        '<p>Blízky odhad znamená aspoň ' + closeThreshold + " bodov zo 100.</p></section>";
    } else if (state.transitionTo === "phase3") {
      var phase2Summary = state.phase2Summary || {
        score: state.phase2Score,
        correctAnswers: state.phase2Correct,
        totalAnswers: state.phase2Path.length
      };
      summaryMarkup = '<section class="transition-summary" aria-label="Súhrn fázy 2">' +
        '<div><span>BODY ZA FÁZU 2</span><strong>' +
        phase2Summary.score + " / 600</strong></div>" +
        '<div><span>SPRÁVNE ODPOVEDI</span><strong>' +
        phase2Summary.correctAnswers + " / " + phase2Summary.totalAnswers +
        "</strong></div></section>";
    } else if (state.transitionTo === "results") {
      var phase3Summary = state.phase3Summary || {
        score: state.phase3Score,
        correctAnswers: state.phase3Correct,
        totalAnswers: state.phase3Path.length
      };
      summaryMarkup = '<section class="transition-summary" aria-label="Súhrn fázy 3">' +
        '<div><span>BODY ZA FÁZU 3</span><strong>' +
        phase3Summary.score + " / 300</strong></div>" +
        '<div><span>SPRÁVNE ODPOVEDI</span><strong>' +
        phase3Summary.correctAnswers + " / " + phase3Summary.totalAnswers +
        "</strong></div><p>Celkom: " + state.score + " / " +
        window.GameData.results.maxScore + " bodov</p></section>";
    }

    root.innerHTML = '<article class="screen-card phase-transition-screen" aria-labelledby="transition-title">' +
      '<p class="screen-kicker">' + escapeHtml(config.kicker) + "</p>" +
      '<h2 id="transition-title">' + escapeHtml(config.title) + "</h2>" +
      '<p class="transition-description">' + escapeHtml(config.body) + "</p>" +
      summaryMarkup +
      '<div class="screen-actions phase1-actions transition-actions">' + backButton +
      '<button class="button" type="button" data-action="continue-transition">' +
      escapeHtml(config.button) + "</button></div></article>";

    root.querySelector('[data-action="continue-transition"]')
      .addEventListener("click", window.Game.continueTransition);
    var backButtonElement = root.querySelector('[data-action="back-transition"]');
    if (backButtonElement) backButtonElement.addEventListener("click", window.Game.goBackHistory);
  }

  function renderPhase2Question(question, state, mod, historyEntry) {
    var config = window.GameData.phase2;
    var isReview = mod === "prezeranie";
    var result = isReview ? historyEntry.result : state.phase2Result;
    var answered = !!result;
    var sourceType = config.sources[question.zdrojTyp] || config.sources.official;
    var pathIndex = state.phase2Path.indexOf(question.id);
    var stepNumber = (pathIndex === -1 ? state.phase2Path.length : pathIndex) + 1;
    var resultMarkup = "";

    if (answered) {
      resultMarkup = '<section class="phase2-result" aria-live="polite">' +
        '<div class="round-score"><span>' + config.scoreLabel +
        '</span><strong>' + result.points + " / 100</strong></div>" +
        '<p class="phase2-player-answer">Tvoja odpoveď: <strong>' +
        escapeHtml(result.playerAnswer) + "</strong> · správna odpoveď: <strong>" +
        escapeHtml(result.correctAnswer) + "</strong></p>" +
        '<section class="phase1-explanation"><h3>ČO HOVORIA DÁTA?</h3>' +
        question.vysvetlenie.map(function (sentence) {
          return "<p>" + escapeHtml(sentence) + "</p>";
        }).join("") + "</section>" +
        '<section class="phase2-verification"><h3>' + escapeHtml(config.verifyHeading) +
        "</h3><p>" + escapeHtml(question.overenie) + "</p></section>" +
        (question.prirovnanie
          ? '<section class="phase1-analogies"><h3>JE TO AKO…</h3><p>' +
            escapeHtml(window.Game.formatujPrirovnanie(
              question.prirovnanie.hodnota,
              question.prirovnanie.typ
            ).split(";")[0]) + "</p></section>"
          : "") +
        '<p class="phase1-source">Zdroj: <a href="' + escapeHtml(question.zdroj.odkaz) +
        '" target="_blank" rel="noopener noreferrer">' +
        escapeHtml(question.zdroj.nazov) + "</a> · " +
        escapeHtml(question.zdroj.rok) + "</p></section>";
    }

    var backButton = window.Game.canGoBackHistory()
      ? '<button class="button button-secondary button-small phase1-back" type="button" data-action="back-phase2">← SPÄŤ</button>'
      : "";
    var actions = isReview
      ? '<div class="screen-actions phase1-actions">' + backButton +
        '<button class="button" type="button" data-action="next-phase2-review">ĎALEJ →</button></div>'
      : (answered
        ? '<div class="screen-actions phase1-actions">' + backButton +
          '<button class="button" type="button" data-action="next-phase2">ĎALEJ</button></div>'
        : '<div class="screen-actions phase1-actions">' + backButton +
          '<div class="phase2-answer-options" role="group" aria-label="Vyber odpoveď">' +
          '<button class="button phase2-answer-fact" type="button" data-answer-phase2="fact">FAKT</button>' +
          '<button class="button phase2-answer-myth" type="button" data-answer-phase2="myth">MÝTUS</button>' +
          '<button class="button button-secondary phase2-answer-unknown" type="button" data-answer-phase2="unknown">NEVIEM</button>' +
          "</div></div>");
    var reviewerNotice = isReview
      ? '<p class="review-notice" aria-live="polite">Prezeráš si odpoveď. Zmena nie je možná.</p>'
      : "";
    var reviewClass = isReview ? " is-review" : "";

    root.innerHTML = reviewerNotice + '<article class="screen-card phase2-screen' + reviewClass + '">' +
      '<div class="screen-kicker">FÁZA 2 · FAKT ALEBO MÝTUS · ' +
      stepNumber + " Z 6 · " + escapeHtml(question.tema) + "</div>" +
      '<div class="claim-source-type"><span aria-hidden="true">' +
      escapeHtml(sourceType.ikona) + '</span><strong>' +
      escapeHtml(sourceType.nazov) + "</strong></div>" +
      '<h2 class="phase2-claim">' + escapeHtml(question.text) + "</h2>" +
      (answered ? resultMarkup :
        '<div class="phase2-answer-prompt">Čo si o tomto tvrdení myslíš?</div>') +
      actions + "</article>";

    root.querySelectorAll("[data-answer-phase2]").forEach(function (button) {
      button.addEventListener("click", function () {
        window.Game.submitPhase2Answer(button.dataset.answerPhase2);
      });
    });
    var nextButton = root.querySelector('[data-action="next-phase2"]');
    if (nextButton) nextButton.addEventListener("click", window.Game.advancePhase2);
    var backButtonElement = root.querySelector('[data-action="back-phase2"]');
    if (backButtonElement) backButtonElement.addEventListener("click", window.Game.goBackHistory);
    var nextReviewButton = root.querySelector('[data-action="next-phase2-review"]');
    if (nextReviewButton) nextReviewButton.addEventListener("click", window.Game.advanceHistoryReview);
  }

  function renderPhase2() {
    var state = window.Game.getState();
    if (state.reviewingHistoryId) {
      var historyEntry = state.historia.find(function (entry) {
        return entry.id === state.reviewingHistoryId;
      });
      if (historyEntry && historyEntry.phase === "phase2") {
        var reviewedQuestion = window.GameData.phase2.questions.find(function (question) {
          return question.id === historyEntry.questionId;
        });
        if (reviewedQuestion && historyEntry.result) {
          renderPhase2Question(reviewedQuestion, state, "prezeranie", historyEntry);
          return;
        }
      }
    }
    if (state.phase2Complete) {
      window.Game.beginTransition("phase3");
      return;
    }
    var question = window.GameData.phase2.questions.find(function (item) {
      return item.id === state.phase2NodeId;
    });
    if (question) renderPhase2Question(question, state, "hra", null);
  }

  function renderPhase3Question(question, state, mod, historyEntry) {
    var config = window.GameData.phase3;
    var isReview = mod === "prezeranie";
    var result = isReview ? historyEntry.result : state.phase3Result;
    var answered = !!result;
    var source = question.zdroj;
    var pathIndex = state.phase3Path.indexOf(question.id);
    var stepNumber = (pathIndex === -1 ? state.phase3Path.length : pathIndex) + 1;
    var sourceMarkup = source.odkaz
      ? '<a href="' + escapeHtml(source.odkaz) +
        '" target="_blank" rel="noopener noreferrer">' + escapeHtml(source.nazov) + "</a>"
      : "<span>" + escapeHtml(source.nazov) + "</span>" +
        '<span class="phase3-fictional-source"> · Fiktívny zdroj, odkaz neexistuje</span>';
    var resultMarkup = "";

    if (answered) {
      resultMarkup = '<section class="phase3-result" aria-live="polite">' +
        '<div class="round-score"><span>BODY ZA KOLO</span><strong>' +
        result.points + " / 100</strong></div>" +
        '<p class="phase2-player-answer">Tvoja odpoveď: <strong>' +
        escapeHtml(result.playerAnswer) + "</strong> · správna odpoveď: <strong>" +
        escapeHtml(result.correctAnswer) + "</strong></p>" +
        '<section class="phase1-explanation"><h3>ČO HOVORIA DÁTA?</h3>' +
        question.vysvetlenie.map(function (sentence) {
          return "<p>" + escapeHtml(sentence) + "</p>";
        }).join("") + "</section>" +
        '<p class="phase3-tip"><strong>Tip:</strong> ' +
        escapeHtml(question.overenie) + "</p>" +
        (question.prirovnanie
          ? '<section class="phase1-analogies"><h3>JE TO AKO…</h3><p>' +
            escapeHtml(window.Game.formatujPrirovnanie(
              question.prirovnanie.hodnota,
              question.prirovnanie.typ
            ).split(";")[0]) + "</p></section>"
          : "") +
        '<p class="phase1-source">Zdroj: ' + sourceMarkup +
        " · " + escapeHtml(source.rok) + "</p></section>";
    }

    var backButton = window.Game.canGoBackHistory()
      ? '<button class="button button-secondary button-small phase1-back" type="button" data-action="back-phase3">← SPÄŤ</button>'
      : "";
    var actions = isReview
      ? '<div class="screen-actions phase1-actions">' + backButton +
        '<button class="button" type="button" data-action="next-phase3-review">ĎALEJ →</button></div>'
      : (answered
        ? '<div class="screen-actions phase1-actions">' + backButton +
          '<button class="button" type="button" data-action="next-phase3">ĎALEJ</button></div>'
        : '<div class="screen-actions phase1-actions">' + backButton +
          '<div class="phase2-answer-options" role="group" aria-label="Vyber odpoveď">' +
          '<button class="button phase2-answer-fact" type="button" data-answer-phase3="fact">FAKT</button>' +
          '<button class="button phase2-answer-myth" type="button" data-answer-phase3="myth">MÝTUS</button>' +
          '<button class="button button-secondary phase2-answer-unknown" type="button" data-answer-phase3="unknown">NEVIEM</button>' +
          "</div></div>");
    var reviewerNotice = isReview
      ? '<p class="review-notice" aria-live="polite">Prezeráš si odpoveď. Zmena nie je možná.</p>'
      : "";

    root.innerHTML = reviewerNotice + '<article class="screen-card phase3-screen' +
      (isReview ? " is-review" : "") + '">' +
      '<div class="screen-kicker">FÁZA 3 · AI ASISTENT · ' +
      stepNumber + " Z 3 · " + escapeHtml(question.tema) + "</div>" +
      '<section class="phase3-chat-window" aria-label="Konverzácia s AI asistentom">' +
      '<div class="phase3-ai-badge"><span aria-hidden="true">✦</span> AI ASISTENT</div>' +
      '<blockquote class="phase3-ai-bubble"><p>' + escapeHtml(question.text) +
      "</p></blockquote></section>" +
      (answered ? resultMarkup :
        '<div class="phase2-answer-prompt">Znie to presvedčivo. Je to fakt alebo mýtus?</div>') +
      actions + "</article>";

    root.querySelectorAll("[data-answer-phase3]").forEach(function (button) {
      button.addEventListener("click", function () {
        window.Game.submitPhase3Answer(button.dataset.answerPhase3);
      });
    });
    var nextButton = root.querySelector('[data-action="next-phase3"]');
    if (nextButton) nextButton.addEventListener("click", window.Game.advancePhase3);
    var backButtonElement = root.querySelector('[data-action="back-phase3"]');
    if (backButtonElement) backButtonElement.addEventListener("click", window.Game.goBackHistory);
    var nextReviewButton = root.querySelector('[data-action="next-phase3-review"]');
    if (nextReviewButton) nextReviewButton.addEventListener("click", window.Game.advanceHistoryReview);
  }

  function renderPhase3() {
    var state = window.Game.getState();
    if (state.reviewingHistoryId) {
      var historyEntry = state.historia.find(function (entry) {
        return entry.id === state.reviewingHistoryId;
      });
      if (historyEntry && historyEntry.phase === "phase3") {
        var reviewedQuestion = window.GameData.phase3.questions.find(function (question) {
          return question.id === historyEntry.questionId;
        });
        if (reviewedQuestion && historyEntry.result) {
          renderPhase3Question(reviewedQuestion, state, "prezeranie", historyEntry);
          return;
        }
      }
    }
    if (state.phase3Complete) {
      window.Game.beginTransition("results");
      return;
    }
    var question = window.GameData.phase3.questions.find(function (item) {
      return item.id === state.phase3NodeId;
    });
    if (question) renderPhase3Question(question, state, "hra", null);
  }

  function renderPhase1() {
    var state = window.Game.getState();
    var questions = window.GameData.phase1.questions;
    if (state.reviewingHistoryId) {
      var historyEntry = state.historia.find(function (entry) {
        return entry.id === state.reviewingHistoryId;
      });
      if (historyEntry && historyEntry.phase === "phase1") {
        var reviewedQuestion = questions.find(function (question) {
          return question.id === historyEntry.questionId;
        });
        if (reviewedQuestion && historyEntry.result) {
          renderPhase1Round(reviewedQuestion, state, "prezeranie", historyEntry);
          return;
        }
      }
    }
    if (state.phase1Round >= questions.length) {
      window.Game.beginTransition("phase2");
      return;
    }
    renderPhase1Round(questions[state.phase1Round], state, "hra", null);
  }

  function resultHistoryEntry(state, phase, questionId) {
    return state.historia.find(function (entry) {
      return entry.phase === phase && entry.questionId === questionId;
    }) || null;
  }

  function renderPhase1Results(state) {
    return '<section class="results-section" aria-labelledby="results-numbers-heading">' +
      '<h3 id="results-numbers-heading">PREHĽAD ČÍSEL</h3><ol class="results-round-list">' +
      window.GameData.phase1.questions.map(function (question, index) {
        var entry = resultHistoryEntry(state, "phase1", question.id);
        var result = entry && entry.result;
        var close = !!result &&
          result.points >= window.GameData.phase1.closeEstimateMinimumPoints;
        var status = result
          ? '<span class="result-round-status ' + (close ? "is-close" : "needs-practice") +
            '"><span aria-hidden="true">' + (close ? "✓" : "↗") + "</span> " +
            (close ? "Blízko" : "Ďalší krok") + "</span>"
          : '<span class="result-round-status needs-practice"><span aria-hidden="true">!</span> Odpoveď sa nenašla</span>';
        var measures = question.measures.map(function (measure) {
          var component = result && result.components.find(function (item) {
            return item.id === measure.id;
          });
          if (!component) {
            return "<li>" + escapeHtml(measure.label) +
              '<p class="result-missing-answer">Záznam odhadu alebo skutočnej hodnoty sa nenašiel.</p></li>';
          }
          return "<li><span>" + escapeHtml(measure.label) +
            '</span><div class="result-measure-values"><p>Odhad: <strong>' +
            escapeHtml(formatMeasureValue(component.estimate, measure.step)) + " " +
            escapeHtml(component.unit) + "</strong></p><p>Skutočnosť: <strong>" +
            escapeHtml(formatMeasureValue(component.actual, measure.step)) + " " +
            escapeHtml(component.unit) + "</strong></p></div></li>";
        }).join("");
        return '<li class="results-round"><div class="results-round-heading"><h4>' +
          (index + 1) + ". " + escapeHtml(question.title) + "</h4>" + status +
          '</div><ul class="result-measure-list">' + measures + "</ul>" +
          '<p class="result-round-points">Body za kolo: <strong>' +
          (result ? result.points : 0) + " / 100</strong></p></li>";
      }).join("") + "</ol></section>";
  }

  function renderClaimResults(state) {
    var claims = state.historia.filter(function (entry) {
      return (entry.phase === "phase2" || entry.phase === "phase3") && entry.result;
    });
    var questions = window.GameData.phase2.questions.concat(window.GameData.phase3.questions);
    return '<section class="results-section" aria-labelledby="results-claims-heading">' +
      '<h3 id="results-claims-heading">PREHĽAD TVRDENÍ</h3><ol class="results-claim-list">' +
      claims.map(function (entry) {
        var question = questions.find(function (item) {
          return item.id === entry.questionId;
        });
        if (!question) return "";
        var sourceType = window.GameData.phase2.sources[question.zdrojTyp] ||
          window.GameData.phase2.sources.official;
        var result = entry.result;
        var correct = result.correct === true;
        var source = question.zdroj || {};
        var sourceMarkup = source.odkaz && /^https?:\/\//i.test(source.odkaz)
          ? '<a href="' + escapeHtml(source.odkaz) + '" target="_blank" rel="noopener noreferrer">' +
            escapeHtml(source.nazov || "Otvoriť zdroj") + "</a>"
          : "<span>" + escapeHtml(source.nazov || "Zdroj nie je uvedený") + "</span>" +
            (entry.phase === "phase3" && !source.odkaz
              ? '<span class="phase3-fictional-source"> · Fiktívny zdroj</span>' : "");
        var explanation = Array.isArray(question.vysvetlenie)
          ? question.vysvetlenie.map(function (sentence) {
            return "<p>" + escapeHtml(sentence) + "</p>";
          }).join("")
          : "<p>" + escapeHtml(question.vysvetlenie || "Vysvetlenie nie je dostupné.") + "</p>";
        return '<li class="result-claim"><div class="claim-source-type"><span aria-hidden="true">' +
          escapeHtml(sourceType.ikona) + '</span><strong>' + escapeHtml(sourceType.nazov) +
          '</strong></div><p class="result-claim-text">' + escapeHtml(question.text) +
          '</p><div class="result-claim-answers"><span class="result-answer-state ' +
          (correct ? "is-correct" : "is-incorrect") + '" aria-label="' +
          (correct ? "Správne" : "Nesprávne") + '"><span aria-hidden="true">' +
          (correct ? "✓" : "×") + "</span> " + (correct ? "Správne" : "Nesprávne") +
          "</span><p>Tvoja odpoveď: <strong>" + escapeHtml(result.playerAnswer) +
          "</strong></p><p>Správna odpoveď: <strong>" +
          escapeHtml(result.correctAnswer) + "</strong></p><p>Body: <strong>" +
          (result.points || 0) + " / 100</strong></p></div>" +
          '<details class="result-claim-details"><summary>Vysvetlenie a zdroj</summary>' +
          '<div class="result-claim-explanation">' + explanation +
          '<p class="result-source">Zdroj: ' + sourceMarkup + " · " +
          escapeHtml(source.rok || "rok neuvedený") + "</p></div></details></li>";
      }).join("") + (claims.length < 9
        ? '<li class="result-missing-answer" role="note">V histórii sa našlo ' +
          claims.length + " z 9 odpovedí na tvrdenia.</li>" : "") + "</ol></section>";
  }

  function collectResultSources() {
    var sourcesByKey = {};
    function addSource(source, inheritedYear) {
      if (!source || typeof source !== "object" || typeof source.nazov !== "string") return;
      var url = typeof source.odkaz === "string" ? source.odkaz : "";
      var key = url || source.nazov;
      if (!sourcesByKey[key]) sourcesByKey[key] = { name: source.nazov, url: url, years: {} };
      var year = source.rok || inheritedYear;
      if (year) sourcesByKey[key].years[String(year)] = true;
    }
    function visit(value, inheritedYear) {
      if (!value || typeof value !== "object") return;
      if (Array.isArray(value)) {
        value.forEach(function (item) { visit(item, inheritedYear); });
        return;
      }
      var year = value.rok || inheritedYear;
      if (value.zdroj && typeof value.zdroj === "object") addSource(value.zdroj, year);
      if (typeof value.nazov === "string" &&
          Object.prototype.hasOwnProperty.call(value, "odkaz")) addSource(value, year);
      Object.keys(value).forEach(function (key) {
        if (key !== "zdroj") visit(value[key], year);
      });
    }
    visit(window.GameData, null);
    return Object.keys(sourcesByKey).map(function (key) {
      var source = sourcesByKey[key];
      return {
        name: source.name,
        url: source.url,
        years: Object.keys(source.years).sort().join(", ")
      };
    }).sort(function (first, second) {
      return first.name.localeCompare(second.name, "sk");
    });
  }

  function renderResultSources() {
    return '<details class="results-methodology"><summary>ZDROJE A METODIKA</summary><p>' +
      escapeHtml(window.GameData.results.methodologyNote) +
      '</p><ul class="results-source-list">' + collectResultSources().map(function (source) {
        var name = source.url && /^https?:\/\//i.test(source.url)
          ? '<a href="' + escapeHtml(source.url) + '" target="_blank" rel="noopener noreferrer">' +
            escapeHtml(source.name) + "</a>"
          : "<span>" + escapeHtml(source.name) + "</span>";
        return "<li>" + name + "<span>Rok: " +
          escapeHtml(source.years || "v dátach neuvedený") + "</span></li>";
      }).join("") + "</ul></details>";
  }

  function renderSavingsCard(state) {
    var numbers = window.GameData.hlavneCisla;
    var withCar = state.vehicleMode === "yes" && !!state.selectedCar;
    var annualMileage = withCar
      ? state.annualMileage
      : numbers.predvolenyRocnyNajazd.hodnota;
    var savings = window.Game.rocnaUsporaCO2_t(
      numbers.emisieBenzin.hodnota,
      numbers.emisieElektro.hodnota,
      annualMileage
    );
    if (!withCar) {
      return '<section class="results-savings results-general-savings" aria-labelledby="results-savings-heading">' +
        '<h3 id="results-savings-heading">ÚSPORA CO₂ ELEKTROMOBILU</h3><p>Pri ' +
        formatNumber(numbers.predvolenyRocnyNajazd.hodnota, 0) +
        " km ročne ušetrí elektromobil oproti benzínovému autu zhruba " +
        formatNumber(savings, 1) + " t CO₂e za rok.</p>" +
        '<p class="result-formula">(' + formatNumber(numbers.emisieBenzin.hodnota) +
        " − " + formatNumber(numbers.emisieElektro.hodnota) +
        ") kg CO₂e/100 km × " + formatNumber(numbers.predvolenyRocnyNajazd.hodnota, 0) +
        " km ÷ 100 ÷ 1 000</p></section>";
    }
    var analogies = window.Game.formatujPrirovnanie(savings, "emissions").split("; ").filter(Boolean);
    return '<section class="results-savings results-car-savings" aria-labelledby="results-savings-heading">' +
      '<h3 id="results-savings-heading">TVOJE AUTO</h3><p class="result-car-name">' +
      escapeHtml(state.selectedCar.name) + "</p><p>Pri nájazde " +
      formatNumber(annualMileage, 0) +
      " km ročne vychádza modelová úspora pri porovnaní s elektromobilom na približne <strong>" +
      formatNumber(savings, 1) + " t CO₂e za rok</strong>.</p>" +
      '<p class="result-formula">(' + formatNumber(numbers.emisieBenzin.hodnota) +
      " − " + formatNumber(numbers.emisieElektro.hodnota) +
      ") kg CO₂e/100 km × " + formatNumber(annualMileage, 0) +
      " km ÷ 100 ÷ 1 000 = " + formatNumber(savings, 2) + " t CO₂e/rok</p>" +
      '<h4>JE TO AKO…</h4><ul>' + analogies.map(function (analogy) {
        return "<li>" + escapeHtml(analogy) + "</li>";
      }).join("") + "</ul></section>";
  }

  function animateResultScore(target) {
    var element = root.querySelector("[data-result-score]");
    if (!element) return;
    if (resultScoreAnimationFrame !== null) {
      window.cancelAnimationFrame(resultScoreAnimationFrame);
      resultScoreAnimationFrame = null;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      element.textContent = formatNumber(target, 0);
      return;
    }
    var startTime = null;
    function tick(timestamp) {
      if (startTime === null) startTime = timestamp;
      var progress = Math.min(1, (timestamp - startTime) / 1000);
      element.textContent = formatNumber(Math.round(target * (1 - Math.pow(1 - progress, 3))), 0);
      if (progress < 1) resultScoreAnimationFrame = window.requestAnimationFrame(tick);
      else resultScoreAnimationFrame = null;
    }
    resultScoreAnimationFrame = window.requestAnimationFrame(tick);
  }

  function renderResults(state) {
    var config = window.GameData.results;
    var percent = Math.round(state.score / config.maxScore * 100);
    var rating = config.ratingBands.slice().reverse().find(function (band) {
      return percent >= band.minimumPercent;
    }) || config.ratingBands[0];
    var claimScore = state.phase2Score + state.phase3Score;
    root.innerHTML = '<article class="screen-card results-screen" aria-labelledby="results-title">' +
      '<p class="screen-kicker">VÝSLEDKY</p><h2 id="results-title" tabindex="-1">Dokončil si všetky tri fázy</h2>' +
      '<section class="results-overview" aria-label="Celkový výsledok">' +
      '<p class="results-total-label">CELKOVÉ BODY</p><div class="results-score">' +
      '<strong data-result-score aria-live="off">0</strong><span>z ' +
      formatNumber(config.maxScore, 0) + " bodov</span></div>" +
      '<p class="results-percent">' + percent + " % úspešnosť</p>" +
      '<div class="results-split"><div><span>ČÍSLA</span><strong>' +
      state.phase1Score + " / " + config.phase1Max +
      "</strong></div><div><span>TVRDENIA</span><strong>" + claimScore +
      " / " + (config.phase2Max + config.phase3Max) + "</strong></div></div>" +
      '<h3 class="results-rating">' + escapeHtml(rating.title) + "</h3><p>" +
      escapeHtml(rating.message) + "</p></section>" +
      renderPhase1Results(state) + renderClaimResults(state) +
      renderSavingsCard(state) + renderResultSources() +
      '<div class="screen-actions results-actions">' +
      '<button class="button button-secondary" type="button" data-action="share-result" aria-label="Zdieľať výsledok">ZDIEĽAŤ VÝSLEDOK</button>' +
      '<button class="button" type="button" data-action="restart-game" aria-label="Hrať znovu">HRAŤ ZNOVU</button></div>' +
      '<p class="share-status" data-share-status aria-live="polite"></p></article>';
    animateResultScore(state.score);
    root.querySelector('[data-action="restart-game"]')
      .addEventListener("click", window.Game.restartToIntro);
    root.querySelector('[data-action="share-result"]').addEventListener("click", function () {
      var status = root.querySelector("[data-share-status]");
      status.textContent = "";
      openResultShareModal(state, config, percent, rating);
    });
  }

  function renderGeneric(screenName) {
    var screen = window.GameData.screens[screenName];
    var previous = flow.indexOf(screenName) > 0 ? flow[flow.indexOf(screenName) - 1] : null;
    var next = flow[flow.indexOf(screenName) + 1];
    var backButton = previous
      ? '<button class="button button-secondary" type="button" data-screen="' + previous + '">SPÄŤ</button>'
      : "";

    root.innerHTML = '<article class="screen-card"><div class="screen-kicker">' + screen.kicker + "</div>" +
      "<h2>" + screen.title + "</h2><p>" + screen.body + "</p>" +
      '<div class="screen-actions">' + backButton +
      '<button class="button" type="button" data-screen="' + next + '">' + screen.button + "</button>" +
      "</div></article>";

    root.querySelectorAll("[data-screen]").forEach(function (button) {
      button.addEventListener("click", function () {
        window.Game.goTo(button.dataset.screen);
      });
    });
  }

  function currentProgressIndex(screenName, state) {
    if (screenName === "phase1") return Math.min(state.phase1Round, 4);
    if (screenName === "phase2") {
      if (state.phase2Complete) return 10;
      var activeQuestion = window.GameData.phase2.questions.find(function (question) {
        return question.id === state.phase2NodeId;
      });
      return activeQuestion ? activeQuestion.progressIndex : 5;
    }
    if (screenName === "phase3") {
      if (state.phase3Complete) return 13;
      var activeAiQuestion = window.GameData.phase3.questions.find(function (question) {
        return question.id === state.phase3NodeId;
      });
      return activeAiQuestion ? activeAiQuestion.progressIndex : 11;
    }
    if (screenName === "results") return 13;
    return -1;
  }

  function updateProgress(screenName, state) {
    var reviewingEntry = state.reviewingHistoryId
      ? state.historia.find(function (entry) { return entry.id === state.reviewingHistoryId; })
      : null;
    var current = reviewingEntry && Number.isInteger(reviewingEntry.progressIndex)
      ? reviewingEntry.progressIndex
      : currentProgressIndex(screenName, state);
    var phase1Complete = screenName === "phase1" &&
      !reviewingEntry && state.phase1Round >= window.GameData.phase1.questions.length;
    var phase2Complete = screenName === "phase2" &&
      !reviewingEntry && state.phase2Complete;
    var phase3Complete = screenName === "phase3" &&
      !reviewingEntry && state.phase3Complete;
    var segments = progressTrack.querySelectorAll(".progress-segment");
    segments.forEach(function (segment, index) {
      var answer = state.historia.find(function (entry) {
        return entry.progressIndex === index;
      });
      var canReview = !!answer && screenName !== "intro";
      segment.disabled = !canReview;
      segment.setAttribute("aria-disabled", String(!canReview));
      segment.setAttribute("aria-pressed", String(!!reviewingEntry && current === index));
      segment.setAttribute("aria-label", window.GameData.progressSteps[index] +
        (answer ? " · zobraziť odpoveď" : " · odpoveď zatiaľ nedostupná"));
      segment.classList.toggle("is-complete", !!answer || (phase1Complete && index < 5));
      segment.classList.toggle("is-current",
        !phase1Complete && !phase2Complete && !phase3Complete && index === current);
    });
    if (reviewingEntry && reviewingEntry.phase === "phase1") {
      progressCaption.textContent = "FÁZA 1 · PREZERÁŠ SI KOLO " +
        (reviewingEntry.progressIndex + 1) + " Z 5";
    } else if (reviewingEntry) {
      progressCaption.textContent = window.GameData.screens[reviewingEntry.phase].kicker +
        " · PREZERÁŠ SI ODPOVEĎ";
    } else if (phase1Complete) {
      progressCaption.textContent = "FÁZA 1 · ZHRNUTIE";
    } else if (screenName === "phase1" && state.phase1Round < window.GameData.phase1.questions.length) {
      progressCaption.textContent = "FÁZA 1 · KOLO " + (state.phase1Round + 1) + " Z 5";
    } else if (screenName === "phase2" && state.phase2Complete) {
      progressCaption.textContent = "FÁZA 2 · SÚHRN";
    } else if (screenName === "phase2" && state.phase2NodeId) {
      var phase2Step = state.phase2Path.indexOf(state.phase2NodeId);
      progressCaption.textContent = "FÁZA 2 · TVRDENIE " +
        ((phase2Step === -1 ? state.phase2Path.length : phase2Step) + 1) + " Z 6";
    } else if (screenName === "phase3" && state.phase3Complete) {
      progressCaption.textContent = "FÁZA 3 · ZÁVER";
    } else if (screenName === "phase3" && state.phase3NodeId) {
      var phase3Step = state.phase3Path.indexOf(state.phase3NodeId);
      progressCaption.textContent = "FÁZA 3 · TVRDENIE " +
        ((phase3Step === -1 ? state.phase3Path.length : phase3Step) + 1) + " Z 3";
    } else if (screenName === "results") {
      progressCaption.textContent = "VÝSLEDKY · ZÁVER";
    } else {
      progressCaption.textContent = window.GameData.screens[screenName].kicker + " · 14 KROKOV VÝZVY";
    }
  }

  function updateScore(target) {
    if (scoreAnimationTarget === target) return;
    scoreAnimationTarget = target;
    if (scoreAnimationFrame !== null) {
      window.cancelAnimationFrame(scoreAnimationFrame);
      scoreAnimationFrame = null;
    }
    var start = Number(scoreValue.textContent) || 0;
    var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (target <= start || reducedMotion) {
      scoreValue.textContent = String(target).padStart(3, "0");
      return;
    }

    var startTime = null;
    scoreValue.setAttribute("aria-live", "off");
    function tick(timestamp) {
      if (startTime === null) startTime = timestamp;
      var progress = Math.min(1, (timestamp - startTime) / 900);
      var eased = 1 - Math.pow(1 - progress, 3);
      scoreValue.textContent = String(Math.round(start + (target - start) * eased)).padStart(3, "0");
      if (progress < 1) {
        scoreAnimationFrame = window.requestAnimationFrame(tick);
      } else {
        scoreAnimationFrame = null;
        scoreValue.setAttribute("aria-live", "polite");
      }
    }
    scoreAnimationFrame = window.requestAnimationFrame(tick);
  }

  function render() {
    var state = window.Game.getState();
    var headerScreen = state.screen === "transition" ? state.transitionTo : state.screen;
    document.getElementById("header-kicker").textContent =
      window.GameData.headerKickers[headerScreen] || "";
    vehicleChoiceButton.textContent =
      "Porovnávanie s autom: " + window.Game.getVehicleComparisonLabel();
    vehicleChoiceButton.hidden = state.screen === "vehicleChoice";
    updateScore(state.score);

    if (state.screen === "intro") renderIntro();
    else if (state.screen === "vehicleChoice") renderVehicleChoice();
    else if (state.screen === "garage") renderGarage();
    else if (state.screen === "tutorial") renderTutorial();
    else if (state.screen === "phase1") renderPhase1();
    else if (state.screen === "phase2") renderPhase2();
    else if (state.screen === "phase3") renderPhase3();
    else if (state.screen === "transition") renderTransition(state);
    else if (state.screen === "results") renderResults(state);
    else renderGeneric(state.screen);

    updateProgress(headerScreen, state);
    var focusKey = [
      state.screen,
      state.transitionTo || "",
      state.reviewingHistoryId || "",
      state.phase1Round,
      state.phase2NodeId || "",
      state.phase3NodeId || "",
      state.tutorialStep
    ].join(":");
    if (focusKey !== lastRenderFocusKey) {
      lastRenderFocusKey = focusKey;
      var heading = root.querySelector("h2");
      if (heading) {
        if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
        heading.focus();
      }
    }
  }

  vehicleChoiceButton.addEventListener("click", window.Game.openVehicleChoice);
  fontSmallerButton.addEventListener("click", function () { changeFontSize(-1); });
  fontLargerButton.addEventListener("click", function () { changeFontSize(1); });
  updateFontSizeControls();
  createProgress();
  window.addEventListener("game:screenchange", render);
  render();
}());
