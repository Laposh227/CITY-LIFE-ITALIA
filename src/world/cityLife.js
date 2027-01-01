const ROUTES = {
  roma: {
    cars: [[-520, -360], [520, -360], [520, 360], [-520, 360]],
    pedestrians: [[-120, -90], [120, -90], [120, 90], [-120, 90]],
  },
  milano: {
    cars: [[-560, -420], [560, -420], [560, 420], [-560, 420]],
    pedestrians: [[-170, 0], [0, -170], [170, 0], [0, 170]],
  },
  venezia: {
    cars: [[-800, -600], [0, -800], [600, -600], [700, 0], [600, 600], [-600, 700], [-800, 0]],
    pedestrians: [[180, -100], [280, -100], [280, 100], [180, 100]],
  },
  napoli: {
    cars: [[-500, 100], [700, 100], [700, -500], [-500, -500]],
    pedestrians: [[-180, -100], [0, -180], [180, -100], [180, 100], [0, 180], [-180, 100]],
  },
  cortina: {
    cars: [[-560, -400], [560, -400], [560, 400], [-560, 400]],
    pedestrians: [[-180, -100], [0, -180], [180, -100], [180, 100], [0, 180], [-180, 100]],
  },
};

const routeMetrics = new WeakMap();
const PEDESTRIAN_COLORS = [0xe4c88b, 0x7eb0a1, 0xd08a78, 0x9b98c7, 0xb9c6dc];
const VEHICLE_TYPES = ["car", "car", "motorcycle", "bus", "truck", "car", "car", "motorcycle"];

function getRouteMetrics(route) {
  let metrics = routeMetrics.get(route);
  if (metrics) return metrics;
  const lengths = route.map((point, index) => {
    const next = route[(index + 1) % route.length];
    return Math.hypot(next[0] - point[0], next[1] - point[1]);
  });
  metrics = {
    lengths,
    total: lengths.reduce((total, length) => total + length, 0),
  };
  routeMetrics.set(route, metrics);
  return metrics;
}

function sampleRoute(route, distance) {
  const { lengths, total: routeLength } = getRouteMetrics(route);

  let remaining = ((distance % routeLength) + routeLength) % routeLength;
  for (let index = 0; index < route.length; index += 1) {
    const start = route[index];
    const end = route[(index + 1) % route.length];
    const length = lengths[index];
    if (remaining <= length) {
      const fraction = remaining / length;
      return {
        x: start[0] + (end[0] - start[0]) * fraction,
        z: start[1] + (end[1] - start[1]) * fraction,
        heading: Math.atan2(-(end[0] - start[0]), -(end[1] - start[1])),
      };
    }
    remaining -= length;
  }
  return { x: route[0][0], z: route[0][1], heading: 0 };
}

function updateInstances(agents, route, deltaSeconds, speedMultiplier, dummy) {
  for (const agent of agents) {
    const multiplier = typeof speedMultiplier === "function"
      ? speedMultiplier(agent.position)
      : speedMultiplier;
    agent.distance = (agent.distance + agent.speed * multiplier * deltaSeconds) % agent.routeLength;
    const position = sampleRoute(route, agent.distance);
    dummy.position.set(position.x, agent.height, position.z);
    dummy.rotation.set(0, position.heading, 0);
    const scale = agent.scale || [1, 1, 1];
    dummy.scale.set(scale[0], scale[1], scale[2]);
    dummy.updateMatrix();
    agent.body.setMatrixAt(agent.index, dummy.matrix);
    if (agent.cabin) {
      dummy.position.y += agent.cabinOffset;
      dummy.updateMatrix();
      agent.cabin.setMatrixAt(agent.index, dummy.matrix);
    }
    agent.position = position;
  }
}

function createCarTraffic(THREE, route, dummy) {
  const count = 8;
  const body = new THREE.InstancedMesh(
    new THREE.BoxGeometry(2.1, 1, 4),
    new THREE.MeshStandardMaterial({ color: 0xc64d43, roughness: 0.85 }),
    count,
  );
  const cabin = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.55, 0.72, 1.75),
    new THREE.MeshStandardMaterial({ color: 0xb9d1d0, roughness: 0.65 }),
    count,
  );
  body.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  cabin.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const routeLength = getRouteMetrics(route).total;
  const agents = Array.from({ length: count }, (_, index) => {
    const type = VEHICLE_TYPES[index];
    const scale = type === "bus" ? [1.45, 1.55, 2.5]
      : type === "truck" ? [1.25, 1.25, 1.45]
        : type === "motorcycle" ? [0.42, 0.65, 0.72] : [1, 1, 1];
    return {
      index,
      body,
      cabin: type === "motorcycle" ? null : cabin,
      vehicleType: type,
      scale,
      height: type === "motorcycle" ? 0.58 : type === "bus" ? 1.15 : 0.8,
      cabinOffset: type === "bus" ? 0.82 : 0.65,
      distance: routeLength * index / count,
      speed: type === "bus" ? 12 : type === "truck" ? 14 : type === "motorcycle" ? 21 : 17 + index * 0.7,
      routeLength,
    };
  });
  for (const agent of agents) {
    if (agent.vehicleType !== "motorcycle") continue;
    dummy.position.set(0, -1000, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(0, 0, 0);
    dummy.updateMatrix();
    cabin.setMatrixAt(agent.index, dummy.matrix);
  }
  updateInstances(agents, route, 0, 1, dummy);
  body.instanceMatrix.needsUpdate = true;
  cabin.instanceMatrix.needsUpdate = true;
  return { body, cabin, agents };
}

