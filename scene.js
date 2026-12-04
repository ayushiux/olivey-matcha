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
renderer.toneMappingExposure = 1.1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.025).texture;
scene.environmentIntensity = 1.15;

const camera = new THREE.PerspectiveCamera(29, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0.42, 8.9);

// Studio lighting with crisp glassware rim & overhead key
const keyLight = new THREE.DirectionalLight(0xfffaf2, 2.8);
keyLight.position.set(4.5, 7.6, 6.2);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
scene.add(keyLight);

const leftStripLight = new THREE.DirectionalLight(0xeef8ff, 2.1);
leftStripLight.position.set(-5.6, 3.8, 3.2);
scene.add(leftStripLight);

const backRimLight = new THREE.DirectionalLight(0xdff5d8, 1.75);
backRimLight.position.set(0.8, 5.2, -5.0);
scene.add(backRimLight);

const bounceLight = new THREE.DirectionalLight(0xfff0f3, 0.9);
bounceLight.position.set(1.5, -4.0, 4.5);
scene.add(bounceLight);

scene.add(new THREE.AmbientLight(0xffffff, 0.48));

// Root assembly positioned dynamically on right side (desktop) or lower-center (mobile)
const cupRoot = new THREE.Group();
scene.add(cupRoot);

// Realistic heavy-bottomed fluted cafe glass dimensions
const H = 3.28;
const R_BOT = 0.87;
const R_TOP = 1.17;
const WALL_THICK = 0.068; // Visible thick borosilicate glass wall!
const SHAM_TOP_NORM = 0.115; // Thick solid crystal sham base (bottom 11.5% of tumbler)
const rOuterAt = (yNorm) => R_BOT + (R_TOP - R_BOT) * yNorm;
const rInnerAt = (yNorm) => rOuterAt(yNorm) - WALL_THICK;

// Soft contact shadow + subtle emerald-clear glass caustic glow on the surface below
function makeContactShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  const g = ctx.createRadialGradient(256, 256, 28, 256, 256, 236);
  g.addColorStop(0, 'rgba(14, 22, 15, 0.46)');
  g.addColorStop(0.42, 'rgba(18, 28, 19, 0.22)');
  g.addColorStop(0.75, 'rgba(18, 28, 19, 0.06)');
  g.addColorStop(1, 'rgba(18, 28, 19, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  // Refracted glass caustic crescent on right-front
  const cg = ctx.createRadialGradient(305, 280, 8, 305, 280, 95);
  cg.addColorStop(0, 'rgba(225, 245, 220, 0.28)');
  cg.addColorStop(1, 'rgba(225, 245, 220, 0)');
  ctx.fillStyle = cg;
  ctx.fillRect(0, 0, 512, 512);

  return new THREE.CanvasTexture(c);
}

const shadowPlane = new THREE.Mesh(
  new THREE.PlaneGeometry(3.8, 3.8),
  new THREE.MeshBasicMaterial({ map: makeContactShadowTexture(), transparent: true, depthWrite: false })
);
shadowPlane.rotation.x = -Math.PI / 2;
shadowPlane.position.y = -H / 2 - 0.19;
cupRoot.add(shadowPlane);

// Hand-thrown speckled ceramic coaster with subtle recessed lip
function makeCeramicSpeckleTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e7dfd0';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 650; i++) {
    const x = (Math.sin(i * 91.7) * 0.5 + 0.5) * 512;
    const y = (Math.cos(i * 47.3) * 0.5 + 0.5) * 512;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(92, 78, 62, 0.28)' : 'rgba(130, 115, 96, 0.18)';
    ctx.beginPath();
    ctx.arc(x, y, 0.8 + (i % 3) * 0.65, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const coasterPts = [
  new THREE.Vector2(0.0, -0.08),
  new THREE.Vector2(1.06, -0.08),
  new THREE.Vector2(1.13, -0.02),
  new THREE.Vector2(1.14, 0.05),
  new THREE.Vector2(1.05, 0.06),
  new THREE.Vector2(0.98, 0.02),
  new THREE.Vector2(0.0, 0.02),
];
const coaster = new THREE.Mesh(
  new THREE.LatheGeometry(coasterPts, 72),
  new THREE.MeshPhysicalMaterial({
    map: makeCeramicSpeckleTexture(),
    roughness: 0.52,
    clearcoat: 0.25,
    clearcoatRoughness: 0.3,
  })
);
coaster.position.y = -H / 2 - 0.10;
coaster.receiveShadow = true;
cupRoot.add(coaster);

// ============================================================================
// 1. REALISTIC SCULPTED FLUTED GLASS TUMBLER (True 3D Ribbed Geometry + Fresnel)
// ============================================================================
function createFlutedShellGeometry({
  rBot,
  rTop,
  height,
  yOffset = 0,
  flutes = 28,
  fluteAmp = 0.014,
  radialSegs = 224,
  heightSegs = 40,
  openEnded = true,
}) {
  const geo = new THREE.CylinderGeometry(rTop, rBot, height, radialSegs, heightSegs, openEnded);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.0001) {
      const theta = Math.atan2(z, x);
      const yNorm = (y + height / 2) / height;
      // Smoothly taper flutes out near the very lip and heavy sham base, like real pressed café glassware!
      const edgeFade = Math.sin(Math.min(1, yNorm / 0.10) * (Math.PI / 2)) *
                       Math.sin(Math.min(1, (1 - yNorm) / 0.09) * (Math.PI / 2));
      // Scalloped convex outer flutes
      const rib = (Math.abs(Math.cos(theta * (flutes / 2))) - 0.5) * 2.0;
      const newR = r + rib * fluteAmp * edgeFade;
      pos.setX(i, (x / r) * newR);
      pos.setZ(i, (z / r) * newR);
    }
    pos.setY(i, y + yOffset);
  }
  geo.computeVertexNormals();
  return geo;
}

