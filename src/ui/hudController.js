import { latLonToWorld } from "../world/italyTerrain.js";

const formatEuro = (amount) => `€ ${new Intl.NumberFormat("it-IT").format(amount)}`;

export class HudController {
  constructor() {
    this.canvas = document.querySelector("#minimap");
    this.context = this.canvas.getContext("2d");
    this.elements = {
      city: document.querySelector("#map-city"),
      coordinates: document.querySelector("#coordinates"),
      distance: document.querySelector("#objective-distance"),
      objectiveName: document.querySelector("#objective-name"),
      theme: document.querySelector("#time-theme"),
      healthFill: document.querySelector("#health-fill"),
      healthValue: document.querySelector("#health-value"),
      energyFill: document.querySelector("#energy-fill"),
      energyValue: document.querySelector("#energy-value"),
      oxygenRow: document.querySelector("#oxygen-row"),
      oxygenFill: document.querySelector("#oxygen-fill"),
      oxygenValue: document.querySelector("#oxygen-value"),
      cash: document.querySelector("#cash-value"),
      bank: document.querySelector("#bank-value"),
      stars: document.querySelector("#stars"),
      toast: document.querySelector("#toast"),
      liveFeedToggle: document.querySelector("#live-feed-toggle"),
      newsMeta: document.querySelector("#news-meta"),
      newsTitle: document.querySelector("#news-title"),
      newsCount: document.querySelector("#news-count"),
      newsGo: document.querySelector("#news-go"),
      newsPrevious: document.querySelector("#news-previous"),
      newsNext: document.querySelector("#news-next"),
      mapAlert: document.querySelector("#map-alert"),
      worldTime: document.querySelector("#world-time"),
      worldWeather: document.querySelector("#world-weather"),
      worldSeason: document.querySelector("#world-season"),
      worldTraffic: document.querySelector("#world-traffic"),
    };
    this.toastTimeout = 0;
    this.routeSelectionHandler = null;
    this.liveEventsHandler = null;
    this.newsGoHandler = null;
    this.newsEvents = [];
    this.newsIndex = 0;
    this.newsCityId = null;
    this.newsEnabled = false;
    this.currentMapPlayerWorld = { x: 0, z: 0 };
    this.elements.liveFeedToggle.addEventListener("click", () => this.liveEventsHandler?.());
    this.elements.newsGo.addEventListener("click", () => {
      const event = this.newsEvents[this.newsIndex];
      if (event) this.newsGoHandler?.(event);
    });
    this.elements.newsPrevious.addEventListener("click", () => this.shiftNews(-1));
    this.elements.newsNext.addEventListener("click", () => this.shiftNews(1));
    this.canvas.addEventListener("click", (event) => {
      if (!this.routeSelectionHandler) return;
      const bounds = this.canvas.getBoundingClientRect();
      const x = ((event.clientX - bounds.left) / bounds.width) * this.canvas.width;
      const y = ((event.clientY - bounds.top) / bounds.height) * this.canvas.height;
      const scale = Math.min(this.canvas.width, this.canvas.height) / 2500;
      this.routeSelectionHandler({
        x: this.currentMapPlayerWorld.x + (x - this.canvas.width / 2) / scale,
        z: this.currentMapPlayerWorld.z + (y - this.canvas.height / 2) / scale,
      });
    });
  }

  setRouteSelectionHandler(handler) {
    this.routeSelectionHandler = handler;
  }

  setLiveEventsHandlers(toggleHandler, goHandler) {
    this.liveEventsHandler = toggleHandler;
    this.newsGoHandler = goHandler;
  }

