import { createCityShop, SHOP_POSITION } from "./cityShops.js";
import { createPublicInfrastructure } from "./publicInfrastructure.js";

const METERS_PER_LATITUDE_DEGREE = 111_132;
const METERS_PER_LONGITUDE_DEGREE = 111_320;

const presetData = {
  roma: {
    name: "Roma",
    origin: { lat: 41.9028, lon: 12.4964 },
    hasWater: false,
    objective: { x: 280, z: -210 },
    land: [
      [[-1100, -880], [-720, -1060], [-160, -1010], [410, -980], [940, -760],
        [1080, -280], [970, 310], [780, 880], [180, 1040], [-440, 980],
        [-920, 710], [-1080, 190], [-990, -390]],
    ],
  },
  milano: {
    name: "Milano",
    origin: { lat: 45.4642, lon: 9.1900 },
    hasWater: false,
    objective: { x: 310, z: -230 },
    land: [
      [[-1120, -900], [-700, -1080], [-120, -1020], [510, -1040], [1000, -760],
        [1080, -200], [940, 390], [790, 900], [180, 1060], [-430, 990],
        [-940, 740], [-1090, 150], [-980, -420]],
    ],
  },
  venezia: {
    name: "Venezia",
    origin: { lat: 45.4408, lon: 12.3155 },
    hasWater: true,
    objective: { x: 200, z: -250 },
    land: [
      [[-930, -980], [-550, -1110], [140, -1070], [720, -820], [910, -360],
        [780, 100], [880, 550], [540, 970], [-100, 1090], [-690, 870],
        [-940, 420], [-1010, -260]],
      [[-200, -720], [10, -690], [45, -250], [-30, 40], [-170, 30], [-150, -320]],
      [[350, -440], [470, -420], [500, 220], [440, 410], [330, 290]],
    ],
  },
  napoli: {
    name: "Napoli",
    origin: { lat: 40.8518, lon: 14.2681 },
    hasWater: true,
    objective: { x: 250, z: -240 },
    land: [
      [[-1000, -1060], [-420, -1080], [240, -960], [770, -690], [1010, -250],
        [950, 240], [660, 580], [250, 760], [-40, 570], [-260, 300],
        [-650, 250], [-960, 20], [-1090, -430]],
    ],
  },
  cortina: {
    name: "Cortina d'Ampezzo",
    origin: { lat: 46.5369, lon: 12.1357 },
    hasWater: false,
    objective: { x: 230, z: -180 },
    land: [
      [[-860, -940], [-390, -1050], [140, -980], [740, -880], [920, -420],
        [810, 70], [900, 560], [480, 920], [-110, 1040], [-690, 810],
        [-920, 320], [-1010, -260]],
    ],
  },
};

export const CITY_PRESETS = Object.freeze(Object.fromEntries(
  Object.entries(presetData).map(([id, definition]) => [id, Object.freeze({
    ...definition,
    origin: Object.freeze({ ...definition.origin }),
    objective: Object.freeze({ ...definition.objective }),
    land: Object.freeze(definition.land.map((ring) => Object.freeze(
      ring.map((point) => Object.freeze([...point])),
    ))),
  })]),
));

export function getCityPreset(cityId) {
  const preset = CITY_PRESETS[cityId];
  if (!preset) throw new RangeError(`Preset città sconosciuto: ${cityId}`);
  return preset;
}

export function latLonToWorld(latitude, longitude, origin) {
  const cosine = Math.cos(origin.lat * Math.PI / 180);
  return {
    x: (longitude - origin.lon) * METERS_PER_LONGITUDE_DEGREE * cosine,
    z: (origin.lat - latitude) * METERS_PER_LATITUDE_DEGREE,
  };
}

export function worldToLatLon(x, z, origin) {
  const cosine = Math.cos(origin.lat * Math.PI / 180);
  return {
    lat: origin.lat - z / METERS_PER_LATITUDE_DEGREE,
    lon: origin.lon + x / (METERS_PER_LONGITUDE_DEGREE * cosine),
  };
}

function pointInRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [xi, zi] = ring[i];
    const [xj, zj] = ring[j];
    const crosses = (zi > z) !== (zj > z)
      && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi;
    if (crosses) inside = !inside;
  }
  return inside;
}

export function isLandAtWorldPoint(x, z, cityId) {
  const preset = getCityPreset(cityId);
  return pointInRing(x, z, preset.land[0])
    && !preset.land.slice(1).some((hole) => pointInRing(x, z, hole));
}

