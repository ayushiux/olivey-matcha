import * as THREE from './three.module.js';
import { RoomEnvironment } from './RoomEnvironment.js';

const canvas = document.getElementById('drink-webgl');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
scene.environmentIntensity = 0.85;

const camera = new THREE.PerspectiveCamera(30, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0.55, 8.8);

// Studio lighting
const keyLight = new THREE.DirectionalLight(0xfffaf0, 2.65);
keyLight.position.set(4.2, 7.2, 6.4);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0xe4f7dc, 1.65);
rimLight.position.set(-5.2, 4.6, -3.0);
scene.add(rimLight);

const bounceLight = new THREE.DirectionalLight(0xfff1f4, 0.85);
bounceLight.position.set(1.5, -3.5, 4.5);
scene.add(bounceLight);

scene.add(new THREE.AmbientLight(0xffffff, 0.52));

// Root assembly positioned dynamically on right side (desktop) or lower-center (mobile)
const cupRoot = new THREE.Group();
scene.add(cupRoot);

// Cup dimensions (tapered cafe glass)
const H = 3.15;
const R_BOT = 0.86;
const R_TOP = 1.18;
const rAt = (yNorm) => R_BOT + (R_TOP - R_BOT) * yNorm; // yNorm 0..1

// Soft contact shadow under ceramic coaster
function makeShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 14, 128, 128, 118);
  g.addColorStop(0, 'rgba(18, 28, 18, 0.36)');
  g.addColorStop(0.5, 'rgba(18, 28, 18, 0.14)');
  g.addColorStop(1, 'rgba(18, 28, 18, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

const shadowPlane = new THREE.Mesh(
  new THREE.PlaneGeometry(3.5, 3.5),
  new THREE.MeshBasicMaterial({ map: makeShadowTexture(), transparent: true, depthWrite: false })
);
shadowPlane.rotation.x = -Math.PI / 2;
shadowPlane.position.y = -H / 2 - 0.24;
cupRoot.add(shadowPlane);

// Glazed Ceramic Stoneware Coaster
const coasterMat = new THREE.MeshPhysicalMaterial({
  color: 0xe7dfd0,
  roughness: 0.42,
  metalness: 0.02,
  clearcoat: 0.35,
  clearcoatRoughness: 0.25,
});
const coaster = new THREE.Mesh(new THREE.CylinderGeometry(1.16, 1.08, 0.14, 64), coasterMat);
coaster.position.y = -H / 2 - 0.15;
coaster.receiveShadow = true;
cupRoot.add(coaster);

// Fluted specular & bump texture for authentic ribbed cafe glassware
function makeFlutedNormalBump() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(1024, 256);
  const ribs = 32;
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 1024; x++) {
      const u = x / 1024;
      const wave = Math.pow(Math.abs(Math.sin(u * Math.PI * ribs)), 0.75);
      const v = Math.round(80 + wave * 170);
      const idx = (y * 1024 + x) * 4;
      img.data[idx] = v;
      img.data[idx + 1] = v;
      img.data[idx + 2] = v;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}
const flutedBump = makeFlutedNormalBump();

