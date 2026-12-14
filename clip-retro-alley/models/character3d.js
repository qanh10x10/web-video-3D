import * as THREE from 'three';

export function createCharacter(opts = {}) {
  const group = new THREE.Group();
  let shirtColor = opts.shirtColor || '#e8b04b';
  let skinColor = opts.skinColor || '#f0c29c';

  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = 128;
  faceCanvas.height = 128;
  const ctx = faceCanvas.getContext('2d');
  const faceTex = new THREE.CanvasTexture(faceCanvas);
  faceTex.minFilter = THREE.NearestFilter;
  faceTex.magFilter = THREE.NearestFilter;

  function drawFace(expr = 'neutral', mouthOpen = 0.0, blink = false, hasGlasses = false, tongueOut = false) {
    ctx.fillStyle = skinColor;
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#1d1e2b';
    if (blink) {
      ctx.fillRect(36, 52, 16, 4);
      ctx.fillRect(76, 52, 16, 4);
    } else {
      ctx.fillRect(40, 46, 10, 14);
      ctx.fillRect(78, 46, 10, 14);
    }
    if (expr === 'angry') {
      ctx.fillRect(36, 38, 16, 4);
      ctx.fillRect(76, 38, 16, 4);
    }
    if (hasGlasses) {
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      ctx.strokeRect(34, 42, 22, 20);
      ctx.strokeRect(72, 42, 22, 20);
    }
    const open = tongueOut ? Math.max(0.65, mouthOpen) : mouthOpen;
    const mh = Math.max(4, Math.round(4 + open * 14));
    ctx.fillStyle = '#5c1f28';
    ctx.fillRect(52, 82 - Math.floor(mh / 2), 24, mh);
    if (tongueOut) {
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(56, 84, 16, 8);
    }
    faceTex.needsUpdate = true;
  }

  const bodyMat = new THREE.MeshLambertMaterial({ color: shirtColor, flatShading: true });
  const skinMat = new THREE.MeshLambertMaterial({ color: skinColor, flatShading: true });
  const faceMat = new THREE.MeshLambertMaterial({ map: faceTex, flatShading: true });
  const legMat = new THREE.MeshLambertMaterial({ color: 0x2a2f45, flatShading: true });

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.72, 6), bodyMat);
  torso.position.y = 1.05;
  group.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), faceMat);
  head.position.y = 1.68;
  head.rotation.y = -Math.PI / 2;
  group.add(head);

  function makeLimb(r, h, px, py, oy, mat) {
    const p = new THREE.Group();
    p.position.set(px, py, 0);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.85, h, 5), mat);
    m.position.y = oy;
    p.add(m);
    group.add(p);
    return p;
  }
  const armL = makeLimb(0.06, 0.55, -0.38, 1.32, -0.24, bodyMat);
  const armR = makeLimb(0.06, 0.55, 0.38, 1.32, -0.24, bodyMat);
  const legL = makeLimb(0.08, 0.65, -0.14, 0.68, -0.32, legMat);
  const legR = makeLimb(0.08, 0.65, 0.14, 0.68, -0.32, legMat);

  drawFace('happy', 0.2, false, Boolean(opts.hasGlasses), Boolean(opts.tongueOut));

  function setPose(pose = 'idle', t = 0) {
    armL.rotation.set(0, 0, 0);
    armR.rotation.set(0, 0, 0);
    legL.rotation.set(0, 0, 0);
    legR.rotation.set(0, 0, 0);
    torso.position.y = 1.05;
    head.position.y = 1.68;
    if (pose === 'talk') {
      armL.rotation.x = Math.sin(t * 5) * 0.35 - 0.3;
      armR.rotation.x = Math.cos(t * 5) * 0.35 - 0.3;
    } else if (pose === 'wave') {
      armR.rotation.z = -2.3 + Math.sin(t * 7) * 0.35;
    } else if (pose === 'point') {
      armR.rotation.x = -1.45;
    } else if (pose === 'celebrate') {
      armL.rotation.z = 2.5 + Math.sin(t * 8) * 0.2;
      armR.rotation.z = -2.5 - Math.sin(t * 8) * 0.2;
      torso.position.y = 1.05 + Math.abs(Math.sin(t * 5)) * 0.14;
      head.position.y = 1.68 + Math.abs(Math.sin(t * 5)) * 0.14;
    } else if (pose === 'sit') {
      legL.rotation.x = -1.45;
      legR.rotation.x = -1.45;
      torso.position.y = 0.85;
      head.position.y = 1.48;
    }
  }

  function updateStyle(next = {}) {
    if (next.shirtColor) { shirtColor = next.shirtColor; bodyMat.color.set(shirtColor); }
    if (next.skinColor) { skinColor = next.skinColor; skinMat.color.set(skinColor); }
  }

  return { group, head, torso, armL, armR, legL, legR, drawFace, setPose, updateStyle };
}
