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

// Full 5-layer recipe definitions controlled from the top menu bar!
const RECIPES = {
  strawberry: {
    name: 'Strawberry Cloud',
    shortPreview: 'Ruby Berry + Foam',
    step2Kicker: 'LAYER 02 / MACERATED FRUIT',
    step2Title: 'CRUSHED AT<br>THE BASE.',
    step2Lead:
      'Spoonfuls of ruby strawberry reduction arc over the ice and pool across the heavy glass floor, staining the lower cubes in jammy ribbons.',
    meta1Val: '35 ml',
    meta1Lbl: 'House reduction',
    meta2Val: 'Sun-ripened',
    meta2Lbl: 'Real fruit seeds',
    step5Kicker: 'LAYER 05 / FINISHED AT THE BAR',
    step5Title: 'CROWNED<br>IN CLOUD.',
    step5Lead:
      'Whipped strawberry sea-salt cold foam settles across the rim as a clear borosilicate glass straw slides into the sunlit cup.',
    ticketOrder: 'CUP #01 · STRAWBERRY CLOUD',
    ticketBuild: 'Ruby Berry · Velvet Oat · First-Harvest Uji · Sea-Salt Berry Foam',
    baseColLit: new THREE.Color('#df3852'),
    baseColDeep: new THREE.Color('#5e0918'),
    baseTargetY: 0.692,
    foamColLit: new THREE.Color('#fae0e3'),
    foamColDeep: new THREE.Color('#dfa0ab'),
    hasFoamPour: 1.0,
    plates: {
      p2: './plates/plate-02-strawberry.jpg',
      p3: './plates/plate-03-strawberry.jpg',
      p4: './plates/plate-04-strawberry.jpg',
      p5: './plates/plate-05-strawberry.jpg',
    },
  },
  classic: {
    name: 'Classic Uji',
    shortPreview: 'Pure Uji + Honey',
    step2Kicker: 'LAYER 02 / RAW WILDFLOWER HONEY',
    step2Title: 'GLAZED IN<br>WARM AMBER.',
    step2Lead:
      'A delicate ribbon of raw wildflower honey arcs across the chilled cubes, pooling in golden amber light along the crystal base.',
    meta1Val: '15 ml',
    meta1Lbl: 'Raw blossom honey',
    meta2Val: 'Unfiltered',
    meta2Lbl: 'Warm floral finish',
    step5Kicker: 'LAYER 05 / FINISHED AT THE BAR',
    step5Title: 'PURE UJI<br>CLARITY.',
    step5Lead:
      'Whisked chasen micro-foam lingers over sunlit emerald marbling as a clear borosilicate straw rests cleanly against the rim.',
    ticketOrder: 'CUP #02 · CLASSIC UJI LATTE',
    ticketBuild: 'Wildflower Honey · Velvet Oat · First-Harvest Okumidori · Chasen Foam',
    baseColLit: new THREE.Color('#f0bc5e'),
    baseColDeep: new THREE.Color('#9c5b14'),
    baseTargetY: 0.755,
    foamColLit: new THREE.Color('#8ab84e'),
    foamColDeep: new THREE.Color('#4c7822'),
    hasFoamPour: 0.0,
    plates: {
      p2: './plates/plate-02-classic.jpg',
      p3: './plates/plate-03-classic.jpg',
      p4: './plates/plate-04-classic.jpg',
      p5: './plates/plate-05-classic.jpg',
    },
  },
  ube: {
    name: 'Ube Velvet',
    shortPreview: 'Purple Yam + Whip',
    step2Kicker: 'LAYER 02 / WHIPPED UBE HALAYA',
    step2Title: 'SPUN WITH<br>PURPLE YAM.',
    step2Lead:
      'Velvety purple yam reduction pours smoothly between the ice facets, settling in a lush violet layer across the wide tumbler base.',
    meta1Val: '35 ml',
    meta1Lbl: 'House ube halaya',
    meta2Val: 'Small-batch',
    meta2Lbl: 'Toasted coconut note',
    step5Kicker: 'LAYER 05 / FINISHED AT THE BAR',
    step5Title: 'VELVET ON<br>EMERALD.',
    step5Lead:
      'Aerated ube sea-salt cream pillows across the emerald matcha swirl while a clear borosilicate straw glides into the ice.',
    ticketOrder: 'CUP #03 · UBE VELVET MATCHA',
    ticketBuild: 'Ube Halaya · Velvet Oat · First-Harvest Uji · Whipped Ube Crown',
    baseColLit: new THREE.Color('#b684dc'),
    baseColDeep: new THREE.Color('#472069'),
    baseTargetY: 0.698,
    foamColLit: new THREE.Color('#ece0f7'),
    foamColDeep: new THREE.Color('#b190d4'),
    hasFoamPour: 1.0,
    plates: {
      p2: './plates/plate-02-ube.jpg',
      p3: './plates/plate-03-ube.jpg',
      p4: './plates/plate-04-ube.jpg',
      p5: './plates/plate-05-ube.jpg',
    },
  },
  vanilla: {
    name: 'Salted Cream',
    shortPreview: 'Brown Sugar + Cream',
    step2Kicker: 'LAYER 02 / OKINAWA KUROMITSU',
    step2Title: 'TORCHED AT<br>THE FLOOR.',
    step2Lead:
      'Warm Okinawa black-sugar reduction ribbons down through the chilled glass, grounding the cup with toasted caramel depth.',
    meta1Val: '25 ml',
    meta1Lbl: 'Okinawa black sugar',
    meta2Val: 'Flaky salt',
    meta2Lbl: 'Caramelized cane',
    step5Kicker: 'LAYER 05 / FINISHED AT THE BAR',
    step5Title: 'SALTED<br>CREAM CAP.',
    step5Lead:
      'Cold-whipped Madagascar vanilla cream and flaky sea salt settle gently over the ice, finished with a clear glass straw.',
    ticketOrder: 'CUP #04 · SALTED CREAM MATCHA',
    ticketBuild: 'Kuromitsu Syrup · Velvet Oat · First-Harvest Uji · Salted Vanilla Cream',
    baseColLit: new THREE.Color('#d69856'),
    baseColDeep: new THREE.Color('#592c0c'),
    baseTargetY: 0.728,
    foamColLit: new THREE.Color('#fff8eb'),
    foamColDeep: new THREE.Color('#dfd0b4'),
    hasFoamPour: 1.0,
    plates: {
      p2: './plates/plate-02-vanilla.jpg',
      p3: './plates/plate-03-vanilla.jpg',
      p4: './plates/plate-04-vanilla.jpg',
      p5: './plates/plate-05-vanilla.jpg',
    },
  },
};