// High-contrast studio glass reflection + Fresnel edge tint map
function makeRealisticGlassMap() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 1024, 512);

  // Subtle green-tinted borosilicate edge absorption on left & right silhouettes
  const baseG = ctx.createLinearGradient(0, 0, 1024, 0);
  baseG.addColorStop(0.00, 'rgba(195, 224, 206, 0.34)');
  baseG.addColorStop(0.11, 'rgba(240, 248, 243, 0.08)');
  baseG.addColorStop(0.18, 'rgba(255, 255, 255, 0.56)'); // Primary left softbox specular bar
  baseG.addColorStop(0.23, 'rgba(255, 255, 255, 0.04)');
  baseG.addColorStop(0.50, 'rgba(255, 255, 255, 0.02)');
  baseG.addColorStop(0.77, 'rgba(255, 255, 255, 0.05)');
  baseG.addColorStop(0.83, 'rgba(255, 255, 255, 0.42)'); // Secondary right rim highlight
  baseG.addColorStop(0.90, 'rgba(215, 236, 222, 0.14)');
  baseG.addColorStop(1.00, 'rgba(195, 224, 206, 0.34)');
  ctx.fillStyle = baseG;
  ctx.fillRect(0, 0, 1024, 512);

  // Crisp thin razor secondary reflection line
  const razor = ctx.createLinearGradient(252, 0, 270, 0);
  razor.addColorStop(0, 'rgba(255,255,255,0)');
  razor.addColorStop(0.5, 'rgba(255,255,255,0.48)');
  razor.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = razor;
  ctx.fillRect(252, 18, 18, 476);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const glassReflectionMap = makeRealisticGlassMap();

// Back interior wall of glass (subtle optical depth + thick wall silhouette)
const glassBackShell = new THREE.Mesh(
  createFlutedShellGeometry({
    rBot: R_BOT - WALL_THICK * 0.45,
    rTop: R_TOP - WALL_THICK * 0.45,
    height: H * (1 - SHAM_TOP_NORM),
    yOffset: (H * SHAM_TOP_NORM) / 2,
    flutes: 28,
    fluteAmp: 0.008,
  }),
  new THREE.MeshPhysicalMaterial({
    color: 0xdcebe0,
    transparent: true,
    opacity: 0.17,
    roughness: 0.08,
    metalness: 0.05,
    clearcoat: 1.0,
    envMapIntensity: 1.5,
    depthWrite: false,
    side: THREE.BackSide,
  })
);
glassBackShell.renderOrder = 1;
cupRoot.add(glassBackShell);

// Heavy solid crystal sham base at the bottom of the glass (with concave inner optical dome!)
const shamHeight = H * SHAM_TOP_NORM;
const shamPts = [
  new THREE.Vector2(0.0, -H / 2),
  new THREE.Vector2(R_BOT * 0.94, -H / 2),
  new THREE.Vector2(R_BOT, -H / 2 + 0.045),
  new THREE.Vector2(rOuterAt(SHAM_TOP_NORM), -H / 2 + shamHeight),
  new THREE.Vector2(rInnerAt(SHAM_TOP_NORM), -H / 2 + shamHeight),
  new THREE.Vector2(rInnerAt(SHAM_TOP_NORM) * 0.65, -H / 2 + shamHeight - 0.055),
  new THREE.Vector2(0.0, -H / 2 + shamHeight - 0.075),
];
const glassShamMesh = new THREE.Mesh(
  new THREE.LatheGeometry(shamPts, 96),
  new THREE.MeshPhysicalMaterial({
    color: 0xd3e6d8,
    transparent: true,
    opacity: 0.56,
    roughness: 0.06,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 2.5,
    depthWrite: false,
  })
);
glassShamMesh.renderOrder = 7;
cupRoot.add(glassShamMesh);

// Bright internal refractive cushion ring inside the sham base (gives real thick-bottomed barware look!)
const shamRefractRing = new THREE.Mesh(
  new THREE.TorusGeometry(R_BOT * 0.72, 0.048, 20, 72),
  new THREE.MeshPhysicalMaterial({
    color: 0xf4fbf6,
    transparent: true,
    opacity: 0.55,
    roughness: 0.04,
    clearcoat: 1.0,
    envMapIntensity: 2.8,
    depthWrite: false,
  })
);
shamRefractRing.rotation.x = Math.PI / 2;
shamRefractRing.scale.set(1, 1, 0.65);
shamRefractRing.position.y = -H / 2 + shamHeight * 0.46;
shamRefractRing.renderOrder = 7;
cupRoot.add(shamRefractRing);

