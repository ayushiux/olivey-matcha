import * as THREE from './three.module.js';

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

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(0, 1, 1, 0, -10, 10);
camera.position.z = 1;

const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
let reducedMotion = reducedMotionQuery.matches;
reducedMotionQuery.addEventListener?.('change', (e) => {
  reducedMotion = e.matches;
});

const FLAVORS = {
  strawberry: {
    label: 'Strawberry Foam',
    dot: '#e89eb0',
    plateKey: 'plate05_strawberry',
    foamTint: new THREE.Color('#f4bcc4'),
  },
  classic: {
    label: 'Classic Uji',
    dot: '#4f8232',
    plateKey: 'plate05_classic',
    foamTint: new THREE.Color('#7ca648'),
  },
  ube: {
    label: 'Ube Whip',
    dot: '#b392dc',
    plateKey: 'plate05_ube',
    foamTint: new THREE.Color('#cbb2e6'),
  },
  vanilla: {
    label: 'Salted Cream',
    dot: '#ead9bd',
    plateKey: 'plate05_vanilla',
    foamTint: new THREE.Color('#f6ead4'),
  },
};
const FLAVOR_KEYS = ['strawberry', 'classic', 'ube', 'vanilla'];
let currentFlavor = 'strawberry';

// Load all sunlit photographic plates
const loader = new THREE.TextureLoader();
const PLATE_URLS = {
  plate01: './plates/plate-01-ice.jpg',
  plate02: './plates/plate-02-berry.jpg',
  plate03: './plates/plate-03-milk.jpg',
  plate04: './plates/plate-04-matcha.jpg',
  plate05_strawberry: './plates/plate-05-strawberry.jpg',
  plate05_classic: './plates/plate-05-classic.jpg',
  plate05_ube: './plates/plate-05-ube.jpg',
  plate05_vanilla: './plates/plate-05-vanilla.jpg',
};

const textures = {};
let loadedCount = 0;
const totalPlates = Object.keys(PLATE_URLS).length;

const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy?.() || 1);
await Promise.all(
  Object.entries(PLATE_URLS).map(
    ([key, url]) =>
      new Promise((resolve) => {
        loader.load(
          url,
          (tex) => {
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.minFilter = THREE.LinearMipmapLinearFilter;
            tex.magFilter = THREE.LinearFilter;
            tex.anisotropy = maxAniso;
            tex.wrapS = THREE.ClampToEdgeWrapping;
            tex.wrapT = THREE.ClampToEdgeWrapping;
            textures[key] = tex;
            loadedCount++;
            resolve();
          },
          undefined,
          () => {
            loadedCount++;
            resolve();
          }
        );
      })
  )
);

// Custom full-bleed sunlit photographic pour shader
const uniforms = {
  uPlate01: { value: textures.plate01 },
  uPlate02: { value: textures.plate02 },
  uPlate03: { value: textures.plate03 },
  uPlate04: { value: textures.plate04 },
  uPlate05A: { value: textures.plate05_strawberry },
  uPlate05B: { value: textures.plate05_strawberry },
  uFlavorMix: { value: 1.0 },
  uFoamTint: { value: FLAVORS.strawberry.foamTint.clone() },
  uProgress: { value: 0.0 },
  uTime: { value: 0.0 },
  uViewport: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uPhotoRect: { value: new THREE.Vector4(500, 0, 940, 940) }, // x, y (from top in px), w, h
  uMobile: { value: window.innerWidth <= 900 ? 1.0 : 0.0 },
  uDarkBand: { value: 0.0 },
  uPointer: { value: new THREE.Vector2(0, 0) },
};

