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
  function addRamenBowl(bx, bz) {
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
    const chopMat = new THREE.MeshStandardMaterial({ color: 0xd9a05b, roughness: 0.7 });
    for (const cOff of [0.0, 0.016]) {
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.002, 0.22, 6), chopMat);
      stick.rotation.z = Math.PI / 2;
      stick.position.set(0.0, 0.006, 0.15 + cOff);
      bowlGroup.add(stick);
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

  addRamenBowl(tx, tz - 0.22); // Ren's bowl
  addRamenBowl(tx, tz + 0.22); // Yuki's bowl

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

  const charControllers = [];

  function setupSeatedCharacter(gltf, targetHeight, stoolPos, rotY, mode) {
    const root = gltf.scene;
    normalizeAndPlace(root, targetHeight, [stoolPos[0], 0.0, stoolPos[2]], rotY, true);
    // Shift root down so hips/pelvis sit flush on stool seatTopY = 0.48
    root.position.y -= targetHeight * 0.18;
    scene.add(root);

    const tracked = [
      'Spine', 'Spine01', 'Spine02', 'Head',
      'LeftShoulder', 'LeftArm', 'LeftForeArm',
      'RightShoulder', 'RightArm', 'RightForeArm',
      'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg',
    ];
    const bones = {};
    const restQuat = {};
    root.traverse((o) => {
      if (o.isBone && tracked.includes(o.name)) {
        bones[o.name] = o;
        restQuat[o.name] = o.quaternion.clone();
      }
    });

    const tmpE = new THREE.Euler();
    const tmpQ = new THREE.Quaternion();
    function applyDeltaEuler(name, rx, ry, rz) {
      const b = bones[name];
      const rq = restQuat[name];
      if (!b || !rq) return;
      tmpQ.setFromEuler(tmpE.set(rx, ry, rz));
      b.quaternion.copy(rq).multiply(tmpQ);
    }

    const qUpL = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI * 0.52, 0.08, 0.05));
    const qUpR = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI * 0.52, -0.08, -0.05));
    const qLow = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI * 0.48, 0, 0));

    const updateAt = (t, beatInfo) => {
      const { t2, t3, t4 } = beatInfo;
      const breath = Math.sin(t * 1.4);

      // Seated legs (fixed smoothly on stools)
      if (bones.LeftUpLeg) bones.LeftUpLeg.quaternion.copy(qUpL);
      if (bones.RightUpLeg) bones.RightUpLeg.quaternion.copy(qUpR);
      if (bones.LeftLeg) bones.LeftLeg.quaternion.copy(qLow);
      if (bones.RightLeg) bones.RightLeg.quaternion.copy(qLow);

      // Smooth speaking envelope (0..1) with 0.6s smoothstep fade
      let speakEnv = 0.0;
      if (mode === 'Yuki') {
        if (t < t2) speakEnv = 1.0 - smoothstep(t2 - 0.6, t2, t);
        else if (t >= t3 && t < t4) speakEnv = smoothstep(t3, t3 + 0.6, t) * (1.0 - smoothstep(t4 - 0.6, t4, t));
      } else if (mode === 'Ren') {
        if (t >= t2 && t < t3) speakEnv = smoothstep(t2, t2 + 0.6, t) * (1.0 - smoothstep(t3 - 0.6, t3, t));
      }

      // Relaxed seated arms (lowered from T-pose down beside torso, elbows softly bent toward lap)
      const armGest = speakEnv * 0.08 * Math.sin(t * 1.5);
      applyDeltaEuler('LeftShoulder', 0.0, 0.0, breath * 0.012);
      applyDeltaEuler('RightShoulder', 0.0, 0.0, -breath * 0.012);
      applyDeltaEuler('LeftArm', 0.22 + armGest * 0.5, 0.0, -1.05);
      applyDeltaEuler('RightArm', 0.22 - armGest * 0.5, 0.0, 1.05);
      applyDeltaEuler('LeftForeArm', 0.55 + armGest, 0.0, 0.0);
      applyDeltaEuler('RightForeArm', 0.55 + armGest, 0.0, 0.0);

      // Calm, slow upper-body & head acting per beat (100% pure-rig continuous math)
      if (mode === 'Yuki') {
        const w1 = 1.0 - smoothstep(t2 - 0.6, t2, t);
        const w2 = smoothstep(t2 - 0.6, t2, t) * (1.0 - smoothstep(t3 - 0.6, t3, t));
        const w3 = smoothstep(t3 - 0.6, t3, t) * (1.0 - smoothstep(t4 - 0.6, t4, t));

        const spinePitch = w1 * 0.04 - w2 * 0.03 + w3 * 0.03 + breath * 0.015;
        applyDeltaEuler('Spine01', spinePitch, 0.0, 0.0);
        applyDeltaEuler('Spine02', breath * 0.01, 0.0, 0.0);

        const headRx = w1 * (0.03 * Math.sin(t * 1.7)) - w3 * 0.04;
        const headRy = w3 * (0.09 * Math.sin((t - t3) * 2.2));
        const headRz = w1 * (0.05 * Math.sin(t * 1.0)) - w2 * 0.05 + (1 - w1 - w2 - w3) * 0.04;
        applyDeltaEuler('Head', headRx, headRy, headRz);
      } else if (mode === 'Ren') {
        const w1 = 1.0 - smoothstep(t2 - 0.6, t2, t);
        const w2 = smoothstep(t2 - 0.6, t2, t) * (1.0 - smoothstep(t3 - 0.6, t3, t));
        const w3 = smoothstep(t3 - 0.6, t3, t) * (1.0 - smoothstep(t4 - 0.6, t4, t));
        const w4 = smoothstep(t4 - 0.6, t4, t);

        const spinePitch = -w1 * 0.04 + w2 * 0.02 - w3 * 0.05 - w4 * 0.05 + breath * 0.015;
        applyDeltaEuler('Spine01', spinePitch, 0.0, 0.0);
        applyDeltaEuler('Spine02', breath * 0.01, 0.0, 0.0);

        const turn = smoothstep(t4, t4 + 1.1, t);
        const headRx = w1 * (0.025 * Math.sin(t * 1.1)) - turn * 0.04;
        const headRy = w2 * (0.05 * Math.sin((t - t2) * 1.3)) + turn * 0.34;
        applyDeltaEuler('Head', headRx, headRy, 0.0);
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

  const ready = Promise.all([glbPromises, safeTextures]).then(() => {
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
      ctrl.updateAt(time, beatInfo);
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
