"use strict";

(() => {
  const site = window.NinthStepSite;
  const core = window.CirclesCore;
  const start = document.getElementById("reading-start");
  const reader = document.getElementById("reader");
  const grid = document.getElementById("reading-grid");
  const errorBox = document.getElementById("reading-error");
  const archive = document.getElementById("archive");
  const physical = document.getElementById("physical-entry");
  const drawButton = document.getElementById("draw-seven");
  const revealButton = document.getElementById("reveal-titles");
  const exportButton = document.getElementById("export-memorial");
  const dialog = document.getElementById("art-dialog");
  const storyInput = document.getElementById("shared-story");
  let catalogue = null;
  let selected = [];
  let revealed = false;
  let exporting = false;
  let dialogCard = null;

  function title(card) { return card.title[site.language]; }

  function openArtwork(card, hiddenTitle) {
    dialogCard = { card, hiddenTitle };
    const text = hiddenTitle
      ? site.text("Unrevealed circle painting", "Még fel nem fedett körfestmény")
      : `${card.id}. ${title(card)}`;
    const image = document.getElementById("dialog-image");
    image.src = card.full;
    image.alt = text;
    document.getElementById("dialog-title").textContent = text;
    if (!dialog.open) dialog.showModal();
  }

  function renderReading() {
    grid.replaceChildren();
    for (const id of selected) {
      const card = catalogue.get(id);
      const figure = document.createElement("figure");
      figure.className = "reading-card";
      const image = document.createElement("img");
      image.src = card.full;
      image.width = card.width;
      image.height = card.height;
      image.alt = revealed ? title(card) : site.text("Unrevealed circle painting", "Még fel nem fedett körfestmény");
      const zoom = document.createElement("button");
      zoom.type = "button";
      zoom.className = "art-zoom";
      zoom.setAttribute("aria-label", site.text("Enlarge painting", "Festmény nagyítása"));
      zoom.append(image);
      zoom.addEventListener("click", () => openArtwork(card, !revealed));
      const caption = document.createElement("figcaption");
      caption.hidden = !revealed;
      caption.textContent = revealed ? `${id}. ${title(card)}` : "";
      figure.append(zoom, caption);
      grid.append(figure);
    }
    revealButton.disabled = revealed || !site.validLanguage;
    exportButton.hidden = !revealed;
    exportButton.disabled = exporting || !site.validLanguage;
    document.getElementById("reading-phase").textContent = revealed
      ? site.text("II. Titles revealed", "II. A címek feltárultak")
      : site.text("I. Look before naming", "I. Előbb a kép, majd a név");
  }

  function begin(ids) {
    if (!catalogue || !site.validLanguage) throw new Error("Catalog or language is not ready.");
    if (ids.length !== 7 || new Set(ids).size !== 7 || ids.some(id => !catalogue.has(id) || id < 1 || id > 49)) {
      throw new Error("Reading requires seven distinct live-deck cards.");
    }
    selected = [...ids];
    revealed = false;
    storyInput.value = "";
    document.getElementById("story-count").textContent = "0 / 1200";
    start.hidden = true;
    physical.hidden = true;
    archive.hidden = true;
    reader.hidden = false;
    errorBox.hidden = true;
    renderReading();
  }

  function resetReading() {
    selected = [];
    revealed = false;
    storyInput.value = "";
    document.getElementById("story-count").textContent = "0 / 1200";
    reader.hidden = true;
    archive.hidden = true;
    physical.hidden = true;
    start.hidden = false;
    errorBox.hidden = true;
    if (location.hash.startsWith("#cards=")) {
      history.replaceState(null, "", location.pathname + location.search);
    }
  }

  function showArchive() {
    if (!catalogue || !site.validLanguage) throw new Error("Catalog or language is not ready.");
    const archiveGrid = document.getElementById("archive-grid");
    archiveGrid.replaceChildren();
    for (let id = 0; id <= 50; id++) {
      const card = catalogue.get(id);
      const button = document.createElement("button");
      button.type = "button";
      const image = document.createElement("img");
      image.src = card.thumb;
      image.loading = "lazy";
      image.width = 320;
      image.height = Math.round(320 * card.height / card.width);
      image.alt = title(card);
      const caption = document.createElement("span");
      caption.textContent = `${id}. ${title(card)}`;
      button.append(image, caption);
      button.addEventListener("click", () => openArtwork(card, false));
      archiveGrid.append(button);
    }
    start.hidden = true;
    reader.hidden = true;
    physical.hidden = true;
    archive.hidden = false;
  }

  async function exportMemorial() {
    if (!revealed || selected.length !== 7 || exporting || !site.validLanguage) {
      throw new Error("A revealed seven-card reading is required.");
    }
    const story = core.validateStory(storyInput.value);
    exporting = true;
    exportButton.disabled = true;
    const language = site.language;
    const cards = selected.map(id => catalogue.get(id));
    try {
      await document.fonts.ready;
      const canvas = document.createElement("canvas");
      canvas.width = 2048;
      canvas.height = 2560;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas rendering is unavailable.");
      context.font = "28px sans-serif";
      const captions = cards.map(card => core.wrapTextLines(
        `${card.id}. ${card.title[language]}`, text => context.measureText(text).width, 560
      ));
      const rows = [];
      let cardsBottom = 275;
      for (let row = 0; row < 3; row++) {
        rows.push(cardsBottom);
        const lineCount = Math.max(...captions.slice(row * 3, row * 3 + 3).map(lines => lines.length));
        cardsBottom += Math.max(700, 596 + (lineCount - 1) * 34 + 60);
      }
      context.font = "34px sans-serif";
      const storyLines = story ? core.wrapTextLines(
        story, text => context.measureText(text).width, 1856
      ) : [];
      const storyTop = cardsBottom + 80;
      const footerY = story ? storyTop + 70 + storyLines.length * 44 + 120 : Math.max(2470, cardsBottom + 95);
      canvas.height = Math.max(2560, footerY + 90);
      if (canvas.height > 6144) throw new Error("Memorial layout is too tall; shorten the optional text.");
      context.fillStyle = "#0c171e";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.textAlign = "center";
      context.fillStyle = "#edc565";
      context.font = "56px Georgia, serif";
      context.fillText(language === "hu" ? "Szó-Teremtés Emléktabló" : "Word-Creation Memorial", 1024, 120);
      context.fillStyle = "#f3eee2";
      context.font = "30px sans-serif";
      context.fillText(language === "hu" ? "A Kilencedik Lépcső · Köreim" : "The Ninth Step · My Circles", 1024, 185);
      for (let index = 0; index < cards.length; index++) {
        const card = cards[index];
        const image = new Image();
        const url = new URL(card.full, document.baseURI);
        if (url.origin !== location.origin) throw new Error("Cross-origin export image is not allowed.");
        image.src = url.href;
        await image.decode();
        const column = index === 6 ? 1 : index % 3;
        const row = Math.floor(index / 3);
        const x = 96 + column * 632;
        const y = rows[row];
        const scale = Math.min(552 / image.naturalWidth, 552 / image.naturalHeight);
        const width = image.naturalWidth * scale;
        const height = image.naturalHeight * scale;
        context.drawImage(image, x + (592 - width) / 2, y + (552 - height) / 2, width, height);
        context.fillStyle = "#f3eee2";
        context.font = "28px sans-serif";
        captions[index].forEach((line, offset) => context.fillText(line, x + 296, y + 596 + offset * 34));
      }
      if (story) {
        context.textAlign = "left";
        context.fillStyle = "#edc565";
        context.font = "38px Georgia, serif";
        context.fillText(language === "hu" ? "Közös versünk / történetünk" : "Our shared poem / story", 96, storyTop);
        context.fillStyle = "#f3eee2";
        context.font = "34px sans-serif";
        storyLines.forEach((line, index) => context.fillText(line, 96, storyTop + 70 + index * 44));
      }
      context.textAlign = "center";
      context.fillStyle = "#86d3c6";
      context.font = "32px sans-serif";
      context.fillText("© Q9 Project · ninthstepgame.com", 1024, footerY);
      const blob = await new Promise((resolve, reject) => canvas.toBlob(
        result => result ? resolve(result) : reject(new Error("PNG encoding failed.")), "image/png"
      ));
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "the-ninth-step-memorial.png";
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } finally {
      exporting = false;
      exportButton.disabled = !site.validLanguage;
    }
  }

  function failed(error) {
    site.reportError(errorBox,
      "The action could not complete. No partial reading was started; correct the input or try again.",
      "A művelet nem fejeződött be. Részleges olvasás nem indult; javítsd a bemenetet, vagy próbáld újra.", error);
  }

  drawButton.addEventListener("click", () => {
    try { begin(core.drawSeven()); } catch (error) { failed(error); }
  });
  document.getElementById("show-physical").addEventListener("click", () => {
    physical.hidden = !physical.hidden;
    errorBox.hidden = true;
  });
  document.getElementById("physical-form").addEventListener("submit", event => {
    event.preventDefault();
    try { begin(core.parsePhysicalDeck(document.getElementById("physical-ids").value)); }
    catch (error) { failed(error); }
  });
  revealButton.addEventListener("click", () => {
    if (!selected.length || revealed || !site.validLanguage) return;
    revealed = true;
    renderReading();
  });
  exportButton.addEventListener("click", () => {
    errorBox.hidden = true;
    exportMemorial().catch(error => site.reportError(
      errorBox, "PNG export failed. The reading is unchanged; try again.",
      "A PNG-export sikertelen. Az olvasás változatlan; próbáld újra.", error
    ));
  });
  document.getElementById("show-archive").addEventListener("click", () => {
    try { showArchive(); } catch (error) { failed(error); }
  });
  document.querySelectorAll("[data-new-reading]").forEach(button => button.addEventListener("click", resetReading));
  document.getElementById("close-dialog").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => { dialogCard = null; });
  storyInput.addEventListener("input", () => {
    document.getElementById("story-count").textContent = `${storyInput.value.length} / 1200`;
  });
  site.onLanguageChange(() => {
    drawButton.disabled = !catalogue || !site.validLanguage;
    if (selected.length) renderReading();
    if (!archive.hidden && catalogue && site.validLanguage) showArchive();
    if (dialogCard && site.validLanguage) openArtwork(dialogCard.card, dialogCard.hiddenTitle);
  });
  function applyHashCards() {
    if (!catalogue || !site.validLanguage || !location.hash.startsWith("#cards=")) return;
    let rawCards = "";
    try {
      rawCards = decodeURIComponent(location.hash.slice(7));
    } catch (error) {
      physical.hidden = false;
      failed(error);
      return;
    }
    document.getElementById("physical-ids").value = rawCards;
    try {
      begin(core.parsePhysicalDeck(rawCards));
    } catch (error) {
      physical.hidden = false;
      failed(error);
    }
  }
  addEventListener("hashchange", applyHashCards);
  fetch("./circles_data.json", { credentials: "omit" })
    .then(response => {
      if (!response.ok) throw new Error("Catalog request failed.");
      return response.json();
    })
    .then(data => {
      catalogue = core.validateCatalogue(data);
      drawButton.disabled = !site.validLanguage;
      applyHashCards();
    })
    .catch(error => {
      drawButton.disabled = true;
      failed(error);
    });
})();
