import * as THREE from "three";
import { getCarbonTexture, getLeatherBumpTexture } from "./textures";

export interface VehicleAnchors {
  width: number;
  height: number;
  length: number;
  roofY: number;
  roofHalfWidth: number;
  roofZFront: number;
  roofZRear: number;
  sillY: number;
  sillHalfWidth: number;
  wheelFrontZ: number;
  wheelRearZ: number;
  wheelTrackHalfX: number;
  wheelRadius: number;
  rearDeckY: number;
  rearDeckZ: number;
}

/** Measure exact vehicle anchor bounds directly from loaded GLTF meshes. */
export function computeVehicleAnchors(root: THREE.Object3D): VehicleAnchors {
  root.updateMatrixWorld(true);
  const fullBox = new THREE.Box3();
  const v = new THREE.Vector3();

  let wheelFrontZ = 1.42;
  let wheelRearZ = -1.42;
  let wheelTrackHalfX = 0.84;
  let wheelRadius = 0.36;
  const wheelCenters: THREE.Vector3[] = [];
  const wheelSizes: THREE.Vector3[] = [];

  root.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (!m.isMesh || !m.geometry) return;
    const pos = m.geometry.attributes.position;
    if (!pos) return;
    const step = Math.max(1, Math.floor(pos.count / 120));
    const meshBox = new THREE.Box3();
    for (let i = 0; i < pos.count; i += step) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      fullBox.expandByPoint(v);
      meshBox.expandByPoint(v);
    }
    const nameKey = `${m.name} ${(m.parent?.name || "")} ${((m.material as THREE.Material)?.name || "")}`.toLowerCase();
    if (/(wheel|rim|tire|tyre)/.test(nameKey)) {
      const sz = meshBox.getSize(new THREE.Vector3());
      const ctr = meshBox.getCenter(new THREE.Vector3());
      if (sz.y > 0.28 && sz.y < 1.1 && Math.abs(ctr.x) > 0.45 && sz.z < 1.3) {
        wheelCenters.push(ctr);
        wheelSizes.push(sz);
      }
    }
  });

  if (wheelCenters.length >= 2) {
    wheelFrontZ = Math.max(...wheelCenters.map((c) => c.z));
    wheelRearZ = Math.min(...wheelCenters.map((c) => c.z));
    wheelTrackHalfX = wheelCenters.reduce((a, c) => a + Math.abs(c.x), 0) / wheelCenters.length;
    wheelRadius = wheelSizes.reduce((a, s) => a + Math.max(s.y, s.z), 0) / (2 * wheelSizes.length);
  }

  const size = fullBox.getSize(new THREE.Vector3());
  const height = Math.max(1.05, size.y);
  const width = Math.max(1.75, size.x);
  const length = Math.max(4.1, size.z);
  const isSuv = height > 1.48;

  return {
    width,
    height,
    length,
    roofY: fullBox.max.y,
    roofHalfWidth: width * (isSuv ? 0.36 : 0.30),
    roofZFront: isSuv ? 0.42 : 0.15,
    roofZRear: isSuv ? -1.45 : -1.05,
    sillY: Math.max(0.14, wheelRadius * 0.42),
    sillHalfWidth: Math.max(wheelTrackHalfX * 0.94, width * 0.44),
    wheelFrontZ,
    wheelRearZ,
    wheelTrackHalfX,
    wheelRadius,
    rearDeckY: height * (isSuv ? 0.93 : 0.72),
    rearDeckZ: fullBox.min.z + (isSuv ? 0.24 : 0.28),
  };
}

function makeWingProfileShape(chord: number, thickness: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-chord / 2, 0);
  s.bezierCurveTo(-chord * 0.25, thickness, chord * 0.15, thickness * 0.85, chord / 2, 0.003);
  s.bezierCurveTo(chord * 0.15, -thickness * 0.35, -chord * 0.25, -thickness * 0.35, -chord / 2, 0);
  return s;
}

