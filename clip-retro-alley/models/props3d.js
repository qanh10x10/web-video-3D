import * as THREE from 'three';

export function createChair(x = 0, z = 0, color = '#64748b') {
  const chair = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.6 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 0.7), mat);
  seat.position.y = 0.5;
  seat.castShadow = true;
  seat.receiveShadow = true;
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.65, 0.08), mat);
  back.position.set(0, 0.85, -0.31);
  chair.add(seat, back);
  chair.position.set(x, 0, z);
  return chair;
}

export function createBaseplate() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#4ade80';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#22c55e';
  for (let x = 16; x < 128; x += 32) {
    for (let y = 16; y < 128; y += 32) {
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(12, 12);
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(24, 0.4, 24),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 })
  );
  floor.position.y = -0.2;
  floor.receiveShadow = true;
  return floor;
}

export function createProp(spec = {}) {
  const kind = spec.kind || 'crate';
  const color = spec.color || '#d97706';
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.55 });

  if (kind === 'chair') {
    return createChair(0, 0, color);
  }
  if (kind === 'signboard') {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 2.2, 10),
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.5 })
    );
    pole.position.y = 1.1;
    pole.castShadow = true;
    const c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 14;
    ctx.strokeRect(10, 10, 492, 236);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 46px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((spec.text || 'CLIP STUDIO').slice(0, 20), 256, 128);
    const tex = new THREE.CanvasTexture(c);
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.95, 0.14),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 })
    );
    board.position.y = 2.05;
    board.castShadow = true;
    group.add(pole, board);
    return group;
  }
  if (kind === 'tree') {
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.18, 0.9, 8),
      new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.8 })
    );
    trunk.position.y = 0.45;
    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.6, 8), mat);
    crown.position.y = 1.5;
    trunk.castShadow = crown.castShadow = true;
    group.add(trunk, crown);
    return group;
  }
  if (kind === 'desk') {
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.09, 0.9), mat);
    top.position.y = 0.78;
    top.castShadow = top.receiveShadow = true;
    group.add(top);
    for (const [lx, lz] of [[-0.7, -0.36], [0.7, -0.36], [-0.7, 0.36], [0.7, 0.36]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.76, 0.08), mat);
      leg.position.set(lx, 0.38, lz);
      leg.castShadow = true;
      group.add(leg);
    }
    return group;
  }
  if (kind === 'flag') {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 8), new THREE.MeshStandardMaterial({ color: '#cbd5e1' }));
    pole.position.y = 1.2;
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.04), mat);
    cloth.position.set(0.45, 2.05, 0);
    pole.castShadow = cloth.castShadow = true;
    group.add(pole, cloth);
    return group;
  }
  if (kind === 'car') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.65, 3.2), mat);
    body.position.y = 0.55;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.55, 1.6), new THREE.MeshStandardMaterial({ color: '#e2e8f0' }));
    cabin.position.set(0, 1.1, -0.1);
    body.castShadow = cabin.castShadow = true;
    group.add(body, cabin);
    return group;
  }
  if (kind === 'platform') {
    const plat = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.3, 3.0), mat);
    plat.position.y = 0.15;
    plat.receiveShadow = true;
    group.add(plat);
    return group;
  }
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), mat);
  box.position.y = 0.45;
  box.castShadow = box.receiveShadow = true;
  group.add(box);
  return group;
}
