import assert from "node:assert/strict";
import test from "node:test";
import { CITY_PRESETS } from "./italyTerrain.js";
import {
  createSimulatedEvents,
  findLiveEventRoadblock,
  LiveEventsService,
  normalizeLiveEventPayload,
  resolveLiveEventDetour,
} from "./liveEvents.js";

test("simulated events cover all city presets and include alpine roadblocks", () => {
  const events = createSimulatedEvents(1_000);

  assert.ok(events.length >= 8);
  for (const cityId of Object.keys(CITY_PRESETS)) {
    assert.ok(events.some((event) => event.cityId === cityId));
  }
  assert.ok(events.every((event) => event.simulated));
  assert.ok(events.some((event) => event.cityId === "cortina" && event.blocksRoad));
});

test("normalization rejects invalid coordinates and replaces casualty titles", () => {
  const event = createSimulatedEvents(1_000).find((candidate) => candidate.type === "fire");
  const expiresAt = new Date(event.expiresAt).toISOString();
  const normalized = normalizeLiveEventPayload([{
    ...event,
    expiresAt,
    title: "Dead and injured after a collision",
  }], 1_000);

  assert.equal(normalized[0].title, "Segnalazione incendio · prestare attenzione");
  assert.equal(normalizeLiveEventPayload([{ ...event, expiresAt, lat: 99 }], 1_000).length, 0);
});

test("roadblocks prevent passage and provide a route diversion", () => {
  const events = createSimulatedEvents(1_000).filter((event) => event.cityId === "cortina");
  const block = events.find((event) => event.blocksRoad);

  assert.equal(findLiveEventRoadblock(block.world.x, block.world.z, 1, events), block);
  const detour = resolveLiveEventDetour(
    { x: block.world.x - 100, z: block.world.z },
    block.world,
    events,
  );
  assert.ok(detour);
  assert.ok(Math.hypot(detour.x - block.world.x, detour.z - block.world.z) >= 34);
});

test("route diversion can pass a roadblock from each cardinal direction", () => {
  const block = createSimulatedEvents(1_000)
    .find((event) => event.cityId === "cortina" && event.blocksRoad);
  for (const [offsetX, offsetZ] of [[-100, 0], [0, -100], [0, 100], [100, 0]]) {
    const position = {
      x: block.world.x + offsetX,
      z: block.world.z + offsetZ,
    };
    const destination = {
      x: block.world.x - offsetX,
      z: block.world.z - offsetZ,
    };
    let reached = false;

    for (let step = 0; step < 300; step += 1) {
      const target = resolveLiveEventDetour(position, destination, [block]) || destination;
      const dx = target.x - position.x;
      const dz = target.z - position.z;
      const distance = Math.hypot(dx, dz);
      if (distance < 1) {
        reached = true;
        break;
      }
      const travel = Math.min(2, distance);
      const next = {
        x: position.x + dx / distance * travel,
        z: position.z + dz / distance * travel,
      };

      assert.equal(findLiveEventRoadblock(next.x, next.z, 1.25, [block]), null);
      position.x = next.x;
      position.z = next.z;
    }
    assert.ok(reached, `route from offset ${offsetX}, ${offsetZ} should reach its destination`);
  }
});

test("offline polling uses the same simulated events until they expire", async () => {
  let now = 1_000;
  const updates = [];
  const service = new LiveEventsService({
    endpointUrl: "https://feed.example/events.json",
    fetchImpl: async () => { throw new Error("offline"); },
    onUpdate: (events) => updates.push(events),
    onStatus: () => {},
    pollIntervalMs: 60_000,
    now: () => now,
  });

  try {
    await service.setEnabled(true);
    const originalExpiry = updates.at(-1)[0].expiresAt;
    now += 60_000;
    await service.poll();
    assert.equal(updates.at(-1)[0].expiresAt, originalExpiry);
    assert.ok(updates.at(-1).every((event) => event.simulated));

    now = originalExpiry + 1;
    await service.poll();
    assert.ok(updates.at(-1)[0].expiresAt > originalExpiry);
  } finally {
    service.dispose();
  }
});

test("a valid JSON feed response is exposed as live data", async () => {
  const sample = createSimulatedEvents(1_000).find((event) => event.cityId === "roma");
  const updates = [];
  const service = new LiveEventsService({
    endpointUrl: "https://feed.example/events.json",
    fetchImpl: async () => ({
      ok: true,
      json: async () => [{
        cityId: sample.cityId,
        type: sample.type,
        lat: sample.lat,
        lon: sample.lon,
        title: "Avviso di prova",
        expiresAt: new Date(sample.expiresAt).toISOString(),
      }],
    }),
    onUpdate: (events) => updates.push(events),
    onStatus: () => {},
    pollIntervalMs: 60_000,
    now: () => 1_000,
  });

  try {
    await service.setEnabled(true);
    assert.equal(updates.at(-1).length, 1);
    assert.equal(updates.at(-1)[0].title, "Avviso di prova");
    assert.equal(updates.at(-1)[0].simulated, false);
  } finally {
    service.dispose();
  }
});
