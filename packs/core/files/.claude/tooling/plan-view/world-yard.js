// Loxper world: view 2, one milestone's district on a table: its objectives in rows, their tasks in the order they can
// be built, and on every task the piece it makes: a shadow until it's built and checked, then the thing itself.

import { VIEW, OUTLINE, INK, STAGE_COLOR, STAGE_LABEL, STATUS_COLOR, ROBOT_COLOR, box, hline, vline, text, textWidth, outlinedText, mix, shade } from "./world-art.js";
import { paintPiece, piecePicture } from "./build-blueprint.js";

const PAPER = "#12162a";
const DIM = "#93a1b2";
const TILE = { w: 40, h: 34 };
const LABEL_W = 132;
const STATUS_WORD = { TODO: "to do", IN_PROGRESS: "building", IN_REVIEW: "checking", QA: "ready", DONE: "done", REWORK: "mending", BLOCKED: "blocked" };

function shadowOf(s, piece, cx, cy, max, color) {
  const picture = piecePicture(piece, { max });
  const x = Math.round(cx - picture.w / 2);
  const y = Math.round(cy - picture.h / 2);
  for (let py = 0; py < picture.h; py += 1) for (let px = 0; px < picture.w; px += 1) if (picture.data[py * picture.w + px]) s.px(x + px, y + py, (px + py) % 2 ? color : shade(color, -0.25));
}

function bar(s, x, y, w, done, total, color) {
  s.rect(x, y, w, 3, "#0c0f1e");
  if (total) s.rect(x, y, Math.round((w * done) / total), 3, color);
}

