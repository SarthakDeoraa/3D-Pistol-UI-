import * as THREE from 'three';
import {
  createPistolMaterials,
  createSoftRadialTexture,
  createContactShadowTexture,
} from './materials.js';

/**
 * Helper: builds an extruded geometry centered along Z with crisp smooth normals.
 */
function extrudeCentered(shape, depth, bevelSize = 0.008, bevelThickness = 0.008, bevelSegments = 4) {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevelSize > 0 && bevelThickness > 0,
    bevelSize,
    bevelThickness,
    bevelSegments,
    curveSegments: 28,
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/**
 * True 3D helical curve for photorealistic wound stainless recoil spring.
 */
class HelixCurve extends THREE.Curve {
  constructor(radius = 0.031, length = 0.68, turns = 15.5) {
    super();
    this.radius = radius;
    this.length = length;
    this.turns = turns;
  }
  getPoint(t, optionalTarget = new THREE.Vector3()) {
    const angle = t * Math.PI * 2 * this.turns;
    const x = t * this.length;
    const y = Math.cos(angle) * this.radius;
    const z = Math.sin(angle) * this.radius;
    return optionalTarget.set(x, y, z);
  }
}

/**
 * Builds a precision 6-lobe Torx countersunk industrial fastener (Ref 1 / Ref 2 hardware).
 */
function createTorxFastener(mats, radius = 0.017, depth = 0.009) {
  const group = new THREE.Group();

  const flange = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius * 0.72, depth, 24),
    mats.machinedSteel
  );
  group.add(flange);

  const innerRim = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.74, radius * 0.74, depth + 0.0012, 20),
    mats.controlsSteel
  );
  group.add(innerRim);

  const star = new THREE.Shape();
  const lobes = 6;
  const rOut = radius * 0.54;
  const rIn = radius * 0.31;
  for (let i = 0; i < lobes * 2; i++) {
    const a = (i / (lobes * 2)) * Math.PI * 2;
    const r = i % 2 === 0 ? rOut : rIn;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) star.moveTo(x, y);
    else star.lineTo(x, y);
  }
  star.closePath();

  const starGeo = new THREE.ExtrudeGeometry(star, { depth: 0.003, bevelEnabled: false });
  starGeo.rotateX(-Math.PI / 2);
  starGeo.translate(0, depth * 0.34, 0);
  const starMesh = new THREE.Mesh(starGeo, mats.cavityDark);
  group.add(starMesh);

  return group;
}

/**
 * Builds a recessed precision machined frame cross-pin with outer chamfer & hollow roll core.
 */
function createMachinedPin(mats, radius = 0.0155, width = 0.242) {
  const g = new THREE.Group();
  const outer = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, width, 20),
    mats.machinedSteel
  );
  outer.rotation.x = Math.PI / 2;
  g.add(outer);

  const ring = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.76, radius * 0.76, width + 0.0015, 18),
    mats.controlsSteel
  );
  ring.rotation.x = Math.PI / 2;
  g.add(ring);

  const core = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.48, radius * 0.48, width + 0.003, 14),
    mats.cavityDark
  );
  core.rotation.x = Math.PI / 2;
  g.add(core);
  return g;
}

/**
 * Builds an ultra-detailed 9×19mm Parabellum cartridge (optional copper FMJ projectile),
 * including extractor groove, recessed primer pocket, firing-pin dimple, and blackened mouth.
 */
export function createNineMmCartridge(mats, includeProjectile = true) {
  const group = new THREE.Group();

  const casePoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.044, 0.0),
    new THREE.Vector2(0.0485, 0.004),
    new THREE.Vector2(0.049, 0.013),
    new THREE.Vector2(0.041, 0.018),
    new THREE.Vector2(0.040, 0.029),
    new THREE.Vector2(0.049, 0.036),
    new THREE.Vector2(0.0472, 0.194),
    new THREE.Vector2(0.0428, 0.194),
    new THREE.Vector2(0.0415, 0.125),
    new THREE.Vector2(0.0, 0.125),
  ];
  const caseGeo = new THREE.LatheGeometry(casePoints, 36);
  caseGeo.rotateZ(-Math.PI / 2);
  caseGeo.computeVertexNormals();
  const caseMesh = new THREE.Mesh(caseGeo, mats.brass);
  caseMesh.castShadow = true;
  group.add(caseMesh);

  if (!includeProjectile) {
    const innerMouth = new THREE.Mesh(
      new THREE.CylinderGeometry(0.041, 0.038, 0.068, 24),
      mats.cavityDark
    );
    innerMouth.rotation.z = Math.PI / 2;
    innerMouth.position.x = 0.158;
    group.add(innerMouth);
  }

  const primerRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.021, 0.021, 0.0035, 22),
    mats.machinedSteel
  );
  primerRing.rotation.z = Math.PI / 2;
  primerRing.position.x = -0.0005;
  group.add(primerRing);

  if (!includeProjectile) {
    const dimple = new THREE.Mesh(
      new THREE.SphereGeometry(0.0075, 12, 10),
      mats.cavityDark
    );
    dimple.scale.set(0.45, 1, 1);
    dimple.position.x = -0.0018;
    group.add(dimple);
  }

  if (includeProjectile) {
    const bulletPoints = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.0448, 0.0),
      new THREE.Vector2(0.0448, 0.038),
      new THREE.Vector2(0.0415, 0.075),
      new THREE.Vector2(0.0315, 0.108),
      new THREE.Vector2(0.017, 0.130),
      new THREE.Vector2(0.005, 0.140),
      new THREE.Vector2(0.0, 0.143),
    ];
    const bulletGeo = new THREE.LatheGeometry(bulletPoints, 32);
    bulletGeo.rotateZ(-Math.PI / 2);
    const bulletMesh = new THREE.Mesh(bulletGeo, mats.copper);
    bulletMesh.position.x = 0.178;
    bulletMesh.castShadow = true;
    group.add(bulletMesh);
  }

  return group;
}

/**
 * Standalone 9mm copper-jacketed FMJ projectile + supersonic shock wake hairline.
 */
function createStandaloneProjectile(mats) {
  const group = new THREE.Group();
  const pts = [
    new THREE.Vector2(0.0, -0.075),
    new THREE.Vector2(0.042, -0.075),
    new THREE.Vector2(0.0448, -0.056),
    new THREE.Vector2(0.0448, 0.014),
    new THREE.Vector2(0.0405, 0.055),
    new THREE.Vector2(0.0295, 0.090),
    new THREE.Vector2(0.0145, 0.114),
    new THREE.Vector2(0.0, 0.123),
  ];
  const geo = new THREE.LatheGeometry(pts, 32);
  geo.rotateZ(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mats.copper);
  group.add(mesh);

  const wakeGeo = new THREE.CylinderGeometry(0.002, 0.011, 0.85, 14, 1, true);
  wakeGeo.rotateZ(Math.PI / 2);
  const wakeMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#f04416'),
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
  });
  const wake = new THREE.Mesh(wakeGeo, wakeMat);
  wake.position.x = -0.49;
  group.add(wake);

  return { group, wakeMat };
}

