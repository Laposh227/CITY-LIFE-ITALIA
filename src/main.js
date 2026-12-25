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
let cityId = citySelect.value;
let city = getCityPreset(cityId);
let terrain = null;
let routeTarget = { ...city.objective };
let gpsWatchId = null;
let gpsFix = null;
const gameState = {
  health: 100,
  energy: 100,
  oxygen: 100,
  inWater: false,
  cash: 0,
  bank: 0,
  wantedLevel: 0,
  routeName: `Raggiungi il punto ${city.name}`,
};
let verticalVelocity = 0;
let grounded = true;
let jumpQueued = false;
const keyState = new Set();
const clock = new THREE.Clock();
let previousGamepadButtons = [];
let lightingCheck = 0;
let isNight = false;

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

function setCity(nextCityId) {
  cityId = nextCityId;
  city = getCityPreset(cityId);
  if (terrain) {
    scene.remove(terrain);
    terrain.traverse((object) => {
      object.geometry?.dispose();
      if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose());
      else object.material?.dispose();
    });
  }
  terrain = createCityTerrain(THREE, cityId);
  scene.add(terrain);
  player.position.set(0, 0, 0);
  routeTarget = { ...city.objective };
  gameState.routeName = `Raggiungi il punto ${city.name}`;
  cameraController.reset();
  document.querySelector("#objective-name").textContent = `Raggiungi il punto ${city.name}`;
  citySelect.value = cityId;
  hud.showToast(`Sei a ${city.name}`);
}

function moveAllowed(x, z) {
  if (isLandAtWorldPoint(x, z, cityId)) return true;
  return city.hasWater && Math.abs(x) <= 1450 && Math.abs(z) <= 1450;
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
    return { x: 0, y: 0, lookX: 0, lookY: 0, sprint: false };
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
    interact: justPressed(2),
    vehicle: justPressed(3),
  };
}

function combineAxis(keyboard, gamepad, touchAxis, axisName) {
  if (touchAxis !== 0) return touchAxis;
  const padValue = gamepad[axisName];
  return Math.abs(padValue) > 0 ? padValue : keyboard[axisName === "x" ? "x" : "y"];
}

function showUnavailableAction(action) {
  const messages = {
    interact: "Non ci sono ancora interazioni in questa zona.",
    vehicle: "I veicoli non sono ancora implementati.",
  };
  hud.showToast(messages[action] || "Questa funzione non è ancora disponibile.");
}

function update(deltaSeconds) {
  lightingCheck += deltaSeconds;
  if (lightingCheck >= 30) {
    syncLighting();
    lightingCheck = 0;
  }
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
  cameraController.update(deltaSeconds, moveX, moveY, sprinting && gameState.energy > 0, moveAllowed);

  const moving = Math.hypot(
    player.position.x - previousX,
    player.position.z - previousZ,
  ) > 0.001;
  if (sprinting && moving && gameState.energy > 0) {
    gameState.energy = Math.max(0, gameState.energy - 23 * deltaSeconds);
  } else {
    gameState.energy = Math.min(100, gameState.energy + 15 * deltaSeconds);
  }

  if (jumpQueued || gamepad.jump || touch.consumePress("jump")) {
    if (grounded) {
      verticalVelocity = 5.2;
      grounded = false;
    }
    jumpQueued = false;
  }
  if (touch.consumePress("interact") || gamepad.interact) showUnavailableAction("interact");
  if (touch.consumePress("vehicle") || gamepad.vehicle) showUnavailableAction("vehicle");
  for (const action of ["accelerate", "brake", "horn"]) touch.consumePress(action);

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
    gameState.oxygen = Math.min(100, gameState.oxygen + 24 * deltaSeconds);
  }

  if (gameState.inWater && gameState.oxygen === 0) {
    gameState.health = Math.max(0, gameState.health - 8 * deltaSeconds);
  }
  if (gameState.health === 0) {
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
  const playerLatLon = worldToLatLon(player.position.x, player.position.z, city.origin);
  hud.update({
    city: city.name,
    cityId,
    origin: city.origin,
    playerWorld: player.position,
    playerLatLon,
    routeTarget,
    landRings: city.land,
    cameraYaw: cameraController.yaw,
    gameState,
    gpsWorld: gpsFix ? latLonToWorld(gpsFix.lat, gpsFix.lon, city.origin) : null,
    isNight,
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
  if (key === "e" && !event.repeat) showUnavailableAction("interact");
  if (key === "f" && !event.repeat) showUnavailableAction("vehicle");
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

hud.setRouteSelectionHandler((target) => {
  routeTarget = target;
  gameState.routeName = "Destinazione sulla mappa";
  if (terrain?.userData.routeMarker) {
    terrain.userData.routeMarker.position.set(target.x, 1.25, target.z);
  }
  hud.showToast("Rotta aggiornata");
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