// Outer sculpted 3D fluted glass wall (FrontSide with custom Fresnel shader boost + physical clearcoat)
const glassFrontMat = new THREE.MeshPhysicalMaterial({
  color: 0xffffff,
  map: glassReflectionMap,
  transparent: true,
  opacity: 0.44,
  roughness: 0.035,
  metalness: 0.06,
  clearcoat: 1.0,
  clearcoatRoughness: 0.025,
  envMapIntensity: 2.45,
  depthWrite: false,
  side: THREE.FrontSide,
});

// Inject view-dependent Fresnel edge refraction so the thick glass edges glow like real crystal on both light & dark bands!
glassFrontMat.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <dithering_fragment>',
    `
    float viewDot = abs(dot(normalize(vNormal), normalize(vViewPosition)));
    float fresnel = pow(1.0 - viewDot, 2.7);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.89, 0.96, 0.91), fresnel * 0.68);
    gl_FragColor.a = clamp(gl_FragColor.a + fresnel * 0.54, 0.0, 0.92);
    #include <dithering_fragment>
    `
  );
};

const outerGlass = new THREE.Mesh(
  createFlutedShellGeometry({
    rBot: R_BOT,
    rTop: R_TOP,
    height: H,
    yOffset: 0,
    flutes: 28,
    fluteAmp: 0.015,
  }),
  glassFrontMat
);
outerGlass.renderOrder = 9;
cupRoot.add(outerGlass);

// Thick fire-polished rounded glass lip at the rim
const lipRing = new THREE.Mesh(
  new THREE.TorusGeometry(R_TOP - WALL_THICK * 0.42, WALL_THICK * 0.56, 28, 96),
  new THREE.MeshPhysicalMaterial({
    color: 0xf4faf5,
    transparent: true,
    opacity: 0.82,
    roughness: 0.03,
    metalness: 0.08,
    clearcoat: 1.0,
    envMapIntensity: 2.8,
  })
);
lipRing.rotation.x = Math.PI / 2;
lipRing.position.y = H / 2;
lipRing.renderOrder = 10;
cupRoot.add(lipRing);

// Real 3D chilled condensation beads clinging to the outside of the fluted tumbler!
const dropletGeo = new THREE.SphereGeometry(0.014, 10, 10);
const dropletMat = new THREE.MeshPhysicalMaterial({
  color: 0xffffff,
  transparent: true,
  opacity: 0.34,
  roughness: 0.03,
  clearcoat: 1.0,
  envMapIntensity: 2.2,
  depthWrite: false,
});
const dropletCount = 160;
const condensationMesh = new THREE.InstancedMesh(dropletGeo, dropletMat, dropletCount);
const dummy = new THREE.Object3D();
const hash01 = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
};
for (let i = 0; i < dropletCount; i++) {
  const yNorm = 0.13 + hash01(i * 3.17) * 0.78;
  const theta = hash01(i * 7.91 + 19.3) * Math.PI * 2;
  // Keep droplets lighter over the front receipt sticker zone so text stays razor-sharp
  const inStickerZone = Math.abs(Math.atan2(Math.sin(theta), Math.cos(theta)) - Math.PI / 2) < 0.44 && yNorm > 0.25 && yNorm < 0.56;
  const r = rOuterAt(yNorm) + 0.005;
  const y = -H / 2 + H * yNorm;
  dummy.position.set(Math.cos(theta) * r, y, Math.sin(theta) * r);
  dummy.lookAt(0, y, 0);
  const s = inStickerZone ? 0.001 : 0.38 + hash01(i * 13.7) * 0.85;
  dummy.scale.set(s, s * 1.24, s * 0.46);
  dummy.updateMatrix();
  condensationMesh.setMatrixAt(i, dummy.matrix);
}
condensationMesh.renderOrder = 10;
cupRoot.add(condensationMesh);

// ============================================================================
// 2. LAYER 01: SCULPTED CRYSTAL ICE CUBES (With internal frost core)
// ============================================================================
const iceGroup = new THREE.Group();
cupRoot.add(iceGroup);

const iceMat = new THREE.MeshPhysicalMaterial({
  color: 0xe6f6fc,
  transparent: true,
  opacity: 0.76,
  roughness: 0.06,
  metalness: 0.05,
  clearcoat: 1.0,
  clearcoatRoughness: 0.03,
  envMapIntensity: 2.6,
});
const iceCoreMat = new THREE.MeshBasicMaterial({
  color: 0xffffff,
  transparent: true,
  opacity: 0.34,
});

function makeSculptedIceGeo(size = 0.55, bevel = 0.09) {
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
  // Subtle organic melt facets so cubes look like real cafe ice rather than CAD blocks
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const vx = p.getX(i);
    const vy = p.getY(i);
    const vz = p.getZ(i);
    const n = 1 + 0.045 * Math.sin(vx * 7.2 + vy * 5.4) * Math.cos(vz * 6.8);
    p.setXYZ(i, vx * n, vy * n, vz * n);
  }
  geo.computeVertexNormals();
  return geo;
}

