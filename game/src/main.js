// Emberfall Vale — main loop. Wren crosses a hand-placed valley to recover
// three shrine embers: on foot, on horseback, by lantern road or cross-country.

import { WORLD, HOUSES, buildScatter, buildCollectibles, distance } from "./world.js";
import { createPlayer, createHorse, createVillagers, createSlimes, updateVillagers, updateSlimes, swingAtSlimes, clamp } from "./entities.js";
import { createQuestState, tryTakeShard, tryDeliver, checkDiscoveries, nearestInteractable } from "./quests.js";
import { createInput } from "./input.js";
import { createAudio } from "./audio.js";
import { drawGame } from "./render.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
if (!ctx) document.getElementById("fallback").hidden = false;

const params = new URLSearchParams(location.search);
const shot = params.get("shot");

function freshState() {
  return {
    player: createPlayer(),
    horse: createHorse(),
    villagers: createVillagers(),
    slimes: createSlimes(),
    quest: createQuestState(),
    scatter: buildScatter(),
    collectibles: buildCollectibles(),
    camera: { x: 0, y: 0 },
    aim: { x: 700, y: 1600 },
    time: 0,
    started: false,
    showMap: false,
    toast: null,
    interactable: null,
    playerMoving: false,
    shot,
  };
}

let state = freshState();
const input = createInput(canvas);
const audio = createAudio();

function toast(title, textValue, seconds = 4.5) {
  state.toast = { title, text: textValue, until: state.time + seconds };
}

function placeCamera() {
  state.camera.x = clamp(state.player.x - canvas.width / 2, 0, WORLD.width - canvas.width);
  state.camera.y = clamp(state.player.y - canvas.height / 2, 0, WORLD.height - canvas.height);
}

// Screenshot stagings: real game states, posed at named places so the
// cover and gallery show the map, the road, the horse and the shrine.
function stageShot(name) {
  state.time = 14.25;
  if (name === "cover") {
    state.player.x = 640; state.player.y = 1630;
    state.horse.x = 850; state.horse.y = 1790;
    state.horse.facing = -1;
    state.started = false;
  } else if (name === "map") {
    state.player.x = 1760; state.player.y = 1420;
    state.horse.x = 1680; state.horse.y = 1500;
    state.quest.shardsHeld = ["windmill-shard"];
    state.quest.discovered = new Set(["village", "windmill", "bridge", "stable", "castle"]);
    state.started = true;
    state.showMap = true;
  } else if (name === "road") {
    state.player.x = 1740; state.player.y = 1400;
    state.horse.x = 1740; state.horse.y = 1400;
    state.player.mounted = true;
    state.player.facing = 1;
    state.horse.facing = 1;
    state.player.walkPhase = 2.2;
    state.horse.walkPhase = 2.2;
    state.playerMoving = true;
    state.player.vx = 300; state.player.vy = 60;
    state.quest.shardsHeld = ["windmill-shard", "keep-shard"];
    state.quest.discovered = new Set(["village", "windmill", "bridge", "stable", "castle"]);
    state.started = true;
    toast("Discovered Troll-free Bridge", "The lantern road crosses the Silt River here — one ember still burns dark at the lighthouse.", 99);
  } else if (name === "shrine") {
    state.player.x = 2300; state.player.y = 2060;
    state.horse.x = 2180; state.horse.y = 2120;
    state.quest.shardsHeld = ["windmill-shard", "keep-shard", "lighthouse-shard"];
    state.quest.stage = "done";
    state.quest.startedAt = -754;
    state.quest.finishedAt = 14.25;
    state.quest.discovered = new Set(["village", "windmill", "bridge", "stable", "castle", "lighthouse", "lake", "shrine"]);
    state.player.coins = 9;
    state.player.herbs = 6;
    state.started = true;
  } else {
    state.started = true;
  }
  updateVillagers(state.villagers, state.time);
  placeCamera();
  state.interactable = nearestInteractable(state.quest, state.player, state.horse, state.villagers);
  drawGame(ctx, state);
}

function beginErrand() {
  state.started = true;
  state.quest.startedAt = state.time;
  audio.unlock();
  toast("The errand", "Recover the embers at the windmill, the keep and the lighthouse. M opens your map.", 6);
}

function restart() {
  const keepShot = state.shot;
  state = freshState();
  state.shot = keepShot;
  beginErrand();
}

function inDeepWater(x, y) {
  const lakeDist = Math.hypot((x - 2520) / 320, (y - 1180) / 215);
  if (lakeDist < 0.92) return true;
  // River band, except on the bridge deck
  const riverX = 1650 + Math.sin(y / 420) * 90;
  if (Math.abs(x - riverX) < 52 && Math.hypot(x - 1760, y - 1420) > 130) return true;
  return false;
}

function resolveCollisions(player) {
  player.x = clamp(player.x, 46, WORLD.width - 46);
  player.y = clamp(player.y, 70, WORLD.height - 40);
  for (const [hx, hy] of HOUSES) {
    const dx = player.x - hx;
    const dy = player.y - (hy + 8);
    const dist = Math.hypot(dx, dy);
    if (dist > 0 && dist < 58) {
      player.x = hx + (dx / dist) * 58;
      player.y = hy + 8 + (dy / dist) * 58;
    }
  }
}

