import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "../../vendor/three.module.js";
import {
  PUBLIC_SERVICE_TYPES,
  createPublicInfrastructure,
  findPublicInfrastructureSite,
  getPublicInfrastructureCatalog,
  updatePublicInfrastructure,
} from "./publicInfrastructure.js";

test("five cities expose distinct public service catalogs", () => {
  const cities = ["roma", "milano", "venezia", "napoli", "cortina"];
  const names = new Set();
  for (const cityId of cities) {
    const catalog = getPublicInfrastructureCatalog(cityId);
    assert.ok(catalog.length >= 10);
    for (const site of catalog) {
      names.add(site.name);
      assert.ok(PUBLIC_SERVICE_TYPES[site.type]);
      assert.ok(Math.abs(site.x) <= 820);
      assert.ok(Math.abs(site.z) <= 820);
    }
  }
  assert.ok(names.size >= 45);
});

test("infrastructure meshes, colliders and entrances are usable", () => {
  const infrastructure = createPublicInfrastructure(THREE, "roma");
  assert.ok(infrastructure.children.length >= 14);
  assert.ok(infrastructure.userData.obstacles.length >= 10);
  assert.ok(infrastructure.userData.sites.every((site) => (
    site.entrance && Number.isFinite(site.entrance.x) && Number.isFinite(site.entrance.z)
  )));
  const nearest = infrastructure.userData.sites[0];
  const found = findPublicInfrastructureSite(
    infrastructure,
    nearest.entrance.x,
    nearest.entrance.z,
    2,
  );
  assert.equal(found?.name, nearest.name);
  assert.equal(infrastructure.userData.vehicles.length, 3);
  updatePublicInfrastructure(infrastructure, 1);
});