function terrainHeight(x, z, cityId) {
  const amplitude = cityId === "cortina" ? 2.8 : cityId === "roma" ? 1.1 : 0.45;
  return amplitude * (
    Math.sin(x * 0.0047) * Math.cos(z * 0.0038)
    + 0.35 * Math.sin((x + z) * 0.011)
  );
}

function createRoad(THREE, start, end, width, material, y = 0.12) {
  const dx = end.x - start.x;
  const dz = end.z - start.z;
  const length = Math.hypot(dx, dz);
  const road = new THREE.Mesh(
    new THREE.BoxGeometry(length, 0.06, width),
    material,
  );
  road.position.set((start.x + end.x) / 2, y, (start.z + end.z) / 2);
  road.rotation.y = -Math.atan2(dz, dx);
  return road;
}

function createPiazza(THREE, x, z, radius, material) {
  const piazza = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 20),
    material,
  );
  piazza.rotation.x = -Math.PI / 2;
  piazza.position.set(x, 0.14, z);
  return piazza;
}

function createBuildingInstances(THREE, cityId, preset) {
  const layouts = {
    roma: { spacing: 230, width: 22, height: 30, count: 46, seed: 7, color: 0xc3a978 },
    milano: { spacing: 210, width: 18, height: 38, count: 58, seed: 19, color: 0xb9bdc2 },
    venezia: { spacing: 230, width: 16, height: 22, count: 34, seed: 31, color: 0xd0a96f },
    napoli: { spacing: 220, width: 20, height: 34, count: 48, seed: 43, color: 0xd5a273 },
    cortina: { spacing: 260, width: 24, height: 16, count: 24, seed: 67, color: 0x8d6d58 },
  };
  const layout = layouts[cityId];
  const geometry = new THREE.BoxGeometry(layout.width, 1, layout.width * 0.72);
  const material = new THREE.MeshStandardMaterial({
    color: layout.color,
    roughness: 0.95,
    flatShading: true,
  });
  const instances = new THREE.InstancedMesh(geometry, material, layout.count);
  const dummy = new THREE.Object3D();
  const obstacles = [];
  let placed = 0;
  let attempts = 0;

  while (placed < layout.count && attempts < 600) {
    const index = attempts++;
    const x = (((index * 73 + layout.seed * 29) % 1500) - 750);
    const z = (((index * 137 + layout.seed * 47) % 1500) - 750);
    if (!isLandAtWorldPoint(x, z, cityId)) continue;
    if (Math.hypot(x - SHOP_POSITION.x, z - SHOP_POSITION.z) < 42) continue;
    if (Math.hypot(x, z) < 100) continue;
    if (Math.abs(x) < 55 && cityId !== "venezia") continue;
    if (cityId === "roma" && Math.abs(z) < 90) continue;
    if (cityId === "napoli" && z > 260) continue;
    if (cityId === "cortina" && (Math.abs(x) < 110 || z < -430)) continue;
    if (cityId === "venezia" && (Math.abs(z) > 600 || Math.abs(x) < 120)) continue;

    const variation = ((index * 13 + layout.seed) % 100) / 100;
    const height = layout.height * (0.55 + variation);
    dummy.position.set(
      x,
      terrainHeight(x, z, cityId) + height / 2,
      z,
    );
    dummy.scale.set(1, height, 1);
    dummy.rotation.y = (index % 4) * Math.PI / 2;
    dummy.updateMatrix();
    instances.setMatrixAt(placed++, dummy.matrix);
    obstacles.push({
      x,
      z,
      halfWidth: layout.width * 0.6,
      halfDepth: layout.width * 0.5,
    });
  }
  instances.count = placed;
  instances.instanceMatrix.needsUpdate = true;
  instances.userData.city = cityId;
  instances.userData.obstacles = obstacles;
  return instances;
}

function addRomaReferences(THREE, terrain, roadMaterial, stoneMaterial) {
  const colosseum = new THREE.Mesh(
    new THREE.RingGeometry(42, 70, 24),
    stoneMaterial,
  );
  colosseum.rotation.x = -Math.PI / 2;
  colosseum.position.set(-150, 0.24, -120);
  colosseum.scale.set(1.35, 1, 0.85);
  terrain.add(colosseum);

  terrain.add(createPiazza(THREE, 280, -210, 78, stoneMaterial));
  terrain.add(createRoad(THREE, { x: -760, z: 0 }, { x: 760, z: 0 }, 28, roadMaterial));
  terrain.add(createRoad(THREE, { x: 0, z: -800 }, { x: 0, z: 780 }, 28, roadMaterial));
  terrain.add(createRoad(THREE, { x: -620, z: -590 }, { x: 620, z: 590 }, 18, roadMaterial));
}

