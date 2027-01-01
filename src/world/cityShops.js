const CITY_SHOPS = {
  roma: {
    name: "Alimentari del Rione",
    category: "supermarket",
    color: 0x9c5e3b,
    product: { id: "pasta", name: "Pasta artigianale", price: 4.5 },
  },
  milano: {
    name: "Elettro Milano",
    category: "electronics",
    color: 0x3e708f,
    product: { id: "charger", name: "Caricatore USB-C", price: 14 },
  },
  venezia: {
    name: "Caffè della Laguna",
    category: "bar",
    color: 0x8c4c36,
    product: { id: "coffee", name: "Caffè espresso", price: 1.5 },
  },
  napoli: {
    name: "Pizzeria del Borgo",
    category: "restaurant",
    color: 0x9d3e2f,
    product: { id: "pizza", name: "Pizza margherita", price: 8 },
  },
  cortina: {
    name: "Bottega della Montagna",
    category: "clothing",
    color: 0x59744f,
    product: { id: "gloves", name: "Guanti termici", price: 24 },
  },
};

export const SHOP_POSITION = Object.freeze({ x: 180, z: 180 });

function box(THREE, parent, material, size, position, rotation = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(position[0], position[1], position[2]);
  mesh.rotation.y = rotation;
  parent.add(mesh);
  return mesh;
}

function cylinder(THREE, parent, material, radius, height, position, sides = 8) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, height, sides),
    material,
  );
  mesh.position.set(position[0], position[1], position[2]);
  parent.add(mesh);
  return mesh;
}

function buildShopShell(THREE, group, materials, shop) {
  box(THREE, group, materials.floor, [30, 0.25, 22], [0, 0.12, 0]);
  box(THREE, group, materials.wall, [0.6, 8, 22], [-14.7, 4, 0]);
  box(THREE, group, materials.wall, [0.6, 8, 22], [14.7, 4, 0]);
  box(THREE, group, materials.wall, [30, 8, 0.6], [0, 4, -10.7]);
  box(THREE, group, materials.wall, [9, 8, 0.6], [-10.5, 4, 10.7]);
  box(THREE, group, materials.wall, [9, 8, 0.6], [10.5, 4, 10.7]);
  box(THREE, group, materials.roof, [32, 0.8, 24], [0, 8.1, 0]);
  box(THREE, group, materials.glass, [3, 3.8, 0.2], [-5, 3.1, 11.05]);
  box(THREE, group, materials.glass, [3, 3.8, 0.2], [5, 3.1, 11.05]);
  let signTexture;
  let signMaterial;
  if (globalThis.document?.createElement) {
    const signCanvas = document.createElement("canvas");
    signCanvas.width = 512;
    signCanvas.height = 96;
    const signContext = signCanvas.getContext("2d");
    signContext.fillStyle = `#${shop.color.toString(16).padStart(6, "0")}`;
    signContext.fillRect(0, 0, signCanvas.width, signCanvas.height);
    signContext.fillStyle = "#fff8e6";
    signContext.font = "bold 40px sans-serif";
    signContext.textAlign = "center";
    signContext.textBaseline = "middle";
    signContext.fillText(shop.name, signCanvas.width / 2, signCanvas.height / 2, 490);
    signTexture = new THREE.CanvasTexture(signCanvas);
    signMaterial = new THREE.MeshBasicMaterial({ map: signTexture });
  } else {
    signTexture = new THREE.Texture();
    signMaterial = new THREE.MeshBasicMaterial({ color: shop.color });
  }
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 1.7),
    signMaterial,
  );
  sign.position.set(0, 7, 11.95);
  group.add(sign);
  group.userData.name = shop.name;
  return signTexture;
}

function addShelf(THREE, group, materials, colliders, x, z, productColor) {
  box(THREE, group, materials.shelf, [0.55, 3.5, 7], [x, 1.75, z]);
  for (const y of [0.9, 1.8, 2.7]) {
    box(THREE, group, materials.trim, [0.9, 0.12, 7.5], [x, y, z]);
    for (let index = 0; index < 5; index += 1) {
      box(THREE, group, index % 2 ? materials.productAlt : productColor,
        [0.48, 0.48, 0.65], [x + (index % 2 ? 0.42 : -0.42), y + 0.32, z - 2.7 + index * 1.35]);
    }
  }
  colliders.push({ x, z, halfWidth: 0.75, halfDepth: 3.9 });
}

function buildSupermarket(THREE, group, materials, colliders) {
  for (const x of [-7, -2, 3]) addShelf(THREE, group, materials, colliders, x, -1.5, materials.product);
  for (const x of [-5, -2]) {
    box(THREE, group, materials.counter, [2.4, 1.2, 4.6], [x, 0.65, 7]);
    box(THREE, group, materials.accent, [0.8, 0.12, 0.8], [x, 1.32, 6.3]);
    colliders.push({ x, z: 7, halfWidth: 1.3, halfDepth: 2.5 });
  }
  box(THREE, group, materials.coldCase, [2.2, 2.1, 8], [10, 1.05, 0]);
  colliders.push({ x: 10, z: 0, halfWidth: 1.3, halfDepth: 4.2 });
}

