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
    curveSegments: 32,
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/**
 * True 3D helical curve for wound stainless recoil spring.
 */
class HelixCurve extends THREE.Curve {
  constructor(radius = 0.028, length = 0.68, turns = 16.0) {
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
 * Precision 6-lobe Torx countersunk fastener.
 */
function createTorxFastener(mats, radius = 0.016, depth = 0.008) {
  const group = new THREE.Group();

  const flange = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius * 0.72, depth, 24),
    mats.machinedSteel
  );
  group.add(flange);

  const innerRim = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.74, radius * 0.74, depth + 0.0018, 20),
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

  const starGeo = new THREE.ExtrudeGeometry(star, { depth: 0.0022, bevelEnabled: false });
  starGeo.rotateX(-Math.PI / 2);
  starGeo.translate(0, depth * 0.5 + 0.0005, 0);
  const starMesh = new THREE.Mesh(starGeo, mats.cavityDark);
  group.add(starMesh);

  return group;
}

/**
 * Recessed precision machined frame cross-pin with outer chamfer & hollow roll core.
 */
function createMachinedPin(mats, radius = 0.0145, width = 0.246) {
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
 * Precision 9×19mm Parabellum cartridge (optional copper FMJ projectile).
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

// ===========================================================================
// CANONICAL CAD PROPORTION CONSTANTS (1 unit ≈ 96mm; full-size 192mm × 138mm)
//   - Slide: length 1.98 (-0.96 -> +1.02), height 0.264 (0.080 -> 0.344), width 0.268
//   - Bore axis: y = 0.218 | Recoil guide rod axis: y = 0.126
//   - Lower chassis: y = 0.076 -> -0.082, width 0.246
//   - Full-size Grip: 18.5° cant, height 0.910 (0.015 -> -0.895), chord 0.55..0.57, palm width 0.300
//   - Trigger guard: inner aperture 0.42 × 0.196, outer bottom -0.314, width 0.132
//   - Magwell & basepad: sleek low-profile collar (-0.878 -> -0.938), flush basepad (-0.938 -> -0.998)
//   - Overall height (sights +0.393 -> basepad -0.998): ~1.39 vs length 1.98 (ratio 0.703)
// ===========================================================================
const BORE_Y = 0.218;
const GUIDE_Y = 0.126;

/**
 * Proportion-corrected Swiss CNC Slide Cross-Section (~1:1 athletic width-to-height ratio).
 * After rotateY(+PI/2), shape X maps to local -Z (shape X < 0 = local +Z ejection port side).
 */
function createSculptedSlideProfile(mode = 'full') {
  const s = new THREE.Shape();
  const halfW = 0.134;      // 0.268 full slide width (~26.5mm real-world depth)
  const waistW = 0.127;
  const topHalfW = 0.078;
  const botY = 0.080;
  const lowChamferY = 0.093;
  const hipY = 0.140;
  const shoulderY = 0.286;
  const topY = 0.344;       // 0.264 slide height (~25.5mm) — sleek, low-bore, non-boxy!

  if (mode === 'full') {
    s.moveTo(-halfW + 0.011, botY);
    s.lineTo(halfW - 0.011, botY);
    s.lineTo(halfW, lowChamferY);
    s.lineTo(halfW, hipY);
    s.lineTo(waistW, hipY + 0.009);
    s.lineTo(waistW, shoulderY);
    s.lineTo(topHalfW, topY);
    s.lineTo(-topHalfW, topY);
    s.lineTo(-waistW, shoulderY);
    s.lineTo(-waistW, hipY + 0.009);
    s.lineTo(-halfW, hipY);
    s.lineTo(-halfW, lowChamferY);
    s.closePath();
  } else if (mode === 'port') {
    const portWallX = -0.022;
    const portLipY = 0.172;
    const wallT = 0.032;

    s.moveTo(-halfW + 0.011, botY);
    s.lineTo(halfW - 0.011, botY);
    s.lineTo(halfW, lowChamferY);
    s.lineTo(halfW, hipY);
    s.lineTo(waistW, hipY + 0.009);
    s.lineTo(waistW, shoulderY);
    s.lineTo(topHalfW, topY);
    s.lineTo(portWallX, topY);
    s.lineTo(portWallX, topY - wallT);
    s.lineTo(waistW - wallT, shoulderY - 0.008);
    s.lineTo(waistW - wallT, botY + 0.024);
    s.lineTo(-waistW + wallT, botY + 0.024);
    s.lineTo(-waistW + wallT, portLipY);
    s.lineTo(-waistW, portLipY);
    s.lineTo(-waistW, hipY + 0.009);
    s.lineTo(-halfW, hipY);
    s.lineTo(-halfW, lowChamferY);
    s.closePath();
  } else if (mode === 'nose') {
    const nW = 0.116;
    const nTopW = 0.066;
    s.moveTo(-nW + 0.013, botY + 0.008);
    s.lineTo(nW - 0.013, botY + 0.008);
    s.lineTo(nW, lowChamferY + 0.012);
    s.lineTo(nW, shoulderY - 0.010);
    s.lineTo(nTopW, topY - 0.010);
    s.lineTo(-nTopW, topY - 0.010);
    s.lineTo(-nW, shoulderY - 0.010);
    s.lineTo(-nW, lowChamferY + 0.012);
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
 * Full-size balanced parametric 3D ergonomic grip manifold `sampleGripSection(v)` (v in [0..1]):
 *   - Full-size real-world 9mm grip visual mass (height 0.910, chord ~0.55–0.57,
 *     organic palm-swell width ~0.300, 18.5° cant) properly counterbalancing the upper assembly.
 *   - Tangent-matched at the trigger-guard undercut (`-0.302, -0.244`) and sweeping concave
 *     beaver-tail web so the grip & lower receiver read as ONE continuous forged monoblock.
 */
const GRIP_TOP_Y = 0.015;
const GRIP_BOT_Y = -0.895;
const GRIP_ANGLE = 0.32289; // 18.5° ergonomic cant
const TAN_GRIP = Math.tan(GRIP_ANGLE);
const MAG_ANCHOR_X = -0.625;
const MAG_ANCHOR_Y = -0.475;

function sampleGripSection(v) {
  const y = THREE.MathUtils.lerp(GRIP_TOP_Y, GRIP_BOT_Y, v);
  const chuteCx = MAG_ANCHOR_X + (y - MAG_ANCHOR_Y) * TAN_GRIP;

  const tangBlend = Math.pow(Math.max(0, 1 - v / 0.26), 2.1);
  const backWebPinch = Math.exp(-Math.pow((v - 0.16) / 0.10, 2)); // concave thumb web right under beaver tail
  const palmSwell = Math.sin(Math.pow(v, 0.88) * Math.PI);
  const palmBackCurve = Math.exp(-Math.pow((v - 0.56) / 0.29, 2)); // full lower-palm swell
  const magwellBlend = Math.pow(Math.max(0, (v - 0.89) / 0.11), 2.0);

  // Commanding full-size double-stack front-to-back chord (~0.55–0.57 units, ~28.5% of overall length!)
  const xFront =
    chuteCx +
    0.252 +
    tangBlend * 0.088 -
    palmSwell * 0.008 +
    magwellBlend * 0.010;

  const xBack =
    chuteCx -
    0.285 -
    tangBlend * 0.095 +
    backWebPinch * 0.032 -
    palmBackCurve * 0.038 -
    magwellBlend * 0.012;

  // Confident hand-filling 3D side-to-side volume: 0.252 at tang -> 0.300 at palm swell!
  const halfZ =
    0.126 +
    palmSwell * 0.024 -
    backWebPinch * 0.005 +
    magwellBlend * 0.012;

  const n = 2.55 + tangBlend * 0.45 + magwellBlend * 0.45;

  return { y, xFront, xBack, halfZ, n };
}

/**
 * Evaluates a C2-smooth, singularity-free rounded-stadium point `(x, y, z)` on the
 * ergonomic grip cross-section at `(v, theta)`.
 *
 * Replaces `|cos(theta)|^(2/n)` (whose derivative went to infinity right down the
 * center of the grip flank at `theta = PI/2`, causing a stretched vertical seam band
 * and moire shading distortion) with an exact smooth rounded-stadium curve that has
 * completely uniform spacing and smooth finite curvature across the entire flank!
 */
function sampleGripSurfacePoint(v, theta, extraOffset = 0) {
  const { y, xFront, xBack, halfZ } = sampleGripSection(v);
  const cx = (xFront + xBack) * 0.5;
  const rx = (xFront - xBack) * 0.5 + extraOffset;
  const hz = halfZ + extraOffset;
  const cosT = Math.cos(theta);
  const sinT = Math.sin(theta);

  // Smooth C2 squircle-to-stadium radial projection (zero infinite derivatives anywhere!)
  // Uses exact analytical rounded-box radial function `r(theta)` via smooth Lp-norm on (cos, sin):
  //   px = rx * cosT / (|cosT|^p + |sinT|^p)^(1/p), pz = hz * sinT / (|cosT|^p + |sinT|^p)^(1/p)
  // Because `cosT` and `sinT` are linear (NOT raised to <1 power!), dx/dtheta and dz/dtheta
  // are 100% smooth, uniform, and strictly finite across theta = PI/2 & 3*PI/2!
  const p = 2.65;
  const lpNorm = Math.pow(
    Math.pow(Math.abs(cosT), p) + Math.pow(Math.abs(sinT), p),
    1 / p
  );
  const ux = cosT / lpNorm;
  const uz = sinT / lpNorm;

  // Subtle anatomical cross-section taper: slightly slimmer frontstrap than backstrap
  const frontTaper = ux > 0 ? 1.0 - 0.065 * ux : 1.0 + 0.02 * (-ux);
  const px = cx + rx * ux;
  const pz = hz * frontTaper * uz;
  return { x: px, y, z: pz };
}

/**
 * Watertight, outward-facing 3D lofted ergonomic grip core seamlessly bridging frame to magwell.
 */
function createLoftedErgonomicGrip(rows = 40, radialSegs = 48) {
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
      uvs[idx * 2] = u * 2.4;
      uvs[idx * 2 + 1] = v * 2.4;
    }
  }

  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < radialSegs; c++) {
      const a = r * cols + c;
      const b = (r + 1) * cols + c;
      const d = (r + 1) * cols + (c + 1);
      const e = r * cols + (c + 1);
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
 * Flush, surface-hugging contoured stippled grip panels sampled directly from `sampleGripSurfacePoint`.
 */
function createMatedStipplePanel(side = 1, rows = 26, cols = 20) {
  const positions = new Float32Array(rows * cols * 3);
  const uvs = new Float32Array(rows * cols * 2);
  const indices = [];

  const vMin = 0.21;
  const vMax = 0.90;
  const baseTheta = side > 0 ? Math.PI * 0.5 : Math.PI * 1.5;

  for (let r = 0; r < rows; r++) {
    const rv = r / (rows - 1);
    const v = THREE.MathUtils.lerp(vMin, vMax, rv);
    // Fuller, well-balanced teardrop grip scale envelope hugging the palm swell
    const endEnvelope = Math.pow(Math.sin(rv * Math.PI), 0.28);
    const span = (0.36 + 0.08 * endEnvelope) * Math.PI;

    for (let c = 0; c < cols; c++) {
      const cu = c / (cols - 1);
      const theta = baseTheta + (cu - 0.5) * span * (side > 0 ? -1 : 1);

      const edgeDist = Math.min(rv, 1 - rv, cu, 1 - cu);
      const bevel = Math.min(1, edgeDist / 0.11);
      const smoothBevel = bevel * bevel * (3 - 2 * bevel);
      // Clean clearance above lofted grip core (0.0028 at perimeter -> 0.0098 across face: zero z-fighting!)
      const offset = 0.0028 + smoothBevel * 0.0070;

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
 * Chamfered double-stack magazine steel tube sized cleanly inside the full-size grip walls.
 */
function createChamferedMagTubeGeo(height = 0.78) {
  const s = new THREE.Shape();
  const hw = 0.136;
  const hd = 0.068;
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
 * Builds the proportion-corrected, CAD-balanced Swiss industrial slide pistol (KALT 09).
 * Preserves all existing materials, textures, finishes, and design language identically.
 */
export function createProceduralPistol(maxAnisotropy = 16) {
  const mats = createPistolMaterials(maxAnisotropy);

  const root = new THREE.Group();
  root.name = 'KALT09_Root';

  // Wrist-centered recoil pivot aligned with the refined grip web!
  const recoilPivot = new THREE.Group();
  recoilPivot.name = 'RecoilPivot';
  recoilPivot.position.set(-0.48, -0.14, 0);
  root.add(recoilPivot);

  const body = new THREE.Group();
  body.name = 'PistolBody';
  body.position.set(0.48, 0.14, 0);
  recoilPivot.add(body);

  // =========================================================================
  // 1. PROPORTION-CORRECTED SLEEK CNC UPPER SLIDE ASSEMBLY
  // =========================================================================
  const slide = new THREE.Group();
  slide.name = 'Slide';
  body.add(slide);

  const fullProfile = createSculptedSlideProfile('full');
  const portProfile = createSculptedSlideProfile('port');
  const noseProfile = createSculptedSlideProfile('nose');

  // Rear slide block (-0.96 to -0.085)
  const rearSlide = new THREE.Mesh(
    extrudeSlideSection(fullProfile, -0.96, -0.085, 0.004, 4),
    mats.slideDLC
  );
  rearSlide.castShadow = true;
  rearSlide.receiveShadow = true;
  slide.add(rearSlide);

  // Crisply proportioned ejection port section (-0.090 to +0.275, length 0.365)
  const portSlide = new THREE.Mesh(
    extrudeSlideSection(portProfile, -0.090, 0.275, 0.0018, 2),
    mats.slideDLC
  );
  portSlide.castShadow = true;
  portSlide.receiveShadow = true;
  slide.add(portSlide);

  // Chamfered ejection-port rim rails
  const portFrontRim = new THREE.Mesh(
    new THREE.BoxGeometry(0.013, 0.138, 0.015),
    mats.slideBevelSteel
  );
  portFrontRim.position.set(0.272, 0.250, 0.124);
  portFrontRim.rotation.z = -0.07;
  slide.add(portFrontRim);

  const portLowerLip = new THREE.Mesh(
    new THREE.BoxGeometry(0.365, 0.013, 0.015),
    mats.slideBevelSteel
  );
  portLowerLip.position.set(0.092, 0.172, 0.124);
  slide.add(portLowerLip);

  // Front slide block (+0.270 to +0.948)
  const frontSlide = new THREE.Mesh(
    extrudeSlideSection(fullProfile, 0.270, 0.948, 0.004, 4),
    mats.slideDLC
  );
  frontSlide.castShadow = true;
  frontSlide.receiveShadow = true;
  slide.add(frontSlide);

  // Sleek tapered carry-cut bull-nose muzzle cap (+0.944 to +1.012)
  const noseCap = new THREE.Mesh(
    extrudeSlideSection(noseProfile, 0.944, 1.012, 0.011, 5),
    mats.slideDLC
  );
  noseCap.castShadow = true;
  slide.add(noseCap);

  [-1, 1].forEach((side) => {
    const carryBevel = new THREE.Mesh(
      new THREE.BoxGeometry(0.115, 0.044, 0.016),
      mats.slideBevelSteel
    );
    carryBevel.position.set(0.958, 0.118, side * 0.120);
    carryBevel.rotation.y = side * -0.22;
    carryBevel.rotation.z = 0.16;
    slide.add(carryBevel);
  });

  // Barrel bushing ring & guide-rod muzzle tunnel (aligned on BORE_Y & GUIDE_Y!)
  const bushingOuter = new THREE.Mesh(
    new THREE.TorusGeometry(0.066, 0.010, 18, 40),
    mats.slideBevelSteel
  );
  bushingOuter.rotation.y = Math.PI / 2;
  bushingOuter.position.set(1.019, BORE_Y, 0);
  slide.add(bushingOuter);

  const guideTunnel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.033, 0.033, 0.048, 24),
    mats.cavityDark
  );
  guideTunnel.rotation.z = Math.PI / 2;
  guideTunnel.position.set(1.002, GUIDE_Y, 0);
  slide.add(guideTunnel);

  const guideCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.023, 0.023, 0.013, 20),
    mats.machinedSteel
  );
  guideCap.rotation.z = Math.PI / 2;
  guideCap.position.set(1.019, GUIDE_Y, 0);
  slide.add(guideCap);

  // Fluted rear striker backplate scaled cleanly to sleeker slide height
  const backplate = new THREE.Mesh(
    new THREE.BoxGeometry(0.018, 0.205, 0.172),
    mats.slideSerration
  );
  backplate.position.set(-0.964, 0.212, 0);
  slide.add(backplate);

  for (let i = 0; i < 4; i++) {
    const bpRib = new THREE.Mesh(
      new THREE.BoxGeometry(0.008, 0.010, 0.146),
      mats.slideBevelSteel
    );
    bpRib.position.set(-0.974, 0.154 + i * 0.037, 0);
    slide.add(bpRib);
  }

  // Top CNC anti-glare sight rib — cleanly segmented so it NEVER overlaps the optic cover plate,
  // open ejection port, or forward barrel-vent slots (eliminates all top-deck z-fighting!)
  // Slide top surface with bevel is strictly at y = 0.3480; ribs sit cleanly at top y = 0.3502.
  [
    [-0.768, 0.105], // short rear segment between rear sight (-0.82) & optic plate (-0.715)
    [-0.192, 0.190], // clean segment between optic plate (-0.288) & ejection port (-0.092)
    [0.348, 0.130],  // forward rib before 1st barrel vent
    [0.492, 0.044],  // rib bridge between 1st & 2nd vents
    [0.638, 0.044],  // rib bridge between 2nd & 3rd vents
    [0.822, 0.118],  // rib segment between 3rd vent & front sight
  ].forEach(([rx, rLen]) => {
    const seg = new THREE.Mesh(
      new THREE.BoxGeometry(rLen, 0.0044, 0.092),
      mats.slideSerration
    );
    seg.position.set(rx, 0.3480, 0);
    slide.add(seg);
  });

  // Recessed optic-ready cover plate (strictly separate non-coplanar height: top y = 0.3526!)
  const opticPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.422, 0.0052, 0.144),
    mats.slideDLC
  );
  opticPlate.position.set(-0.50, 0.3500, 0);
  slide.add(opticPlate);

  // Subtle dark machined optic-cut seam grooves strictly framing front & back edges of plate
  [-0.713, -0.287].forEach((sx) => {
    const seam = new THREE.Mesh(
      new THREE.BoxGeometry(0.0055, 0.0056, 0.150),
      mats.cavityDark
    );
    seam.position.set(sx, 0.3504, 0);
    slide.add(seam);
  });

  // Twin 6-lobe Torx fasteners seated cleanly proud of opticPlate top (y = 0.3526)
  [-0.046, 0.046].forEach((sz) => {
    const torx = createTorxFastener(mats, 0.0145, 0.0055);
    torx.position.set(-0.39, 0.3516, sz);
    slide.add(torx);
  });

  // Forward top CNC barrel-glint lightening ports (strictly tiered Y: slide 0.3480 -> frame 0.3504 -> glint 0.3514)
  [0.42, 0.565, 0.71].forEach((wx) => {
    const portFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.098, 0.0048, 0.088),
      mats.cavityDark
    );
    portFrame.position.set(wx, 0.3480, 0);
    slide.add(portFrame);

    const barrelGlint = new THREE.Mesh(
      new THREE.BoxGeometry(0.076, 0.0024, 0.060),
      mats.barrelPVD
    );
    barrelGlint.position.set(wx, 0.3502, 0);
    slide.add(barrelGlint);
  });

  // Continuous machined satin hip-crease & subtle recessed flank flute
  [-1, 1].forEach((side) => {
    const hipTrim = new THREE.Mesh(
      new THREE.BoxGeometry(1.86, 0.009, 0.009),
      mats.slideBevelSteel
    );
    hipTrim.position.set(0.01, 0.144, side * 0.131);
    slide.add(hipTrim);

    const fluteBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.018, 0.008),
      mats.slideSerration
    );
    fluteBar.position.set(0.09, 0.114, side * 0.133);
    slide.add(fluteBar);
  });

  // High-definition CNC angled cocking serrations scaled to sleek slide height
  const addCncSerrationBank = (startX, count, spacing) => {
    for (let i = 0; i < count; i++) {
      const sx = startX + i * spacing;
      [-1, 1].forEach((side) => {
        const trough = new THREE.Mesh(
          new THREE.BoxGeometry(0.021, 0.130, 0.016),
          mats.slideSerration
        );
        trough.position.set(sx, 0.214, side * 0.125);
        trough.rotation.z = -0.23;
        slide.add(trough);

        const land = new THREE.Mesh(
          new THREE.BoxGeometry(0.012, 0.128, 0.011),
          mats.slideBevelSteel
        );
        land.position.set(sx + spacing * 0.46, 0.214, side * 0.1285);
        land.rotation.z = -0.23;
        slide.add(land);

        const topTooth = new THREE.Mesh(
          new THREE.BoxGeometry(0.014, 0.054, 0.011),
          mats.slideSerration
        );
        topTooth.position.set(sx + 0.011, 0.312, side * 0.104);
        topTooth.rotation.x = side * 0.62;
        topTooth.rotation.z = -0.19;
        slide.add(topTooth);
      });
    }
  };
  addCncSerrationBank(-0.87, 7, 0.054);
  addCncSerrationBank(0.45, 6, 0.054);

  // Laser-etched industrial slide nomenclature markings (cleanly proud of z=0.1310 slide waist!)
  const rightSlideMark = new THREE.Mesh(
    new THREE.PlaneGeometry(0.30, 0.072),
    mats.slideDecalRight
  );
  rightSlideMark.position.set(-0.34, 0.192, 0.1322);
  slide.add(rightSlideMark);

  const leftSlideMark = new THREE.Mesh(
    new THREE.PlaneGeometry(0.44, 0.108),
    mats.slideDecalLeft
  );
  leftSlideMark.position.set(0.08, 0.214, -0.1322);
  leftSlideMark.rotation.y = Math.PI;
  slide.add(leftSlideMark);

  // External beveled extractor claw + spring pin + flush loaded-chamber witness mark
  const extractor = new THREE.Mesh(
    new THREE.BoxGeometry(0.150, 0.036, 0.018),
    mats.controlsSteel
  );
  extractor.position.set(-0.168, 0.228, 0.126);
  slide.add(extractor);

  const extractorPin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0085, 0.0085, 0.013, 14),
    mats.machinedSteel
  );
  extractorPin.position.set(-0.185, 0.314, 0.095);
  slide.add(extractorPin);

  const lciBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.026, 0.008, 0.006),
    mats.safetyOrange
  );
  lciBar.position.set(-0.112, 0.228, 0.136);
  slide.add(lciBar);

  // Compact low-profile dovetail combat rear & front sights (refined height, never chunky!)
  const rearSightGroup = new THREE.Group();
  rearSightGroup.position.set(-0.855, 0.348, 0);

  const rearBladeShape = new THREE.Shape();
  rearBladeShape.moveTo(-0.052, 0);
  rearBladeShape.lineTo(0.046, 0);
  rearBladeShape.lineTo(0.020, 0.045);
  rearBladeShape.lineTo(-0.038, 0.045);
  rearBladeShape.closePath();

  const rearBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.102, 0.013, 0.134),
    mats.slideSerration
  );
  rearBase.position.y = 0.0065;
  rearSightGroup.add(rearBase);

  const rearPostGeo = extrudeCentered(rearBladeShape, 0.042, 0.003, 0.003, 2);
  [-0.044, 0.044].forEach((zOff) => {
    const post = new THREE.Mesh(rearPostGeo, mats.slideSerration);
    post.position.set(0, 0.008, zOff);
    rearSightGroup.add(post);
  });
  slide.add(rearSightGroup);

  const frontSightGroup = new THREE.Group();
  frontSightGroup.position.set(0.895, 0.348, 0);

  const frontBladeShape = new THREE.Shape();
  frontBladeShape.moveTo(-0.046, 0);
  frontBladeShape.lineTo(0.042, 0);
  frontBladeShape.lineTo(0.031, 0.044);
  frontBladeShape.lineTo(-0.019, 0.044);
  frontBladeShape.closePath();

  const frontBlade = new THREE.Mesh(
    extrudeCentered(frontBladeShape, 0.026, 0.003, 0.003, 2),
    mats.slideSerration
  );
  frontSightGroup.add(frontBlade);

  const fiberRod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0085, 0.0085, 0.062, 16),
    mats.safetyOrange
  );
  fiberRod.rotation.z = Math.PI / 2;
  fiberRod.position.set(0.007, 0.031, 0);
  frontSightGroup.add(fiberRod);
  slide.add(frontSightGroup);

  // =========================================================================
  // 2. FLUTED RIFLED PVD MATCH BARREL & PROPORTIONED CHAMBER HOOD
  // =========================================================================
  const barrelPivot = new THREE.Group();
  barrelPivot.name = 'Barrel';
  barrelPivot.position.set(-0.04, 0.150, 0);
  body.add(barrelPivot);

  const barrelLocal = new THREE.Group();
  barrelLocal.position.set(0.04, -0.150, 0);
  barrelPivot.add(barrelLocal);

  // Chamber hood sized precisely to the 0.365 ejection port!
  const hoodShape = new THREE.Shape();
  hoodShape.moveTo(-0.082, 0.150);
  hoodShape.lineTo(0.268, 0.150);
  hoodShape.lineTo(0.268, 0.304);
  hoodShape.lineTo(0.232, 0.330);
  hoodShape.lineTo(-0.072, 0.330);
  hoodShape.lineTo(-0.082, 0.316);
  hoodShape.closePath();

  const hoodMesh = new THREE.Mesh(
    extrudeCentered(hoodShape, 0.180, 0.009, 0.009, 3),
    mats.barrelPVD
  );
  hoodMesh.castShadow = true;
  hoodMesh.receiveShadow = true;
  barrelLocal.add(hoodMesh);

  const chamberMark = new THREE.Mesh(
    new THREE.PlaneGeometry(0.21, 0.105),
    mats.chamberDecal
  );
  chamberMark.position.set(0.095, 0.246, 0.101);
  barrelLocal.add(chamberMark);

  const hoodRecess = new THREE.Mesh(
    new THREE.BoxGeometry(0.21, 0.007, 0.104),
    mats.slideBevelSteel
  );
  hoodRecess.position.set(0.09, 0.338, 0);
  barrelLocal.add(hoodRecess);

  const hoodSideStep = new THREE.Mesh(
    new THREE.BoxGeometry(0.27, 0.024, 0.012),
    mats.controlsSteel
  );
  hoodSideStep.position.set(0.095, 0.194, 0.095);
  barrelLocal.add(hoodSideStep);

  const barrelPts = [
    new THREE.Vector2(0.041, 0.20),
    new THREE.Vector2(0.041, 1.008),
    new THREE.Vector2(0.052, 1.038),
    new THREE.Vector2(0.061, 1.038),
    new THREE.Vector2(0.064, 1.022),
    new THREE.Vector2(0.064, 0.22),
    new THREE.Vector2(0.041, 0.22),
  ];
  const barrelGeo = new THREE.LatheGeometry(barrelPts, 40);
  barrelGeo.rotateZ(-Math.PI / 2);
  const barrelTube = new THREE.Mesh(barrelGeo, mats.barrelPVD);
  barrelTube.position.set(0, BORE_Y, 0);
  barrelTube.castShadow = true;
  barrelLocal.add(barrelTube);

  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const flute = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0075, 0.0075, 0.62, 12),
      mats.slideSerration
    );
    flute.rotation.z = Math.PI / 2;
    flute.position.set(
      0.62,
      BORE_Y + Math.cos(angle) * 0.061,
      Math.sin(angle) * 0.061
    );
    barrelLocal.add(flute);
  }

  const crownRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.056, 0.004, 14, 36),
    mats.machinedSteel
  );
  crownRing.rotation.y = Math.PI / 2;
  crownRing.position.set(1.036, BORE_Y, 0);
  barrelLocal.add(crownRing);

  const boreCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0415, 0.0415, 0.78, 28),
    mats.cavityDark
  );
  boreCore.rotation.z = Math.PI / 2;
  boreCore.position.set(0.61, BORE_Y, 0);
  barrelLocal.add(boreCore);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const land = new THREE.Mesh(
      new THREE.BoxGeometry(0.20, 0.0055, 0.0055),
      mats.controlsSteel
    );
    land.position.set(0.91, BORE_Y + Math.cos(a) * 0.039, Math.sin(a) * 0.039);
    land.rotation.x = a;
    barrelLocal.add(land);
  }

  // Live feeding 9×19mm cartridge aligned cleanly to BORE_Y
  const chamberRound = createNineMmCartridge(mats, true);
  chamberRound.position.set(-0.08, BORE_Y, 0);
  chamberRound.visible = false;
  barrelLocal.add(chamberRound);

  // =========================================================================
  // 3. HELICAL STAINLESS RECOIL SPRING & GUIDE ROD (aligned to GUIDE_Y)
  // =========================================================================
  const guideRodGroup = new THREE.Group();
  guideRodGroup.name = 'GuideRod';

  const rodShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.019, 0.019, 0.80, 20),
    mats.controlsSteel
  );
  rodShaft.rotation.z = Math.PI / 2;
  rodShaft.position.set(0.55, GUIDE_Y, 0);
  guideRodGroup.add(rodShaft);

  const helixCurve = new HelixCurve(0.027, 0.68, 16.0);
  const springGeo = new THREE.TubeGeometry(helixCurve, 240, 0.0048, 8, false);
  const springMesh = new THREE.Mesh(springGeo, mats.machinedSteel);
  springMesh.position.set(0.24, GUIDE_Y, 0);
  guideRodGroup.add(springMesh);

  const springCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.029, 0.029, 0.026, 22),
    mats.slideBevelSteel
  );
  springCollar.rotation.z = Math.PI / 2;
  springCollar.position.set(0.935, GUIDE_Y, 0);
  guideRodGroup.add(springCollar);

  body.add(guideRodGroup);

  // =========================================================================
  // 4. UNIFIED BILLET LOWER FRAME, SCULPTED GRIP TRANSITION & REFINED GUARD
  // =========================================================================
  const frame = new THREE.Group();
  frame.name = 'Frame';
  body.add(frame);

  // Unified Lower Receiver Chassis:
  //   - Fuller, properly proportioned vertical thickness beneath the sleeker slide
  //   - Clean tapered dust-cover nose terminating cleanly right beneath carry-cut slide bevel
  //   - Smooth organic sweeping concave beaver-tail tang flowing DIRECTLY down into the grip web
  //     (zero harsh 90° flat plank seam!)
  const chassisShape = new THREE.Shape();
  chassisShape.moveTo(-0.985, 0.074);                                    // beaver tail upper tip
  chassisShape.lineTo(0.945, 0.074);                                     // top frame rail under slide
  chassisShape.lineTo(0.972, 0.032);                                     // crisp tapered nose bevel
  chassisShape.lineTo(0.922, -0.056);                                    // dust cover bottom front
  chassisShape.lineTo(0.320, -0.056);                                    // under-rail bottom flat
  chassisShape.quadraticCurveTo(0.280, -0.056, 0.255, -0.082);           // smooth fillet to receiver belly
  chassisShape.lineTo(-0.220, -0.082);                                   // solid receiver underside above trigger
  chassisShape.quadraticCurveTo(-0.285, -0.084, -0.325, -0.148);         // seamless web into frontstrap tang!
  chassisShape.lineTo(-0.740, -0.148);                                   // solid core uniting frame & upper grip
  chassisShape.bezierCurveTo(-0.770, -0.052, -0.855, 0.032, -0.985, 0.052); // sculpted concave beaver tail web!
  chassisShape.closePath();

  const chassisMesh = new THREE.Mesh(
    extrudeCentered(chassisShape, 0.222, 0.012, 0.012, 4), // 0.246 outer width — flush structural mass under 0.268 slide!
    mats.frameAnodized
  );
  chassisMesh.castShadow = true;
  chassisMesh.receiveShadow = true;
  frame.add(chassisMesh);

  // 4-slot chamfered MIL-STD-1913 Picatinny under-rail aligned cleanly along dust cover
  const lugShape = new THREE.Shape();
  lugShape.moveTo(-0.044, 0.013);
  lugShape.lineTo(0.044, 0.013);
  lugShape.lineTo(0.034, -0.015);
  lugShape.lineTo(-0.034, -0.015);
  lugShape.closePath();
  const lugGeo = extrudeCentered(lugShape, 0.206, 0.003, 0.003, 2);

  for (let i = 0; i < 4; i++) {
    const lug = new THREE.Mesh(lugGeo, mats.controlsSteel);
    lug.position.set(0.415 + i * 0.132, -0.068, 0);
    frame.add(lug);
  }

  [-1, 1].forEach((side) => {
    const sideRail = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.024, 0.018),
      mats.controlsSteel
    );
    sideRail.position.set(0.61, -0.020, side * 0.124);
    frame.add(sideRail);

    const thumbShelf = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.032, 0.016),
      mats.slideBevelSteel
    );
    thumbShelf.position.set(0.37, 0.016, side * 0.125);
    frame.add(thumbShelf);
  });

  // PROPORTION-CORRECTED TRIGGER GUARD:
  //   - Refined, tight authentic 9mm match aperture (~0.42 × 0.196, NOT a giant boxy handle!)
  //   - Consistent, muscular ~0.046 wall thickness & 0.132 side-to-side 3D width
  //   - Sleek raked front bow & crisp double-undercut seamlessly uniting with frontstrap tang!
  const guardShape = new THREE.Shape();
  guardShape.moveTo(-0.275, -0.068);
  guardShape.lineTo(0.285, -0.048);
  guardShape.quadraticCurveTo(0.312, -0.052, 0.305, -0.095);   // smooth junction with dust cover
  guardShape.lineTo(0.268, -0.258);                            // sleek raked front face
  guardShape.quadraticCurveTo(0.254, -0.314, 0.190, -0.314);   // natural curved lower-front corner
  guardShape.lineTo(-0.185, -0.314);                           // taut horizontal lower bow
  guardShape.quadraticCurveTo(-0.262, -0.314, -0.302, -0.244); // double-undercut curve into grip frontstrap!
  guardShape.lineTo(-0.320, -0.155);
  guardShape.closePath();

  const guardHole = new THREE.Path();
  guardHole.moveTo(-0.205, -0.080);
  guardHole.lineTo(0.215, -0.080);
  guardHole.quadraticCurveTo(0.236, -0.080, 0.232, -0.112);
  guardHole.lineTo(0.212, -0.232);
  guardHole.quadraticCurveTo(0.205, -0.268, 0.165, -0.268);
  guardHole.lineTo(-0.172, -0.268);
  guardHole.quadraticCurveTo(-0.228, -0.268, -0.236, -0.212);
  guardHole.quadraticCurveTo(-0.242, -0.138, -0.205, -0.080);
  guardHole.closePath();
  guardShape.holes.push(guardHole);

  const guardMesh = new THREE.Mesh(
    extrudeCentered(guardShape, 0.106, 0.013, 0.013, 4), // 0.132 solid 3D width!
    mats.frameAnodized
  );
  guardMesh.castShadow = true;
  guardMesh.receiveShadow = true;
  frame.add(guardMesh);

  // Subtle flush front trigger-guard indexing grooves aligned to raked front face
  for (let i = 0; i < 3; i++) {
    const gSer = new THREE.Mesh(
      new THREE.BoxGeometry(0.008, 0.012, 0.100),
      mats.slideSerration
    );
    gSer.position.set(0.292 - i * 0.009, -0.132 - i * 0.042, 0);
    gSer.rotation.z = -0.22;
    frame.add(gSer);
  }

  // WATERTIGHT, TAUT, PROPORTION-CORRECTED 3D LOFTED ERGONOMIC GRIP CORE
  const loftedGripGeo = createLoftedErgonomicGrip(40, 48);
  const gripMesh = new THREE.Mesh(loftedGripGeo, mats.frameAnodized);
  gripMesh.castShadow = true;
  gripMesh.receiveShadow = true;
  frame.add(gripMesh);

  // MATED CONTOURED STIPPLE GRIP SCALES + SYMMETRIC 6-LOBE TORX FASTENERS
  [-1, 1].forEach((side) => {
    const panelGeo = createMatedStipplePanel(side, 26, 20);
    const panel = new THREE.Mesh(panelGeo, mats.gripStipple);
    panel.castShadow = true;
    panel.receiveShadow = true;
    frame.add(panel);

    const baseTheta = side > 0 ? Math.PI * 0.5 : Math.PI * 1.5;
    [0.32, 0.77].forEach((sv) => {
      const sp = sampleGripSurfacePoint(sv, baseTheta, 0.0112);
      const torx = createTorxFastener(mats, 0.0175, 0.0070);
      torx.rotation.x = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      torx.position.set(sp.x, sp.y, sp.z);
      frame.add(torx);
    });
  });

  // SLEEK LOW-PROFILE FLARED BILLET MAGWELL COLLAR matched cleanly to the fuller grip base
  const botSec = sampleGripSection(1.0);
  const magwellShape = new THREE.Shape();
  magwellShape.moveTo(botSec.xFront + 0.006, -0.878);
  magwellShape.lineTo(botSec.xFront + 0.026, -0.916);
  magwellShape.lineTo(botSec.xFront + 0.012, -0.938);
  magwellShape.lineTo(botSec.xBack - 0.012, -0.938);
  magwellShape.lineTo(botSec.xBack - 0.026, -0.916);
  magwellShape.lineTo(botSec.xBack - 0.006, -0.878);
  magwellShape.closePath();

  const magwellCollar = new THREE.Mesh(
    extrudeCentered(magwellShape, 0.286, 0.012, 0.012, 4),
    mats.controlsSteel
  );
  magwellCollar.castShadow = true;
  frame.add(magwellCollar);

  const magwellCenterX = (botSec.xFront + botSec.xBack) * 0.5;
  const magwellHole = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.056, 0.184),
    mats.cavityDark
  );
  magwellHole.position.set(magwellCenterX, -0.916, 0);
  frame.add(magwellHole);

  // MECHANICALLY ALIGNED CROSS-PINS (true internal locking-block, trigger & sear axes!)
  [
    [0.032, -0.022, 0.252], // trigger pivot pin (aligned directly above trigger!)
    [0.032, 0.034, 0.252],  // locking block pin (co-axial above trigger pin!)
    [-0.68, 0.012, 0.250],  // rear sear housing pin (flush inside tang!)
  ].forEach(([px, py, pw]) => {
    const pin = createMachinedPin(mats, 0.0145, pw);
    pin.position.set(px, py, 0);
    frame.add(pin);
  });

  // Sculpted Takedown Lever aligned cleanly over front trigger-guard junction
  const takedownPin = createMachinedPin(mats, 0.024, 0.264);
  takedownPin.position.set(0.192, 0.014, 0);
  frame.add(takedownPin);

  const takedownTab = new THREE.Mesh(
    new THREE.BoxGeometry(0.122, 0.026, 0.020),
    mats.slideBevelSteel
  );
  takedownTab.position.set(0.145, 0.014, 0.133);
  frame.add(takedownTab);

  // Ambidextrous Low-Profile Slide Stop Lever aligned with slide rail notch
  const slideStop = new THREE.Group();
  slideStop.name = 'SlideStop';
  slideStop.position.set(-0.08, 0.050, 0);
  [-1, 1].forEach((side) => {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.022, 0.015),
      mats.controlsSteel
    );
    bar.position.set(-0.105, 0, side * 0.133);
    slideStop.add(bar);

    const paddle = new THREE.Mesh(
      new THREE.BoxGeometry(0.080, 0.036, 0.021),
      mats.slideBevelSteel
    );
    paddle.position.set(-0.215, 0.007, side * 0.138);
    slideStop.add(paddle);
  });
  frame.add(slideStop);

  // Serrated Magazine Release Button nestled cleanly in the sculpted undercut web
  const magRelease = new THREE.Group();
  magRelease.name = 'MagRelease';
  magRelease.position.set(-0.278, -0.142, 0);
  const magRelBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.062, 0.044, 0.276),
    mats.slideBevelSteel
  );
  magRelease.add(magRelBody);
  for (let i = -1; i <= 1; i++) {
    const rib = new THREE.Mesh(
      new THREE.BoxGeometry(0.009, 0.038, 0.282),
      mats.slideSerration
    );
    rib.position.x = i * 0.016;
    magRelease.add(rib);
  }
  frame.add(magRelease);

  // =========================================================================
  // 5. PROPORTIONED SKELETONIZED FLAT-FACE MATCH TRIGGER
  //    (Pivots directly from trigger pin axis (0.032, -0.022), sized cleanly
  //    inside the refined trigger guard with realistic finger clearance!)
  // =========================================================================
  const trigger = new THREE.Group();
  trigger.name = 'Trigger';
  trigger.position.set(0.032, -0.044, 0);
  body.add(trigger);

  const triggerShape = new THREE.Shape();
  triggerShape.moveTo(-0.026, 0.018);
  triggerShape.lineTo(0.030, 0.018);
  triggerShape.lineTo(0.050, -0.186);
  triggerShape.lineTo(0.022, -0.208);
  triggerShape.lineTo(-0.006, -0.194);
  triggerShape.lineTo(-0.020, -0.048);
  triggerShape.closePath();

  const triggerSlot = new THREE.Path();
  triggerSlot.moveTo(0.002, -0.062);
  triggerSlot.lineTo(0.022, -0.062);
  triggerSlot.lineTo(0.031, -0.165);
  triggerSlot.lineTo(0.012, -0.165);
  triggerSlot.closePath();
  triggerShape.holes.push(triggerSlot);

  const triggerShoe = new THREE.Mesh(
    extrudeCentered(triggerShape, 0.052, 0.0045, 0.0045, 3),
    mats.slideBevelSteel
  );
  triggerShoe.castShadow = true;
  trigger.add(triggerShoe);

  const safetyBlade = new THREE.Mesh(
    new THREE.BoxGeometry(0.013, 0.134, 0.014),
    mats.safetyOrange
  );
  safetyBlade.position.set(0.045, -0.114, 0);
  safetyBlade.rotation.z = 0.095;
  trigger.add(safetyBlade);

  // =========================================================================
  // 6. CHAMFERED DOUBLE-STACK STEEL MAGAZINE & SLEEK FLUSH BASEPAD
  // =========================================================================
  const magAnchor = new THREE.Group();
  magAnchor.name = 'MagazineAnchor';
  magAnchor.position.set(MAG_ANCHOR_X, MAG_ANCHOR_Y, 0);
  magAnchor.rotation.z = -GRIP_ANGLE; // -18.5° exact grip chute axis
  body.add(magAnchor);

  const magazine = new THREE.Group();
  magazine.name = 'Magazine';
  magAnchor.add(magazine);

  const magBody = new THREE.Mesh(createChamferedMagTubeGeo(0.78), mats.magSteel);
  magBody.position.set(0, -0.045, 0);
  magBody.castShadow = true;
  magazine.add(magBody);

  const magCatchNotch = new THREE.Mesh(
    new THREE.BoxGeometry(0.038, 0.044, 0.140),
    mats.cavityDark
  );
  magCatchNotch.position.set(0.094, 0.16, 0);
  magazine.add(magCatchNotch);

  [-1, 1].forEach((side) => {
    const lip = new THREE.Mesh(
      new THREE.BoxGeometry(0.220, 0.066, 0.018),
      mats.magSteel
    );
    lip.position.set(-0.01, 0.375, side * 0.048);
    lip.rotation.x = side * -0.22;
    magazine.add(lip);
  });

  const feedCavity = new THREE.Mesh(
    new THREE.BoxGeometry(0.210, 0.050, 0.094),
    mats.cavityDark
  );
  feedCavity.position.set(0, 0.382, 0);
  magazine.add(feedCavity);

  const follower = new THREE.Mesh(
    new THREE.BoxGeometry(0.198, 0.032, 0.088),
    mats.safetyOrange
  );
  follower.position.set(0, 0.372, 0);
  magazine.add(follower);

  const magRound = createNineMmCartridge(mats, true);
  magRound.position.set(-0.118, 0.415, 0);
  magRound.rotation.z = 0.33;
  magazine.add(magRound);

  const witnessMeshes = [];
  for (let i = 0; i < 6; i++) {
    const hole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.012, 14),
      mats.brass
    );
    hole.rotation.z = Math.PI / 2;
    hole.position.set(-0.135, -0.33 + i * 0.106, 0);
    magazine.add(hole);
    witnessMeshes.push(hole);
  }

  // Sleek low-profile CNC billet basepad scaled cleanly to the full-size grip base
  const basepadShape = new THREE.Shape();
  basepadShape.moveTo(-0.232, -0.044);
  basepadShape.lineTo(0.246, -0.044);
  basepadShape.lineTo(0.268, -0.004);
  basepadShape.lineTo(0.230, 0.038);
  basepadShape.lineTo(-0.232, 0.038);
  basepadShape.lineTo(-0.254, -0.004);
  basepadShape.closePath();

  const basepad = new THREE.Mesh(
    extrudeCentered(basepadShape, 0.228, 0.010, 0.010, 4),
    mats.controlsSteel
  );
  basepad.position.set(-0.010, -0.510, 0);
  basepad.rotation.z = GRIP_ANGLE;
  basepad.castShadow = true;
  magazine.add(basepad);

  [-1, 1].forEach((side) => {
    for (let k = -1; k <= 1; k++) {
      const bCut = new THREE.Mesh(
        new THREE.BoxGeometry(0.018, 0.034, 0.011),
        mats.slideSerration
      );
      bCut.position.set(-0.010 + k * 0.056, -0.510, side * 0.121);
      bCut.rotation.z = GRIP_ANGLE;
      magazine.add(bCut);
    }
  });

  const baseDetent = new THREE.Mesh(
    new THREE.CylinderGeometry(0.020, 0.020, 0.008, 18),
    mats.machinedSteel
  );
  baseDetent.position.set(-0.010, -0.558, 0);
  baseDetent.rotation.z = GRIP_ANGLE;
  magazine.add(baseDetent);

  // =========================================================================
  // 7. WORLD-SPACE EJECTED BRASS SHELL + SHADOW + BOUNCE RINGS + PROJECTILE
  // =========================================================================
  const worldFx = new THREE.Group();
  worldFx.name = 'WorldBallisticFX';

  const ejectedShell = createNineMmCartridge(mats, false);
  ejectedShell.name = 'EjectedShell';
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
  // 8. SURGICAL ARCHITECTURAL MUZZLE IMPULSE (aligned precisely on BORE_Y!)
  // =========================================================================
  const muzzleImpulse = new THREE.Group();
  muzzleImpulse.name = 'MuzzleImpulse';
  muzzleImpulse.position.set(1.045, BORE_Y, 0);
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
