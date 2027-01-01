export const WEATHER_TYPES = Object.freeze(["sereno", "nuvoloso", "pioggia", "nebbia", "vento"]);

export const SHOP_PROFILES = Object.freeze({
  supermarket: { label: "Supermercato", opens: "08:00", closes: "21:00", sunday: true },
  pharmacy: { label: "Farmacia", opens: "08:30", closes: "19:30", sunday: false },
  mall: { label: "Centro commerciale", opens: "10:00", closes: "22:00", sunday: true },
  electronics: { label: "Elettronica", opens: "09:30", closes: "19:30", sunday: false },
  clothing: { label: "Abbigliamento", opens: "09:30", closes: "20:00", sunday: false },
  bar: { label: "Bar", opens: "06:00", closes: "22:00", sunday: true },
  restaurant: { label: "Ristorante", opens: "11:30", closes: "23:30", sunday: true },
  pizzeria: { label: "Pizzeria", opens: "18:00", closes: "23:30", sunday: true },
  gelateria: { label: "Gelateria", opens: "12:00", closes: "23:30", sunday: true },
  dealership: { label: "Concessionario", opens: "09:00", closes: "19:00", sunday: false },
  workshop: { label: "Officina", opens: "08:00", closes: "18:30", sunday: false },
  hotel: { label: "Hotel", opens: "00:00", closes: "23:59", sunday: true },
});

const ITALIAN_HOLIDAYS = new Map([
  ["01-01", "Capodanno"], ["01-06", "Epifania"], ["04-25", "Liberazione"],
  ["05-01", "Festa dei lavoratori"], ["06-02", "Festa della Repubblica"],
  ["08-15", "Ferragosto"], ["11-01", "Ognissanti"], ["12-08", "Immacolata"],
  ["12-25", "Natale"], ["12-26", "Santo Stefano"],
]);

function pad(value) {
  return String(value).padStart(2, "0");
}

function minutesFromTime(time) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

export function getSeason(month) {
  if (month >= 3 && month <= 5) return "primavera";
  if (month >= 6 && month <= 8) return "estate";
  if (month >= 9 && month <= 11) return "autunno";
  return "inverno";
}

