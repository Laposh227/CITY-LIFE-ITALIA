import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "../../vendor/three.module.js";
import { createCityShop } from "./cityShops.js";
import { CITY_PRESETS, createCityTerrain, isLandAtWorldPoint } from "./italyTerrain.js";

test("each preset creates a distinct visitable store with an interior layout", () => {
  const categories = new Set();
  for (const [cityId, preset] of Object.entries(CITY_PRESETS)) {
    const shop = createCityShop(THREE, cityId);
    categories.add(shop.category);
    assert.ok(shop.exterior.children.length >= 5, `${shop.name} exterior`);
    assert.ok(shop.interior.children.length >= 15, `${shop.name} interior`);
    assert.ok(shop.interiorColliders.length > 0, `${shop.name} furniture collision`);
    assert.ok(isLandAtWorldPoint(shop.position.x, shop.position.z, cityId));
    assert.equal(shop.product.price > 0, true);
    assert.equal(shop.interiorBounds.minX < shop.exit.x, true);
    assert.equal(shop.entrance.z > shop.position.z, true);
    shop.signTexture.dispose();
  }
  assert.equal(categories.size, Object.keys(CITY_PRESETS).length);
});

test("unknown city shop presets fail explicitly", () => {
  assert.throws(() => createCityShop(THREE, "unknown"), RangeError);
});

test("shop exterior and blocking footprint are attached to every playable city", () => {
  for (const [cityId, preset] of Object.entries(CITY_PRESETS)) {
    const terrain = createCityTerrain(THREE, cityId);
    const shop = terrain.userData.shop;
    assert.ok(terrain.children.includes(shop.exterior));
    assert.ok(terrain.userData.obstacles.includes(shop.exteriorCollider));
    assert.ok(isLandAtWorldPoint(shop.position.x, shop.position.z, cityId));
    assert.equal(shop.cityId, cityId);
    terrain.traverse((object) => {
      object.geometry?.dispose();
      if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose());
      else object.material?.dispose();
    });
    shop.interior.traverse((object) => {
      object.geometry?.dispose();
      if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose());
      else object.material?.dispose();
    });
    shop.signTexture.dispose();
  }
});
