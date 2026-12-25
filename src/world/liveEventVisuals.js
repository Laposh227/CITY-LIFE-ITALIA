const VISUAL_CAPACITY = 20;
const UPDATE_INTERVAL_SECONDS = 0.2;

function setInstance(THREE, mesh, index, position, scale, rotation = 0) {
  const dummy = mesh.userData.dummy;
  dummy.position.set(position.x, position.y, position.z);
  dummy.rotation.set(0, rotation, 0);
  dummy.scale.set(scale.x, scale.y, scale.z);
  dummy.updateMatrix();
  mesh.setMatrixAt(index, dummy.matrix);
}

function makePool(THREE, geometry, material, capacity = VISUAL_CAPACITY) {
  const mesh = new THREE.InstancedMesh(geometry, material, capacity);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.userData.dummy = new THREE.Object3D();
  mesh.count = 0;
  return mesh;
}

export class LiveEventVisuals {
  constructor(THREE, scene) {
    this.THREE = THREE;
    this.group = new THREE.Group();
    this.elapsed = 0;
    this.updateAccumulator = UPDATE_INTERVAL_SECONDS;
    this.cityId = null;
    this.events = [];
    this.pools = {
      fire: makePool(
        THREE,
        new THREE.SphereGeometry(1, 7, 5),
        new THREE.MeshBasicMaterial({ color: 0xff7437, transparent: true, opacity: 0.82 }),
      ),
      smoke: makePool(
        THREE,
        new THREE.SphereGeometry(1, 6, 4),
        new THREE.MeshBasicMaterial({ color: 0x50575b, transparent: true, opacity: 0.38 }),
        VISUAL_CAPACITY * 2,
      ),
      blockage: makePool(
        THREE,
        new THREE.BoxGeometry(12, 2, 5),
        new THREE.MeshStandardMaterial({ color: 0x696b68, roughness: 1, flatShading: true }),
      ),
      weather: makePool(
        THREE,
        new THREE.SphereGeometry(1, 7, 5),
        new THREE.MeshStandardMaterial({ color: 0x879297, roughness: 1, flatShading: true }),
      ),
      redLight: makePool(
        THREE,
        new THREE.SphereGeometry(0.5, 6, 4),
        new THREE.MeshBasicMaterial({ color: 0xff4338 }),
      ),
      blueLight: makePool(
        THREE,
        new THREE.SphereGeometry(0.5, 6, 4),
        new THREE.MeshBasicMaterial({ color: 0x54a9ff }),
      ),
    };
    this.group.add(...Object.values(this.pools));
    scene.add(this.group);
  }

  setEvents(events, cityId) {
    this.events = events;
    this.cityId = cityId;
    this.updateAccumulator = UPDATE_INTERVAL_SECONDS;
    this.update(0);
  }

  update(deltaSeconds) {
    this.elapsed += deltaSeconds;
    this.updateAccumulator += deltaSeconds;
    if (this.updateAccumulator < UPDATE_INTERVAL_SECONDS) return;
    this.updateAccumulator = 0;

    const active = this.events
      .filter((event) => event.cityId === this.cityId)
      .slice(0, VISUAL_CAPACITY);
    const counts = Object.fromEntries(Object.keys(this.pools).map((name) => [name, 0]));
    const { fire, smoke, blockage, weather, redLight, blueLight } = this.pools;

    for (const event of active) {
      const { x, z } = event.world;
      if (event.type === "fire") {
        const index = counts.fire++;
        const flicker = Math.sin(this.elapsed * 5 + index) * 0.2;
        setInstance(this.THREE, fire, index,
          { x, y: 1.4 + flicker, z }, { x: 2.5, y: 2 + flicker, z: 2.5 });
        for (let layer = 0; layer < 2; layer += 1) {
          setInstance(this.THREE, smoke, counts.smoke++,
            { x, y: 4.2 + layer * 3.4 + Math.sin(this.elapsed * 1.2 + index + layer) * 0.5, z },
            { x: 2.3 + layer * 0.8, y: 2.4 + layer * 0.8, z: 2.3 + layer * 0.8 });
        }
      } else if (event.type === "avalanche" || event.type === "landslide") {
        setInstance(this.THREE, blockage, counts.blockage++,
          { x, y: 1, z }, { x: 1, y: 1, z: 1 }, Math.sin(indexForEvent(event)) * 0.22);
      } else if (event.type === "accident") {
        const index = counts.blockage++;
        setInstance(this.THREE, blockage, index,
          { x, y: 0.9, z }, { x: 0.8, y: 0.65, z: 0.55 });
        const flash = Math.sin(this.elapsed * 8) > 0;
        setInstance(this.THREE, redLight, counts.redLight++,
          { x: x - 3, y: flash ? 2.1 : 1.4, z }, { x: 0.75, y: 0.75, z: 0.75 });
        setInstance(this.THREE, blueLight, counts.blueLight++,
          { x: x + 3, y: flash ? 1.4 : 2.1, z }, { x: 0.75, y: 0.75, z: 0.75 });
      } else if (event.type === "weather") {
        setInstance(this.THREE, weather, counts.weather++,
          { x, y: 14, z }, { x: 5.5, y: 2.1, z: 4.2 });
      }
    }

    for (const [name, mesh] of Object.entries(this.pools)) {
      mesh.count = counts[name];
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}

function indexForEvent(event) {
  let hash = 0;
  for (const character of event.id) hash = (hash * 31 + character.charCodeAt(0)) | 0;
  return hash;
}