const vertexShader = /* glsl */ `
  varying vec2 vScreenUv;
  void main() {
    vScreenUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;

  uniform sampler2D uPlate01;
  uniform sampler2D uPlate02;
  uniform sampler2D uPlate03;
  uniform sampler2D uPlate04;
  uniform sampler2D uPlate05A;
  uniform sampler2D uPlate05B;
  uniform float uFlavorMix;
  uniform vec3 uFoamTint;
  uniform float uProgress;
  uniform float uTime;
  uniform vec2 uViewport;
  uniform vec4 uPhotoRect;
  uniform float uMobile;
  uniform float uDarkBand;
  uniform vec2 uPointer;

  varying vec2 vScreenUv;

  // Convert linear texture sample as needed (Three.js sRGB textures decode to linear in GLSL;
  // since ShaderMaterial doesn't run output_fragment automatically, convert linear -> sRGB cleanly)
  vec3 linearToSRGB(vec3 c) {
    vec3 lo = c * 12.92;
    vec3 hi = 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055;
    return mix(lo, hi, step(vec3(0.0031308), c));
  }

  // Inner glass bounds in image-top-down coords (nx: 0..1, ny: 0..1 top-to-bottom)
  vec2 glassBounds(float ny) {
    if (ny < 0.305) return vec2(0.314, 0.708);
    if (ny <= 0.765) {
      float t = (ny - 0.305) / (0.765 - 0.305);
      return vec2(mix(0.313, 0.242, t), mix(0.709, 0.775, t));
    }
    float t = clamp((ny - 0.765) / (0.836 - 0.765), 0.0, 1.0);
    float c = t * t;
    return vec2(mix(0.242, 0.312, c), mix(0.775, 0.708, c));
  }

  float insideGlassMask(vec2 p) {
    vec2 b = glassBounds(p.y);
    float mx = smoothstep(b.x - 0.006, b.x + 0.010, p.x) * (1.0 - smoothstep(b.y - 0.010, b.y + 0.006, p.x));
    float my = smoothstep(0.295, 0.314, p.y) * (1.0 - smoothstep(0.824, 0.840, p.y));
    return mx * my;
  }

  // Active transition progress with clean resting plateaus at each scroll stop!
  float plateauT(float rawT) {
    return clamp((rawT - 0.12) / 0.76, 0.0, 1.0);
  }

  // Rising liquid fill transition (bottom-up wave inside glass, smooth crossfade outside)
  float risingFillMask(vec2 p, float rawT, float yStart, float yEnd, float waveAmp) {
    float segT = plateauT(rawT);
    if (segT <= 0.001) return 0.0;
    if (segT >= 0.999) return 1.0;
    float eased = smoothstep(0.0, 1.0, segT);
    float wave = sin(p.x * 28.0 + uTime * 4.2) * waveAmp + cos(p.x * 46.0 - uTime * 3.1) * (waveAmp * 0.55);
    float levelY = mix(yStart, yEnd, eased) + wave * sin(segT * 3.14159);
    // p.y is 0 at top, 1 at bottom -> filled region has p.y > levelY
    float inFill = smoothstep(levelY - 0.022, levelY + 0.014, p.y);
    float gMask = insideGlassMask(p);
    return mix(eased, inFill, gMask);
  }

  // Cascading top-down swirl transition for matcha & cold foam!
  float cascadingPourMask(vec2 p, float rawT, float yTop, float yBot, float swirlAmp) {
    float segT = plateauT(rawT);
    if (segT <= 0.001) return 0.0;
    if (segT >= 0.999) return 1.0;
    float eased = smoothstep(0.0, 1.0, segT);
    // Fingered plumes of matcha sinking faster in ribbons
    float plumes = sin(p.x * 34.0 + 1.2) * swirlAmp + sin(p.x * 62.0 - uTime * 2.5) * (swirlAmp * 0.6);
    float frontY = mix(yTop, yBot, eased) + plumes * sin(segT * 3.14159);
    float inCascade = 1.0 - smoothstep(frontY - 0.025, frontY + 0.032, p.y);
    float gMask = insideGlassMask(p);
    return mix(eased, inCascade, gMask);
  }

  // Animated pouring stream from above the rim during active transitions
  vec4 pourStreamOverlay(vec2 p, float rawT, float streamX, float targetY, vec3 colLit, vec3 colDeep, float widthBase) {
    float segT = plateauT(rawT);
    float env = smoothstep(0.04, 0.22, segT) * (1.0 - smoothstep(0.74, 0.94, segT));
    if (env <= 0.002 || p.y > targetY + 0.025 || p.y < 0.02) return vec4(0.0);

    float fallT = clamp(p.y / max(0.05, targetY), 0.0, 1.0);
    // Natural gravity narrowing + subtle fluid wobble
    float wobble = sin(p.y * 38.0 - uTime * 14.0) * 0.0028 * env;
    float halfW = mix(widthBase * 1.35, widthBase * 0.68, fallT) * (0.65 + 0.35 * env);
    float dx = (p.x - (streamX + wobble)) / max(0.001, halfW);
    if (abs(dx) > 1.25) return vec4(0.0);

    float core = 1.0 - smoothstep(0.55, 1.15, abs(dx));
    // Cylindrical highlight on sunlit left side of stream
    float spec = exp(-pow((dx + 0.32) / 0.26, 2.0)) * 0.48;
    vec3 rgb = mix(colDeep, colLit, 0.55 - 0.35 * dx) + vec3(spec);
    float vFade = smoothstep(0.01, 0.08, p.y) * (1.0 - smoothstep(targetY - 0.025, targetY + 0.02, p.y));
    return vec4(rgb, core * env * vFade * 0.92);
  }

  void main() {
    // Screen pixel coordinate (x left->right, y top->bottom)
    vec2 fragPx = vec2(vScreenUv.x * uViewport.x, (1.0 - vScreenUv.y) * uViewport.y);

    // Subtle tactile parallax offset on the photo square
    vec2 parallaxPx = uPointer * mix(10.0, 4.0, uMobile);
    vec2 localUv = (fragPx - (uPhotoRect.xy + parallaxPx)) / uPhotoRect.zw;

    if (localUv.x < 0.0 || localUv.x > 1.0 || localUv.y < 0.0 || localUv.y > 1.0) {
      gl_FragColor = vec4(0.0);
      return;
    }

    // Texture UV (flip Y because Three.js Texture UV has y=0 at bottom)
    vec2 texUv = vec2(localUv.x, 1.0 - localUv.y);

    vec3 c1 = texture2D(uPlate01, texUv).rgb;
    vec3 c2 = texture2D(uPlate02, texUv).rgb;
    vec3 c3 = texture2D(uPlate03, texUv).rgb;
    vec3 c4 = texture2D(uPlate04, texUv).rgb;
    vec3 c5a = texture2D(uPlate05A, texUv).rgb;
    vec3 c5b = texture2D(uPlate05B, texUv).rgb;
    vec3 c5 = mix(c5a, c5b, clamp(uFlavorMix, 0.0, 1.0));

    // Progressive 5-stage scroll composition
    float p = clamp(uProgress, 0.0, 1.0);
    vec3 col = c1;
    vec4 stream = vec4(0.0);

    if (p <= 0.25) {
      float t = p / 0.25;
      float m = risingFillMask(localUv, t, 0.840, 0.675, 0.010);
      col = mix(c1, c2, m);
      stream = pourStreamOverlay(localUv, t, 0.495, mix(0.81, 0.695, t), vec3(0.82, 0.16, 0.26), vec3(0.36, 0.03, 0.08), 0.011);
    } else if (p <= 0.50) {
      float t = (p - 0.25) / 0.25;
      float m = risingFillMask(localUv, t, 0.715, 0.395, 0.012);
      col = mix(c2, c3, m);
      stream = pourStreamOverlay(localUv, t, 0.508, mix(0.69, 0.41, t), vec3(0.99, 0.95, 0.88), vec3(0.78, 0.68, 0.54), 0.013);
    } else if (p <= 0.75) {
      float t = (p - 0.50) / 0.25;
      float m = cascadingPourMask(localUv, t, 0.305, 0.730, 0.026);
      col = mix(c3, c4, m);
      stream = pourStreamOverlay(localUv, t, 0.502, 0.345, vec3(0.42, 0.66, 0.18), vec3(0.14, 0.28, 0.05), 0.012);
    } else {
      float t = (p - 0.75) / 0.25;
      float pt = plateauT(t);
      // Smoothly settle cold foam & glide the borosilicate glass straw into the rim!
      float m = cascadingPourMask(localUv, t, 0.300, 0.460, 0.014);
      // Above the rim (where the real glass straw enters, localUv.y < 0.33), reveal smoothly along the straw axis
      float strawReveal = smoothstep(0.12, 0.92, pt);
      float finalM = localUv.y < 0.315 ? strawReveal : mix(strawReveal, m, insideGlassMask(localUv));
      col = mix(c4, c5, finalM);
      stream = pourStreamOverlay(localUv, t, 0.485, 0.338, uFoamTint, uFoamTint * 0.72, 0.015);
    }

    vec3 srgb = linearToSRGB(col);
    if (stream.a > 0.001) {
      srgb = mix(srgb, stream.rgb, stream.a);
    }

    // Subtle golden-hour sunlit shimmer on the glass condensation & ice facets
    float gMask = insideGlassMask(localUv);
    float glint = sin(localUv.x * 36.0 + localUv.y * 24.0 + uTime * 1.4) * 0.5 + 0.5;
    srgb += vec3(1.0, 0.94, 0.82) * (gMask * pow(glint, 6.0) * 0.018);

    // During the dark forest band (#step-4), gently dim the outer plaster periphery while spotlighting the sunlit cup!
    float distCup = length((localUv - vec2(0.51, 0.56)) * vec2(1.15, 0.95));
    float darkVignette = smoothstep(0.28, 0.78, distCup) * uDarkBand * 0.34;
    srgb *= (1.0 - darkVignette);

    // Seamless full-bleed atmospheric feathering so there is NEVER a card or box border!
    float alpha = 1.0;
    if (uMobile > 0.5) {
      // Mobile: full-width edge-to-edge on left/right/bottom; feather top edge cleanly below the copy!
      alpha *= smoothstep(0.01, 0.20, localUv.y);
    } else {
      // Desktop: full-bleed to top, right, and bottom of viewport; velvety fade on left edge before copy!
      alpha *= smoothstep(0.01, 0.24, localUv.x);
      alpha *= smoothstep(0.0, 0.06, localUv.y) * (1.0 - smoothstep(0.95, 1.0, localUv.y));
    }

    gl_FragColor = vec4(srgb, alpha);
  }
`;