function addMilanoReferences(THREE, terrain, roadMaterial, stoneMaterial) {
  terrain.add(createPiazza(THREE, 0, 0, 82, stoneMaterial));
  terrain.add(createRoad(THREE, { x: -800, z: 0 }, { x: 800, z: 0 }, 30, roadMaterial));
  terrain.add(createRoad(THREE, { x: 0, z: -820 }, { x: 0, z: 820 }, 30, roadMaterial));
  terrain.add(createRoad(THREE, { x: -650, z: -650 }, { x: 650, z: 650 }, 18, roadMaterial));
  terrain.add(createRoad(THREE, { x: 650, z: -650 }, { x: -650, z: 650 }, 18, roadMaterial));

  const duomo = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(92, 28, 68),
    stoneMaterial,
  );
  base.position.y = 14;
  duomo.add(base);
  for (let index = -3; index <= 3; index += 1) {
    const tower = new THREE.Mesh(
      new THREE.ConeGeometry(5, 18, 6),
      stoneMaterial,
    );
    tower.position.set(index * 12, 37, index % 2 === 0 ? 25 : -25);
    duomo.add(tower);
  }
  duomo.position.set(0, 0.15, 0);
  terrain.add(duomo);
}

function addVeneziaReferences(THREE, terrain, roadMaterial, stoneMaterial) {
  for (const start of [
    { x: -820, z: -120 },
    { x: -520, z: 180 },
    { x: 100, z: -420 },
  ]) {
    const end = { x: start.x + 520, z: start.z + 160 };
    terrain.add(createRoad(THREE, start, end, 12, roadMaterial, 0.18));
  }

  for (const [x, z, rotation] of [
    [-320, -120, 0.22],
    [80, -380, -0.5],
    [420, 40, 1.05],
  ]) {
    const bridge = new THREE.Mesh(
      new THREE.BoxGeometry(130, 7, 26),
      stoneMaterial,
    );
    bridge.position.set(x, 3.5, z);
    bridge.rotation.y = rotation;
    terrain.add(bridge);
  }

  terrain.add(createPiazza(THREE, 330, 620, 58, stoneMaterial));
  const rialto = new THREE.Mesh(
    new THREE.BoxGeometry(110, 24, 34),
    stoneMaterial,
  );
  rialto.position.set(100, 12, -260);
  rialto.rotation.y = 0.35;
  terrain.add(rialto);
}

function addNapoliReferences(THREE, terrain, roadMaterial, stoneMaterial) {
  terrain.add(createRoad(THREE, { x: -920, z: 520 }, { x: 760, z: 520 }, 34, roadMaterial));
  terrain.add(createRoad(THREE, { x: -620, z: -700 }, { x: 620, z: 700 }, 20, roadMaterial));
  terrain.add(createPiazza(THREE, 250, -240, 70, stoneMaterial));

  const vesuvius = new THREE.Mesh(
    new THREE.ConeGeometry(150, 110, 12),
    new THREE.MeshStandardMaterial({ color: 0x66705f, roughness: 1, flatShading: true }),
  );
  vesuvius.position.set(580, 54, 500);
  terrain.add(vesuvius);
}

function addCortinaReferences(THREE, terrain, roadMaterial, stoneMaterial) {
  terrain.add(createRoad(THREE, { x: -720, z: -120 }, { x: 720, z: 120 }, 28, roadMaterial));
  terrain.add(createRoad(THREE, { x: -430, z: -700 }, { x: 430, z: 700 }, 18, roadMaterial));
  terrain.add(createPiazza(THREE, 230, -180, 64, stoneMaterial));

  for (const [x, z, scale] of [[-620, -620, 1], [520, -520, 0.85], [-520, 520, 0.7], [620, 540, 0.95]]) {
    const mountain = new THREE.Mesh(
      new THREE.ConeGeometry(180 * scale, 260 * scale, 7),
      new THREE.MeshStandardMaterial({ color: 0x71806b, roughness: 1, flatShading: true }),
    );
    mountain.position.set(x, 130 * scale, z);
    terrain.add(mountain);
  }
}

