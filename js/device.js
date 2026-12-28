// EDITH-tionary in 3D. The painted front is a photo of the real device (see device-skin.js).
// EdithDevice.start() draws it on a canvas and keeps the page's real links and buttons on top of the keys.
{
const {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color,
  CylinderGeometry, DirectionalLight, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, MeshPhysicalMaterial,
  NeutralToneMapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, PointLight,
  Points, PointsMaterial, RoundedBoxGeometry, Scene, Shape, SRGBColorSpace, Texture, TubeGeometry, Vector3, WebGLRenderer,
} = window.THREE;

const W = 3.2, H = 4.6, D = 0.92, FRONT = D / 2;               // body, in scene units
const PITCH_X = 0.555, PITCH_Y = 0.548, KEY = 0.475, PAD_Y = -1; // keypad
// The box that always has to fit on screen. site.css uses the same two shapes for the still picture.
const WIDE = { w: 4.55, h: 5.75, rx: 0.05, ry: -0.36, rz: 0.03 };
const NARROW = { w: 3.75, h: 5.3, rx: 0.05, ry: -0.2, rz: 0.02 };

const pause = () => new Promise(done => setTimeout(done, 40));
const paper = (w, h, draw) => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  return c;
};
const roundedRect = (shape, w, h, r) => {
  const x = -w / 2, y = -h / 2;
  shape.moveTo(x + r, y); shape.lineTo(x + w - r, y); shape.quadraticCurveTo(x + w, y, x + w, y + r);
  shape.lineTo(x + w, y + h - r); shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  shape.lineTo(x + r, y + h); shape.quadraticCurveTo(x, y + h, x, y + h - r);
  shape.lineTo(x, y + r); shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
};

/**
 * canvas  where to draw          lcd   a canvas with the text of the screen
 * keys    [{cap, label, red, el}], 16 of them, row by row; el is the link or button for that key
 * still   {value: true} stops all idle movement
 */
