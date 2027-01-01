export const PUBLIC_SERVICE_TYPES = Object.freeze({
  administration: "Amministrazione",
  health: "Sanità",
  education: "Istruzione",
  transport: "Trasporti",
  emergency: "Emergenza",
  urban: "Servizi urbani",
  environment: "Ambiente",
  leisure: "Sport e cultura",
  religious: "Storia e religione",
});

const INFRASTRUCTURE_BY_CITY = {
  roma: [
    ["Campidoglio", "administration", -520, -360, 48, 30, 22],
    ["Policlinico Roma Centrale", "health", 520, -420, 52, 34, 34],
    ["Stazione Termini", "transport", 420, 330, 72, 26, 38],
    ["Università Sapienza", "education", -430, 420, 58, 32, 30],
    ["Comando Vigili del Fuoco", "emergency", -250, -620, 38, 24, 24],
    ["Questura e Commissariato", "emergency", 650, 20, 42, 28, 28],
    ["Mercato di Testaccio", "urban", 160, 610, 44, 18, 26],
    ["Parco e Area Canina", "urban", -650, 90, 48, 12, 42],
    ["Isola Ecologica Municipale", "environment", 710, -650, 38, 14, 30],
    ["Stadio Olimpico", "leisure", -660, 620, 82, 20, 52],
    ["Basilica e Piazza", "religious", 0, -780, 64, 30, 42],
  ],
  milano: [
    ["Palazzo Marino", "administration", -520, -360, 48, 30, 24],
    ["Ospedale Maggiore", "health", 520, -420, 52, 34, 34],
    ["Politecnico Milano", "education", -430, 420, 58, 32, 30],
    ["Stazione Centrale", "transport", 420, 330, 74, 30, 38],
    ["Comando Vigili del Fuoco", "emergency", -250, -620, 38, 24, 24],
    ["Questura Milano", "emergency", 650, 20, 42, 28, 28],
    ["Biblioteca degli Alberi", "urban", 180, 610, 44, 14, 30],
    ["Centro Riciclo", "environment", 710, -650, 38, 14, 30],
    ["Stadio San Siro", "leisure", -660, 620, 82, 20, 52],
    ["Duomo Civico", "religious", 0, -780, 64, 34, 42],
  ],
  venezia: [
    ["Municipio di Venezia", "administration", -520, -360, 48, 26, 24],
    ["Ospedale Civile", "health", 520, -420, 52, 34, 34],
    ["Istituto e Biblioteca", "education", -430, 420, 58, 26, 30],
    ["Stazione Ferroviaria Santa Lucia", "transport", 420, 330, 74, 24, 38],
    ["Vigili del Fuoco Laguna", "emergency", -250, -620, 38, 24, 24],
    ["Questura Venezia", "emergency", 650, 20, 42, 28, 28],
    ["Campo e Pensiline", "urban", 180, 610, 44, 12, 30],
    ["Centro Raccolta Laguna", "environment", 710, -650, 38, 14, 30],
    ["Palazzo dello Sport", "leisure", -660, 620, 82, 20, 52],
    ["Basilica San Marco", "religious", 0, -780, 64, 34, 42],
  ],
  napoli: [
    ["Palazzo San Giacomo", "administration", -520, -360, 48, 30, 24],
    ["Ospedale del Mare", "health", 520, -420, 52, 34, 34],
    ["Università Federico II", "education", -430, 420, 58, 32, 30],
    ["Stazione Centrale Napoli", "transport", 420, 330, 74, 26, 38],
    ["Porto e Autorità Marittima", "transport", 680, 520, 74, 18, 38],
    ["Comando Vigili del Fuoco", "emergency", -250, -620, 38, 24, 24],
    ["Questura Napoli", "emergency", 650, 20, 42, 28, 28],
    ["Mercato Comunale", "urban", 180, 610, 44, 18, 26],
    ["Centro Raccolta Rifiuti", "environment", 710, -650, 38, 14, 30],
    ["Stadio Diego Armando Maradona", "leisure", -660, 620, 82, 20, 52],
    ["Cattedrale del Centro", "religious", 0, -780, 64, 34, 42],
  ],
  cortina: [
    ["Municipio di Cortina", "administration", -520, -360, 48, 26, 24],
    ["Ambulatorio e Elisuperficie", "health", 520, -420, 52, 24, 34],
    ["Scuola Alpina", "education", -430, 420, 58, 28, 30],
    ["Stazione Autobus", "transport", 420, 330, 62, 18, 38],
    ["Coordinamento Protezione Civile", "emergency", -250, -620, 38, 24, 24],
    ["Stazione Carabinieri", "emergency", 650, 20, 42, 26, 28],
    ["Piazza e Fontana", "urban", 180, 610, 44, 12, 30],
    ["Centro Raccolta Montano", "environment", 710, -650, 38, 14, 30],
    ["Palazzo dello Sport", "leisure", -660, 620, 82, 20, 52],
    ["Parrocchia delle Dolomiti", "religious", 0, -780, 64, 30, 42],
  ],
};

const CATEGORY_COLORS = {
  administration: 0xc3ad75,
  health: 0xe4e7df,
  education: 0xb5a67b,
  transport: 0x7e9fa1,
  emergency: 0xc94f3d,
  urban: 0x77a06d,
  environment: 0x5a9c73,
  leisure: 0x7893b8,
  religious: 0xcbbd9d,
};

