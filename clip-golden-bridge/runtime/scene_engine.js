import * as THREE from 'three';
import { GLTFLoader } from '../lib/GLTFLoader.js';

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpVec3(a, b, t) {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

function makeCrispTexture(size, drawFn, aniso = 8, isColor = true) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  drawFn(ctx, size);
  const tex = new THREE.CanvasTexture(c);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = aniso;
  return tex;
}

function makeWoodPlankTexture(aniso = 8) {
  return makeCrispTexture(1024, (ctx, s) => {
    ctx.fillStyle = '#9a6b3b';
    ctx.fillRect(0, 0, s, s);
    let seed = 9001;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const plankH = 32;
    for (let y = 0; y < s; y += plankH) {
      const tone = 135 + Math.floor(rand() * 24);
      ctx.fillStyle = `rgb(${tone + 22}, ${tone - 12}, ${tone - 48})`;
      ctx.fillRect(0, y, s, plankH - 3);
      ctx.fillStyle = 'rgba(60, 36, 16, 0.14)';
      for (let g = 0; g < 6; g++) {
        ctx.fillRect(0, y + 3 + Math.floor(rand() * (plankH - 8)), s, 1.5);
      }
      ctx.fillStyle = '#472c14';
      ctx.fillRect(0, y + plankH - 3, s, 3);
    }
  }, aniso, true);
}

function createSunsetSky() {
  const skyGeo = new THREE.SphereGeometry(520, 28, 18);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(-0.35, 0.34, -0.87).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vWorldDir;
      uniform float uTime;
      uniform vec3 uSunDir;

      void main() {
        vec3 v = normalize(vWorldDir);
        float h = clamp(v.y, -0.2, 1.0);
        vec3 horizon = vec3(1.02, 0.80, 0.52);
        vec3 midSky  = vec3(0.78, 0.82, 0.84);
        vec3 zenith  = vec3(0.42, 0.62, 0.82);

        vec3 col = mix(horizon, midSky, smoothstep(0.0, 0.28, max(h, 0.0)));
        col = mix(col, zenith, smoothstep(0.24, 0.82, max(h, 0.0)));
        if (h < 0.0) col = mix(horizon, vec3(0.72, 0.62, 0.48), smoothstep(0.0, -0.2, h));

        float ds = length(v - uSunDir);
        col += vec3(1.25, 0.78, 0.32) * exp(-ds * 6.5);
        col += vec3(2.8, 2.4, 1.6) * (1.0 - smoothstep(0.03, 0.055, ds));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(skyGeo, skyMat);
}

function setupPS2HDPipeline(renderer, width, height) {
  const sceneRT = new THREE.WebGLRenderTarget(width, height, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    type: THREE.HalfFloatType,
    depthBuffer: true,
  });

  const bloomW = 320;
  const bloomH = 180;
  const bloomA = new THREE.WebGLRenderTarget(bloomW, bloomH, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    type: THREE.HalfFloatType,
  });
  const bloomB = new THREE.WebGLRenderTarget(bloomW, bloomH, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    type: THREE.HalfFloatType,
  });

  const orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quadGeo = new THREE.PlaneGeometry(2, 2);

  const blurMat = new THREE.ShaderMaterial({
    uniforms: {
      tSrc: { value: null },
      uAxis: { value: new THREE.Vector2(1 / bloomW, 0) },
      uIsolate: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tSrc;
      uniform vec2 uAxis;
      uniform float uIsolate;
      varying vec2 vUv;
      vec3 tap(vec2 u) {
        vec3 c = texture2D(tSrc, u).rgb;
        float hi = max(c.r, max(c.g, c.b));
        float a = smoothstep(0.85, 2.2, hi);
        return mix(c, min(c, vec3(3.0)) * a, uIsolate);
      }
      void main() {
        vec3 b = 0.227027 * tap(vUv);
        b += 0.316216 * (tap(vUv - 1.3846 * uAxis) + tap(vUv + 1.3846 * uAxis));
        b += 0.070270 * (tap(vUv - 3.2307 * uAxis) + tap(vUv + 3.2307 * uAxis));
        gl_FragColor = vec4(b, 1.0);
      }
    `,
  });

  const ps2Mat = new THREE.ShaderMaterial({
    uniforms: {
      tScene: { value: sceneRT.texture },
      tBloom: { value: bloomA.texture },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tScene;
      uniform sampler2D tBloom;
      varying vec2 vUv;

      vec3 aces(vec3 x) {
        return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
      }

      void main() {
        vec3 c = texture2D(tScene, vUv).rgb;
        vec3 bloom = texture2D(tBloom, vUv).rgb;
        c += bloom * 0.18;

        vec2 q = vUv - 0.5;
        c *= 1.0 - 0.22 * dot(q, q);

        c = aces(c * 1.05);
        c = pow(c, vec3(1.0 / 2.2));
        c = clamp(c * vec3(1.01, 1.00, 0.98), 0.0, 1.0);

        gl_FragColor = vec4(c, 1.0);
      }
    `,
  });

  const postScene = new THREE.Scene();
  const quadMesh = new THREE.Mesh(quadGeo, blurMat);
  postScene.add(quadMesh);

  return {
    render(scene, camera) {
      renderer.setRenderTarget(sceneRT);
      renderer.render(scene, camera);

      quadMesh.material = blurMat;
      blurMat.uniforms.tSrc.value = sceneRT.texture;
      blurMat.uniforms.uAxis.value.set(1 / bloomW, 0);
      blurMat.uniforms.uIsolate.value = 1.0;
      renderer.setRenderTarget(bloomB);
      renderer.render(postScene, orthoCam);

      blurMat.uniforms.tSrc.value = bloomB.texture;
      blurMat.uniforms.uAxis.value.set(0, 1 / bloomH);
      blurMat.uniforms.uIsolate.value = 0.0;
      renderer.setRenderTarget(bloomA);
      renderer.render(postScene, orthoCam);

      quadMesh.material = ps2Mat;
      renderer.setRenderTarget(null);
      renderer.render(postScene, orthoCam);
    },
  };
}