const quadGeo = new THREE.PlaneGeometry(1, 1);
quadGeo.translate(0.5, 0.5, 0);
const quadMat = new THREE.ShaderMaterial({
  uniforms,
  vertexShader,
  fragmentShader,
  transparent: true,
  depthWrite: false,
  depthTest: false,
});
const quad = new THREE.Mesh(quadGeo, quadMat);
scene.add(quad);

// Layout calculation: full-bleed right stage on desktop, full-bleed lower half on mobile
function updateStageLayout() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  renderer.setSize(vw, vh, false);
  uniforms.uViewport.value.set(vw, vh);

  const isMobile = vw <= 900;
  uniforms.uMobile.value = isMobile ? 1.0 : 0.0;

  if (isMobile) {
    // Flush edge-to-edge horizontally and anchored to bottom so text at top is 100% clear
    const size = Math.min(vw * 1.06, vh * 0.53);
    const x = (vw - size) * 0.5;
    const y = vh - size + size * 0.02;
    uniforms.uPhotoRect.value.set(x, y, size, size);
  } else {
    // Full-bleed right side of viewport, completely clear of the left copy column
    const size = Math.max(vh * 1.03, Math.min(vw * 0.64, vh * 1.18));
    const minLeftX = Math.min(vw * 0.37, 535);
    const x = Math.max(minLeftX, vw - size * 0.96);
    const y = (vh - size) * 0.5;
    uniforms.uPhotoRect.value.set(x, y, size, size);
  }
}