/**
 * Sleek, lower-bore Swiss CNC Slide Cross-Section.
 * After rotateY(+PI/2), shape X maps to local -Z (shape X < 0 = local +Z ejection port side).
 */
function createSculptedSlideProfile(mode = 'full') {
  const s = new THREE.Shape();
  const halfW = 0.128;
  const waistW = 0.121;
  const topHalfW = 0.072;
  const botY = 0.088;
  const lowChamferY = 0.102;
  const hipY = 0.158;
  const shoulderY = 0.326;
  const topY = 0.398;

  if (mode === 'full') {
    s.moveTo(-halfW + 0.011, botY);
    s.lineTo(halfW - 0.011, botY);
    s.lineTo(halfW, lowChamferY);
    s.lineTo(halfW, hipY);
    s.lineTo(waistW, hipY + 0.010);
    s.lineTo(waistW, shoulderY);
    s.lineTo(topHalfW, topY);
    s.lineTo(-topHalfW, topY);
    s.lineTo(-waistW, shoulderY);
    s.lineTo(-waistW, hipY + 0.010);
    s.lineTo(-halfW, hipY);
    s.lineTo(-halfW, lowChamferY);
    s.closePath();
  } else if (mode === 'port') {
    const portWallX = -0.020;
    const portLipY = 0.194;
    const wallT = 0.032;

    s.moveTo(-halfW + 0.011, botY);
    s.lineTo(halfW - 0.011, botY);
    s.lineTo(halfW, lowChamferY);
    s.lineTo(halfW, hipY);
    s.lineTo(waistW, hipY + 0.010);
    s.lineTo(waistW, shoulderY);
    s.lineTo(topHalfW, topY);
    s.lineTo(portWallX, topY);
    s.lineTo(portWallX, topY - wallT);
    s.lineTo(waistW - wallT, shoulderY - 0.008);
    s.lineTo(waistW - wallT, botY + 0.026);
    s.lineTo(-waistW + wallT, botY + 0.026);
    s.lineTo(-waistW + wallT, portLipY);
    s.lineTo(-waistW, portLipY);
    s.lineTo(-waistW, hipY + 0.010);
    s.lineTo(-halfW, hipY);
    s.lineTo(-halfW, lowChamferY);
    s.closePath();
  } else if (mode === 'nose') {
    const nW = 0.110;
    const nTopW = 0.060;
    s.moveTo(-nW + 0.014, botY + 0.008);
    s.lineTo(nW - 0.014, botY + 0.008);
    s.lineTo(nW, lowChamferY + 0.014);
    s.lineTo(nW, shoulderY - 0.012);
    s.lineTo(nTopW, topY - 0.012);
    s.lineTo(-nTopW, topY - 0.012);
    s.lineTo(-nW, shoulderY - 0.012);
    s.lineTo(-nW, lowChamferY + 0.014);
    s.closePath();
  }
  return s;
}

