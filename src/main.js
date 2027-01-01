import * as THREE from "three";
import { CameraController } from "./player/cameraController.js";
import {
  createCityTerrain,
  getCityPreset,
  isLandAtWorldPoint,
  latLonToWorld,
  worldToLatLon,
} from "./world/italyTerrain.js";
import { HudController } from "./ui/hudController.js";
import { TouchControls } from "./ui/touchControls.js";
import {
  createCityLife,
  getCityLifeCollision,
  updateCityLife,
} from "./world/cityLife.js";
import {
  findLiveEventRoadblock,
  LiveEventsService,
  resolveLiveEventDetour,
} from "./world/liveEvents.js";
import { LiveEventVisuals } from "./world/liveEventVisuals.js";
import { WorldSimulation } from "./world/worldSimulation.js";
import {
  findPublicInfrastructureSite,
  updatePublicInfrastructure,
} from "./world/publicInfrastructure.js";

const canvas = document.querySelector("#game-canvas");
const citySelect = document.querySelector("#city-select");
const gpsButton = document.querySelector("#gps-button");
const hud = new HudController();
const touch = new TouchControls();
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x91b7bf);
scene.fog = new THREE.Fog(0x91b7bf, 75, 175);

const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 1000);
let renderer;

scene.add(new THREE.HemisphereLight(0xd9f0ff, 0x4b5847, 2.1));
const sunlight = new THREE.DirectionalLight(0xffe4b5, 2.2);
sunlight.position.set(-25, 38, 18);
scene.add(sunlight);

const player = new THREE.Group();
const body = new THREE.Mesh(
  new THREE.CapsuleGeometry(0.34, 0.8, 4, 7),
  new THREE.MeshStandardMaterial({ color: 0x324fbd, roughness: 0.9 }),
);
body.position.y = 0.91;
player.add(body);
const head = new THREE.Mesh(
  new THREE.SphereGeometry(0.22, 8, 6),
  new THREE.MeshStandardMaterial({ color: 0xe4b88f, roughness: 0.95 }),
);
head.position.y = 1.58;
player.add(head);
scene.add(player);

const cameraController = new CameraController(camera, player);
const carMesh = createPlayerVehicle();
scene.add(carMesh);
const vehicle = {
  active: false,
  heading: 0,
  speed: 0,
  position: new THREE.Vector3(-18, 0, 0),
  collisionCooldown: 0,
};
carMesh.position.copy(vehicle.position);
let cityLife = null;
let cityId = citySelect.value;
let city = getCityPreset(cityId);
let terrain = null;
let routeTarget = { ...city.objective };
let gpsWatchId = null;
let gpsFix = null;
let liveEvents = [];
let cityEvents = [];
let liveEventStatus = "Feed disattivato";
let liveEventVisuals = null;
let liveEventsService = null;
const worldSimulation = new WorldSimulation();
let worldSnapshot = worldSimulation.snapshot();
let worldCheck = 0;
const savedPlayerState = worldSimulation.getPlayerState();
const gameState = {
  health: 100,
  energy: 100,
  oxygen: 100,
  inWater: false,
  cash: savedPlayerState.cash,
  bank: 0,
  wantedLevel: 0,
  inventory: savedPlayerState.inventory,
  routeName: `Raggiungi il punto ${city.name}`,
};
let isInsideShop = false;
let publicServiceSite = null;
let shopInteractQueued = false;
let verticalVelocity = 0;
let grounded = true;
let jumpQueued = false;
let vehicleQueued = false;
let hornQueued = false;
let hornAudio = null;
let wantedCooldown = 0;
const keyState = new Set();
const clock = new THREE.Clock();
let previousGamepadButtons = [];
let lightingCheck = 0;
let isNight = false;