window.addEventListener('resize', updateStageLayout);
updateStageLayout();

// Pointer parallax
let targetPtrX = 0;
let targetPtrY = 0;
window.addEventListener(
  'pointermove',
  (e) => {
    if (reducedMotion) return;
    targetPtrX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2.0;
    targetPtrY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2.0;
  },
  { passive: true }
);

// Flavor switching (swaps real photographic plates smoothly!)
const flavorLabelEl = document.getElementById('flavor-label');
const flavorDotEl = document.getElementById('flavor-dot');
const flavorCycleBtn = document.getElementById('flavor-cycle-btn');
const chips = Array.from(document.querySelectorAll('.chip[data-foam]'));

function applyFlavor(key) {
  if (!FLAVORS[key]) return;
  currentFlavor = key;
  const cfg = FLAVORS[key];
  if (flavorLabelEl) flavorLabelEl.textContent = cfg.label;
  if (flavorDotEl) flavorDotEl.style.background = cfg.dot;
  chips.forEach((btn) => btn.classList.toggle('active', btn.dataset.foam === key));

  uniforms.uPlate05A.value = uniforms.uPlate05B.value;
  uniforms.uPlate05B.value = textures[cfg.plateKey] || textures.plate05_strawberry;
  uniforms.uFlavorMix.value = reducedMotion ? 1.0 : 0.0;
  uniforms.uFoamTint.value.copy(cfg.foamTint);
}

