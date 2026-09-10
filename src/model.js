import * as THREE from 'three';
import { createPrintTextures, createSurfaceTextures } from './textures.js';

const W = 5.65;
const D = 2.48;
const FRONT = 6.35;
const BACK = 7.03;
const THICKNESS = .065;

function mesh(geometry, material, parent, position, name) {
  const item = new THREE.Mesh(geometry, material);
  item.position.set(...position);
  item.name = name;
  item.castShadow = true;
  item.receiveShadow = true;
  parent.add(item);
  return item;
}

function box(parent, size, position, material, name) {
  return mesh(new THREE.BoxGeometry(...size), material, parent, position, name);
}

function sideGeometry(points) {
  const shape = new THREE.Shape();
  points.forEach(([x, y], i) => i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y));
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: THICKNESS, bevelEnabled: false, steps: 1 });
  const uv = geometry.attributes.uv;
  const pos = geometry.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) + D / 2) / D, pos.getY(i) / BACK);
  return geometry;
}

function makeCollar(pack, material) {
  const shape = new THREE.Shape();
  shape.moveTo(-2.70, 5.93);
  shape.lineTo(2.70, 5.93);
  shape.lineTo(2.70, 8.17);
  shape.lineTo(2.35, 8.17);
  shape.quadraticCurveTo(2.17, 8.17, 2.14, 7.92);
  shape.lineTo(2.06, 7.32);
  shape.quadraticCurveTo(2.02, 7.04, 1.77, 7.04);
  shape.lineTo(-1.77, 7.04);
  shape.quadraticCurveTo(-2.02, 7.04, -2.06, 7.32);
  shape.lineTo(-2.14, 7.92);
  shape.quadraticCurveTo(-2.17, 8.17, -2.35, 8.17);
  shape.lineTo(-2.70, 8.17);
  shape.closePath();
  mesh(new THREE.ExtrudeGeometry(shape, { depth: .045, bevelEnabled: true, bevelSize: .008, bevelThickness: .008, bevelSegments: 1, steps: 1 }), material, pack, [0, 0, D / 2 - .14], 'Внутренний вкладыш');
  box(pack, [.045, 2.18, D - .20], [-2.68, 7.06, 0], material, 'Левый край вкладыша');
  box(pack, [.045, 2.18, D - .20], [2.68, 7.06, 0], material, 'Правый край вкладыша');
}

function makeFoil(pack, material) {
  const geometry = new THREE.PlaneGeometry(5.16, 2.24, 32, 14);
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setZ(i, Math.sin(x * 18 + y * 15) * .015 + Math.sin(x * 37 - y * 22) * .008);
    if (y > 1) pos.setY(i, y + Math.sin(x * 27) * .055);
  }
  geometry.computeVertexNormals();
  mesh(geometry, material, pack, [0, 6.95, -1.10], 'Фольга за сигаретами');
  box(pack, [.025, 1.88, 2.1], [-2.60, 7, -.02], material, 'Фольга слева');
  box(pack, [.025, 1.88, 2.1], [2.60, 7, -.02], material, 'Фольга справа');
  box(pack, [5.16, 1.04, .026], [0, 6.48, 1.045], material, 'Передний край фольги');
}

function makeCigarettes(pack, surfaces) {
  const points = [];
  for (let row = 0; row < 3; row++) {
    const count = row === 1 ? 6 : 7;
    for (let i = 0; i < count; i++) {
      let lift = 0;
      if (row === 0 && i === 2) lift = .95;
      if (row === 0 && i === 3) lift = 1.52;
      if (row === 0 && i === 4) lift = 2.15;
      points.push({ x: (i - (count - 1) / 2) * .725, z: .71 - row * .71, lift });
    }
  }
  const radius = .338;
  const parts = [
    { name: 'Табачная бумага', h: 5.95, y: 3.19, mat: new THREE.MeshStandardMaterial({ map: surfaces.tobacco, roughness: .96 }) },
    { name: 'Светлые фильтры', h: 1.97, y: 7.15, mat: new THREE.MeshStandardMaterial({ map: surfaces.filter, roughness: .88 }) },
    { name: 'Золотые кольца', h: .29, y: 6.25, mat: new THREE.MeshStandardMaterial({ map: surfaces.gold, roughness: .3, metalness: .78 }) },
  ];
  const matrix = new THREE.Matrix4();
  for (const part of parts) {
    const r = part.name === 'Золотые кольца' ? radius + .005 : radius;
    const cig = new THREE.InstancedMesh(new THREE.CylinderGeometry(r, r, part.h, 32, 1, true), part.mat, points.length);
    cig.name = part.name;
    cig.castShadow = true;
    cig.receiveShadow = true;
    points.forEach((point, i) => {
      matrix.makeTranslation(point.x, part.y + point.lift, point.z);
      cig.setMatrixAt(i, matrix);
    });
    pack.add(cig);
  }
  const tips = new THREE.InstancedMesh(new THREE.CylinderGeometry(radius - .006, radius - .006, .015, 32), new THREE.MeshStandardMaterial({ map: surfaces.tip, roughness: 1, bumpMap: surfaces.paper, bumpScale: .009 }), points.length);
  tips.name = 'Торцы фильтров';
  tips.receiveShadow = true;
  points.forEach((point, i) => {
    matrix.makeTranslation(point.x, 8.137 + point.lift, point.z);
    tips.setMatrixAt(i, matrix);
  });
  pack.add(tips);
}