function start({ canvas, lcd, keys, still }) {
  // Repeatable randomness, so the device looks the same on every visit.
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

  const context = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'high-performance' });
  if (!context) throw new Error('This browser has no 3D graphics.');
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;                       // frame() decides when
  const sharp = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const picture = source => {
    const t = new CanvasTexture(source);
    t.colorSpace = SRGBColorSpace; t.anisotropy = sharp;
    return t;
  };

  const scene = new Scene();
  const camera = new PerspectiveCamera(24, 1, 1, 60);

  /* Reflections: a dark studio with a few light panels */
  const reflect = () => {
    const room = new Scene();
    const panel = (x, y, z, w, h, color, power) => {
      const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power), side: 2 }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
    };
    room.background = new Color('#0b0a12');
    panel(-4, 9, 7, 7, 2.6, '#fff4e2', 9);
    panel(-10, 1, 3, 1.1, 9, '#d9d2ff', 5);
    panel(9, 2, 5, 1.4, 8, '#ffd2ee', 4);
    panel(3, -8, 5, 8, 2, '#5c3bff', 2.2);
    const maker = new PMREMGenerator(renderer);
    scene.environment = maker.fromScene(room, 0.03, 0.1, 100, { size: 128 }).texture;
    scene.environmentIntensity = 0.62;
    maker.dispose();
  };

  // Every solid part has the same set of features, so the graphics card prepares one program for all of them.
  const plain = color => new CanvasTexture(paper(2, 2, g => { g.fillStyle = color; g.fillRect(0, 0, 2, 2); }));
  const white = plain('#fff'), even = plain('#808080');
  white.colorSpace = SRGBColorSpace;
  const solid = options => new MeshPhysicalMaterial({ map: white, emissiveMap: white, bumpMap: even, clearcoat: 0.01, ...options });
  /** A rounded box in two parts: all around, and the front. Nobody sees the back. */
  const block = (w, h, d, steps, radius) => {
    const g = new RoundedBoxGeometry(w, h, d, steps, radius), n = g.attributes.position.count / 6;
    g.clearGroups(); g.addGroup(0, n * 4, 0); g.addGroup(n * 4, n, 1);
    return g;
  };

  const device = new Group();
  scene.add(device);
  const add = (geometry, material, x = 0, y = 0, z = 0) => {
    const m = new Mesh(geometry, material);
    m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; device.add(m);
    return m;
  };

  /* Body: the painted box */
  const strokes = new CanvasTexture(paper(512, 512, (g, w, h) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1500; i++) {
      const v = 90 + rnd() * 90 | 0; g.strokeStyle = `rgba(${v},${v},${v},.22)`; g.lineWidth = 0.6 + rnd() * 2.4;
      const x = rnd() * w, y = rnd() * h, l = 30 + rnd() * 130, a = -0.12 + rnd() * 0.24 + (rnd() > 0.8 ? 1.4 : 0);
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
  }));
  const paint = { roughness: 0.52, clearcoat: 0.35, clearcoatRoughness: 0.42, bumpMap: strokes, bumpScale: 1.1 };
  const side = solid({ color: '#f0a40c', ...paint }), front = solid({ color: '#f5b024', ...paint });
  const photo = new Image(), skin = new Texture(photo);
  skin.colorSpace = SRGBColorSpace; skin.anisotropy = sharp;
  const painted = new Promise(done => { photo.onload = photo.onerror = done; }).then(() => {
    if (!photo.naturalWidth) return;
    skin.needsUpdate = true; front.map = skin; front.color.set('#fff');
  });
  photo.src = window.DEVICE_SKIN;
  add(block(W, H, D, 6, 0.13), [side, front]);

  /* Screen */
  const plastic = solid({ color: '#0b0b10', roughness: 0.36, clearcoat: 0.6, clearcoatRoughness: 0.22 });
  const sx = -0.027, sy = 1.27, sw = 1.98, sh = 0.72;
  {
    const frame = roundedRect(new Shape(), 2.57, 1.14, 0.07);
    frame.holes.push(roundedRect(new Shape(), sw, sh, 0.03));
    add(new ExtrudeGeometry(frame, { depth: 0.13, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.025, bevelSegments: 4, curveSegments: 8 }), plastic, sx, sy, FRONT - 0.01);
    const steel = solid({ color: '#8f8f9c', metalness: 1, roughness: 0.32 });
    for (const x of [-1.17, 1.17]) for (const y of [-0.46, 0.46]) {
      const screw = add(new CylinderGeometry(0.045, 0.045, 0.03, 20), steel, sx + x, sy + y, FRONT + 0.15);
      screw.rotation.x = Math.PI / 2; screw.castShadow = false;
      const slot = add(new BoxGeometry(0.066, 0.012, 0.01), plastic, sx + x, sy + y, FRONT + 0.165);
      slot.rotation.z = 0.5 + x; slot.castShadow = false;
    }
  }
  const lcdPicture = picture(lcd);
  add(new PlaneGeometry(sw + 0.01, sh + 0.01), new MeshBasicMaterial({ map: lcdPicture, toneMapped: false }), sx, sy, FRONT + 0.1).castShadow = false;

  /* Soft light painted around bright things */
  const halo = new CanvasTexture(paper(128, 128, (g, w) => {
    const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.38)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, w);
  }));
  const glow = (color, w, h, x, y, z, opacity, map = halo) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map, color, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
    m.position.set(x, y, z); device.add(m);
    return m;
  };
  glow('#3340ff', 4.4, 2.5, sx, sy, FRONT + 0.2, 0.32);
  // The glass over the screen: two slanted streaks of light
  glow('#cfd6ff', sw, sh, sx, sy, FRONT + 0.125, 0.13, new CanvasTexture(paper(256, 96, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    for (const [x, width, shade] of [[150, 46, 200], [214, 14, 120]]) {
      const l = g.createLinearGradient(x, 0, x + width, 0);
      l.addColorStop(0, '#000'); l.addColorStop(0.5, `rgb(${shade},${shade},${shade})`); l.addColorStop(1, '#000');
      g.save(); g.transform(1, 0, -0.5, 1, 24, 0); g.fillStyle = l; g.fillRect(x, 0, width, h); g.restore();
    }
  })));

  /* Keypad */
  const plate = paper(786, 720, (g, w, h) => {
    g.fillStyle = '#1b1a20'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(255,255,255,${rnd() * 0.05})`; g.fillRect(rnd() * w, rnd() * h, 1.6, 1.6); }
    g.strokeStyle = '#f3efe6'; g.lineWidth = 7; g.beginPath(); g.roundRect(20, 20, w - 40, h - 40, 40); g.stroke();
  });
  const dark = solid({ color: '#17161b', roughness: 0.6, clearcoat: 0.2 });
  const plateFront = solid({ map: picture(plate), roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.4 });
  add(block(2.62, 2.4, 0.09, 4, 0.04), [dark, plateFront], 0, PAD_Y, FRONT + 0.035);

  const face = '"Mona Sans",system-ui,sans-serif';
  function printCap(cap, withWords) {
    const g = cap.paper.getContext('2d'), w = 256, { red } = cap;
    const base = g.createLinearGradient(0, 0, 0, w);
    base.addColorStop(0, red ? '#e2563d' : '#ecc48c'); base.addColorStop(1, red ? '#c23a22' : '#d9a965');
    g.fillStyle = base; g.fillRect(0, 0, w, w);
    g.fillStyle = red ? '#fff' : '#1e0f00'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const word = withWords && cap.label;
    g.font = `800 ${word ? 112 : 158}px ${face}`;
    g.fillText(cap.cap, w / 2, (word ? 100 : 136) + (cap.cap === '*' ? (word ? 24 : 38) : 0));
    if (word) {
      g.font = `700 53px ${face}`;
      g.font = `700 ${53 * Math.min(1, 216 / g.measureText(cap.label).width)}px ${face}`;
      g.fillText(cap.label, w / 2, 196);
    }
    cap.map.needsUpdate = true;
  }
  const keyShape = block(KEY, KEY, 0.2, 4, 0.045), keyZ = FRONT + 0.14;
  const edges = [solid({ color: '#bb8a4c', roughness: 0.5, clearcoat: 0.3 }), solid({ color: '#a82e18', roughness: 0.5, clearcoat: 0.3 })];
  const caps = keys.map((k, i) => {
    const x = (i % 4 - 1.5) * PITCH_X, y = PAD_Y + (1.5 - (i / 4 | 0)) * PITCH_Y;
    const top = paper(256, 256, () => {}), map = picture(top);
    const topFace = solid({ map, emissiveMap: map, emissive: '#fff', emissiveIntensity: 0, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3 });
    return { ...k, paper: top, map, topFace, mesh: add(keyShape, [edges[k.red ? 1 : 0], topFace], x, y, keyZ),
      light: glow(k.red ? '#ff5a3a' : '#ffd27a', 1.15, 1.15, x, y, FRONT + 0.27, 0), down: 0, lit: 0, wantDown: 0, wantLit: 0 };
  });

  /* USB cable, plugged in at the bottom like the real one */
  {
    const rubber = solid({ color: '#14152a', roughness: 0.45, clearcoat: 0.5 });
    add(new RoundedBoxGeometry(0.34, 0.5, 0.2, 4, 0.06), rubber, -0.55, -H / 2 - 0.24, 0.05);
    add(new BoxGeometry(0.22, 0.12, 0.1), solid({ color: '#c9c9d4', metalness: 1, roughness: 0.25 }), -0.55, -H / 2 - 0.02, 0.05);
    const path = new CatmullRomCurve3([[-0.55, -2.5, 0.05], [-0.56, -2.9, 0.06], [-0.4, -3.5, 0.2], [0.35, -4.1, 0.3], [1.6, -4.6, 0], [3.4, -4.9, -0.8]].map(p => new Vector3(...p)));
    add(new TubeGeometry(path, 60, 0.062, 12), solid({ color: '#2338a8', roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.2 }));
  }

  /* Lights: one warm lamp, and two coloured ones that follow the chosen project */
  const lamp = new DirectionalLight('#fff1dc', 2.5);
  lamp.position.set(-4.2, 5.6, 7.5); lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048);
  Object.assign(lamp.shadow.camera, { left: -3.4, right: 3.4, top: 3.4, bottom: -3.4, near: 2, far: 18 });
  lamp.shadow.radius = 5; lamp.shadow.normalBias = 0.02;
  const rim = new DirectionalLight('#8b5cff', 4.2); rim.position.set(6.5, 1.5, -1.2);
  const rim2 = new DirectionalLight('#8b5cff', 1.1); rim2.position.set(-6, -3, 1.2);
  const screenLight = new PointLight('#3a49ff', 7, 5, 1.7); screenLight.position.set(sx, sy - 0.1, FRONT + 0.95); device.add(screenLight);
  scene.add(lamp, rim, rim2);

  /* Dust in the light */
  const DUST = 70, spots = new Float32Array(DUST * 3), drift = [];
  for (let i = 0; i < DUST; i++) { spots.set([(rnd() - 0.5) * 9, (rnd() - 0.5) * 7, (rnd() - 0.35) * 5], i * 3); drift.push(0.05 + rnd() * 0.12); }
  const dust = new BufferGeometry(); dust.setAttribute('position', new BufferAttribute(spots, 3));
  scene.add(new Points(dust, new PointsMaterial({ map: halo, color: '#d8ccff', size: 0.055, transparent: true, opacity: 0.6, depthWrite: false, blending: AdditiveBlending })));

  /* Size and pose */
  const box = canvas.parentElement;
  const pose = { x: 0, y: 0 }, aim = { x: 0, y: 0 }, tint = new Color('#8b5cff'), wantTint = tint.clone();
  let width = 0, height = 0, detail = 1, view = WIDE, words = null;
  function resize() {
    const r = box.getBoundingClientRect();
    if (!r.width || !r.height) return;
    width = r.width; height = r.height;
    view = matchMedia('(max-width:940px)').matches ? NARROW : WIDE;     // the still pictures change at the same width
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2) * detail);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const need = Math.max(view.h, view.w / camera.aspect);
    camera.position.set(0, 0, need / 2 / Math.tan(12 * Math.PI / 180));
    camera.updateProjectionMatrix();
    // Words on the keys only where they are large enough to read.
    const roomy = height / need * KEY >= 58;
    if (roomy !== words) { words = roomy; caps.forEach(c => printCap(c, words)); }
    wake();
  }
  const corner = new Vector3();
  function placeLinks() {
    for (const c of caps) {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const dx of [-1, 1]) for (const dy of [-1, 1]) {
        corner.set(dx * KEY / 2, dy * KEY / 2, 0.1).applyMatrix4(c.mesh.matrixWorld).project(camera);
        const x = (corner.x + 1) / 2 * width, y = (1 - corner.y) / 2 * height;
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
      // A little larger than the cap, so there are no dead gaps between keys.
      const g = (x1 - x0) * 0.07, at = [x0 - g, y0 - g, x1 - x0 + 2 * g, y1 - y0 + 2 * g];
      if (c.at && at.every((v, i) => Math.abs(v - c.at[i]) < 1.2)) continue;
      c.at = at;
      c.el.style.cssText = `transform:translate(${at[0].toFixed(1)}px,${at[1].toFixed(1)}px);width:${at[2].toFixed(1)}px;height:${at[3].toFixed(1)}px`;
    }
  }

  /* Drawing: only while visible, and it stops when nothing moves */
  let prepared = false, running = false, visible = true, last = 0, time = 0, slow = 0, frames = 0, shade = 0;
  function frame(now) {
    if (!visible || document.hidden) { running = false; return; }
    // 60 to 90 pictures a second are plenty, also on faster screens.
    if (now - last < 10) { requestAnimationFrame(frame); return; }
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)); last = now;
    const moving = !still.value;
    if (moving) time += dt;
    let busy = moving, turned = false;
    const follow = (obj, key, to, speed) => {
      let v = obj[key] + (to - obj[key]) * (still.value ? 1 : 1 - Math.exp(-speed * dt));
      if (Math.abs(v - to) < 0.0005) v = to;
      if (v !== obj[key]) { busy = turned = true; obj[key] = v; }
    };
    follow(pose, 'x', moving ? aim.x : 0, 5); follow(pose, 'y', moving ? aim.y : 0, 5);
    device.rotation.set(view.rx + pose.y * 0.13 + Math.sin(time * 0.7) * 0.018, view.ry + pose.x * 0.3 + Math.sin(time * 0.5) * 0.045, view.rz + Math.sin(time * 0.43) * 0.012);
    device.position.y = Math.sin(time * 0.8) * 0.05;
    for (const c of caps) {
      follow(c, 'down', c.wantDown, 26); follow(c, 'lit', c.wantLit, 9);
      c.mesh.position.z = keyZ - c.down * 0.085;
      c.topFace.emissiveIntensity = c.lit * 0.38; c.light.material.opacity = c.lit * 0.42;
    }
    if (Math.abs(tint.r - wantTint.r) + Math.abs(tint.g - wantTint.g) + Math.abs(tint.b - wantTint.b) > 0.004) {
      tint.lerp(wantTint, still.value ? 1 : 1 - Math.exp(-4 * dt)); busy = true;
    }
    rim.color.copy(tint); rim2.color.copy(tint);
    if (moving) {
      const a = dust.attributes.position;
      for (let i = 0; i < DUST; i++) {
        const y = a.getY(i) + drift[i] * dt;
        a.setY(i, y > 3.6 ? -3.6 : y); a.setX(i, a.getX(i) + Math.sin(time * 0.4 + i) * 0.0012);
      }
      a.needsUpdate = true;
    }
    // The slow sway hardly changes the shadows, so they are redrawn now and then, and at once when something is pressed.
    if (turned || shade++ % 6 === 0) renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
    placeLinks();
    // On a slow graphics card, draw fewer pixels instead of dropping frames.
    if (moving && dt < 0.05) {
      slow += dt;
      if (++frames === 50) { if (slow / 50 > 0.024 && detail > 0.55) { detail *= 0.78; resize(); } frames = slow = 0; }
    }
    if (busy) requestAnimationFrame(frame); else running = false;
  }
  function wake() { if (prepared && !running && visible) { running = true; last = performance.now(); requestAnimationFrame(frame); } }

  const boxSize = new ResizeObserver(resize); boxSize.observe(box);
  const inView = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) { resize(); wake(); } }); inView.observe(canvas);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
  resize();

  return {
    // Prepared in small steps with breaks between them, and the materials in the background, so the page stays responsive.
    ready: painted.then(pause).then(reflect).then(pause).then(() => renderer.compileAsync(scene, camera)).catch(() => {}).then(() => {
      prepared = true; wake();
      return new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    }),
    light(i, color) { caps.forEach((c, n) => { c.wantLit = n === i ? 1 : 0; }); if (color) wantTint.set(color); if (!prepared) tint.copy(wantTint); wake(); },
    press(i, on) { if (caps[i]) { caps[i].wantDown = on ? 1 : 0; wake(); } },
    aim(x, y) { aim.x = x; aim.y = y; wake(); },
    screen() { lcdPicture.needsUpdate = true; wake(); },
    get detail() { return detail; },
    /** After the graphics card dropped everything, for example on a phone that was asleep. */
    restore() { caps.forEach(c => { c.at = null; }); reflect(); wake(); },
    wake,
  };
}

window.EdithDevice = { start };
dispatchEvent(new Event('edith-device'));
}
