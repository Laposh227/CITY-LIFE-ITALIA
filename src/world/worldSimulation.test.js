import assert from "node:assert/strict";
import test from "node:test";
import {
  getItalianHoliday,
  getLightweightWeather,
  getSeason,
  getShopOpeningStatus,
  getTrafficProfile,
  WorldSimulation,
} from "./worldSimulation.js";

test("Italian seasons and fixed holidays are exposed", () => {
  assert.equal(getSeason(1), "inverno");
  assert.equal(getSeason(4), "primavera");
  assert.equal(getSeason(7), "estate");
  assert.equal(getSeason(10), "autunno");
  assert.equal(getItalianHoliday(new Date(2027, 0, 6)), "Epifania");
  assert.equal(getItalianHoliday(new Date(2027, 11, 25)), "Natale");
});

test("traffic profiles reflect peak, night and holiday conditions", () => {
  assert.equal(getTrafficProfile(8, 1, null).label, "ora di punta");
  assert.equal(getTrafficProfile(23, 1, null).label, "traffico notturno");
  assert.equal(getTrafficProfile(12, 0, null).label, "bassa domenicale");
  assert.equal(getTrafficProfile(12, 1, "Natività").label, "festiva");
});

test("shop opening checks distinguish Sundays and opening hours", () => {
  const mondayMorning = new Date("2027-01-04T09:30:00+01:00");
  const sunday = new Date("2027-01-03T12:00:00+01:00");
  assert.equal(getShopOpeningStatus("bar", mondayMorning).open, true);
  assert.equal(getShopOpeningStatus("pharmacy", sunday).open, false);
  assert.equal(getShopOpeningStatus("pharmacy", mondayMorning).open, true);
  assert.equal(getShopOpeningStatus("hotel", sunday).open, true);
});

test("weather is deterministic for the same date and seed", () => {
  const date = new Date("2027-07-15T12:00:00Z");
  assert.deepEqual(getLightweightWeather(date, "roma"), getLightweightWeather(date, "roma"));
  assert.equal(["sereno", "nuvoloso", "pioggia", "nebbia", "vento"].includes(
    getLightweightWeather(date, "roma").type,
  ), true);
});

test("world state persists optional damaged roads", () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) || null,
    setItem: (key, value) => values.set(key, value),
  };
  const simulation = new WorldSimulation({
    now: () => new Date("2027-01-04T12:00:00Z"),
    storage,
  });
  simulation.damageRoad("roma-a1");
  const restored = new WorldSimulation({
    now: () => new Date("2027-01-04T12:00:00Z"),
    storage,
  });
  assert.ok(restored.state.damagedRoads.includes("roma-a1"));
  restored.restoreRoad("roma-a1");
  assert.equal(restored.state.damagedRoads.includes("roma-a1"), false);
});

test("store purchases persist wallet and inventory with safe limits", () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) || null,
    setItem: (key, value) => values.set(key, value),
  };
  const simulation = new WorldSimulation({ storage });
  simulation.savePlayerState({ cash: 20.5, inventory: { coffee: 1, invalid: -1 } });
  const reloaded = new WorldSimulation({ storage });

  assert.equal(reloaded.getPlayerState().cash, 20.5);
  assert.deepEqual(reloaded.getPlayerState().inventory, { coffee: 1 });
  reloaded.savePlayerState({ cash: 50_000, inventory: { coffee: 1000 } });
  assert.equal(reloaded.getPlayerState().cash, 20_000);
  assert.deepEqual(reloaded.getPlayerState().inventory, {});
});