function extrudeSlideSection(shape, xStart, xEnd, bevel = 0.004, bevelSegs = 4) {
  const length = xEnd - xStart;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: bevelSegs,
    curveSegments: 20,
  });
  geo.rotateY(Math.PI / 2);
  geo.translate(xStart, 0, 0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Exact parametric ergonomic grip cross-section function `sampleGripSection(v)` for v in [0..1]:
 *   - Precisely encloses the 18°-canted double-stack magazine chute (`magCenterX(y)`)
 *     with generous structural wall thickness on all four sides (ZERO magazine clipping!).
 *   - Smoothly sculpts the high tang pinch, organic 3D convex palm-swell, and flared magwell seat.
 *   - Shared by BOTH the lofted billet grip core AND the flush surface-hugging stippled G10 panels
 *     + recessed Torx hardware so every single seam sits 100% physically mated!
 */
const GRIP_TOP_Y = 0.02;
const GRIP_BOT_Y = -0.92;
// Exact magazine chute centerline along -18° cant passing through magAnchor (-0.64, -0.49)
const TAN_18 = Math.tan(0.31416); // ~0.32492
const MAG_ANCHOR_X = -0.645;
const MAG_ANCHOR_Y = -0.49;

function sampleGripSection(v) {
  const y = THREE.MathUtils.lerp(GRIP_TOP_Y, GRIP_BOT_Y, v);
  // Exact 18° chute center X at height y: as y drops, x shifts rearward (-X)
  const chuteCx = MAG_ANCHOR_X + (y - MAG_ANCHOR_Y) * TAN_18;

  // Sculpted organic palm swell along backstrap & subtle undercut relief along frontstrap
  const palmSwell = Math.sin(Math.pow(v, 0.92) * Math.PI);
  const tangFlare = Math.pow(Math.max(0, 1 - v * 3.8), 2);
  const magwellFlare = Math.pow(Math.max(0, (v - 0.84) / 0.16), 2);

  // Generous front & back clearance outside the 0.25-wide magazine tube!
  const xFront = chuteCx + 0.212 + tangFlare * 0.055 + magwellFlare * 0.015 - palmSwell * 0.012;
  const xBack = chuteCx - 0.232 - palmSwell * 0.042 - tangFlare * 0.04 - magwellFlare * 0.018;

  // Organic 3D side width: sleeker at tang, fuller at mid-palm swell, solidly wider than 0.132-deep mag!
  const halfZ = 0.116 + palmSwell * 0.026 + magwellFlare * 0.014;
  // Superellipse exponent (2.35 = soft ergonomic rounded grip, 3.0 = crisper near magwell)
  const n = 2.45 + magwellFlare * 0.65;

  return { y, xFront, xBack, halfZ, n };
}

/**
 * Evaluates a point `(x, y, z)` on the exact 3D lofted grip surface at `(v, theta)`
 * where `theta = 0` is frontstrap, `PI/2` is +Z right flank, `PI` is backstrap, `3PI/2` is -Z left flank.
 * Includes subtle flush integrated horizontal micro-checkering flutes directly in the front/backstrap
 * mesh normals (so checkering NEVER sticks out like spikes!).
 */
function sampleGripSurfacePoint(v, theta, extraOffset = 0) {
  const { y, xFront, xBack, halfZ, n } = sampleGripSection(v);
  const cx = (xFront + xBack) * 0.5;
  const rx = (xFront - xBack) * 0.5;
  const cosT = Math.cos(theta);
  const sinT = Math.sin(theta);

  const sCos = Math.sign(cosT) * Math.pow(Math.abs(cosT), 2 / n);
  const sSin = Math.sign(sinT) * Math.pow(Math.abs(sinT), 2 / n);

  // Subtle integrated frontstrap & backstrap micro-fluting sculpted smoothly INTO the grip wall!
  let strapRelief = 0;
  const strapZone = v > 0.34 && v < 0.87 ? Math.sin(((v - 0.34) / 0.53) * Math.PI) : 0;
  if (strapZone > 0) {
    const frontMask = Math.pow(Math.max(0, cosT), 8);
    const backMask = Math.pow(Math.max(0, -cosT), 7);
    const wave = Math.sin(v * Math.PI * 22); // crisp 11 machined checkering ribs
    strapRelief = (frontMask * 0.0042 + backMask * 0.0048) * strapZone * wave;
  }

  const frontTaper = cosT > 0 ? 1.0 - 0.06 * cosT : 1.0 + 0.02 * (-cosT);
  const px = cx + (rx + strapRelief + extraOffset) * sCos;
  const pz = (halfZ * frontTaper + extraOffset) * sSin;
  return { x: px, y, z: pz };
}

/**
 * Builds the smooth, watertight 3D lofted ergonomic grip core with integrated front/back checkering.
 */
function createLoftedErgonomicGrip(rows = 44, radialSegs = 48) {
  const cols = radialSegs + 1;
  const positions = new Float32Array(rows * cols * 3);
  const uvs = new Float32Array(rows * cols * 2);
  const indices = [];

  for (let r = 0; r < rows; r++) {
    const v = r / (rows - 1);
    for (let c = 0; c < cols; c++) {
      const u = c / radialSegs;
      const theta = u * Math.PI * 2;
      const p = sampleGripSurfacePoint(v, theta, 0);

      const idx = r * cols + c;
      positions[idx * 3] = p.x;
      positions[idx * 3 + 1] = p.y;
      positions[idx * 3 + 2] = p.z;
      uvs[idx * 2] = u * 2.5;
      uvs[idx * 2 + 1] = v * 2.8;
    }
  }

  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < radialSegs; c++) {
      const a = r * cols + c;
      const b = (r + 1) * cols + c;
      const d = (r + 1) * cols + (c + 1);
      const e = r * cols + (c + 1);
      // Verified outward-facing CCW winding: (e - a) x (b - a) points strictly outward!
      indices.push(a, e, b);
      indices.push(e, d, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds flush, surface-hugging 3D molded polymer stipple grip panels sampled directly
 * from the EXACT same `sampleGripSurfacePoint` manifold as the lofted core — with a crisp
 * chamfered edge bevel so it sits 100% seamlessly mated like an injection-molded / CNC G10 scale!
 */
function createMatedStipplePanel(side = 1, rows = 26, cols = 18) {
  const positions = new Float32Array(rows * cols * 3);
  const uvs = new Float32Array(rows * cols * 2);
  const indices = [];

  const vMin = 0.20;
  const vMax = 0.89;
  const baseTheta = side > 0 ? Math.PI * 0.5 : Math.PI * 1.5;

  for (let r = 0; r < rows; r++) {
    const rv = r / (rows - 1);
    const v = THREE.MathUtils.lerp(vMin, vMax, rv);
    // Smooth tapered teardrop width at top & bottom of grip scale
    const endEnvelope = Math.pow(Math.sin(rv * Math.PI), 0.32);
    const span = (0.31 + 0.08 * endEnvelope) * Math.PI; // wraps cleanly across flanks without crossing straps

    for (let c = 0; c < cols; c++) {
      const cu = c / (cols - 1);
      const theta = baseTheta + (cu - 0.5) * span * (side > 0 ? -1 : 1);

      // Clean chamfered bevel ramp: flush (0.0005) at perimeter border, +0.0085 proud across stipple face
      const edgeDist = Math.min(rv, 1 - rv, cu, 1 - cu);
      const bevel = Math.min(1, edgeDist / 0.11);
      const smoothBevel = bevel * bevel * (3 - 2 * bevel);
      const offset = 0.0008 + smoothBevel * 0.0088;

      const p = sampleGripSurfacePoint(v, theta, offset);

      const idx = r * cols + c;
      positions[idx * 3] = p.x;
      positions[idx * 3 + 1] = p.y;
      positions[idx * 3 + 2] = p.z;
      uvs[idx * 2] = cu;
      uvs[idx * 2 + 1] = rv;
    }
  }

  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = (r + 1) * cols + c;
      const d = (r + 1) * cols + (c + 1);
      const e = r * cols + (c + 1);
      // Verified outward-facing CCW winding for both +Z and -Z contoured grip panels!
      if (side > 0) {
        indices.push(a, b, e);
        indices.push(b, d, e);
      } else {
        indices.push(a, e, b);
        indices.push(e, d, b);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Chamfered double-stack magazine steel tube (sized strictly inside the lofted grip wall!).
 */
function createChamferedMagTubeGeo(height = 0.78) {
  const s = new THREE.Shape();
  const hw = 0.126; // total width 0.252 — comfortably inside the 0.44+ grip front/back walls!
  const hd = 0.066; // total depth 0.132 — comfortably inside the 0.23+ grip side walls!
  const ch = 0.018;
  s.moveTo(-hw + ch, -hd);
  s.lineTo(hw - ch, -hd);
  s.lineTo(hw, -hd + ch);
  s.lineTo(hw, hd - ch);
  s.lineTo(hw - ch, hd);
  s.lineTo(-hw + ch, hd);
  s.lineTo(-hw, hd - ch);
  s.lineTo(-hw, -hd + ch);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: height,
    bevelEnabled: true,
    bevelSize: 0.0025,
    bevelThickness: 0.0025,
    bevelSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -height * 0.5, 0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the ultra-realistic 4K-detailed Swiss industrial slide pistol (KALT 09).
 */
export function createProceduralPistol(maxAnisotropy = 16) {
  const mats = createPistolMaterials(maxAnisotropy);

  const root = new THREE.Group();
  root.name = 'KALT09_Root';

  const recoilPivot = new THREE.Group();
  recoilPivot.name = 'RecoilPivot';
  recoilPivot.position.set(-0.52, -0.14, 0);
  root.add(recoilPivot);

  const body = new THREE.Group();
  body.name = 'PistolBody';
  body.position.set(0.52, 0.14, 0);
  recoilPivot.add(body);

  // =========================================================================
  // 1. SLEEK CNC-SCULPTED UPPER SLIDE ASSEMBLY
  // =========================================================================
  const slide = new THREE.Group();
  slide.name = 'Slide';
  body.add(slide);

  const fullProfile = createSculptedSlideProfile('full');
  const portProfile = createSculptedSlideProfile('port');
  const noseProfile = createSculptedSlideProfile('nose');

  const rearSlide = new THREE.Mesh(
    extrudeSlideSection(fullProfile, -1.00, -0.15, 0.004, 4),
    mats.slideDLC
  );
  rearSlide.castShadow = true;
  rearSlide.receiveShadow = true;
  slide.add(rearSlide);

  const portSlide = new THREE.Mesh(
    extrudeSlideSection(portProfile, -0.155, 0.305, 0.0018, 2),
    mats.slideDLC
  );
  portSlide.castShadow = true;
  portSlide.receiveShadow = true;
  slide.add(portSlide);

  // Machined satin ejection-port bevel rims
  const portFrontRim = new THREE.Mesh(
    new THREE.BoxGeometry(0.014, 0.165, 0.016),
    mats.slideBevelSteel
  );
  portFrontRim.position.set(0.302, 0.285, 0.118);
  portFrontRim.rotation.z = -0.08;
  slide.add(portFrontRim);

  const portLowerLip = new THREE.Mesh(
    new THREE.BoxGeometry(0.455, 0.014, 0.016),
    mats.slideBevelSteel
  );
  portLowerLip.position.set(0.075, 0.194, 0.118);
  slide.add(portLowerLip);

  const frontSlide = new THREE.Mesh(
    extrudeSlideSection(fullProfile, 0.30, 0.99, 0.004, 4),
    mats.slideDLC
  );
  frontSlide.castShadow = true;
  frontSlide.receiveShadow = true;
  slide.add(frontSlide);

  const noseCap = new THREE.Mesh(
    extrudeSlideSection(noseProfile, 0.985, 1.055, 0.012, 5),
    mats.slideDLC
  );
  noseCap.castShadow = true;
  slide.add(noseCap);

  [-1, 1].forEach((side) => {
    const carryBevel = new THREE.Mesh(
      new THREE.BoxGeometry(0.125, 0.052, 0.016),
      mats.slideBevelSteel
    );
    carryBevel.position.set(1.00, 0.132, side * 0.114);
    carryBevel.rotation.y = side * -0.22;
    carryBevel.rotation.z = 0.18;
    slide.add(carryBevel);
  });

  const bushingOuter = new THREE.Mesh(
    new THREE.TorusGeometry(0.070, 0.011, 18, 40),
    mats.slideBevelSteel
  );
  bushingOuter.rotation.y = Math.PI / 2;
  bushingOuter.position.set(1.062, 0.246, 0);
  slide.add(bushingOuter);

  const guideTunnel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.036, 0.052, 24),
    mats.cavityDark
  );
  guideTunnel.rotation.z = Math.PI / 2;
  guideTunnel.position.set(1.044, 0.142, 0);
  slide.add(guideTunnel);

  const guideCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 0.014, 20),
    mats.machinedSteel
  );
  guideCap.rotation.z = Math.PI / 2;
  guideCap.position.set(1.062, 0.142, 0);
  slide.add(guideCap);

  const backplate = new THREE.Mesh(
    new THREE.BoxGeometry(0.02, 0.235, 0.162),
    mats.slideSerration
  );
  backplate.position.set(-1.004, 0.238, 0);
  slide.add(backplate);

  for (let i = 0; i < 4; i++) {
    const bpRib = new THREE.Mesh(
      new THREE.BoxGeometry(0.008, 0.011, 0.138),
      mats.slideBevelSteel
    );
    bpRib.position.set(-1.015, 0.172 + i * 0.042, 0);
    slide.add(bpRib);
  }

  const topRib = new THREE.Mesh(
    new THREE.BoxGeometry(1.88, 0.007, 0.086),
    mats.slideSerration
  );
  topRib.position.set(0.0, 0.402, 0);
  slide.add(topRib);

  // Recessed optic-ready RMR cover plate + twin 6-lobe Torx fasteners
  const opticPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.009, 0.136),
    mats.slideDLC
  );
  opticPlate.position.set(-0.55, 0.401, 0);
  slide.add(opticPlate);

  [-0.775, -0.325].forEach((sx) => {
    const seam = new THREE.Mesh(
      new THREE.BoxGeometry(0.005, 0.012, 0.144),
      mats.cavityDark
    );
    seam.position.set(sx, 0.401, 0);
    slide.add(seam);
  });

  [-0.044, 0.044].forEach((sz) => {
    const torx = createTorxFastener(mats, 0.015, 0.008);
    torx.position.set(-0.435, 0.405, sz);
    slide.add(torx);
  });

  // Forward top CNC barrel-glint lightening ports
  [0.44, 0.59, 0.74].forEach((wx) => {
    const portFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.102, 0.012, 0.082),
      mats.cavityDark
    );
    portFrame.position.set(wx, 0.399, 0);
    slide.add(portFrame);

    const barrelGlint = new THREE.Mesh(
      new THREE.BoxGeometry(0.080, 0.006, 0.056),
      mats.barrelPVD
    );
    barrelGlint.position.set(wx, 0.400, 0);
    slide.add(barrelGlint);
  });

  // Continuous machined satin hip-crease & lower lightening flutes
  [-1, 1].forEach((side) => {
    const hipTrim = new THREE.Mesh(
      new THREE.BoxGeometry(1.94, 0.011, 0.009),
      mats.slideBevelSteel
    );
    hipTrim.position.set(0.0, 0.162, side * 0.125);
    slide.add(hipTrim);

    const fluteBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.022, 0.008),
      mats.slideSerration
    );
    fluteBar.position.set(0.08, 0.128, side * 0.127);
    slide.add(fluteBar);
  });

  // High-definition CNC angled cocking serrations (trough + satin land + 45° chamfer teeth)
  const addCncSerrationBank = (startX, count, spacing) => {
    for (let i = 0; i < count; i++) {
      const sx = startX + i * spacing;
      [-1, 1].forEach((side) => {
        const trough = new THREE.Mesh(
          new THREE.BoxGeometry(0.022, 0.156, 0.016),
          mats.slideSerration
        );
        trough.position.set(sx, 0.244, side * 0.119);
        trough.rotation.z = -0.24;
        slide.add(trough);

        const land = new THREE.Mesh(
          new THREE.BoxGeometry(0.013, 0.154, 0.011),
          mats.slideBevelSteel
        );
        land.position.set(sx + spacing * 0.46, 0.244, side * 0.1225);
        land.rotation.z = -0.24;
        slide.add(land);

        const topTooth = new THREE.Mesh(
          new THREE.BoxGeometry(0.015, 0.062, 0.011),
          mats.slideSerration
        );
        topTooth.position.set(sx + 0.012, 0.360, side * 0.097);
        topTooth.rotation.x = side * 0.62;
        topTooth.rotation.z = -0.20;
        slide.add(topTooth);
      });
    }
  };
  addCncSerrationBank(-0.91, 7, 0.056);
  addCncSerrationBank(0.46, 6, 0.056);

  // Subtle laser-etched industrial slide nomenclature markings (both flanks!)
  const rightSlideMark = new THREE.Mesh(
    new THREE.PlaneGeometry(0.32, 0.08),
    mats.slideDecalRight
  );
  rightSlideMark.position.set(-0.37, 0.215, 0.1235);
  slide.add(rightSlideMark);

  const leftSlideMark = new THREE.Mesh(
    new THREE.PlaneGeometry(0.48, 0.12),
    mats.slideDecalLeft
  );
  leftSlideMark.position.set(0.06, 0.245, -0.1235);
  leftSlideMark.rotation.y = Math.PI;
  slide.add(leftSlideMark);

  // External beveled extractor claw + spring pin + flush safety-orange witness hairline
  const extractor = new THREE.Mesh(
    new THREE.BoxGeometry(0.165, 0.042, 0.018),
    mats.controlsSteel
  );
  extractor.position.set(-0.235, 0.258, 0.120);
  slide.add(extractor);

  const extractorPin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.009, 0.009, 0.014, 14),
    mats.machinedSteel
  );
  extractorPin.position.set(-0.255, 0.362, 0.088);
  slide.add(extractorPin);

  const lciBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.028, 0.0085, 0.006),
    mats.safetyOrange
  );
  lciBar.position.set(-0.175, 0.258, 0.130);
  slide.add(lciBar);

  // Low-profile dovetail combat rear & front sights
  const rearSightGroup = new THREE.Group();
  rearSightGroup.position.set(-0.885, 0.402, 0);

  const rearBladeShape = new THREE.Shape();
  rearBladeShape.moveTo(-0.058, 0);
  rearBladeShape.lineTo(0.052, 0);
  rearBladeShape.lineTo(0.022, 0.056);
  rearBladeShape.lineTo(-0.042, 0.056);
  rearBladeShape.closePath();

  const rearBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.115, 0.016, 0.128),
    mats.slideSerration
  );
  rearBase.position.y = 0.008;
  rearSightGroup.add(rearBase);

  const rearPostGeo = extrudeCentered(rearBladeShape, 0.040, 0.003, 0.003, 2);
  [-0.042, 0.042].forEach((zOff) => {
    const post = new THREE.Mesh(rearPostGeo, mats.slideSerration);
    post.position.set(0, 0.01, zOff);
    rearSightGroup.add(post);
  });
  slide.add(rearSightGroup);

  const frontSightGroup = new THREE.Group();
  frontSightGroup.position.set(0.925, 0.402, 0);

  const frontBladeShape = new THREE.Shape();
  frontBladeShape.moveTo(-0.052, 0);
  frontBladeShape.lineTo(0.048, 0);
  frontBladeShape.lineTo(0.036, 0.054);
  frontBladeShape.lineTo(-0.022, 0.054);
  frontBladeShape.closePath();

  const frontBlade = new THREE.Mesh(
    extrudeCentered(frontBladeShape, 0.026, 0.003, 0.003, 2),
    mats.slideSerration
  );
  frontSightGroup.add(frontBlade);

  const fiberRod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0095, 0.0095, 0.070, 16),
    mats.safetyOrange
  );
  fiberRod.rotation.z = Math.PI / 2;
  fiberRod.position.set(0.008, 0.038, 0);
  frontSightGroup.add(fiberRod);
  slide.add(frontSightGroup);

  // =========================================================================
  // 2. FLUTED RIFLED PVD TITANIUM-GRAPHITE MATCH BARREL & LASER CHAMBER HOOD
  // =========================================================================
  const barrelPivot = new THREE.Group();
  barrelPivot.name = 'Barrel';
  barrelPivot.position.set(-0.08, 0.172, 0);
  body.add(barrelPivot);

  const barrelLocal = new THREE.Group();
  barrelLocal.position.set(0.08, -0.172, 0);
  barrelPivot.add(barrelLocal);

  const hoodShape = new THREE.Shape();
  hoodShape.moveTo(-0.145, 0.165);
  hoodShape.lineTo(0.295, 0.165);
  hoodShape.lineTo(0.295, 0.354);
  hoodShape.lineTo(0.252, 0.382);
  hoodShape.lineTo(-0.132, 0.382);
  hoodShape.lineTo(-0.145, 0.366);
  hoodShape.closePath();

  const hoodMesh = new THREE.Mesh(
    extrudeCentered(hoodShape, 0.172, 0.009, 0.009, 3),
    mats.barrelPVD
  );
  hoodMesh.castShadow = true;
  hoodMesh.receiveShadow = true;
  barrelLocal.add(hoodMesh);

  const chamberMark = new THREE.Mesh(
    new THREE.PlaneGeometry(0.24, 0.12),
    mats.chamberDecal
  );
  chamberMark.position.set(0.085, 0.285, 0.0968);
  barrelLocal.add(chamberMark);

  const hoodRecess = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.008, 0.098),
    mats.slideBevelSteel
  );
  hoodRecess.position.set(0.07, 0.390, 0);
  barrelLocal.add(hoodRecess);

  const hoodSideStep = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.028, 0.012),
    mats.controlsSteel
  );
  hoodSideStep.position.set(0.075, 0.220, 0.090);
  barrelLocal.add(hoodSideStep);

  const barrelPts = [
    new THREE.Vector2(0.043, 0.22),
    new THREE.Vector2(0.043, 1.052),
    new THREE.Vector2(0.055, 1.084),
    new THREE.Vector2(0.065, 1.084),
    new THREE.Vector2(0.068, 1.066),
    new THREE.Vector2(0.068, 0.24),
    new THREE.Vector2(0.043, 0.24),
  ];
  const barrelGeo = new THREE.LatheGeometry(barrelPts, 40);
  barrelGeo.rotateZ(-Math.PI / 2);
  const barrelTube = new THREE.Mesh(barrelGeo, mats.barrelPVD);
  barrelTube.position.set(0, 0.246, 0);
  barrelTube.castShadow = true;
  barrelLocal.add(barrelTube);

  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const flute = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.64, 12),
      mats.slideSerration
    );
    flute.rotation.z = Math.PI / 2;
    flute.position.set(
      0.66,
      0.246 + Math.cos(angle) * 0.065,
      Math.sin(angle) * 0.065
    );
    barrelLocal.add(flute);
  }

  const crownRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.059, 0.0042, 14, 36),
    mats.machinedSteel
  );
  crownRing.rotation.y = Math.PI / 2;
  crownRing.position.set(1.082, 0.246, 0);
  barrelLocal.add(crownRing);

  const boreCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0435, 0.0435, 0.80, 28),
    mats.cavityDark
  );
  boreCore.rotation.z = Math.PI / 2;
  boreCore.position.set(0.65, 0.246, 0);
  barrelLocal.add(boreCore);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const land = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.006, 0.006),
      mats.controlsSteel
    );
    land.position.set(0.95, 0.246 + Math.cos(a) * 0.041, Math.sin(a) * 0.041);
    land.rotation.x = a;
    barrelLocal.add(land);
  }

  const chamberRound = createNineMmCartridge(mats, true);
  chamberRound.position.set(-0.10, 0.246, 0);
  chamberRound.visible = false;
  barrelLocal.add(chamberRound);

  // =========================================================================
  // 3. TRUE HELICAL STAINLESS RECOIL SPRING & TUNGSTEN GUIDE ROD
  // =========================================================================
  const guideRodGroup = new THREE.Group();
  guideRodGroup.name = 'GuideRod';

  const rodShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.021, 0.021, 0.84, 20),
    mats.controlsSteel
  );
  rodShaft.rotation.z = Math.PI / 2;
  rodShaft.position.set(0.58, 0.142, 0);
  guideRodGroup.add(rodShaft);

  const helixCurve = new HelixCurve(0.029, 0.72, 16.5);
  const springGeo = new THREE.TubeGeometry(helixCurve, 240, 0.0052, 8, false);
  const springMesh = new THREE.Mesh(springGeo, mats.machinedSteel);
  springMesh.position.set(0.24, 0.142, 0);
  guideRodGroup.add(springMesh);

  const springCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.032, 0.028, 22),
    mats.slideBevelSteel
  );
  springCollar.rotation.z = Math.PI / 2;
  springCollar.position.set(0.975, 0.142, 0);
  guideRodGroup.add(springCollar);

  body.add(guideRodGroup);

  // =========================================================================
  // 4. BILLET LOWER FRAME, WATERTIGHT LOFTED GRIP & MATED STIPPLE SCALES
  // =========================================================================
  const frame = new THREE.Group();
  frame.name = 'Frame';
  body.add(frame);

  const chassisShape = new THREE.Shape();
  chassisShape.moveTo(-1.01, 0.080);
  chassisShape.lineTo(0.99, 0.080);
  chassisShape.lineTo(1.012, 0.038);
  chassisShape.lineTo(0.955, -0.046);
  chassisShape.lineTo(0.34, -0.046);
  chassisShape.lineTo(0.30, -0.088);
  chassisShape.lineTo(-0.26, -0.088);
  chassisShape.lineTo(-0.34, -0.036);
  chassisShape.lineTo(-0.76, -0.036);
  chassisShape.bezierCurveTo(-0.85, 0.020, -0.92, 0.050, -1.01, 0.058);
  chassisShape.closePath();

  const chassisMesh = new THREE.Mesh(
    extrudeCentered(chassisShape, 0.218, 0.013, 0.013, 4),
    mats.frameAnodized
  );
  chassisMesh.castShadow = true;
  chassisMesh.receiveShadow = true;
  frame.add(chassisMesh);

  // 5-slot chamfered MIL-STD-1913 Picatinny under-rail + side rail ledges
  const lugShape = new THREE.Shape();
  lugShape.moveTo(-0.042, 0.014);
  lugShape.lineTo(0.042, 0.014);
  lugShape.lineTo(0.032, -0.016);
  lugShape.lineTo(-0.032, -0.016);
  lugShape.closePath();
  const lugGeo = extrudeCentered(lugShape, 0.194, 0.003, 0.003, 2);

  for (let i = 0; i < 5; i++) {
    const lug = new THREE.Mesh(lugGeo, mats.controlsSteel);
    lug.position.set(0.41 + i * 0.122, -0.058, 0);
    frame.add(lug);
  }

  [-1, 1].forEach((side) => {
    const sideRail = new THREE.Mesh(
      new THREE.BoxGeometry(0.64, 0.022, 0.018),
      mats.controlsSteel
    );
    sideRail.position.set(0.64, -0.016, side * 0.116);
    frame.add(sideRail);

    const thumbShelf = new THREE.Mesh(
      new THREE.BoxGeometry(0.19, 0.034, 0.016),
      mats.slideBevelSteel
    );
    thumbShelf.position.set(0.41, 0.018, side * 0.117);
    frame.add(thumbShelf);
  });

  // Sculpted Competition Double-Undercut Trigger Guard
  const guardShape = new THREE.Shape();
  guardShape.moveTo(-0.29, -0.062);
  guardShape.lineTo(0.38, -0.044);
  guardShape.lineTo(0.408, -0.092);
  guardShape.lineTo(0.358, -0.322);
  guardShape.quadraticCurveTo(0.338, -0.376, 0.256, -0.376);
  guardShape.lineTo(-0.22, -0.376);
  guardShape.quadraticCurveTo(-0.315, -0.376, -0.358, -0.292);
  guardShape.closePath();

  const guardHole = new THREE.Path();
  guardHole.moveTo(-0.215, -0.086);
  guardHole.lineTo(0.296, -0.086);
  guardHole.lineTo(0.296, -0.294);
  guardHole.quadraticCurveTo(0.285, -0.324, 0.23, -0.324);
  guardHole.lineTo(-0.195, -0.324);
  guardHole.quadraticCurveTo(-0.256, -0.324, -0.256, -0.268);
  guardHole.closePath();
  guardShape.holes.push(guardHole);

  const guardMesh = new THREE.Mesh(
    extrudeCentered(guardShape, 0.108, 0.013, 0.013, 4),
    mats.frameAnodized
  );
  guardMesh.castShadow = true;
  guardMesh.receiveShadow = true;
  frame.add(guardMesh);

  for (let i = 0; i < 4; i++) {
    const gSer = new THREE.Mesh(
      new THREE.BoxGeometry(0.010, 0.014, 0.098),
      mats.slideSerration
    );
    gSer.position.set(0.382 - i * 0.008, -0.152 - i * 0.042, 0);
    frame.add(gSer);
  }

  // WATERTIGHT 3D LOFTED ORGANIC ERGONOMIC GRIP CORE (flush sculpted checkering, ZERO spikes or clipping!)
  const loftedGripGeo = createLoftedErgonomicGrip(44, 48);
  const gripMesh = new THREE.Mesh(loftedGripGeo, mats.frameAnodized);
  gripMesh.castShadow = true;
  gripMesh.receiveShadow = true;
  frame.add(gripMesh);

  // MATED 3D GRANULAR STIPPLE GRIP PANELS + EXACT-SURFACE 6-LOBE TORX HARDWARE!
  [-1, 1].forEach((side) => {
    const panelGeo = createMatedStipplePanel(side, 26, 18);
    const panel = new THREE.Mesh(panelGeo, mats.gripStipple);
    panel.castShadow = true;
    panel.receiveShadow = true;
    frame.add(panel);

    // Sample exact lofted surface positions for upper & lower 6-lobe Torx grip fasteners
    const baseTheta = side > 0 ? Math.PI * 0.5 : Math.PI * 1.5;
    [0.32, 0.78].forEach((sv) => {
      const sp = sampleGripSurfacePoint(sv, baseTheta, 0.0105);
      const torx = createTorxFastener(mats, 0.019, 0.008);
      torx.rotation.x = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      torx.position.set(sp.x, sp.y, sp.z);
      frame.add(torx);
    });
  });

  // Sculpted Flared Billet Competition Magwell Funnel (centered cleanly on exact grip base!)
  const botSec = sampleGripSection(1.0);
  const magwellShape = new THREE.Shape();
  magwellShape.moveTo(botSec.xFront + 0.012, -0.892);
  magwellShape.lineTo(botSec.xFront + 0.044, -0.948);
  magwellShape.lineTo(botSec.xFront + 0.018, -0.976);
  magwellShape.lineTo(botSec.xBack - 0.018, -0.976);
  magwellShape.lineTo(botSec.xBack - 0.044, -0.946);
  magwellShape.lineTo(botSec.xBack - 0.012, -0.892);
  magwellShape.closePath();

  const magwellCollar = new THREE.Mesh(
    extrudeCentered(magwellShape, 0.278, 0.015, 0.015, 4),
    mats.controlsSteel
  );
  magwellCollar.castShadow = true;
  frame.add(magwellCollar);

  const magwellCenterX = (botSec.xFront + botSec.xBack) * 0.5;
  const magwellHole = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.068, 0.178),
    mats.cavityDark
  );
  magwellHole.position.set(magwellCenterX, -0.950, 0);
  frame.add(magwellHole);

  // Recessed machined cross-pins (all seated cleanly inside upper solid frame walls!)
  [
    [0.068, -0.020, 0.244],  // trigger pin
    [0.068, 0.040, 0.244],   // locking block pin
    [-0.71, 0.014, 0.242],   // rear sear housing pin (flush inside tang!)
  ].forEach(([px, py, pw]) => {
    const pin = createMachinedPin(mats, 0.015, pw);
    pin.position.set(px, py, 0);
    frame.add(pin);
  });

  // Sculpted Takedown Lever with chamfered thumb paddle
  const takedownPin = createMachinedPin(mats, 0.026, 0.256);
  takedownPin.position.set(0.225, 0.018, 0);
  frame.add(takedownPin);

  const takedownTab = new THREE.Mesh(
    new THREE.BoxGeometry(0.13, 0.028, 0.022),
    mats.slideBevelSteel
  );
  takedownTab.position.set(0.175, 0.018, 0.129);
  frame.add(takedownTab);

  // Ambidextrous Low-Profile Slide Stop Lever
  const slideStop = new THREE.Group();
  slideStop.name = 'SlideStop';
  slideStop.position.set(-0.08, 0.054, 0);
  [-1, 1].forEach((side) => {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.024, 0.015),
      mats.controlsSteel
    );
    bar.position.set(-0.11, 0, side * 0.129);
    slideStop.add(bar);

    const paddle = new THREE.Mesh(
      new THREE.BoxGeometry(0.086, 0.040, 0.022),
      mats.slideBevelSteel
    );
    paddle.position.set(-0.225, 0.008, side * 0.135);
    slideStop.add(paddle);
  });
  frame.add(slideStop);

  // Serrated Oval Magazine Release Button (positioned cleanly at grip undercut junction)
  const magRelease = new THREE.Group();
  magRelease.name = 'MagRelease';
  magRelease.position.set(-0.345, -0.172, 0);
  const magRelBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.068, 0.050, 0.258),
    mats.slideBevelSteel
  );
  magRelease.add(magRelBody);
  for (let i = -1; i <= 1; i++) {
    const rib = new THREE.Mesh(
      new THREE.BoxGeometry(0.010, 0.044, 0.264),
      mats.slideSerration
    );
    rib.position.x = i * 0.018;
    magRelease.add(rib);
  }
  frame.add(magRelease);

  // =========================================================================
  // 5. SKELETONIZED FLAT-FACE MATCH TRIGGER
  // =========================================================================
  const trigger = new THREE.Group();
  trigger.name = 'Trigger';
  trigger.position.set(0.068, -0.042, 0);
  body.add(trigger);

  const triggerShape = new THREE.Shape();
  triggerShape.moveTo(-0.030, 0.02);
  triggerShape.lineTo(0.034, 0.02);
  triggerShape.lineTo(0.056, -0.232);
  triggerShape.lineTo(0.026, -0.258);
  triggerShape.lineTo(-0.006, -0.242);
  triggerShape.lineTo(-0.022, -0.058);
  triggerShape.closePath();

  const triggerSlot = new THREE.Path();
  triggerSlot.moveTo(0.001, -0.075);
  triggerSlot.lineTo(0.024, -0.075);
  triggerSlot.lineTo(0.035, -0.205);
  triggerSlot.lineTo(0.014, -0.205);
  triggerSlot.closePath();
  triggerShape.holes.push(triggerSlot);

  const triggerShoe = new THREE.Mesh(
    extrudeCentered(triggerShape, 0.054, 0.005, 0.005, 3),
    mats.slideBevelSteel
  );
  triggerShoe.castShadow = true;
  trigger.add(triggerShoe);

  const safetyBlade = new THREE.Mesh(
    new THREE.BoxGeometry(0.015, 0.168, 0.015),
    mats.safetyOrange
  );
  safetyBlade.position.set(0.050, -0.142, 0);
  safetyBlade.rotation.z = 0.095;
  trigger.add(safetyBlade);

  // =========================================================================
  // 6. CHAMFERED DOUBLE-STACK STEEL MAGAZINE (strictly enclosed inside 18° grip chute!)
  // =========================================================================
  const magAnchor = new THREE.Group();
  magAnchor.name = 'MagazineAnchor';
  magAnchor.position.set(MAG_ANCHOR_X, MAG_ANCHOR_Y, 0);
  magAnchor.rotation.z = -0.31416; // -18° exact grip axis
  body.add(magAnchor);

  const magazine = new THREE.Group();
  magazine.name = 'Magazine';
  magAnchor.add(magazine);

  // Chamfered steel tube (strictly recessed inside grip walls at magDrop == 0!)
  const magBody = new THREE.Mesh(createChamferedMagTubeGeo(0.78), mats.magSteel);
  magBody.position.set(0, -0.05, 0);
  magBody.castShadow = true;
  magazine.add(magBody);

  const magCatchNotch = new THREE.Mesh(
    new THREE.BoxGeometry(0.038, 0.044, 0.136),
    mats.cavityDark
  );
  magCatchNotch.position.set(0.088, 0.16, 0);
  magazine.add(magCatchNotch);

  // Twin curved steel feed lips & recessed top cavity (sits safely inside upper grip at rest!)
  [-1, 1].forEach((side) => {
    const lip = new THREE.Mesh(
      new THREE.BoxGeometry(0.215, 0.068, 0.018),
      mats.magSteel
    );
    lip.position.set(-0.01, 0.375, side * 0.048);
    lip.rotation.x = side * -0.22;
    magazine.add(lip);
  });

  const feedCavity = new THREE.Mesh(
    new THREE.BoxGeometry(0.205, 0.052, 0.092),
    mats.cavityDark
  );
  feedCavity.position.set(0, 0.382, 0);
  magazine.add(feedCavity);

  // High-visibility safety-orange follower inside feed lips (tucked cleanly inside mag tube)
  const follower = new THREE.Mesh(
    new THREE.BoxGeometry(0.195, 0.032, 0.088),
    mats.safetyOrange
  );
  follower.position.set(0, 0.372, 0);
  magazine.add(follower);

  // Live brass+copper 9×19mm cartridge seated inside feed lips
  const magRound = createNineMmCartridge(mats, true);
  magRound.position.set(-0.115, 0.415, 0);
  magRound.rotation.z = 0.33;
  magazine.add(magRound);

  // Recessed brass witness holes along rear spine
  const witnessMeshes = [];
  for (let i = 0; i < 6; i++) {
    const hole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.012, 14),
      mats.brass
    );
    hole.rotation.z = Math.PI / 2;
    hole.position.set(-0.125, -0.32 + i * 0.105, 0);
    magazine.add(hole);
    witnessMeshes.push(hole);
  }

  // Weighted CNC Billet Basepad seated cleanly flush beneath the flared magwell funnel
  const basepadShape = new THREE.Shape();
  basepadShape.moveTo(-0.215, -0.056);
  basepadShape.lineTo(0.238, -0.056);
  basepadShape.lineTo(0.262, -0.008);
  basepadShape.lineTo(0.218, 0.054);
  basepadShape.lineTo(-0.215, 0.054);
  basepadShape.lineTo(-0.238, -0.008);
  basepadShape.closePath();

  const basepad = new THREE.Mesh(
    extrudeCentered(basepadShape, 0.210, 0.012, 0.012, 4),
    mats.controlsSteel
  );
  basepad.position.set(-0.012, -0.506, 0);
  basepad.rotation.z = 0.31416;
  basepad.castShadow = true;
  magazine.add(basepad);

  [-1, 1].forEach((side) => {
    for (let k = -1; k <= 1; k++) {
      const bCut = new THREE.Mesh(
        new THREE.BoxGeometry(0.020, 0.046, 0.012),
        mats.slideSerration
      );
      bCut.position.set(-0.012 + k * 0.052, -0.506, side * 0.114);
      bCut.rotation.z = 0.31416;
      magazine.add(bCut);
    }
  });

  const baseDetent = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.022, 0.008, 18),
    mats.machinedSteel
  );
  baseDetent.position.set(-0.012, -0.568, 0);
  baseDetent.rotation.z = 0.31416;
  magazine.add(baseDetent);

  // =========================================================================
  // 7. WORLD-SPACE EJECTED BRASS SHELL (YZX Euler for true flat floor rolling!)
  //    + HEIGHT-REACTIVE CONTACT SHADOW + FLOOR IMPACT ACOUSTIC PING RINGS
  // =========================================================================
  const worldFx = new THREE.Group();
  worldFx.name = 'WorldBallisticFX';

  const ejectedShell = createNineMmCartridge(mats, false);
  ejectedShell.name = 'EjectedShell';
  // YZX Euler order: X = pure roll around casing axis, Z = elevation pitch (0 = flat on floor!), Y = floor yaw!
  ejectedShell.rotation.order = 'YZX';
  ejectedShell.scale.setScalar(1.20);
  ejectedShell.visible = false;
  worldFx.add(ejectedShell);

  const shellShadowMat = new THREE.MeshBasicMaterial({
    map: createContactShadowTexture(256),
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const shellShadow = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.22), shellShadowMat);
  shellShadow.rotation.x = -Math.PI / 2;
  shellShadow.visible = false;
  worldFx.add(shellShadow);

  const makeBounceRing = (colorHex) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.085, 0.095, 48), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.visible = false;
    worldFx.add(mesh);
    return { mesh, mat };
  };
  const bounceRing1 = makeBounceRing('#f04416');
  const bounceRing2 = makeBounceRing('#181817');

  const projectileBundle = createStandaloneProjectile(mats);
  const projectile = projectileBundle.group;
  projectile.name = 'Projectile';
  projectile.visible = false;
  root.add(projectile);

  // =========================================================================
  // 8. SURGICAL ARCHITECTURAL MUZZLE IMPULSE
  // =========================================================================
  const muzzleImpulse = new THREE.Group();
  muzzleImpulse.name = 'MuzzleImpulse';
  muzzleImpulse.position.set(1.09, 0.246, 0);
  muzzleImpulse.visible = false;
  body.add(muzzleImpulse);

  const shockRing1Mat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#f04416'),
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const shockRing1 = new THREE.Mesh(new THREE.RingGeometry(0.075, 0.087, 64), shockRing1Mat);
  shockRing1.rotation.y = Math.PI / 2;
  muzzleImpulse.add(shockRing1);

  const shockRing2Mat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#181817'),
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const shockRing2 = new THREE.Mesh(new THREE.RingGeometry(0.105, 0.113, 64), shockRing2Mat);
  shockRing2.rotation.y = Math.PI / 2;
  shockRing2.position.x = 0.04;
  muzzleImpulse.add(shockRing2);

  const plumeTex = createSoftRadialTexture(256, 0.92);
  const flashConeMat = new THREE.SpriteMaterial({
    map: plumeTex,
    color: new THREE.Color('#f04416'),
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const flashCone = new THREE.Sprite(flashConeMat);
  flashCone.position.set(0.16, 0, 0);
  muzzleImpulse.add(flashCone);

  const flashCoreMat = new THREE.SpriteMaterial({
    map: plumeTex,
    color: new THREE.Color('#fff5e4'),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const flashCore = new THREE.Sprite(flashCoreMat);
  flashCore.position.set(0.06, 0, 0);
  muzzleImpulse.add(flashCore);

  const vaporTex = createSoftRadialTexture(128, 0.42);
  const vaporSprites = [];
  for (let i = 0; i < 6; i++) {
    const vMat = new THREE.SpriteMaterial({
      map: vaporTex,
      color: new THREE.Color(i % 2 === 0 ? '#9c9a94' : '#c8c5bc'),
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(vMat);
    muzzleImpulse.add(sp);
    vaporSprites.push({
      sprite: sp,
      mat: vMat,
      seedX: 0.14 + i * 0.11,
      seedY: 0.03 + (i % 3) * 0.055,
      seedZ: ((i % 2 === 0 ? 1 : -1) * 0.04 * (i + 1)) / 4,
      baseScale: 0.14 + i * 0.045,
    });
  }

  return {
    root,
    worldFx,
    recoilPivot,
    body,
    mats,
    parts: {
      slide,
      barrel: barrelPivot,
      frame,
      trigger,
      slideStop,
      magRelease,
      magazine,
      magRound,
      witnessMeshes,
      chamberRound,
      ejectedShell,
      shellShadow,
      shellShadowMat,
      bounceRing1,
      bounceRing2,
      projectile,
      projectileWakeMat: projectileBundle.wakeMat,
      muzzleImpulse,
      shockRing1,
      shockRing1Mat,
      shockRing2,
      shockRing2Mat,
      flashCone,
      flashConeMat,
      flashCore,
      flashCoreMat,
      vaporSprites,
    },
    isProcedural: true,
  };
}