let currentFlavor = 'strawberry';
const loader = new THREE.TextureLoader();
const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy?.() || 1);
const texCache = new Map();
let loadedCount = 0;
const totalPlates = 17; // 1 shared ice + 4 * 4 recipe plates

function loadTex(url) {
  if (texCache.has(url)) return Promise.resolve(texCache.get(url));
  return new Promise((resolve) => {
    loader.load(
      url,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.anisotropy = maxAniso;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        texCache.set(url, tex);
        loadedCount++;
        resolve(tex);
      },
      undefined,
      () => {
        loadedCount++;
        resolve(null);
      }
    );
  });
}

// Load shared ice plate + initial Strawberry Cloud set immediately for fast first paint
const plate01Tex = await loadTex('./plates/plate-01-ice.jpg');
const initCfg = RECIPES[currentFlavor];
const [initP2, initP3, initP4, initP5] = await Promise.all([
  loadTex(initCfg.plates.p2),
  loadTex(initCfg.plates.p3),
  loadTex(initCfg.plates.p4),
  loadTex(initCfg.plates.p5),
]);

// Preload the remaining 3 recipes right behind first paint so switching at the top is instant
Promise.all(
  Object.values(RECIPES).flatMap((r) => [
    loadTex(r.plates.p2),
    loadTex(r.plates.p3),
    loadTex(r.plates.p4),
    loadTex(r.plates.p5),
  ])
);

