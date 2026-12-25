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
    };
    this.toastTimeout = 0;
    this.routeSelectionHandler = null;
    this.currentMapPlayerWorld = { x: 0, z: 0 };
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
    this.elements.objectiveName.textContent = gameState.routeName;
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
    });
  }

  drawMap({ cityId, playerWorld, routeTarget, landRings, cameraYaw, gpsWorld, isNight }) {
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
