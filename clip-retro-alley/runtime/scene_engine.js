import * as THREE from 'three';
import { GLTFLoader } from '../lib/GLTFLoader.js';
import { setupRendering } from '../ameagari/rendering.js';
import { createMaterials, buildRoad } from '../ameagari/road.js';
import { buildArchitecture } from '../ameagari/architecture.js';
import { buildProps } from '../ameagari/props.js';

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerpVec3(a, b, t) {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

function makeMenuTexture(title, price) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 384;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#d6b37c';
  ctx.fillRect(0, 0, 128, 384);
  ctx.strokeStyle = '#6b4726';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 116, 372);
  ctx.fillStyle = '#1c140e';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  const chars = [...title];
  chars.forEach((ch, idx) => {
    ctx.fillText(ch, 64, 52 + idx * 34);
  });
  ctx.fillStyle = '#9b1c1c';
  ctx.font = 'bold 24px monospace';
  ctx.fillText(price, 64, 348);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createStudioEngine(canvas, project) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    stencil: false,
    depth: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(1);
  renderer.setSize(720, 1280, false);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(56, 720 / 1280, 0.07, 215);

  // Ameagari / Sau con mua HDR Cinema rendering pipeline
  const ame = setupRendering({ THREE, renderer, scene, camera });
  ame.setQuality('high');
  ame.setStyle('cinema');
  ame.resize(720, 1280);

  const centerX = (z) => {
    const t = -z;
    return 0.020 * t + 2.6 * Math.sin(0.055 * t) + 1.05 * Math.sin(0.089 * t + 0.32) - 0.33;
  };

  let assetsReadyResolve;
  const loadingDone = new Promise((res) => {
    assetsReadyResolve = res;
  });
  const mgr = THREE.DefaultLoadingManager;
  const prevOnLoad = mgr.onLoad;
  mgr.onLoad = () => {
    if (typeof prevOnLoad === 'function') prevOnLoad();
    assetsReadyResolve();
  };

  const colliders = [];
  const bounceLights = [];
  const materials = createMaterials(THREE);
  const world = { THREE, scene, centerX, materials, colliders, bounceLights };

  buildRoad({ ...world, reflection: ame.reflection });
  buildArchitecture(world);
  buildProps(world);

  for (const l of bounceLights) {
    ame.addBounce(new THREE.Vector3(l.x, l.y, l.z), l.color, l.intensity, l.radius);
  }

  // Open-front Japanese Ramen Booth on left sidewalk overlooking wet sunset street
  const tz = -7.6;
  const tx = centerX(tz) - 1.55;
  const booth = new THREE.Group();
  booth.name = 'RamenBooth';

  const darkWood = materials.wood.clone();
  darkWood.color.setHex(0x6e4a32);
  const warmWood = materials.wood.clone();
  warmWood.color.setHex(0xb88652);

  // Floor deck
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.08, 3.2), darkWood);
  deck.position.set(tx - 0.35, 0.04, tz);
  deck.receiveShadow = true;
  booth.add(deck);

  // Back wall
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(0.10, 2.75, 3.2), darkWood);
  backWall.position.set(tx - 1.55, 1.40, tz);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  booth.add(backWall);

  // Roof awning
  const awning = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.10, 3.35), darkWood);
  awning.position.set(tx - 0.35, 2.72, tz);
  awning.rotation.z = -0.06;
  awning.castShadow = true;
  booth.add(awning);

  // 2 Front corner posts (open +X side facing wet street)
  for (const dz of [-1.48, 1.48]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.72, 0.11), darkWood);
    post.position.set(tx + 0.85, 1.38, tz + dz);
    post.castShadow = true;
    booth.add(post);
  }

  // 3 Wooden Menu Plaques on back wall
  const menuItems = [
    ['醤油ラーメン', '¥850'],
    ['チャーシュー', '¥1100'],
    ['煮玉子', '¥150'],
  ];
  menuItems.forEach(([label, price], idx) => {
    const plaque = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.72, 0.24),
      new THREE.MeshStandardMaterial({ map: makeMenuTexture(label, price), roughness: 0.75 })
    );
    plaque.position.set(tx - 1.48, 1.88, tz - 0.55 + idx * 0.55);
    booth.add(plaque);
  });

  // Crimson Noren curtains (4 panels along front beam)
  const norenMat = new THREE.MeshStandardMaterial({ color: 0x9b1c1c, roughness: 0.88 });
  const norenTrimMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.8 });
  for (let i = 0; i < 4; i++) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.56, 0.56), norenMat);
    panel.position.set(tx + 0.85, 2.38, tz - 0.96 + i * 0.64);
    panel.castShadow = true;
    booth.add(panel);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.08, 0.36), norenTrimMat);
    trim.position.set(tx + 0.85, 2.34, tz - 0.96 + i * 0.64);
    booth.add(trim);
  }

  // 2 Glowing Red Chochin Lanterns
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xff4b2b,
    emissiveIntensity: 2.2,
    roughness: 0.5,
  });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.7, metalness: 0.3 });
  for (const dz of [-1.18, 1.18]) {
    const lan = new THREE.Mesh(new THREE.SphereGeometry(0.20, 14, 12), lanternMat);
    lan.scale.set(0.85, 1.35, 0.85);
    lan.position.set(tx + 0.88, 2.25, tz + dz);
    booth.add(lan);

    const cTop = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 10), capMat);
    cTop.position.set(tx + 0.88, 2.50, tz + dz);
    booth.add(cTop);

    const cBot = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 10), capMat);
    cBot.position.set(tx + 0.88, 2.00, tz + dz);
    booth.add(cBot);
  }

  // Ramen Dining Table (top at y = 0.81)
  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.06, 0.92), warmWood);
  tableTop.position.set(tx, 0.78, tz);
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  booth.add(tableTop);

  for (const [dx, dz] of [[-0.40, -0.38], [0.40, -0.38], [-0.40, 0.38], [0.40, 0.38]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.75, 0.06), darkWood);
    leg.position.set(tx + dx, 0.38, tz + dz);
    leg.castShadow = true;
    booth.add(leg);
  }

  // 2 Wooden Ramen Stools (seatTopY = 0.48)
  for (const sz of [tz - 0.68, tz + 0.68]) {
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.05, 14), warmWood);
    seat.position.set(tx, 0.455, sz);
    seat.castShadow = true;
    seat.receiveShadow = true;
    booth.add(seat);

    for (const [lx, lz] of [[-0.12, -0.12], [0.12, -0.12], [-0.12, 0.12], [0.12, 0.12]]) {
      const sLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.44, 6), darkWood);
      sLeg.position.set(tx + lx, 0.22, sz + lz);
      booth.add(sLeg);
    }
  }

  // Ramen Bowls, Chopsticks, Tea Cups & Steam Wisps on y = 0.81
  const steamWisps = [];
  function addRamenBowl(bx, bz, withChopsticks = true) {
    const bowlGroup = new THREE.Group();
    bowlGroup.position.set(bx, 0.81, bz);

    const bowlMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.35, metalness: 0.1 });
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.075, 0.095, 18), bowlMat);
    bowl.position.y = 0.048;
    bowl.castShadow = true;
    bowlGroup.add(bowl);

    const broth = new THREE.Mesh(
      new THREE.CircleGeometry(0.116, 16),
      new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.18, metalness: 0.08 })
    );
    broth.rotation.x = -Math.PI / 2;
    broth.position.y = 0.082;
    bowlGroup.add(broth);

    const noodles = new THREE.Mesh(
      new THREE.TorusGeometry(0.048, 0.014, 6, 14),
      new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.65 })
    );
    noodles.rotation.x = Math.PI / 2;
    noodles.position.set(-0.01, 0.085, 0.01);
    bowlGroup.add(noodles);

    const chashu = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, 0.008, 12),
      new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.6 })
    );
    chashu.position.set(0.035, 0.089, -0.02);
    bowlGroup.add(chashu);

    const eggWhite = new THREE.Mesh(
      new THREE.SphereGeometry(0.022, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.4 })
    );
    eggWhite.scale.set(1.2, 0.5, 0.9);
    eggWhite.position.set(-0.04, 0.088, -0.025);
    bowlGroup.add(eggWhite);

    const eggYolk = new THREE.Mesh(
      new THREE.SphereGeometry(0.012, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3 })
    );
    eggYolk.position.set(-0.04, 0.095, -0.025);
    bowlGroup.add(eggYolk);

    const nori = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.045, 0.004),
      new THREE.MeshStandardMaterial({ color: 0x14261c, roughness: 0.9 })
    );
    nori.position.set(0.06, 0.102, 0.035);
    nori.rotation.set(-0.3, -0.5, 0);
    bowlGroup.add(nori);

    // Chopsticks beside bowl
    if (withChopsticks) {
      const chopMat = new THREE.MeshStandardMaterial({ color: 0xd9a05b, roughness: 0.7 });
      for (const cOff of [0.0, 0.016]) {
        const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.002, 0.22, 6), chopMat);
        stick.rotation.z = Math.PI / 2;
        stick.position.set(0.0, 0.006, 0.15 + cOff);
        bowlGroup.add(stick);
      }
    }

    // 3 Deterministic soft radial-gradient steam wisps
    const steamCanvas = document.createElement('canvas');
    steamCanvas.width = 64;
    steamCanvas.height = 64;
    const sctx = steamCanvas.getContext('2d');
    const grad = sctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255,255,255,0.65)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.22)');
    grad.addColorStop(1, 'rgba(255,255,255,0.0)');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, 64, 64);
    const steamTex = new THREE.CanvasTexture(steamCanvas);

    for (let s = 0; s < 3; s++) {
      const sm = new THREE.MeshBasicMaterial({
        map: steamTex,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const wisp = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.18), sm);
      wisp.position.set((s - 1) * 0.035, 0.16, 0);
      bowlGroup.add(wisp);
      steamWisps.push({ mesh: wisp, mat: sm, phase: s * 0.33 + (bz > tz ? 0.5 : 0.0) });
    }

    booth.add(bowlGroup);
  }

  addRamenBowl(tx, tz - 0.22, false); // Ren's bowl (Ren holds chopsticks in hand)
  addRamenBowl(tx, tz + 0.22, true);  // Yuki's bowl

  // Tea cups & condiment bottle
  const cupMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45 });
  for (const [cx, cz] of [[tx - 0.22, tz - 0.24], [tx + 0.22, tz + 0.24]]) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.026, 0.075, 12), cupMat);
    cup.position.set(cx, 0.848, cz);
    booth.add(cup);
  }
  const chiliBottle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.026, 0.11, 10),
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.3 })
  );
  chiliBottle.position.set(tx - 0.26, 0.865, tz);
  booth.add(chiliBottle);

  scene.add(booth);

  // Warm interior & lantern bounce lights
  ame.addBounce(new THREE.Vector3(tx + 0.85, 2.25, tz - 1.18), 0xff5a36, 3.0, 7.0);
  ame.addBounce(new THREE.Vector3(tx + 0.85, 2.25, tz + 1.18), 0xff5a36, 3.0, 7.0);
  ame.addBounce(new THREE.Vector3(tx + 0.15, 2.05, tz), 0xffc88a, 2.6, 5.8);

  function normalizeAndPlace(root, targetHeight, pos, rotY, isAnimatedChar) {
    root.rotation.set(0, rotY, 0);
    root.scale.set(1, 1, 1);
    root.position.set(0, 0, 0);
    root.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    box.getSize(size);
    const h = Math.max(size.y, 0.001);
    root.scale.setScalar(targetHeight / h);
    root.updateMatrixWorld(true);

    const box2 = new THREE.Box3().setFromObject(root);
    root.position.set(pos[0], pos[1] - box2.min.y, pos[2]);
    root.updateMatrixWorld(true);

    root.traverse((obj) => {
      if (obj.isMesh || obj.isSkinnedMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        if (isAnimatedChar) {
          obj.frustumCulled = false;
        }
      }
    });
    return root;
  }

  const loader = new GLTFLoader();
  const loadGLB = (file) =>
    new Promise((resolve, reject) => {
      loader.load(
        `./assets/models/${file}`,
        (gltf) => resolve(gltf),
        undefined,
        (err) => reject(err)
      );
    });

  let mouthCues = [];
  const cuesPromise = fetch('./assets/lipsync_cues.json')
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (data && Array.isArray(data.mouthCues)) {
        mouthCues = data.mouthCues;
      }
    })
    .catch(() => {});

  const VISEME_SHAPES = {
    X: { weights: [0, 0, 0, 0, 0, 0], open: 0.0, width: 1.0 },
    A: { weights: [1, 0, 0, 0, 0, 0], open: 0.03, width: 0.95 },
    B: { weights: [0, 1, 0, 0, 0, 0], open: 0.34, width: 1.12 },
    C: { weights: [0, 0, 1, 0, 0, 0], open: 0.68, width: 1.05 },
    D: { weights: [0, 0, 0, 1, 0, 0], open: 1.00, width: 1.02 },
    E: { weights: [0, 0, 0, 0, 1, 0], open: 0.56, width: 0.78 },
    F: { weights: [0, 0, 0, 0, 0, 1], open: 0.28, width: 0.56 },
    G: { weights: [0, 0.65, 0, 0, 0, 0.35], open: 0.30, width: 0.92 },
    H: { weights: [0, 0, 0.7, 0.3, 0, 0], open: 0.78, width: 1.04 },
  };

  function getCueValueAt(t) {
    if (!mouthCues.length) return 'X';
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
    const envIn = smoothstep(activeCap.start, activeCap.start + 0.08, t);
    const envOut = 1.0 - smoothstep(activeCap.end - 0.10, activeCap.end, t);
    const env = envIn * envOut;
    if (env <= 0.001) {
      return { weights: out, open: 0.0, width: 1.0 };
    }

    // Smooth 55ms crossfade between adjacent Rhubarb viseme cues
    const dt = 0.028;
    const vPrev = VISEME_SHAPES[getCueValueAt(t - dt)] || VISEME_SHAPES.X;
    const vCurr = VISEME_SHAPES[getCueValueAt(t)] || VISEME_SHAPES.X;
    const vNext = VISEME_SHAPES[getCueValueAt(t + dt)] || VISEME_SHAPES.X;

    let open = 0;
    let width = 0;
    for (let i = 0; i < 6; i++) {
      out[i] = (0.25 * vPrev.weights[i] + 0.50 * vCurr.weights[i] + 0.25 * vNext.weights[i]) * env;
    }
    open = (0.25 * vPrev.open + 0.50 * vCurr.open + 0.25 * vNext.open) * env;
    width = 0.25 * vPrev.width + 0.50 * vCurr.width + 0.25 * vNext.width;

    // Fallback subtle syllable pulse if cues failed to load
    if (!mouthCues.length) {
      const p = 0.45 + 0.45 * Math.sin(t * 14.0);
      out[2] = p * env * 0.7;
      open = p * env * 0.65;
      width = 1.0;
    }
    return { weights: out, open, width };
  }

  function createMouthRig(headBone, root, mouthInRoot) {
    // Compute exact local mouth position & orientation inside Head bone
    root.updateMatrixWorld(true);
    const mouthWorld = mouthInRoot.clone();
    root.localToWorld(mouthWorld);
    const mouthLocal = headBone.worldToLocal(mouthWorld.clone());

    const mouthGroup = new THREE.Group();
    mouthGroup.name = 'MouthAperture3D';
    mouthGroup.position.copy(mouthLocal);

    // Align mouthGroup +Z to face forward in root (+Z)
    const rootForwardWorld = new THREE.Vector3(0, 0, 1).transformDirection(root.matrixWorld);
    const headInvQuat = new THREE.Quaternion();
    headBone.getWorldQuaternion(headInvQuat).invert();
    const localFwd = rootForwardWorld.clone().applyQuaternion(headInvQuat).normalize();
    const qAlign = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), localFwd);
    mouthGroup.quaternion.copy(qAlign);

    // Dark interior mouth cavity + subtle upper teeth strip (polygonOffset prevents skin clipping)
    const cavityMat = new THREE.MeshBasicMaterial({
      color: 0x24070c,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    const cavity = new THREE.Mesh(new THREE.CircleGeometry(0.019, 14), cavityMat);
    cavity.scale.set(1.28, 0.78, 1.0);
    mouthGroup.add(cavity);

    const teethMat = new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      polygonOffset: true,
      polygonOffsetFactor: -5,
      polygonOffsetUnits: -5,
    });
    const teeth = new THREE.Mesh(new THREE.PlaneGeometry(0.024, 0.006), teethMat);
    teeth.position.set(0, 0.006, 0.0015);
    mouthGroup.add(teeth);

    headBone.add(mouthGroup);
    mouthGroup.visible = false;

    return {
      update(open, width) {
        if (open < 0.05) {
          mouthGroup.visible = false;
          return;
        }
        mouthGroup.visible = true;
        mouthGroup.scale.set(width, Math.max(0.24, Math.min(1.25, open * 1.15)), 1.0);
        teeth.visible = open > 0.20;
      },
    };
  }

  function attachHeldChopsticks(rightHandBone, root) {
    const grip = new THREE.Group();
    grip.name = 'HeldChopsticks';

    // Sub-group along local +Z so chopsticks and noodle tip share exact coordinates
    const chopGroup = new THREE.Group();
    chopGroup.position.set(0.0, -0.012, 0.025);
    chopGroup.rotation.set(0.32, 0.25, 0.0);

    const chopMat = new THREE.MeshStandardMaterial({ color: 0xd9a05b, roughness: 0.65 });
    for (const off of [-0.006, 0.006]) {
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0032, 0.24, 6), chopMat);
      stick.rotation.x = Math.PI / 2;
      stick.position.set(off, 0.0, 0.08);
      stick.castShadow = true;
      chopGroup.add(stick);
    }

    // Curled golden noodle strand pinched right at chopstick tip (z = 0.195)
    const noodleMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.55 });
    const noodleLoop = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0038, 6, 12), noodleMat);
    noodleLoop.position.set(0.0, 0.0, 0.195);
    chopGroup.add(noodleLoop);
    const noodleHang = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0022, 0.05, 6), noodleMat);
    noodleHang.position.set(0.0, -0.026, 0.195);
    chopGroup.add(noodleHang);

    grip.add(chopGroup);

    // Scale inversely to hand bone world scale so chopsticks are true real-world size
    root.updateMatrixWorld(true);
    const ws = new THREE.Vector3();
    rightHandBone.getWorldScale(ws);
    grip.scale.set(1 / ws.x, 1 / ws.y, 1 / ws.z);
    rightHandBone.add(grip);
    return grip;
  }

  const charControllers = [];

  function setupSeatedCharacter(gltf, targetHeight, stoolPos, rotY, mode) {
    const root = gltf.scene;
    normalizeAndPlace(root, targetHeight, [stoolPos[0], 0.0, stoolPos[2]], rotY, true);
    // Shift root down so hips/pelvis sit flush on stool seatTopY = 0.48
    root.position.y -= targetHeight * 0.18;
    scene.add(root);

    const tracked = [
      'Hips', 'Spine', 'Spine01', 'Spine02', 'neck', 'Head',
      'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand',
      'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand',
      'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg', 'LeftFoot', 'RightFoot',
    ];
    const bones = {};
    const restLocalQuat = {};
    const parentRestRootQuatInv = {};
    const restRootQuat = {};

    root.updateMatrixWorld(true);
    const rootWorldQuatInv = new THREE.Quaternion();
    root.getWorldQuaternion(rootWorldQuatInv).invert();

    root.traverse((o) => {
      if (o.isBone && tracked.includes(o.name)) {
        bones[o.name] = o;
        restLocalQuat[o.name] = o.quaternion.clone();

        const bWorldQ = new THREE.Quaternion();
        o.getWorldQuaternion(bWorldQ);
        restRootQuat[o.name] = rootWorldQuatInv.clone().multiply(bWorldQ);

        const pWorldQ = new THREE.Quaternion();
        if (o.parent) o.parent.getWorldQuaternion(pWorldQ);
        const pRootQ = rootWorldQuatInv.clone().multiply(pWorldQ);
        parentRestRootQuatInv[o.name] = pRootQ.invert();
      }
    });

    // Collect SkinnedMeshes with viseme morph targets
    const morphMeshes = [];
    root.traverse((o) => {
      if ((o.isMesh || o.isSkinnedMesh) && o.morphTargetDictionary && o.morphTargetInfluences) {
        morphMeshes.push(o);
      }
    });

    // Create 3D mouth cavity rig on Head bone at exact measured mouth position
    let mouthRig = null;
    if (bones.Head) {
      // Measured in Blender (scale 0.01, Y-up GLTF): Ren=(0, 1.580, 0.095), Yuki=(-0.0041, 1.656, 0.077)
      // Placed slightly proud of lip surface (+0.005m) with polygonOffset so mouth opens visibly
      const mouthInRoot =
        mode === 'Ren'
          ? new THREE.Vector3(0.0, 1.577, 0.100)
          : new THREE.Vector3(-0.0041, 1.654, 0.082);
      mouthRig = createMouthRig(bones.Head, root, mouthInRoot);
    }

    // Attach chopsticks to Ren's RightHand
    if (mode === 'Ren' && bones.RightHand) {
      attachHeldChopsticks(bones.RightHand, root);
    }

    // Apply rotation defined in character root space (X=pitch, Y=yaw, Z=roll) safely across any bone rest orientation
    const tmpE = new THREE.Euler();
    const tmpRootDelta = new THREE.Quaternion();
    const tmpLocalTarget = new THREE.Quaternion();
    function applyRootEuler(name, rx, ry, rz) {
      const b = bones[name];
      const pInv = parentRestRootQuatInv[name];
      const rRoot = restRootQuat[name];
      if (!b || !pInv || !rRoot) return;
      tmpRootDelta.setFromEuler(tmpE.set(rx, ry, rz, 'YXZ'));
      // targetRootQ = tmpRootDelta * restRootQ -> localQ = parentRestRootQ^-1 * targetRootQ
      // Note: parent may also rotate, so we apply delta in parent-independent root approximation using restLocal * (rRoot^-1 * tmpRootDelta * rRoot)
      tmpLocalTarget.copy(rRoot).invert().multiply(tmpRootDelta).multiply(rRoot);
      b.quaternion.copy(restLocalQuat[name]).multiply(tmpLocalTarget);
    }

    const updateAt = (t, beatInfo, activeCap) => {
      const { t2, t3, t4 } = beatInfo;
      const breath = Math.sin(t * 1.45);

      // 1. Seated lower body (thighs forward, shins down, feet resting on deck)
      applyRootEuler('LeftUpLeg', -Math.PI * 0.48, 0.06, 0.03);
      applyRootEuler('RightUpLeg', -Math.PI * 0.48, -0.06, -0.03);
      applyRootEuler('LeftLeg', Math.PI * 0.47, 0.0, 0.0);
      applyRootEuler('RightLeg', Math.PI * 0.47, 0.0, 0.0);
      applyRootEuler('LeftFoot', 0.04, 0.0, 0.0);
      applyRootEuler('RightFoot', 0.04, 0.0, 0.0);

      // 2. Lip-sync (3D morph targets + 3D mouth aperture)
      const vis = getVisemeWeightsAt(t, mode, activeCap);
      for (const m of morphMeshes) {
        const dict = m.morphTargetDictionary;
        for (let i = 0; i < 6; i++) {
          const k = `viseme_${String.fromCharCode(65 + i)}`;
          if (dict[k] !== undefined) {
            m.morphTargetInfluences[dict[k]] = vis.weights[i];
          }
        }
      }
      if (mouthRig) {
        mouthRig.update(vis.open, vis.width);
      }

      // 3. Smooth speaking envelope & upper-body / arm ramen-table choreography
      const w1 = 1.0 - smoothstep(t2 - 0.45, t2, t);
      const w2 = smoothstep(t2 - 0.45, t2, t) * (1.0 - smoothstep(t3 - 0.45, t3, t));
      const w3 = smoothstep(t3 - 0.45, t3, t) * (1.0 - smoothstep(t4 - 0.45, t4, t));
      const w4 = smoothstep(t4 - 0.45, t4, t);

      if (mode === 'Yuki') {
        const talk1 = w1 * (0.5 + 0.5 * Math.sin(t * 4.2));
        const talk3 = w3 * (0.5 + 0.5 * Math.sin((t - t3) * 4.8));

        // Spine leans forward toward table when teasing Ren, relaxes back when listening
        const spinePitch = w1 * 0.10 - w2 * 0.04 + w3 * 0.08 + breath * 0.015;
        applyRootEuler('Spine02', spinePitch * 0.4, 0.0, 0.0);
        applyRootEuler('Spine01', spinePitch * 0.35, 0.0, 0.0);
        applyRootEuler('Spine', spinePitch * 0.25, 0.0, 0.0);

        // Yuki is in ~66 deg A-pose: tuck arms comfortably inward toward ramen bowl above table
        const lArmFwd = -0.52 - w3 * (0.14 + 0.10 * talk3);
        const lForeBend = -0.98 - w3 * (0.24 + 0.14 * Math.sin(t * 5.2));
        const rArmFwd = -0.54 - w1 * (0.16 + 0.12 * talk1) - w3 * (0.12 + 0.10 * Math.cos(t * 4.6));
        const rForeBend = -1.00 - w1 * (0.26 + 0.15 * Math.sin(t * 4.5)) - w3 * (0.22 + 0.12 * Math.cos(t * 5.0));

        applyRootEuler('LeftShoulder', 0.0, 0.0, breath * 0.015);
        applyRootEuler('RightShoulder', 0.0, 0.0, -breath * 0.015);
        applyRootEuler('LeftArm', lArmFwd, 0.26, -0.20);
        applyRootEuler('RightArm', rArmFwd, -0.26, 0.20);
        applyRootEuler('LeftForeArm', lForeBend, 0.44, 0.0);
        applyRootEuler('RightForeArm', rForeBend, -0.44, 0.0);
        applyRootEuler('LeftHand', -0.10, 0.0, 0.12);
        applyRootEuler('RightHand', -0.12 - w1 * 0.12, 0.0, -0.12);

        // Expressive neck + head acting
        const headPitch = w1 * (-0.04 + 0.04 * Math.sin(t * 2.4)) + w2 * 0.04 - w3 * 0.05;
        const headYaw = w1 * (0.06 * Math.sin(t * 1.8)) + w3 * (0.11 * Math.sin((t - t3) * 2.6));
        const headRoll = w1 * (0.07 * Math.sin(t * 1.4)) - w2 * 0.06 + w4 * 0.05;
        applyRootEuler('neck', headPitch * 0.4, headYaw * 0.35, headRoll * 0.35);
        applyRootEuler('Head', headPitch * 0.6, headYaw * 0.65, headRoll * 0.65);
      } else if (mode === 'Ren') {
        // Ren eats ramen with right-hand chopsticks while reacting & delivering deadpan lines
        const eatLift =
          w1 * smoothstep(1.2, 2.8, t) * 0.45 +
          w3 * Math.sin(smoothstep(t3 + 0.4, t4 - 0.5, t) * Math.PI) * 0.85;

        const spinePitch = -w1 * 0.04 + w2 * 0.03 - w3 * 0.03 - w4 * 0.05 + breath * 0.015;
        applyRootEuler('Spine02', spinePitch * 0.4, 0.0, 0.0);
        applyRootEuler('Spine01', spinePitch * 0.35, 0.0, 0.0);
        applyRootEuler('Spine', spinePitch * 0.25, 0.0, 0.0);

        // Ren is in ~46 deg A-pose: tuck Z (-0.36 L, +0.36 R), bring arms inward above table
        const lArmFwd = -0.56 - w2 * (0.14 + 0.10 * Math.sin((t - t2) * 3.8));
        const lForeBend = -0.96 - w2 * (0.22 + 0.14 * Math.sin((t - t2) * 4.2));
        const rArmFwd = -0.54 - eatLift * 0.26;
        const rForeBend = -0.98 - eatLift * 0.50;

        applyRootEuler('LeftShoulder', 0.0, 0.0, breath * 0.012);
        applyRootEuler('RightShoulder', 0.0, 0.0, -breath * 0.012);
        applyRootEuler('LeftArm', lArmFwd, 0.24, -0.38);
        applyRootEuler('RightArm', rArmFwd, -0.24, 0.38);
        applyRootEuler('LeftForeArm', lForeBend, 0.42, 0.0);
        applyRootEuler('RightForeArm', rForeBend, -0.32, 0.0);
        applyRootEuler('LeftHand', -0.10, 0.0, 0.08);
        applyRootEuler('RightHand', -0.16 - eatLift * 0.10, 0.0, -0.10);

        // Deadpan head acting + dramatic anime-ending gaze toward glowing wet alley (+X = +yaw in Ren's root)
        const alleyTurn = smoothstep(t4 + 0.3, t4 + 1.5, t);
        const headPitch =
          w1 * (0.04 + 0.03 * Math.sin(t * 1.4)) -
          w2 * 0.03 +
          w3 * (0.08 * eatLift) -
          alleyTurn * 0.04;
        const headYaw = w2 * (0.06 * Math.sin((t - t2) * 1.8)) - alleyTurn * 0.42;
        const headRoll = w2 * 0.04 * Math.sin((t - t2) * 1.5);
        applyRootEuler('neck', headPitch * 0.4, headYaw * 0.35, headRoll * 0.3);
        applyRootEuler('Head', headPitch * 0.6, headYaw * 0.65, headRoll * 0.7);
      }
    };

    charControllers.push({ updateAt });
  }

  const glbPromises = Promise.all([
    loadGLB('ren-toi-uu-hoat-anh-v2.glb'),
    loadGLB('yuki-ps2-retro.glb'),
    loadGLB('nha-hem-cua-cuon-ps2.glb'),
    loadGLB('may-ban-nuoc-ps2.glb'),
    loadGLB('thung-tai-che-ps2.glb'),
    loadGLB('bien-hieu-doc-ps2.glb'),
    loadGLB('cuc-nong-dieu-hoa-ps2.glb'),
    loadGLB('cot-dien-den-duong-ps2.glb'),
    loadGLB('cot-den-giao-thong-ps2.glb'),
    loadGLB('01-nhan-vien-van-phong-nam.glb'),
    loadGLB('02-nhan-vien-van-phong-nu.glb'),
    loadGLB('hoc-sinh-nam-v2.glb'),
    loadGLB('06-nguoi-dan-duong-pho.glb'),
  ]).then(([
    ren, yuki,
    house, vending, recycle, sign, acUnit, pole, traffic,
    npcMaleOffice, npcFemaleOffice, npcStudent, npcStreet
  ]) => {
    // Seated Ren & Yuki across the ramen table
    setupSeatedCharacter(ren, 1.74, [tx, 0.48, tz - 0.68], 0.0, 'Ren');
    setupSeatedCharacter(yuki, 1.64, [tx, 0.48, tz + 0.68], Math.PI, 'Yuki');

    // Alley props outside the booth
    normalizeAndPlace(house.scene, 4.4, [centerX(-14.0) - 3.65, 0.03, -14.0], Math.PI / 2, false);
    scene.add(house.scene);

    normalizeAndPlace(vending.scene, 2.0, [centerX(-11.0) - 2.30, 0.03, -11.0], Math.PI / 2, false);
    scene.add(vending.scene);
    ame.addBounce(new THREE.Vector3(centerX(-11.0) - 1.5, 1.25, -11.0), 0xb8f0ff, 2.3, 6.5);

    normalizeAndPlace(recycle.scene, 1.02, [centerX(-12.2) - 2.32, 0.03, -12.2], Math.PI / 2, false);
    scene.add(recycle.scene);

    normalizeAndPlace(sign.scene, 2.0, [tx + 0.85, 2.35, tz - 1.65], Math.PI / 2, false);
    scene.add(sign.scene);
    ame.addBounce(new THREE.Vector3(tx + 1.2, 3.0, tz - 1.65), 0xff9b54, 1.8, 6.0);

    normalizeAndPlace(acUnit.scene, 0.78, [centerX(-6.0) + 2.35, 0.03, -6.0], -Math.PI / 2, false);
    scene.add(acUnit.scene);

    normalizeAndPlace(pole.scene, 5.2, [centerX(-12.5) + 2.42, 0.03, -12.5], -Math.PI / 2, false);
    scene.add(pole.scene);
    ame.addBounce(new THREE.Vector3(centerX(-12.5) + 1.8, 4.4, -12.5), 0xffb766, 2.6, 8.0);

    normalizeAndPlace(traffic.scene, 4.6, [centerX(-18.5) + 2.42, 0.03, -18.5], -Math.PI / 2, false);
    scene.add(traffic.scene);

    // 4 Background street NPCs along the wet sunset street
    normalizeAndPlace(npcMaleOffice.scene, 1.75, [centerX(-14.5) + 1.45, 0.0, -14.5], -0.3, false);
    scene.add(npcMaleOffice.scene);

    normalizeAndPlace(npcFemaleOffice.scene, 1.65, [centerX(-15.3) + 0.85, 0.0, -15.3], 2.6, false);
    scene.add(npcFemaleOffice.scene);

    normalizeAndPlace(npcStudent.scene, 1.70, [centerX(-19.5) - 1.35, 0.0, -19.5], 0.35, false);
    scene.add(npcStudent.scene);

    normalizeAndPlace(npcStreet.scene, 1.72, [centerX(-24.0) + 1.10, 0.0, -24.0], -0.25, false);
    scene.add(npcStreet.scene);
  });

  const safeTextures = Promise.race([
    loadingDone,
    new Promise((res) => setTimeout(res, 2500)),
  ]);

  const ready = Promise.all([glbPromises, safeTextures, cuesPromise]).then(() => {
    ame.refreshMaterials();
    camera.position.set(tx + 1.85, 1.38, tz + 0.15);
    camera.lookAt(tx - 0.15, 1.10, tz);
    ame.render(0, 1 / 24);
    ame.render(0, 1 / 24);
  });

  function getActiveCaption(t) {
    const caps = project?.captions || [];
    for (const c of caps) {
      if (t >= c.start && t <= c.end) return c;
    }
    return null;
  }

  function renderAtTime(t) {
    const totalDur = Number(project?.meta?.duration || 16.125);
    const time = clamp(Number(t) || 0, 0, totalDur);
    const caps = project?.captions || [];
    const t2 = caps[1]?.start ?? 4.682;
    const t3 = caps[2]?.start ?? 8.025;
    const t4 = caps[3]?.start ?? 12.285;

    const activeCap = getActiveCaption(time);
    const beatInfo = { t2, t3, t4 };

    for (const ctrl of charControllers) {
      ctrl.updateAt(time, beatInfo, activeCap);
    }

    // Deterministic steam wisps rising from both bowls
    for (const sw of steamWisps) {
      const cycle = (time * 0.55 + sw.phase) % 1.0;
      sw.mesh.position.y = 0.12 + cycle * 0.22;
      sw.mesh.lookAt(camera.position);
      sw.mat.opacity = Math.sin(cycle * Math.PI) * 0.22;
    }

    let camPos, camTarget;
    if (time < t2) {
      // Beat 1: Establishing two-shot from open street side across steaming ramen table
      const k = smoothstep(0.0, t2, time);
      camPos = lerpVec3(
        [tx + 2.40, 1.46, tz + 0.25],
        [tx + 2.05, 1.38, tz + 0.15],
        k
      );
      camTarget = [tx - 0.10, 1.15, tz];
    } else if (time < t3) {
      // Beat 2: Over-the-table medium shot on Ren's tee & steaming bowl
      const k = smoothstep(t2, t3, time);
      camPos = lerpVec3(
        [tx + 1.05, 1.30, tz + 0.72],
        [tx + 0.85, 1.28, tz + 0.58],
        k
      );
      camTarget = [tx - 0.05, 1.18, tz - 0.55];
    } else if (time < t4) {
      // Beat 3: Reverse over-the-table shot on Yuki (looking out toward booth & alley)
      const k = smoothstep(t3, t4, time);
      camPos = lerpVec3(
        [tx + 0.98, 1.30, tz - 0.72],
        [tx + 0.78, 1.28, tz - 0.58],
        k
      );
      camTarget = [tx, 1.16, tz + 0.58];
    } else {
      // Beat 4: Slow dramatic zoom on deadpan Ren across the steaming ramen bowl
      const k = smoothstep(t4, totalDur, time);
      camPos = lerpVec3(
        [tx + 0.82, 1.32, tz + 0.50],
        [tx + 0.56, 1.30, tz + 0.14],
        k
      );
      camTarget = [tx, 1.22, tz - 0.60];
    }

    camera.position.set(camPos[0], camPos[1], camPos[2]);
    camera.lookAt(camTarget[0], camTarget[1], camTarget[2]);

    ame.render(time, 1 / 24);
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