chips.forEach((btn) => {
  btn.addEventListener('click', () => applyFlavor(btn.dataset.foam));
});
flavorCycleBtn?.addEventListener('click', () => {
  const nextIdx = (FLAVOR_KEYS.indexOf(currentFlavor) + 1) % FLAVOR_KEYS.length;
  applyFlavor(FLAVOR_KEYS[nextIdx]);
});

document.getElementById('replay-pour-btn')?.addEventListener('click', () => {
  window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
});

// Scroll tracking & UI nav syncing
const navLinks = Array.from(document.querySelectorAll('[data-nav]'));
const railDots = Array.from(document.querySelectorAll('[data-dot]'));
let targetProgress = 0;
let smoothProgress = 0;
let manualProgressOverride = null;

function computeRawScrollProgress() {
  if (manualProgressOverride !== null) return manualProgressOverride;
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  return Math.max(0, Math.min(1, window.scrollY / maxScroll));
}

function syncStepUI(p) {
  const stepIdx = Math.min(4, Math.max(0, Math.round(p * 4)));
  if (document.body.dataset.step !== String(stepIdx)) {
    document.body.dataset.step = String(stepIdx);
  }
  navLinks.forEach((a) => a.classList.toggle('active', Number(a.dataset.nav) === stepIdx));
  railDots.forEach((d) => d.classList.toggle('active', Number(d.dataset.dot) === stepIdx));
}

window.addEventListener(
  'scroll',
  () => {
    manualProgressOverride = null;
    targetProgress = computeRawScrollProgress();
  },
  { passive: true }
);
targetProgress = computeRawScrollProgress();
smoothProgress = targetProgress;

// Deterministic hooks for Playwright verification & Reel capture
window.setMatchaScrollProgress = (val) => {
  const clamped = Math.max(0, Math.min(1, Number(val) || 0));
  manualProgressOverride = clamped;
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  window.scrollTo(0, clamped * maxScroll);
  manualProgressOverride = clamped;
  targetProgress = clamped;
  smoothProgress = clamped;
  syncStepUI(clamped);
  renderFrame(performance.now() * 0.001, 0.016);
};

window.matchaScrollDebug = () => ({
  progress: smoothProgress,
  flavor: currentFlavor,
  loadedPlates: loadedCount,
  totalPlates,
  photoRect: uniforms.uPhotoRect.value.toArray(),
});

let lastT = performance.now() * 0.001;
function renderFrame(nowSec, dt) {
  uniforms.uTime.value = reducedMotion ? 0.0 : nowSec;

  const lerpRate = reducedMotion ? 1.0 : Math.min(1.0, dt * 8.5);
  smoothProgress += (targetProgress - smoothProgress) * lerpRate;
  uniforms.uProgress.value = smoothProgress;
  syncStepUI(smoothProgress);

  // Smooth dark-band spotlight weight around step 3 (progress ~ 0.62..0.86)
  const inDark = smoothProgress > 0.61 && smoothProgress < 0.87 ? 1.0 : 0.0;
  uniforms.uDarkBand.value += (inDark - uniforms.uDarkBand.value) * Math.min(1.0, dt * 6.0);

  if (uniforms.uFlavorMix.value < 1.0) {
    uniforms.uFlavorMix.value = Math.min(1.0, uniforms.uFlavorMix.value + dt * 4.2);
  }

  uniforms.uPointer.value.x += (targetPtrX - uniforms.uPointer.value.x) * Math.min(1.0, dt * 5.0);
  uniforms.uPointer.value.y += (targetPtrY - uniforms.uPointer.value.y) * Math.min(1.0, dt * 5.0);

  renderer.render(scene, camera);
}

function tick() {
  const nowSec = performance.now() * 0.001;
  const dt = Math.min(0.05, Math.max(0.001, nowSec - lastT));
  lastT = nowSec;
  targetProgress = computeRawScrollProgress();
  renderFrame(nowSec, dt);
  requestAnimationFrame(tick);
}
tick();
