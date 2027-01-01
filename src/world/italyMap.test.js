import assert from "node:assert/strict";
import test from "node:test";
import { CITY_PRESETS } from "./italyTerrain.js";
import { ITALY_BOUNDARY } from "./italyBoundary.js";
import { getItalyMapTransform, isItalianTerritory, projectItalyPoint } from "./italyMap.js";

test("Natural Earth outline contains continental Italy and major islands", () => {
  assert.equal(isItalianTerritory(12.4964, 41.9028), true);
  assert.equal(isItalianTerritory(9.0, 40.1), true);
  assert.equal(isItalianTerritory(15.0, 37.5), true);
  assert.equal(isItalianTerritory(5.5, 41.9), false);
  assert.equal(isItalianTerritory(12.5, 35.0), false);
  assert.equal(ITALY_BOUNDARY.coordinates.length, 29);
});

test("Venice map anchor can lie in the lagoon while the city islands remain land", () => {
  assert.equal(isItalianTerritory(12.3155, 45.4408), false);
  assert.equal(isItalianTerritory(12.337, 45.434), true);
});

test("city preset markers project inside the national map viewport", () => {
  const { scale, centerX, centerY } = getItalyMapTransform(312, 236, 20);
  for (const preset of Object.values(CITY_PRESETS)) {
    const projected = projectItalyPoint(preset.origin.lon, preset.origin.lat);
    const x = centerX + projected.x * scale;
    const y = centerY + projected.y * scale;
    assert.ok(x >= 0 && x <= 312, `${preset.name} x=${x}`);
    assert.ok(y >= 0 && y <= 236, `${preset.name} y=${y}`);
    if (preset.name !== "Venezia") {
      assert.equal(isItalianTerritory(preset.origin.lon, preset.origin.lat), true, preset.name);
    }
  }
});