// Specular glass highlight streak map (avoids Three.js transmission pass washing out inner drink colors)
function makeGlassHighlightMap() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 1024, 512);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.fillRect(0, 0, 1024, 512);

  const streaks = [
    { x: 170, w: 66, a: 0.44 },
    { x: 245, w: 22, a: 0.25 },
    { x: 512, w: 28, a: 0.14 },
    { x: 790, w: 54, a: 0.36 },
    { x: 855, w: 18, a: 0.22 },
  ];
  for (const s of streaks) {
    const g = ctx.createLinearGradient(s.x - s.w, 0, s.x + s.w, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, `rgba(255,255,255,${s.a})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(s.x - s.w, 0, s.w * 2, 512);
  }

  for (let i = 0; i < 140; i++) {
    const x = (Math.sin(i * 12.9898) * 0.5 + 0.5) * 1024;
    const y = (Math.sin(i * 78.233) * 0.5 + 0.5) * 460 + 26;
    const r = 1.6 + (i % 4) * 1.1;
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}
const glassStreakMap = makeGlassHighlightMap();

const glassBackMat = new THREE.MeshPhysicalMaterial({
  color: 0xe7efe5,
  transparent: true,
  opacity: 0.16,
  roughness: 0.14,
  bumpMap: flutedBump,
  bumpScale: 0.012,
  clearcoat: 1.0,
  depthWrite: false,
  side: THREE.BackSide,
});

const glassFrontMat = new THREE.MeshPhysicalMaterial({
  color: 0xffffff,
  map: glassStreakMap,
  transparent: true,
  opacity: 0.52,
  roughness: 0.05,
  metalness: 0.04,
  bumpMap: flutedBump,
  bumpScale: 0.018,
  clearcoat: 1.0,
  clearcoatRoughness: 0.04,
  envMapIntensity: 1.9,
  depthWrite: false,
  side: THREE.FrontSide,
});

const glassPuckMat = new THREE.MeshPhysicalMaterial({
  color: 0xdbe8d8,
  transparent: true,
  opacity: 0.46,
  roughness: 0.12,
  clearcoat: 1.0,
  clearcoatRoughness: 0.06,
  envMapIntensity: 1.8,
  depthWrite: false,
});
const glassBasePuck = new THREE.Mesh(new THREE.CylinderGeometry(R_BOT * 0.98, R_BOT * 0.94, 0.22, 64), glassPuckMat);
glassBasePuck.position.y = -H / 2 + 0.05;
glassBasePuck.renderOrder = 1;
cupRoot.add(glassBasePuck);

// Open-topped fluted outer glass cylinder (split back + front shells for crisp depth sorting)
const outerGlassGeo = new THREE.CylinderGeometry(R_TOP, R_BOT, H, 72, 1, true);
const innerGlassBack = new THREE.Mesh(outerGlassGeo, glassBackMat);
innerGlassBack.renderOrder = 1;
cupRoot.add(innerGlassBack);

const outerGlass = new THREE.Mesh(outerGlassGeo, glassFrontMat);
outerGlass.renderOrder = 8;
cupRoot.add(outerGlass);

// Rounded glass lip torus at rim
const lipRing = new THREE.Mesh(
  new THREE.TorusGeometry(R_TOP, 0.036, 20, 72),
  new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.76,
    roughness: 0.05,
    clearcoat: 1.0,
    envMapIntensity: 2.2,
  })
);
lipRing.rotation.x = Math.PI / 2;
lipRing.position.y = H / 2;
lipRing.renderOrder = 9;
cupRoot.add(lipRing);

// 1. CRYSTAL ICE CUBES (Step 1)
const iceGroup = new THREE.Group();
cupRoot.add(iceGroup);

const iceMat = new THREE.MeshPhysicalMaterial({
  color: 0xdff2fa,
  transparent: true,
  opacity: 0.74,
  roughness: 0.07,
  metalness: 0.04,
  clearcoat: 1.0,
  clearcoatRoughness: 0.04,
  envMapIntensity: 2.3,
});

function makeRoundedCubeGeo(size = 0.54, bevel = 0.08) {
  const s = size - bevel * 2;
  const shape = new THREE.Shape();
  const r = bevel;
  shape.moveTo(-s / 2 + r, -s / 2);
  shape.lineTo(s / 2 - r, -s / 2);
  shape.quadraticCurveTo(s / 2, -s / 2, s / 2, -s / 2 + r);
  shape.lineTo(s / 2, s / 2 - r);
  shape.quadraticCurveTo(s / 2, s / 2, s / 2 - r, s / 2);
  shape.lineTo(-s / 2 + r, s / 2);
  shape.quadraticCurveTo(-s / 2, s / 2, -s / 2, s / 2 - r);
  shape.lineTo(-s / 2, -s / 2 + r);
  shape.quadraticCurveTo(-s / 2, -s / 2, -s / 2 + r, -s / 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: s,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 5,
    curveSegments: 16,
  });
  geo.center();
  return geo;
}

const cubeGeo = makeRoundedCubeGeo(0.56, 0.09);
const cubeConfigs = [
  { x: -0.26, yRest: -0.92, yFloat: -0.05, z: 0.18, rx: 0.4, ry: 0.5, rz: -0.2 },
  { x: 0.28, yRest: -0.86, yFloat: 0.08, z: -0.14, rx: -0.3, ry: 0.9, rz: 0.35 },
  { x: -0.04, yRest: -0.48, yFloat: 0.26, z: -0.22, rx: 0.65, ry: -0.4, rz: 0.15 },
  { x: 0.24, yRest: -0.38, yFloat: 0.38, z: 0.24, rx: -0.45, ry: 0.25, rz: -0.4 },
  { x: -0.30, yRest: -0.24, yFloat: 0.48, z: -0.04, rx: 0.22, ry: 1.1, rz: 0.28 },
  { x: 0.02, yRest: -0.02, yFloat: 0.62, z: 0.12, rx: -0.28, ry: -0.7, rz: 0.42 },
];
const iceMeshes = cubeConfigs.map((cfg) => {
  const m = new THREE.Mesh(cubeGeo, iceMat);
  m.position.set(cfg.x, cfg.yRest, cfg.z);
  m.rotation.set(cfg.rx, cfg.ry, cfg.rz);
  m.renderOrder = 3;
  iceGroup.add(m);
  return { mesh: m, cfg };
});

// 2. LAYERED LIQUIDS: OAT MILK + SWIRLED UJI MATCHA + WHIPPED COLD FOAM
// Using custom procedural canvas textures for organic marbling & pore detail!
function makeMatchaMarbleTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#1e4b16');
  grad.addColorStop(0.42, '#2d6822');
  grad.addColorStop(0.76, '#488837');
  grad.addColorStop(0.93, '#7cb062');
  grad.addColorStop(1, '#e8e2d0');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  for (let i = 0; i < 24; i++) {
    const x = (i / 24) * 1024 + Math.cos(i * 2.1) * 24;
    const y = 90 + (i % 6) * 44;
    ctx.fillStyle = 'rgba(20, 54, 15, 0.22)';
    ctx.beginPath();
    ctx.ellipse(x, y, 68, 22, 0.18 * Math.sin(i), 0, Math.PI * 2);
    ctx.fill();
  }

  // Creamy oat-milk wisps rising into the lower matcha boundary
  for (let i = 0; i < 44; i++) {
    const x = (i / 44) * 1024 + Math.sin(i * 3.1) * 16;
    const h = 65 + (i % 5) * 26;
    const g2 = ctx.createLinearGradient(0, 512 - h, 0, 512);
    g2.addColorStop(0, 'rgba(246, 239, 224, 0)');
    g2.addColorStop(1, 'rgba(246, 239, 224, 0.85)');
    ctx.fillStyle = g2;
    ctx.beginPath();
    ctx.ellipse(x, 512 - h * 0.28, 26 + (i % 3) * 10, h, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

function makeOatMilkTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#f7f1e3');
  g.addColorStop(0.65, '#efe5cf');
  g.addColorStop(1, '#e3d6bc');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const milkMat = new THREE.MeshPhysicalMaterial({
  map: makeOatMilkTexture(),
  roughness: 0.26,
  metalness: 0.0,
  clearcoat: 0.35,
  clearcoatRoughness: 0.2,
});

const matchaTex = makeMatchaMarbleTexture();
const matchaMat = new THREE.MeshPhysicalMaterial({
  map: matchaTex,
  roughness: 0.24,
  metalness: 0.0,
  clearcoat: 0.42,
  clearcoatRoughness: 0.18,
});

const FLAVORS = {
  strawberry: { label: 'Strawberry Cloud', hex: '#f29cb1', topHex: '#fbd3dd', dustHex: '#2c6120', berryHex: '#c82b47', dot: '#e89eb0' },
  ube: { label: 'Ube Whip', hex: '#b38ce0', topHex: '#decbf6', dustHex: '#8d2d4a', berryHex: '#6c3baa', dot: '#bfa3e2' },
  vanilla: { label: 'Salted Cream', hex: '#f4ead8', topHex: '#fffcf5', dustHex: '#2c6120', berryHex: '#c82b47', dot: '#e2d4b7' },
};
let currentFoamKey = 'strawberry';

const foamMat = new THREE.MeshPhysicalMaterial({
  color: new THREE.Color(FLAVORS.strawberry.hex),
  roughness: 0.42,
  metalness: 0.0,
  sheen: 0.55,
  sheenRoughness: 0.42,
  sheenColor: new THREE.Color('#ffffff'),
  clearcoat: 0.22,
});

// Build tapered liquid meshes dynamically updated per frame
const milkMesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 64), milkMat);
milkMesh.renderOrder = 2;
cupRoot.add(milkMesh);

const matchaMesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 64), matchaMat);
matchaMesh.renderOrder = 4;
cupRoot.add(matchaMesh);

// Pouring liquid stream coming from above during Step 2 & Step 3!
const pourStreamMat = new THREE.MeshPhysicalMaterial({
  color: 0x2d6822,
  roughness: 0.12,
  clearcoat: 1.0,
  transparent: true,
  opacity: 0.95,
});
const pourStream = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.095, 3.6, 28), pourStreamMat);
pourStream.position.set(0.08, 2.5, 0.04);
pourStream.visible = false;
pourStream.renderOrder = 6;
cupRoot.add(pourStream);

// Splash crown droplets jumping off the liquid surface during the pour!
const splashGroup = new THREE.Group();
cupRoot.add(splashGroup);
const splashDropGeo = new THREE.SphereGeometry(0.042, 14, 14);
const splashDrops = Array.from({ length: 10 }, (_, idx) => {
  const m = new THREE.Mesh(splashDropGeo, pourStreamMat);
  m.renderOrder = 6;
  splashGroup.add(m);
  return { mesh: m, angle: (idx / 10) * Math.PI * 2, phase: idx * 0.63 };
});

// Whipped Cold Foam Crown + Dome Swirl + Ceremonial Dusting (Step 4)
const foamGroup = new THREE.Group();
cupRoot.add(foamGroup);

const foamCapBody = new THREE.Mesh(new THREE.CylinderGeometry(1.10, 1.05, 0.56, 64), foamMat);
foamGroup.add(foamCapBody);

function makeWhippedTopTexture(baseHex = '#fbd3dd', dustHex = '#2c6120') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  // Radial whipped cream shading with soft swirl grooves
  const g = ctx.createRadialGradient(256, 256, 12, 256, 256, 256);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.55, baseHex);
  g.addColorStop(1, baseHex);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  // Delicate sifted ceremonial powder mist across one crescent of the foam!
  for (let i = 0; i < 1400; i++) {
    const a = (Math.sin(i * 19.13) * 0.5 + 0.5) * Math.PI * 2;
    const r = Math.pow(Math.sin(i * 73.7) * 0.5 + 0.5, 0.65) * 225;
    const x = 225 + Math.cos(a) * r * 0.92;
    const y = 240 + Math.sin(a) * r * 0.78;
    const sz = 0.7 + (i % 4) * 0.55;
    ctx.fillStyle = dustHex;
    ctx.globalAlpha = 0.16 + (i % 5) * 0.11;
    ctx.beginPath();
    ctx.arc(x, y, sz, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const foamTopMat = new THREE.MeshPhysicalMaterial({
  map: makeWhippedTopTexture(FLAVORS.strawberry.topHex, FLAVORS.strawberry.dustHex),
  roughness: 0.38,
  sheen: 0.6,
  clearcoat: 0.24,
});
const foamPillowTop = new THREE.Mesh(new THREE.SphereGeometry(1.09, 64, 32, 0, Math.PI * 2, 0, Math.PI * 0.46), foamTopMat);
foamPillowTop.scale.set(1, 0.28, 1);
foamPillowTop.position.y = 0.27;
foamGroup.add(foamPillowTop);

// Sculpted barista whipped swirl rings on top of the cold foam
const swirlRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.11, 20, 48), foamTopMat);
swirlRing1.rotation.x = Math.PI / 2 - 0.05;
swirlRing1.position.y = 0.41;
foamGroup.add(swirlRing1);

const swirlRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.085, 18, 40), foamTopMat);
swirlRing2.rotation.x = Math.PI / 2 + 0.06;
swirlRing2.position.y = 0.49;
foamGroup.add(swirlRing2);

// Plump organic strawberry heart + freeze-dried berry crumbs nestled in the cloud
const berryGarnish = new THREE.Group();
const berryMat = new THREE.MeshPhysicalMaterial({
  color: new THREE.Color(FLAVORS.strawberry.berryHex),
  roughness: 0.28,
  clearcoat: 0.55,
  clearcoatRoughness: 0.18,
});
// Lathe profile for a realistic rounded strawberry
const berryPts = [];
for (let i = 0; i <= 16; i++) {
  const t = i / 16; // 0 bottom tip -> 1 top shoulder
  const y = (t - 0.45) * 0.34;
  const r = Math.sin(Math.pow(t, 0.68) * Math.PI) * 0.19;
  berryPts.push(new THREE.Vector2(Math.max(0.002, r), y));
}
const berryBody = new THREE.Mesh(new THREE.LatheGeometry(berryPts, 32), berryMat);
berryGarnish.add(berryBody);
berryGarnish.position.set(-0.28, 0.50, 0.22);
berryGarnish.rotation.set(0.42, 0.3, -0.52);
foamGroup.add(berryGarnish);

// Delicate freeze-dried berry & matcha micro-crumbs sitting on the swirl
const dustGroup = new THREE.Group();
const dustMat = new THREE.MeshStandardMaterial({ color: 0x2c6120, roughness: 0.85 });
const speckGeo = new THREE.DodecahedronGeometry(0.011, 0);
for (let i = 0; i < 42; i++) {
  const a = i * 2.39996;
  const rad = Math.sqrt((i + 0.5) / 42) * 0.76;
  const sp = new THREE.Mesh(speckGeo, dustMat);
  const x = Math.cos(a) * rad;
  const z = Math.sin(a) * rad;
  const domeY = 0.39 + Math.sqrt(Math.max(0, 1 - rad * rad)) * 0.16;
  sp.position.set(x, domeY, z);
  sp.scale.set(1 + (i % 3) * 0.35, 0.6, 1);
  dustGroup.add(sp);
}
foamGroup.add(dustGroup);
foamGroup.renderOrder = 5;

// 3. BOROSILICATE GREEN GLASS STRAW & CAFE STICKER LABEL (Step 4 Finishing Touches)
const strawMat = new THREE.MeshPhysicalMaterial({
  color: 0x5ea352,
  transparent: true,
  opacity: 0.78,
  roughness: 0.08,
  clearcoat: 1.0,
  envMapIntensity: 2.0,
});
const strawMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.066, 3.65, 32), strawMat);
strawMesh.rotation.z = -0.15;
strawMesh.rotation.x = 0.06;
strawMesh.position.set(0.36, 0.55, -0.08);
strawMesh.renderOrder = 6;
cupRoot.add(strawMesh);

// Curved Cafe Receipt Sticker adhered to outer fluted glass!
function makeStickerTexture(flavorTitle = 'Strawberry Cloud') {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 460;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#fbf8ef';
  ctx.beginPath();
  ctx.roundRect(8, 8, 624, 444, 24);
  ctx.fill();

  ctx.strokeStyle = '#234224';
  ctx.lineWidth = 4;
  ctx.strokeRect(28, 28, 584, 404);

  ctx.fillStyle = '#234224';
  ctx.font = '700 26px system-ui, -apple-system, sans-serif';
  ctx.fillText('THE OLIVEY STUDIO', 54, 78);

  ctx.textAlign = 'right';
  ctx.font = '700 26px ui-monospace, Consolas, monospace';
  ctx.fillText('#042', 586, 78);

  ctx.strokeStyle = 'rgba(35, 66, 36, 0.24)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(54, 100);
  ctx.lineTo(586, 100);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#172118';
  ctx.font = '700 54px Georgia, serif';
  ctx.fillText(flavorTitle, 54, 174);

  ctx.fillStyle = '#3b7230';
  ctx.font = '700 30px system-ui, -apple-system, sans-serif';
  ctx.fillText('ICED UJI MATCHA LATTE', 54, 224);

  ctx.fillStyle = '#556154';
  ctx.font = '600 25px ui-monospace, Consolas, monospace';
  ctx.fillText('• 140ML BARISTA OAT CLOUD', 54, 286);
  ctx.fillText('• 4.0G FIRST-HARVEST UJI', 54, 326);
  ctx.fillText('• SEA-SALT WHIPPED CAP', 54, 366);

  // Circular Cafe Stamp Seal
  ctx.save();
  ctx.translate(510, 336);
  ctx.rotate(-0.2);
  ctx.strokeStyle = '#9e3855';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#9e3855';
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SMALL', 0, -4);
  ctx.fillText('BATCH', 0, 20);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

const stickerGeo = new THREE.CylinderGeometry(
  rAt(0.54) + 0.012,
  rAt(0.24) + 0.012,
  H * 0.30,
  48,
  1,
  true,
  -0.46,
  0.92
);
const stickerMat = new THREE.MeshPhysicalMaterial({
  map: makeStickerTexture(FLAVORS.strawberry.label),
  transparent: true,
  roughness: 0.65,
  clearcoat: 0.08,
});
const stickerMesh = new THREE.Mesh(stickerGeo, stickerMat);
stickerMesh.position.y = -H * 0.11;
stickerMesh.renderOrder = 10;
cupRoot.add(stickerMesh);

function setFoamFlavor(key) {
  if (!FLAVORS[key]) return;
  currentFoamKey = key;
  const spec = FLAVORS[key];
  foamMat.color.set(spec.hex);
  foamTopMat.map.dispose();
  foamTopMat.map = makeWhippedTopTexture(spec.topHex, spec.dustHex);
  foamTopMat.needsUpdate = true;
  berryMat.color.set(spec.berryHex);
  dustMat.color.set(spec.dustHex);
  stickerMat.map.dispose();
  stickerMat.map = makeStickerTexture(spec.label);
  stickerMat.needsUpdate = true;

  document.getElementById('flavor-label').textContent = spec.label;
  document.getElementById('flavor-dot').style.background = spec.dot;
  document.querySelectorAll('.chip[data-foam]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.foam === key);
  });
}

document.querySelectorAll('.chip[data-foam]').forEach((btn) => {
  btn.addEventListener('click', () => setFoamFlavor(btn.dataset.foam));
});

document.getElementById('flavor-cycle-btn').addEventListener('click', () => {
  const order = ['strawberry', 'ube', 'vanilla'];
  const next = order[(order.indexOf(currentFoamKey) + 1) % order.length];
  setFoamFlavor(next);
});

document.getElementById('replay-pour-btn').addEventListener('click', () => {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
});

// Helper to shape tapered cylinder geometry cleanly as fill levels change
function updateTaperedLayer(mesh, yBottomNorm, yTopNorm) {
  const hFrac = yTopNorm - yBottomNorm;
  if (hFrac <= 0.004) {
    mesh.visible = false;
    return;
  }
  mesh.visible = true;
  const rBot = rAt(yBottomNorm) * 0.945;
  const rTop = rAt(yTopNorm) * 0.945;
  const layerH = H * hFrac;
  mesh.geometry.dispose();
  mesh.geometry = new THREE.CylinderGeometry(rTop, rBot, layerH, 64);
  mesh.position.y = -H / 2 + H * (yBottomNorm + hFrac * 0.5);
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}
function smoothstep(e0, e1, x) {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

// Scroll progress tracking (0.0 at top of Step 1 -> 1.0 at Step 4)
let targetProgress = 0;
let smoothProgress = 0;
let overrideProgress = null; // exposed for deterministic Reel filming!

function readScrollProgress() {
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  return clamp01(window.scrollY / maxScroll);
}

function syncActiveStepUI(p) {
  const step = p < 0.22 ? 0 : p < 0.52 ? 1 : p < 0.80 ? 2 : 3;
  if (document.body.dataset.step !== String(step)) {
    document.body.dataset.step = String(step);
    document.querySelectorAll('.rail-dot').forEach((d) => {
      d.classList.toggle('active', Number(d.dataset.dot) === step);
    });
    document.querySelectorAll('.nav-links a').forEach((a) => {
      a.classList.toggle('active', Number(a.dataset.nav) === step);
    });
  }
}

function updateLayoutPlacement() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();

  if (w <= 900) {
    // Mobile: position 3D cup cleanly in the lower half of the screen so it NEVER collides with top text!
    cupRoot.position.set(0, -1.32, 0);
    cupRoot.scale.setScalar(0.66);
  } else {
    // Desktop/Laptop: position 3D cup in the right half column beside editorial copy
    cupRoot.position.set(1.48, -0.08, 0);
    cupRoot.scale.setScalar(1.0);
  }
}
window.addEventListener('resize', updateLayoutPlacement);
updateLayoutPlacement();

let lastT = performance.now();
function animate(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  targetProgress = overrideProgress !== null ? overrideProgress : readScrollProgress();
  if (overrideProgress !== null || reducedMotion) {
    smoothProgress = targetProgress;
  } else {
    smoothProgress += (targetProgress - smoothProgress) * Math.min(1, dt * 8.5);
  }
  const p = smoothProgress;
  syncActiveStepUI(p);

  // Stage timings across scroll 0 -> 1:
  // 0.00 - 0.18: Ice settles in chilled glass
  // 0.18 - 0.46: Barista Oat Milk pours from 0.06 -> 0.48 height; ice buoys upward
  // 0.48 - 0.76: Ceremonial Uji Matcha pours above milk from 0.48 -> 0.77 height
  // 0.76 - 0.98: Strawberry Cold Foam crowns 0.77 -> 0.93 + glass straw slides in + cafe label stamps on!
  const milkFill = smoothstep(0.14, 0.44, p) * 0.45; // bottom 0.05 .. 0.50
  const matchaFill = smoothstep(0.47, 0.76, p) * 0.28; // 0.50 .. 0.78
  const foamFill = smoothstep(0.76, 0.94, p); // 0 .. 1

  const baseFloor = 0.055;
  const milkTop = baseFloor + milkFill;
  const matchaTop = milkTop + matchaFill;

  updateTaperedLayer(milkMesh, baseFloor, milkFill > 0.005 ? milkTop : baseFloor);
  updateTaperedLayer(matchaMesh, matchaFill > 0.005 ? milkTop - 0.018 : matchaTop, matchaTop);
  matchaTex.offset.x = reducedMotion ? (p * 0.45) % 1 : (p * 0.45 + now * 0.00004) % 1;

  // Active pouring stream during Milk pour (ivory) and Matcha pour (emerald)
  const milkPourActive = p > 0.15 && p < 0.42;
  const matchaPourActive = p > 0.47 && p < 0.74;
  if (milkPourActive || matchaPourActive) {
    pourStream.visible = true;
    pourStreamMat.color.set(milkPourActive ? 0xf3ead8 : 0x2c6820);
    const surfaceY = -H / 2 + H * (milkPourActive ? milkTop : matchaTop);
    const streamTop = H / 2 + 2.2;
    const streamLen = Math.max(0.2, streamTop - surfaceY);
    pourStream.scale.set(1, streamLen / 3.6, 1);
    pourStream.position.y = surfaceY + streamLen / 2;

    splashGroup.visible = true;
    splashDrops.forEach((d) => {
      const cycle = (p * 18 + d.phase + now * 0.003) % 1;
      const rad = 0.10 + cycle * 0.34;
      const arcY = Math.sin(cycle * Math.PI) * 0.22;
      d.mesh.position.set(
        0.08 + Math.cos(d.angle) * rad,
        surfaceY + 0.02 + arcY,
        0.04 + Math.sin(d.angle) * rad
      );
      d.mesh.scale.setScalar(Math.max(0.15, 1 - cycle * 0.75));
    });
  } else {
    pourStream.visible = false;
    splashGroup.visible = false;
  }

  // Ice cubes buoy upward smoothly as liquid rises
  const liquidFloat = smoothstep(0.18, 0.68, p);
  iceMeshes.forEach(({ mesh, cfg }, idx) => {
    const bob = reducedMotion ? 0 : Math.sin(now * 0.0018 + idx * 1.3) * 0.025;
    mesh.position.y = cfg.yRest + (cfg.yFloat - cfg.yRest) * liquidFloat + bob;
    mesh.rotation.y = cfg.ry + p * 0.9 + (reducedMotion ? 0 : Math.sin(now * 0.001 + idx) * 0.06);
  });

  // Cold Foam Crown
  if (foamFill > 0.01) {
    foamGroup.visible = true;
    const foamBaseY = -H / 2 + H * matchaTop;
    foamGroup.position.y = foamBaseY + 0.18 * foamFill;
    foamGroup.scale.set(0.92 + 0.08 * foamFill, Math.max(0.05, foamFill), 0.92 + 0.08 * foamFill);
  } else {
    foamGroup.visible = false;
  }

  // Borosilicate Glass Straw slides down into the drink at finish
  const strawIn = smoothstep(0.79, 0.95, p);
  strawMesh.visible = strawIn > 0.01;
  strawMesh.position.y = 2.5 - (2.5 - 0.52) * strawIn;

  // Cafe Receipt Sticker presses smoothly onto the front glass at finish
  const stickerIn = smoothstep(0.83, 0.97, p);
  stickerMesh.visible = stickerIn > 0.01;
  stickerMat.opacity = stickerIn;
  const popScale = stickerIn < 1 ? 1.08 - 0.08 * stickerIn : 1.0;
  stickerMesh.scale.set(popScale, popScale, popScale);

  // Subtle physical camera & glass rotation as user scrolls
  cupRoot.rotation.y = -0.32 + p * 0.36 + (reducedMotion ? 0 : Math.sin(now * 0.0007) * 0.03);
  cupRoot.rotation.x = 0.08 - p * 0.04;

  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);

// Debug & Reel capture API
window.matchaScrollDebug = () => ({
  progress: Number(smoothProgress.toFixed(3)),
  step: Number(document.body.dataset.step),
  foamFlavor: currentFoamKey,
  milkVisible: milkMesh.visible,
  matchaVisible: matchaMesh.visible,
  foamVisible: foamGroup.visible,
  stickerVisible: stickerMesh.visible,
});

window.setMatchaScrollProgress = (p) => {
  overrideProgress = p === null ? null : clamp01(p);
  if (p !== null) {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo({ top: maxScroll * clamp01(p), behavior: 'instant' });
  }
};
