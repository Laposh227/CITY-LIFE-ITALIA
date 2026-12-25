const buttonIds = {
  jump: "jump-button",
  sprint: "sprint-button",
  interact: "interact-button",
  vehicle: "vehicle-button",
  accelerate: "accelerate-button",
  brake: "brake-button",
  horn: "horn-button",
};

export class TouchControls {
  constructor() {
    this.move = { x: 0, y: 0 };
    this.look = { x: 0, y: 0 };
    this.sprinting = false;
    this.presses = new Set();
    this.held = new Set();
    this.actionHandler = null;
    this.bindStick("move-stick", this.move);
    this.bindStick("look-stick", this.look);

    for (const [action, id] of Object.entries(buttonIds)) {
      const button = document.getElementById(id);
      if (!button) continue;
      const press = (event) => {
        event.preventDefault();
        if (button.disabled) return;
        button.setPointerCapture(event.pointerId);
        this.presses.add(action);
        this.held.add(action);
        if (action === "sprint") this.sprinting = true;
        this.actionHandler?.(action);
      };
      const release = () => {
        this.held.delete(action);
        if (action === "sprint") this.sprinting = false;
      };
      button.addEventListener("pointerdown", press);
      button.addEventListener("pointerup", release);
      button.addEventListener("pointercancel", release);
      button.addEventListener("lostpointercapture", release);
    }
  }

  bindStick(id, axis) {
    const stick = document.getElementById(id);
    const knob = stick.querySelector(".stick-knob");
    const pointers = new Map();

    const update = (event) => {
      const bounds = stick.getBoundingClientRect();
      const radius = Math.min(bounds.width, bounds.height) * 0.34;
      const dx = event.clientX - (bounds.left + bounds.width / 2);
      const dy = event.clientY - (bounds.top + bounds.height / 2);
      const length = Math.hypot(dx, dy);
      const magnitude = Math.min(length / radius, 1);
      axis.x = length > 0 ? (dx / length) * magnitude : 0;
      axis.y = length > 0 ? (-dy / length) * magnitude : 0;
      const knobRadius = bounds.width * 0.27;
      knob.style.left = `calc(50% + ${axis.x * knobRadius}px)`;
      knob.style.top = `calc(50% - ${axis.y * knobRadius}px)`;
    };

    stick.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      stick.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, true);
      update(event);
    });
    stick.addEventListener("pointermove", (event) => {
      if (pointers.has(event.pointerId)) update(event);
    });
    const release = (event) => {
      pointers.delete(event.pointerId);
      if (pointers.size === 0) {
        axis.x = 0;
        axis.y = 0;
        knob.style.left = "50%";
        knob.style.top = "50%";
      }
    };
    stick.addEventListener("pointerup", release);
    stick.addEventListener("pointercancel", release);
    stick.addEventListener("lostpointercapture", release);
  }

  consumePress(action) {
    if (!this.presses.has(action)) return false;
    this.presses.delete(action);
    return true;
  }

  isHeld(action) {
    return this.held.has(action);
  }

  setActionHandler(handler) {
    this.actionHandler = handler;
  }
}