  renderLiveEvents(events, cityId, enabled, status) {
    const currentId = this.newsEvents[this.newsIndex]?.id;
    this.newsEvents = events.filter((event) => event.cityId === cityId);
    this.newsCityId = cityId;
    this.newsEnabled = enabled;
    const preservedIndex = this.newsEvents.findIndex((event) => event.id === currentId);
    this.newsIndex = preservedIndex >= 0
      ? preservedIndex
      : Math.min(this.newsIndex, Math.max(0, this.newsEvents.length - 1));
    this.elements.liveFeedToggle.textContent = enabled ? "Feed ON" : "Feed OFF";
    this.elements.liveFeedToggle.setAttribute("aria-pressed", String(enabled));
    this.elements.liveFeedToggle.title = status;
    this.elements.liveFeedToggle.setAttribute("aria-label", `${enabled ? "Disattiva" : "Attiva"} feed notizie`);
    const event = this.newsEvents[this.newsIndex];
    if (!event) {
      this.elements.newsMeta.textContent = enabled ? "Nessun avviso in questa città" : "Feed disattivato";
      this.elements.newsTitle.textContent = enabled ? status : "Attiva il feed per ricevere avvisi.";
      this.elements.newsCount.textContent = "—";
    } else {
      const cityNames = {
        roma: "Roma",
        milano: "Milano",
        venezia: "Venezia",
        napoli: "Napoli",
        cortina: "Cortina",
      };
      const categoryNames = {
        fire: "INCENDIO",
        avalanche: "VALANGA",
        landslide: "FRANA",
        weather: "METEO",
        accident: "VIABILITÀ",
      };
      this.elements.newsMeta.textContent =
        `${event.simulated ? "SIMULAZIONE" : "LIVE"} · ${categoryNames[event.type]} · ${cityNames[cityId]}`;
      this.elements.newsTitle.textContent = event.title;
      this.elements.newsCount.textContent = `${this.newsIndex + 1}/${this.newsEvents.length}`;
    }
    this.elements.newsGo.disabled = !event;
    this.elements.newsPrevious.disabled = this.newsEvents.length < 2;
    this.elements.newsNext.disabled = this.newsEvents.length < 2;
    this.elements.mapAlert.hidden = this.newsEvents.length === 0;
    this.elements.mapAlert.textContent = this.newsEvents.length
      ? `! ${this.newsEvents.length} AVVISI`
      : "";
  }

  shiftNews(direction) {
    if (this.newsEvents.length < 2) return;
    this.newsIndex = (this.newsIndex + direction + this.newsEvents.length) % this.newsEvents.length;
    this.renderLiveEvents(
      this.newsEvents,
      this.newsCityId,
      this.newsEnabled,
      this.elements.liveFeedToggle.title,
    );
  }

  update({
    city,
    cityId,
    origin,
    playerWorld,
    playerLatLon,
    routeTarget,
    landRings,
    cameraYaw,
    gameState,
    gpsWorld,
    isNight,
    activeEvents = [],
    routeName = gameState.routeName,
    worldSnapshot = null,
  }) {
    const distance = Math.hypot(
      routeTarget.x - playerWorld.x,
      routeTarget.z - playerWorld.z,
    );
    const bearing = (Math.atan2(
      routeTarget.x - playerWorld.x,
      -(routeTarget.z - playerWorld.z),
    ) * 180 / Math.PI + 360) % 360;
    const directions = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
    const direction = directions[Math.round(bearing / 45) % directions.length];
    this.elements.city.textContent = city;
    this.elements.coordinates.textContent =
      `Lat ${playerLatLon.lat.toFixed(5)} · Lon ${playerLatLon.lon.toFixed(5)}`;
    this.elements.objectiveName.textContent = routeName;
    this.elements.distance.textContent = distance < 1
      ? "Destinazione raggiunta"
      : `${direction} · ${Math.round(distance)} m`;
    this.elements.healthFill.style.width = `${Math.round(gameState.health)}%`;
    this.elements.healthValue.textContent = String(Math.round(gameState.health));
    this.elements.energyFill.style.width = `${Math.round(gameState.energy)}%`;
    this.elements.energyValue.textContent = String(Math.round(gameState.energy));
    this.elements.oxygenRow.hidden = !gameState.inWater;
    this.elements.oxygenFill.style.width = `${Math.round(gameState.oxygen)}%`;
    this.elements.oxygenValue.textContent = String(Math.round(gameState.oxygen));
    this.elements.cash.textContent = formatEuro(gameState.cash);
    this.elements.bank.textContent = formatEuro(gameState.bank);
    const wantedLevel = Math.round(gameState.wantedLevel);
    this.elements.stars.textContent = "★".repeat(wantedLevel) + "☆".repeat(6 - wantedLevel);
    this.elements.stars.setAttribute("aria-label", `Ricercato: ${wantedLevel} stelle`);
    this.elements.theme.textContent = isNight ? "NOTTE" : "GIORNO";
    if (worldSnapshot) {
      const { dateInfo, weather, traffic } = worldSnapshot;
      this.elements.worldTime.textContent =
        `${String(dateInfo.hour).padStart(2, "0")}:${String(dateInfo.minute).padStart(2, "0")}`;
      this.elements.worldWeather.textContent =
        `${weather.label} · ${weather.temperature}°C · vento ${weather.wind} km/h`;
      this.elements.worldSeason.textContent =
        `${dateInfo.season[0].toUpperCase()}${dateInfo.season.slice(1)}${dateInfo.holiday ? ` · ${dateInfo.holiday}` : ""}`;
      this.elements.worldTraffic.textContent = traffic.label;
    }

    const geoPlayer = latLonToWorld(playerLatLon.lat, playerLatLon.lon, origin);
    this.currentMapPlayerWorld = geoPlayer;
    this.drawMap({
      cityId,
      playerWorld: geoPlayer,
      routeTarget,
      landRings,
      cameraYaw,
      gpsWorld,
      isNight,
      activeEvents,
    });
  }

