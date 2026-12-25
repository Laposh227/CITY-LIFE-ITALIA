import {
  CITY_PRESETS,
  isLandAtWorldPoint,
  latLonToWorld,
  worldToLatLon,
} from "./italyTerrain.js";

export const LIVE_EVENT_POLL_INTERVAL_MS = 5 * 60 * 1000;
export const LIVE_EVENT_TYPES = Object.freeze([
  "fire",
  "avalanche",
  "landslide",
  "weather",
  "accident",
]);

const MAX_EVENTS = 20;
const EVENT_LIFETIME_MS = 30 * 60 * 1000;
const GENERIC_TITLES = {
  fire: "Segnalazione incendio · prestare attenzione",
  avalanche: "Rischio valanga · strada interrotta",
  landslide: "Frana segnalata · strada interrotta",
  weather: "Allerta meteo · condizioni variabili",
  accident: "Incidente stradale · viabilità rallentata",
};

const SIMULATED_SCENARIOS = {
  roma: [
    { type: "fire", title: "SIMULAZIONE · Fumo segnalato, area da evitare", x: 280, z: -210 },
    { type: "accident", title: "SIMULAZIONE · Incidente, corsia rallentata", x: -350, z: 100 },
  ],
  milano: [
    { type: "weather", title: "SIMULAZIONE · Allerta meteo, guida con cautela", x: 310, z: -230 },
    { type: "accident", title: "SIMULAZIONE · Blocco stradale temporaneo", x: -320, z: 220 },
  ],
  venezia: [
    { type: "fire", title: "SIMULAZIONE · Intervento per incendio, zona cautelata", x: 600, z: 450 },
    { type: "weather", title: "SIMULAZIONE · Allerta meteo sulla laguna", x: 200, z: -250 },
  ],
  napoli: [
    { type: "fire", title: "SIMULAZIONE · Fumo visibile, evitare l'area", x: 500, z: 100 },
    { type: "accident", title: "SIMULAZIONE · Incidente, traffico rallentato", x: -400, z: -300 },
  ],
  cortina: [
    { type: "avalanche", title: "SIMULAZIONE · Rischio valanga, strada chiusa", x: 320, z: 260 },
    { type: "landslide", title: "SIMULAZIONE · Frana, deviazione necessaria", x: -350, z: 280 },
    { type: "weather", title: "SIMULAZIONE · Allerta meteo in quota", x: 180, z: -180 },
  ],
};

function genericTitle(type) {
  return GENERIC_TITLES[type];
}

function safeTitle(title, type) {
  if (typeof title !== "string") return genericTitle(type);
  const normalized = title.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  if (!normalized || normalized.length > 110
    || /\b(morti|morto|morta|vittime|cadaveri|feriti|ferito|ferita|uccisi|ucciso|dead|deaths|killed|casualties|fatalities|injured|wounded)\b/i.test(normalized)) {
    return genericTitle(type);
  }
  return normalized;
}