function buildElectronicsStore(THREE, group, materials, colliders) {
  for (const z of [-5, 0, 5]) {
    box(THREE, group, materials.counter, [7, 1.1, 1.1], [-7.5, 0.6, z]);
    box(THREE, group, materials.screen, [2.8, 1.8, 0.18], [-7.5, 2.1, z - 0.35]);
    box(THREE, group, materials.screenGlow, [1.4, 0.8, 0.04], [-7.5, 2.1, z - 0.24]);
    colliders.push({ x: -7.5, z, halfWidth: 3.8, halfDepth: 0.8 });
  }
  box(THREE, group, materials.counter, [9, 1.2, 1.5], [4, 0.65, 5]);
  for (const x of [1, 4, 7]) {
    box(THREE, group, materials.product, [0.7, 0.6, 0.8], [x, 1.5, 5]);
  }
  colliders.push({ x: 4, z: 5, halfWidth: 4.8, halfDepth: 1 });
}

function buildBar(THREE, group, materials, colliders) {
  box(THREE, group, materials.counter, [13, 1.4, 2], [0, 0.8, -6]);
  box(THREE, group, materials.trim, [13.5, 0.2, 2.3], [0, 1.6, -6]);
  for (const x of [-5, -2.5, 0, 2.5, 5]) {
    cylinder(THREE, group, materials.stool, 0.45, 0.25, [x, 1, -3], 10);
    cylinder(THREE, group, materials.stool, 0.1, 0.9, [x, 0.5, -3], 8);
  }
  colliders.push({ x: 0, z: -6, halfWidth: 6.8, halfDepth: 1.3 });
  for (const [x, z] of [[-5, 3], [5, 3]]) {
    cylinder(THREE, group, materials.table, 1.3, 0.18, [x, 1, z], 12);
    cylinder(THREE, group, materials.tableLeg, 0.15, 1, [x, 0.5, z], 8);
    colliders.push({ x, z, halfWidth: 1.5, halfDepth: 1.5 });
    for (const side of [-1, 1]) {
      cylinder(THREE, group, materials.stool, 0.35, 0.18, [x + side * 1.7, 0.5, z], 8);
    }
  }
  box(THREE, group, materials.machine, [1.5, 1.2, 1], [4, 2.2, -6]);
}

function buildRestaurant(THREE, group, materials, colliders) {
  box(THREE, group, materials.counter, [7, 1.2, 1.4], [7, 0.6, -6]);
  box(THREE, group, materials.oven, [3.8, 3.4, 2.6], [-7, 1.7, -6]);
  cylinder(THREE, group, materials.ovenDark, 0.9, 0.15, [-7, 1.5, -4.6], 12);
  colliders.push({ x: -7, z: -6, halfWidth: 2.1, halfDepth: 1.6 });
  colliders.push({ x: 7, z: -6, halfWidth: 3.8, halfDepth: 1.1 });
  for (const [x, z] of [[-5, 1], [0, 1], [5, 1], [-5, 6], [5, 6]]) {
    box(THREE, group, materials.table, [2.2, 0.18, 2.2], [x, 1, z]);
    cylinder(THREE, group, materials.tableLeg, 0.18, 1, [x, 0.5, z], 8);
    colliders.push({ x, z, halfWidth: 1.2, halfDepth: 1.2 });
    for (const side of [-1, 1]) {
      box(THREE, group, materials.stool, [0.7, 0.8, 0.7], [x + side * 1.5, 0.4, z]);
    }
  }
}

function buildClothingStore(THREE, group, materials, colliders) {
  for (const z of [-5, 0, 5]) {
    cylinder(THREE, group, materials.rack, 0.08, 3.2, [-7, 1.6, z], 8);
    cylinder(THREE, group, materials.rack, 0.08, 3.2, [-2, 1.6, z], 8);
    box(THREE, group, materials.rack, [5.4, 0.1, 0.15], [-4.5, 3.1, z]);
    for (let index = 0; index < 4; index += 1) {
      box(THREE, group, [materials.product, materials.productAlt][index % 2],
        [0.85, 1.4, 0.4], [-6.6 + index * 1.4, 2.25, z]);
    }
    colliders.push({ x: -4.5, z, halfWidth: 2.9, halfDepth: 0.65 });
  }
  box(THREE, group, materials.counter, [6, 1.2, 1.6], [6, 0.6, 6]);
  colliders.push({ x: 6, z: 6, halfWidth: 3.2, halfDepth: 1 });
  for (const x of [4, 8]) {
    cylinder(THREE, group, materials.mannequin, 0.45, 1.2, [x, 1.1, -6], 8);
    cylinder(THREE, group, materials.mannequin, 0.23, 0.6, [x, 2.1, -6], 8);
  }
}