function createPlayerVehicle() {
  const car = new THREE.Group();
  const bodyMaterial = new THREE.MeshStandardMaterial({
    color: 0x3b83c5,
    roughness: 0.72,
    flatShading: true,
  });
  const glassMaterial = new THREE.MeshStandardMaterial({
    color: 0x8bb5c5,
    roughness: 0.45,
    flatShading: true,
  });
  const wheelMaterial = new THREE.MeshStandardMaterial({
    color: 0x262b30,
    roughness: 1,
    flatShading: true,
  });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2, 0.76, 4.1), bodyMaterial);
  chassis.position.y = 0.72;
  car.add(chassis);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.82, 1.85), glassMaterial);
  cabin.position.set(0, 1.43, 0.12);
  car.add(cabin);
  const wheelGeometry = new THREE.CylinderGeometry(0.42, 0.42, 0.3, 8);
  for (const x of [-1.02, 1.02]) {
    for (const z of [-1.25, 1.3]) {
      const wheel = new THREE.Mesh(wheelGeometry, wheelMaterial);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.42, z);
      car.add(wheel);
    }
  }
  return car;
}

function playHorn() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  hornAudio ||= new AudioContextClass();
  if (hornAudio.state === "suspended") hornAudio.resume();

  const oscillator = hornAudio.createOscillator();
  const gain = hornAudio.createGain();
  oscillator.type = "square";
  oscillator.frequency.setValueAtTime(390, hornAudio.currentTime);
  oscillator.frequency.setValueAtTime(470, hornAudio.currentTime + 0.08);
  gain.gain.setValueAtTime(0.0001, hornAudio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.045, hornAudio.currentTime + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, hornAudio.currentTime + 0.22);
  oscillator.connect(gain);
  gain.connect(hornAudio.destination);
  oscillator.start();
  oscillator.stop(hornAudio.currentTime + 0.23);
}

touch.setActionHandler((action) => {
  if (action !== "horn" || !vehicle.active) return;
  playHorn();
  hornQueued = true;
});

function localItalyHour() {
  return Number(new Intl.DateTimeFormat("it-IT", {
    timeZone: "Europe/Rome",
    hour: "2-digit",
    hourCycle: "h23",
  }).format(new Date()));
}

function syncLighting() {
  const hour = localItalyHour();
  const nextNight = hour < 6 || hour >= 20;
  if (nextNight === isNight) return;
  isNight = nextNight;
  const skyColor = isNight ? 0x18263a : 0x91b7bf;
  scene.background.setHex(skyColor);
  scene.fog.color.setHex(skyColor);
  sunlight.intensity = isNight ? 0.45 : 2.2;
}

function syncWorldSimulation(force = false) {
  worldSnapshot = worldSimulation.snapshot();
  const weather = worldSnapshot.weather;
  if (weather.type === "pioggia") {
    scene.fog.near = 58;
    scene.fog.far = 145;
  } else if (weather.type === "nebbia") {
    scene.fog.near = 24;
    scene.fog.far = 95;
  } else {
    scene.fog.near = 75;
    scene.fog.far = 175;
  }
  if (force) hud.showToast(`${weather.label} · ${worldSnapshot.dateInfo.season}`);
}

const weatherOverride = new URLSearchParams(globalThis.location?.search || "").get("worldWeather");
if (weatherOverride) worldSimulation.setWeatherOverride(weatherOverride);

function collidesWithBuildings(x, z, radius) {
  return (terrain?.userData.obstacles || []).some((obstacle) => {
    const closestX = Math.max(obstacle.x - obstacle.halfWidth, Math.min(x, obstacle.x + obstacle.halfWidth));
    const closestZ = Math.max(obstacle.z - obstacle.halfDepth, Math.min(z, obstacle.z + obstacle.halfDepth));
    return Math.hypot(x - closestX, z - closestZ) < radius;
  });
}