const uniforms = {
  uPlate01: { value: plate01Tex },
  uPlate02A: { value: initP2 },
  uPlate03A: { value: initP3 },
  uPlate04A: { value: initP4 },
  uPlate05A: { value: initP5 },
  uPlate02B: { value: initP2 },
  uPlate03B: { value: initP3 },
  uPlate04B: { value: initP4 },
  uPlate05B: { value: initP5 },
  uFlavorMix: { value: 1.0 },
  uBaseColLit: { value: initCfg.baseColLit.clone() },
  uBaseColDeep: { value: initCfg.baseColDeep.clone() },
  uBaseTargetY: { value: initCfg.baseTargetY },
  uFoamColLit: { value: initCfg.foamColLit.clone() },
  uFoamColDeep: { value: initCfg.foamColDeep.clone() },
  uHasFoamPour: { value: initCfg.hasFoamPour },
  uProgress: { value: 0.0 },
  uTime: { value: 0.0 },
  uViewport: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uPhotoRect: { value: new THREE.Vector4(500, 0, 940, 940) },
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
  uniform sampler2D uPlate02A;
  uniform sampler2D uPlate03A;
  uniform sampler2D uPlate04A;
  uniform sampler2D uPlate05A;
  uniform sampler2D uPlate02B;
  uniform sampler2D uPlate03B;
  uniform sampler2D uPlate04B;
  uniform sampler2D uPlate05B;
  uniform float uFlavorMix;

  uniform vec3 uBaseColLit;
  uniform vec3 uBaseColDeep;
  uniform float uBaseTargetY;
  uniform vec3 uFoamColLit;
  uniform vec3 uFoamColDeep;
  uniform float uHasFoamPour;

  uniform float uProgress;
  uniform float uTime;
  uniform vec2 uViewport;
  uniform vec4 uPhotoRect;
  uniform float uMobile;
  uniform float uDarkBand;
  uniform vec2 uPointer;

  varying vec2 vScreenUv;

  vec3 linearToSRGB(vec3 c) {
    vec3 lo = c * 12.92;
    vec3 hi = 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055;
    return mix(lo, hi, step(vec3(0.0031308), c));
  }

  // Smooth 2D value noise & 3-octave FBM for organic fluid clouds and swirling tendrils
  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    for (int i = 0; i < 3; i++) {
      v += a * vnoise(p);
      p = rot * p * 2.03 + vec2(17.1, 31.7);
      a *= 0.5;
    }
    return v;
  }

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
    float mx = smoothstep(b.x - 0.005, b.x + 0.010, p.x) * (1.0 - smoothstep(b.y - 0.010, b.y + 0.005, p.x));
    float my = smoothstep(0.295, 0.312, p.y) * (1.0 - smoothstep(0.824, 0.840, p.y));
    return mx * my;
  }

  // Clean resting stops at 0.0, 0.25, 0.50, 0.75, 1.00
  float plateauT(float rawT) {
    return clamp((rawT - 0.10) / 0.80, 0.0, 1.0);
  }

  // Parabolic gravity-curved barista pour stream from a tilted spout + surface impact ripple!
  vec4 arcPourStream(
    vec2 p,
    float rawT,
    vec2 spoutPos,
    vec2 impactPos,
    vec3 colLit,
    vec3 colDeep,
    float baseWidth,
    float translucency
  ) {
    float segT = plateauT(rawT);
    if (segT <= 0.01 || segT >= 0.96) return vec4(0.0);

    // Leading liquid tip falls along the arc at start; trailing tail detaches from spout at end!
    float headS = smoothstep(0.01, 0.26, segT);
    float tailS = smoothstep(0.68, 0.94, segT);
    if (headS <= tailS + 0.005) return vec4(0.0);

    float spanY = max(0.04, impactPos.y - spoutPos.y);
    float s = (p.y - spoutPos.y) / spanY;

    vec4 splash = vec4(0.0);
    // Soft elliptical surface-tension ripple & micro-foam ring right where the stream strikes the drink!
    float splashActive = smoothstep(0.20, 0.32, segT) * (1.0 - smoothstep(0.74, 0.90, segT));
    if (splashActive > 0.01) {
      vec2 dImp = (p - impactPos) * vec2(1.0, 3.1);
      float rImp = length(dImp);
      float ring1 = exp(-pow((rImp - 0.020 - fract(uTime * 1.6) * 0.022) / 0.009, 2.0));
      float centerFoam = exp(-pow(rImp / 0.022, 2.0));
      float spAlpha = (ring1 * 0.42 + centerFoam * 0.58) * splashActive * insideGlassMask(p);
      splash = vec4(mix(colLit, vec3(1.0, 0.98, 0.94), 0.52), spAlpha);
    }

    if (s < -0.02 || s > 1.04) return splash;

    float sClamped = clamp(s, 0.0, 1.0);
    // True projectile gravity curve: horizontal velocity constant, vertical distance s = t^2 -> x(s) = mix(spoutX, impactX, sqrt(s))
    float curveT = pow(sClamped, 0.52);
    float centerX = mix(spoutPos.x, impactPos.x, curveT);

    // Smooth, laminar barista pour — gentle low-frequency sway only (no artificial high-frequency kinks!)
    float gentleSway = sin(sClamped * 5.2 - uTime * 6.5) * 0.0014 * sClamped * (1.0 - sClamped * 0.4);
    centerX += gentleSway;

    // True Euclidean perpendicular distance to the angled stream tangent!
    float dx_ds = (impactPos.x - spoutPos.x) * 0.52 * pow(max(sClamped, 0.06), -0.48);
    float slope = dx_ds / spanY;
    float perpDist = (p.x - centerX) / sqrt(1.0 + slope * slope);

    // Continuity equation (A * v = const): wide glossy spout sheet tapering smoothly under gravity!
    float microTension = 1.0 + 0.025 * sin(sClamped * 11.0 - uTime * 9.0);
    float radius = mix(baseWidth * 1.68, baseWidth * 0.58, pow(sClamped, 0.44)) * microTension;
    // Rounded droplet nose at the falling leading head
    float distFromHead = headS - s;
    if (distFromHead > 0.0 && distFromHead < 0.05) {
      radius *= sqrt(clamp(distFromHead / 0.05, 0.0, 1.0)) * 1.08;
    }

    float u = perpDist / max(0.0008, radius);
    if (abs(u) > 1.25) return splash;

    float alongMask = smoothstep(tailS - 0.03, tailS + 0.06, s) * (1.0 - smoothstep(headS - 0.025, headS + 0.012, s));
    // Fade gracefully at the upper spout entry and merge seamlessly into the impact ripple
    alongMask *= smoothstep(0.0, 0.08, s) * (1.0 - smoothstep(0.92, 1.02, s));

    // Physical glass occlusion: once the stream drops below the front glass lip (y > 0.362),
    // it is INSIDE the tumbler behind the curved borosilicate wall & condensation beads!
    float behindFrontWall = smoothstep(0.354, 0.376, p.y);
    float wallAtten = mix(1.0, 0.54, behindFrontWall);

    float bodyAlpha = (1.0 - smoothstep(0.62, 1.14, abs(u))) * alongMask * translucency * wallAtten;
    // Cylindrical 3D liquid refraction: warm golden sun highlight on left, translucent core, soft rim
    float sunSpec = exp(-pow((u + 0.36) / 0.22, 2.0)) * 0.52 * mix(1.0, 0.45, behindFrontWall);
    float coreDepth = smoothstep(0.0, 0.88, abs(u));
    vec3 streamRgb = mix(colDeep, colLit, 0.38 + 0.46 * (1.0 - u * 0.5) * (0.65 + 0.35 * coreDepth)) + vec3(1.0, 0.96, 0.89) * sunSpec;

    vec3 outRgb = mix(splash.rgb, streamRgb, clamp(bodyAlpha / max(0.001, bodyAlpha + splash.a * (1.0 - bodyAlpha)), 0.0, 1.0));
    float outA = bodyAlpha + splash.a * (1.0 - bodyAlpha);
    return vec4(outRgb, outA);
  }

  // Stage 1: Ice-trickle & concave-meniscus pooling for Base Infusion (Berry / Honey / Ube / Kuromitsu)
  float naturalBasePoolMask(vec2 p, float rawT, float surfTargetY, float iceLum) {
    float segT = plateauT(rawT);
    if (segT <= 0.001) return 0.0;
    if (segT >= 0.999) return 1.0;

    float gMask = insideGlassMask(p);
    vec2 b = glassBounds(p.y);
    float uGlass = clamp((p.x - b.x) / max(0.01, b.y - b.x), 0.0, 1.0);

    float eased = smoothstep(0.0, 1.0, segT);
    // Concave capillary climb up glass walls + organic FBM fruit/syrup ripples + ice facet deflection
    float wallClimb = 0.012 * pow(abs(uGlass - 0.5) * 2.0, 3.0);
    float noise = (fbm(p * vec2(14.0, 10.0) + vec2(0.0, -uTime * 0.4)) - 0.5) * 0.032 * sin(segT * 3.14159);
    float iceDeflect = (iceLum - 0.52) * 0.022 * sin(segT * 3.14159);
    float levelY = mix(0.842, surfTargetY - 0.012, eased) - wallClimb + noise + iceDeflect;

    float pool = smoothstep(levelY - 0.024, levelY + 0.014, p.y);

    // Subtle glossy trickle ribbons running over the lower ice cubes from the impact point into the pool!
    float trickleEnv = smoothstep(0.10, 0.32, segT) * (1.0 - smoothstep(0.68, 0.92, segT));
    float dxImpact = abs(p.x - (0.485 + (fbm(p * 16.0) - 0.5) * 0.08));
    float trickle = (1.0 - smoothstep(0.012, 0.055, dxImpact)) * smoothstep(0.52, 0.64, p.y) * trickleEnv * 0.42;

    return mix(eased, clamp(pool + trickle, 0.0, 1.0), gMask);
  }

  // Stage 2: Billowing turbulent cloud bloom for Barista Oat Milk
  float naturalMilkCloudMask(vec2 p, float rawT, float baseY, float iceLum) {
    float segT = plateauT(rawT);
    if (segT <= 0.001) return 0.0;
    if (segT >= 0.999) return 1.0;

    float gMask = insideGlassMask(p);
    float eased = smoothstep(0.0, 1.0, segT);

    // Milk plunges into center-right (0.52, 0.56) and billows outward & upward in creamy FBM clouds!
    float cloudNoise = (fbm(p * vec2(10.0, 8.5) - vec2(uTime * 0.18, uTime * 0.32)) - 0.5) * 0.095;
    float centerBoost = exp(-pow((p.x - 0.52) / 0.16, 2.0)) * 0.055 * sin(segT * 3.14159);
    float iceWrap = (iceLum - 0.5) * 0.045 * sin(segT * 3.14159);

    float levelY = mix(baseY + 0.02, 0.375, eased) - centerBoost + (cloudNoise + iceWrap) * sin(segT * 3.14159);
    float inCloud = smoothstep(levelY - 0.042, levelY + 0.028, p.y);
    return mix(eased, inCloud, gMask);
  }

  // Stage 3: Rayleigh-Taylor emerald plumes & ice-deflected marbling for First-Harvest Uji Matcha!
  float naturalMatchaCascadeMask(vec2 p, float rawT, float iceLum) {
    float segT = plateauT(rawT);
    if (segT <= 0.001) return 0.0;
    if (segT >= 0.999) return 1.0;

    float gMask = insideGlassMask(p);
    float eased = smoothstep(0.0, 1.0, segT);

    // Matcha strikes at x = 0.485, plunging deeper in the center while curling tendrils wrap around ice cubes!
    float centralPlunge = exp(-pow((p.x - 0.485) / 0.145, 2.0)) * 0.12 * sin(segT * 3.14159);
    float tendrils = (fbm(p * vec2(12.5, 9.0) + vec2(0.35, -uTime * 0.28)) - 0.48) * 0.115 * sin(segT * 3.14159);
    float iceFlow = (0.55 - iceLum) * 0.065 * sin(segT * 3.14159);

    float frontY = mix(0.295, 0.745, eased) + centralPlunge + tendrils + iceFlow;
    float inPlume = 1.0 - smoothstep(frontY - 0.048, frontY + 0.048, p.y);
    return mix(eased, inPlume, gMask);
  }

  void main() {
    vec2 fragPx = vec2(vScreenUv.x * uViewport.x, (1.0 - vScreenUv.y) * uViewport.y);
    vec2 parallaxPx = uPointer * mix(10.0, 4.0, uMobile);
    vec2 localUv = (fragPx - (uPhotoRect.xy + parallaxPx)) / uPhotoRect.zw;

    if (localUv.x < 0.0 || localUv.x > 1.0 || localUv.y < 0.0 || localUv.y > 1.0) {
      gl_FragColor = vec4(0.0);
      return;
    }

    vec2 texUv = vec2(localUv.x, 1.0 - localUv.y);
    float fMix = clamp(uFlavorMix, 0.0, 1.0);

    vec3 c1 = texture2D(uPlate01, texUv).rgb;
    vec3 c2 = mix(texture2D(uPlate02A, texUv).rgb, texture2D(uPlate02B, texUv).rgb, fMix);
    vec3 c3 = mix(texture2D(uPlate03A, texUv).rgb, texture2D(uPlate03B, texUv).rgb, fMix);
    vec3 c4 = mix(texture2D(uPlate04A, texUv).rgb, texture2D(uPlate04B, texUv).rgb, fMix);
    vec3 c5Rest = mix(texture2D(uPlate05A, texUv).rgb, texture2D(uPlate05B, texUv).rgb, fMix);

    float iceLum = dot(linearToSRGB(c3), vec3(0.28, 0.56, 0.16));
    float p = clamp(uProgress, 0.0, 1.0);
    vec3 col = c1;
    vec4 stream = vec4(0.0);

    if (p <= 0.25) {
      float t = p / 0.25;
      float m = naturalBasePoolMask(localUv, t, uBaseTargetY, iceLum);
      col = mix(c1, c2, m);
      // Arched pour clearing the upper-left rim cleanly and trickling onto the ice!
      float impY = mix(0.66, min(0.64, uBaseTargetY - 0.04), plateauT(t));
      stream = arcPourStream(localUv, t, vec2(0.32, 0.02), vec2(0.495, impY), uBaseColLit, uBaseColDeep, 0.0092, 0.88);
    } else if (p <= 0.50) {
      float t = (p - 0.25) / 0.25;
      float m = naturalMilkCloudMask(localUv, t, uBaseTargetY, iceLum);
      col = mix(c2, c3, m);
      // Graceful barista milk pitcher pour arcing in from the upper-right!
      float impY = mix(0.58, 0.395, plateauT(t));
      stream = arcPourStream(
        localUv,
        t,
        vec2(0.72, 0.02),
        vec2(0.515, impY),
        vec3(0.99, 0.96, 0.90),
        vec3(0.84, 0.75, 0.63),
        0.0115,
        0.93
      );
    } else if (p <= 0.75) {
      float t = (p - 0.50) / 0.25;
      float m = naturalMatchaCascadeMask(localUv, t, iceLum);
      col = mix(c3, c4, m);
      // Whisked ceremonial Uji matcha arcing in from the left chawan bowl!
      stream = arcPourStream(
        localUv,
        t,
        vec2(0.29, 0.02),
        vec2(0.485, 0.348),
        vec3(0.42, 0.66, 0.17),
        vec3(0.14, 0.31, 0.05),
        0.0102,
        0.92
      );
    } else {
      float t = (p - 0.75) / 0.25;
      float pt = plateauT(t);

      // Radial velvet cold-foam spread across the elliptical rim (from center outward!)
      float foamSpread = smoothstep(0.05, 0.86, pt);
      vec2 foamEllip = (localUv - vec2(0.50, 0.365)) * vec2(1.0, 2.6);
      float radialDist = length(foamEllip) + (fbm(localUv * 18.0) - 0.5) * 0.08;
      float radialMask = 1.0 - smoothstep(foamSpread * 0.34 - 0.05, foamSpread * 0.34 + 0.05, radialDist);
      float insideFoamM = mix(foamSpread, clamp(radialMask, 0.0, 1.0), insideGlassMask(localUv));

      // Physical diagonal slide of the borosilicate glass straw along its exact 24-deg trajectory!
      float strawT = smoothstep(0.22, 0.96, pt);
      float slideShift = (1.0 - strawT) * 0.72;
      vec2 strawAxis = vec2(-0.131, 0.293); // Vector from top tip (0.785,0.072) to rim entry (0.654,0.365)
      float strawCx = 0.785 + (0.654 - 0.785) * ((localUv.y - 0.072) / (0.365 - 0.072));
      float inStrawCorridor = 1.0 - smoothstep(0.022, 0.036, abs(localUv.x - strawCx));

      vec3 c5Dynamic = c5Rest;
      if (slideShift > 0.002 && localUv.y < 0.365) {
        // Sample the upper glass straw shaft shifted up-and-right so it slides diagonally down into the rim!
        vec2 shiftedLocal = localUv - strawAxis * slideShift;
        if (shiftedLocal.y > 0.062 && shiftedLocal.y < 0.266 && shiftedLocal.x > 0.0 && shiftedLocal.x < 1.0) {
          vec2 shiftedTexUv = vec2(shiftedLocal.x, 1.0 - shiftedLocal.y);
          vec3 strawSample = mix(
            texture2D(uPlate05A, shiftedTexUv).rgb,
            texture2D(uPlate05B, shiftedTexUv).rgb,
            fMix
          );
          c5Dynamic = mix(c4, strawSample, inStrawCorridor);
        } else {
          // Smoothly settle the rim-crossing joint at the very end of the slide
          float rimSettle = smoothstep(0.76, 0.98, pt);
          c5Dynamic = mix(c4, c5Rest, rimSettle);
        }
      }

      float finalM = localUv.y < 0.318 ? step(0.01, strawT) : insideFoamM;
      col = mix(c4, c5Dynamic, finalM);

      // Pillowy cream ribbon pour from pitcher only for cold-foam recipes (not Classic Uji!)
      if (uHasFoamPour > 0.5) {
        stream = arcPourStream(
          localUv,
          t * 1.08,
          vec2(0.33, 0.03),
          vec2(0.49, 0.348),
          uFoamColLit,
          uFoamColDeep,
          0.0135,
          0.93
        );
      }
    }

    vec3 srgb = linearToSRGB(col);
    if (stream.a > 0.001) {
      srgb = mix(srgb, stream.rgb, stream.a);
    }

    // Subtle golden-hour sunlit shimmer on condensation beads & crystal ice facets
    float gMask = insideGlassMask(localUv);
    float glint = sin(localUv.x * 36.0 + localUv.y * 24.0 + uTime * 1.4) * 0.5 + 0.5;
    srgb += vec3(1.0, 0.94, 0.82) * (gMask * pow(glint, 6.0) * 0.016);

    // Spotlight the sunlit cup gently during the dark olive-forest band (#step-4)
    float distCup = length((localUv - vec2(0.51, 0.56)) * vec2(1.15, 0.95));
    float darkVignette = smoothstep(0.28, 0.78, distCup) * uDarkBand * 0.34;
    srgb *= (1.0 - darkVignette);

    // Seamless full-bleed atmospheric feathering (zero card/box borders)
    float alpha = 1.0;
    if (uMobile > 0.5) {
      alpha *= smoothstep(0.01, 0.20, localUv.y);
    } else {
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
scene.add(new THREE.Mesh(quadGeo, quadMat));

function updateStageLayout() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  renderer.setSize(vw, vh, false);
  uniforms.uViewport.value.set(vw, vh);

  const isMobile = vw <= 900;
  uniforms.uMobile.value = isMobile ? 1.0 : 0.0;

  if (isMobile) {
    const size = Math.min(vw * 1.06, vh * 0.50);
    const x = (vw - size) * 0.5;
    const y = vh - size + size * 0.02;
    uniforms.uPhotoRect.value.set(x, y, size, size);
  } else {
    const size = Math.max(vh * 1.03, Math.min(vw * 0.64, vh * 1.18));
    const minLeftX = Math.min(vw * 0.37, 535);
    const x = Math.max(minLeftX, vw - size * 0.96);
    const y = (vh - size) * 0.5;
    uniforms.uPhotoRect.value.set(x, y, size, size);
  }
}

window.addEventListener('resize', updateStageLayout);
updateStageLayout();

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

// Top Menu Bar Recipe Selection — updates ALL 5 scroll layers + copy + bar ticket!
const menuButtons = Array.from(document.querySelectorAll('[data-foam]'));
const step1Kicker = document.getElementById('step1-kicker');
const step1Preview = document.getElementById('step1-recipe-preview');
const step2Kicker = document.getElementById('step2-kicker');
const step2Title = document.getElementById('step2-title');
const step2Lead = document.getElementById('step2-lead');
const step2Meta1Val = document.getElementById('step2-meta1-val');
const step2Meta1Lbl = document.getElementById('step2-meta1-lbl');
const step2Meta2Val = document.getElementById('step2-meta2-val');
const step2Meta2Lbl = document.getElementById('step2-meta2-lbl');
const step5Kicker = document.getElementById('step5-kicker');
const step5Title = document.getElementById('step5-title');
const step5Lead = document.getElementById('step5-lead');
const ticketOrder = document.getElementById('ticket-order');
const ticketBuild = document.getElementById('ticket-build');

async function applyFlavor(key) {
  if (!RECIPES[key]) return;
  currentFlavor = key;
  const cfg = RECIPES[key];
  document.body.dataset.flavor = key;

  menuButtons.forEach((btn) => {
    const active = btn.dataset.foam === key;
    btn.classList.toggle('active', active);
    if (btn.hasAttribute('aria-selected')) {
      btn.setAttribute('aria-selected', String(active));
    }
  });

  if (step1Kicker) step1Kicker.textContent = `LAYER 01 / CHILLED GLASS & ICE · ${cfg.name.toUpperCase()}`;
  if (step1Preview) step1Preview.textContent = cfg.shortPreview;
  if (step2Kicker) step2Kicker.textContent = cfg.step2Kicker;
  if (step2Title) step2Title.innerHTML = cfg.step2Title;
  if (step2Lead) step2Lead.textContent = cfg.step2Lead;
  if (step2Meta1Val) step2Meta1Val.textContent = cfg.meta1Val;
  if (step2Meta1Lbl) step2Meta1Lbl.textContent = cfg.meta1Lbl;
  if (step2Meta2Val) step2Meta2Val.textContent = cfg.meta2Val;
  if (step2Meta2Lbl) step2Meta2Lbl.textContent = cfg.meta2Lbl;
  if (step5Kicker) step5Kicker.textContent = cfg.step5Kicker;
  if (step5Title) step5Title.innerHTML = cfg.step5Title;
  if (step5Lead) step5Lead.textContent = cfg.step5Lead;
  if (ticketOrder) ticketOrder.textContent = cfg.ticketOrder;
  if (ticketBuild) ticketBuild.textContent = cfg.ticketBuild;

  const [p2, p3, p4, p5] = await Promise.all([
    loadTex(cfg.plates.p2),
    loadTex(cfg.plates.p3),
    loadTex(cfg.plates.p4),
    loadTex(cfg.plates.p5),
  ]);
  if (currentFlavor !== key) return;

  uniforms.uPlate02A.value = uniforms.uPlate02B.value;
  uniforms.uPlate03A.value = uniforms.uPlate03B.value;
  uniforms.uPlate04A.value = uniforms.uPlate04B.value;
  uniforms.uPlate05A.value = uniforms.uPlate05B.value;

  uniforms.uPlate02B.value = p2;
  uniforms.uPlate03B.value = p3;
  uniforms.uPlate04B.value = p4;
  uniforms.uPlate05B.value = p5;
  uniforms.uFlavorMix.value = reducedMotion ? 1.0 : 0.0;

  uniforms.uBaseColLit.value.copy(cfg.baseColLit);
  uniforms.uBaseColDeep.value.copy(cfg.baseColDeep);
  uniforms.uBaseTargetY.value = cfg.baseTargetY;
  uniforms.uFoamColLit.value.copy(cfg.foamColLit);
  uniforms.uFoamColDeep.value.copy(cfg.foamColDeep);
  uniforms.uHasFoamPour.value = cfg.hasFoamPour;
}

menuButtons.forEach((btn) => {
  btn.addEventListener('click', () => applyFlavor(btn.dataset.foam));
});

document.getElementById('replay-pour-btn')?.addEventListener('click', () => {
  window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
});

const railDots = Array.from(document.querySelectorAll('[data-dot]'));
const navStepBadge = document.getElementById('nav-step-badge');
const darkSection = document.getElementById('step-4');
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
  if (darkSection) {
    const r = darkSection.getBoundingClientRect();
    const navOverDark = r.top <= 58 && r.bottom >= 58;
    document.body.classList.toggle('nav-on-dark', navOverDark);
  }
  if (navStepBadge) {
    navStepBadge.textContent = `0${stepIdx + 1} / 05`;
  }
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

  const inDark = smoothProgress > 0.61 && smoothProgress < 0.87 ? 1.0 : 0.0;
  uniforms.uDarkBand.value += (inDark - uniforms.uDarkBand.value) * Math.min(1.0, dt * 6.0);

  if (uniforms.uFlavorMix.value < 1.0) {
    uniforms.uFlavorMix.value = Math.min(1.0, uniforms.uFlavorMix.value + dt * 4.5);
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
