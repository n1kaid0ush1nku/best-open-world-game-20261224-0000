// People, animals and things that move: the courier you play, villagers
// with something to say, a borrowable horse, and slimes that object to you.

import { WORLD, distance } from "./world.js";

export function createPlayer() {
  return {
    x: 620, y: 1700, vx: 0, vy: 0, facing: 1, walkPhase: 0,
    health: 5, maxHealth: 5, stamina: 1, coins: 0, herbs: 0,
    mounted: false, swingAt: -9, hurtAt: -9, name: "Wren the Courier",
  };
}

export function createHorse() {
  return { x: 880, y: 1900, facing: -1, walkPhase: 0, name: "Biscuit" };
}

const VILLAGER_LINES = [
  ["Mabel the Baker", "Three embers went out in the storm. The shrine misses them."],
  ["Old Fen", "Road's safest by lantern-light. Slimes hate a swung satchel."],
  ["Pip", "Biscuit the horse is faster than your boots. Press F by the stable."],
  ["Sister Loom", "The keep, the windmill, the lighthouse. That is the errand."],
  ["Tam the Fisher", "Mirror Lake frogs know every shortcut. They tell nobody."],
];

export function createVillagers() {
  return VILLAGER_LINES.map(([name, line], index) => ({
    name, line,
    homeX: 520 + index * 95, homeY: 1580 + (index % 3) * 90,
    x: 520 + index * 95, y: 1580 + (index % 3) * 90,
    phase: index * 1.7, coat: ["#c65d3d", "#4d7ea8", "#7a9e43", "#8c5a8e", "#c98a2d"][index],
  }));
}

export function createSlimes() {
  const spots = [
    [1400, 1240], [1960, 1500], [900, 760], [2280, 900], [1600, 2050],
    [2750, 1700], [700, 900], [1200, 2050], [3050, 1050], [2050, 620],
  ];
  return spots.map(([x, y], index) => ({
    x, y, homeX: x, homeY: y, health: 2, phase: index * 2.3, alive: true, knockX: 0, knockY: 0,
  }));
}

export function updateVillagers(villagers, time) {
  for (const villager of villagers) {
    villager.x = villager.homeX + Math.sin(time * 0.24 + villager.phase) * 70;
    villager.y = villager.homeY + Math.cos(time * 0.19 + villager.phase) * 42;
  }
}

export function updateSlimes(slimes, player, dt, time, onBite) {
  for (const slime of slimes) {
    if (!slime.alive) continue;
    const gap = distance(slime, player);
    let vx = slime.knockX;
    let vy = slime.knockY;
    slime.knockX *= 0.86;
    slime.knockY *= 0.86;
    if (gap < 330 && gap > 8) {
      const speed = player.mounted ? 62 : 96;
      vx += ((player.x - slime.x) / gap) * speed;
      vy += ((player.y - slime.y) / gap) * speed;
    } else {
      vx += Math.sin(time * 0.7 + slime.phase) * 26;
      vy += Math.cos(time * 0.6 + slime.phase) * 26;
    }
    slime.x = clamp(slime.x + vx * dt, 50, WORLD.width - 50);
    slime.y = clamp(slime.y + vy * dt, 50, WORLD.height - 50);
    if (gap < 44 && time - player.hurtAt > 1.1 && !player.mounted) {
      player.hurtAt = time;
      player.health = Math.max(0, player.health - 1);
      onBite(slime);
    }
  }
}

export function swingAtSlimes(slimes, player, aimX, aimY) {
  let hits = 0;
  for (const slime of slimes) {
    if (!slime.alive) continue;
    const towardAim = Math.hypot(slime.x - aimX, slime.y - aimY) < 130;
    if (distance(slime, player) < 150 && towardAim) {
      slime.health -= 1;
      slime.knockX = (slime.x - player.x) * 4.2;
      slime.knockY = (slime.y - player.y) * 4.2;
      if (slime.health <= 0) slime.alive = false;
      hits += 1;
    }
  }
  return hits;
}

export function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}