const cubeGeo = makeSculptedIceGeo(0.55, 0.095);
const coreGeo = new THREE.SphereGeometry(0.14, 14, 14);
const cubeConfigs = [
  { x: -0.25, yRest: -0.88, yFloat: -0.02, z: 0.19, rx: 0.42, ry: 0.52, rz: -0.22 },
  { x: 0.27, yRest: -0.82, yFloat: 0.12, z: -0.15, rx: -0.32, ry: 0.92, rz: 0.36 },
  { x: -0.03, yRest: -0.46, yFloat: 0.28, z: -0.21, rx: 0.65, ry: -0.42, rz: 0.16 },
  { x: 0.23, yRest: -0.35, yFloat: 0.42, z: 0.23, rx: -0.46, ry: 0.25, rz: -0.40 },
  { x: -0.29, yRest: -0.20, yFloat: 0.52, z: -0.04, rx: 0.22, ry: 1.12, rz: 0.28 },
  { x: 0.03, yRest: 0.02, yFloat: 0.66, z: 0.13, rx: -0.28, ry: -0.72, rz: 0.42 },
];
const iceMeshes = cubeConfigs.map((cfg) => {
  const grp = new THREE.Group();
  const shell = new THREE.Mesh(cubeGeo, iceMat);
  const core = new THREE.Mesh(coreGeo, iceCoreMat);
  core.scale.set(1.2, 0.8, 1.0);
  grp.add(core, shell);
  grp.position.set(cfg.x, cfg.yRest, cfg.z);
  grp.rotation.set(cfg.rx, cfg.ry, cfg.rz);
  shell.renderOrder = 4;
  core.renderOrder = 3;
  iceGroup.add(grp);
  return { mesh: grp, cfg };
});

// ============================================================================
// 3. PROGRESSIVE DRINK LAYERS (Compote -> Oat Milk -> Uji Matcha -> Cold Foam)
// ============================================================================
const FLAVORS = {
  strawberry: {
    label: 'Strawberry Cloud',
    compoteTop: '#c92a49',
    compoteDeep: '#6c0f23',
    seedColor: '#f6d59e',
    foamHex: '#f3a1b5',
    foamTopHex: '#fce0e7',
    dustHex: '#2c6120',
    berryHex: '#c82b47',
    dot: '#e89eb0',
  },
  ube: {
    label: 'Ube Whip',
    compoteTop: '#7a42b8',
    compoteDeep: '#3d1969',
    seedColor: '#e9dbfa',
    foamHex: '#b48ee2',
    foamTopHex: '#e3d3f8',
    dustHex: '#8d2d4a',
    berryHex: '#6c3baa',
    dot: '#bfa3e2',
  },
  vanilla: {
    label: 'Salted Cream',
    compoteTop: '#b86b2b',
    compoteDeep: '#5e300d',
    seedColor: '#241509',
    foamHex: '#f4ead8',
    foamTopHex: '#fffdf7',
    dustHex: '#2c6120',
    berryHex: '#c82b47',
    dot: '#e2d4b7',
  },
};
let currentFoamKey = 'strawberry';