function canOccupy(x, z, radius) {
  if (isInsideShop) {
    const shop = terrain?.userData.shop;
    if (!shop) return false;
    const { minX, maxX, minZ, maxZ } = shop.interiorBounds;
    if (x - radius < minX || x + radius > maxX || z - radius < minZ || z + radius > maxZ) {
      return false;
    }
    return !shop.interiorColliders.some((obstacle) => {
      const closestX = Math.max(obstacle.x - obstacle.halfWidth, Math.min(x, obstacle.x + obstacle.halfWidth));
      const closestZ = Math.max(obstacle.z - obstacle.halfDepth, Math.min(z, obstacle.z + obstacle.halfDepth));
      return Math.hypot(x - closestX, z - closestZ) < radius;
    });
  }
  const onLand = isLandAtWorldPoint(x, z, cityId);
  const inCoastalWater = city.hasWater && Math.abs(x) <= 1450 && Math.abs(z) <= 1450;
  if (!onLand && !inCoastalWater) return false;
  if (onLand && collidesWithBuildings(x, z, radius)) return false;
  if (findLiveEventRoadblock(x, z, radius, cityEvents)) return false;
  if (!vehicle.active && Math.hypot(x - vehicle.position.x, z - vehicle.position.z) < radius + 2.4) {
    return false;
  }
  return true;
}

function refreshLiveCityState() {
  cityEvents = liveEvents.filter((event) => event.cityId === cityId);
  hud.renderLiveEvents(
    liveEvents,
    cityId,
    Boolean(liveEventsService?.enabled),
    liveEventStatus,
  );
  if (liveEvents.length && !liveEventVisuals) {
    liveEventVisuals = new LiveEventVisuals(THREE, scene);
  }
  liveEventVisuals?.setEvents(liveEvents, cityId);
}

function goToLiveEvent(event) {
  if (event.cityId !== cityId) setCity(event.cityId);
  routeTarget = { ...event.world };
  gameState.routeName = `Vai al luogo · ${event.title}`;
  hud.showToast(event.simulated ? "Avviso simulato · rotta impostata" : "Rotta verso l'avviso impostata");
}

liveEventsService = new LiveEventsService({
  onUpdate: (events) => {
    liveEvents = events;
    refreshLiveCityState();
  },
  onStatus: (status) => {
    liveEventStatus = status;
    refreshLiveCityState();
  },
});
hud.setLiveEventsHandlers(
  () => { void liveEventsService.setEnabled(!liveEventsService.enabled); },
  goToLiveEvent,
);

function setCity(nextCityId) {
  if (isInsideShop) {
    isInsideShop = false;
    hud.hideShop();
  }
  publicServiceSite = null;
  hud.hidePublicService();
  cityId = nextCityId;
  city = getCityPreset(cityId);
  if (terrain) {
    const previousShop = terrain.userData.shop;
    terrain.userData.publicInfrastructure?.userData.signTextures?.forEach((texture) => texture?.dispose());
    scene.remove(previousShop?.interior);
    previousShop?.signTexture.dispose();
    previousShop?.interior.traverse((object) => {
      object.geometry?.dispose();
      if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose());
      else object.material?.dispose();
    });
    scene.remove(terrain);
    terrain.traverse((object) => {
      object.geometry?.dispose();
      if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose());
      else object.material?.dispose();
    });
  }
  if (cityLife) {
    scene.remove(cityLife.group);
    cityLife.group.traverse((object) => {
      object.geometry?.dispose();
      if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose());
      else object.material?.dispose();
    });
  }
  terrain = createCityTerrain(THREE, cityId);
  scene.add(terrain);
  scene.add(terrain.userData.shop.interior);
  terrain.userData.shop.interior.visible = false;
  cityLife = createCityLife(THREE, cityId);
  scene.add(cityLife.group);
  player.position.set(0, 0, 0);
  player.visible = true;
  vehicle.active = false;
  vehicle.speed = 0;
  vehicle.heading = 0;
  vehicle.collisionCooldown = 0;
  vehicle.position.set(-18, 0, 0);
  carMesh.position.copy(vehicle.position);
  carMesh.visible = true;
  carMesh.rotation.y = vehicle.heading;
  cameraController.setVehicleMode(false);
  routeTarget = { ...city.objective };
  gameState.routeName = `Raggiungi il punto ${city.name}`;
  cameraController.reset();
  document.querySelector("#objective-name").textContent = `Raggiungi il punto ${city.name}`;
  citySelect.value = cityId;
  syncWorldSimulation();
  refreshLiveCityState();
  hud.showToast(`Sei a ${city.name}`);
}

