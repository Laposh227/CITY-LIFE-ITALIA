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
    dummy.scale.set(1, 1, 1);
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
  const count = 4;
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
  const agents = Array.from({ length: count }, (_, index) => ({
    index,
    body,
    cabin,
    height: 0.8,
    cabinOffset: 0.65,
    distance: routeLength * index / count,
    speed: 18 + index * 1.5,
    routeLength,
  }));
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
  const agents = Array.from({ length: count }, (_, index) => ({
    index,
    body,
    height: 0.9,
    distance: routeLength * index / count,
    speed: 1 + (index % 3) * 0.18,
    routeLength,
  }));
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

export function updateCityLife(cityLife, deltaSeconds, events = []) {
  const route = ROUTES[cityLife.cityId];
  updateInstances(cityLife.traffic.agents, route.cars, deltaSeconds, (position) => {
    let multiplier = 1;
    for (const event of events) {
      const distance = Math.hypot(position.x - event.world.x, position.z - event.world.z);
      if (event.blocksRoad && distance < 28) multiplier = Math.min(multiplier, 0.12);
      else if (event.type === "accident" && distance < 80) multiplier = Math.min(multiplier, 0.35);
      else if (event.type === "fire" && distance < 110) multiplier = Math.min(multiplier, 0.55);
      else if (event.type === "weather" && distance < 100) multiplier = Math.min(multiplier, 0.72);
    }
    return multiplier;
  }, cityLife.dummy);
  updateInstances(cityLife.pedestrians.agents, route.pedestrians, deltaSeconds, 1, cityLife.dummy);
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
