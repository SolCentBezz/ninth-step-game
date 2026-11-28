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
  let catalogue = null;
  let selected = [];
  let revealed = false;
  let exporting = false;

  function title(card) { return card.title[site.language]; }

  function renderReading() {
    grid.replaceChildren();
    for (const id of selected) {
      const card = catalogue.get(id);
      const figure = document.createElement("figure");
      figure.className = "reading-card";
      const image = document.createElement("img");
      image.src = card.thumb;
      image.width = card.width;
      image.height = card.height;
      image.alt = revealed ? title(card) : site.text("Unrevealed circle painting", "Még fel nem fedett körfestmény");
      const caption = document.createElement("figcaption");
      caption.hidden = !revealed;
      caption.textContent = revealed ? `${id}. ${title(card)}` : "";
      figure.append(image, caption);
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
    reader.hidden = true;
    archive.hidden = true;
    physical.hidden = true;
    start.hidden = false;
    errorBox.hidden = true;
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
      button.addEventListener("click", () => {
        const full = document.getElementById("dialog-image");
        full.src = card.full;
        full.alt = title(card);
        document.getElementById("dialog-title").textContent = `${id}. ${title(card)}`;
        dialog.showModal();
      });
      archiveGrid.append(button);
    }
    start.hidden = true;
    reader.hidden = true;
    physical.hidden = true;
    archive.hidden = false;
  }

  function wrapText(context, text, x, y, width, lineHeight) {
    let line = "";
    for (const word of text.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (context.measureText(next).width > width && line) {
        context.fillText(line, x, y);
        y += lineHeight;
        line = word;
      } else line = next;
    }
    if (line) context.fillText(line, x, y);
  }

  async function exportMemorial() {
    if (!revealed || selected.length !== 7 || exporting || !site.validLanguage) {
      throw new Error("A revealed seven-card reading is required.");
    }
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
        const y = 275 + row * 700;
        const scale = Math.min(552 / image.naturalWidth, 552 / image.naturalHeight);
        const width = image.naturalWidth * scale;
        const height = image.naturalHeight * scale;
        context.drawImage(image, x + (592 - width) / 2, y + (552 - height) / 2, width, height);
        context.fillStyle = "#f3eee2";
        context.font = "28px sans-serif";
        wrapText(context, `${card.id}. ${card.title[language]}`, x + 296, y + 596, 560, 34);
      }
      context.fillStyle = "#86d3c6";
      context.font = "32px sans-serif";
      context.fillText("© Q9 Project · ninthstepgame.com", 1024, 2470);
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
  site.onLanguageChange(() => {
    drawButton.disabled = !catalogue || !site.validLanguage;
    if (selected.length) renderReading();
    if (!archive.hidden && catalogue && site.validLanguage) showArchive();
  });
  fetch("./circles_data.json", { credentials: "omit" })
    .then(response => {
      if (!response.ok) throw new Error("Catalog request failed.");
      return response.json();
    })
    .then(data => {
      catalogue = core.validateCatalogue(data);
      drawButton.disabled = !site.validLanguage;
    })
    .catch(error => {
      drawButton.disabled = true;
      failed(error);
    });
})();
