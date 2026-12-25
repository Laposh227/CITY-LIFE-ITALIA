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

  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(100_000, 100_000),
    new THREE.MeshStandardMaterial({
      color: 0x247a91,
      roughness: 0.88,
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
      color: cityId === "cortina" ? 0x80966f : 0x82936d,
      roughness: 1,
      flatShading: true,
      side: THREE.DoubleSide,
    }),
  );
  land.position.y = 0;
  land.receiveShadow = false;
  terrain.add(land);

  const target = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.16, 2.5, 6),
    new THREE.MeshBasicMaterial({ color: 0xffc85c }),
  );
  target.position.set(preset.objective.x, 1.25, preset.objective.z);
  terrain.add(target);
  terrain.userData.routeMarker = target;

  return terrain;
}