// LAYER 02 TEXTURE: Jammy Crushed Berry Compote / Reduction with Real Seeds & Pulp
function makeCompoteTexture(spec) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#f2e8d5'); // Seamless creamy feather into oat milk above
  g.addColorStop(0.14, '#e6b2b8');
  g.addColorStop(0.32, spec.compoteTop);
  g.addColorStop(0.72, spec.compoteDeep);
  g.addColorStop(1, spec.compoteDeep);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 256);

  // Creamy oat-milk wisps dipping softly into the upper berry boundary
  for (let i = 0; i < 42; i++) {
    const x = (i / 42) * 1024 + Math.sin(i * 2.7) * 14;
    const h = 34 + (i % 4) * 16;
    const wg = ctx.createLinearGradient(0, 0, 0, h * 1.6);
    wg.addColorStop(0, 'rgba(244, 235, 218, 0.9)');
    wg.addColorStop(1, 'rgba(244, 235, 218, 0)');
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.ellipse(x, 12, 22 + (i % 3) * 9, h, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tiny real strawberry achenes / vanilla specks suspended in the compote
  for (let i = 0; i < 220; i++) {
    const x = (Math.sin(i * 45.3) * 0.5 + 0.5) * 1024;
    const y = 68 + (Math.cos(i * 19.7) * 0.5 + 0.5) * 176;
    ctx.fillStyle = spec.seedColor;
    ctx.globalAlpha = 0.48;
    ctx.beginPath();
    ctx.ellipse(x, y, 2.2, 1.2, (i % 6) * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

// LAYER 03 TEXTURE: Cold-Pressed Velvet Oat Milk with Bottom Blush Wisps
function makeOatMilkTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#faf5ea');
  g.addColorStop(0.76, '#f4ecdc');
  g.addColorStop(0.94, '#f2e5d4');
  g.addColorStop(1, '#eed8d3');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 512);

  // Delicate silky vertical milk clouds
  for (let i = 0; i < 28; i++) {
    const x = (i / 28) * 1024;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.beginPath();
    ctx.ellipse(x, 220 + Math.sin(i) * 50, 38, 150, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

// LAYER 04 TEXTURE: Stone-Milled Uji Matcha Marbling into Oat Milk Below
function makeMatchaMarbleTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#184211');
  grad.addColorStop(0.38, '#28621d');
  grad.addColorStop(0.72, '#448533');
  grad.addColorStop(0.91, '#7eb263');
  grad.addColorStop(1, '#f4ecdb');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // Deep ceremonial chasen whisk ribbons
  for (let i = 0; i < 28; i++) {
    const x = (i / 28) * 1024 + Math.cos(i * 2.1) * 24;
    const y = 85 + (i % 6) * 44;
    ctx.fillStyle = 'rgba(16, 48, 12, 0.28)';
    ctx.beginPath();
    ctx.ellipse(x, y, 72, 20, 0.16 * Math.sin(i), 0, Math.PI * 2);
    ctx.fill();
  }

  // Organic feathery matcha fingers sinking into the oat milk cloud
  for (let i = 0; i < 48; i++) {
    const x = (i / 48) * 1024 + Math.sin(i * 3.1) * 14;
    const h = 70 + (i % 5) * 28;
    const g2 = ctx.createLinearGradient(0, 512 - h, 0, 512);
    g2.addColorStop(0, 'rgba(250, 245, 234, 0)');
    g2.addColorStop(1, 'rgba(250, 245, 234, 0.92)');
    ctx.fillStyle = g2;
    ctx.beginPath();
    ctx.ellipse(x, 512 - h * 0.26, 24 + (i % 3) * 10, h, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

const compoteTex = makeCompoteTexture(FLAVORS.strawberry);
const compoteMat = new THREE.MeshPhysicalMaterial({
  map: compoteTex,
  roughness: 0.2,
  clearcoat: 0.55,
  clearcoatRoughness: 0.14,
});

const milkTex = makeOatMilkTexture();
const milkMat = new THREE.MeshPhysicalMaterial({
  map: milkTex,
  roughness: 0.24,
  clearcoat: 0.38,
  clearcoatRoughness: 0.18,
});

const matchaTex = makeMatchaMarbleTexture();
const matchaMat = new THREE.MeshPhysicalMaterial({
  map: matchaTex,
  roughness: 0.22,
  clearcoat: 0.45,
  clearcoatRoughness: 0.16,
});

const compoteMesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 72), compoteMat);
compoteMesh.renderOrder = 2;
cupRoot.add(compoteMesh);

const milkMesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 72), milkMat);
milkMesh.renderOrder = 3;
cupRoot.add(milkMesh);

const matchaMesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 72), matchaMat);
matchaMesh.renderOrder = 5;
cupRoot.add(matchaMesh);

// Bright glossy liquid meniscus ring riding the top of the active liquid surface!
const meniscusMat = new THREE.MeshPhysicalMaterial({
  color: 0xffffff,
  transparent: true,
  opacity: 0.52,
  roughness: 0.06,
  clearcoat: 1.0,
  envMapIntensity: 2.2,
  depthWrite: false,
});
const meniscusRing = new THREE.Mesh(new THREE.TorusGeometry(1, 0.016, 16, 72), meniscusMat);
meniscusRing.rotation.x = Math.PI / 2;
meniscusRing.visible = false;
meniscusRing.renderOrder = 6;
cupRoot.add(meniscusRing);

// Active pouring stream + crown splash droplets for Compote, Oat Milk, and Uji Matcha!
const pourStreamMat = new THREE.MeshPhysicalMaterial({
  color: 0x2d6822,
  roughness: 0.1,
  clearcoat: 1.0,
  transparent: true,
  opacity: 0.96,
});
const pourStream = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.092, 3.8, 28), pourStreamMat);
pourStream.position.set(0.06, 2.5, 0.04);
pourStream.visible = false;
pourStream.renderOrder = 6;
cupRoot.add(pourStream);

const splashGroup = new THREE.Group();
cupRoot.add(splashGroup);
const splashDropGeo = new THREE.SphereGeometry(0.038, 14, 14);
const splashDrops = Array.from({ length: 12 }, (_, idx) => {
  const m = new THREE.Mesh(splashDropGeo, pourStreamMat);
  m.renderOrder = 6;
  splashGroup.add(m);
  return { mesh: m, angle: (idx / 12) * Math.PI * 2, phase: idx * 0.57 };
});

// ============================================================================
// 4. LAYER 05: WHIPPED SEA-SALT COLD FOAM CROWN + BENT GLASS STRAW + LABEL
// ============================================================================
const foamMat = new THREE.MeshPhysicalMaterial({
  color: new THREE.Color(FLAVORS.strawberry.foamHex),
  roughness: 0.38,
  sheen: 0.6,
  sheenRoughness: 0.4,
  sheenColor: new THREE.Color('#ffffff'),
  clearcoat: 0.22,
});

