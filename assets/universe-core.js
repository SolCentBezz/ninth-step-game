"use strict";

(() => {
  const N = 7;
  const MIN_Z = -48;
  const MAX_Z = 48;
  const TOTAL_Z_LEVELS = 97;
  const CENTER_CELL = 25;

  const FIB_CYCLE = Object.freeze([
    0, 1, 1, 2, 3, 5, 8, 4, 3, 7, 1, 8,
    0, 8, 8, 7, 6, 4, 1, 5, 6, 2, 8, 1
  ]);

  const GOLDEN_SEQUENCE_N7 = Object.freeze([1, 2, 3, 5, 8, 13, 21, 34, 43]);

  const SACRED_COLORS = Object.freeze({
    0: Object.freeze({ bg: "#FFD700", text: "#000000" }),
    1: Object.freeze({ bg: "#FF0000", text: "#FFFFFF" }),
    2: Object.freeze({ bg: "#FF7F00", text: "#000000" }),
    3: Object.freeze({ bg: "#FFFF00", text: "#000000" }),
    4: Object.freeze({ bg: "#008000", text: "#FFFFFF" }),
    5: Object.freeze({ bg: "#00BFFF", text: "#000000" }),
    6: Object.freeze({ bg: "#8A2BE2", text: "#FFFFFF" }),
    7: Object.freeze({ bg: "#FFFFFF", text: "#000000" }),
    8: Object.freeze({ bg: "#C0C0C0", text: "#000000" })
  });

  function mod(x, m) {
    return ((x % m) + m) % m;
  }

  function gcd(a, b) {
    let x = Math.abs(a);
    let y = Math.abs(b);
    while (y !== 0) {
      const t = x % y;
      x = y;
      y = t;
    }
    return x;
  }

  function cellToRC(cell) {
    if (!Number.isInteger(cell) || cell < 1 || cell > 49) {
      throw new RangeError("Cell number must be an integer from 1 through 49.");
    }
    const zero = cell - 1;
    return { r: Math.floor(zero / 7) + 1, c: (zero % 7) + 1 };
  }

  function rcToCell(r, c) {
    if (!Number.isInteger(r) || !Number.isInteger(c) || r < 1 || r > 7 || c < 1 || c > 7) {
      throw new RangeError("Row and column must be integers from 1 through 7.");
    }
    return (r - 1) * 7 + c;
  }

  function formatRC(cell) {
    const { r, c } = cellToRC(cell);
    return `R${r}:C${c}`;
  }

  function computeBoardCell(r1, c1) {
    const cell = rcToCell(r1, c1);
    const dr = r1 - 4;
    const dc = c1 - 4;

    if (dr === 0 && dc === 0) {
      return Object.freeze({
        cell,
        r: r1,
        c: c1,
        kind: "CENTER",
        family: "CENTER",
        triangles: Object.freeze({ TOP: null, RIGHT: null, BOTTOM: null, LEFT: null }),
        clockwiseVals: Object.freeze([0, 1, 2, 3, 4, 5, 6]),
        positiveVals: Object.freeze([1, 2, 3, 4, 5, 6]),
        hasZeroShell: false,
        zeroShellSlot: null,
        zeroShellBand: null,
        firstNonZeroClockwise: null
      });
    }

    const t12 = mod(dr + 2 * dc, 7);
    const t13 = mod(dr + 3 * dc, 7);
    const t23 = mod(2 * dr + 3 * dc, 7);
    const isQueen = dr === 0 || dc === 0 || dr === dc || dr + dc === 0;

    let triangles;
    let kind;
    let family;

    if (dc === 0 || dr === 0 || dr + dc === 0) {
      let dupVal;
      let sngVal;
      let dupOnTop;
      if (dc === 0) {
        dupVal = t12;
        sngVal = t23;
        dupOnTop = dr < 0;
      } else if (dr + dc === 0) {
        dupVal = t12;
        sngVal = t13;
        dupOnTop = dr < 0;
      } else {
        dupVal = t13;
        sngVal = t12;
        dupOnTop = dc > 0;
      }
      triangles = Object.freeze({
        TOP: dupOnTop ? dupVal : sngVal,
        RIGHT: null,
        BOTTOM: dupOnTop ? sngVal : dupVal,
        LEFT: null
      });
      kind = "QUEEN_HOURGLASS";
      family = "BROWN";
    } else {
      family = isQueen ? "BROWN" : "TURQUOISE";
      kind = isQueen ? "QUEEN_MAIN_DIAG" : "KNIGHT";
      triangles = Object.freeze({
        TOP: dr < 0 ? t13 : null,
        RIGHT: dc < 0 ? t23 : t12,
        BOTTOM: dr < 0 ? null : t13,
        LEFT: dc < 0 ? t12 : t23
      });
    }

    const order = ["TOP", "RIGHT", "BOTTOM", "LEFT"];
    const clockwiseVals = [];
    let zeroShellSlot = null;
    for (const key of order) {
      const val = triangles[key];
      if (val !== null) {
        clockwiseVals.push(val);
        if (val === 0 && family === "TURQUOISE") {
          zeroShellSlot = (key === "TOP" || key === "BOTTOM") ? "NS" : (key === "RIGHT" ? "E" : "W");
        }
      }
    }
    const hasZeroShell = family === "TURQUOISE" && clockwiseVals.includes(0);
    const positiveVals = clockwiseVals.filter(v => v >= 1 && v <= 6);
    const firstNonZeroClockwise = positiveVals.length > 0 ? positiveVals[0] : null;
    const zeroShellBand = zeroShellSlot === "NS" ? 0 : (zeroShellSlot === "E" ? 1 : (zeroShellSlot === "W" ? 2 : null));

    return Object.freeze({
      cell,
      r: r1,
      c: c1,
      kind,
      family,
      triangles,
      clockwiseVals: Object.freeze(clockwiseVals),
      positiveVals: Object.freeze(positiveVals),
      hasZeroShell,
      zeroShellSlot,
      zeroShellBand,
      firstNonZeroClockwise
    });
  }

  const BOARD_CELLS = (() => {
    const table = [null];
    for (let r = 1; r <= 7; r++) {
      for (let c = 1; c <= 7; c++) {
        table.push(computeBoardCell(r, c));
      }
    }
    return Object.freeze(table);
  })();

  const ZERO_SHELL_CELLS = Object.freeze(
    BOARD_CELLS.slice(1).filter(info => info.hasZeroShell).map(info => info.cell)
  );

  const PAN_VECTORS_N7 = (() => {
    const vectors = [];
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (gcd(gcd(r, c), N) !== 1) continue;
        if (gcd(r, N) !== 1) continue;
        if (gcd(c, N) !== 1) continue;
        if (gcd(r - c, N) !== 1) continue;
        if (gcd(r + c, N) !== 1) continue;
        vectors.push(Object.freeze([r, c]));
      }
    }
    return Object.freeze(vectors);
  })();

  const SPIRAL_N7 = (() => {
    const spiral = Array.from({ length: N }, () => Array(N).fill(-1));
    let col = 0;
    let row = 0;
    let dCol = 1;
    let dRow = 0;
    for (let index = 0; index < N * N; index++) {
      spiral[row][col] = index;
      const nextCol = col + dCol;
      const nextRow = row + dRow;
      if (nextCol < 0 || nextCol >= N || nextRow < 0 || nextRow >= N || spiral[nextRow][nextCol] !== -1) {
        const prevDCol = dCol;
        dCol = -dRow;
        dRow = prevDCol;
      }
      col += dCol;
      row += dRow;
    }
    return Object.freeze(spiral.map(r => Object.freeze(r)));
  })();

  function basisOrderKey(v1, v2) {
    return 343 * v1[0] + 49 * v1[1] + 7 * v2[0] + v2[1];
  }

  function canonPrimVector(v) {
    let best = [v[0], v[1]];
    for (let u = 2; u < N; u++) {
      const a = (u * v[0]) % N;
      const b = (u * v[1]) % N;
      if (a < best[0] || (a === best[0] && b < best[1])) {
        best = [a, b];
      }
    }
    return Object.freeze(best);
  }

  function projectCanonicalAxis(line, v, offset, perm) {
    for (let u = 1; u < N; u++) {
      if ((u * line[0]) % N === v[0] && (u * line[1]) % N === v[1]) {
        return Object.freeze(Array.from({ length: N }, (_, t) => perm[(u * t + offset) % N]));
      }
    }
    throw new Error("Non-primitive basis vector.");
  }

  function evalSpaceRaw(r0, c0, vectors, permQ, permS) {
    const q = mod(r0 * vectors.v1[0] + c0 * vectors.v1[1] + vectors.o1, N);
    const s = mod(r0 * vectors.v2[0] + c0 * vectors.v2[1] + vectors.o2, N);
    return 1 + N * permQ[q] + permS[s];
  }

  function getCrystalBreath(zLevel) {
    if (!Number.isInteger(zLevel) || zLevel < MIN_Z || zLevel > MAX_Z) {
      throw new RangeError("Crystal level Z must be an integer between -48 and +48.");
    }
    if (zLevel === 0) return { dr: 0, dc: 0 };
    const maxDrift = 1;
    const cycleLength = FIB_CYCLE.length;
    const phaseShift = 6;
    const z = mod(zLevel, cycleLength);
    const diffDr = FIB_CYCLE[z] - FIB_CYCLE[0];
    const diffDc = FIB_CYCLE[(z + phaseShift) % cycleLength] - FIB_CYCLE[phaseShift];
    const dr = mod(diffDr + maxDrift, maxDrift * 2 + 1) - maxDrift;
    const dc = mod(diffDc + maxDrift, maxDrift * 2 + 1) - maxDrift;
    return { dr, dc };
  }

  function parseCellToken(rawToken) {
    if (typeof rawToken === "number" && Number.isInteger(rawToken) && rawToken >= 1 && rawToken <= 49) {
      return rawToken;
    }
    if (typeof rawToken !== "string") return null;
    const token = rawToken.trim();
    if (/^[1-9]\d?$/.test(token)) {
      const value = Number(token);
      return value >= 1 && value <= 49 ? value : null;
    }
    const rcMatch = /^R([1-7])\s*:?\s*C([1-7])$/i.exec(token);
    if (rcMatch) {
      return rcToCell(Number(rcMatch[1]), Number(rcMatch[2]));
    }
    return null;
  }

  function parseEightEntry(rawText) {
    if (typeof rawText !== "string") {
      return { valid: false, code: "MISSING_OR_OUT_OF_RANGE", tokens: null };
    }
    const cleaned = rawText.trim();
    if (!cleaned) {
      return { valid: false, code: "MISSING_OR_OUT_OF_RANGE", tokens: null };
    }
    const parts = cleaned.split(/\s*(?:\||;|,)\s*|\s+/).filter(Boolean);
    if (parts.length !== 8) {
      return { valid: false, code: "EXPECTED_EIGHT_COORDINATES", count: parts.length, tokens: null };
    }
    const nums = parts.map(parseCellToken);
    if (nums.some(v => v === null)) {
      return { valid: false, code: "MISSING_OR_OUT_OF_RANGE", tokens: null };
    }
    return {
      valid: true,
      gold: nums[0],
      bronze: nums[1],
      silvers: nums.slice(2, 7),
      frame: nums[7]
    };
  }

  function legalFrameCellsForPair(goldCell, bronzeCell) {
    if (!Number.isInteger(goldCell) || !Number.isInteger(bronzeCell) ||
        goldCell < 1 || goldCell > 49 || bronzeCell < 1 || bronzeCell > 49 ||
        goldCell === bronzeCell) {
      return { modeHint: null, rowDist: null, colDist: null, cells: [] };
    }
    const gRC = cellToRC(goldCell);
    const bRC = cellToRC(bronzeCell);
    const rowDist = mod(bRC.r - gRC.r, 7);
    const colDist = mod(bRC.c - gRC.c, 7);

    if (rowDist === 0 || colDist === 0) {
      const modeHint = rowDist === 0 ? "SINGLE_ROW" : "SINGLE_COLUMN";
      return { modeHint, rowDist, colDist, cells: [...ZERO_SHELL_CELLS] };
    }

    const cells = [];
    for (let cell = 1; cell <= 49; cell++) {
      if (cell === CENTER_CELL) continue;
      if (BOARD_CELLS[cell].positiveVals.includes(rowDist)) {
        cells.push(cell);
      }
    }
    return { modeHint: "SEVEN_ROOK", rowDist, colDist, cells };
  }

  function rejectEndstate(code, detailEn, detailHu, extra = {}) {
    return Object.freeze({
      valid: false,
      errorType: "INVALID_BOARD_ENDSTATE",
      code,
      message: Object.freeze({ en: detailEn, hu: detailHu }),
      ...extra
    });
  }

  function validateAndBuildUniverse(input) {
    if (!input || typeof input !== "object") {
      return rejectEndstate(
        "MISSING_OR_OUT_OF_RANGE",
        "Enter all 7 star pieces (Gold, Bronze, Silvers 1–5) and the 8th coordinate (Bronze Frame, 1–49).",
        "Add meg mind a 7 csillagbábut (Arany, Bronz, 1–5. Ezüst) és a 8. koordinátát (Bronzkeret, 1–49)."
      );
    }

    const gold = input.gold;
    const bronze = input.bronze;
    const silvers = Array.isArray(input.silvers) ? input.silvers : [];
    const frame = input.frame;

    if (!Number.isInteger(gold) || gold < 1 || gold > 49 ||
        !Number.isInteger(bronze) || bronze < 1 || bronze > 49 ||
        silvers.length !== 5 || silvers.some(s => !Number.isInteger(s) || s < 1 || s > 49) ||
        !Number.isInteger(frame) || frame < 1 || frame > 49) {
      return rejectEndstate(
        "MISSING_OR_OUT_OF_RANGE",
        "All 8 coordinates (Gold, Bronze, five numbered Silvers, and the Bronze Frame) must be whole cell numbers from 1 through 49.",
        "Mind a 8 koordinátának (Arany, Bronz, az öt számozott Ezüst és a Bronzkeret) 1 és 49 közötti egész mezőszámnak kell lennie."
      );
    }

    const stars = [gold, bronze, ...silvers];
    const seen = new Set();
    for (const cell of stars) {
      if (seen.has(cell)) {
        return rejectEndstate(
          "DUPLICATE_STAR_CELL",
          `Two star pieces cannot share cell ${cell} (${formatRC(cell)}).`,
          `Két csillagbábu nem állhat ugyanazon a mezőn: ${cell} (${formatRC(cell)}).`,
          { duplicateCell: cell }
        );
      }
      seen.add(cell);
    }

    const coords = stars.map(cellToRC);
    const rowCounts = new Map();
    const colCounts = new Map();
    for (const { r, c } of coords) {
      rowCounts.set(r, (rowCounts.get(r) || 0) + 1);
      colCounts.set(c, (colCounts.get(c) || 0) + 1);
    }

    let worldKind = null;
    if (rowCounts.size === 7 && colCounts.size === 7) {
      worldKind = "SEVEN_ROOK";
    } else if (rowCounts.size === 1 && colCounts.size === 7) {
      worldKind = "SINGLE_ROW";
    } else if (rowCounts.size === 7 && colCounts.size === 1) {
      worldKind = "SINGLE_COLUMN";
    } else {
      const dupRows = [...rowCounts.entries()].filter(([, cnt]) => cnt > 1).map(([r]) => `R${r}`);
      const dupCols = [...colCounts.entries()].filter(([, cnt]) => cnt > 1).map(([c]) => `C${c}`);
      const collisionDetailEn = [...dupRows, ...dupCols].join(", ");
      return rejectEndstate(
        "ROW_OR_COL_COLLISION",
        `Invalid star formation (${rowCounts.size}/7 rows, ${colCounts.size}/7 columns; collision in ${collisionDetailEn}). Place 1 star in every row and column (7-star world), or all 7 stars in a single row or single column.`,
        `Érvénytelen bábualakzat (${rowCounts.size}/7 sor, ${colCounts.size}/7 oszlop; ütközés: ${collisionDetailEn}). Minden sorban és oszlopban 1–1 csillagnak kell állnia (7-bástyás világ), vagy mind a 7 csillagnak egyetlen közös sorban / oszlopban.`,
        { rowCount: rowCounts.size, colCount: colCounts.size }
      );
    }

    if (frame === CENTER_CELL) {
      return rejectEndstate(
        "FRAME_ON_CENTER_FORBIDDEN",
        "The hollow Bronze Frame (x_A) may never stand on the central cell R4:C4 (25).",
        "Az üreges Bronzkeret (x_A) soha nem állhat a középső R4:C4 (25) mezőn."
      );
    }

    const frameInfo = BOARD_CELLS[frame];
    const gRC = coords[0];
    const bRC = coords[1];
    const rowDist = mod(bRC.r - gRC.r, 7);
    const colDist = mod(bRC.c - gRC.c, 7);

    if (worldKind === "SEVEN_ROOK") {
      if (!frameInfo.positiveVals.includes(rowDist)) {
        const legal = legalFrameCellsForPair(gold, bronze).cells;
        const shown = legal.slice(0, 6).map(c => `${c} (${formatRC(c)})`).join(", ");
        return rejectEndstate(
          "FRAME_DISTANCE_MISMATCH",
          `Bronze Frame cell ${frame} (${formatRC(frame)}, numerals {${frameInfo.clockwiseVals.join(", ")}}) does not show the Gold–Bronze south row distance d_R = ${rowDist} (the 0 shell never counts as a distance). Valid Frame cells include: ${shown}…`,
          `A Bronzkeret ${frame} (${formatRC(frame)}, maja jelek: {${frameInfo.clockwiseVals.join(", ")}}) mezőjén nem szerepel az Arany–Bronz déli sortávolság: d_R = ${rowDist} (a 0-s kagyló nem ér távolságot). Szabályos keretmezők például: ${shown}…`,
          { rowDist, legalFrameCells: legal }
        );
      }
    } else {
      if (!frameInfo.hasZeroShell) {
        return rejectEndstate(
          "FRAME_ZERO_SHELL_REQUIRED",
          `Single-line (${worldKind === "SINGLE_ROW" ? "single-row, d_R = 0" : "single-column, d_C = 0"}) worlds require the Bronze Frame (x_A) to stand on one of the 18 turquoise 0-shell cells. Cell ${frame} (${formatRC(frame)}) has no 0 Mayan shell.`,
          `Egysoros / egyoszlopos (${worldKind === "SINGLE_ROW" ? "egysoros, d_R = 0" : "egyoszlopos, d_C = 0"}) állásnál a Bronzkeretnek (x_A) kötelező a 18 db 0-ás maja kagylós türkiz mező valamelyikén állnia. A(z) ${frame} (${formatRC(frame)}) mezőn nincs 0-ás kagyló.`,
          { legalFrameCells: [...ZERO_SHELL_CELLS] }
        );
      }
    }

    const qList = coords.map(pt => pt.r - 1);
    const sList = coords.map(pt => pt.c - 1);
    const q0 = qList[0];
    const s0 = sList[0];
    const deltaQ = mod(qList[1] - q0, 7);
    const deltaS = mod(sList[1] - s0, 7);
    const deltaR = mod(frameInfo.r - 4, 7);
    const deltaC = mod(frameInfo.c - 4, 7);

    const m1SourceCell = gold === CENTER_CELL ? bronze : gold;
    const m1 = BOARD_CELLS[m1SourceCell].firstNonZeroClockwise;
    let m2 = null;
    let totalVariations;
    let variationIndex;
    let zeroBandLabel = null;

    if (worldKind === "SEVEN_ROOK") {
      if (frameInfo.family === "TURQUOISE") {
        totalVariations = 6;
        variationIndex = m1;
      } else {
        totalVariations = 12;
        m2 = frameInfo.firstNonZeroClockwise;
        variationIndex = (m2 % 2 === 1) ? m1 : (m1 + 6);
      }
    } else {
      totalVariations = 18;
      m2 = frameInfo.firstNonZeroClockwise;
      zeroBandLabel = frameInfo.zeroShellSlot;
      variationIndex = m1 + 6 * frameInfo.zeroShellBand;
    }

    const candidates = [];
    for (const v1 of PAN_VECTORS_N7) {
      if (mod(deltaR * v1[0] + deltaC * v1[1], 7) !== deltaQ) continue;
      for (const v2 of PAN_VECTORS_N7) {
        if (mod(v1[0] * v2[1] - v1[1] * v2[0], 7) === 0) continue;
        if (mod(deltaR * v2[0] + deltaC * v2[1], 7) !== deltaS) continue;
        candidates.push({ v1, v2, key: basisOrderKey(v1, v2) });
      }
    }
    candidates.sort((a, b) => a.key - b.key);

    if (candidates.length !== totalVariations) {
      return rejectEndstate(
        "BASIS_COUNT_INVARIANT_FAILED",
        "Internal basis count mismatch.",
        "Belső bázisszám-eltérés."
      );
    }

    const chosen = candidates[variationIndex - 1];
    const v1 = chosen.v1;
    const v2 = chosen.v2;
    const o1 = mod(q0 - 3 * v1[0] - 3 * v1[1], 7);
    const o2 = mod(s0 - 3 * v2[0] - 3 * v2[1], 7);

    const permQ = [0, 1, 2, 3, 4, 5, 6];
    const permS = [0, 1, 2, 3, 4, 5, 6];
    if (deltaQ !== 0) {
      for (let t = 0; t < 7; t++) {
        permQ[mod(q0 + t * deltaQ, 7)] = qList[t];
      }
    }
    if (deltaS !== 0) {
      for (let t = 0; t < 7; t++) {
        permS[mod(s0 + t * deltaS, 7)] = sList[t];
      }
    }

    const vectors = Object.freeze({ v1, v2, o1, o2 });
    const frozenPermQ = Object.freeze(permQ);
    const frozenPermS = Object.freeze(permS);

    for (let t = 0; t < 7; t++) {
      const rr = mod(3 + t * deltaR, 7);
      const cc = mod(3 + t * deltaC, 7);
      const actual = evalSpaceRaw(rr, cc, vectors, frozenPermQ, frozenPermS);
      if (actual !== stars[t]) {
        return rejectEndstate(
          "RULER_STATION_INVARIANT_FAILED",
          "Internal ruler station verification failed.",
          "Belső Mestervonalzó-ellenőrzési hiba."
        );
      }
    }

    const ellQ = canonPrimVector(v1);
    const ellS = canonPrimVector(v2);
    const piQ = projectCanonicalAxis(ellQ, v1, o1, frozenPermQ);
    const piS = projectCanonicalAxis(ellS, v2, o2, frozenPermS);

    return Object.freeze({
      valid: true,
      dimension: N,
      modeLabel: "PAN · RAW",
      worldKind,
      stars: Object.freeze(stars),
      gold,
      bronze,
      silvers: Object.freeze([...silvers]),
      frame,
      frameRC: formatRC(frame),
      frameFamily: frameInfo.family,
      hasZeroShell: frameInfo.hasZeroShell,
      zeroShellSlot: zeroBandLabel,
      rowDist,
      colDist,
      m1,
      m1SourceCell,
      m2,
      variationIndex,
      totalVariations,
      centerValue: gold,
      anchorValue: bronze,
      vectors,
      permQ: frozenPermQ,
      permS: frozenPermS,
      projectiveAddress: Object.freeze({ ellQ, ellS, piQ, piS })
    });
  }

  function evaluateCrystalSlice(universe, zLevel = 0) {
    if (!universe || universe.valid !== true) {
      throw new Error("A valid universe object is required.");
    }
    const breath = getCrystalBreath(zLevel);
    const spaceGrid = [];
    const timeGrid = [];
    const realityGrid = [];
    const goldenPoints = new Map();

    for (let r = 0; r < N; r++) {
      const sRow = [];
      const tRow = [];
      const mRow = [];
      for (let c = 0; c < N; c++) {
        const spaceVal = evalSpaceRaw(
          mod(r - breath.dr, N),
          mod(c - breath.dc, N),
          universe.vectors,
          universe.permQ,
          universe.permS
        );
        const sA = SPIRAL_N7[r][c];
        const sB = SPIRAL_N7[N - 1 - r][N - 1 - c];
        const fA = FIB_CYCLE[mod(sA + zLevel, 24)];
        const fB = FIB_CYCLE[mod(sB + zLevel, 24)];
        const timeVal = (fA + fB) % 9;
        const realityVal = (spaceVal + timeVal) % 9;

        sRow.push(spaceVal);
        tRow.push(timeVal);
        mRow.push(realityVal);

        if (GOLDEN_SEQUENCE_N7.includes(spaceVal)) {
          goldenPoints.set(spaceVal, Object.freeze({ val: spaceVal, r, c }));
        }
      }
      spaceGrid.push(Object.freeze(sRow));
      timeGrid.push(Object.freeze(tRow));
      realityGrid.push(Object.freeze(mRow));
    }

    const orderedGoldenPath = GOLDEN_SEQUENCE_N7
      .filter(val => goldenPoints.has(val))
      .map(val => goldenPoints.get(val));

    return Object.freeze({
      zLevel,
      breath: Object.freeze(breath),
      spaceGrid: Object.freeze(spaceGrid),
      realityGrid: Object.freeze(realityGrid),
      timeGrid: Object.freeze(timeGrid),
      goldenPath: Object.freeze(orderedGoldenPath)
    });
  }

  function fnv1aHex(str) {
    let hash = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      hash ^= str.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    return hash.toString(16).toUpperCase().padStart(8, "0");
  }

  function formatUniverseCardCode(universe, zLevel = 0) {
    if (!universe || universe.valid !== true) {
      throw new Error("Cannot format Universe Card for an invalid state.");
    }
    if (!Number.isInteger(zLevel) || zLevel < MIN_Z || zLevel > MAX_Z) {
      throw new RangeError("Z level must be between -48 and +48.");
    }
    const wTag = universe.worldKind === "SEVEN_ROOK"
      ? "ROOK7"
      : (universe.worldKind === "SINGLE_ROW" ? "ROW1" : "COL1");
    const { v1, v2, o1, o2 } = universe.vectors;
    const body = [
      "Q9U1",
      "N=7",
      "M=PAN",
      "F=RAW",
      `W=${wTag}`,
      `P=${universe.stars.join(".")}`,
      `XA=${universe.frame}`,
      `C=${universe.centerValue}`,
      `A=${universe.anchorValue}@${universe.frameRC.replace(":", "")}`,
      `V=${universe.variationIndex}/${universe.totalVariations}`,
      `V1=${v1[0]},${v1[1]}`,
      `V2=${v2[0]},${v2[1]}`,
      `O=${o1},${o2}`,
      `PQ=${universe.permQ.join("")}`,
      `PS=${universe.permS.join("")}`,
      `Z=${zLevel}`
    ].join("|");
    return `${body}|CHK=${fnv1aHex(body)}`;
  }

  function parseUniverseCardCode(rawCode) {
    if (typeof rawCode !== "string") {
      return { valid: false, reason: "NON_STRING_CARD" };
    }
    const text = rawCode.trim();
    const chkIdx = text.lastIndexOf("|CHK=");
    if (chkIdx < 0) return { valid: false, reason: "MISSING_CHECKSUM" };
    const body = text.slice(0, chkIdx);
    const chk = text.slice(chkIdx + 5);
    if (!/^[0-9A-F]{8}$/.test(chk) || fnv1aHex(body) !== chk) {
      return { valid: false, reason: "CHECKSUM_MISMATCH" };
    }
    const fields = Object.fromEntries(
      body.split("|").map(part => {
        const eq = part.indexOf("=");
        return eq < 0 ? [part, ""] : [part.slice(0, eq), part.slice(eq + 1)];
      })
    );
    if (fields.Q9U1 !== "" || fields.N !== "7" || fields.M !== "PAN" || fields.F !== "RAW") {
      return { valid: false, reason: "UNSUPPORTED_HEADER" };
    }
    const pParts = (fields.P || "").split(".").map(Number);
    const xa = Number(fields.XA);
    const z = Number(fields.Z);
    if (pParts.length !== 7 || !Number.isInteger(xa) || !Number.isInteger(z) || z < MIN_Z || z > MAX_Z) {
      return { valid: false, reason: "MALFORMED_COORDINATES" };
    }
    const built = validateAndBuildUniverse({
      gold: pParts[0],
      bronze: pParts[1],
      silvers: pParts.slice(2, 7),
      frame: xa
    });
    if (!built.valid) return { valid: false, reason: built.code };
    const expected = formatUniverseCardCode(built, z);
    if (expected !== text) return { valid: false, reason: "CANONICAL_REBUILD_MISMATCH" };
    return { valid: true, universe: built, zLevel: z };
  }

  function formatCirclesSevenInput(universe) {
    if (!universe || universe.valid !== true) return "";
    const sortedSilvers = [...universe.silvers].sort((a, b) => a - b);
    return [universe.gold, universe.bronze, ...sortedSilvers].join(", ");
  }

  const PRESETS = Object.freeze({
    MASTER_STUDIO_V2: Object.freeze({
      gold: 28,
      bronze: 13,
      silvers: Object.freeze([2, 19, 32, 38, 43]),
      frame: 22
    }),
    SINGLE_ROW_SHELL: Object.freeze({
      gold: 46,
      bronze: 43,
      silvers: Object.freeze([44, 45, 47, 48, 49]),
      frame: 45
    }),
    SINGLE_COL_SHELL: Object.freeze({
      gold: 25,
      bronze: 4,
      silvers: Object.freeze([11, 18, 32, 39, 46]),
      frame: 2
    })
  });

  const api = Object.freeze({
    N,
    MIN_Z,
    MAX_Z,
    TOTAL_Z_LEVELS,
    CENTER_CELL,
    FIB_CYCLE,
    GOLDEN_SEQUENCE_N7,
    SACRED_COLORS,
    BOARD_CELLS,
    ZERO_SHELL_CELLS,
    PAN_VECTORS_N7,
    SPIRAL_N7,
    PRESETS,
    mod,
    cellToRC,
    rcToCell,
    formatRC,
    parseCellToken,
    parseEightEntry,
    legalFrameCellsForPair,
    validateAndBuildUniverse,
    getCrystalBreath,
    evaluateCrystalSlice,
    formatUniverseCardCode,
    parseUniverseCardCode,
    formatCirclesSevenInput
  });

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else globalThis.UniverseCore = api;
})();
