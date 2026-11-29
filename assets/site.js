"use strict";

(() => {
  let language = "en";
  let validLanguage = true;
  const listeners = new Set();
  const errorBox = document.getElementById("global-error");

  function applyLanguage() {
    const values = new URL(location.href).searchParams.getAll("lang");
    validLanguage = values.length === 0 || (values.length === 1 && ["en", "hu"].includes(values[0]));
    if (validLanguage) language = values[0] || "en";
    document.documentElement.lang = language;
    const main = document.querySelector("main");
    if (main) main.hidden = !validLanguage;
    if (errorBox) {
      errorBox.hidden = validLanguage;
      if (!validLanguage) {
        errorBox.textContent = "Invalid or repeated language parameter. Choose EN or HU. / Hibás vagy ismételt nyelvi paraméter. Válassz EN vagy HU nyelvet.";
      }
    }
    document.querySelectorAll("[data-en][data-hu]").forEach(element => {
      element.textContent = element.getAttribute(`data-${language}`);
    });
    for (const attribute of ["alt", "title", "aria-label", "content", "src"]) {
      document.querySelectorAll(`[data-${attribute}-en][data-${attribute}-hu]`).forEach(element => {
        element.setAttribute(attribute, element.getAttribute(`data-${attribute}-${language}`));
      });
    }
    document.querySelectorAll("[data-local-link]").forEach(element => {
      const url = new URL(element.getAttribute("href"), location.href);
      if (url.origin === location.origin) {
        url.searchParams.set("lang", language);
        element.setAttribute("href", url.pathname + url.search + url.hash);
      }
    });
    document.querySelectorAll("[data-language]").forEach(button => {
      button.setAttribute("aria-pressed", String(button.dataset.language === language && validLanguage));
    });
    for (const listener of listeners) listener(language, validLanguage);
  }

  document.querySelectorAll("[data-language]").forEach(button => {
    button.addEventListener("click", () => {
      const next = button.dataset.language;
      if (!["en", "hu"].includes(next)) throw new Error("Unsupported language control.");
      const url = new URL(location.href);
      url.searchParams.set("lang", next);
      history.replaceState(null, "", url.pathname + url.search + url.hash);
      applyLanguage();
    });
  });
  addEventListener("popstate", applyLanguage);

  window.NinthStepSite = Object.freeze({
    get language() { return language; },
    get validLanguage() { return validLanguage; },
    onLanguageChange(listener) { listeners.add(listener); },
    text(en, hu) { return language === "hu" ? hu : en; },
    reportError(element, en, hu, error) {
      console.error("Ninth Step:", error);
      element.hidden = false;
      element.dataset.en = en;
      element.dataset.hu = hu;
      element.textContent = this.text(en, hu);
    }
  });
  applyLanguage();

  const video = document.getElementById("teaser");
  const play = document.getElementById("play-teaser");
  const videoError = document.getElementById("video-error");
  if (video && play && videoError) {
    function playRequested() {
      if (!video.getAttribute("src")) {
        video.setAttribute("src", video.dataset.videoSrc);
        video.load();
      }
      return video.play();
    }
    play.addEventListener("click", () => {
      videoError.hidden = true;
      playRequested().catch(error => window.NinthStepSite.reportError(
        videoError, "The film could not start. Use the download link or try again.",
        "A film nem indult el. Használd a letöltési hivatkozást, vagy próbáld újra.", error
      ));
    });
    video.addEventListener("play", () => {
      if (!video.getAttribute("src")) {
        playRequested().catch(error => window.NinthStepSite.reportError(
          videoError, "The film could not start.", "A film nem indult el.", error
        ));
      }
    });
    video.addEventListener("error", () => window.NinthStepSite.reportError(
      videoError, "Film loading failed; the static page remains available.",
      "A film betöltése sikertelen; a statikus oldal továbbra is elérhető.",
      new Error("Video resource loading failed.")
    ));
  }
})();