export function createStudioEngine(canvas, project) {
  const WIDTH = 1280;
  const HEIGHT = 720;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    depth: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(1);
  renderer.setSize(WIDTH, HEIGHT, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xe6d4b5, 0.0009);

  const camera = new THREE.PerspectiveCamera(44, WIDTH / HEIGHT, 0.2, 950);
  const ps2Pipeline = setupPS2HDPipeline(renderer, WIDTH, HEIGHT);

  // Sky & Crisp Golden-Afternoon Lighting
  const skyMesh = createSunsetSky();
  skyMesh.scale.setScalar(1.45);
  scene.add(skyMesh);

  const hemi = new THREE.HemisphereLight(0xfff1d6, 0x2f4b2c, 1.25);
  scene.add(hemi);

  const sunLight = new THREE.DirectionalLight(0xffdfb0, 2.35);
  sunLight.position.set(50, 112, 86);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.left = -118;
  sunLight.shadow.camera.right = 118;
  sunLight.shadow.camera.top = 108;
  sunLight.shadow.camera.bottom = -65;
  sunLight.shadow.camera.near = 15;
  sunLight.shadow.camera.far = 360;
  sunLight.shadow.bias = -0.0008;
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0xffb86c, 1.15);
  rimLight.position.set(-70, 72, -120);
  scene.add(rimLight);

  // Diorama Lush Green Mountain Peak behind bridge + Sloping Forested Valley in front + Winding Dirt Trail (scaled 1.45x)
  const terrainGeo = new THREE.PlaneGeometry(380, 350, 72, 64);
  terrainGeo.rotateX(-Math.PI / 2);
  const tPos = terrainGeo.attributes.position;
  const tColors = new Float32Array(tPos.count * 3);

  function valleyHeight(x, z) {
    // Keep valley floor low (y ~ 1..3) under the 1.45x bridge (z > -46), rise to lush mountain behind (z < -46)
    const backRise = z < -46.0 ? Math.pow(clamp((-z - 46.0) / 104.0, 0, 1), 1.1) * 64.0 : 0.0;
    const peakDome = Math.exp(-(x * x) / 7600.0 - ((z + 118.0) * (z + 118.0)) / 3800.0) * 40.0;
    const sideSlope = z < -40.0 ? (Math.abs(x) / 160.0) * 6.5 : 0.0;
    const undulation = Math.sin(x * 0.042) * Math.cos(z * 0.036) * 2.0;
    return 1.6 + backRise + peakDome + sideSlope + undulation;
  }

  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const z = tPos.getZ(i) - 20.0;
    tPos.setZ(i, z);
    const y = valleyHeight(x, z);
    tPos.setY(i, y);

    const trailX = Math.sin(z * 0.058) * 7.5 - 1.5;
    const distTrail = Math.abs(x - trailX);
    const onTrail = z > 8.0 && distTrail < 4.4 ? 1.0 - smoothstep(2.0, 4.4, distTrail) : 0.0;

    tColors[i * 3] = lerp(0.24, 0.62, onTrail);
    tColors[i * 3 + 1] = lerp(0.46, 0.52, onTrail);
    tColors[i * 3 + 2] = lerp(0.16, 0.36, onTrail);
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(tColors, 3));
  terrainGeo.computeVertexNormals();
  const terrainMesh = new THREE.Mesh(terrainGeo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);

  // Dense Lush Multi-Tone Green Forest carpeting mountain & valley (scaled for 1.45x 206m bridge)
  const treeCount = 540;
  const crownGeo = new THREE.IcosahedronGeometry(3.2, 1);
  const crownMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);
  crownInst.castShadow = true;
  crownInst.receiveShadow = true;

  const trunkGeo = new THREE.CylinderGeometry(0.35, 0.52, 5.2, 5);
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x4e3620 });
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);

  const treeGreens = [0x265422, 0x346b2c, 0x468236, 0x1d401b];
  const tColor = new THREE.Color();
  const dummy = new THREE.Object3D();
  let tIdx = 0;

  let seed = 777;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  let attempts = 0;
  while (tIdx < treeCount && attempts < 3600) {
    attempts++;
    const tx = (rand() - 0.5) * 275.0;
    const tz = -142.0 + rand() * 238.0;

    // Keep clear of dirt trail in front
    const trailX = Math.sin(tz * 0.058) * 7.5 - 1.5;
    if (tz > 8.0 && Math.abs(tx - trailX) < 8.0) continue;

    // Keep clear in front of the two colossal stone hands so palms & wrist rocks stay clearly visible
    if (tz > -9.0 && tz < 26.0 && (Math.abs(tx + 38.0) < 19.0 || Math.abs(tx - 46.0) < 19.0)) continue;

    // Shorter trees in foreground valley (so piers & hands stand proud), taller forest on mountain slope behind
    const ty = valleyHeight(tx, tz);
    const isValley = tz > -32.0;
    const sc = isValley ? (0.45 + rand() * 0.42) : (0.80 + rand() * 0.90);
    if (Math.abs(tx) < 106.0 && tz > -45.0 && tz < 38.0 && ty + 4.0 * sc > 13.0) continue;

    dummy.position.set(tx, ty + 3.5 * sc, tz);
    dummy.scale.set(sc * (0.9 + rand() * 0.3), sc * (0.85 + rand() * 0.35), sc);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.updateMatrix();
    crownInst.setMatrixAt(tIdx, dummy.matrix);
    tColor.setHex(treeGreens[tIdx % treeGreens.length]);
    crownInst.setColorAt(tIdx, tColor);

    dummy.position.set(tx, ty + 1.9 * sc, tz);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(tIdx, dummy.matrix);
    tIdx++;
  }
  crownInst.count = tIdx;
  trunkInst.count = tIdx;
  crownInst.instanceColor.needsUpdate = true;
  scene.add(crownInst, trunkInst);

  // Soft White Mountain Peak Cloud Cap
  const cloudCanvas = document.createElement('canvas');
  cloudCanvas.width = 64;
  cloudCanvas.height = 64;
  const cctx = cloudCanvas.getContext('2d');
  const cgrad = cctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  cgrad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
  cgrad.addColorStop(0.55, 'rgba(248, 250, 252, 0.38)');
  cgrad.addColorStop(1, 'rgba(248, 250, 252, 0.0)');
  cctx.fillStyle = cgrad;
  cctx.fillRect(0, 0, 64, 64);
  const cloudTex = new THREE.CanvasTexture(cloudCanvas);

  const cloudWisps = [];
  for (let i = 0; i < 16; i++) {
    const cmat = new THREE.MeshBasicMaterial({
      map: cloudTex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const cw = new THREE.Mesh(new THREE.PlaneGeometry(52, 26), cmat);
    const basePos = new THREE.Vector3(-40 + (i % 6) * 16.0, 78.0 + (i % 3) * 6.0, -82 - Math.floor(i / 6) * 14.0);
    cw.position.copy(basePos);
    scene.add(cw);
    cloudWisps.push({ mesh: cw, basePos, phase: i * 0.5 });
  }

  // Recolored Materials for SketchUp Golden Bridge (`cau-vang-skp.glb`) matching Hollow's diorama image
  const woodTex = makeWoodPlankTexture(maxAniso);
  woodTex.repeat.set(8, 24);
  const woodDeckMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    roughness: 0.72,
    metalness: 0.04,
  });

  const warmGoldMat = new THREE.MeshStandardMaterial({
    color: 0xd9aa4a,
    roughness: 0.34,
    metalness: 0.52,
  });

  const greenPierMat = new THREE.MeshStandardMaterial({
    color: 0x35743f,
    roughness: 0.65,
    metalness: 0.08,
  });

  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x7d7362,
    roughness: 0.92,
    metalness: 0.02,
  });

  const giantHandMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.03,
  });
  giantHandMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vHandWorldPos;\nvarying vec3 vHandWorldNorm;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvHandWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvHandWorldNorm = normalize(mat3(modelMatrix) * objectNormal);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vHandWorldPos;