function makeLid(pack, materials) {
  const lid = new THREE.Group();
  lid.name = 'Открытая крышка';
  lid.position.set(0, BACK, -D / 2);
  const top = 1.67;
  const slope = FRONT - BACK;
  box(lid, [W, top - slope, THICKNESS], [0, (top + slope) / 2, D], [materials.edge, materials.edge, materials.edge, materials.edge, materials.lid, materials.inner], 'Лицевая сторона крышки');
  box(lid, [W, top, THICKNESS], [0, top / 2, 0], [materials.edge, materials.edge, materials.edge, materials.edge, materials.inner, materials.lid], 'Задняя сторона крышки');
  box(lid, [W, THICKNESS, D], [0, top, D / 2], [materials.edge, materials.edge, materials.lid, materials.inner, materials.edge, materials.edge], 'Верх крышки');
  const side = sideGeometry([[0, 0], [D, slope], [D, top], [0, top]]);
  for (const x of [-W / 2 + THICKNESS, W / 2]) {
    const item = mesh(side, materials.edge, lid, [x, 0, 0], 'Боковина крышки');
    item.rotation.y = -Math.PI / 2;
  }
  lid.rotation.x = -THREE.MathUtils.degToRad(106);
  pack.add(lid);
  box(pack, [W - .14, .05, .06], [0, BACK - .01, -D / 2], materials.edge, 'Сгиб крышки');
}

export function createPack() {
  const print = createPrintTextures();
  const surfaces = createSurfaceTextures();
  const pack = new THREE.Group();
  pack.name = 'Chapman Red';
  const printed = map => new THREE.MeshStandardMaterial({ map, roughness: .76, bumpMap: surfaces.paper, bumpScale: .0005 });
  const materials = {
    edge: new THREE.MeshStandardMaterial({ color: '#d2c8ab', roughness: .97, bumpMap: surfaces.paper, bumpScale: .002 }),
    collar: new THREE.MeshStandardMaterial({ color: '#f0ecda', roughness: .88, bumpMap: surfaces.paper, bumpScale: .001 }),
    foil: new THREE.MeshStandardMaterial({ color: '#c9c3af', metalness: .84, roughness: .44, bumpMap: surfaces.foil, bumpScale: .025, side: THREE.DoubleSide }),
    front: printed(print.front), back: printed(print.back), side: printed(print.side), lid: printed(print.lid), inner: printed(print.inner),
  };
  box(pack, [W, FRONT, THICKNESS], [0, FRONT / 2, D / 2], [materials.edge, materials.edge, materials.edge, materials.edge, materials.front, materials.edge], 'Лицевая сторона пачки');
  box(pack, [W, BACK, THICKNESS], [0, BACK / 2, -D / 2], [materials.edge, materials.edge, materials.edge, materials.edge, materials.edge, materials.back], 'Задняя сторона пачки');
  box(pack, [W, THICKNESS, D], [0, THICKNESS / 2, 0], materials.edge, 'Дно пачки');
  const side = sideGeometry([[-D / 2, 0], [D / 2, 0], [D / 2, FRONT], [-D / 2, BACK]]);
  for (const x of [-W / 2 + THICKNESS, W / 2]) {
    const item = mesh(side, [materials.side, materials.edge], pack, [x, 0, 0], 'Боковая сторона пачки');
    item.rotation.y = -Math.PI / 2;
  }
  makeCollar(pack, materials.collar);
  makeFoil(pack, materials.foil);
  makeCigarettes(pack, surfaces);
  makeLid(pack, materials);
  pack.userData.textures = [...Object.values(print), ...Object.values(surfaces)];
  return pack;
}
