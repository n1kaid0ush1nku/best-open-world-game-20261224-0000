// Emberfall Vale: the geography every other system reads from.
// One hand-placed valley, 3400 x 2500 world units, crossed by a single
// lantern road. Landmarks are named places the quest chain sends you to.

export const WORLD = { width: 3400, height: 2500 };

export const LANDMARKS = [
  { id: "village", name: "Lanternwick Village", x: 620, y: 1620, icon: "⌂", blurb: "Roofs, market stalls and the quest board." },
  { id: "windmill", name: "Bramble Windmill", x: 1180, y: 980, icon: "✿", blurb: "Its sails turn over the wheat terraces." },
  { id: "bridge", name: "Troll-free Bridge", x: 1760, y: 1420, icon: "≋", blurb: "The only dry crossing of the Silt River." },
  { id: "lighthouse", name: "Cinder Lighthouse", x: 2920, y: 620, icon: "♜", blurb: "A beacon for caravans lost in the pines." },
  { id: "shrine", name: "Shrine of First Embers", x: 2380, y: 1960, icon: "✦", blurb: "Where the valley's fire was first lit." },
  { id: "castle", name: "Hollow Crown Keep", x: 760, y: 420, icon: "♞", blurb: "A roofless keep above the north road." },
  { id: "lake", name: "Mirror Lake", x: 2520, y: 1180, icon: "○", blurb: "Still water, loud frogs, one rowboat." },
  { id: "stable", name: "Pony Post Stable", x: 880, y: 1840, icon: "♘", blurb: "Borrow a horse. Bring her back fed." },
];

// The lantern road: village -> windmill -> bridge -> lake -> shrine,
// with a spur north to the keep and east to the lighthouse.
export const ROAD = [
  [300, 2050], [620, 1620], [900, 1280], [1180, 980], [1480, 1160],
  [1760, 1420], [2080, 1330], [2520, 1180], [2620, 1560], [2380, 1960],
  [1980, 2160], [1420, 2240], [880, 1840], [620, 1620],
];
export const ROAD_SPURS = [
  [[620, 1620], [700, 1080], [760, 420]],
  [[2520, 1180], [2780, 880], [2920, 620]],
  [[1180, 980], [1620, 700], [2100, 560], [2920, 620]],
];

export const RIVER = [
  [1560, -40], [1660, 420], [1580, 900], [1760, 1420],
  [1900, 1880], [1820, 2540],
];

export const HOUSES = [
  [520, 1540, "#b6543f"], [700, 1520, "#8c5a8e"], [470, 1700, "#3f7d8c"],
  [760, 1720, "#c98a2d"], [610, 1780, "#7a9e43"], [820, 1600, "#a34d68"],
  [560, 1400, "#5468a8"], [880, 1460, "#b6543f"],
];

export const FIELDS = [
  { x: 980, y: 1080, w: 420, h: 240, crop: "#e3b959" },
  { x: 1020, y: 760, w: 360, h: 200, crop: "#cfe08a" },
  { x: 420, y: 1920, w: 460, h: 220, crop: "#e8cf7a" },
  { x: 2060, y: 1620, w: 380, h: 220, crop: "#a8c46a" },
];

// Deterministic scatter so every visit (and every screenshot) agrees.
export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function buildScatter() {
  const rand = seededRandom(20261224);
  const trees = [];
  const rocks = [];
  const flowers = [];
  const grassTufts = [];
  const inWater = (x, y) => Math.hypot(x - 2520, y - 1180) < 300;
  const nearRoad = (x, y) => ROAD.some(([rx, ry]) => Math.hypot(x - rx, y - ry) < 90);
  for (let i = 0; i < 900 && trees.length < 340; i++) {
    const x = 60 + rand() * (WORLD.width - 120);
    const y = 60 + rand() * (WORLD.height - 120);
    const pineBias = x > 2100 || y < 700;
    if (inWater(x, y) || nearRoad(x, y)) continue;
    if (Math.hypot(x - 620, y - 1620) < 300) continue;
    trees.push({ x, y, pine: pineBias && rand() < 0.8, size: 0.8 + rand() * 0.7, sway: rand() * 6.28 });
  }
  for (let i = 0; i < 130; i++) {
    rocks.push({ x: 60 + rand() * (WORLD.width - 120), y: 60 + rand() * (WORLD.height - 120), size: 0.6 + rand() * 1.3 });
  }
  for (let i = 0; i < 520; i++) {
    flowers.push({
      x: 40 + rand() * (WORLD.width - 80),
      y: 40 + rand() * (WORLD.height - 80),
      hue: ["#ffd166", "#ef476f", "#f8f4ff", "#ff9f6e"][Math.floor(rand() * 4)],
    });
  }
  for (let i = 0; i < 700; i++) {
    grassTufts.push({ x: 30 + rand() * (WORLD.width - 60), y: 30 + rand() * (WORLD.height - 60), lean: rand() * 6.28 });
  }
  const mountains = [];
  for (let x = 80; x < WORLD.width; x += 210) {
    mountains.push({ x: x + rand() * 60, y: 90 + rand() * 70, size: 1 + rand() * 0.8 });
  }
  for (let y = 240; y < 1300; y += 230) {
    mountains.push({ x: 90 + rand() * 50, y, size: 0.9 + rand() * 0.7 });
    mountains.push({ x: WORLD.width - 100 - rand() * 50, y: y + 90, size: 0.9 + rand() * 0.7 });
  }
  return { trees, rocks, flowers, grassTufts, mountains };
}

export function buildCollectibles() {
  const rand = seededRandom(777);
  const herbs = [];
  const coins = [];
  for (let i = 0; i < 26; i++) {
    herbs.push({ x: 200 + rand() * 3000, y: 200 + rand() * 2100, taken: false });
  }
  for (const [rx, ry] of ROAD) {
    coins.push({ x: rx + (rand() - 0.5) * 160, y: ry + (rand() - 0.5) * 160, taken: false });
  }
  return { herbs, coins };
}

export const SHARDS = [
  { id: "windmill-shard", name: "Windmill Ember", x: 1180, y: 900, landmark: "windmill" },
  { id: "keep-shard", name: "Keep Ember", x: 760, y: 340, landmark: "castle" },
  { id: "lighthouse-shard", name: "Lighthouse Ember", x: 2920, y: 540, landmark: "lighthouse" },
];

export function landmarkById(id) {
  return LANDMARKS.find((place) => place.id === id);
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