function box(THREE, parent, material, size, position) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  parent.add(mesh);
  return mesh;
}

function addSign(THREE, group, name, color, depth) {
  let texture = null;
  let material;
  if (globalThis.document?.createElement) {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 96;
    const context = canvas.getContext("2d");
    context.fillStyle = `#${color.toString(16).padStart(6, "0")}`;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = "#fffaf0";
    context.font = "bold 32px sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(name, canvas.width / 2, canvas.height / 2, 490);
    texture = new THREE.CanvasTexture(canvas);
    material = new THREE.MeshBasicMaterial({ map: texture });
  } else {
    texture = new THREE.Texture();
    material = new THREE.MeshBasicMaterial({ color });
  }
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(12, 2.2), material);
  sign.position.set(0, 6.5, depth / 2 + 0.35);
  group.add(sign);
  return texture;
}

function createServiceVehicle(THREE, type, color) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(type === "truck" ? 2.6 : 2.2, 1.2, type === "truck" ? 5 : 4),
    new THREE.MeshStandardMaterial({ color, roughness: 0.82 }),
  );
  body.position.y = 0.95;
  group.add(body);
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(type === "truck" ? 2.4 : 2, 0.9, 1.7),
    new THREE.MeshStandardMaterial({ color: 0xbfd1d1, roughness: 0.55 }),
  );
  cabin.position.set(0, 1.82, type === "truck" ? 1.5 : 1.2);
  group.add(cabin);
  return group;
}

export function getPublicInfrastructureCatalog(cityId) {
  const entries = INFRASTRUCTURE_BY_CITY[cityId];
  if (!entries) throw new RangeError(`Infrastrutture sconosciute per: ${cityId}`);
  return entries.map(([name, type, x, z, width, height, depth]) => ({
    name, type, x, z, width, height, depth,
  }));
}

export function createPublicInfrastructure(THREE, cityId) {
  const catalog = getPublicInfrastructureCatalog(cityId);
  const group = new THREE.Group();
  const obstacles = [];
  const sites = [];
  const signTextures = [];

  for (const service of catalog) {
    const site = new THREE.Group();
    site.position.set(service.x, 0, service.z);
    const color = CATEGORY_COLORS[service.type];
    const wall = new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true });
    const roof = new THREE.MeshStandardMaterial({
      color: service.type === "transport" ? 0x647679 : 0x6f6252,
      roughness: 1,
      flatShading: true,
    });
    box(THREE, site, wall, [service.width, service.height, service.depth], [0, service.height / 2, 0]);
    box(THREE, site, roof, [service.width * 1.08, 1.2, service.depth * 1.08],
      [0, service.height + 0.6, 0]);
    box(THREE, site, new THREE.MeshStandardMaterial({
      color: 0x87aeb4, roughness: 0.5,
    }), [Math.max(3, service.width * 0.18), 4, 0.25],
    [0, 3.2, service.depth / 2 + 0.14]);
    signTextures.push(addSign(THREE, site, service.name, color, service.depth));
    site.userData.service = service;
    group.add(site);

    const entrance = { x: service.x, z: service.z + service.depth / 2 + 3 };
    obstacles.push({
      x: service.x,
      z: service.z,
      halfWidth: service.width / 2,
      halfDepth: service.depth / 2,
    });
    sites.push({ ...service, entrance, open: true });
  }

  const vehicles = [
    createServiceVehicle(THREE, "truck", 0x7f9c83),
    createServiceVehicle(THREE, "truck", 0xe0a83d),
    createServiceVehicle(THREE, "van", 0xd44a3d),
  ];
  const vehicleRoutes = [
    { x: -760, z: -520, heading: 0 },
    { x: 760, z: 520, heading: Math.PI },
    { x: 0, z: 720, heading: -Math.PI / 2 },
  ];
  vehicles.forEach((vehicle, index) => {
    const route = vehicleRoutes[index];
    vehicle.position.set(route.x, 0.2, route.z);
    vehicle.rotation.y = route.heading;
    vehicle.userData.routeIndex = index;
    vehicle.userData.speed = 5.5 + index;
    group.add(vehicle);
  });

  group.userData = { cityId, obstacles, sites, vehicles, signTextures };
  return group;
}

export function findPublicInfrastructureSite(infrastructure, x, z, radius = 5) {
  if (!infrastructure) return null;
  return infrastructure.userData.sites
    .map((site) => ({ site, distance: Math.hypot(x - site.entrance.x, z - site.entrance.z) }))
    .filter(({ distance }) => distance <= radius)
    .sort((a, b) => a.distance - b.distance)[0]?.site || null;
}

export function updatePublicInfrastructure(infrastructure, deltaSeconds) {
  if (!infrastructure) return;
  const vehicles = infrastructure.userData.vehicles;
  vehicles.forEach((vehicle) => {
    vehicle.position.x += Math.cos(vehicle.rotation.y) * vehicle.userData.speed * deltaSeconds;
    vehicle.position.z -= Math.sin(vehicle.rotation.y) * vehicle.userData.speed * deltaSeconds;
    if (vehicle.position.x > 820) vehicle.position.x = -820;
    if (vehicle.position.x < -820) vehicle.position.x = 820;
    if (vehicle.position.z > 820) vehicle.position.z = -820;
    if (vehicle.position.z < -820) vehicle.position.z = 820;
  });
}
