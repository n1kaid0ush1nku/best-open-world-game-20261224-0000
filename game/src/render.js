// Rendering Emberfall Vale: a painterly top-down valley. Terrain first,
// then everything standing on it sorted by depth, then the HUD a courier
// needs — quest, compass, minimap — and the full map on M.

import { WORLD, LANDMARKS, ROAD, ROAD_SPURS, RIVER, HOUSES, FIELDS, SHARDS } from "./world.js";
import { currentObjective } from "./quests.js";

const VIEW_W = 1280;
const VIEW_H = 720;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(22, 26, 38, ${alpha})`;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 231, 184, 0.35)";
  ctx.lineWidth = 1;
  ctx.stroke();
}

function text(ctx, value, x, y, size, color = "#fff7e6", align = "left", weight = "") {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px Georgia, serif`.trim();
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(value, x, y);
}

function drawTerrain(ctx, state, toScreen) {
  const gradient = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  gradient.addColorStop(0, "#8fbf6a");
  gradient.addColorStop(0.55, "#79a85b");
  gradient.addColorStop(1, "#5f9450");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Meadow patches, fixed in world space so the ground does not swim.
  for (let i = 0; i < 46; i++) {
    const wx = ((i * 733) % WORLD.width) + 80;
    const wy = ((i * 521) % WORLD.height) + 60;
    const p = toScreen(wx, wy);
    if (p.x < -260 || p.x > VIEW_W + 260 || p.y < -180 || p.y > VIEW_H + 180) continue;
    ctx.fillStyle = i % 2 ? "rgba(255, 240, 170, 0.10)" : "rgba(38, 92, 52, 0.12)";
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 190 + (i % 5) * 36, 82 + (i % 3) * 24, (i % 7) * 0.4, 0, 6.29);
    ctx.fill();
  }

  for (const field of FIELDS) {
    const p = toScreen(field.x, field.y);
    ctx.fillStyle = field.crop;
    roundRect(ctx, p.x, p.y, field.w, field.h, 18);
    ctx.fill();
    ctx.strokeStyle = "rgba(120, 84, 30, 0.35)";
    for (let row = 14; row < field.h; row += 22) {
      ctx.beginPath();
      ctx.moveTo(p.x + 10, p.y + row);
      ctx.lineTo(p.x + field.w - 10, p.y + row);
      ctx.stroke();
    }
  }

  // Mirror Lake
  const lake = toScreen(2520, 1180);
  const lakeGrad = ctx.createRadialGradient(lake.x - 70, lake.y - 60, 40, lake.x, lake.y, 320);
  lakeGrad.addColorStop(0, "#9fd8e8");
  lakeGrad.addColorStop(0.7, "#4d9fc4");
  lakeGrad.addColorStop(1, "#35779e");
  ctx.fillStyle = lakeGrad;
  ctx.beginPath();
  ctx.ellipse(lake.x, lake.y, 320, 215, -0.18, 0, 6.29);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.5)";
  ctx.lineWidth = 3;
  for (let i = 0; i < 5; i++) {
    const ripple = ((state.time * 26 + i * 47) % 150) + 30;
    ctx.globalAlpha = 0.35 - ripple / 600;
    ctx.beginPath();
    ctx.ellipse(lake.x - 60 + i * 34, lake.y - 30 + i * 18, ripple, ripple * 0.42, -0.18, 0, 6.29);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Rowboat
  ctx.save();
  ctx.translate(lake.x + 96, lake.y + 64);
  ctx.rotate(-0.4 + Math.sin(state.time * 0.8) * 0.05);
  ctx.fillStyle = "#8a5a33";
  ctx.beginPath();
  ctx.ellipse(0, 0, 44, 15, 0, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = "#c98a4d";
  ctx.beginPath();
  ctx.ellipse(0, -3, 36, 10, 0, 0, 6.29);
  ctx.fill();
  ctx.restore();

  // Silt River
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const [width, color] of [[118, "#c9b183"], [96, "#4d9fc4"], [58, "#79c2dc"]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    RIVER.forEach(([x, y], i) => {
      const p = toScreen(x, y);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
  }
}

function strokeRoad(ctx, points, toScreen) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const [width, color] of [[54, "#b98d55"], [42, "#e0bd82"], [30, "#ecd3a0"]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    points.forEach(([x, y], i) => {
      const p = toScreen(x, y);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
  }
}

function drawRoadsAndBridge(ctx, state, toScreen) {
  strokeRoad(ctx, ROAD, toScreen);
  for (const spur of ROAD_SPURS) strokeRoad(ctx, spur, toScreen);
  // Lantern posts along the road — the route reads at a glance.
  for (let i = 0; i < ROAD.length; i++) {
    const [x, y] = ROAD[i];
    const p = toScreen(x + 34, y - 30);
    ctx.strokeStyle = "#5a4030";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y + 26);
    ctx.lineTo(p.x, p.y - 22);
    ctx.stroke();
    const glow = ctx.createRadialGradient(p.x, p.y - 28, 2, p.x, p.y - 28, 30);
    glow.addColorStop(0, "rgba(255, 205, 110, 0.95)");
    glow.addColorStop(1, "rgba(255, 170, 60, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 28, 30, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.arc(p.x, p.y - 28, 6, 0, 6.29);
    ctx.fill();
  }
  // Bridge planks over the river crossing
  const bridge = toScreen(1760, 1420);
  ctx.save();
  ctx.translate(bridge.x, bridge.y);
  ctx.rotate(0.12);
  ctx.fillStyle = "#8a5a33";
  roundRect(ctx, -105, -34, 210, 68, 8);
  ctx.fill();
  ctx.strokeStyle = "#6e4525";
  ctx.lineWidth = 3;
  for (let x = -96; x < 100; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, -34);
    ctx.lineTo(x, 34);
    ctx.stroke();
  }
  ctx.fillStyle = "#a8743f";
  ctx.fillRect(-105, -42, 210, 9);
  ctx.fillRect(-105, 33, 210, 9);
  ctx.restore();
}

function drawHouse(ctx, x, y, roof) {
  ctx.fillStyle = "rgba(40, 50, 30, 0.25)";
  ctx.beginPath();
  ctx.ellipse(x, y + 34, 62, 16, 0, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = "#f3e3c2";
  roundRect(ctx, x - 46, y - 18, 92, 56, 6);
  ctx.fill();
  ctx.fillStyle = roof;
  ctx.beginPath();
  ctx.moveTo(x - 58, y - 14);
  ctx.lineTo(x, y - 62);
  ctx.lineTo(x + 58, y - 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.beginPath();
  ctx.moveTo(x, y - 62);
  ctx.lineTo(x + 58, y - 14);
  ctx.lineTo(x, y - 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#6e4525";
  roundRect(ctx, x - 11, y + 4, 22, 34, 8);
  ctx.fill();
  ctx.fillStyle = "#ffd98a";
  ctx.fillRect(x - 36, y - 2, 16, 16);
  ctx.fillRect(x + 20, y - 2, 16, 16);
  ctx.strokeStyle = "#6e4525";
  ctx.strokeRect(x - 36, y - 2, 16, 16);
  ctx.strokeRect(x + 20, y - 2, 16, 16);
}

function drawWindmill(ctx, x, y, time) {
  ctx.fillStyle = "rgba(40,50,30,0.25)";
  ctx.beginPath(); ctx.ellipse(x, y + 66, 70, 18, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#e8dcc0";
  ctx.beginPath();
  ctx.moveTo(x - 42, y + 66); ctx.lineTo(x - 26, y - 92); ctx.lineTo(x + 26, y - 92); ctx.lineTo(x + 42, y + 66);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#b6543f";
  ctx.beginPath();
  ctx.moveTo(x - 36, y - 88); ctx.lineTo(x, y - 128); ctx.lineTo(x + 36, y - 88);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#6e4525";
  roundRect(ctx, x - 13, y + 26, 26, 40, 10); ctx.fill();
  ctx.fillStyle = "#ffd98a";
  ctx.fillRect(x - 9, y - 44, 18, 18);
  ctx.save();
  ctx.translate(x, y - 78);
  ctx.rotate(time * 0.55);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.strokeStyle = "#7a5a38";
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -104); ctx.stroke();
    ctx.fillStyle = "rgba(250, 244, 224, 0.92)";
    ctx.beginPath();
    ctx.moveTo(4, -18); ctx.lineTo(38, -30); ctx.lineTo(38, -102); ctx.lineTo(4, -104);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = "#5a4030";
  ctx.beginPath(); ctx.arc(0, 0, 11, 0, 6.29); ctx.fill();
  ctx.restore();
}

function drawLighthouse(ctx, x, y, time, lit) {
  ctx.fillStyle = "rgba(40,50,30,0.25)";
  ctx.beginPath(); ctx.ellipse(x, y + 78, 66, 17, 0, 0, 6.29); ctx.fill();
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? "#e8e2d4" : "#c44536";
    const w = 58 - i * 6;
    ctx.fillRect(x - w / 2, y + 70 - (i + 1) * 42, w, 42);
  }
  ctx.fillStyle = "#33415c";
  roundRect(ctx, x - 30, y - 168, 60, 30, 6); ctx.fill();
  const beam = ctx.createRadialGradient(x, y - 153, 4, x, y - 153, 120);
  beam.addColorStop(0, lit ? "rgba(255,230,150,0.95)" : "rgba(255,205,110,0.55)");
  beam.addColorStop(1, "rgba(255,190,80,0)");
  ctx.fillStyle = beam;
  ctx.beginPath(); ctx.arc(x, y - 153, 120, 0, 6.29); ctx.fill();
  ctx.save();
  ctx.translate(x, y - 153);
  ctx.rotate(Math.sin(time * 0.4) * 0.5 - 0.4);
  ctx.fillStyle = "rgba(255, 224, 140, 0.20)";
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(-330, -58); ctx.lineTo(-330, 58);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = "#ffe9a8";
  ctx.beginPath(); ctx.arc(x, y - 153, 13, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#6e4525";
  roundRect(ctx, x - 12, y + 34, 24, 36, 10); ctx.fill();
}

function drawKeep(ctx, x, y) {
  ctx.fillStyle = "rgba(40,50,30,0.28)";
  ctx.beginPath(); ctx.ellipse(x, y + 72, 110, 22, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#9aa3ad";
  ctx.fillRect(x - 86, y - 58, 172, 128);
  ctx.fillStyle = "#7e8894";
  ctx.fillRect(x - 104, y - 118, 52, 188);
  ctx.fillRect(x + 52, y - 96, 52, 166);
  ctx.fillStyle = "#6b7480";
  for (let i = 0; i < 4; i++) ctx.fillRect(x - 104 + i * 14, y - 134, 10, 18);
  for (let i = 0; i < 4; i++) ctx.fillRect(x + 52 + i * 14, y - 112, 10, 18);
  for (let i = 0; i < 9; i++) ctx.fillRect(x - 86 + i * 20, y - 74, 13, 18);
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  ctx.fillRect(x - 86, y - 58, 40, 128);
  ctx.fillStyle = "#3c4654";
  ctx.beginPath();
  ctx.moveTo(x - 24, y + 70); ctx.lineTo(x - 24, y + 6);
  ctx.quadraticCurveTo(x, y - 22, x + 24, y + 6); ctx.lineTo(x + 24, y + 70);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#2e3742";
  ctx.fillRect(x - 88, y - 92, 14, 26);
  ctx.fillRect(x + 70, y - 70, 14, 26);
  ctx.fillRect(x - 8, y - 40, 16, 24);
  // Banner
  ctx.strokeStyle = "#5a4030"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x, y - 74); ctx.lineTo(x, y - 150); ctx.stroke();
  ctx.fillStyle = "#c44536";
  ctx.beginPath();
  ctx.moveTo(x, y - 150); ctx.lineTo(x + 52, y - 138); ctx.lineTo(x, y - 124);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ffd166";
  ctx.beginPath(); ctx.arc(x + 16, y - 137, 6, 0, 6.29); ctx.fill();
}

function drawShrine(ctx, x, y, time, lit) {
  ctx.fillStyle = "rgba(40,50,30,0.25)";
  ctx.beginPath(); ctx.ellipse(x, y + 54, 96, 20, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#d9c9a8";
  ctx.beginPath(); ctx.ellipse(x, y + 40, 96, 30, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = "#b39b6d"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(x, y + 40, 74, 21, 0, 0, 6.29); ctx.stroke();
  for (const dx of [-62, 62]) {
    ctx.fillStyle = "#e8dcc0";
    ctx.fillRect(x + dx - 11, y - 76, 22, 118);
    ctx.fillStyle = "#c44536";
    ctx.fillRect(x + dx - 16, y - 88, 32, 14);
  }
  ctx.fillStyle = "#a83a2c";
  ctx.beginPath();
  ctx.moveTo(x - 96, y - 84);
  ctx.quadraticCurveTo(x, y - 138, x + 96, y - 84);
  ctx.quadraticCurveTo(x, y - 104, x - 96, y - 84);
  ctx.fill();
  const flameScale = lit ? 1.5 : 0.75;
  const flicker = 1 + Math.sin(time * 9) * 0.12;
  const glow = ctx.createRadialGradient(x, y - 6, 4, x, y - 6, 110 * flameScale);
  glow.addColorStop(0, "rgba(255, 214, 120, 0.9)");
  glow.addColorStop(1, "rgba(255, 140, 50, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y - 6, 110 * flameScale, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#5a4030";
  roundRect(ctx, x - 30, y + 16, 60, 22, 8); ctx.fill();
  ctx.fillStyle = "#ff9f43";
  ctx.beginPath();
  ctx.moveTo(x, y - 44 * flameScale * flicker);
  ctx.quadraticCurveTo(x + 22 * flameScale, y - 4, x + 13, y + 18);
  ctx.quadraticCurveTo(x, y + 26, x - 13, y + 18);
  ctx.quadraticCurveTo(x - 22 * flameScale, y - 4, x, y - 44 * flameScale * flicker);
  ctx.fill();
  ctx.fillStyle = "#ffe9a8";
  ctx.beginPath();
  ctx.ellipse(x, y + 2, 9 * flameScale, 16 * flameScale * flicker, 0, 0, 6.29);
  ctx.fill();
}

function drawStable(ctx, x, y) {
  ctx.fillStyle = "rgba(40,50,30,0.25)";
  ctx.beginPath(); ctx.ellipse(x, y + 44, 92, 18, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#a8743f";
  ctx.fillRect(x - 78, y - 30, 156, 74);
  ctx.fillStyle = "#7a4a2a";
  ctx.beginPath();
  ctx.moveTo(x - 92, y - 26); ctx.lineTo(x, y - 82); ctx.lineTo(x + 92, y - 26);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#6e4525"; ctx.lineWidth = 4;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath(); ctx.moveTo(x + i * 30, y - 30); ctx.lineTo(x + i * 30, y + 44); ctx.stroke();
  }
  ctx.fillStyle = "#4a2f1c";
  roundRect(ctx, x - 26, y - 12, 52, 56, 6); ctx.fill();
  ctx.fillStyle = "#e3b959";
  ctx.beginPath(); ctx.ellipse(x + 58, y + 30, 30, 16, 0, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x - 62, y + 34, 24, 13, 0, 0, 6.29); ctx.fill();
}

function drawTree(ctx, x, y, tree, time) {
  const s = tree.size;
  const sway = Math.sin(time * 1.1 + tree.sway) * 2.2;
  ctx.fillStyle = "rgba(34, 64, 36, 0.28)";
  ctx.beginPath(); ctx.ellipse(x + 8, y + 6, 30 * s, 10 * s, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#6e4525";
  ctx.fillRect(x - 4 * s, y - 26 * s, 8 * s, 30 * s);
  if (tree.pine) {
    for (let i = 0; i < 3; i++) {
      const w = (44 - i * 10) * s;
      const top = y - (58 + i * 34) * s;
      ctx.fillStyle = ["#2f6b46", "#357a4f", "#3f8a58"][i];
      ctx.beginPath();
      ctx.moveTo(x - w / 2 + sway * i * 0.4, top + 44 * s);
      ctx.lineTo(x + sway * (i + 1) * 0.4, top);
      ctx.lineTo(x + w / 2 + sway * i * 0.4, top + 44 * s);
      ctx.closePath(); ctx.fill();
    }
  } else {
    const blobs = [[0, -62, 34], [-26, -44, 25], [26, -44, 25], [0, -38, 28]];
    for (const [dx, dy, r] of blobs) {
      ctx.fillStyle = dy === -62 ? "#4c8a4a" : "#5da055";
      ctx.beginPath(); ctx.arc(x + dx * s + sway, y + dy * s, r * s, 0, 6.29); ctx.fill();
    }
    ctx.fillStyle = "rgba(190, 230, 150, 0.30)";
    ctx.beginPath(); ctx.arc(x - 12 * s + sway, y - 72 * s, 10 * s, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#e4572e";
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(x + Math.sin(tree.sway + i * 2.4) * 26 * s, y - (40 + (i % 3) * 14) * s, 3.4 * s, 0, 6.29);
      ctx.fill();
    }
  }
}

function drawMountain(ctx, x, y, size) {
  const w = 190 * size;
  const h = 170 * size;
  ctx.fillStyle = "#7d8a99";
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y + 40); ctx.lineTo(x, y - h); ctx.lineTo(x + w / 2, y + 40);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#93a3b3";
  ctx.beginPath();
  ctx.moveTo(x, y - h); ctx.lineTo(x + w / 2, y + 40); ctx.lineTo(x + 18 * size, y + 40);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#f4f8fb";
  ctx.beginPath();
  ctx.moveTo(x - 34 * size, y - h + 58 * size);
  ctx.lineTo(x, y - h);
  ctx.lineTo(x + 34 * size, y - h + 58 * size);
  ctx.lineTo(x + 12 * size, y - h + 44 * size);
  ctx.lineTo(x - 4 * size, y - h + 62 * size);
  ctx.lineTo(x - 18 * size, y - h + 46 * size);
  ctx.closePath(); ctx.fill();
}

function drawCharacter(ctx, x, y, options) {
  const { coat, facing, walkPhase, moving, hurt, name } = options;
  const bob = moving ? Math.abs(Math.sin(walkPhase)) * 4 : Math.sin(walkPhase * 0.4) * 1.2;
  ctx.fillStyle = "rgba(30, 42, 28, 0.32)";
  ctx.beginPath(); ctx.ellipse(x, y + 4, 20, 7, 0, 0, 6.29); ctx.fill();
  const legSwing = moving ? Math.sin(walkPhase) * 10 : 0;
  ctx.strokeStyle = "#3c3a4d";
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(x - 5, y - 18 - bob); ctx.lineTo(x - 5 + legSwing, y - 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 6, y - 18 - bob); ctx.lineTo(x + 6 - legSwing, y - 2); ctx.stroke();
  // Cloak
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(x - 15, y - 16 - bob);
  ctx.quadraticCurveTo(x - 19 - facing * 6, y - 46 - bob, x, y - 52 - bob);
  ctx.quadraticCurveTo(x + 19 - facing * 4, y - 46 - bob, x + 15, y - 16 - bob);
  ctx.quadraticCurveTo(x, y - 9 - bob, x - 15, y - 16 - bob);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.beginPath(); ctx.ellipse(x - 6, y - 36 - bob, 7, 15, 0.25, 0, 6.29); ctx.fill();
  // Satchel + strap
  ctx.strokeStyle = "#5a4030"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x - 11, y - 48 - bob); ctx.lineTo(x + 13, y - 24 - bob); ctx.stroke();
  ctx.fillStyle = "#a8743f";
  roundRect(ctx, x + 6, y - 30 - bob, 17, 15, 4); ctx.fill();
  // Head, hair, scarf
  ctx.fillStyle = "#f2c79b";
  ctx.beginPath(); ctx.arc(x, y - 62 - bob, 13, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#4a2f22";
  ctx.beginPath(); ctx.arc(x - facing * 2, y - 67 - bob, 13.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x - facing * 11, y - 56 - bob, 5, 11, facing * 0.3, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#ffd166";
  roundRect(ctx, x - 12, y - 53 - bob, 24, 8, 4); ctx.fill();
  ctx.fillStyle = "#2b2118";
  ctx.beginPath(); ctx.arc(x + facing * 6, y - 62 - bob, 2.1, 0, 6.29); ctx.fill();
  if (hurt) {
    ctx.strokeStyle = "rgba(255, 90, 80, 0.85)";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y - 38 - bob, 30, 0, 6.29); ctx.stroke();
  }
  if (name) {
    ctx.font = "600 13px Georgia, serif";
    const w = ctx.measureText(name).width + 16;
    panel(ctx, x - w / 2, y - 104 - bob, w, 22, 0.55);
    text(ctx, name, x, y - 89 - bob, 13, "#fff7e6", "center", "600");
  }
}

function drawHorse(ctx, x, y, horse, rider) {
  const gallop = Math.sin(horse.walkPhase) * (rider ? 5 : 1);
  ctx.fillStyle = "rgba(30,42,28,0.3)";
  ctx.beginPath(); ctx.ellipse(x, y + 8, 52, 13, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = "#6e4525";
  ctx.lineWidth = 8;
  ctx.lineCap = "round";
  for (const [dx, phase] of [[-30, 0], [-16, 3.1], [24, 3.1], [38, 0]]) {
    ctx.beginPath();
    ctx.moveTo(x + dx * horse.facing, y - 26);
    ctx.lineTo(x + (dx + Math.sin(horse.walkPhase + phase) * 12) * horse.facing, y + 4);
    ctx.stroke();
  }
  ctx.fillStyle = "#9c6642";
  ctx.beginPath(); ctx.ellipse(x, y - 40 + gallop * 0.4, 52, 25, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#b57a4e";
  ctx.beginPath(); ctx.ellipse(x - 8 * horse.facing, y - 48 + gallop * 0.4, 38, 17, 0, 0, 6.29); ctx.fill();
  // Neck and head
  ctx.strokeStyle = "#9c6642"; ctx.lineWidth = 24;
  ctx.beginPath();
  ctx.moveTo(x + 38 * horse.facing, y - 48);
  ctx.lineTo(x + 66 * horse.facing, y - 78 + gallop * 0.4);
  ctx.stroke();
  ctx.fillStyle = "#a8743f";
  ctx.save();
  ctx.translate(x + 74 * horse.facing, y - 78 + gallop * 0.4);
  ctx.rotate(horse.facing * 0.5);
  ctx.beginPath(); ctx.ellipse(0, 0, 20, 10, 0, 0, 6.29); ctx.fill();
  ctx.restore();
  ctx.fillStyle = "#2b2118";
  ctx.beginPath(); ctx.arc(x + 72 * horse.facing, y - 84 + gallop * 0.4, 2.6, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#7a4a2a";
  ctx.beginPath();
  ctx.moveTo(x + 58 * horse.facing, y - 92 + gallop * 0.4);
  ctx.lineTo(x + 64 * horse.facing, y - 108 + gallop * 0.4);
  ctx.lineTo(x + 70 * horse.facing, y - 90 + gallop * 0.4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#4a2f22";
  ctx.beginPath();
  ctx.ellipse(x + 44 * horse.facing, y - 66, 7, 24, horse.facing * 0.55, 0, 6.29);
  ctx.fill();
  // Tail
  ctx.strokeStyle = "#4a2f22"; ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(x - 50 * horse.facing, y - 50);
  ctx.quadraticCurveTo(x - 72 * horse.facing, y - 30 + gallop, x - 64 * horse.facing, y + 2);
  ctx.stroke();
  // Saddle blanket
  ctx.fillStyle = "#c44536";
  roundRect(ctx, x - 24, y - 66 + gallop * 0.4, 48, 22, 7); ctx.fill();
  ctx.fillStyle = "#ffd166";
  ctx.fillRect(x - 24, y - 50 + gallop * 0.4, 48, 5);
  if (rider) {
    drawCharacter(ctx, x, y - 52 + gallop * 0.4, rider);
  }
}

function drawSlime(ctx, x, y, slime, time) {
  const squash = 1 + Math.sin(time * 6 + slime.phase) * 0.13;
  ctx.fillStyle = "rgba(30,42,28,0.26)";
  ctx.beginPath(); ctx.ellipse(x, y + 4, 26, 8, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = "rgba(96, 200, 120, 0.88)";
  ctx.beginPath();
  ctx.ellipse(x, y - 16 * squash, 27 / squash, 24 * squash, 0, Math.PI, 0);
  ctx.quadraticCurveTo(x + 27 / squash, y + 2, x, y + 3);
  ctx.quadraticCurveTo(x - 27 / squash, y + 2, x - 27 / squash, y - 16 * squash);
  ctx.fill();
  ctx.fillStyle = "rgba(220,255,225,0.75)";
  ctx.beginPath(); ctx.ellipse(x - 10, y - 30 * squash, 8, 5, -0.5, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#17351f";
  ctx.beginPath(); ctx.arc(x - 8, y - 18 * squash, 3, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 8, y - 18 * squash, 3, 0, 6.29); ctx.fill();
  ctx.strokeStyle = "#17351f"; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(x, y - 9 * squash, 7, 0.25, Math.PI - 0.25); ctx.stroke();
  if (slime.health < 2) {
    ctx.fillStyle = "rgba(22,26,38,0.6)";
    roundRect(ctx, x - 18, y - 52 * squash, 36, 6, 3); ctx.fill();
    ctx.fillStyle = "#8ee08a";
    roundRect(ctx, x - 17, y - 51 * squash, 17, 4, 2); ctx.fill();
  }
}

function drawShard(ctx, x, y, time, taken) {
  if (taken) return;
  const bob = Math.sin(time * 2.4 + x) * 7;
  const glow = ctx.createRadialGradient(x, y - 34 + bob, 3, x, y - 34 + bob, 84);
  glow.addColorStop(0, "rgba(255, 196, 90, 0.95)");
  glow.addColorStop(1, "rgba(255, 130, 40, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y - 34 + bob, 84, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#5a4030";
  ctx.beginPath(); ctx.ellipse(x, y + 8, 30, 10, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#ff9f43";
  ctx.beginPath();
  ctx.moveTo(x, y - 78 + bob);
  ctx.lineTo(x + 19, y - 34 + bob);
  ctx.lineTo(x + 8, y - 4 + bob);
  ctx.lineTo(x - 8, y - 4 + bob);
  ctx.lineTo(x - 19, y - 34 + bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ffe9a8";
  ctx.beginPath();
  ctx.moveTo(x, y - 78 + bob);
  ctx.lineTo(x + 9, y - 34 + bob);
  ctx.lineTo(x, y - 12 + bob);
  ctx.lineTo(x - 9, y - 34 + bob);
  ctx.closePath(); ctx.fill();
}

function drawWorldObjects(ctx, state, toScreen) {
  const { scatter, collectibles, quest } = state;
  const drawables = [];
  const push = (y, draw) => drawables.push({ y, draw });

  for (const mountain of scatter.mountains) {
    const p = toScreen(mountain.x, mountain.y);
    if (p.x > -240 && p.x < VIEW_W + 240 && p.y > -320 && p.y < VIEW_H + 120) {
      push(mountain.y - 400, () => drawMountain(ctx, p.x, p.y, mountain.size));
    }
  }
  for (const [hx, hy, roof] of HOUSES) {
    const p = toScreen(hx, hy);
    push(hy, () => drawHouse(ctx, p.x, p.y, roof));
  }
  // Market stalls in the village square
  for (const [sx, sy, color] of [[600, 1660, "#c44536"], [690, 1690, "#3f7d8c"], [545, 1745, "#c98a2d"]]) {
    const p = toScreen(sx, sy);
    push(sy, () => {
      ctx.fillStyle = "#8a5a33";
      ctx.fillRect(p.x - 34, p.y - 8, 68, 30);
      ctx.fillStyle = color;
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i % 2 ? "#f6ead2" : color;
        ctx.beginPath();
        ctx.moveTo(p.x - 42 + i * 21, p.y - 10);
        ctx.lineTo(p.x - 32 + i * 21, p.y - 40);
        ctx.lineTo(p.x - 11 + i * 21, p.y - 40);
        ctx.lineTo(p.x - 21 + i * 21, p.y - 10);
        ctx.fill();
      }
      ctx.fillStyle = "#e4572e";
      for (let i = 0; i < 6; i++) {
        ctx.beginPath(); ctx.arc(p.x - 24 + i * 10, p.y + 2, 5, 0, 6.29); ctx.fill();
      }
    });
  }
  const windmill = toScreen(1180, 980);
  push(980, () => drawWindmill(ctx, windmill.x, windmill.y, state.time));
  const lighthouse = toScreen(2920, 620);
  push(620, () => drawLighthouse(ctx, lighthouse.x, lighthouse.y, state.time, quest.shardsHeld.includes("lighthouse-shard")));
  const keep = toScreen(760, 420);
  push(420, () => drawKeep(ctx, keep.x, keep.y));
  const shrine = toScreen(2380, 1960);
  push(1960, () => drawShrine(ctx, shrine.x, shrine.y, state.time, quest.stage === "done"));
  const stable = toScreen(880, 1840);
  push(1840, () => drawStable(ctx, stable.x, stable.y));

  for (const tree of scatter.trees) {
    const p = toScreen(tree.x, tree.y);
    if (p.x < -90 || p.x > VIEW_W + 90 || p.y < -150 || p.y > VIEW_H + 70) continue;
    push(tree.y, () => drawTree(ctx, p.x, p.y, tree, state.time));
  }
  for (const rock of scatter.rocks) {
    const p = toScreen(rock.x, rock.y);
    if (p.x < -60 || p.x > VIEW_W + 60 || p.y < -60 || p.y > VIEW_H + 60) continue;
    push(rock.y, () => {
      ctx.fillStyle = "#8d99a6";
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 22 * rock.size, 14 * rock.size, 0.2, 0, 6.29);
      ctx.fill();
      ctx.fillStyle = "#aeb9c4";
      ctx.beginPath();
      ctx.ellipse(p.x - 6 * rock.size, p.y - 6 * rock.size, 12 * rock.size, 7 * rock.size, 0.2, 0, 6.29);
      ctx.fill();
    });
  }
  for (const herb of collectibles.herbs) {
    if (herb.taken) continue;
    const p = toScreen(herb.x, herb.y);
    if (p.x < -40 || p.x > VIEW_W + 40 || p.y < -40 || p.y > VIEW_H + 40) continue;
    push(herb.y, () => {
      ctx.strokeStyle = "#2f7a4d"; ctx.lineWidth = 3; ctx.lineCap = "round";
      for (const lean of [-9, 0, 9]) {
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.quadraticCurveTo(p.x + lean, p.y - 16, p.x + lean * 1.6, p.y - 27); ctx.stroke();
      }
      ctx.fillStyle = "#b8f0c0";
      ctx.beginPath(); ctx.arc(p.x, p.y - 29, 5, 0, 6.29); ctx.fill();
    });
  }
  for (const coin of collectibles.coins) {
    if (coin.taken) continue;
    const p = toScreen(coin.x, coin.y);
    if (p.x < -40 || p.x > VIEW_W + 40 || p.y < -40 || p.y > VIEW_H + 40) continue;
    push(coin.y, () => {
      const spin = Math.abs(Math.cos(state.time * 3 + coin.x)) * 0.7 + 0.3;
      ctx.fillStyle = "#ffd166";
      ctx.beginPath(); ctx.ellipse(p.x, p.y - 12 + Math.sin(state.time * 2.6 + coin.x) * 3, 10 * spin, 12, 0, 0, 6.29); ctx.fill();
      ctx.strokeStyle = "#c98a2d"; ctx.lineWidth = 2; ctx.stroke();
      text(ctx, "✦", p.x, p.y - 7 + Math.sin(state.time * 2.6 + coin.x) * 3, 11, "#8a5a13", "center", "700");
    });
  }
  for (const shard of SHARDS) {
    const p = toScreen(shard.x, shard.y);
    push(shard.y, () => drawShard(ctx, p.x, p.y, state.time, quest.shardsHeld.includes(shard.id)));
  }
  for (const villager of state.villagers) {
    const p = toScreen(villager.x, villager.y);
    push(villager.y, () => drawCharacter(ctx, p.x, p.y, {
      coat: villager.coat, facing: Math.sin(state.time * 0.24 + villager.phase) > 0 ? 1 : -1,
      walkPhase: state.time * 5 + villager.phase, moving: true, name: villager.name.split(" ")[0],
    }));
  }
  for (const slime of state.slimes) {
    if (!slime.alive) continue;
    const p = toScreen(slime.x, slime.y);
    push(slime.y, () => drawSlime(ctx, p.x, p.y, slime, state.time));
  }
  const horseP = toScreen(state.horse.x, state.horse.y);
  const playerP = toScreen(state.player.x, state.player.y);
  if (state.player.mounted) {
    push(state.player.y, () => drawHorse(ctx, horseP.x, horseP.y, state.horse, {
      coat: "#c44536", facing: state.player.facing, walkPhase: state.player.walkPhase,
      moving: state.playerMoving, hurt: state.time - state.player.hurtAt < 0.5, name: "Wren",
    }));
  } else {
    push(state.horse.y, () => drawHorse(ctx, horseP.x, horseP.y, state.horse, null));
    push(state.player.y, () => drawCharacter(ctx, playerP.x, playerP.y, {
      coat: "#c44536", facing: state.player.facing, walkPhase: state.player.walkPhase,
      moving: state.playerMoving, hurt: state.time - state.player.hurtAt < 0.5, name: "Wren",
    }));
  }

  drawables.sort((a, b) => a.y - b.y);
  for (const item of drawables) item.draw();

  // Satchel swing arc
  const swingAge = state.time - state.player.swingAt;
  if (swingAge >= 0 && swingAge < 0.28 && !state.player.mounted) {
    ctx.strokeStyle = `rgba(255, 240, 200, ${0.85 - swingAge * 2.6})`;
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    const base = Math.atan2(state.aim.y - state.player.y, state.aim.x - state.player.x);
    ctx.beginPath();
    ctx.arc(playerP.x, playerP.y - 34, 74, base - 0.9 + swingAge * 5.4, base - 0.15 + swingAge * 5.4);
    ctx.stroke();
  }
}

function drawScatterGround(ctx, state, toScreen) {
  for (const flower of state.scatter.flowers) {
    const p = toScreen(flower.x, flower.y);
    if (p.x < -12 || p.x > VIEW_W + 12 || p.y < -12 || p.y > VIEW_H + 12) continue;
    ctx.fillStyle = flower.hue;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(i * 1.57) * 3.4, p.y + Math.sin(i * 1.57) * 3.4, 2.8, 0, 6.29);
      ctx.fill();
    }
    ctx.fillStyle = "#fff3b0";
    ctx.beginPath(); ctx.arc(p.x, p.y, 2, 0, 6.29); ctx.fill();
  }
  ctx.strokeStyle = "rgba(46, 110, 58, 0.55)";
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  for (const tuft of state.scatter.grassTufts) {
    const p = toScreen(tuft.x, tuft.y);
    if (p.x < -12 || p.x > VIEW_W + 12 || p.y < -12 || p.y > VIEW_H + 12) continue;
    const sway = Math.sin(state.time * 1.6 + tuft.lean) * 2;
    ctx.beginPath();
    ctx.moveTo(p.x - 4, p.y); ctx.lineTo(p.x - 6 + sway, p.y - 11);
    ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + sway, p.y - 14);
    ctx.moveTo(p.x + 4, p.y); ctx.lineTo(p.x + 6 + sway, p.y - 11);
    ctx.stroke();
  }
}

function dayTint(state) {
  // A slow day: golden morning, bright noon, amber dusk, lantern night.
  const cycle = (state.time % 240) / 240;
  if (state.shot) return state.shot === "summit" ? 0.16 : 0.05;
  if (cycle < 0.42) return 0.04;
  if (cycle < 0.58) return 0.04 + (cycle - 0.42) * 1.5;
  if (cycle < 0.82) return 0.28;
  return Math.max(0.04, 0.28 - (cycle - 0.82) * 1.4);
}

function drawHud(ctx, state) {
  const { player, quest } = state;
  const objective = currentObjective(quest);

  // Title + quest tracker
  panel(ctx, 18, 16, 452, 104);
  text(ctx, "✦ EMBERFALL VALE", 36, 44, 21, "#ffd98a", "left", "700");
  text(ctx, objective.title, 36, 72, 17, "#fff7e6", "left", "600");
  text(ctx, objective.detail, 36, 96, 12, "rgba(255,247,230,0.82)");
  if (objective.target) {
    const dist = Math.round(Math.hypot(objective.target.x - player.x, objective.target.y - player.y) / 10);
    const angle = Math.atan2(objective.target.y - player.y, objective.target.x - player.x);
    ctx.save();
    ctx.translate(432, 66);
    ctx.rotate(angle);
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.moveTo(15, 0); ctx.lineTo(-9, -8); ctx.lineTo(-4, 0); ctx.lineTo(-9, 8);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    text(ctx, `${dist}m`, 432, 102, 13, "#ffd98a", "center", "700");
  }

  // Hearts, stamina, satchel
  panel(ctx, 18, 132, 300, 66);
  for (let i = 0; i < player.maxHealth; i++) {
    text(ctx, i < player.health ? "♥" : "♡", 38 + i * 27, 162, 24, i < player.health ? "#ff6b6b" : "rgba(255,255,255,0.4)");
  }
  text(ctx, `◎ ${player.coins}   ❀ ${player.herbs}   ✦ ${quest.shardsHeld.length}/3`, 196, 160, 16, "#ffe9a8", "left", "700");
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  roundRect(ctx, 36, 174, 262, 10, 5); ctx.fill();
  ctx.fillStyle = player.mounted ? "#ffb35c" : "#8ee08a";
  roundRect(ctx, 36, 174, 262 * Math.max(0, Math.min(1, player.stamina)), 10, 5); ctx.fill();
  text(ctx, player.mounted ? "riding Biscuit" : "stamina", 36, 196, 11, "rgba(255,247,230,0.75)");

  // Compass
  panel(ctx, VIEW_W / 2 - 150, 16, 300, 38, 0.55);
  const heading = state.playerMoving ? Math.atan2(player.vy, player.vx) : -Math.PI / 2;
  for (const [label, angle] of [["N", -Math.PI / 2], ["E", 0], ["S", Math.PI / 2], ["W", Math.PI]]) {
    let delta = angle - heading;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    const x = VIEW_W / 2 + delta * 82;
    if (x > VIEW_W / 2 - 138 && x < VIEW_W / 2 + 138) {
      text(ctx, label, x, 42, 16, label === "N" ? "#ffd166" : "#fff7e6", "center", "700");
    }
  }
  ctx.fillStyle = "#ffd166";
  ctx.beginPath();
  ctx.moveTo(VIEW_W / 2, 58); ctx.lineTo(VIEW_W / 2 - 6, 48); ctx.lineTo(VIEW_W / 2 + 6, 48);
  ctx.closePath(); ctx.fill();

  drawMinimap(ctx, state);

  // Controls strip
  panel(ctx, 18, VIEW_H - 52, 760, 36, 0.55);
  text(ctx, "WASD move · Shift sprint · Mouse aim + Click swing · E interact · F horse · M map · R rest at shrine", 34, VIEW_H - 29, 14.5, "rgba(255,247,230,0.92)");

  // Discovery / dialogue toast
  if (state.toast && state.time < state.toast.until) {
    const w = Math.min(860, 60 + state.toast.text.length * 8.4);
    panel(ctx, VIEW_W / 2 - w / 2, VIEW_H - 122, w, 52, 0.82);
    if (state.toast.title) text(ctx, state.toast.title, VIEW_W / 2, VIEW_H - 96, 15, "#ffd98a", "center", "700");
    text(ctx, state.toast.text, VIEW_W / 2, VIEW_H - (state.toast.title ? 76 : 90), 16, "#fff7e6", "center");
  }
  if (state.interactable && state.started) {
    const label = state.interactable.label;
    ctx.font = "600 16px Georgia, serif";
    const w = ctx.measureText(label).width + 36;
    panel(ctx, VIEW_W / 2 - w / 2, VIEW_H - 176, w, 38, 0.8);
    text(ctx, label, VIEW_W / 2, VIEW_H - 151, 16, "#ffe9a8", "center", "600");
  }
}

function mapPoint(x, y, box) {
  return {
    x: box.x + (x / WORLD.width) * box.w,
    y: box.y + (y / WORLD.height) * box.h,
  };
}

function drawMapContents(ctx, state, box, detailed) {
  ctx.fillStyle = "#a8c686";
  roundRect(ctx, box.x, box.y, box.w, box.h, 12);
  ctx.fill();
  ctx.save();
  roundRect(ctx, box.x, box.y, box.w, box.h, 12);
  ctx.clip();
  // Lake + river
  const lake = mapPoint(2520, 1180, box);
  ctx.fillStyle = "#5aa7c9";
  ctx.beginPath();
  ctx.ellipse(lake.x, lake.y, box.w * 0.094, box.h * 0.086, -0.18, 0, 6.29);
  ctx.fill();
  ctx.strokeStyle = "#5aa7c9";
  ctx.lineWidth = Math.max(3, box.w * 0.016);
  ctx.lineCap = "round";
  ctx.beginPath();
  RIVER.forEach(([x, y], i) => {
    const p = mapPoint(x, y, box);
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();
  // Roads
  for (const points of [ROAD, ...ROAD_SPURS]) {
    ctx.strokeStyle = "#e8cf9a";
    ctx.lineWidth = Math.max(2.4, box.w * 0.008);
    ctx.beginPath();
    points.forEach(([x, y], i) => {
      const p = mapPoint(x, y, box);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
  }
  // Forest shading
  ctx.fillStyle = "rgba(52, 110, 62, 0.22)";
  for (let i = 0; i < 26; i++) {
    const p = mapPoint(2100 + ((i * 331) % 1150), 260 + ((i * 467) % 1900), box);
    ctx.beginPath(); ctx.arc(p.x, p.y, box.w * 0.013, 0, 6.29); ctx.fill();
  }
  ctx.restore();

  const objective = currentObjective(state.quest);
  for (const place of LANDMARKS) {
    const p = mapPoint(place.x, place.y, box);
    const known = state.quest.discovered.has(place.id) || detailed;
    ctx.fillStyle = known ? "#fff7e6" : "rgba(255,247,230,0.45)";
    ctx.beginPath(); ctx.arc(p.x, p.y, detailed ? 9 : 5, 0, 6.29); ctx.fill();
    ctx.strokeStyle = "#7a4a2a"; ctx.lineWidth = 1.6; ctx.stroke();
    text(ctx, known ? place.icon : "?", p.x, p.y + (detailed ? 5 : 4), detailed ? 13 : 9, "#5a4030", "center", "700");
    if (detailed && known) {
      ctx.font = "700 14.5px Georgia, serif";
      ctx.textAlign = "center";
      ctx.strokeStyle = "rgba(240, 248, 220, 0.9)";
      ctx.lineWidth = 4;
      ctx.strokeText(place.name, p.x, p.y - 17);
      text(ctx, place.name, p.x, p.y - 17, 14.5, "#2e3a24", "center", "700");
    }
  }
  for (const shard of SHARDS) {
    if (state.quest.shardsHeld.includes(shard.id)) continue;
    const p = mapPoint(shard.x, shard.y, box);
    const pulse = 1 + Math.sin(state.time * 4) * 0.25;
    ctx.fillStyle = "#ff9f43";
    ctx.beginPath(); ctx.arc(p.x, p.y, (detailed ? 8 : 5) * pulse, 0, 6.29); ctx.fill();
    text(ctx, "✦", p.x, p.y + 4, detailed ? 12 : 9, "#fff7e6", "center", "700");
  }
  if (objective.target) {
    const p = mapPoint(objective.target.x, objective.target.y, box);
    ctx.strokeStyle = "#ffd166";
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(p.x, p.y, (detailed ? 20 : 12) + Math.sin(state.time * 4) * 3, 0, 6.29); ctx.stroke();
  }
  const me = mapPoint(state.player.x, state.player.y, box);
  ctx.fillStyle = "#c44536";
  ctx.beginPath(); ctx.arc(me.x, me.y, detailed ? 9 : 6, 0, 6.29); ctx.fill();
  ctx.strokeStyle = "#fff7e6"; ctx.lineWidth = 2.4; ctx.stroke();
  text(ctx, "Wren", me.x, me.y - (detailed ? 16 : 11), detailed ? 14 : 11, "#7a2418", "center", "700");
}

function drawMinimap(ctx, state) {
  const box = { x: VIEW_W - 262, y: 16, w: 244, h: 180 };
  panel(ctx, box.x - 8, box.y - 8, box.w + 16, box.h + 42, 0.66);
  drawMapContents(ctx, state, box, false);
  text(ctx, "EMBERFALL VALE · M for map", box.x + box.w / 2, box.y + box.h + 26, 12.5, "#ffd98a", "center", "700");
}

function drawFullMap(ctx, state) {
  ctx.fillStyle = "rgba(12, 16, 26, 0.72)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 90, 36, VIEW_W - 180, VIEW_H - 72, 0.94);
  text(ctx, "✦  Map of Emberfall Vale", VIEW_W / 2, 82, 30, "#ffd98a", "center", "700");
  text(ctx, "The lantern road links every named place. Gold rings mark your errand; ✦ marks a dark ember.", VIEW_W / 2, 110, 15.5, "rgba(255,247,230,0.85)", "center");
  const box = { x: 150, y: 130, w: VIEW_W - 300, h: 452 };
  drawMapContents(ctx, state, box, true);
  const objective = currentObjective(state.quest);
  text(ctx, `Errand: ${objective.title}`, VIEW_W / 2, 622, 18, "#ffe9a8", "center", "700");
  text(ctx, `Places discovered ${state.quest.discovered.size}/${LANDMARKS.length} · Coins ${state.player.coins} · Herbs ${state.player.herbs} · Press M to return to the road`, VIEW_W / 2, 652, 15, "rgba(255,247,230,0.88)", "center");
}

function drawTitle(ctx, state) {
  const shade = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  shade.addColorStop(0, "rgba(16, 22, 38, 0.30)");
  shade.addColorStop(0.62, "rgba(16, 22, 38, 0.08)");
  shade.addColorStop(1, "rgba(16, 22, 38, 0.62)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, "✦", VIEW_W / 2, 118, 34, "#ffd166", "center");
  text(ctx, "EMBERFALL VALE", VIEW_W / 2, 182, 68, "#fff7e6", "center", "700");
  text(ctx, "an open-world errand across one lantern-lit valley", VIEW_W / 2, 220, 21, "#ffe9a8", "center");
  panel(ctx, VIEW_W / 2 - 330, 452, 660, 150, 0.78);
  text(ctx, "You are Wren the Courier. The storm scattered three shrine embers —", VIEW_W / 2, 492, 18, "#fff7e6", "center");
  text(ctx, "to the windmill, the ruined keep and the lighthouse. Cross the vale", VIEW_W / 2, 520, 18, "#fff7e6", "center");
  text(ctx, "on foot or on Biscuit the horse, and relight the Shrine of First Embers.", VIEW_W / 2, 548, 18, "#fff7e6", "center");
  const pulse = 0.75 + Math.sin(state.time * 3.4) * 0.25;
  ctx.globalAlpha = pulse;
  text(ctx, "Press Enter or click to begin the errand", VIEW_W / 2, 640, 20, "#ffd166", "center", "700");
  ctx.globalAlpha = 1;
}

function drawVictory(ctx, state) {
  if (state.quest.stage !== "done" || state.quest.finishedAt === null) return;
  const age = state.time - state.quest.finishedAt;
  if (age > 14 && !state.shot) return;
  panel(ctx, VIEW_W / 2 - 360, 548, 720, 118, 0.86);
  text(ctx, "✦ The Shrine of First Embers is lit ✦", VIEW_W / 2, 596, 30, "#ffd98a", "center", "700");
  const minutes = Math.floor((state.quest.finishedAt - state.quest.startedAt) / 60);
  const seconds = Math.floor((state.quest.finishedAt - state.quest.startedAt) % 60);
  text(ctx, `Errand complete in ${minutes}:${String(seconds).padStart(2, "0")} · ${state.quest.discovered.size}/${LANDMARKS.length} places found · ${state.player.coins} coins · ${state.player.herbs} herbs`, VIEW_W / 2, 630, 16.5, "#fff7e6", "center");
  text(ctx, "The valley stays open — keep roaming, or press Enter for a new errand.", VIEW_W / 2, 654, 15, "rgba(255,247,230,0.85)", "center");
}

export function drawGame(ctx, state) {
  const toScreen = (x, y) => ({ x: x - state.camera.x, y: y - state.camera.y });
  drawTerrain(ctx, state, toScreen);
  drawRoadsAndBridge(ctx, state, toScreen);
  drawScatterGround(ctx, state, toScreen);
  drawWorldObjects(ctx, state, toScreen);

  // Drifting cloud shadows
  ctx.fillStyle = "rgba(30, 48, 66, 0.10)";
  for (let i = 0; i < 4; i++) {
    const cx = ((state.time * (14 + i * 5) + i * 420) % (VIEW_W + 520)) - 260;
    const cy = 90 + i * 165 + Math.sin(state.time * 0.3 + i) * 22;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 230, 62, -0.12, 0, 6.29);
    ctx.fill();
  }

  // Warm day tint + vignette
  const tint = dayTint(state);
  if (tint > 0.01) {
    ctx.fillStyle = `rgba(38, 42, 92, ${tint})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = `rgba(255, 150, 70, ${tint * 0.35})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  const vignette = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.95);
  vignette.addColorStop(0, "rgba(10,14,24,0)");
  vignette.addColorStop(1, "rgba(10,14,24,0.30)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  if (state.started && !state.showMap) drawHud(ctx, state);
  else if (!state.showMap) drawMinimap(ctx, state);
  drawVictory(ctx, state);
  if (!state.started) drawTitle(ctx, state);
  if (state.showMap) drawFullMap(ctx, state);
}
