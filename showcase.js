import { createNetwork, createRack } from './scenes.js';

const asset = file => new URL(`./assets/${file}`, import.meta.url);
const view = {
  room: { angle: 0, range: .55, span: 8.95 },
  rack: { angle: .13, range: 1.4, span: 8.3 },
  network: { angle: -.35, range: Math.PI, span: 5.85 },
};
let engine;
let roomBytes;
let networkBoundaries;

function loadScript(file) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = asset(file).href;
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  });
}

async function loadRoom(T) {
  roomBytes ??= fetch(asset('room.glb.gz')).then(response => {
    if (!response.ok || !response.body) throw new Error('Room asset unavailable');
    return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  });
  const data = await roomBytes;
  const model = await new Promise((resolve, reject) => new T.GLTFLoader().parse(data, '', resolve, reject));
  const object = new T.Group();
  const cutaway = [
    new T.Plane(new T.Vector3(0, 0, -1), 3.09),
    new T.Plane(new T.Vector3(0, 0, 1), 1.31),
    new T.Plane(new T.Vector3(0, -1, 0), 3.235),
  ];
  const clipping = cutaway.map(plane => plane.clone());
  model.scene.traverse(node => {
    if (!node.isMesh) return;
    for (const material of [].concat(node.material)) material.clippingPlanes = clipping;
  });
  model.scene.position.set(0, -1.42, -.85);
  object.add(model.scene);
  return {
    object,
    update() {
      model.scene.updateWorldMatrix(true, false);
      clipping.forEach((plane, index) => plane.copy(cutaway[index]).applyMatrix4(model.scene.matrixWorld));
    },
  };
}