function makeWhippedTopTexture(baseHex = '#fce0e7', dustHex = '#2c6120') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  const g = ctx.createRadialGradient(256, 256, 12, 256, 256, 256);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.55, baseHex);
  g.addColorStop(1, baseHex);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  // Fine sifted ceremonial matcha powder mist across one crescent of the foam
  for (let i = 0; i < 1500; i++) {
    const a = (Math.sin(i * 19.13) * 0.5 + 0.5) * Math.PI * 2;
    const r = Math.pow(Math.sin(i * 73.7) * 0.5 + 0.5, 0.65) * 228;
    const x = 220 + Math.cos(a) * r * 0.92;
    const y = 242 + Math.sin(a) * r * 0.78;
    const sz = 0.65 + (i % 4) * 0.5;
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

const foamGroup = new THREE.Group();
cupRoot.add(foamGroup);

const rFoamTop = rInnerAt(0.955);
const rFoamBot = rInnerAt(0.80);
const foamCapBody = new THREE.Mesh(new THREE.CylinderGeometry(rFoamTop, rFoamBot, 0.52, 72), foamMat);
foamGroup.add(foamCapBody);

const foamTopMat = new THREE.MeshPhysicalMaterial({
  map: makeWhippedTopTexture(FLAVORS.strawberry.foamTopHex, FLAVORS.strawberry.dustHex),
  roughness: 0.36,
  sheen: 0.62,
  clearcoat: 0.24,
});
const foamPillowTop = new THREE.Mesh(
  new THREE.SphereGeometry(rFoamTop * 0.995, 64, 32, 0, Math.PI * 2, 0, Math.PI * 0.46),
  foamTopMat
);
foamPillowTop.scale.set(1, 0.28, 1);
foamPillowTop.position.y = 0.25;
foamGroup.add(foamPillowTop);

const swirlRing1 = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.105, 20, 48), foamTopMat);
swirlRing1.rotation.x = Math.PI / 2 - 0.05;
swirlRing1.position.y = 0.38;
foamGroup.add(swirlRing1);

const swirlRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.082, 18, 40), foamTopMat);
swirlRing2.rotation.x = Math.PI / 2 + 0.06;
swirlRing2.position.y = 0.46;
foamGroup.add(swirlRing2);

// Plump strawberry heart garnish nestled into the whipped cloud
const berryGarnish = new THREE.Group();
const berryMat = new THREE.MeshPhysicalMaterial({
  color: new THREE.Color(FLAVORS.strawberry.berryHex),
  roughness: 0.26,
  clearcoat: 0.58,
  clearcoatRoughness: 0.16,
});
const berryPts = [];
for (let i = 0; i <= 16; i++) {
  const t = i / 16;
  const y = (t - 0.45) * 0.34;
  const r = Math.sin(Math.pow(t, 0.68) * Math.PI) * 0.185;
  berryPts.push(new THREE.Vector2(Math.max(0.002, r), y));
}
const berryBody = new THREE.Mesh(new THREE.LatheGeometry(berryPts, 32), berryMat);
berryGarnish.add(berryBody);
berryGarnish.position.set(-0.27, 0.47, 0.21);
berryGarnish.rotation.set(0.42, 0.3, -0.52);
foamGroup.add(berryGarnish);

// Micro-crumb ceremonial garnish
const dustGroup = new THREE.Group();
const dustMat = new THREE.MeshStandardMaterial({ color: 0x2c6120, roughness: 0.85 });
const speckGeo = new THREE.DodecahedronGeometry(0.0105, 0);
for (let i = 0; i < 40; i++) {
  const a = i * 2.39996;
  const rad = Math.sqrt((i + 0.5) / 40) * 0.74;
  const sp = new THREE.Mesh(speckGeo, dustMat);
  const x = Math.cos(a) * rad;
  const z = Math.sin(a) * rad;
  const domeY = 0.36 + Math.sqrt(Math.max(0, 1 - rad * rad)) * 0.16;
  sp.position.set(x, domeY, z);
  sp.scale.set(1 + (i % 3) * 0.35, 0.6, 1);
  dustGroup.add(sp);
}
foamGroup.add(dustGroup);
foamGroup.renderOrder = 6;

// Realistic Bent Hollow Borosilicate Green Glass Straw!
const strawCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-0.08, -1.18, 0.04),
  new THREE.Vector3(0.24, 1.48, -0.05),
  new THREE.Vector3(0.32, 1.98, -0.06),
  new THREE.Vector3(0.58, 2.36, -0.02),
]);
const strawGroup = new THREE.Group();
const strawOuterMat = new THREE.MeshPhysicalMaterial({
  color: 0x6ab35c,
  transparent: true,
  opacity: 0.72,
  roughness: 0.04,
  metalness: 0.06,
  clearcoat: 1.0,
  envMapIntensity: 2.5,
});
const strawInnerMat = new THREE.MeshPhysicalMaterial({
  color: 0xdff5d8,
  transparent: true,
  opacity: 0.36,
  roughness: 0.08,
  side: THREE.BackSide,
});
const strawOuter = new THREE.Mesh(new THREE.TubeGeometry(strawCurve, 64, 0.064, 24, false), strawOuterMat);
const strawInner = new THREE.Mesh(new THREE.TubeGeometry(strawCurve, 64, 0.044, 20, false), strawInnerMat);
strawGroup.add(strawInner, strawOuter);
strawGroup.renderOrder = 7;
cupRoot.add(strawGroup);