export function createCityShop(THREE, cityId) {
  const shop = CITY_SHOPS[cityId];
  if (!shop) throw new RangeError(`Negozio non configurato per ${cityId}`);
  const materials = {
    wall: new THREE.MeshStandardMaterial({ color: 0xd5c9b4, roughness: 0.88 }),
    roof: new THREE.MeshStandardMaterial({ color: 0x494b48, roughness: 1 }),
    sign: new THREE.MeshStandardMaterial({ color: shop.color, roughness: 0.65 }),
    glass: new THREE.MeshStandardMaterial({
      color: 0x9bc7ce, roughness: 0.24, metalness: 0.08, transparent: true, opacity: 0.55,
    }),
    shelf: new THREE.MeshStandardMaterial({ color: 0x59645f, roughness: 0.92 }),
    trim: new THREE.MeshStandardMaterial({ color: 0xd6d0bc, roughness: 0.8 }),
    product: new THREE.MeshStandardMaterial({ color: 0xc34c3d, roughness: 0.72 }),
    productAlt: new THREE.MeshStandardMaterial({ color: 0xdeb34d, roughness: 0.75 }),
    counter: new THREE.MeshStandardMaterial({ color: 0x775b48, roughness: 0.85 }),
    coldCase: new THREE.MeshStandardMaterial({ color: 0x91bdc0, roughness: 0.3, metalness: 0.1 }),
    screen: new THREE.MeshStandardMaterial({ color: 0x172b33, roughness: 0.3, metalness: 0.12 }),
    screenGlow: new THREE.MeshStandardMaterial({
      color: 0x67aeba, roughness: 0.25, emissive: 0x1a4652, emissiveIntensity: 0.35,
    }),
    stool: new THREE.MeshStandardMaterial({ color: 0x474b49, roughness: 0.82 }),
    table: new THREE.MeshStandardMaterial({ color: 0xb48a60, roughness: 0.82 }),
    tableLeg: new THREE.MeshStandardMaterial({ color: 0x51483f, roughness: 0.95 }),
    machine: new THREE.MeshStandardMaterial({ color: 0x292f30, roughness: 0.6, metalness: 0.3 }),
    oven: new THREE.MeshStandardMaterial({ color: 0x9d684e, roughness: 0.9 }),
    ovenDark: new THREE.MeshStandardMaterial({ color: 0x282522, roughness: 1 }),
    rack: new THREE.MeshStandardMaterial({ color: 0x60645d, roughness: 0.82, metalness: 0.15 }),
    mannequin: new THREE.MeshStandardMaterial({ color: 0xc6beb0, roughness: 0.94 }),
    accent: new THREE.MeshBasicMaterial({ color: 0xffd66e }),
    floor: new THREE.MeshStandardMaterial({ color: 0x8b8578, roughness: 0.96 }),
  };
  const exterior = new THREE.Group();
  const interior = new THREE.Group();
  const colliders = [];
  const { x, z } = SHOP_POSITION;
  exterior.position.set(x, 0, z);
  interior.position.set(x, 0, z);
  const signTexture = buildShopShell(THREE, exterior, materials, shop);
  box(THREE, interior, materials.floor, [29, 0.24, 21], [0, 0.12, 0]);
  box(THREE, interior, materials.wall, [0.35, 8, 21], [-14.5, 4, 0]);
  box(THREE, interior, materials.wall, [0.35, 8, 21], [14.5, 4, 0]);
  box(THREE, interior, materials.wall, [29, 8, 0.35], [0, 4, -10.5]);
  box(THREE, interior, materials.wall, [11, 8, 0.35], [-9, 4, 10.5]);
  box(THREE, interior, materials.wall, [11, 8, 0.35], [9, 4, 10.5]);
  box(THREE, interior, materials.roof, [29, 0.35, 21], [0, 8, 0]);
  interior.add(new THREE.PointLight(0xffedc9, 36, 34, 2));
  const builders = {
    supermarket: buildSupermarket,
    electronics: buildElectronicsStore,
    bar: buildBar,
    restaurant: buildRestaurant,
    clothing: buildClothingStore,
  };
  builders[shop.category](THREE, interior, materials, colliders);

  const entrance = { x, z: z + 12 };
  const exit = { x, z: z + 7 };
  return {
    ...shop,
    cityId,
    position: { x, z },
    exterior,
    interior,
    signTexture,
    entrance,
    exit,
    interiorBounds: { minX: x - 13.5, maxX: x + 13.5, minZ: z - 9.5, maxZ: z + 9.5 },
    interiorColliders: colliders.map((collider) => ({ ...collider, x: x + collider.x, z: z + collider.z })),
    exteriorCollider: { x, z, halfWidth: 15.5, halfDepth: 11.5 },
    product: { ...shop.product },
  };
}