// info: { demo, statuses, pieces (taskId → piece), placed (taskId → true when it stands on the build), robots, cursor, progress, t }
export function paintYardView(s, world, yardIndex, info) {
  const t = info.t ?? 0;
  s.rect(0, 0, VIEW.w, VIEW.h, PAPER);
  for (let y = 0; y < VIEW.h; y += 12) for (let x = (y / 12) % 2 ? 6 : 0; x < VIEW.w; x += 12) s.px(x, y, "#1b2140");
  const yard = world.yards[yardIndex];
  const help = "← → DISTRICT · ENTER GO THERE · 3 WALK";
  text(s, help, VIEW.w - 8 - textWidth(help, "3x5"), 6, DIM, { font: "3x5" });
  if (!yard) return void text(s, "No milestones in docs/plan yet.", 20, 40, INK);
  const color = STAGE_COLOR[yard.stage] ?? "#d6bf98";
  const p = info.progress ?? { done: 0, total: 0 };
  s.rect(0, 0, 4, 44, color);
  outlinedText(s, `${yard.milestoneId} ${yard.title}`, 12, 8, "#fff6dc", OUTLINE, { maxWidth: 260, maxLines: 1 });
  text(s, `${STAGE_LABEL[yard.stage] ?? ""}${p.total ? ` · ${p.done} of ${p.total} built and checked` : ""}`, 12, 20, color);
  bar(s, 12, 33, 160, p.done, p.total, color);
  if (info.demo) {
    const label = "DEMO: SIMULATED RUN";
    const w = textWidth(label, "3x5") + 8;
    box(s, VIEW.w - 8 - w, 16, w, 11, "#d9a13a", OUTLINE);
    text(s, label, VIEW.w - 4 - w, 19, OUTLINE, { font: "3x5" });
  }
  hline(s, 0, 43, VIEW.w, "#2a3158");
  if (yard.staked) {
    box(s, 12, 56, VIEW.w - 24, 40, "#191e38", "#d6bf98");
    text(s, "No tasks yet. This district is staked out until its tasks are planned, and its part of the build stays a drawing.", 22, 64, INK, { maxWidth: VIEW.w - 44 });
    return;
  }

  // tiles as big as fit; a big milestone gets smaller ones, a huge one plain squares
  const area = { x: 8, y: 58, w: VIEW.w - 16, h: VIEW.h - 64 };
  const waves = Math.max(1, yard.waves ?? 1);
  const rows = yard.lanes.reduce((sum, lane) => sum + Math.max(1, lane.rows), 0);
  const cw = Math.min(TILE.w + 6, Math.floor((area.w - LABEL_W) / waves));
  const ch = Math.min(TILE.h + 4, Math.floor((area.h - yard.lanes.length * 5) / Math.max(1, rows)));
  const w = Math.max(3, cw - 4);
  const h = Math.max(3, ch - 4);
  const tall = h >= 26; // the number over the piece, else beside it
  const rich = tall ? w >= 20 : w >= 36 && h >= 11;
  for (let wave = 1; wave <= waves; wave += 1) {
    if (cw < 12 && wave % 5 !== 1) continue;
    const label = wave === 1 && cw > 30 ? "FIRST" : `W${wave}`;
    text(s, label, area.x + LABEL_W + (wave - 1) * cw + Math.floor((w - textWidth(label, "3x5")) / 2), area.y - 9, DIM, { font: "3x5" });
  }

  let top = area.y;
  yard.lanes.forEach((lane, index) => {
    const laneH = Math.max(1, lane.rows) * ch + 1;
    const chosen = info.cursor === index;
    box(s, area.x, top, area.w, laneH, chosen ? "#222a50" : "#191e38", chosen ? (Math.floor(t * 3) % 2 ? "#fff1a8" : "#ffcf4d") : null);
    const lots = yard.lots.filter((lot) => lot.laneKey === lane.key);
    const done = lots.filter((lot) => ["QA", "DONE"].includes(info.statuses?.get(lot.taskId))).length;
    if (laneH >= 12) text(s, lane.id ? `${lane.id} ${lane.title}` : lane.title, area.x + 6, top + 4, INK, { maxWidth: LABEL_W - 14, maxLines: Math.max(1, Math.floor((laneH - 12) / 10)) });
    if (laneH >= 24) bar(s, area.x + 6, top + laneH - 7, 70, done, lots.length, "#4ADE80");
    if (laneH >= 9) {
      const count = `${done}/${lots.length}`;
      text(s, count, laneH >= 24 ? area.x + 81 : area.x + LABEL_W - 6 - textWidth(count, "3x5"), laneH >= 24 ? top + laneH - 8 : top + 5, DIM, { font: "3x5" });
    }
    for (const lot of lots) {
      const status = info.statuses?.get(lot.taskId) ?? "TODO";
      const tone = STATUS_COLOR[status] ?? "#93a1b2";
      const x = area.x + LABEL_W + (lot.wave - 1) * cw;
      const y = top + 2 + lot.row * ch;
      if (!rich) {
        box(s, x, y, w, h, tone, null);
        continue;
      }
      const built = status === "QA" || status === "DONE";
      box(s, x, y, w, h, mix("#0f1326", tone, built ? 0.28 : 0.12), mix("#0f1326", tone, 0.75));
      s.rect(x + 1, y + h - 3, w - 2, 2, tone);
      const piece = info.pieces?.get(lot.taskId);
      const max = tall ? Math.min(w - 8, h - 15) : h - 1;
      const cx = tall ? x + w / 2 : x + w - max / 2 - 3;
      const cy = tall ? y + 8 + (h - 12) / 2 : y + (h - 2) / 2;
      if (piece && max >= 6) {
        if (built) {
          const k = Math.min(1, max / Math.max(piece.w, piece.h, 1));
          paintPiece(s, piece, Math.round(cx - (piece.w * k) / 2), Math.round(cy - (piece.h * k) / 2), { max, primer: status !== "DONE" });
        } else shadowOf(s, piece, cx, cy, max, mix("#141a33", tone, status === "TODO" ? 0.8 : 0.5));
      }
      text(s, lot.taskId, x + 3, tall ? y + 3 : y + Math.floor((h - 6) / 2), built ? INK : mix(DIM, tone, 0.35), { font: "3x5" });
      if (info.placed?.(lot.taskId)) tick(s, x + w - (tall ? 9 : 4), y - (tall ? -3 : 1));
      (info.robots ?? []).filter((r) => r.taskId === lot.taskId).forEach((r, i) => {
        const bob = Math.floor(t * 4 + i) % 2;
        box(s, x + w - 7 - i * 7, y - 3 - bob, 7, 7, ROBOT_COLOR[r.robot] ?? "#ffffff", OUTLINE);
        s.px(x + w - 5 - i * 7, y - bob, OUTLINE);
        s.px(x + w - 3 - i * 7, y - bob, OUTLINE);
      });
    }
    top += laneH + 4;
  });
  if (rich && top < VIEW.h - 12) legend(s, yard, info, area.x + 6, Math.max(top + 4, VIEW.h - 12));
}

function tick(s, x, y) {
  for (const [dx, dy] of [[0, 2], [1, 3], [2, 4], [3, 3], [4, 2], [5, 1], [6, 0]]) {
    s.px(x + dx, y + dy, "#4ADE80");
    s.px(x + dx, y + dy + 1, "#1f7a43");
  }
}

function legend(s, yard, info, x, y) {
  const used = [...new Set(yard.lots.map((lot) => info.statuses?.get(lot.taskId) ?? "TODO"))];
  for (const status of Object.keys(STATUS_WORD).filter((k) => used.includes(k))) {
    s.rect(x, y, 5, 5, STATUS_COLOR[status] ?? DIM);
    const label = STATUS_WORD[status].toUpperCase();
    text(s, label, x + 8, y, DIM, { font: "3x5" });
    x += textWidth(label, "3x5") + 18;
  }
  if (yard.lots.some((lot) => info.placed?.(lot.taskId))) {
    tick(s, x, y - 1);
    text(s, "ON THE BUILD", x + 10, y, DIM, { font: "3x5" });
  }
}
