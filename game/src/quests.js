// The errand: relight the shrine. Three embers, three landmarks, one
// delivery — plus discoveries that reward leaving the road.

import { LANDMARKS, SHARDS, landmarkById, distance } from "./world.js";

export function createQuestState() {
  return {
    stage: "gather", // gather -> deliver -> done
    shardsHeld: [],
    discovered: new Set(["village"]),
    startedAt: 0,
    finishedAt: null,
    log: ["The storm scattered three shrine embers across the vale."],
  };
}

export function currentObjective(quest) {
  if (quest.stage === "done") {
    return { title: "The vale is lit again", detail: "Free roam: herbs, coins, slimes and every named place remain.", target: null };
  }
  if (quest.stage === "deliver") {
    const shrine = landmarkById("shrine");
    return {
      title: "Carry the embers to the Shrine of First Embers",
      detail: "Follow the lantern road south-east, past Mirror Lake.",
      target: shrine,
    };
  }
  const missing = SHARDS.filter((shard) => !quest.shardsHeld.includes(shard.id));
  const names = missing.map((shard) => landmarkById(shard.landmark).name).join(", ");
  return {
    title: `Recover the shrine embers (${quest.shardsHeld.length}/3)`,
    detail: `Still dark: ${names}. Press E at a glowing ember.`,
    target: missing[0] || null,
  };
}

export function tryTakeShard(quest, player) {
  for (const shard of SHARDS) {
    if (quest.shardsHeld.includes(shard.id)) continue;
    if (distance(player, shard) < 86) {
      quest.shardsHeld.push(shard.id);
      quest.log.push(`Recovered the ${shard.name} (${quest.shardsHeld.length}/3).`);
      if (quest.shardsHeld.length === SHARDS.length) {
        quest.stage = "deliver";
        quest.log.push("All three embers hum in your satchel. To the shrine!");
      }
      return shard;
    }
  }
  return null;
}

export function tryDeliver(quest, player, time) {
  if (quest.stage !== "deliver") return false;
  if (distance(player, landmarkById("shrine")) > 110) return false;
  quest.stage = "done";
  quest.finishedAt = time;
  quest.log.push("The Shrine of First Embers blooms with light.");
  return true;
}

export function checkDiscoveries(quest, player) {
  const found = [];
  for (const place of LANDMARKS) {
    if (quest.discovered.has(place.id)) continue;
    if (distance(player, place) < 260) {
      quest.discovered.add(place.id);
      quest.log.push(`Discovered ${place.name} (${quest.discovered.size}/${LANDMARKS.length}).`);
      found.push(place);
    }
  }
  return found;
}

export function nearestInteractable(quest, player, horse, villagers) {
  if (!player.mounted && distance(player, horse) < 96) {
    return { kind: "mount", label: `F — ride ${horse.name}` };
  }
  if (player.mounted) return { kind: "dismount", label: "F — dismount" };
  for (const shard of SHARDS) {
    if (!quest.shardsHeld.includes(shard.id) && distance(player, shard) < 96) {
      return { kind: "shard", label: `E — take the ${shard.name}` };
    }
  }
  if (quest.stage === "deliver" && distance(player, landmarkById("shrine")) < 120) {
    return { kind: "deliver", label: "E — relight the shrine" };
  }
  for (const villager of villagers) {
    if (distance(player, villager) < 84) {
      return { kind: "talk", label: `E — talk to ${villager.name}`, villager };
    }
  }
  return null;
}
