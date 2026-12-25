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
      theme: document.querySelector("#time-theme"),
      healthFill: document.querySelector("#health-fill"),
      healthValue: document.querySelector("#health-value"),
      staminaFill: document.querySelector("#stamina-fill"),
      staminaValue: document.querySelector("#stamina-value"),
      oxygenRow: document.querySelector("#oxygen-row"),
      oxygenFill: document.querySelector("#oxygen-fill"),
      oxygenValue: document.querySelector("#oxygen-value"),
      toast: document.querySelector("#toast"),
    };
    this.toastTimeout = 0;
  }

  update({
    city,
    cityId,
    origin,
    playerWorld,
    playerLatLon,
    targetWorld,
    landRings,
    stamina,
    inWater,
    oxygen,
    isNight,
  }) {
    const distance = Math.hypot(
      targetWorld.x - playerWorld.x,
      targetWorld.z - playerWorld.z,
    );
    this.elements.city.textContent = city;
    this.elements.coordinates.textContent =
      `Lat ${playerLatLon.lat.toFixed(5)} · Lon ${playerLatLon.lon.toFixed(5)}`;
    this.elements.distance.textContent = `${Math.round(distance)} m rimanenti`;
    this.elements.healthFill.style.width = "100%";
    this.elements.healthValue.textContent = "100";
    this.elements.staminaFill.style.width = `${Math.round(stamina)}%`;
    this.elements.staminaValue.textContent = String(Math.round(stamina));
    this.elements.oxygenRow.hidden = !inWater;
    this.elements.oxygenFill.style.width = `${Math.round(oxygen)}%`;
    this.elements.oxygenValue.textContent = String(Math.round(oxygen));
    this.elements.theme.textContent = isNight ? "NOTTE" : "GIORNO";

    const geoPlayer = latLonToWorld(playerLatLon.lat, playerLatLon.lon, origin);
    this.drawMap({ cityId, playerWorld: geoPlayer, targetWorld, landRings });
  }

  drawMap({ cityId, playerWorld, targetWorld, landRings }) {
    const { width, height } = this.canvas;
    const context = this.context;
    const centerX = width / 2;
    const centerY = height / 2;
    const scale = Math.min(width, height) / 2500;
    context.clearRect(0, 0, width, height);
    context.fillStyle = cityId === "venezia" || cityId === "napoli" ? "#164f62" : "#27392f";
    context.fillRect(0, 0, width, height);

    context.save();
    context.translate(centerX, centerY);
    context.scale(scale, scale);
    context.fillStyle = "#788866";
    context.strokeStyle = "#b1bd90";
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
    context.lineTo(targetWorld.x - playerWorld.x, targetWorld.z - playerWorld.z);
    context.strokeStyle = "#65e6cc";
    context.lineWidth = 9;
    context.setLineDash([20, 12]);
    context.stroke();
    context.setLineDash([]);

    context.beginPath();
    context.arc(targetWorld.x - playerWorld.x, targetWorld.z - playerWorld.z, 32, 0, Math.PI * 2);
    context.fillStyle = "#ffc85c";
    context.fill();
    context.beginPath();
    context.arc(0, 0, 38, 0, Math.PI * 2);
    context.fillStyle = "#f4fff5";
    context.strokeStyle = "#164f62";
    context.lineWidth = 7;
    context.fill();
    context.stroke();
    context.restore();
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