function moveAllowed(x, z) {
  return canOccupy(x, z, 1.25);
}

function getShopOpeningStatus() {
  const shop = terrain?.userData.shop;
  return shop ? worldSnapshot.shops[shop.category] : null;
}

function refreshShopPanel() {
  const shop = terrain?.userData.shop;
  const openingStatus = getShopOpeningStatus();
  if (!shop || !openingStatus) return;
  hud.showShop(
    shop,
    openingStatus,
    gameState.inventory[shop.product.id] || 0,
    gameState.cash,
  );
}

function exitShop() {
  if (!isInsideShop) {
    hud.hideShop();
    return;
  }
  const shop = terrain.userData.shop;
  isInsideShop = false;
  terrain.visible = true;
  cityLife.group.visible = true;
  carMesh.visible = true;
  player.visible = true;
  player.position.set(shop.position.x, 0, shop.position.z + 15);
  hud.hideShop();
  cameraController.reset();
  hud.showToast(`Sei uscito da ${shop.name}`);
}

function enterShop() {
  const shop = terrain?.userData.shop;
  if (!shop || vehicle.active) {
    hud.showToast("Scendi dal veicolo prima di entrare.");
    return;
  }
  const distance = Math.hypot(
    player.position.x - shop.entrance.x,
    player.position.z - shop.entrance.z,
  );
  if (distance > 5) {
    hud.showToast("Avvicinati all'ingresso del negozio.");
    return;
  }
  const openingStatus = getShopOpeningStatus();
  if (!openingStatus?.open) {
    if (openingStatus) hud.showToast(openingStatus.label);
    return;
  }

  isInsideShop = true;
  terrain.visible = false;
  cityLife.group.visible = false;
  carMesh.visible = false;
  player.visible = true;
  player.position.set(shop.exit.x, 0, shop.exit.z);
  cameraController.reset();
  refreshShopPanel();
  hud.showToast(`Sei entrato in ${shop.name}`);
}

function interactWithShop() {
  const publicInfrastructure = terrain?.userData.publicInfrastructure;
  const nearbyPublicSite = findPublicInfrastructureSite(
    publicInfrastructure,
    player.position.x,
    player.position.z,
    5,
  );
  if (nearbyPublicSite) {
    publicServiceSite = nearbyPublicSite;
    hud.showPublicService(nearbyPublicSite);
    hud.showToast(`Ingresso servizio: ${nearbyPublicSite.name}`);
    return;
  }
  if (publicServiceSite) {
    publicServiceSite = null;
    hud.hidePublicService();
  }
  if (isInsideShop) {
    const shop = terrain.userData.shop;
    if (Math.hypot(player.position.x - shop.exit.x, player.position.z - shop.exit.z) > 4) {
      hud.showToast("Avvicinati all'uscita.");
      return;
    }
    exitShop();
    return;
  }
  enterShop();
}

function purchaseShopProduct() {
  if (!isInsideShop) return;
  const shop = terrain.userData.shop;
  const openingStatus = getShopOpeningStatus();
  if (!openingStatus?.open) {
    hud.showToast(openingStatus?.label || "Negozio chiuso.");
    refreshShopPanel();
    return;
  }
  if (gameState.cash < shop.product.price) {
    hud.showToast("Contanti insufficienti.");
    refreshShopPanel();
    return;
  }
  gameState.cash = Math.round((gameState.cash - shop.product.price) * 100) / 100;
  gameState.inventory[shop.product.id] = (gameState.inventory[shop.product.id] || 0) + 1;
  worldSimulation.savePlayerState(gameState);
  refreshShopPanel();
  hud.showToast(`Acquistato: ${shop.product.name}`);
}

function getKeyboardInput() {
  const right = keyState.has("d") || keyState.has("arrowright");
  const left = keyState.has("a") || keyState.has("arrowleft");
  const forward = keyState.has("w") || keyState.has("arrowup");
  const backward = keyState.has("s") || keyState.has("arrowdown");
  return {
    x: Number(right) - Number(left),
    y: Number(forward) - Number(backward),
    sprint: keyState.has("shift"),
  };
}

