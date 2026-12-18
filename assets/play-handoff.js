"use strict";

(() => {
  const site = window.NinthStepSite;
  const frame = document.querySelector("iframe.play-frame");
  if (!site || !frame) return;

  function parseStrictCells(text, count) {
    if (typeof text !== "string" || !/^[1-9]\d?(?:,[1-9]\d?)+$/.test(text)) return null;
    const nums = text.split(",").map(Number);
    if (nums.length !== count || nums.some(n => !Number.isInteger(n) || n < 1 || n > 49)) {
      return null;
    }
    return nums;
  }

  window.addEventListener("message", event => {
    if (!site.validLanguage || event.source !== frame.contentWindow) return;
    const data = event.data;
    if (!data || typeof data !== "object" || data.type !== "NINTH_STEP_PLAY_HANDOFF_V1") return;

    const lang = site.language === "hu" ? "hu" : "en";
    if (data.target === "circles") {
      const ids = parseStrictCells(data.payload, 7);
      if (!ids || new Set(ids).size !== 7) return;
      const url = new URL("/circles/", location.origin);
      url.searchParams.set("lang", lang);
      url.hash = `cards=${ids.join(",")}`;
      location.assign(url.pathname + url.search + url.hash);
    } else if (data.target === "universe") {
      if (typeof data.payload !== "string") return;
      const parts = data.payload.split("|");
      if (parts.length !== 2) return;
      const stars = parseStrictCells(parts[0], 7);
      if (!stars || new Set(stars).size !== 7) return;
      if (!/^[1-9]\d?$/.test(parts[1])) return;
      const xa = Number(parts[1]);
      if (!Number.isInteger(xa) || xa < 1 || xa > 49 || xa === 25) return;
      const url = new URL("/universe/", location.origin);
      url.searchParams.set("lang", lang);
      url.hash = `pos=${stars.join(",")}|${xa}`;
      location.assign(url.pathname + url.search + url.hash);
    }
  });
})();
