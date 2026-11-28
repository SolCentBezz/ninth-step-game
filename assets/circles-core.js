"use strict";

(() => {
  const UINT32_RANGE = 0x100000000;

  function secureFill(buffer) {
    if (!globalThis.crypto || typeof globalThis.crypto.getRandomValues !== "function") {
      throw new Error("Secure random generation is unavailable.");
    }
    globalThis.crypto.getRandomValues(buffer);
  }

  function uniformInt(bound, fill = secureFill) {
    if (!Number.isInteger(bound) || bound < 1 || bound > UINT32_RANGE) {
      throw new RangeError("Random bound is invalid.");
    }
    const limit = UINT32_RANGE - (UINT32_RANGE % bound);
    const word = new Uint32Array(1);
    do {
      fill(word);
    } while (word[0] >= limit);
    // Modulo is applied only after rejection; each residue has equal preimages.
    return word[0] % bound;
  }

  function drawSeven(fill = secureFill) {
    const deck = Array.from({ length: 49 }, (_, index) => index + 1);
    for (let index = 0; index < 7; index++) {
      const selected = index + uniformInt(deck.length - index, fill);
      [deck[index], deck[selected]] = [deck[selected], deck[index]];
    }
    return deck.slice(0, 7);
  }

  function parsePhysicalDeck(text) {
    if (typeof text !== "string") throw new TypeError("Physical input must be text.");
    const input = text.trim();
    if (!/^[1-9]\d?(?:(?:\s*,\s*|\s+)[1-9]\d?){6}$/.test(input)) {
      throw new Error("Enter exactly seven whole numbers separated by commas or spaces.");
    }
    const ids = input.split(/\s*,\s*|\s+/).map(Number);
    if (ids.some(id => id < 1 || id > 49) || new Set(ids).size !== 7) {
      throw new Error("Seven distinct IDs from 1 through 49 are required.");
    }
    return ids;
  }

  function validateStory(text) {
    if (typeof text !== "string") throw new TypeError("Story input must be text.");
    const normalized = text.replace(/\r\n?/g, "\n");
    if (normalized.length > 1200) throw new Error("The optional story exceeds 1200 characters.");
    const story = normalized.trim();
    if (story && story.split("\n").length > 24) {
      throw new Error("The optional story exceeds 24 lines.");
    }
    return story;
  }

  function wrapTextLines(text, measure, maxWidth) {
    const lines = [];
    for (const paragraph of text.split("\n")) {
      let line = "";
      for (const word of paragraph.trim().split(/\s+/).filter(Boolean)) {
        const next = line ? `${line} ${word}` : word;
        if (measure(next) <= maxWidth) {
          line = next;
          continue;
        }
        if (line) lines.push(line);
        line = "";
        for (const character of Array.from(word)) {
          if (line && measure(line + character) > maxWidth) {
            lines.push(line);
            line = "";
          }
          line += character;
        }
      }
      lines.push(line);
    }
    return lines;
  }

  function validateCatalogue(data) {
    if (!data || data.schema_version !== "1.0" || data.origin_id !== 0 || data.back_id !== 50) {
      throw new Error("Catalog schema or role identifiers are invalid.");
    }
    if (!Array.isArray(data.cards) || data.cards.length !== 51 ||
        !Array.isArray(data.draw_ids) || data.draw_ids.length !== 49 ||
        data.draw_ids.some((id, index) => id !== index + 1)) {
      throw new Error("Catalog does not contain the exact draw deck.");
    }
    const seen = new Set();
    for (const card of data.cards) {
      if (!Number.isInteger(card.id) || card.id < 0 || card.id > 50 || seen.has(card.id)) {
        throw new Error("Catalog contains missing or repeated identities.");
      }
      seen.add(card.id);
      const role = card.id === 0 ? "origin" : card.id === 50 ? "back" : "draw";
      if (card.role !== role || !card.title || typeof card.title.en !== "string" ||
          !card.title.en.trim() || typeof card.title.hu !== "string" || !card.title.hu.trim()) {
        throw new Error("Catalog role or bilingual title is invalid.");
      }
      const name = card.id === 50 ? "circle-back" : `circle-${String(card.id).padStart(2, "0")}`;
      if (card.full !== `cards/full/${name}.webp` ||
          card.thumb !== `cards/thumb/${name}-thumb.webp`) {
        throw new Error("Catalog contains an unsafe or mismatched image reference.");
      }
      if (!Number.isInteger(card.width) || !Number.isInteger(card.height) ||
          card.width < 1 || card.height < 1 || Math.max(card.width, card.height) !== 1400) {
        throw new Error("Catalog dimensions are invalid.");
      }
    }
    return new Map(data.cards.map(card => [card.id, Object.freeze(card)]));
  }

  const api = Object.freeze({ uniformInt, drawSeven, parsePhysicalDeck, validateCatalogue, validateStory, wrapTextLines });
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else globalThis.CirclesCore = api;
})();