  drawMap({ cityId, playerWorld, routeTarget, landRings, cameraYaw, gpsWorld, isNight, activeEvents }) {
    const { width, height } = this.canvas;
    const context = this.context;
    const centerX = width / 2;
    const centerY = height / 2;
    const scale = Math.min(width, height) / 2500;
    context.clearRect(0, 0, width, height);
    const dayMapColors = {
      roma: "#28392f",
      milano: "#303b38",
      venezia: "#164f62",
      napoli: "#1f5560",
      cortina: "#314138",
    };
    const nightMapColors = {
      roma: "#18291f",
      milano: "#1b2826",
      venezia: "#102a3c",
      napoli: "#102e38",
      cortina: "#172720",
    };
    context.fillStyle = isNight ? nightMapColors[cityId] : dayMapColors[cityId];
    context.fillRect(0, 0, width, height);

    context.save();
    context.translate(centerX, centerY);
    context.scale(scale, scale);
    context.fillStyle = isNight ? "#3d5140" : "#788866";
    context.strokeStyle = isNight ? "#71816b" : "#b1bd90";
    context.lineWidth = 4;
    context.beginPath();
    for (const ring of landRings) {
      ring.forEach(([x, z], index) => {
        if (index === 0) context.moveTo(x - playerWorld.x, z - playerWorld.z);
        else context.lineTo(x - playerWorld.x, z - playerWorld.z);
      });
      context.closePath();
    }
    context.fill("evenodd");
    context.stroke();

    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(routeTarget.x - playerWorld.x, routeTarget.z - playerWorld.z);
    context.strokeStyle = isNight ? "#77f0dd" : "#65e6cc";
    context.lineWidth = 9;
    context.setLineDash([20, 12]);
    context.stroke();
    context.setLineDash([]);

    context.beginPath();
    context.arc(routeTarget.x - playerWorld.x, routeTarget.z - playerWorld.z, 32, 0, Math.PI * 2);
    context.fillStyle = "#ffc85c";
    context.fill();
    context.restore();

    if (gpsWorld) {
      const gpsX = centerX + (gpsWorld.x - playerWorld.x) * scale;
      const gpsY = centerY + (gpsWorld.z - playerWorld.z) * scale;
      if (gpsX >= 0 && gpsX <= width && gpsY >= 0 && gpsY <= height) {
        context.beginPath();
        context.arc(gpsX, gpsY, 7, 0, Math.PI * 2);
        context.fillStyle = "#ff8c57";
        context.fill();
        context.strokeStyle = "#fff4e8";
        context.lineWidth = 2;
        context.stroke();
      }
    }

    const eventColors = {
      fire: "#ff7043",
      avalanche: "#e5eff0",
      landslide: "#c7a47d",
      weather: "#e8ce6a",
      accident: "#ff6262",
    };
    for (const event of activeEvents) {
      const eventX = centerX + (event.world.x - playerWorld.x) * scale;
      const eventY = centerY + (event.world.z - playerWorld.z) * scale;
      if (eventX < 0 || eventX > width || eventY < 0 || eventY > height) continue;
      context.beginPath();
      context.arc(eventX, eventY, 7, 0, Math.PI * 2);
      context.fillStyle = eventColors[event.type] || "#ffd17a";
      context.fill();
      context.strokeStyle = "#14201f";
      context.lineWidth = 2;
      context.stroke();
    }

    context.save();
    context.translate(centerX, centerY);
    context.rotate(cameraYaw);
    context.beginPath();
    context.moveTo(0, -17);
    context.lineTo(11, 12);
    context.lineTo(0, 7);
    context.lineTo(-11, 12);
    context.closePath();
    context.fillStyle = "#f4fff5";
    context.strokeStyle = "#164f62";
    context.lineWidth = 2;
    context.fill();
    context.stroke();
    context.restore();
    context.fillStyle = isNight ? "#eef3e3" : "#24352f";
    context.font = "bold 13px sans-serif";
    context.fillText("N", width - 15, 15);
  }

  showToast(message) {
    this.elements.toast.textContent = message;
    this.elements.toast.classList.add("visible");
    window.clearTimeout(this.toastTimeout);
    this.toastTimeout = window.setTimeout(() => {
      this.elements.toast.classList.remove("visible");
    }, 1700);
  }
}