function makeLandGeometry(THREE, cityId, preset) {
  const shape = new THREE.Shape();
  preset.land[0].forEach(([x, z], index) => {
    if (index === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  });
  shape.closePath();

  for (const ring of preset.land.slice(1)) {
    const hole = new THREE.Path();
    ring.forEach(([x, z], index) => {
      if (index === 0) hole.moveTo(x, -z);
      else hole.lineTo(x, -z);
    });
    hole.closePath();
    shape.holes.push(hole);
  }

  const geometry = new THREE.ShapeGeometry(shape, 1);
  const positions = geometry.getAttribute("position");
  for (let index = 0; index < positions.count; index += 1) {
    const x = positions.getX(index);
    const north = positions.getY(index);
    const z = -north;
    positions.setXYZ(index, x, terrainHeight(x, z, cityId), z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function createCityTerrain(THREE, cityId) {
  const preset = getCityPreset(cityId);
  const terrain = new THREE.Group();

  const waterColors = {
    venezia: 0x347fa2,
    napoli: 0x23859a,
  };
  const landColors = {
    roma: 0x9a8f6c,
    milano: 0x7f8c82,
    venezia: 0xb5a174,
    napoli: 0xaaa06f,
    cortina: 0x73856b,
  };
  const roadColors = {
    roma: 0x6f6a5e,
    milano: 0x74777a,
    venezia: 0x9b8a68,
    napoli: 0x77715f,
    cortina: 0x77745f,
  };
  const stoneColors = {
    roma: 0xd0b98a,
    milano: 0xc7c8c2,
    venezia: 0xd7c78f,
    napoli: 0xd4b88a,
    cortina: 0x9d8e78,
  };

  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(100_000, 100_000),
    new THREE.MeshStandardMaterial({
      color: waterColors[cityId] || 0x247a91,
      roughness: 0.92,
      metalness: 0,
    }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = -0.5;
  water.visible = preset.hasWater;
  terrain.add(water);

  const land = new THREE.Mesh(
    makeLandGeometry(THREE, cityId, preset),
    new THREE.MeshStandardMaterial({
      color: landColors[cityId],
      roughness: 1,
      flatShading: true,
      side: THREE.DoubleSide,
    }),
  );
  land.position.y = 0;
  land.receiveShadow = false;
  terrain.add(land);

  for (const ring of preset.land) {
    const coastlinePoints = ring.map(([x, z]) => new THREE.Vector3(
      x,
      terrainHeight(x, z, cityId) + 0.32,
      z,
    ));
    const coastline = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(coastlinePoints),
      new THREE.LineBasicMaterial({
        color: preset.hasWater ? 0xd6d0a3 : 0x9d9270,
        transparent: true,
        opacity: 0.7,
      }),
    );
    terrain.add(coastline);
  }

  const roadMaterial = new THREE.MeshStandardMaterial({
    color: roadColors[cityId],
    roughness: 1,
  });
  const stoneMaterial = new THREE.MeshStandardMaterial({
    color: stoneColors[cityId],
    roughness: 1,
    flatShading: true,
  });

  const references = {
    roma: addRomaReferences,
    milano: addMilanoReferences,
    venezia: addVeneziaReferences,
    napoli: addNapoliReferences,
    cortina: addCortinaReferences,
  };
  references[cityId](THREE, terrain, roadMaterial, stoneMaterial);
  const buildings = createBuildingInstances(THREE, cityId, preset);
  terrain.add(buildings);
  terrain.userData.obstacles = buildings.userData.obstacles;
  const shop = createCityShop(THREE, cityId);
  terrain.add(shop.exterior);
  terrain.userData.obstacles.push(shop.exteriorCollider);
  terrain.userData.shop = shop;
  const publicInfrastructure = createPublicInfrastructure(THREE, cityId);
  terrain.add(publicInfrastructure);
  terrain.userData.obstacles.push(...publicInfrastructure.userData.obstacles);
  terrain.userData.publicInfrastructure = publicInfrastructure;

  const target = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.16, 2.5, 6),
    new THREE.MeshBasicMaterial({ color: 0xffc85c }),
  );
  target.position.set(preset.objective.x, 1.25, preset.objective.z);
  terrain.add(target);
  terrain.userData.routeMarker = target;

  return terrain;
}
