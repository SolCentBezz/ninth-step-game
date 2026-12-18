"use strict";

(() => {
  const site = window.NinthStepSite;
  const core = window.UniverseCore;
  if (!site || !core) return;

  const MAYAN_MARKS = ["•", "••", "•••", "••••", "—"];
  const ROLE_KEYS = ["gold", "bronze", "s0", "s1", "s2", "s3", "s4", "frame"];

  const state = {
    gold: core.PRESETS.MASTER_STUDIO_V2.gold,
    bronze: core.PRESETS.MASTER_STUDIO_V2.bronze,
    silvers: [...core.PRESETS.MASTER_STUDIO_V2.silvers],
    frame: core.PRESETS.MASTER_STUDIO_V2.frame,
    activeRole: "gold",
    zLevel: 0,
    showGoldenPath: true,
    exporting: false
  };

  const roleBar = document.getElementById("role-bar");
  const boardEl = document.getElementById("interactive-board");
  const statusEl = document.getElementById("universe-status");
  const eightInput = document.getElementById("eight-coordinates");
  const applyEightBtn = document.getElementById("apply-eight");
  const readoutSummary = document.getElementById("readout-summary");
  const crystalStage = document.getElementById("crystal-stage");
  const cardSection = document.getElementById("universe-card-section");
  const zSlider = document.getElementById("z-slider");
  const zSliderLabel = document.getElementById("z-slider-label");
  const toggleGoldenBtn = document.getElementById("toggle-golden-path");
  const paramGrid = document.getElementById("universe-param-grid");
  const cardCodeInput = document.getElementById("universe-card-code");
  const copyCardBtn = document.getElementById("copy-card-code");
  const openCirclesBuilderBtn = document.getElementById("open-circles-builder");
  const openCirclesStageBtn = document.getElementById("open-circles-stage");
  const copyCirclesBtn = document.getElementById("copy-circles-seven");
  const circlesPreview = document.getElementById("circles-seven-preview");
  const copyFeedback = document.getElementById("copy-feedback");
  const noteInput = document.getElementById("universe-note");
  const exportPngBtn = document.getElementById("export-universe-png");

  const canvasSpace = document.getElementById("canvas-space");
  const canvasReality = document.getElementById("canvas-reality");
  const canvasTime = document.getElementById("canvas-time");

  let lastUniverse = null;
  let feedbackTimer = null;

  function roleCellValue(roleKey) {
    if (roleKey === "gold") return state.gold;
    if (roleKey === "bronze") return state.bronze;
    if (roleKey === "frame") return state.frame;
    const idx = Number(roleKey.slice(1));
    return state.silvers[idx];
  }

  function setRoleCellValue(roleKey, cell) {
    if (roleKey !== "frame") {
      if (state.gold === cell && roleKey !== "gold") state.gold = null;
      if (state.bronze === cell && roleKey !== "bronze") state.bronze = null;
      for (let i = 0; i < 5; i++) {
        if (state.silvers[i] === cell && roleKey !== `s${i}`) {
          state.silvers[i] = null;
        }
      }
    }
    if (roleKey === "gold") state.gold = cell;
    else if (roleKey === "bronze") state.bronze = cell;
    else if (roleKey === "frame") state.frame = cell;
    else state.silvers[Number(roleKey.slice(1))] = cell;
  }

  function nextUnfilledRole(afterRole) {
    const startIdx = ROLE_KEYS.indexOf(afterRole);
    for (let step = 1; step <= ROLE_KEYS.length; step++) {
      const candidate = ROLE_KEYS[(startIdx + step) % ROLE_KEYS.length];
      if (roleCellValue(candidate) === null) return candidate;
    }
    return afterRole === "frame" ? "frame" : ROLE_KEYS[(startIdx + 1) % ROLE_KEYS.length];
  }

  function roleLabel(roleKey) {
    const hu = site.language === "hu";
    if (roleKey === "gold") return hu ? "1. Arany [A]" : "1. Gold [G]";
    if (roleKey === "bronze") return hu ? "2. Bronz [B]" : "2. Bronze [B]";
    if (roleKey === "frame") return hu ? "8. Keret [x_A]" : "8. Frame [x_A]";
    const idx = Number(roleKey.slice(1));
    return hu
      ? `${idx + 3}. Ezüst ${MAYAN_MARKS[idx]}`
      : `${idx + 3}. Silver ${MAYAN_MARKS[idx]}`;
  }

  function shortBadgeForCell(cell) {
    const hu = site.language === "hu";
    if (state.gold === cell) return { cls: "piece-gold", text: hu ? "A" : "G" };
    if (state.bronze === cell) return { cls: "piece-bronze", text: "B" };
    for (let i = 0; i < 5; i++) {
      if (state.silvers[i] === cell) {
        return { cls: "piece-silver", text: `${hu ? "E" : "S"}${i + 1}${MAYAN_MARKS[i]}` };
      }
    }
    return null;
  }

  function syncInputBoxFromState() {
    const stars = [state.gold, state.bronze, ...state.silvers].map(v => (v === null ? "?" : String(v)));
    const fr = state.frame === null ? "?" : String(state.frame);
    eightInput.value = `${stars.join(", ")} | ${fr}`;
  }

  function adjustHexColor(hex, factor) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * factor)));
    const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * factor)));
    const b = Math.min(255, Math.max(0, Math.round((n & 255) * factor)));
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    return {
      bg: `rgb(${r}, ${g}, ${b})`,
      text: lum > 138 ? "#0f171b" : "#ffffff"
    };
  }

  function drawMatrixOnContext(ctx, originX, originY, boxSize, grid, mode, universe, goldenPath, showPath) {
    const n = core.N;
    const cellSize = boxSize / n;
    const framePos = core.cellToRC(universe.frame);
    const anchorR = framePos.r - 1;
    const anchorC = framePos.c - 1;

    ctx.save();
    ctx.fillStyle = "#0b141a";
    ctx.fillRect(originX, originY, boxSize, boxSize);

    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const val = grid[r][c];
        const x = originX + c * cellSize;
        const y = originY + r * cellSize;
        let bg;
        let fg;
        if (mode === "SPACE") {
          const base = core.SACRED_COLORS[val % 9].bg;
          const factor = 1.18 - (val / 49) * 0.92;
          const shaded = adjustHexColor(base, factor);
          bg = shaded.bg;
          fg = shaded.text;
        } else {
          const entry = core.SACRED_COLORS[val % 9];
          bg = entry.bg;
          fg = entry.text;
        }

        ctx.globalAlpha = mode === "REALITY" ? 1.0 : 0.9;
        ctx.fillStyle = bg;
        ctx.fillRect(x, y, cellSize, cellSize);
        ctx.globalAlpha = 1.0;

        ctx.strokeStyle = "rgba(15, 23, 27, 0.35)";
        ctx.lineWidth = Math.max(1, boxSize * 0.003);
        ctx.strokeRect(x, y, cellSize, cellSize);

        const isCenter = r === 3 && c === 3;
        const isAnchor = r === anchorR && c === anchorC;
        if (isCenter) {
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = Math.max(2.4, cellSize * 0.075);
          ctx.strokeRect(x + 2, y + 2, cellSize - 4, cellSize - 4);
        }
        if (isAnchor) {
          ctx.strokeStyle = "#d9822b";
          ctx.lineWidth = Math.max(2.6, cellSize * 0.085);
          ctx.strokeRect(x + 3, y + 3, cellSize - 6, cellSize - 6);
        }

        ctx.fillStyle = fg;
        ctx.font = `700 ${Math.round(cellSize * 0.41)}px ui-monospace, SFMono-Regular, Consolas, monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(val), x + cellSize / 2, y + cellSize / 2 + 1);
      }
    }

    if (showPath && (mode === "SPACE" || mode === "REALITY") && goldenPath.length > 1) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(originX, originY, boxSize, boxSize);
      ctx.clip();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      const halfN = n / 2;
      for (let idx = 0; idx < goldenPath.length; idx++) {
        const pt = goldenPath[idx];
        const px = originX + (pt.c + 0.5) * cellSize;
        const py = originY + (pt.r + 0.5) * cellSize;
        if (idx === 0) {
          ctx.moveTo(px, py);
        } else if (mode === "SPACE") {
          const prev = goldenPath[idx - 1];
          const prevX = originX + (prev.c + 0.5) * cellSize;
          const prevY = originY + (prev.r + 0.5) * cellSize;
          const rawDr = pt.r - prev.r;
          const rawDc = pt.c - prev.c;
          let adjDr = rawDr;
          let adjDc = rawDc;
          if (rawDr > halfN) adjDr -= n;
          else if (rawDr < -halfN) adjDr += n;
          if (rawDc > halfN) adjDc -= n;
          else if (rawDc < -halfN) adjDc += n;
          if (adjDr !== rawDr || adjDc !== rawDc) {
            const endX = prevX + adjDc * cellSize;
            const endY = prevY + adjDr * cellSize;
            for (const offX of [-boxSize, 0, boxSize]) {
              for (const offY of [-boxSize, 0, boxSize]) {
                ctx.moveTo(prevX + offX, prevY + offY);
                ctx.lineTo(endX + offX, endY + offY);
              }
            }
            ctx.moveTo(px, py);
          } else {
            ctx.lineTo(px, py);
          }
        } else {
          ctx.lineTo(px, py);
        }
      }
      ctx.strokeStyle = "rgba(12, 20, 26, 0.82)";
      ctx.lineWidth = Math.max(4.5, cellSize * 0.13);
      ctx.stroke();
      ctx.strokeStyle = "#ffd700";
      ctx.lineWidth = Math.max(2.4, cellSize * 0.07);
      ctx.stroke();

      for (const pt of goldenPath) {
        const px = originX + (pt.c + 0.5) * cellSize;
        const py = originY + (pt.r + 0.5) * cellSize;
        ctx.beginPath();
        ctx.arc(px, py, Math.max(3, cellSize * 0.085), 0, Math.PI * 2);
        ctx.fillStyle = pt.val === 43 ? "#00e5ff" : "#ffd700";
        ctx.fill();
        ctx.strokeStyle = "#0c141a";
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.strokeStyle = "#d9a436";
    ctx.lineWidth = 2;
    ctx.strokeRect(originX, originY, boxSize, boxSize);
    ctx.restore();
  }

  function renderCanvasElement(canvas, grid, mode, universe, goldenPath) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssSize = 364;
    const pxSize = Math.round(cssSize * dpr);
    if (canvas.width !== pxSize || canvas.height !== pxSize) {
      canvas.width = pxSize;
      canvas.height = pxSize;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssSize, cssSize);
    drawMatrixOnContext(ctx, 0, 0, cssSize, grid, mode, universe, goldenPath, state.showGoldenPath);
  }

  function renderRoleBar() {
    roleBar.replaceChildren();
    for (const key of ROLE_KEYS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `role-chip role-${key === "gold" ? "gold" : key === "bronze" ? "bronze" : key === "frame" ? "frame" : "silver"}`;
      btn.dataset.role = key;
      btn.setAttribute("aria-pressed", String(state.activeRole === key));
      const val = roleCellValue(key);
      const posTxt = val === null ? "—" : `${val} (${core.formatRC(val)})`;
      const nameSpan = document.createElement("span");
      nameSpan.className = "role-chip-title";
      nameSpan.textContent = roleLabel(key);
      const valSpan = document.createElement("span");
      valSpan.className = "role-chip-pos";
      valSpan.textContent = posTxt;
      btn.append(nameSpan, valSpan);
      btn.addEventListener("click", () => {
        state.activeRole = key;
        renderAll();
      });
      roleBar.append(btn);
    }
  }

  function renderBoard() {
    boardEl.replaceChildren();
    const legalFrames = new Set(
      state.gold !== null && state.bronze !== null
        ? core.legalFrameCellsForPair(state.gold, state.bronze).cells
        : []
    );

    for (let r = 1; r <= 7; r++) {
      const rowLabel = document.createElement("div");
      rowLabel.className = "board-row-label";
      rowLabel.setAttribute("aria-hidden", "true");
      rowLabel.textContent = `R${r}`;
      boardEl.append(rowLabel);

      for (let c = 1; c <= 7; c++) {
        const cell = core.rcToCell(r, c);
        const info = core.BOARD_CELLS[cell];
        const btn = document.createElement("button");
        btn.type = "button";
        btn.dataset.cell = String(cell);
        const classes = ["board-cell", `cell-${info.family.toLowerCase()}`];
        if (legalFrames.has(cell)) classes.push("is-legal-frame");
        if (state.frame === cell) classes.push("has-bronze-frame");
        btn.className = classes.join(" ");

        const topLine = document.createElement("span");
        topLine.className = "cell-top-line";
        const numSpan = document.createElement("span");
        numSpan.className = "cell-id";
        numSpan.textContent = String(cell);
        const mayaSpan = document.createElement("span");
        mayaSpan.className = "cell-maya";
        if (info.family === "CENTER") {
          mayaSpan.textContent = "◎ 0–6";
        } else {
          mayaSpan.textContent = info.clockwiseVals
            .map(v => (v === 0 ? "🐚0" : String(v)))
            .join("·");
        }
        topLine.append(numSpan, mayaSpan);

        const midLine = document.createElement("span");
        midLine.className = "cell-tokens";
        const star = shortBadgeForCell(cell);
        if (star) {
          const badge = document.createElement("span");
          badge.className = `cell-badge ${star.cls}`;
          badge.textContent = star.text;
          midLine.append(badge);
        }
        if (state.frame === cell) {
          const fBadge = document.createElement("span");
          fBadge.className = "cell-badge piece-frame";
          fBadge.textContent = "◯ x_A";
          midLine.append(fBadge);
        }

        btn.setAttribute(
          "aria-label",
          `${core.formatRC(cell)} (${cell}), ${info.family}${star ? `, ${star.text}` : ""}${state.frame === cell ? ", x_A" : ""}`
        );
        btn.addEventListener("click", () => {
          setRoleCellValue(state.activeRole, cell);
          state.activeRole = nextUnfilledRole(state.activeRole);
          syncInputBoxFromState();
          renderAll();
        });
        btn.append(topLine, midLine);
        boardEl.append(btn);
      }
    }
  }

  function addDlRow(dl, term, value) {
    const wrap = document.createElement("div");
    wrap.className = "dl-item";
    const dt = document.createElement("dt");
    dt.textContent = term;
    const dd = document.createElement("dd");
    dd.textContent = value;
    wrap.append(dt, dd);
    dl.append(wrap);
  }

  function worldKindLabel(kind) {
    const hu = site.language === "hu";
    if (kind === "SEVEN_ROOK") {
      return hu ? "7-bástyás csillagvilág (7 sor × 7 oszlop)" : "7-Star Rook World (7 rows × 7 columns)";
    }
    if (kind === "SINGLE_ROW") {
      return hu ? "Egysoros 0-kagylós világ (d_R = 0 · 18 variáció)" : "Single-Row 0-Shell World (d_R = 0 · 18 variations)";
    }
    return hu ? "Egyoszlopos 0-kagylós világ (d_C = 0 · 18 variáció)" : "Single-Column 0-Shell World (d_C = 0 · 18 variations)";
  }

  function zeroSlotHuman(slot) {
    const hu = site.language === "hu";
    if (slot === "NS") return hu ? "Észak/Dél (+0)" : "North/South (+0)";
    if (slot === "E") return hu ? "Kelet (+6)" : "East (+6)";
    if (slot === "W") return hu ? "Nyugat (+12)" : "West (+12)";
    return "—";
  }

  function renderValidUniverse(u) {
    const hu = site.language === "hu";
    statusEl.className = "universe-status status-valid";
    statusEl.replaceChildren();
    const pill = document.createElement("span");
    pill.className = "status-valid-pill";
    pill.textContent = hu ? "✓ ÉRVÉNYES UNIVERZUM" : "✓ VALID UNIVERSE";
    const msgSpan = document.createElement("span");
    msgSpan.className = "status-valid-text";
    msgSpan.textContent = hu
      ? `${worldKindLabel(u.worldKind)} · Variáció: V${u.variationIndex} / ${u.totalVariations}`
      : `${worldKindLabel(u.worldKind)} · Variation: V${u.variationIndex} / ${u.totalVariations}`;
    const jumpBtn = document.createElement("button");
    jumpBtn.type = "button";
    jumpBtn.className = "status-jump-btn";
    jumpBtn.id = "jump-to-matrices";
    jumpBtn.textContent = hu ? "↓ Ugrás a 3 kristálymátrixhoz" : "↓ Jump to the 3 Crystal Matrices";
    jumpBtn.addEventListener("click", () => {
      crystalStage.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    statusEl.append(pill, msgSpan, jumpBtn);

    readoutSummary.replaceChildren();
    addDlRow(
      readoutSummary,
      hu ? "Középpont (C) és Horgony (A)" : "Center (C) & Anchor (A)",
      `C = ${u.centerValue} (R4:C4) · A = ${u.anchorValue} @ ${u.frameRC}`
    );
    addDlRow(
      readoutSummary,
      hu ? "Távolságok (d_R, d_C)" : "Distances (d_R, d_C)",
      `d_R = ${u.rowDist}, d_C = ${u.colDist}`
    );
    const keyDesc = u.worldKind === "SEVEN_ROOK"
      ? (u.frameFamily === "TURQUOISE"
        ? (hu ? `Türkiz keret · m₁ = ${u.m1} → V${u.variationIndex}/6` : `Turquoise frame · m₁ = ${u.m1} → V${u.variationIndex}/6`)
        : (hu ? `Barna keret · m₁ = ${u.m1}, m₂ = ${u.m2} (${u.m2 % 2 === 1 ? "páratlan" : "páros"}) → V${u.variationIndex}/12`
              : `Brown frame · m₁ = ${u.m1}, m₂ = ${u.m2} (${u.m2 % 2 === 1 ? "odd" : "even"}) → V${u.variationIndex}/12`))
      : (hu ? `0-kagylós türkiz keret (${zeroSlotHuman(u.zeroShellSlot)}) · m₁ = ${u.m1} → V${u.variationIndex}/18`
            : `0-shell turquoise frame (${zeroSlotHuman(u.zeroShellSlot)}) · m₁ = ${u.m1} → V${u.variationIndex}/18`);
    addDlRow(readoutSummary, hu ? "Maja variációkulcs" : "Mayan variation key", keyDesc);

    crystalStage.hidden = false;
    cardSection.hidden = false;

    const slice = core.evaluateCrystalSlice(u, state.zLevel);
    renderCanvasElement(canvasSpace, slice.spaceGrid, "SPACE", u, slice.goldenPath);
    renderCanvasElement(canvasReality, slice.realityGrid, "REALITY", u, slice.goldenPath);
    renderCanvasElement(canvasTime, slice.timeGrid, "TIME", u, slice.goldenPath);

    const levelIndex = state.zLevel + 49;
    const zPrefix = state.zLevel > 0 ? `+${state.zLevel}` : String(state.zLevel);
    const originTag = state.zLevel === 0 ? (hu ? " · Origó" : " · Origin") : "";
    zSlider.value = String(state.zLevel);
    zSliderLabel.textContent = hu
      ? `Kristályszint (Z): ${zPrefix} · ${levelIndex} / 97. szint${originTag} · Tér-lélegzés: (${slice.breath.dr}, ${slice.breath.dc})`
      : `Crystal Level (Z): ${zPrefix} · Level ${levelIndex} / 97${originTag} · Space drift: (${slice.breath.dr}, ${slice.breath.dc})`;

    toggleGoldenBtn.setAttribute("aria-pressed", String(state.showGoldenPath));
    toggleGoldenBtn.textContent = hu
      ? `✨ Aranyút (1–34, 43): ${state.showGoldenPath ? "BE" : "KI"}`
      : `✨ Golden Path (1–34, 43): ${state.showGoldenPath ? "ON" : "OFF"}`;

    const sevenForCircles = core.formatCirclesSevenInput(u);
    circlesPreview.textContent = hu
      ? `A 7 csillagod mezőszáma a Köreim olvasóhoz (Arany, Bronz, majd 5 Ezüst növekvőben): ${sevenForCircles}`
      : `Your 7 star cells for the My Circles reader (Gold, Bronze, then 5 Silvers ascending): ${sevenForCircles}`;

    paramGrid.replaceChildren();
    addDlRow(paramGrid, hu ? "Dimenzió és család" : "Dimension & family", `7 × 7 · ${u.modeLabel}`);
    addDlRow(paramGrid, hu ? "Világosztály" : "World class", worldKindLabel(u.worldKind));
    addDlRow(paramGrid, hu ? "Mestervonalzó (G, B, E1–E5)" : "Master-Ruler (G, B, S1–S5)", `[${u.stars.join(", ")}]`);
    addDlRow(paramGrid, hu ? "8. koordináta (Bronzkeret x_A)" : "8th coordinate (Bronze Frame x_A)", `${u.frame} (${u.frameRC} · ${u.frameFamily})`);
    addDlRow(paramGrid, hu ? "Középpont és Horgony" : "Center & Anchor", `C = ${u.centerValue} @ R4:C4 · A = ${u.anchorValue} @ ${u.frameRC}`);
    addDlRow(paramGrid, hu ? "Kanonikus variáció" : "Canonical variation", `V${u.variationIndex} / ${u.totalVariations}`);
    addDlRow(
      paramGrid,
      hu ? "Bázisvektorok és eltolás" : "Basis vectors & offset",
      `v₁ = [${u.vectors.v1.join(", ")}], v₂ = [${u.vectors.v2.join(", ")}] · o = (${u.vectors.o1}, ${u.vectors.o2})`
    );
    addDlRow(
      paramGrid,
      hu ? "Polc- és fiókpermutációk" : "Shelf & drawer permutations",
      `perm_q = [${u.permQ.join(", ")}] · perm_s = [${u.permS.join(", ")}]`
    );
    addDlRow(
      paramGrid,
      hu ? "Projektív cím (ℓ_q, ℓ_s, Π_q, Π_s)" : "Projective address (ℓ_q, ℓ_s, Π_q, Π_s)",
      `ℓ_q = [${u.projectiveAddress.ellQ.join(", ")}], ℓ_s = [${u.projectiveAddress.ellS.join(", ")}] · Π_q = [${u.projectiveAddress.piQ.join(", ")}], Π_s = [${u.projectiveAddress.piS.join(", ")}]`
    );
    addDlRow(paramGrid, hu ? "Aktuális kristályszint" : "Active crystal level", `Z = ${zPrefix} (${levelIndex} / 97)`);

    cardCodeInput.value = core.formatUniverseCardCode(u, state.zLevel);
    if (noteInput) {
      noteInput.placeholder = noteInput.getAttribute(hu ? "data-placeholder-hu" : "data-placeholder-en") || "";
    }
  }

  function renderInvalidUniverse(res) {
    const hu = site.language === "hu";
    statusEl.className = "universe-status status-invalid";
    statusEl.textContent = `⚠️ ${res.message[hu ? "hu" : "en"]} [${res.code}]`;
    readoutSummary.replaceChildren();
    crystalStage.hidden = true;
    cardSection.hidden = true;
  }

  function renderAll() {
    renderRoleBar();
    renderBoard();
    const res = core.validateAndBuildUniverse({
      gold: state.gold,
      bronze: state.bronze,
      silvers: state.silvers,
      frame: state.frame
    });
    if (res.valid) {
      lastUniverse = res;
      renderValidUniverse(res);
    } else {
      lastUniverse = null;
      renderInvalidUniverse(res);
    }
  }

  function showFeedback(en, hu) {
    if (!copyFeedback) return;
    clearTimeout(feedbackTimer);
    copyFeedback.hidden = false;
    copyFeedback.textContent = site.text(en, hu);
    feedbackTimer = setTimeout(() => {
      copyFeedback.hidden = true;
    }, 4000);
  }

  async function copyText(value, okEn, okHu) {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(value);
      } else {
        cardCodeInput.focus();
        cardCodeInput.select();
      }
      showFeedback(okEn, okHu);
    } catch {
      cardCodeInput.focus();
      cardCodeInput.select();
      showFeedback(
        "Selected — press Ctrl+C / Cmd+C to copy.",
        "Kijelölve — nyomj Ctrl+C / Cmd+C billentyűt a másoláshoz."
      );
    }
  }

  function drawBoardSummaryMini(ctx, x0, y0, size, u) {
    const cellS = size / 7;
    const hu = site.language === "hu";
    for (let r = 1; r <= 7; r++) {
      for (let c = 1; c <= 7; c++) {
        const cell = core.rcToCell(r, c);
        const info = core.BOARD_CELLS[cell];
        const x = x0 + (c - 1) * cellS;
        const y = y0 + (r - 1) * cellS;
        ctx.fillStyle = info.family === "CENTER"
          ? "#3b2f1c"
          : (info.family === "BROWN" ? "#4b3222" : "#153d3d");
        ctx.fillRect(x, y, cellS, cellS);
        ctx.strokeStyle = "#8a6d3b";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, y, cellS, cellS);

        ctx.fillStyle = "#d9d2c5";
        ctx.font = "600 15px sans-serif";
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        ctx.fillText(String(cell), x + 5, y + 4);

        if (info.hasZeroShell) {
          ctx.fillStyle = "#8fdad0";
          ctx.font = "600 13px sans-serif";
          ctx.textAlign = "right";
          ctx.fillText("0", x + cellS - 5, y + 4);
        }

        if (u.frame === cell) {
          ctx.strokeStyle = "#f59e0b";
          ctx.lineWidth = 4;
          ctx.strokeRect(x + 4, y + 4, cellS - 8, cellS - 8);
        }

        let token = null;
        let fill = "#cbd5e1";
        let ink = "#0f172a";
        if (u.gold === cell) {
          token = hu ? "A" : "G";
          fill = "#facc15";
        } else if (u.bronze === cell) {
          token = "B";
          fill = "#d97706";
          ink = "#ffffff";
        } else {
          const sIdx = u.silvers.indexOf(cell);
          if (sIdx >= 0) {
            token = `${hu ? "E" : "S"}${sIdx + 1}`;
            fill = "#e2e8f0";
          }
        }
        if (token) {
          ctx.beginPath();
          ctx.arc(x + cellS / 2, y + cellS / 2 + 6, cellS * 0.28, 0, Math.PI * 2);
          ctx.fillStyle = fill;
          ctx.fill();
          ctx.strokeStyle = "#0f172a";
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = ink;
          ctx.font = "700 17px sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(token, x + cellS / 2, y + cellS / 2 + 7);
        }
      }
    }
    ctx.strokeStyle = "#edc565";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(x0, y0, size, size);
  }

  async function exportKeepsakePng() {
    if (!lastUniverse || state.exporting || !site.validLanguage) return;
    state.exporting = true;
    exportPngBtn.disabled = true;
    const hu = site.language === "hu";
    const u = lastUniverse;
    const slice = core.evaluateCrystalSlice(u, state.zLevel);
    const cleanNote = (noteInput.value || "").replace(/\s+/g, " ").trim().slice(0, 120);

    try {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
      const canvas = document.createElement("canvas");
      canvas.width = 2400;
      canvas.height = 1620;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context unavailable.");

      ctx.fillStyle = "#0c171e";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = "#d9a436";
      ctx.lineWidth = 4;
      ctx.strokeRect(28, 28, canvas.width - 56, canvas.height - 56);

      ctx.textAlign = "center";
      ctx.fillStyle = "#edc565";
      ctx.font = "600 54px Georgia, serif";
      ctx.fillText(
        hu ? "A Kilencedik Lépcső · Q9 Univerzum-kártya" : "The Ninth Step · Q9 Universe Card",
        1200,
        104
      );

      ctx.fillStyle = "#f3eee2";
      ctx.font = "400 28px sans-serif";
      const zTxt = state.zLevel > 0 ? `+${state.zLevel}` : String(state.zLevel);
      const subLine = cleanNote
        ? `${cleanNote}  ·  7×7 ${u.modeLabel}  ·  V${u.variationIndex}/${u.totalVariations}  ·  Z = ${zTxt}`
        : `${worldKindLabel(u.worldKind)}  ·  7×7 ${u.modeLabel}  ·  V${u.variationIndex}/${u.totalVariations}  ·  Z = ${zTxt}`;
      ctx.fillText(subLine, 1200, 156);

      const boxSize = 490;
      const topY = 245;
      const gap = 54;
      const startX = Math.round((2400 - (4 * boxSize + 3 * gap)) / 2);

      const titles = hu
        ? ["TÁBLAÁLLÁS (8 KOORDINÁTA)", "TÉR (1–49)", "VALÓSÁG (0–8)", "IDŐ (0–8)"]
        : ["BOARD STATE (8 COORDS)", "SPACE (1–49)", "REALITY (0–8)", "TIME (0–8)"];

      for (let i = 0; i < 4; i++) {
        const bx = startX + i * (boxSize + gap);
        ctx.fillStyle = "#edc565";
        ctx.font = "700 23px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(titles[i], bx + boxSize / 2, topY - 22);
      }

      drawBoardSummaryMini(ctx, startX, topY, boxSize, u);
      drawMatrixOnContext(ctx, startX + (boxSize + gap), topY, boxSize, slice.spaceGrid, "SPACE", u, slice.goldenPath, state.showGoldenPath);
      drawMatrixOnContext(ctx, startX + 2 * (boxSize + gap), topY, boxSize, slice.realityGrid, "REALITY", u, slice.goldenPath, state.showGoldenPath);
      drawMatrixOnContext(ctx, startX + 3 * (boxSize + gap), topY, boxSize, slice.timeGrid, "TIME", u, slice.goldenPath, state.showGoldenPath);

      const panelX = startX;
      const panelY = topY + boxSize + 58;
      const panelW = 2400 - 2 * startX;
      const panelH = 660;
      ctx.fillStyle = "#13232c";
      ctx.fillRect(panelX, panelY, panelW, panelH);
      ctx.strokeStyle = "#8fdad0";
      ctx.lineWidth = 2;
      ctx.strokeRect(panelX, panelY, panelW, panelH);

      ctx.textAlign = "left";
      ctx.fillStyle = "#edc565";
      ctx.font = "700 28px Georgia, serif";
      ctx.fillText(
        hu ? "Kanonikus Q9 Univerzum-paraméterek" : "Canonical Q9 Universe Parameters",
        panelX + 42,
        panelY + 54
      );

      const lines = [
        hu
          ? `Csillagok [Arany, Bronz, E1–E5]: [${u.stars.join(", ")}]   |   8. koordináta (Bronzkeret x_A): ${u.frame} (${u.frameRC}, ${u.frameFamily})`
          : `Stars [Gold, Bronze, S1–S5]: [${u.stars.join(", ")}]   |   8th coordinate (Bronze Frame x_A): ${u.frame} (${u.frameRC}, ${u.frameFamily})`,
        hu
          ? `Középpont: C = ${u.centerValue} (R4:C4)   |   Horgony: A = ${u.anchorValue} (${u.frameRC})   |   Távolság: d_R = ${u.rowDist}, d_C = ${u.colDist}   |   Variáció: V${u.variationIndex} / ${u.totalVariations}`
          : `Center: C = ${u.centerValue} (R4:C4)   |   Anchor: A = ${u.anchorValue} (${u.frameRC})   |   Distance: d_R = ${u.rowDist}, d_C = ${u.colDist}   |   Variation: V${u.variationIndex} / ${u.totalVariations}`,
        hu
          ? `Bázis és eltolás: v₁ = [${u.vectors.v1.join(", ")}],  v₂ = [${u.vectors.v2.join(", ")}],  o = (${u.vectors.o1}, ${u.vectors.o2})   |   Kristályszint: Z = ${zTxt} (${state.zLevel + 49} / 97)`
          : `Basis & offset: v₁ = [${u.vectors.v1.join(", ")}],  v₂ = [${u.vectors.v2.join(", ")}],  o = (${u.vectors.o1}, ${u.vectors.o2})   |   Crystal level: Z = ${zTxt} (${state.zLevel + 49} / 97)`,
        `perm_q = [${u.permQ.join(", ")}]   |   perm_s = [${u.permS.join(", ")}]`,
        `ℓ_q = [${u.projectiveAddress.ellQ.join(", ")}],  ℓ_s = [${u.projectiveAddress.ellS.join(", ")}]   |   Π_q = [${u.projectiveAddress.piQ.join(", ")}],  Π_s = [${u.projectiveAddress.piS.join(", ")}]`
      ];

      ctx.fillStyle = "#f3eee2";
      ctx.font = "400 25px ui-monospace, SFMono-Regular, Consolas, monospace";
      lines.forEach((ln, idx) => {
        ctx.fillText(ln, panelX + 42, panelY + 118 + idx * 66);
      });

      const codeStr = core.formatUniverseCardCode(u, state.zLevel);
      ctx.fillStyle = "#0b141a";
      ctx.fillRect(panelX + 36, panelY + 476, panelW - 72, 86);
      ctx.strokeStyle = "#d9a436";
      ctx.lineWidth = 1.8;
      ctx.strokeRect(panelX + 36, panelY + 476, panelW - 72, 86);
      ctx.fillStyle = "#ffd700";
      ctx.font = "700 22px ui-monospace, SFMono-Regular, Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(codeStr, 1200, panelY + 526);

      ctx.fillStyle = "#b9c6c5";
      ctx.font = "400 22px sans-serif";
      ctx.fillText(
        "© Q9 Project (SolCentBezz)  ·  ninthstepgame.com  ·  kilencediklepcso.hu",
        1200,
        panelY + 618
      );

      const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("PNG encoding failed.");
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `ninth-step-q9-universe-C${u.centerValue}-A${u.anchorValue}-${u.frameRC.replace(":", "")}-V${u.variationIndex}-Z${state.zLevel}.png`;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } finally {
      state.exporting = false;
      exportPngBtn.disabled = false;
    }
  }

  function clearPosHash() {
    if (location.hash.startsWith("#pos=")) {
      history.replaceState(null, "", location.pathname + location.search);
    }
  }

  function loadPreset(preset) {
    clearPosHash();
    state.gold = preset.gold;
    state.bronze = preset.bronze;
    state.silvers = [...preset.silvers];
    state.frame = preset.frame;
    state.activeRole = "gold";
    state.zLevel = 0;
    syncInputBoxFromState();
    renderAll();
  }

  applyEightBtn.addEventListener("click", () => {
    const parsed = core.parseEightEntry(eightInput.value);
    if (!parsed.valid) {
      const hu = site.language === "hu";
      statusEl.className = "universe-status status-invalid";
      statusEl.textContent = hu
        ? "⚠️ Adj meg pontosan 8 érvényes mezőt (1–49 vagy R1:C1–R7:C7), pl. 28, 13, 2, 19, 32, 38, 43 | 22."
        : "⚠️ Enter exactly 8 valid cells (1–49 or R1:C1–R7:C7), e.g. 28, 13, 2, 19, 32, 38, 43 | 22.";
      crystalStage.hidden = true;
      cardSection.hidden = true;
      return;
    }
    state.gold = parsed.gold;
    state.bronze = parsed.bronze;
    state.silvers = parsed.silvers;
    state.frame = parsed.frame;
    syncInputBoxFromState();
    renderAll();
  });

  eightInput.addEventListener("keydown", ev => {
    if (ev.key === "Enter") {
      ev.preventDefault();
      applyEightBtn.click();
    }
  });

  document.getElementById("preset-master").addEventListener("click", () => loadPreset(core.PRESETS.MASTER_STUDIO_V2));
  document.getElementById("preset-shell").addEventListener("click", () => loadPreset(core.PRESETS.SINGLE_ROW_SHELL));
  document.getElementById("sort-silvers").addEventListener("click", () => {
    const validSilvers = state.silvers.filter(v => v !== null).sort((a, b) => a - b);
    while (validSilvers.length < 5) validSilvers.push(null);
    state.silvers = validSilvers;
    syncInputBoxFromState();
    renderAll();
  });
  document.getElementById("clear-board").addEventListener("click", () => {
    clearPosHash();
    state.gold = null;
    state.bronze = null;
    state.silvers = [null, null, null, null, null];
    state.frame = null;
    state.activeRole = "gold";
    state.zLevel = 0;
    syncInputBoxFromState();
    renderAll();
  });

  zSlider.addEventListener("input", () => {
    state.zLevel = Math.max(core.MIN_Z, Math.min(core.MAX_Z, Number(zSlider.value) || 0));
    if (lastUniverse) renderValidUniverse(lastUniverse);
  });
  document.getElementById("z-prev").addEventListener("click", () => {
    state.zLevel = Math.max(core.MIN_Z, state.zLevel - 1);
    if (lastUniverse) renderValidUniverse(lastUniverse);
  });
  document.getElementById("z-next").addEventListener("click", () => {
    state.zLevel = Math.min(core.MAX_Z, state.zLevel + 1);
    if (lastUniverse) renderValidUniverse(lastUniverse);
  });
  document.getElementById("z-zero").addEventListener("click", () => {
    state.zLevel = 0;
    if (lastUniverse) renderValidUniverse(lastUniverse);
  });

  toggleGoldenBtn.addEventListener("click", () => {
    state.showGoldenPath = !state.showGoldenPath;
    if (lastUniverse) renderValidUniverse(lastUniverse);
  });

  copyCardBtn.addEventListener("click", () => {
    if (!lastUniverse) return;
    copyText(
      cardCodeInput.value,
      "✓ Universe Card code copied to clipboard.",
      "✓ Az Univerzum-kártya kódja a vágólapra került."
    );
  });

  function openInMyCircles() {
    if (!site.validLanguage) return;
    const res = core.validateAndBuildUniverse({
      gold: state.gold,
      bronze: state.bronze,
      silvers: state.silvers,
      frame: state.frame
    });
    if (!res.valid) {
      const hu = site.language === "hu";
      statusEl.className = "universe-status status-invalid";
      statusEl.textContent = hu
        ? `⚠️ Nem nyitható meg a Köreim olvasóban, amíg az állás hibás vagy hiányos: ${res.message.hu} [${res.code}]`
        : `⚠️ Cannot open in My Circles while the board formation is incomplete or invalid: ${res.message.en} [${res.code}]`;
      crystalStage.hidden = true;
      cardSection.hidden = true;
      statusEl.scrollIntoView({ block: "nearest" });
      return;
    }
    const sortedSilvers = [...res.silvers].sort((a, b) => a - b);
    const compactIds = [res.gold, res.bronze, ...sortedSilvers].join(",");
    const targetUrl = new URL("/circles/", location.origin);
    targetUrl.searchParams.set("lang", site.language);
    targetUrl.hash = `cards=${compactIds}`;
    location.assign(targetUrl.pathname + targetUrl.search + targetUrl.hash);
  }

  openCirclesBuilderBtn.addEventListener("click", openInMyCircles);
  openCirclesStageBtn.addEventListener("click", openInMyCircles);

  copyCirclesBtn.addEventListener("click", () => {
    if (!lastUniverse) return;
    copyText(
      core.formatCirclesSevenInput(lastUniverse),
      "✓ 7 star cell numbers copied to clipboard.",
      "✓ A 7 csillag mezőszáma a vágólapra került."
    );
  });

  exportPngBtn.addEventListener("click", () => {
    exportKeepsakePng().catch(err => site.reportError(
      statusEl,
      "PNG keepsake generation failed.",
      "A PNG emlékkártya elkészítése sikertelen.",
      err
    ));
  });

  function applyHashPosition() {
    if (!site.validLanguage || !location.hash.startsWith("#pos=")) return false;
    let rawPos = "";
    try {
      rawPos = decodeURIComponent(location.hash.slice(5));
    } catch {
      statusEl.className = "universe-status status-invalid";
      statusEl.textContent = site.language === "hu"
        ? "⚠️ Érvénytelen #pos= címformátum."
        : "⚠️ Malformed #pos= URL fragment.";
      crystalStage.hidden = true;
      cardSection.hidden = true;
      return true;
    }
    eightInput.value = rawPos.replace("|", " | ").replace(/,/g, ", ");
    const parsed = core.parseEightEntry(rawPos);
    if (!parsed.valid) {
      statusEl.className = "universe-status status-invalid";
      statusEl.textContent = site.language === "hu"
        ? "⚠️ A megadott #pos= állás nem tartalmaz 8 érvényes mezőt (1–49)."
        : "⚠️ The #pos= fragment does not contain 8 valid cells (1–49).";
      crystalStage.hidden = true;
      cardSection.hidden = true;
      return true;
    }
    state.gold = parsed.gold;
    state.bronze = parsed.bronze;
    state.silvers = parsed.silvers;
    state.frame = parsed.frame;
    state.zLevel = 0;
    syncInputBoxFromState();
    renderAll();
    return true;
  }
  addEventListener("hashchange", applyHashPosition);
  site.onLanguageChange(() => renderAll());
  if (!applyHashPosition()) {
    syncInputBoxFromState();
    renderAll();
  }
})();