function getGamepadInput() {
  const gamepad = navigator.getGamepads?.().find(Boolean);
  if (!gamepad) {
    previousGamepadButtons = [];
    return {
      x: 0, y: 0, lookX: 0, lookY: 0, sprint: false,
      jump: false, horn: false, interact: false, vehicle: false,
      accelerate: false, brake: false,
    };
  }
  const deadzone = (value) => Math.abs(value) < 0.16 ? 0 : value;
  const pressed = gamepad.buttons.map((button) => Boolean(button?.pressed));
  const justPressed = (index) => Boolean(pressed[index] && !previousGamepadButtons[index]);
  previousGamepadButtons = pressed;
  return {
    x: deadzone(gamepad.axes[0] || 0),
    y: -deadzone(gamepad.axes[1] || 0),
    lookX: deadzone(gamepad.axes[2] || 0),
    lookY: deadzone(gamepad.axes[3] || 0),
    sprint: Boolean(gamepad.buttons[7]?.pressed),
    jump: justPressed(0),
    horn: justPressed(1),
    interact: justPressed(2),
    vehicle: justPressed(3),
    accelerate: Boolean(gamepad.buttons[7]?.pressed) || gamepad.axes[1] < -0.2,
    brake: Boolean(gamepad.buttons[6]?.pressed) || gamepad.axes[1] > 0.2,
  };
}

function combineAxis(keyboard, gamepad, touchAxis, axisName) {
  if (touchAxis !== 0) return touchAxis;
  const padValue = gamepad[axisName];
  return Math.abs(padValue) > 0 ? padValue : keyboard[axisName === "x" ? "x" : "y"];
}

function showUnavailableAction(action) {
  const messages = {
    interact: "Nessuna interazione disponibile qui.",
    vehicle: "Avvicinati al veicolo per entrare.",
  };
  hud.showToast(messages[action] || "Questa funzione non è ancora disponibile.");
}

function registerTrafficImpact(collision) {
  if (!collision || wantedCooldown > 0) return;
  wantedCooldown = 2.4;
  gameState.wantedLevel = Math.min(6, gameState.wantedLevel + 1);
  if (collision.type === "pedestrian") {
    gameState.health = Math.max(0, gameState.health - 7);
    hud.showToast("Urto con un pedone · livello ricercato aumentato");
  } else {
    hud.showToast("Urto con un veicolo · livello ricercato aumentato");
  }
}

function toggleVehicle() {
  if (vehicle.active) {
    if (Math.abs(vehicle.speed) > 2.5) {
      hud.showToast("Frena quasi fino a fermarti prima di uscire.");
      return;
    }
    const sideOffsets = [
      { x: Math.cos(vehicle.heading) * 3.5, z: -Math.sin(vehicle.heading) * 3.5 },
      { x: -Math.cos(vehicle.heading) * 3.5, z: Math.sin(vehicle.heading) * 3.5 },
      { x: Math.sin(vehicle.heading) * 5, z: Math.cos(vehicle.heading) * 5 },
    ];
    const exitPosition = sideOffsets
      .map((offset) => ({ x: vehicle.position.x + offset.x, z: vehicle.position.z + offset.z }))
      .find((point) => canOccupy(point.x, point.z, 1.2));
    if (!exitPosition) {
      hud.showToast("Non c'è spazio sicuro per uscire.");
      return;
    }
    vehicle.active = false;
    vehicle.speed = 0;
    player.position.set(exitPosition.x, 0, exitPosition.z);
    player.visible = true;
    carMesh.visible = true;
    cameraController.setVehicleMode(false);
    hud.showToast("Sei uscito dal veicolo");
    return;
  }

  const distance = Math.hypot(
    player.position.x - vehicle.position.x,
    player.position.z - vehicle.position.z,
  );
  if (distance > 20) {
    showUnavailableAction("vehicle");
    return;
  }
  vehicle.active = true;
  vehicle.speed = 0;
  player.position.copy(vehicle.position);
  player.visible = false;
  carMesh.visible = true;
  carMesh.rotation.y = vehicle.heading;
  cameraController.yaw = vehicle.heading;
  cameraController.setVehicleMode(true);
  hud.showToast("Sei al volante");
}