function createPedestrianTraffic(THREE, route, dummy) {
  const count = 8;
  const body = new THREE.InstancedMesh(
    new THREE.CapsuleGeometry(0.24, 0.62, 3, 5),
    new THREE.MeshStandardMaterial({ color: 0xe4c88b, roughness: 1 }),
    count,
  );
  body.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const routeLength = getRouteMetrics(route).total;
  const roles = ["pendolare", "acquirente", "turista", "studente", "lavoratore"];
  const agents = Array.from({ length: count }, (_, index) => {
    body.setColorAt(index, new THREE.Color(PEDESTRIAN_COLORS[index % PEDESTRIAN_COLORS.length]));
    return {
      index,
      body,
      role: roles[index % roles.length],
      height: 0.9,
      distance: routeLength * index / count,
      speed: 0.8 + (index % 4) * 0.25,
      routeLength,
    };
  });
  body.instanceColor.needsUpdate = true;
  updateInstances(agents, route, 0, 1, dummy);
  body.instanceMatrix.needsUpdate = true;
  return { body, agents };
}

export function createCityLife(THREE, cityId) {
  const route = ROUTES[cityId];
  if (!route) throw new RangeError(`Percorsi traffico sconosciuti per ${cityId}`);

  const group = new THREE.Group();
  const dummy = new THREE.Object3D();
  const traffic = createCarTraffic(THREE, route.cars, dummy);
  const pedestrians = createPedestrianTraffic(THREE, route.pedestrians, dummy);
  group.add(traffic.body, traffic.cabin, pedestrians.body);

  return {
    group,
    cityId,
    traffic,
    pedestrians,
    dummy,
  };
}

export function updateCityLife(cityLife, deltaSeconds, events = [], worldSnapshot = null) {
  const route = ROUTES[cityLife.cityId];
  const trafficProfile = worldSnapshot?.traffic;
  const trafficMultiplier = trafficProfile
    ? trafficProfile.multiplier * (trafficProfile.weatherMultiplier || 1)
    : 1;
  updateInstances(cityLife.traffic.agents, route.cars, deltaSeconds, (position) => {
    let multiplier = trafficMultiplier;
    for (const event of events) {
      const distance = Math.hypot(position.x - event.world.x, position.z - event.world.z);
      if (event.blocksRoad && distance < 28) multiplier = Math.min(multiplier, 0.12);
      else if (event.type === "accident" && distance < 80) multiplier = Math.min(multiplier, 0.35);
      else if (event.type === "fire" && distance < 110) multiplier = Math.min(multiplier, 0.55);
      else if (event.type === "weather" && distance < 100) multiplier = Math.min(multiplier, 0.72);
    }
    return multiplier;
  }, cityLife.dummy);
  const pedestrianMultiplier = worldSnapshot?.dateInfo?.hour >= 22
    || worldSnapshot?.dateInfo?.hour < 6 ? 0.35 : trafficMultiplier;
  updateInstances(cityLife.pedestrians.agents, route.pedestrians, deltaSeconds,
    pedestrianMultiplier * (worldSnapshot?.weather?.type === "pioggia" ? 0.72 : 1),
    cityLife.dummy);
  cityLife.traffic.body.instanceMatrix.needsUpdate = true;
  cityLife.traffic.cabin.instanceMatrix.needsUpdate = true;
  cityLife.pedestrians.body.instanceMatrix.needsUpdate = true;
}

export function getCityLifeCollision(cityLife, x, z, radius) {
  for (const agent of cityLife.traffic.agents) {
    if (Math.hypot(x - agent.position.x, z - agent.position.z) < radius + 2.5) {
      return { type: "vehicle", position: agent.position };
    }
  }
  for (const agent of cityLife.pedestrians.agents) {
    if (Math.hypot(x - agent.position.x, z - agent.position.z) < radius + 0.8) {
      return { type: "pedestrian", position: agent.position };
    }
  }
  return null;
}