varying vec3 vHandWorldNorm;
float h31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}
float n3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y),
    f.z
  );
}
float fbm3(vec3 p) {
  return 0.52 * n3(p) + 0.28 * n3(p * 2.13) + 0.14 * n3(p * 4.41) + 0.06 * n3(p * 9.2);
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  float rockGrain = fbm3(vHandWorldPos * 0.28);
  float fineDetail = fbm3(vHandWorldPos * 1.2);
  float mossNoise = fbm3(vHandWorldPos * 0.20 + vec3(4.1, 1.7, 8.3));
  float mossMask = smoothstep(0.49, 0.67, mossNoise + max(vHandWorldNorm.y, 0.0) * 0.06);
  vec3 paleStone = mix(vec3(0.76, 0.78, 0.77), vec3(0.91, 0.92, 0.90), rockGrain);
  paleStone *= 0.90 + 0.18 * fineDetail;
  vec3 mossCol = mix(vec3(0.36, 0.32, 0.19), vec3(0.28, 0.34, 0.18), fineDetail);
  float crack = 1.0 - smoothstep(0.0, 0.032, abs(fbm3(vHandWorldPos * 0.62 + vec3(9.2)) - 0.50));
  vec3 stoneCol = mix(paleStone, mossCol, mossMask * 0.85);
  stoneCol = mix(stoneCol, vec3(0.22, 0.20, 0.16), crack * 0.45);
  diffuseColor.rgb *= stoneCol;`);
  };

  function mapSkpMaterial(mat) {
    const n = (mat?.name || '').toLowerCase();
    if (n.includes('hand.dgn')) return giantHandMat;
    if (n.includes('wood floor')) return woodDeckMat;
    if (n.includes('color m00')) return greenPierMat;
    if (n.includes('color e03') || n.includes('color e05') || n.includes('color e06') || n.includes('color d05')) {
      return warmGoldMat;
    }
    if (n.includes('leaf') || n.includes('grass') || n.includes('green') || n.includes('color f07') || n.includes('color g07')) {
      return greenPierMat;
    }
    // Rock / stone / boulder / default SKP terrain chunks -> weathered stone
    return rockMat;
  }

  // Load Rhubarb / syllable lip-sync cues
  let mouthCues = [];
  const cuesPromise = fetch('./assets/lipsync_cues.json')
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (data && Array.isArray(data.mouthCues)) mouthCues = data.mouthCues;
    })
    .catch(() => {});

  const VISEME_SHAPES = {
    X: { weights: [0, 0, 0, 0, 0, 0], open: 0.0, width: 1.0 },
    A: { weights: [1, 0, 0, 0, 0, 0], open: 0.04, width: 0.95 },
    B: { weights: [0, 1, 0, 0, 0, 0], open: 0.36, width: 1.12 },
    C: { weights: [0, 0, 1, 0, 0, 0], open: 0.70, width: 1.05 },
    D: { weights: [0, 0, 0, 1, 0, 0], open: 1.00, width: 1.02 },
    E: { weights: [0, 0, 0, 0, 1, 0], open: 0.58, width: 0.78 },
    F: { weights: [0, 0, 0, 0, 0, 1], open: 0.30, width: 0.56 },
  };

  function getCueValueAt(t) {
    for (let i = 0; i < mouthCues.length; i++) {
      const c = mouthCues[i];
      if (t >= c.start && t <= c.end) return c.value || 'X';
    }
    return 'X';
  }

  function getVisemeWeightsAt(t, speaker, activeCap) {
    const out = [0, 0, 0, 0, 0, 0];
    if (!activeCap || activeCap.speaker !== speaker) {
      return { weights: out, open: 0.0, width: 1.0 };
    }
    const env = smoothstep(activeCap.start, activeCap.start + 0.08, t) * (1.0 - smoothstep(activeCap.end - 0.10, activeCap.end, t));
    if (env <= 0.001) return { weights: out, open: 0.0, width: 1.0 };

    const dt = 0.028;
    const vPrev = VISEME_SHAPES[getCueValueAt(t - dt)] || VISEME_SHAPES.X;
    const vCurr = VISEME_SHAPES[getCueValueAt(t)] || VISEME_SHAPES.X;
    const vNext = VISEME_SHAPES[getCueValueAt(t + dt)] || VISEME_SHAPES.X;

    for (let i = 0; i < 6; i++) {
      out[i] = (0.25 * vPrev.weights[i] + 0.50 * vCurr.weights[i] + 0.25 * vNext.weights[i]) * env;
    }
    const open = (0.25 * vPrev.open + 0.50 * vCurr.open + 0.25 * vNext.open) * env;
    const width = 0.25 * vPrev.width + 0.50 * vCurr.width + 0.25 * vNext.width;
    return { weights: out, open, width };
  }

  function createMouthRig(headBone, root, mouthInRoot) {
    root.updateMatrixWorld(true);
    const mouthWorld = mouthInRoot.clone();
    root.localToWorld(mouthWorld);
    const mouthLocal = headBone.worldToLocal(mouthWorld.clone());

    const mouthGroup = new THREE.Group();
    mouthGroup.position.copy(mouthLocal);

    const rootFwdWorld = new THREE.Vector3(0, 0, 1).transformDirection(root.matrixWorld);
    const headInvQuat = new THREE.Quaternion();
    headBone.getWorldQuaternion(headInvQuat).invert();
    const localFwd = rootFwdWorld.clone().applyQuaternion(headInvQuat).normalize();
    mouthGroup.quaternion.copy(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), localFwd));

    const cavity = new THREE.Mesh(
      new THREE.CircleGeometry(0.018, 12),
      new THREE.MeshBasicMaterial({ color: 0x24070c, polygonOffset: true, polygonOffsetFactor: -4 })
    );
    cavity.scale.set(1.25, 0.78, 1.0);
    mouthGroup.add(cavity);
    headBone.add(mouthGroup);
    mouthGroup.visible = false;

    return {
      update(open, width) {
        if (open < 0.06) {
          mouthGroup.visible = false;
          return;
        }
        mouthGroup.visible = true;
        mouthGroup.scale.set(width, Math.max(0.24, Math.min(1.25, open * 1.15)), 1.0);
      },
    };
  }

  function normalizeCharacter(root, targetHeight) {
    root.rotation.set(0, 0, 0);
    root.scale.set(1, 1, 1);
    root.position.set(0, 0, 0);
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    box.getSize(size);
    const s = targetHeight / Math.max(size.y, 0.001);
    root.scale.setScalar(s);
    root.updateMatrixWorld(true);
    const box2 = new THREE.Box3().setFromObject(root);
    root.userData.groundOffset = -box2.min.y;
    root.traverse((o) => {
      if (o.isMesh || o.isSkinnedMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        o.frustumCulled = false;
      }
    });
  }

  // Pre-sampled smooth centerline along the curved SKP Wood Floor deck (eliminates per-frame raycast jitter)
  const walkwayMeshes = [];
  const deckRay = new THREE.Raycaster();
  const rayOrigin = new THREE.Vector3();
  const rayDown = new THREE.Vector3(0, -1, 0);
  const centerlinePts = [];
  const CL_MIN_X = -36.0;
  const CL_MAX_X = 36.0;
  const CL_STEP_X = 0.5;

  function buildWalkwayCenterline() {
    centerlinePts.length = 0;
    for (let x = CL_MIN_X; x <= CL_MAX_X + 0.001; x += CL_STEP_X) {
      let zMin = Infinity;
      let zMax = -Infinity;
      for (let z = -45.0; z <= 45.0; z += 0.25) {
        rayOrigin.set(x, 32.0, z);
        deckRay.set(rayOrigin, rayDown);
        const hits = deckRay.intersectObjects(walkwayMeshes, false);
        if (hits.length > 0) {
          if (z < zMin) zMin = z;
          if (z > zMax) zMax = z;
        }
      }
      if (zMin <= zMax) {
        const cz = 0.5 * (zMin + zMax);
        rayOrigin.set(x, 32.0, cz);
        deckRay.set(rayOrigin, rayDown);
        const hits = deckRay.intersectObjects(walkwayMeshes, false);
        const cy = hits.length > 0 ? hits[0].point.y : 19.14;
        centerlinePts.push({ x, y: cy, z: cz });
      }
    }
  }

  function sampleWalkwayPos(x) {
    if (centerlinePts.length === 0) return new THREE.Vector3(x, 19.14, -32.0);
    if (x <= centerlinePts[0].x) {
      return new THREE.Vector3(x, centerlinePts[0].y, centerlinePts[0].z);
    }
    const last = centerlinePts[centerlinePts.length - 1];
    if (x >= last.x) {
      return new THREE.Vector3(x, last.y, last.z);
    }
    const idx = Math.floor((x - centerlinePts[0].x) / CL_STEP_X);
    const i0 = clamp(idx, 0, centerlinePts.length - 2);
    const p0 = centerlinePts[i0];
    const p1 = centerlinePts[i0 + 1];
    const alpha = clamp((x - p0.x) / Math.max(p1.x - p0.x, 0.0001), 0, 1);
    return new THREE.Vector3(
      x,
      lerp(p0.y, p1.y, alpha),
      lerp(p0.z, p1.z, alpha)
    );
  }

  const charControllers = [];

  function setupTouristCharacter(gltf, targetHeight, mode) {
    const root = gltf.scene;
    normalizeCharacter(root, targetHeight);
    scene.add(root);

    const mixer = new THREE.AnimationMixer(root);
    const clips = gltf.animations || [];
    const byName = {};
    for (const c of clips) byName[c.name] = c;

    const idleClip = byName['Idle_11'] || clips[0];
    const walkClip = byName['Casual_Walk_inplace'] || byName['walking_2'] || idleClip;
    const talkClip = byName['Talk_with_Hands_Open'] || idleClip;

    const idleAct = mixer.clipAction(idleClip);
    const walkAct = mixer.clipAction(walkClip);
    const talkAct = mixer.clipAction(talkClip);
    idleAct.play();
    walkAct.play();
    talkAct.play();

    // Compute exact foot-to-floor offset in Idle stance so feet rest cleanly on the wood deck
    idleAct.setEffectiveWeight(1.0);
    walkAct.setEffectiveWeight(0.0);
    talkAct.setEffectiveWeight(0.0);
    mixer.setTime(0.0);
    root.updateMatrixWorld(true);
    const idleBox = new THREE.Box3().setFromObject(root);
    root.userData.groundOffset = -idleBox.min.y;

    let headBone = null;
    const morphMeshes = [];
    root.traverse((o) => {
      if (o.isBone && o.name === 'Head') headBone = o;
      if ((o.isMesh || o.isSkinnedMesh) && o.morphTargetDictionary && o.morphTargetInfluences) {
        morphMeshes.push(o);
      }
    });

    let mouthRig = null;
    if (headBone) {
      const mouthInRoot =
        mode === 'Ren'
          ? new THREE.Vector3(0.0, 1.577, 0.100)
          : new THREE.Vector3(-0.0041, 1.654, 0.082);
      mouthRig = createMouthRig(headBone, root, mouthInRoot);
    }

    const headRestQ = headBone ? headBone.quaternion.clone() : null;
    const tmpE = new THREE.Euler();
    const tmpQ = new THREE.Quaternion();

    const updateAt = (t, activeCap) => {
      const walkProgress = smoothstep(0.0, 21.5, t);
      const isWalking = t < 21.5;

      const xPos = mode === 'Yuki' ? lerp(-10.5, 1.4, walkProgress) : lerp(-12.5, -0.6, walkProgress);
      const zOff = mode === 'Yuki' ? 0.45 : -0.45;
      const groundPt = sampleWalkwayPos(xPos);
      root.position.set(groundPt.x, groundPt.y + (root.userData.groundOffset || 0), groundPt.z + zOff);

      const walkRotY = Math.PI * 0.5;
      const talkRotY = mode === 'Yuki' ? -Math.PI * 0.55 : Math.PI * 0.42;
      const turnK = smoothstep(20.5, 22.8, t);
      root.rotation.set(0, lerp(walkRotY, talkRotY, turnK), 0);

      const isSpeaking = activeCap && activeCap.speaker === mode;
      const wWalk = isWalking ? 1.0 - turnK : 0.0;
      const wTalk = (1.0 - wWalk) * (isSpeaking ? 0.85 : 0.15);
      const wIdle = Math.max(0.0, 1.0 - wWalk - wTalk);

      walkAct.setEffectiveWeight(wWalk);
      talkAct.setEffectiveWeight(wTalk);
      idleAct.setEffectiveWeight(wIdle);
      mixer.setTime(t);

      if (headBone && headRestQ) {
        const gazeYaw = isSpeaking ? Math.sin(t * 1.3) * 0.12 : Math.sin(t * 0.6) * 0.08;
        const gazePitch = (t >= 38 && t <= 48) ? -0.10 : Math.sin(t * 1.8) * 0.04;
        tmpQ.setFromEuler(tmpE.set(gazePitch, gazeYaw, 0));
        headBone.quaternion.copy(headRestQ).multiply(tmpQ);
      }

      const vis = getVisemeWeightsAt(t, mode, activeCap);
      for (const m of morphMeshes) {
        const dict = m.morphTargetDictionary;
        for (let i = 0; i < 6; i++) {
          const k = `viseme_${String.fromCharCode(65 + i)}`;
          if (dict[k] !== undefined) m.morphTargetInfluences[dict[k]] = vis.weights[i];
        }
      }
      if (mouthRig) mouthRig.update(vis.open, vis.width);
    };

    charControllers.push({ updateAt });
    return root;
  }

  // Load Real SketchUp Golden Bridge + Ren + Yuki
  const loader = new GLTFLoader();
  const loadGLB = (file) =>
    new Promise((resolve, reject) => {
      loader.load(`./assets/models/${file}`, resolve, undefined, reject);
    });

  let renRoot = null;
  let yukiRoot = null;

  const assetsPromise = Promise.all([
    loadGLB('cau-vang-skp.glb'),
    loadGLB('ren-toi-uu-hoat-anh-v2.glb'),
    loadGLB('yuki-ps2-retro.glb'),
  ]).then(([bridgeGltf, renGltf, yukiGltf]) => {
    const bridgeRoot = bridgeGltf.scene;
    bridgeRoot.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        if (Array.isArray(o.material)) {
          o.material = o.material.map((m) => {
            if ((m?.name || '').toLowerCase().includes('wood floor')) {
              walkwayMeshes.push(o);
            }
            return mapSkpMaterial(m);
          });
        } else if (o.material) {
          if ((o.material.name || '').toLowerCase().includes('wood floor')) {
            walkwayMeshes.push(o);
          }
          o.material = mapSkpMaterial(o.material);
        }
      }
    });
    bridgeRoot.scale.setScalar(1.45);
    scene.add(bridgeRoot);
    bridgeRoot.updateMatrixWorld(true);
    buildWalkwayCenterline();

    renRoot = setupTouristCharacter(renGltf, 1.74, 'Ren');
    yukiRoot = setupTouristCharacter(yukiGltf, 1.64, 'Yuki');
  });

  const ready = Promise.all([assetsPromise, cuesPromise]).then(() => {
    camera.position.set(0.0, 64.0, 138.0);
    camera.lookAt(0.0, 20.0, 0.0);
    ps2Pipeline.render(scene, camera);
  });

  function getActiveCaption(t) {
    const caps = project?.captions || [];
    for (const c of caps) {
      if (t >= c.start && t <= c.end) return c;
    }
    return null;
  }

  // 10 Cinematic Multi-Angle Shots framed around 1.45x real-scale `cau-vang-skp.glb` (~206m bridge, railing 1.16m)
  const SHOTS = [
    // 1. Iconic Front Diorama Establishing Shot (both giant stone hands, full 206m bridge, mountain + clouds)
    { start: 0.0, end: 7.0, p0: [0.0, 64.0, 138.0], p1: [0.0, 58.0, 124.0], t0: [0.0, 20.0, 0.0], t1: [0.0, 21.0, 3.0] },
    // 2. Dramatic Low Angle near Left Giant Hand (Eternals moment)
    { start: 7.0, end: 15.5, p0: [-61.0, 23.0, 61.0], p1: [-49.0, 26.0, 46.0], t0: [-32.0, 19.5, 4.0], t1: [-20.0, 21.0, 7.0] },
    // 3. Bridge Walk Tracking alongside Ren & Yuki at human eye-level (relative to characters)
    { start: 15.5, end: 22.7, relativeToChars: true, p0: [-3.2, 1.62, 5.2], p1: [2.6, 1.56, 4.9], t0: [0.0, 1.25, 0.0], t1: [0.0, 1.25, 0.0] },
    // 4. Sweeping Golden Bridge Perspective from Left Span across toward Right Giant Hand
    { start: 22.7, end: 30.5, p0: [-26.0, 24.0, 17.0], p1: [-12.0, 24.5, 16.0], t0: [26.0, 21.5, 3.0], t1: [40.0, 22.0, 0.0] },
    // 5. Storytelling Two-Shot on Deck with Lush Mountain Forest & Golden Railing
    { start: 30.5, end: 39.7, relativeToChars: true, p0: [1.6, 1.54, 4.2], p1: [0.5, 1.50, 3.6], t0: [0.0, 1.32, 0.0], t1: [0.0, 1.32, 0.0] },
    // 6. Sculpted Mossy Giant Right Hand Close-Up
    { start: 39.7, end: 47.9, p0: [61.0, 26.0, 55.0], p1: [49.0, 28.0, 40.0], t0: [35.0, 19.5, 3.0], t1: [32.0, 21.0, 3.0] },
    // 7. Medium 3/4 Two-Shot framing Ren & Yuki with Bridge & Hands
    { start: 47.9, end: 56.3, relativeToChars: true, p0: [-3.0, 1.70, 4.2], p1: [-1.5, 1.58, 3.6], t0: [0.2, 1.30, 0.0], t1: [0.1, 1.30, 0.0] },
    // 8. Playful Eternals Callback Two-Shot
    { start: 56.3, end: 62.9, relativeToChars: true, p0: [2.6, 1.54, 3.8], p1: [1.5, 1.50, 3.4], t0: [0.0, 1.32, 0.0], t1: [0.0, 1.32, 0.0] },
    // 9. Golden Sunset Rim-Lit Close-Up on Yuki & Ren
    { start: 62.9, end: 69.5, relativeToChars: true, p0: [-2.0, 1.52, 3.3], p1: [-1.1, 1.48, 2.9], t0: [0.0, 1.35, 0.0], t1: [0.0, 1.35, 0.0] },
    // 10. Epic Aerial Diorama Pull-Back Reveal
    { start: 69.5, end: 76.0, p0: [0.0, 44.0, 90.0], p1: [0.0, 67.0, 148.0], t0: [0.0, 21.0, 6.0], t1: [0.0, 20.0, 0.0] },
  ];

  function renderAtTime(t) {
    const totalDur = Number(project?.meta?.duration || 76.0);
    const time = clamp(Number(t) || 0, 0, totalDur);
    const activeCap = getActiveCaption(time);

    skyMesh.material.uniforms.uTime.value = time;

    for (const cw of cloudWisps) {
      cw.mesh.position.x = cw.basePos.x + Math.sin(time * 0.12 + cw.phase) * 1.6;
      cw.mesh.lookAt(camera.position);
    }

    for (const ctrl of charControllers) {
      ctrl.updateAt(time, activeCap);
    }

    let shot = SHOTS[SHOTS.length - 1];
    for (const s of SHOTS) {
      if (time >= s.start && time < s.end) {
        shot = s;
        break;
      }
    }
    const k = smoothstep(shot.start, shot.end, time);
    let camPos = lerpVec3(shot.p0, shot.p1, k);
    let camTarget = lerpVec3(shot.t0, shot.t1, k);
    if (shot.relativeToChars && renRoot && yukiRoot) {
      const midX = 0.5 * (renRoot.position.x + yukiRoot.position.x);
      const midY = 0.5 * (renRoot.position.y + yukiRoot.position.y);
      const midZ = 0.5 * (renRoot.position.z + yukiRoot.position.z);
      camPos = [camPos[0] + midX, camPos[1] + midY, camPos[2] + midZ];
      camTarget = [camTarget[0] + midX, camTarget[1] + midY, camTarget[2] + midZ];
    }
    camera.position.set(camPos[0], camPos[1], camPos[2]);
    camera.lookAt(camTarget[0], camTarget[1], camTarget[2]);

    ps2Pipeline.render(scene, camera);

    return {
      time,
      totalDur,
      activeCaption: activeCap,
    };
  }

  return {
    ready,
    renderAtTime,
    scene,
    camera,
    renderer,
  };
}