function updateVehicle(deltaSeconds, steering, accelerate, brake) {
  if (accelerate) vehicle.speed = Math.min(19, vehicle.speed + 9 * deltaSeconds);
  else vehicle.speed = Math.max(0, vehicle.speed - 2.6 * deltaSeconds);
  if (brake) vehicle.speed = Math.max(0, vehicle.speed - 16 * deltaSeconds);

  if (Math.abs(vehicle.speed) > 0.3) {
    vehicle.heading -= steering * Math.min(1, vehicle.speed / 4) * 0.92 * deltaSeconds;
  }
  const nextX = vehicle.position.x - Math.sin(vehicle.heading) * vehicle.speed * deltaSeconds;
  const nextZ = vehicle.position.z - Math.cos(vehicle.heading) * vehicle.speed * deltaSeconds;
  if (!canOccupy(nextX, nextZ, 2.7)) {
    vehicle.speed = -vehicle.speed * 0.18;
  } else {
    vehicle.position.set(nextX, 0, nextZ);
  }

  vehicle.collisionCooldown = Math.max(0, vehicle.collisionCooldown - deltaSeconds);
  const collision = getCityLifeCollision(cityLife, vehicle.position.x, vehicle.position.z, 1.6);
  if (collision && vehicle.collisionCooldown === 0) {
    vehicle.collisionCooldown = 1.4;
    vehicle.speed *= -0.22;
    registerTrafficImpact(collision);
  }
  carMesh.position.copy(vehicle.position);
  carMesh.rotation.y = vehicle.heading;
  player.position.copy(vehicle.position);
}