export async function mountShowcase(stage, preference, { scrollDriven = false } = {}) {
  if (typeof DecompressionStream !== 'function') return;
  const canvas = stage.querySelector('[data-scene]');
  const frame = stage.querySelector('[data-stage-view]');
  const contextOptions = { alpha: true, antialias: true, powerPreference: 'low-power' };
  const context = canvas.getContext('webgl2', contextOptions) || canvas.getContext('webgl', contextOptions);
  if (!context) return;

  engine ??= loadScript('three.min.js').then(() => loadScript('gltf-loader.js')).then(() => window.THREE);
  const T = await engine;
  const room = await loadRoom(T);
  const renderer = new T.WebGLRenderer({ canvas, context, ...contextOptions });
  renderer.setClearColor(0, 0);
  renderer.outputEncoding = T.sRGBEncoding;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.16;
  renderer.localClippingEnabled = true;

  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, .2, 60);
  camera.position.set(-5.4, 4.65, 7.25);
  camera.lookAt(0, 0, 0);
  const key = new T.DirectionalLight(0xffe6c6, 1.46);
  key.position.set(-3.4, 7.1, 5.4);
  const rim = new T.DirectionalLight(0xbdedf8, .67);
  rim.position.set(3, 5, -4);
  scene.add(key, rim, new T.HemisphereLight(0xecfff5, 0x796659, 1.08));

  const models = { room };
  const orbit = new T.Group();
  scene.add(orbit);
  const controls = stage.querySelector('[data-controls]');
  const buttons = [...stage.querySelectorAll('[data-scene-id]')];
  const motionButton = stage.querySelector('[data-motion]');
  const hint = stage.querySelector('[data-orbit-help]');
  const caption = stage.querySelector('[data-static-caption]');
  const clamp = T.MathUtils.clamp;
  let active = 'room';
  let rotation = 0;
  let aimedRotation = 0;
  let lastFrame;
  let scheduled = 0;
  let inView = false;
  let paused = preference.matches;
  let time = 0;
  let progress = 0;
  let drag = null;
  let hasTurned = false;
  let navigation = 0;
  let lost = false;
  let scrollTarget = 'room';
  let scrollPhase = 0;

  function auto() {
    return !scrollDriven && !paused && !preference.matches;
  }

  function render(now) {
    scheduled = 0;
    if (lost || !inView || document.hidden) { lastFrame = undefined; return; }
    if (scrollDriven) {
      if (active !== scrollTarget) return;
      const animate = !preference.matches;
      const progress = animate ? Math.min(1, scrollPhase * 1.65) : 1;
      const arrival = (1 - progress) ** 3;
      const arc = active === 'network' ? 1.04 : .46;
      orbit.rotation.y = view[active].angle + (animate ? (scrollPhase - .44) * arc : 0);
      orbit.position.y = -arrival * .23;
      orbit.scale.setScalar(1 - arrival * .085);
      models[active].update?.(animate ? scrollPhase * 3.2 : 0, progress, animate);
      renderer.render(scene, camera);
      stage.dataset.ready = '';
      return;
    }
    const motion = auto();
    if (motion && lastFrame !== undefined && now - lastFrame < 24) { invalidate(); return; }
    const delta = lastFrame === undefined ? 0 : Math.min(.045, (now - lastFrame) / 1000);
    lastFrame = now;
    if (motion) time += delta;
    if (motion) progress = Math.min(1, progress + delta / .95);

    const idle = motion && !hasTurned && !drag ? Math.sin(time * .82) * (active === 'room' ? .19 : .28) : 0;
    const angle = aimedRotation + idle;
    rotation = motion ? T.MathUtils.lerp(rotation, angle, 1 - Math.exp(-delta * 10)) : angle;
    const arrival = (1 - progress) ** 3;
    orbit.rotation.y = rotation - arrival * .29;
    orbit.position.y = -arrival * .26;
    orbit.scale.setScalar(1 - arrival * .055);
    models[active].update?.(time, progress, motion);
    renderer.render(scene, camera);
    if (motion) invalidate();
    else lastFrame = undefined;
  }

  function invalidate() {
    if (!scheduled && inView && !document.hidden && !lost) scheduled = requestAnimationFrame(render);
  }

  function resize() {
    const width = frame.clientWidth;
    const height = frame.clientHeight;
    if (!width || !height) return;
    const aspect = width / height;
    const vertical = Math.max(4.65, view[active].span / aspect);
    camera.left = -vertical * aspect / 2;
    camera.right = -camera.left;
    camera.top = vertical / 2;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    renderer.setSize(width, height, false);
    invalidate();
  }

  function select(id) {
    const settings = view[id];
    active = id;
    stage.dataset.active = id;
    orbit.clear();
    orbit.add(models[id].object);
    progress = auto() ? 0 : 1;
    aimedRotation = rotation = settings.angle;
    time = 0;
    hasTurned = false;
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.sceneId === id)));
    resize();
  }

  async function switchScene(id) {
    const request = ++navigation;
    if (id === active) return;
    if (!models[id]) {
      if (id === 'rack') models.rack = createRack(T);
      if (id === 'network') {
        networkBoundaries ??= fetch(asset('world-lines.json')).then(response => {
          if (!response.ok) throw new Error('Map asset unavailable');
          return response.json();
        }).catch(() => []);
        const boundaries = await networkBoundaries;
        models.network ??= createNetwork(T, boundaries);
      }
    }
    if (request === navigation) select(id);
  }

  function syncMotion() {
    if (preference.matches) progress = 1;
    if (motionButton) {
      motionButton.hidden = preference.matches;
      motionButton.setAttribute('aria-label', paused ? motionButton.dataset.resume : motionButton.dataset.pause);
      motionButton.firstElementChild.textContent = paused ? '▶' : 'Ⅱ';
    }
    invalidate();
  }

  function turn(amount, start = aimedRotation) {
    const { angle, range } = view[active];
    hasTurned = true;
    aimedRotation = clamp(start + amount, angle - range, angle + range);
    invalidate();
  }

  buttons.forEach(button => button.addEventListener('click', () => void switchScene(button.dataset.sceneId)));
  motionButton?.addEventListener('click', () => {
    paused = !paused;
    if (paused) {
      aimedRotation = rotation;
      hasTurned = true;
    } else {
      hasTurned = false;
    }
    syncMotion();
  });
  preference.addEventListener('change', syncMotion);
  if (!scrollDriven) {
    canvas.addEventListener('pointerdown', event => {
      if (event.button !== 0 || !event.isPrimary) return;
      drag = { x: event.clientX, angle: rotation, id: event.pointerId };
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', event => {
      if (drag?.id === event.pointerId) turn((event.clientX - drag.x) * .009, drag.angle);
    });
    canvas.addEventListener('lostpointercapture', () => { drag = null; });
    canvas.addEventListener('keydown', event => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        turn(event.key === 'ArrowLeft' ? -.17 : .17);
      } else if (event.key === 'Home') {
        event.preventDefault();
        turn(0, view[active].angle);
      }
    });
  }
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    lost = true;
    delete stage.dataset.ready;
    canvas.hidden = true;
    if (controls) controls.hidden = hint.hidden = true;
    if (caption) caption.hidden = false;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false;
    reveal();
  });

  function reveal() {
    canvas.hidden = false;
    if (controls) controls.hidden = hint.hidden = false;
    if (caption) caption.hidden = true;
    if (!scrollDriven) {
      canvas.tabIndex = 0;
      stage.dataset.ready = '';
    }
    select(active);
    syncMotion();
  }

  const observer = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    invalidate();
  });
  observer.observe(frame);
  new ResizeObserver(resize).observe(frame);
  document.addEventListener('visibilitychange', invalidate);
  reveal();
  return {
    setScrollFrame(id, phase) {
      scrollPhase = phase;
      if (scrollTarget !== id) {
        scrollTarget = id;
        delete stage.dataset.ready;
        void switchScene(id);
      }
      invalidate();
    },
  };
}