function validateEvent(candidate, now) {
  if (!candidate || typeof candidate !== "object") return null;
  const cityId = typeof candidate.cityId === "string" ? candidate.cityId : "";
  const type = LIVE_EVENT_TYPES.includes(candidate.type) ? candidate.type : null;
  const preset = CITY_PRESETS[cityId];
  const latitude = Number(candidate.lat);
  const longitude = Number(candidate.lon);
  if (!preset || !type || !Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return null;

  const world = latLonToWorld(latitude, longitude, preset.origin);
  if (Math.abs(world.x) > 1450 || Math.abs(world.z) > 1450) return null;
  if (type !== "weather" && !isLandAtWorldPoint(world.x, world.z, cityId)) return null;

  const expiresAt = candidate.expiresAt ? Date.parse(candidate.expiresAt) : now + EVENT_LIFETIME_MS;
  if (!Number.isFinite(expiresAt) || expiresAt <= now) return null;
  const id = typeof candidate.id === "string" && /^[\w.-]{1,80}$/.test(candidate.id)
    ? candidate.id
    : `${cityId}-${type}-${latitude.toFixed(4)}-${longitude.toFixed(4)}`;
  return {
    id,
    cityId,
    type,
    title: safeTitle(candidate.title, type),
    lat: latitude,
    lon: longitude,
    world,
    expiresAt,
    simulated: candidate.simulated === true,
    blocksRoad: type === "avalanche" || type === "landslide",
  };
}

export function normalizeLiveEventPayload(payload, now = Date.now()) {
  const candidates = Array.isArray(payload) ? payload : payload?.events;
  if (!Array.isArray(candidates)) return [];
  const seen = new Set();
  const events = [];
  for (const candidate of candidates) {
    const event = validateEvent(candidate, now);
    if (!event || seen.has(event.id)) continue;
    seen.add(event.id);
    events.push(event);
    if (events.length >= MAX_EVENTS) break;
  }
  return events;
}

export function createSimulatedEvents(now = Date.now()) {
  const expiresAt = now + EVENT_LIFETIME_MS;
  return Object.entries(SIMULATED_SCENARIOS).flatMap(([cityId, scenarios]) => {
    const preset = CITY_PRESETS[cityId];
    return scenarios.map((scenario) => {
      const coordinates = worldToLatLon(scenario.x, scenario.z, preset.origin);
      return validateEvent({
        id: `sim-${cityId}-${scenario.type}`,
        cityId,
        type: scenario.type,
        title: scenario.title,
        lat: coordinates.lat,
        lon: coordinates.lon,
        expiresAt: new Date(expiresAt).toISOString(),
        simulated: true,
      }, now);
    });
  }).filter(Boolean);
}

export function findLiveEventRoadblock(x, z, radius, events) {
  return events.find((event) => event.blocksRoad
    && Math.hypot(x - event.world.x, z - event.world.z) < radius + 18) || null;
}

export function resolveLiveEventDetour(start, destination, events) {
  const dx = destination.x - start.x;
  const dz = destination.z - start.z;
  const lengthSquared = dx * dx + dz * dz;
  for (const event of events) {
    if (!event.blocksRoad) continue;
    const destinationDistance = Math.hypot(
      destination.x - event.world.x,
      destination.z - event.world.z,
    );
    if (destinationDistance < 1) {
      const fromEventX = start.x - event.world.x;
      const fromEventZ = start.z - event.world.z;
      const distance = Math.hypot(fromEventX, fromEventZ);
      const angle = distance > 1
        ? Math.atan2(fromEventZ, fromEventX)
        : (indexForEvent(event) % 360) * Math.PI / 180;
      return {
        x: event.world.x + Math.cos(angle) * 34,
        z: event.world.z + Math.sin(angle) * 34,
        event,
      };
    }
    if (lengthSquared < 1) continue;

    const projection = Math.max(0, Math.min(1,
      ((event.world.x - start.x) * dx + (event.world.z - start.z) * dz) / lengthSquared));
    const nearestX = start.x + projection * dx;
    const nearestZ = start.z + projection * dz;
    const distance = Math.hypot(event.world.x - nearestX, event.world.z - nearestZ);
    if (distance >= 24) continue;
    const routeX = (destination.x - event.world.x) / destinationDistance;
    const routeZ = (destination.z - event.world.z) / destinationDistance;
    const passedEvent = (start.x - event.world.x) * routeX
      + (start.z - event.world.z) * routeZ;
    if (passedEvent > 30) continue;
    const direction = Math.sign(
      routeX * (start.z - event.world.z) - routeZ * (start.x - event.world.x),
    ) || 1;
    const sideX = -routeZ * direction;
    const sideZ = routeX * direction;
    return {
      x: event.world.x + routeX * 34 + sideX * 54,
      z: event.world.z + routeZ * 34 + sideZ * 54,
      event,
    };
  }
  return null;
}

function indexForEvent(event) {
  let hash = 0;
  for (const character of event.id) hash = (hash * 31 + character.charCodeAt(0)) | 0;
  return Math.abs(hash);
}

function getConfiguredEndpoint() {
  const configured = new URLSearchParams(globalThis.location?.search || "").get("liveEventsUrl");
  if (!configured) return null;
  try {
    const url = new URL(configured, globalThis.location?.href);
    if (!["https:", "http:"].includes(url.protocol)) return null;
    if (globalThis.location?.protocol === "https:" && url.protocol !== "https:") return null;
    return url.href;
  } catch {
    return null;
  }
}

export class LiveEventsService {
  constructor({
    endpointUrl = getConfiguredEndpoint(),
    fetchImpl = globalThis.fetch?.bind(globalThis),
    onUpdate = () => {},
    onStatus = () => {},
    pollIntervalMs = LIVE_EVENT_POLL_INTERVAL_MS,
    now = () => Date.now(),
  } = {}) {
    this.endpointUrl = endpointUrl;
    this.fetchImpl = fetchImpl;
    this.onUpdate = onUpdate;
    this.onStatus = onStatus;
    this.pollIntervalMs = pollIntervalMs;
    this.now = now;
    this.events = [];
    this.enabled = false;
    this.intervalId = null;
    this.polling = false;
    this.generation = 0;
  }

  async setEnabled(enabled) {
    if (this.enabled === enabled) return;
    this.enabled = enabled;
    this.generation += 1;
    const generation = this.generation;
    globalThis.clearInterval(this.intervalId);
    this.intervalId = null;

    if (!enabled) {
      this.events = [];
      this.onUpdate(this.events);
      this.onStatus("Feed disattivato");
      return;
    }

    this.onStatus(this.endpointUrl ? "Connessione alla fonte live…" : "Avvio feed simulato…");
    await this.poll(generation);
    if (this.enabled && this.generation === generation) {
      this.intervalId = globalThis.setInterval(() => this.poll(generation), this.pollIntervalMs);
    }
  }

  async poll(generation = this.generation) {
    if (!this.enabled || this.polling || generation !== this.generation) return;
    this.polling = true;
    try {
      const now = this.now();
      let events = [];
      let fallbackReason = null;
      if (this.endpointUrl && this.fetchImpl) {
        const controller = new AbortController();
        const timeoutId = globalThis.setTimeout(() => controller.abort(), 8000);
        try {
          const response = await this.fetchImpl(this.endpointUrl, {
            headers: { Accept: "application/json" },
            signal: controller.signal,
          });
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          events = normalizeLiveEventPayload(await response.json(), now);
          if (events.length === 0) fallbackReason = "nessun evento valido";
        } catch {
          fallbackReason = "fonte non raggiungibile o CORS";
        } finally {
          globalThis.clearTimeout(timeoutId);
        }
      } else if (this.endpointUrl) {
        fallbackReason = "fetch non disponibile";
      } else {
        fallbackReason = "URL del feed non configurato";
      }

      if (generation !== this.generation || !this.enabled) return;
      const isLive = events.length > 0;
      if (!isLive) {
        const activeFallbackEvents = this.events.filter(
          (event) => event.simulated && event.expiresAt > now,
        );
        events = activeFallbackEvents.length ? activeFallbackEvents : createSimulatedEvents(now);
      }
      this.events = events.filter((event) => event.expiresAt > now);
      this.onUpdate(this.events);
      this.onStatus(isLive
        ? "Fonte live · aggiornamento ricevuto"
        : `Simulazione · ${fallbackReason}`);
    } finally {
      this.polling = false;
    }
  }

  dispose() {
    this.enabled = false;
    this.generation += 1;
    globalThis.clearInterval(this.intervalId);
    this.intervalId = null;
    this.events = [];
  }
}