// Curved Cafe Receipt Sticker adhered to outer fluted glass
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
  ctx.fillText(flavorTitle, 54, 172);

  ctx.fillStyle = '#3b7230';
  ctx.font = '700 28px system-ui, -apple-system, sans-serif';
  ctx.fillText('5-LAYER ICED UJI MATCHA', 54, 218);

  ctx.fillStyle = '#556154';
  ctx.font = '600 24px ui-monospace, Consolas, monospace';
  ctx.fillText('• 35ML HOUSE FRUIT COMPOTE', 54, 274);
  ctx.fillText('• 140ML BARISTA OAT CLOUD', 54, 312);
  ctx.fillText('• 4.0G FIRST-HARVEST UJI', 54, 350);
  ctx.fillText('• SEA-SALT WHIPPED CROWN', 54, 388);

  ctx.save();
  ctx.translate(514, 338);
  ctx.rotate(-0.2);
  ctx.strokeStyle = '#9e3855';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 50, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#9e3855';
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FIVE', 0, -4);
  ctx.fillText('LAYERS', 0, 19);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

const stickerGeo = new THREE.CylinderGeometry(
  rOuterAt(0.55) + 0.018,
  rOuterAt(0.26) + 0.018,
  H * 0.29,
  56,
  1,
  true,
  -0.44,
  0.88
);
const stickerMat = new THREE.MeshPhysicalMaterial({
  map: makeStickerTexture(FLAVORS.strawberry.label),
  transparent: true,
  roughness: 0.62,
  clearcoat: 0.08,
});
const stickerMesh = new THREE.Mesh(stickerGeo, stickerMat);
stickerMesh.position.y = -H * 0.095;
stickerMesh.renderOrder = 11;
cupRoot.add(stickerMesh);