function interact() {
  const action = state.interactable;
  if (!action) return;
  if (action.kind === "mount") {
    state.player.mounted = true;
    toast(state.horse.name, "Hold Shift to gallop. F dismounts — Biscuit waits where you leave her.", 3.5);
    audio.discover();
  } else if (action.kind === "dismount") {
    state.player.mounted = false;
    state.horse.x = state.player.x - state.player.facing * 30;
    state.horse.y = state.player.y + 16;
  } else if (action.kind === "shard") {
    const shard = tryTakeShard(state.quest, state.player);
    if (shard) {
      audio.shard();
      toast(shard.name, state.quest.stage === "deliver"
        ? "All three embers recovered. Carry them south-east to the Shrine of First Embers."
        : `${state.quest.shardsHeld.length} of 3 embers hum in your satchel. Check the map for the next dark place.`, 5.5);
    }
  } else if (action.kind === "deliver") {
    if (tryDeliver(state.quest, state.player, state.time)) {
      audio.fanfare();
      toast("The shrine is lit", "Lanterns answer along the road, village to lighthouse. The vale is yours to roam.", 7);
    }
  } else if (action.kind === "talk") {
    toast(action.villager.name, `“${action.villager.line}”`, 5.5);
    audio.pickup();
  }
}

function collectPickups() {
  for (const herb of state.collectibles.herbs) {
    if (!herb.taken && distance(state.player, herb) < 42) {
      herb.taken = true;
      state.player.herbs += 1;
      if (state.player.herbs % 4 === 0 && state.player.health < state.player.maxHealth) {
        state.player.health += 1;
        toast("Moonherb tea", "Four herbs brewed on the roadside. One heart restored.", 3.5);
      }
      audio.pickup();
    }
  }
  for (const coin of state.collectibles.coins) {
    if (!coin.taken && distance(state.player, coin) < 44) {
      coin.taken = true;
      state.player.coins += 1;
      audio.pickup();
    }
  }
}

let lastTimestamp = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  if (shot) {
    drawGame(ctx, state);
    requestAnimationFrame(frame);
    return;
  }
  state.time += dt;
  const { player } = state;

  if (!state.started) {
    updateVillagers(state.villagers, state.time);
    placeCamera();
    if (input.wasPressed("enter") || input.takeClick()) beginErrand();
    drawGame(ctx, state);
    input.endFrame();
    requestAnimationFrame(frame);
    return;
  }

  if (input.wasPressed("m")) state.showMap = !state.showMap;
  if (state.quest.stage === "done" && input.wasPressed("enter")) restart();

  const axis = input.axis();
  const sprint = input.sprinting() && player.stamina > 0.02 && axis.moving;
  let speed = player.mounted ? (sprint ? 430 : 300) : (sprint ? 292 : 196);
  if (inDeepWater(player.x, player.y)) speed *= 0.42;
  player.vx = axis.x * speed;
  player.vy = axis.y * speed;
  state.playerMoving = axis.moving;
  if (axis.moving) {
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    if (axis.x !== 0) player.facing = axis.x > 0 ? 1 : -1;
    player.walkPhase += dt * (player.mounted ? 11 : sprint ? 13 : 9.5);
    if (sprint && !player.mounted) player.stamina = Math.max(0, player.stamina - dt * 0.34);
  }
  if (!sprint) player.stamina = Math.min(1, player.stamina + dt * 0.22);
  resolveCollisions(player);

  if (player.mounted) {
    state.horse.x = player.x;
    state.horse.y = player.y;
    state.horse.facing = player.facing;
    state.horse.walkPhase = player.walkPhase;
  }

  state.aim = { x: input.mouse.x + state.camera.x, y: input.mouse.y + state.camera.y };
  if (input.takeClick() && !state.showMap) {
    audio.unlock();
    player.swingAt = state.time;
    audio.swing();
    const hits = swingAtSlimes(state.slimes, player, state.aim.x, state.aim.y);
    if (hits > 0) toast("Satchel diplomacy", hits > 1 ? `${hits} slimes reconsider their life choices.` : "The slime reconsiders its life choices.", 2.6);
  }
  if (input.wasPressed(" ") && !player.mounted && player.stamina > 0.25) {
    player.stamina -= 0.25;
    player.x += (axis.moving ? axis.x : player.facing) * 92;
    player.y += (axis.moving ? axis.y : 0) * 92;
    resolveCollisions(player);
  }

  state.interactable = nearestInteractable(state.quest, player, state.horse, state.villagers);
  if (input.wasPressed("e") || input.wasPressed("f")) interact();
  if (input.wasPressed("r")) {
    if (Math.hypot(player.x - 2380, player.y - 1960) < 180) {
      player.health = player.maxHealth;
      toast("Shrine rest", "Warm stone, ember-light, full hearts.", 3.5);
      audio.discover();
    } else {
      toast("No rest here", "Rest (R) works beside the Shrine of First Embers, south-east past the lake.", 3.5);
    }
  }

  updateVillagers(state.villagers, state.time);
  updateSlimes(state.slimes, player, dt, state.time, () => {
    audio.hurt();
    toast("Slime bite!", player.health > 0
      ? "Click toward a slime to swing your satchel. Moonherbs mend hearts."
      : "You stagger back to Lanternwick, satchel intact.", 4);
    if (player.health <= 0) {
      player.health = player.maxHealth;
      player.x = 620;
      player.y = 1700;
      player.mounted = false;
    }
  });
  collectPickups();
  for (const place of checkDiscoveries(state.quest, player)) {
    audio.discover();
    toast(`Discovered ${place.name}`, place.blurb, 4.5);
  }
  state.interactable = nearestInteractable(state.quest, player, state.horse, state.villagers);
  placeCamera();
  drawGame(ctx, state);
  input.endFrame();
  requestAnimationFrame(frame);
}

if (shot) stageShot(shot);
else {
  placeCamera();
  drawGame(ctx, state);
}
requestAnimationFrame(frame);