export function getItalianHoliday(date) {
  const parts = new Intl.DateTimeFormat("it-IT", {
    timeZone: "Europe/Rome",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  return ITALIAN_HOLIDAYS.get(`${month}-${day}`) || null;
}

export function getWorldDate(date = new Date()) {
  const italyParts = new Intl.DateTimeFormat("it-IT", {
    timeZone: "Europe/Rome",
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(date);
  const italyDate = new Intl.DateTimeFormat("it-IT", {
    timeZone: "Europe/Rome",
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
  const values = Object.fromEntries(italyParts
    .filter((part) => part.type !== "literal")
    .map((part) => [part.type, part.value]));
  const hour = Number(new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Rome",
    hour: "2-digit",
    hourCycle: "h23",
  }).format(date).replace(/[^0-9]/g, ""));
  const minute = Number(new Intl.DateTimeFormat("it-IT", {
    timeZone: "Europe/Rome",
    minute: "2-digit",
  }).format(date));
  const weekdayLabel = values.weekday?.toLowerCase?.() || "";
  const weekday = ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"]
    .indexOf(weekdayLabel);
  return {
    italyDate,
    hour,
    minute,
    weekday: weekday >= 0 ? weekday : date.getDay(),
    month: Number(values.month),
    season: getSeason(Number(values.month)),
    holiday: getItalianHoliday(date),
  };
}

export function getTrafficProfile(hour, weekday = 1, holiday = null) {
  if (holiday) return { multiplier: 0.68, label: "festiva" };
  if (weekday === 0) return { multiplier: 0.72, label: "bassa domenicale" };
  if ((hour >= 7 && hour <= 9) || (hour >= 17 && hour <= 19)) {
    return { multiplier: 1.28, label: "ora di punta" };
  }
  if ((hour >= 22 || hour < 6)) return { multiplier: 0.48, label: "traffico notturno" };
  if (hour >= 10 && hour <= 16) return { multiplier: 0.92, label: "traffico diurno" };
  return { multiplier: 0.76, label: "traffico moderato" };
}

export function getShopOpeningStatus(profileName, date = new Date()) {
  const profile = SHOP_PROFILES[profileName];
  if (!profile) return { open: false, label: "Attività sconosciuta" };
  const localParts = new Intl.DateTimeFormat("it-IT", {
    timeZone: "Europe/Rome",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const hour = Number(localParts.find((part) => part.type === "hour")?.value || 0);
  const minute = Number(localParts.find((part) => part.type === "minute")?.value || 0);
  const weekday = getWorldDate(date).weekday;
  const holiday = getItalianHoliday(date);
  if (!profile.sunday && weekday === 0) {
    return { open: false, label: `${profile.label} · chiuso domenica` };
  }
  if (holiday && ["01-01", "12-25"].includes(`${pad(getWorldDate(date).month)}-${pad(new Intl.DateTimeFormat("it-IT", {
    timeZone: "Europe/Rome",
    day: "2-digit",
  }).format(date))}`)) {
    return { open: false, label: `${profile.label} · chiuso: ${holiday}` };
  }
  const current = hour * 60 + minute;
  const open = current >= minutesFromTime(profile.opens) && current <= minutesFromTime(profile.closes);
  return {
    open,
    label: open
      ? `${profile.label} · aperto fino alle ${profile.closes}`
      : `${profile.label} · chiuso fino alle ${profile.opens}`,
  };
}

function hashNumber(seed) {
  let value = Math.abs(Number(seed) || 1) >>> 0;
  value ^= value << 13;
  value ^= value >>> 17;
  value ^= value << 5;
  return value >>> 0;
}

export function getLightweightWeather(date = new Date(), seed = "italia") {
  const hourBlock = Math.floor(Date.UTC(
    date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(),
  ) / 3_600_000 / 6);
  const seedValue = [...seed].reduce((total, character) => total + character.charCodeAt(0), 0);
  const sample = hashNumber(hourBlock + seedValue) % 100;
  const italyParts = new Intl.DateTimeFormat("it-IT", {
    timeZone: "Europe/Rome",
    month: "2-digit",
  }).formatToParts(date);
  const italyMonth = Number(italyParts.find((part) => part.type === "month")?.value
    || date.getMonth() + 1);
  const season = getSeason(italyMonth);
  let type = "sereno";
  if (season === "inverno" && sample < 22) type = "nebbia";
  else if (season === "autunno" && sample < 28) type = "pioggia";
  else if (season === "primavera" && sample < 18) type = "pioggia";
  else if (season === "estate" && sample < 10) type = "vento";
  else if (sample > 76) type = "nuvoloso";

  const wind = type === "vento" ? 38 : type === "pioggia" ? 24 : type === "nebbia" ? 8 : 14;
  return {
    type,
    label: type[0].toUpperCase() + type.slice(1),
    wind,
    temperature: season === "inverno" ? 7 : season === "primavera" ? 17
      : season === "estate" ? 29 : 15,
  };
}

export class WorldSimulation {
  constructor({
    now = () => new Date(),
    storage = globalThis.localStorage,
    seed = "italia",
  } = {}) {
    this.now = now;
    this.storage = storage;
    this.seed = seed;
    this.state = this.load();
  }

  load() {
    if (!this.storage) {
      return {
        weatherOverride: null,
        damagedRoads: [],
        restoredEvents: [],
        player: { cash: 25, inventory: {} },
      };
    }
    try {
      const saved = JSON.parse(this.storage.getItem("city-life-italia-world-v1") || "null");
      return {
        weatherOverride: saved?.weatherOverride || null,
        damagedRoads: Array.isArray(saved?.damagedRoads) ? saved.damagedRoads : [],
        restoredEvents: Array.isArray(saved?.restoredEvents) ? saved.restoredEvents : [],
        player: {
          cash: Number.isFinite(saved?.player?.cash)
            ? Math.max(0, Math.min(20_000, saved.player.cash))
            : 25,
          inventory: saved?.player?.inventory && typeof saved.player.inventory === "object"
            ? Object.fromEntries(Object.entries(saved.player.inventory)
              .filter(([id, count]) => /^[a-z0-9-]{1,40}$/.test(id)
                && Number.isInteger(count) && count > 0 && count <= 999))
            : {},
        },
      };
    } catch {
      return {
        weatherOverride: null,
        damagedRoads: [],
        restoredEvents: [],
        player: { cash: 25, inventory: {} },
      };
    }
  }

  save() {
    if (!this.storage) return;
    try {
      this.storage.setItem("city-life-italia-world-v1", JSON.stringify(this.state));
    } catch {
      // Persistenza opzionale: il gioco resta utilizzabile con storage bloccato.
    }
  }

  setWeatherOverride(type) {
    this.state.weatherOverride = WEATHER_TYPES.includes(type) ? type : null;
    this.save();
  }

  getPlayerState() {
    return {
      cash: this.state.player.cash,
      inventory: { ...this.state.player.inventory },
    };
  }

  savePlayerState(playerState) {
    this.state.player = {
      cash: Math.max(0, Math.min(20_000, Math.round(playerState.cash * 100) / 100)),
      inventory: Object.fromEntries(Object.entries(playerState.inventory)
        .filter(([id, count]) => /^[a-z0-9-]{1,40}$/.test(id)
          && Number.isInteger(count) && count > 0 && count <= 999)),
    };
    this.save();
  }

  restoreRoad(roadId) {
    this.state.damagedRoads = this.state.damagedRoads.filter((id) => id !== roadId);
    this.save();
  }

  damageRoad(roadId) {
    if (!this.state.damagedRoads.includes(roadId)) {
      this.state.damagedRoads.push(roadId);
      this.save();
    }
  }

  snapshot(date = this.now()) {
    const dateInfo = getWorldDate(date);
    const naturalWeather = getLightweightWeather(date, this.seed);
    const weather = this.state.weatherOverride
      ? { ...naturalWeather, type: this.state.weatherOverride, label: this.state.weatherOverride[0].toUpperCase() + this.state.weatherOverride.slice(1) }
      : naturalWeather;
    const weekday = dateInfo.weekday;
    const traffic = getTrafficProfile(dateInfo.hour, weekday, dateInfo.holiday);
    traffic.weatherMultiplier = weather.type === "pioggia" ? 0.82
      : weather.type === "nebbia" ? 0.68 : weather.type === "vento" ? 0.9 : 1;
    return {
      date,
      dateInfo,
      weather,
      traffic,
      shops: Object.fromEntries(Object.entries(SHOP_PROFILES).map(([key]) => [
        key,
        getShopOpeningStatus(key, date),
      ])),
      damagedRoads: [...this.state.damagedRoads],
    };
  }
}
