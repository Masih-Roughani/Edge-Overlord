const srgb = (T, color) => new T.Color(color).convertSRGBToLinear();
const material = (T, color, options = {}) => new T.MeshStandardMaterial({ color: srgb(T, color), roughness: .69, ...options });

function box(T, parent, size, position, surface) {
  const mesh = new T.Mesh(new T.BoxGeometry(...size), surface);
  mesh.position.set(...position);
  parent.add(mesh);
  return mesh;
}

export function createRack(T) {
  const object = new T.Group();
  const frame = material(T, '#30434a', { metalness: .44 });
  const panel = material(T, '#162329', { metalness: .16 });
  const vent = material(T, '#080f15');
  const base = material(T, '#2b4642', { metalness: .23 });
  const gold = material(T, '#c09062');
  const leds = new T.MeshBasicMaterial({ color: srgb(T, '#aaffca'), toneMapped: false });
  const edge = new T.MeshBasicMaterial({ color: srgb(T, '#527d6e'), toneMapped: false });
  const drawers = [];

  box(T, object, [4.67, .34, 3.05], [0, -1.87, .1], base);
  box(T, object, [4.58, .045, 2.96], [0, -1.67, .1], edge);
  box(T, object, [4.64, .04, 3.03], [0, -1.91, .1], gold);

  for (const [index, x] of [-1.4, 0, 1.4].entries()) {
    const height = index === 1 ? 3.3 : 2.77;
    const z = index === 1 ? -.34 : .11;
    const bottom = -1.64;
    box(T, object, [1.14, height, 1.56], [x, bottom + height / 2, z - .12], panel);
    box(T, object, [1.22, .095, 1.69], [x, bottom + height, z - .09], frame);
    box(T, object, [1.22, .095, 1.69], [x, bottom + .05, z - .09], frame);
    for (const side of [-.57, .57]) {
      box(T, object, [.09, height, .14], [x + side, bottom + height / 2, z + .71], frame);
    }
    for (let row = 0; row < (index === 1 ? 8 : 7); row++) {
      const drawer = new T.Group();
      drawer.position.set(x, bottom + .29 + row * .365, z + .735);
      object.add(drawer);
      box(T, drawer, [1.04, .30, .11], [0, 0, 0], frame);
      box(T, drawer, [.63, .184, .024], [-.10, 0, .068], vent);
      for (let grille = 0; grille < 3; grille++) {
        box(T, drawer, [.53, .014, .012], [-.10, -.058 + grille * .052, .085], frame);
      }
      box(T, drawer, [.12, .023, .017], [.375, .01, .068], leds);
      box(T, drawer, [.025, .025, .018], [.375, -.068, .069], row % 3 === 0 ? gold : edge);
      drawers.push({ drawer, z: drawer.position.z, index: row + index * 2 });
    }
  }

  return {
    object,
    update(time, progress, motion) {
      leds.color.setRGB(.35, .76 + Math.sin(time * 2.2) * .14, .53);
      for (const item of drawers) {
        const slide = motion ? Math.max(0, 1 - progress * (1.85 - item.index * .068)) : 0;
        item.drawer.position.z = item.z + .75 * slide ** 3;
      }
    },
  };
}

function point(T, lng, lat, radius) {
  const longitude = lng * Math.PI / 180;
  const latitude = lat * Math.PI / 180;
  return new T.Vector3(radius * Math.cos(latitude) * Math.sin(longitude), radius * Math.sin(latitude), radius * Math.cos(latitude) * Math.cos(longitude));
}

export function createNetwork(T, boundaries) {
  const object = new T.Group();
  const globe = new T.Group();
  object.add(globe);
  globe.rotation.y = -.43;
  const sphere = new T.Mesh(new T.SphereGeometry(1.81, 56, 32), material(T, '#203e40', { metalness: .14 }));
  globe.add(sphere);
  const dots = new T.MeshBasicMaterial({ color: srgb(T, '#c6ffe0'), toneMapped: false });
  const routes = new T.LineBasicMaterial({ color: srgb(T, '#f4ad64'), toneMapped: false });
  const coast = new T.LineBasicMaterial({ color: srgb(T, '#93c8ae'), toneMapped: false, transparent: true, opacity: .7 });
  const grid = new T.LineBasicMaterial({ color: srgb(T, '#779ca1'), toneMapped: false, transparent: true, opacity: .25 });
  const segments = [];
  for (const ring of boundaries) {
    for (let index = 2; index < ring.length; index += 2) {
      if (Math.abs(ring[index] - ring[index - 2]) > 180) continue;
      segments.push(...point(T, ring[index - 2], ring[index - 1], 1.824).toArray());
      segments.push(...point(T, ring[index], ring[index + 1], 1.824).toArray());
    }
  }
  const outlines = new T.BufferGeometry();
  outlines.setAttribute('position', new T.Float32BufferAttribute(segments, 3));
  globe.add(new T.LineSegments(outlines, coast));

  for (const lat of [-60, -30, 0, 30, 60]) {
    const points = Array.from({ length: 121 }, (_, i) => point(T, i * 3, lat, 1.823));
    globe.add(new T.Line(new T.BufferGeometry().setFromPoints(points), grid));
  }
  for (let lng = 0; lng < 360; lng += 30) {
    const points = Array.from({ length: 61 }, (_, i) => point(T, lng, i * 3 - 90, 1.823));
    globe.add(new T.Line(new T.BufferGeometry().setFromPoints(points), grid));
  }

  const sites = [[51.4, 35.7], [8.68, 50.11], [-74, 40.71], [103.8, 1.35], [139.69, 35.68], [-122.42, 37.77]];
  const nodes = sites.map(([lng, lat]) => point(T, lng, lat, 1.85));
  const sparkGeometry = new T.SphereGeometry(.041, 10, 8);
  const signals = [];
  for (const node of nodes) {
    const spark = new T.Mesh(sparkGeometry, dots);
    spark.position.copy(node);
    globe.add(spark);
  }
  for (const [from, to] of [[0, 1], [1, 2], [0, 3], [3, 4], [2, 5], [4, 5]]) {
    const start = nodes[from];
    const end = nodes[to];
    const mid = start.clone().add(end).normalize().multiplyScalar(2.42);
    const curve = new T.QuadraticBezierCurve3(start, mid, end);
    const line = new T.Line(new T.BufferGeometry().setFromPoints(curve.getPoints(48)), routes);
    const packet = new T.Mesh(sparkGeometry, dots);
    packet.scale.setScalar(.76);
    globe.add(line, packet);
    signals.push({ curve, line, packet });
  }

  const ring = new T.Mesh(new T.TorusGeometry(2.16, .008, 5, 96), new T.MeshBasicMaterial({ color: srgb(T, '#5e887a'), toneMapped: false }));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -1.42;
  object.add(ring);

  return {
    object,
    update(time, progress) {
      signals.forEach(({ curve, line, packet }, index) => {
        line.geometry.setDrawRange(0, Math.round(49 * Math.min(1, progress * 1.5)));
        packet.position.copy(curve.getPoint((time * .45 + index * .17) % 1));
      });
    },
  };
}