function update(deltaSeconds) {
  lightingCheck += deltaSeconds;
  worldCheck += deltaSeconds;
  if (lightingCheck >= 30) {
    syncLighting();
    lightingCheck = 0;
  }
  if (worldCheck >= 30) {
    syncWorldSimulation();
    worldCheck = 0;
    if (isInsideShop) refreshShopPanel();
  }
  wantedCooldown = Math.max(0, wantedCooldown - deltaSeconds);
  if (!isInsideShop) updateCityLife(cityLife, deltaSeconds, cityEvents, worldSnapshot);
  if (!isInsideShop) updatePublicInfrastructure(terrain?.userData.publicInfrastructure, deltaSeconds);
  liveEventVisuals?.update(deltaSeconds);
  const keyboard = getKeyboardInput();
  const gamepad = getGamepadInput();
  const moveX = combineAxis(keyboard, gamepad, touch.move.x, "x");
  const moveY = combineAxis(keyboard, gamepad, touch.move.y, "y");
  const sprinting = keyboard.sprint || gamepad.sprint || touch.sprinting;
  const cameraX = touch.look.x || gamepad.lookX;
  const cameraY = touch.look.y || gamepad.lookY;
  const previousX = player.position.x;
  const previousZ = player.position.z;
  cameraController.rotate(cameraX, cameraY, deltaSeconds);
  if (vehicle.active) {
    const accelerate = keyboard.y > 0 || gamepad.accelerate || touch.isHeld("accelerate") || moveY > 0.15;
    const brake = keyboard.y < 0 || gamepad.brake || touch.isHeld("brake") || moveY < -0.15;
    updateVehicle(deltaSeconds, moveX, accelerate, brake);
    cameraController.update(deltaSeconds, 0, 0, false, () => true);
  } else {
    cameraController.update(deltaSeconds, moveX, moveY, sprinting && gameState.energy > 0, moveAllowed);
    carMesh.position.copy(vehicle.position);
    carMesh.rotation.y = vehicle.heading;
  }

  const moving = Math.hypot(
    player.position.x - previousX,
    player.position.z - previousZ,
  ) > 0.001;
  if (!vehicle.active && sprinting && moving && gameState.energy > 0) {
    gameState.energy = Math.max(0, gameState.energy - 23 * deltaSeconds);
  } else if (!vehicle.active) {
    gameState.energy = Math.min(100, gameState.energy + 15 * deltaSeconds);
  }

  if (!vehicle.active && (jumpQueued || gamepad.jump || touch.consumePress("jump"))) {
    if (grounded) {
      verticalVelocity = 5.2;
      grounded = false;
    }
    jumpQueued = false;
  }
  touch.consumePress("accelerate");
  touch.consumePress("brake");
  if (touch.consumePress("vehicle") || gamepad.vehicle || vehicleQueued) toggleVehicle();
  vehicleQueued = false;
  if (touch.consumePress("interact") || gamepad.interact || shopInteractQueued) interactWithShop();
  shopInteractQueued = false;
  if (touch.consumePress("horn") || gamepad.horn) {
    if (vehicle.active) {
      if (!hornQueued) playHorn();
      hornQueued = false;
      hud.showToast("Beep!");
    }
  }

  gameState.inWater = city.hasWater
    && !isLandAtWorldPoint(player.position.x, player.position.z, cityId);
  if (gameState.inWater) {
    player.position.y = 0.35;
    verticalVelocity = 0;
    grounded = true;
    gameState.oxygen = Math.max(0, gameState.oxygen - 7 * deltaSeconds);
  } else {
    verticalVelocity -= 12 * deltaSeconds;
    player.position.y += verticalVelocity * deltaSeconds;
    if (player.position.y <= 0) {
      player.position.y = 0;
      verticalVelocity = 0;
      grounded = true;
    }
    if (!vehicle.active && moving) {
      registerTrafficImpact(getCityLifeCollision(cityLife, player.position.x, player.position.z, 1.1));
    }
    gameState.oxygen = Math.min(100, gameState.oxygen + 24 * deltaSeconds);
  }

  if (gameState.inWater && gameState.oxygen === 0) {
    gameState.health = Math.max(0, gameState.health - 8 * deltaSeconds);
  }
  if (gameState.health === 0) {
    if (vehicle.active) {
      vehicle.active = false;
      vehicle.speed = 0;
      vehicle.position.set(-18, 0, 0);
      carMesh.position.copy(vehicle.position);
      player.visible = true;
      cameraController.setVehicleMode(false);
    }
    player.position.set(0, 0, 0);
    gameState.health = 100;
    gameState.energy = Math.max(50, gameState.energy);
    gameState.oxygen = 100;
    gameState.inWater = false;
    hud.showToast("Sei tornato al punto di partenza.");
  }

  gameState.cash = Math.min(20_000, Math.max(0, gameState.cash));
  gameState.bank = Math.max(0, gameState.bank);
  gameState.wantedLevel = Math.min(6, Math.max(0, gameState.wantedLevel));
  const detour = resolveLiveEventDetour(player.position, routeTarget, cityEvents);
  const navigationTarget = detour || routeTarget;
  if (terrain?.userData.routeMarker) {
    terrain.userData.routeMarker.position.set(navigationTarget.x, 1.25, navigationTarget.z);
  }
  const playerLatLon = worldToLatLon(player.position.x, player.position.z, city.origin);
  hud.update({
    city: city.name,
    cityId,
    origin: city.origin,
    playerWorld: player.position,
    playerLatLon,
    routeTarget: navigationTarget,
    landRings: city.land,
    cameraYaw: cameraController.yaw,
    gameState,
    gpsWorld: gpsFix ? latLonToWorld(gpsFix.lat, gpsFix.lon, city.origin) : null,
    isNight,
    activeEvents: cityEvents,
    routeName: detour ? `${gameState.routeName} · deviazione` : gameState.routeName,
    worldSnapshot,
  });
}

function resizeRenderer() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const isTouch = window.matchMedia("(pointer: coarse)").matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isTouch ? 1.25 : 1.5));
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

window.addEventListener("resize", resizeRenderer);
window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  keyState.add(key);
  if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) event.preventDefault();
  if (key === " " && !event.repeat) jumpQueued = true;
  if (key === "e" && !event.repeat) vehicleQueued = true;
  if (key === "f" && !event.repeat) shopInteractQueued = true;
  if (key === "h" && !event.repeat && vehicle.active) {
    playHorn();
    hornQueued = true;
  }
});
window.addEventListener("keyup", (event) => keyState.delete(event.key.toLowerCase()));
window.addEventListener("blur", () => keyState.clear());