function makeRunningBoardShape(width: number, thickness: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(width - 0.015, 0);
  s.quadraticCurveTo(width, thickness * 0.4, width - 0.012, thickness);
  s.lineTo(0.01, thickness);
  s.lineTo(0, 0);
  return s;
}

function createExtrudedGeometry(shape: THREE.Shape, length: number, bevel = 0.008): THREE.ExtrudeGeometry {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 14,
  });
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

/** Build sculpted PBR 3D accessories fitted to the specific loaded vehicle anchors. */
export function buildSculptedAccessoryGroup(anchors: VehicleAnchors): THREE.Group {
  const group = new THREE.Group();
  group.name = "motreva_accessories_group";

  const anodizedAlu = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#262930"),
    metalness: 0.88,
    roughness: 0.24,
    clearcoat: 0.4,
    envMapIntensity: 1.5,
  });
  const satinBronze = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#a88450"),
    metalness: 0.86,
    roughness: 0.28,
    envMapIntensity: 1.4,
  });
  const carbonMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#1f2126"),
    metalness: 0.32,
    roughness: 0.26,
    clearcoat: 0.85,
    map: getCarbonTexture(),
    envMapIntensity: 1.4,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#141518"),
    metalness: 0.04,
    roughness: 0.84,
    bumpMap: getLeatherBumpTexture(),
    bumpScale: 0.004,
  });
  const glossBoxShell = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#16181d"),
    metalness: 0.42,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.8,
  });

  // 1. Modular Aerodynamic Roof Rack (wing crossbars + clamp towers)
  const rack = new THREE.Group();
  rack.name = "accessory_roof_rack";
  const barSpan = anchors.roofHalfWidth * 1.92;
  const wingGeo = createExtrudedGeometry(makeWingProfileShape(0.085, 0.024), barSpan, 0.005);
  wingGeo.rotateY(Math.PI / 2);

  const towerShape = new THREE.Shape();
  towerShape.moveTo(-0.04, 0);
  towerShape.lineTo(0.04, 0);
  towerShape.lineTo(0.025, 0.055);
  towerShape.lineTo(-0.025, 0.055);
  towerShape.closePath();
  const towerGeo = createExtrudedGeometry(towerShape, 0.04, 0.004);
  towerGeo.rotateY(Math.PI / 2);

  const barZs = [
    anchors.roofZFront * 0.55 + anchors.roofZRear * 0.15,
    anchors.roofZRear * 0.72,
  ];
  const barTopY = anchors.roofY + 0.045;
  for (const bz of barZs) {
    const bar = new THREE.Mesh(wingGeo, anodizedAlu);
    bar.position.set(0, barTopY, bz);
    bar.castShadow = true;
    rack.add(bar);

    for (const sx of [-1, 1]) {
      const foot = new THREE.Mesh(towerGeo, rubberMat);
      foot.position.set(sx * anchors.roofHalfWidth * 0.86, anchors.roofY + 0.018, bz);
      foot.castShadow = true;
      rack.add(foot);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.016, 0.068), satinBronze);
      cap.position.set(sx * anchors.roofHalfWidth * 0.86, barTopY + 0.006, bz);
      rack.add(cap);
    }
  }
  rack.visible = false;
  group.add(rack);

  // 2. Sculpted Aerodynamic Touring Cargo Box (tapered multi-section shell)
  const boxGroup = new THREE.Group();
  boxGroup.name = "accessory_roof_box";
  const boxLen = Math.min(1.68, (anchors.roofZFront - anchors.roofZRear) * 0.86 + 0.45);
  const boxSideProfile = new THREE.Shape();
  boxSideProfile.moveTo(-boxLen * 0.50, 0.0);
  boxSideProfile.bezierCurveTo(-boxLen * 0.46, 0.16, -boxLen * 0.25, 0.26, 0.08, 0.27);
  boxSideProfile.bezierCurveTo(boxLen * 0.34, 0.26, boxLen * 0.49, 0.12, boxLen * 0.50, 0.01);
  boxSideProfile.lineTo(boxLen * 0.44, -0.02);
  boxSideProfile.lineTo(-boxLen * 0.45, -0.02);
  boxSideProfile.closePath();

  const shellGeo = createExtrudedGeometry(boxSideProfile, anchors.roofHalfWidth * 1.12, 0.025);
  shellGeo.rotateY(-Math.PI / 2); // length along +Z front
  const shellMesh = new THREE.Mesh(shellGeo, glossBoxShell);
  shellMesh.position.set(0, barTopY + 0.145, (barZs[0] + barZs[1]) * 0.5);
  shellMesh.castShadow = true;
  boxGroup.add(shellMesh);

  // Lower diffuser base pan + champagne badge trim strip
  const panGeo = new THREE.BoxGeometry(anchors.roofHalfWidth * 1.06, 0.04, boxLen * 0.88);
  const panMesh = new THREE.Mesh(panGeo, carbonMat);
  panMesh.position.set(0, barTopY + 0.02, (barZs[0] + barZs[1]) * 0.5);
  boxGroup.add(panMesh);

  for (const sx of [-1, 1]) {
    const latch = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.016, boxLen * 0.52), satinBronze);
    latch.position.set(sx * anchors.roofHalfWidth * 0.58, barTopY + 0.075, (barZs[0] + barZs[1]) * 0.5);
    boxGroup.add(latch);
  }
  boxGroup.visible = false;
  group.add(boxGroup);

  // 3. Brushed Alloy & Rubber Side Steps (flush rocker sill mount)
  const stepsGroup = new THREE.Group();
  stepsGroup.name = "accessory_side_steps";
  const stepSpan = Math.max(1.35, Math.abs(anchors.wheelFrontZ - anchors.wheelRearZ) - anchors.wheelRadius * 2.18);
  const stepMidZ = (anchors.wheelFrontZ + anchors.wheelRearZ) * 0.5;
  const boardGeo = createExtrudedGeometry(makeRunningBoardShape(0.115, 0.032), stepSpan, 0.005);

  for (const sx of [-1, 1]) {
    const board = new THREE.Mesh(boardGeo, anodizedAlu);
    const xPos = sx * (anchors.sillHalfWidth + 0.035);
    board.position.set(xPos, anchors.sillY, stepMidZ);
    if (sx < 0) board.rotation.y = Math.PI;
    board.castShadow = true;
    stepsGroup.add(board);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.008, stepSpan * 0.90), rubberMat);
    grip.position.set(xPos, anchors.sillY + 0.018, stepMidZ);
    stepsGroup.add(grip);

    const edgeTrim = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.014, stepSpan * 0.96), satinBronze);
    edgeTrim.position.set(sx * (anchors.sillHalfWidth + 0.095), anchors.sillY, stepMidZ);
    stepsGroup.add(edgeTrim);
  }
  stepsGroup.visible = false;
  group.add(stepsGroup);

  // 4. Contoured Elastomer Wheel-Arch Mud Flaps (flush behind all 4 tyres)
  const flapsGroup = new THREE.Group();
  flapsGroup.name = "accessory_mud_flaps";
  const flapGeo = new THREE.BoxGeometry(0.24, 0.16, 0.018);
  const flapBracketGeo = new THREE.BoxGeometry(0.245, 0.025, 0.022);
  const axleZs = [anchors.wheelFrontZ, anchors.wheelRearZ];
  for (const az of axleZs) {
    for (const sx of [-1, 1]) {
      const fx = sx * anchors.wheelTrackHalfX;
      const fz = az - anchors.wheelRadius * 0.92;
      const fy = Math.max(0.09, anchors.wheelRadius * 0.24);
      const flap = new THREE.Mesh(flapGeo, rubberMat);
      flap.position.set(fx, fy, fz);
      flap.rotation.x = 0.14;
      flap.castShadow = true;
      flapsGroup.add(flap);

      const trim = new THREE.Mesh(flapBracketGeo, anodizedAlu);
      trim.position.set(fx, fy + 0.072, fz + 0.01);
      flapsGroup.add(trim);
    }
  }
  flapsGroup.visible = false;
  group.add(flapsGroup);

  return group;
}