function setFoamFlavor(key) {
  if (!FLAVORS[key]) return;
  currentFoamKey = key;
  const spec = FLAVORS[key];

  compoteMat.map.dispose();
  compoteMat.map = makeCompoteTexture(spec);
  compoteMat.needsUpdate = true;

  foamMat.color.set(spec.foamHex);
  foamTopMat.map.dispose();
  foamTopMat.map = makeWhippedTopTexture(spec.foamTopHex, spec.dustHex);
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

// Shape inner tapered liquid layers cleanly inside the thick glass cavity
function updateTaperedLayer(mesh, yBottomNorm, yTopNorm) {
  const hFrac = yTopNorm - yBottomNorm;
  if (hFrac <= 0.004) {
    mesh.visible = false;
    return;
  }
  mesh.visible = true;
  const rBot = rInnerAt(yBottomNorm) * 0.992;
  const rTop = rInnerAt(yTopNorm) * 0.992;
  const layerH = H * hFrac;
  mesh.geometry.dispose();
  mesh.geometry = new THREE.CylinderGeometry(rTop, rBot, layerH, 72);
  mesh.position.y = -H / 2 + H * (yBottomNorm + hFrac * 0.5);
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}
function smoothstep(e0, e1, x) {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

let targetProgress = 0;
let smoothProgress = 0;
let overrideProgress = null;

function readScrollProgress() {
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  return clamp01(window.scrollY / maxScroll);
}

function syncActiveStepUI(p) {
  const step = p < 0.16 ? 0 : p < 0.38 ? 1 : p < 0.62 ? 2 : p < 0.84 ? 3 : 4;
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
    cupRoot.position.set(0, -1.34, 0);
    cupRoot.scale.setScalar(0.65);
  } else {
    cupRoot.position.set(1.48, -0.10, 0);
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

  // =========================================================================
  // 5-LAYER PROGRESSIVE SCROLL CHOREOGRAPHY (0.00 -> 1.00)
  //   0.00 - 0.14: Layer 1 — Chilled fluted glass & crystal ice
  //   0.14 - 0.34: Layer 2 — Crushed Berry Compote spoons into base (0.115 -> 0.280)
  //   0.36 - 0.58: Layer 3 — Barista Oat Milk cascades above fruit (0.280 -> 0.595)
  //   0.60 - 0.82: Layer 4 — First-Harvest Uji Matcha pours over dark band (0.595 -> 0.820)
  //   0.83 - 0.98: Layer 5 — Whipped Sea-Salt Foam Crown + Bent Straw + Bar Ticket!
  // =========================================================================
  const baseFloor = SHAM_TOP_NORM; // 0.115 right above solid crystal sham base
  const compoteFill = smoothstep(0.12, 0.33, p) * 0.165; // up to 0.280
  const milkFill = smoothstep(0.35, 0.58, p) * 0.315;    // up to 0.595
  const matchaFill = smoothstep(0.60, 0.82, p) * 0.225;  // up to 0.820
  const foamFill = smoothstep(0.83, 0.95, p);            // 0 .. 1

  const compoteTop = baseFloor + compoteFill;
  const milkTop = compoteTop + milkFill;
  const matchaTop = milkTop + matchaFill;

  updateTaperedLayer(compoteMesh, baseFloor, compoteFill > 0.004 ? compoteTop : baseFloor);
  updateTaperedLayer(milkMesh, milkFill > 0.004 ? compoteTop - 0.012 : milkTop, milkTop);
  updateTaperedLayer(matchaMesh, matchaFill > 0.004 ? milkTop - 0.016 : matchaTop, matchaTop);

  matchaTex.offset.x = reducedMotion ? (p * 0.45) % 1 : (p * 0.45 + now * 0.00004) % 1;
  compoteTex.offset.x = (p * 0.2) % 1;

  // Glossy liquid meniscus ring tracks the highest liquid surface before foam caps it
  const activeLiquidTop = matchaFill > 0.004 ? matchaTop : milkFill > 0.004 ? milkTop : compoteFill > 0.004 ? compoteTop : 0;
  if (activeLiquidTop > 0 && foamFill < 0.6) {
    meniscusRing.visible = true;
    const rMen = rInnerAt(activeLiquidTop) * 0.985;
    meniscusRing.scale.set(rMen, rMen, 1);
    meniscusRing.position.y = -H / 2 + H * activeLiquidTop;
  } else {
    meniscusRing.visible = false;
  }

  // Active pouring stream for Compote (ruby/ube/caramel), Milk (ivory), and Matcha (emerald)
  const compotePour = p > 0.13 && p < 0.32;
  const milkPour = p > 0.36 && p < 0.56;
  const matchaPour = p > 0.61 && p < 0.80;
  if (compotePour || milkPour || matchaPour) {
    pourStream.visible = true;
    const spec = FLAVORS[currentFoamKey];
    pourStreamMat.color.set(compotePour ? spec.compoteTop : milkPour ? '#f5ede0' : '#29651e');
    const surfaceNorm = compotePour ? compoteTop : milkPour ? milkTop : matchaTop;
    const surfaceY = -H / 2 + H * surfaceNorm;
    const streamTop = H / 2 + 2.3;
    const streamLen = Math.max(0.2, streamTop - surfaceY);
    pourStream.scale.set(compotePour ? 1.15 : 1, streamLen / 3.8, compotePour ? 1.15 : 1);
    pourStream.position.y = surfaceY + streamLen / 2;

    splashGroup.visible = true;
    splashDrops.forEach((d) => {
      const cycle = (p * 20 + d.phase + (reducedMotion ? 0 : now * 0.003)) % 1;
      const rad = 0.09 + cycle * 0.34;
      const arcY = Math.sin(cycle * Math.PI) * 0.21;
      d.mesh.position.set(
        0.06 + Math.cos(d.angle) * rad,
        surfaceY + 0.02 + arcY,
        0.04 + Math.sin(d.angle) * rad
      );
      d.mesh.scale.setScalar(Math.max(0.14, 1 - cycle * 0.76));
    });
  } else {
    pourStream.visible = false;
    splashGroup.visible = false;
  }

  // Crystal ice cubes buoy upward smoothly as liquid rises from compote -> milk -> matcha
  const liquidFloat = smoothstep(0.18, 0.78, p);
  iceMeshes.forEach(({ mesh, cfg }, idx) => {
    const bob = reducedMotion ? 0 : Math.sin(now * 0.0018 + idx * 1.3) * 0.022;
    mesh.position.y = cfg.yRest + (cfg.yFloat - cfg.yRest) * liquidFloat + bob;
    mesh.rotation.y = cfg.ry + p * 0.95 + (reducedMotion ? 0 : Math.sin(now * 0.001 + idx) * 0.05);
  });

  // Whipped Cold Foam Crown settles onto the rim in Layer 5
  if (foamFill > 0.01) {
    foamGroup.visible = true;
    const foamBaseY = -H / 2 + H * matchaTop;
    foamGroup.position.y = foamBaseY + 0.19 * foamFill;
    foamGroup.scale.set(0.92 + 0.08 * foamFill, Math.max(0.05, foamFill), 0.92 + 0.08 * foamFill);
  } else {
    foamGroup.visible = false;
  }

  // Bent Borosilicate Glass Straw slides smoothly into the drink
  const strawIn = smoothstep(0.85, 0.97, p);
  strawGroup.visible = strawIn > 0.01;
  strawGroup.position.y = (1 - strawIn) * 2.1;

  // Cafe Receipt Sticker presses smoothly onto the front fluted glass
  const stickerIn = smoothstep(0.87, 0.985, p);
  stickerMesh.visible = stickerIn > 0.01;
  stickerMat.opacity = stickerIn;
  const popScale = stickerIn < 1 ? 1.07 - 0.07 * stickerIn : 1.0;
  stickerMesh.scale.set(popScale, popScale, popScale);

  // Gentle physical glass rotation across scroll so the 3D flutes catch studio light
  cupRoot.rotation.y = -0.36 + p * 0.44 + (reducedMotion ? 0 : Math.sin(now * 0.0007) * 0.028);
  cupRoot.rotation.x = 0.09 - p * 0.045;

  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);

// Debug & Reel capture API
window.matchaScrollDebug = () => ({
  progress: Number(smoothProgress.toFixed(3)),
  step: Number(document.body.dataset.step),
  foamFlavor: currentFoamKey,
  compoteVisible: compoteMesh.visible,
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