let previousMouseX = null;
let previousMouseY = null;
canvas.addEventListener("click", () => {
  if (matchMedia("(pointer: fine)").matches && document.pointerLockElement !== canvas) {
    canvas.requestPointerLock?.();
  }
});
document.addEventListener("mousemove", (event) => {
  if (document.pointerLockElement === canvas) {
    cameraController.rotate(event.movementX * 0.002, -event.movementY * 0.002, 1);
    return;
  }
  if (event.buttons === 1 && previousMouseX !== null) {
    cameraController.rotate((event.clientX - previousMouseX) * 0.006, (event.clientY - previousMouseY) * 0.006, 1);
  }
  previousMouseX = event.clientX;
  previousMouseY = event.clientY;
});
document.addEventListener("mouseup", () => {
  previousMouseX = null;
  previousMouseY = null;
});

citySelect.addEventListener("change", () => setCity(citySelect.value));
hud.setShopHandlers(purchaseShopProduct, exitShop);
hud.setPublicServiceHandlers(
  () => {
    if (!publicServiceSite) return;
    hud.showToast(`Informazioni richieste a ${publicServiceSite.name}`);
  },
  () => {
    publicServiceSite = null;
    hud.hidePublicService();
  },
);

hud.setRouteSelectionHandler((target) => {
  routeTarget = target;
  gameState.routeName = "Destinazione sulla mappa";
  if (terrain?.userData.routeMarker) {
    terrain.userData.routeMarker.position.set(target.x, 1.25, target.z);
  }
  hud.showToast("Rotta aggiornata");
});
hud.setCitySelectionHandler((nextCityId) => {
  if (nextCityId !== cityId) setCity(nextCityId);
});

gpsButton.addEventListener("click", () => {
  if (gpsWatchId !== null) {
    navigator.geolocation.clearWatch(gpsWatchId);
    gpsWatchId = null;
    gpsFix = null;
    gpsButton.setAttribute("aria-pressed", "false");
    gpsButton.setAttribute("aria-label", "Attiva GPS del dispositivo");
    document.querySelector("#status").textContent = "GPS dispositivo non attivo";
    return;
  }
  if (!navigator.geolocation) {
    hud.showToast("Questo browser non supporta la geolocalizzazione.");
    return;
  }

  gpsButton.setAttribute("aria-pressed", "true");
  gpsButton.setAttribute("aria-label", "Disattiva GPS del dispositivo");
  document.querySelector("#status").textContent = "In attesa del GPS…";
  gpsWatchId = navigator.geolocation.watchPosition((position) => {
    gpsFix = {
      lat: position.coords.latitude,
      lon: position.coords.longitude,
    };
    document.querySelector("#status").textContent =
      `GPS attivo · ±${Math.round(position.coords.accuracy)} m`;
  }, (error) => {
    navigator.geolocation.clearWatch(gpsWatchId);
    gpsWatchId = null;
    gpsFix = null;
    gpsButton.setAttribute("aria-pressed", "false");
    gpsButton.setAttribute("aria-label", "Attiva GPS del dispositivo");
    document.querySelector("#status").textContent = "GPS non disponibile";
    hud.showToast(`GPS: ${error.message}`);
  }, {
    enableHighAccuracy: false,
    maximumAge: 5000,
    timeout: 15000,
  });
});

window.addEventListener("pagehide", () => {
  if (gpsWatchId !== null) navigator.geolocation.clearWatch(gpsWatchId);
});

function animate() {
  const deltaSeconds = Math.min(clock.getDelta(), 0.05);
  update(deltaSeconds);
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

try {
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: "low-power",
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  resizeRenderer();
  syncLighting();
  setCity(cityId);
  animate();
} catch (error) {
  document.querySelector("#status").textContent = "Errore di avvio: WebGL o Three.js non disponibile.";
  console.error(error);
}
