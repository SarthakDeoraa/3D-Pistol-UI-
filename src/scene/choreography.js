import * as THREE from 'three';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;

const smoothstep = (edge0, edge1, x) => {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};

const smootherstep = (edge0, edge1, x) => {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * t * (t * (t * 6 - 15) + 10);
};

const easeOutCubic = (t) => 1 - Math.pow(1 - clamp01(t), 3);
const easeInCubic = (t) => Math.pow(clamp01(t), 3);
const easeInQuad = (t) => {
  const c = clamp01(t);
  return c * c;
};

/**
 * Smooth weighted impulse peak: rises cleanly over [a, peak], decays over [peak, b].
 */
function impulseCurve(t, a, peak, b) {
  if (t <= a || t >= b) return 0;
  if (t < peak) return easeOutCubic((t - a) / (peak - a));
  return 1 - smootherstep(peak, b, t);
}

/**
 * Reusable choreography state struct (zero per-frame allocations).
 */
export function createChoreoState() {
  return {
    posX: 0.28,
    posY: 0.04,
    posZ: 0,
    rotX: 0.08,
    rotY: -0.32,
    rotZ: 0.025,
    scale: 1.04,

    camZ: 5.45,
    camY: 0.04,

    slideX: 0,
    barrelTilt: 0,
    triggerRot: 0,
    slideStopRot: 0,
    magReleaseZ: 0,
    magDrop: 0,
    magOffsetX: 0,
    magRotZ: 0,
    magRotX: 0,
    magVisible: true,
    magRoundVisible: true,
    chamberRoundVisible: false,
    chamberFeedProgress: 0,

    recoilX: 0,
    recoilY: 0,
    recoilRotZ: 0,

    muzzleLightIntensity: 0,
    flashIntensity: 0,
    shockProgress: 0,
    vaporProgress: 0,
    shellProgress: 0,
    bulletProgress: 0,

    shadowOpacity: 0.12,
    inspectWeight: 0,

    reloadStage: -1,
    fireTension: 0,
    activeChapter: 0,
  };
}

/**
 * Pure deterministic 5-Plate evaluator mapping continuous chapter progress
 * `chapters` ([c0..c4], each 0..1) into full 3D pose, mechanical reload,
 * balanced surface inspection, and firing + floor-bouncing shell physics:
 *   0 — Plate 01 / MONOLITH  (Hero)
 *   1 — Plate 02 / CYCLE     (4-Stage Mechanical Reload — centered cleanly in left 54% white stage)
 *   2 — Plate 03 / TOLERANCE (Poised Medium-Close Surface Study)
 *   3 — Plate 04 / IMPULSE   (Firing, Muzzle Flip & 3× Floor-Bouncing Brass Shell)
 *   4 — Plate 05 / SPECIMEN  (Interactive 360° Studio Plinth)
 *
 * Completely symmetric for forward AND reverse scrolling.
 */
export function evaluateChoreography(chapters, aspect, outState) {
  const c1 = clamp01(chapters[0]); // 01 Monolith
  const c2 = clamp01(chapters[1]); // 02 Cycle (Mechanical Reload)
  const c3 = clamp01(chapters[2]); // 03 Tolerance (Surface Study)
  const c4 = clamp01(chapters[3]); // 04 Impulse (Fire + Shell Floor Bounce)
  const c5 = clamp01(chapters[4]); // 05 Specimen (Interactive Plinth)

  const xScale = THREE.MathUtils.clamp((aspect - 0.72) / (1.58 - 0.72), 0.35, 1.12);
  const mobileScale = aspect < 0.9 ? 0.76 : aspect < 1.15 ? 0.88 : 1.0;

  // Exact horizontal center of the left 54% white stage in Plate 02 (charcoal panel occupies right 46%).
  // Guarantees generous white breathing room on BOTH left edge & charcoal split across all desktop viewports!
  const reloadStageX = aspect < 0.85 ? 0 : -0.70 * Math.min(aspect, 1.92);
  const reloadScale = (aspect < 1.15 ? 0.74 : 0.82) * mobileScale;

  // -------------------------------------------------------------------------
  // Base pose: Plate 01 — MONOLITH (Hero)
  // -------------------------------------------------------------------------
  let posX = 0.28 * xScale;
  let posY = 0.04;
  let posZ = 0.0;
  let rotX = 0.08;
  let rotY = -0.32;
  let rotZ = 0.025;
  let scale = 1.04 * mobileScale;
  let camZ = 5.45;
  let camY = 0.04;
  let shadowOpacity = 0.12;

  // Mechanical defaults
  let slideX = 0;
  let barrelTilt = 0;
  let triggerRot = 0;
  let slideStopRot = 0;
  let magReleaseZ = 0;
  let magDrop = 0;
  let magOffsetX = 0;
  let magRotZ = 0;
  let magRotX = 0;
  let magVisible = true;
  let magRoundVisible = true;
  let chamberRoundVisible = false;
  let chamberFeedProgress = 0;
  let recoilX = 0;
  let recoilY = 0;
  let recoilRotZ = 0;

  // Ballistic FX defaults
  let muzzleLightIntensity = 0;
  let flashIntensity = 0;
  let shockProgress = 0;
  let vaporProgress = 0;
  let shellProgress = 0;
  let bulletProgress = 0;
  let reloadStage = -1;
  let fireTension = 0;

  // -------------------------------------------------------------------------
  // Transition 01 -> 02: Hero glides cleanly to center of Left Alabaster Reload Stage
  // -------------------------------------------------------------------------
  const toReload = smootherstep(0.08, 0.96, c1);
  if (toReload > 0) {
    posX = lerp(posX, reloadStageX, toReload);
    posY = lerp(posY, 0.24, toReload);
    posZ = lerp(posZ, 0.0, toReload);
    rotX = lerp(rotX, 0.10, toReload);
    rotY = lerp(rotY, 0.36, toReload);
    rotZ = lerp(rotZ, 0.15, toReload);
    scale = lerp(scale, reloadScale, toReload);
    shadowOpacity = lerp(shadowOpacity, 0.08, toReload);
  }

  // -------------------------------------------------------------------------
  // Plate 02 — CYCLE: 4-Stage Mechanical Reload
  //   01 LOCK    (r: 0.00..0.22): Slide kicks rear, fluted barrel tilts, helical spring exposed
  //   02 EJECT   (r: 0.22..0.49): Wrist flick-cant, mag release click, spent mag drops + tumbles clear
  //   03 SEAT    (r: 0.49..0.76): Loaded brass mag arcs into magwell, tactile hesitation & palm slam
  //   04 BATTERY (r: 0.76..1.00): Slide-stop drops, live 9mm round feeds up into chamber, mass slam
  // Sticky hold spans c2 in [0..0.72]; exit handoff to Tolerance spans [0.74..1.0]
  // -------------------------------------------------------------------------
  if (c2 > 0) {
    const r = clamp01(c2 / 0.72);

    if (r < 0.22) reloadStage = 0;
    else if (r < 0.49) reloadStage = 1;
    else if (r < 0.76) reloadStage = 2;
    else reloadStage = 3;

    const lockOpen = smootherstep(0.02, 0.19, r);
    const slamShut = easeInCubic(clamp01((r - 0.78) / 0.10));
    const slideHold = clamp01(lockOpen - slamShut);
    slideX = -0.35 * slideHold;
    barrelTilt = 0.052 * slideHold;

    slideStopRot = 0.20 * smoothstep(0.14, 0.21, r) * (1 - smoothstep(0.75, 0.79, r));

    const lockKick = impulseCurve(r, 0.15, 0.185, 0.25);
    recoilX -= lockKick * 0.032;
    recoilRotZ += lockKick * 0.026;

    const portShowcase = smoothstep(0.03, 0.18, r) * (1 - smoothstep(0.84, 0.96, r));
    const ejectFlick = impulseCurve(r, 0.20, 0.30, 0.50);
    const seatHold = smoothstep(0.42, 0.54, r) * (1 - smoothstep(0.74, 0.88, r));

    posY += seatHold * 0.05 + ejectFlick * 0.035;
    rotY += portShowcase * 0.12 + ejectFlick * 0.09 + seatHold * 0.12;
    rotZ += ejectFlick * 0.14 + seatHold * 0.09;
    rotX += -ejectFlick * 0.05 - seatHold * 0.035;

    magReleaseZ = -0.030 * impulseCurve(r, 0.20, 0.245, 0.31);

    if (r < 0.22) {
      magRoundVisible = false;
      magDrop = 0;
    } else if (r >= 0.22 && r < 0.49) {
      const ejectT = clamp01((r - 0.22) / 0.25);
      const straightPhase = clamp01(ejectT / 0.36);
      const freefallPhase = clamp01((ejectT - 0.36) / 0.64);
      magDrop = -0.44 * easeInQuad(straightPhase) - 1.18 * easeInCubic(freefallPhase);
      magRotZ = -0.32 * easeInQuad(freefallPhase);
      magRotX = 0.22 * easeInQuad(freefallPhase);
      magOffsetX = -0.07 * easeInQuad(freefallPhase);
      magRoundVisible = false;
      magVisible = ejectT < 0.96;
    } else if (r >= 0.49 && r <= 0.76) {
      const seatT = clamp01((r - 0.50) / 0.24);
      let seatCurve;
      if (seatT < 0.46) {
        seatCurve = easeOutCubic(seatT / 0.46) * 0.56;
      } else if (seatT < 0.72) {
        const mid = (seatT - 0.46) / 0.26;
        seatCurve = 0.56 + mid * 0.22;
      } else {
        const slam = (seatT - 0.72) / 0.28;
        seatCurve = 0.78 + easeInCubic(slam) * 0.22;
      }

      const approachClear = clamp01((0.58 - seatCurve) / 0.58);
      magDrop = -1.38 * (1 - seatCurve);
      magRotZ = 0.15 * approachClear * approachClear;
      magOffsetX = 0.07 * approachClear * approachClear;
      magRoundVisible = true;
      magVisible = seatT > 0.03;
    } else {
      magDrop = 0;
      magRoundVisible = true;
      magVisible = true;
    }

    const seatSnap = impulseCurve(r, 0.725, 0.748, 0.805);
    recoilY += seatSnap * 0.048;
    recoilRotZ += seatSnap * 0.044;

    if (r >= 0.76 && r <= 0.885) {
      chamberRoundVisible = true;
      chamberFeedProgress = smootherstep(0.765, 0.868, r);
    }

    const batterySnap = impulseCurve(r, 0.855, 0.885, 0.975);
    recoilX += batterySnap * 0.062;
    recoilRotZ -= batterySnap * 0.052;

    // Transition out of Reload into Plate 03 Surface Tolerance (restrained, poised zoom!)
    const toMacro = smootherstep(0.74, 1.0, c2);
    if (toMacro > 0) {
      posX = lerp(posX, -0.14 * xScale, toMacro);
      posY = lerp(posY, 0.08, toMacro);
      posZ = lerp(posZ, 0.04, toMacro);
      rotX = lerp(rotX, 0.14, toMacro);
      rotY = lerp(rotY, -0.60, toMacro);
      rotZ = lerp(rotZ, 0.02, toMacro);
      scale = lerp(scale, 1.00 * mobileScale, toMacro);
      camZ = lerp(camZ, 5.28, toMacro);
    }
  }

  // -------------------------------------------------------------------------
  // Plate 03 — TOLERANCE: Poised Editorial Surface Study (restrained zoom, generous space!)
  // Sticky hold spans c3 in [0..0.56]; exit handoff to Firing spans [0.58..1.0]
  // -------------------------------------------------------------------------
  if (c3 > 0) {
    const sweep = smootherstep(0.0, 0.56, c3);
    posX = lerp(-0.14 * xScale, 0.16 * xScale, sweep);
    posY = lerp(0.08, 0.10, sweep);
    posZ = lerp(0.04, 0.02, sweep);
    rotX = lerp(0.14, 0.22, sweep);
    rotY = lerp(-0.60, 0.30, sweep);
    rotZ = lerp(0.02, -0.025, sweep);
    scale = lerp(1.00 * mobileScale, 0.98 * mobileScale, sweep);
    camZ = lerp(5.28, 5.34, sweep);
    shadowOpacity = 0.07;

    // Lock horizontally onto elevated bore datum line for Plate 04 Firing
    const toFire = smootherstep(0.58, 1.0, c3);
    if (toFire > 0) {
      posX = lerp(posX, -0.04 * xScale, toFire);
      posY = lerp(posY, 0.44, toFire);
      posZ = lerp(posZ, 0.0, toFire);
      rotX = lerp(rotX, 0.03, toFire);
      rotY = lerp(rotY, -0.14, toFire);
      rotZ = lerp(rotZ, 0.0, toFire);
      scale = lerp(scale, 0.90 * mobileScale, toFire);
      camZ = lerp(camZ, 5.45, toFire);
      shadowOpacity = lerp(shadowOpacity, 0.09, toFire);
    }
  }

  // -------------------------------------------------------------------------
  // Plate 04 — IMPULSE: Trigger Break, Ignition, Muzzle Flip & 3× Floor-Bouncing Brass Shell
  // Sticky hold spans c4 in [0..0.74]; exit handoff to Specimen spans [0.76..1.0]
  // -------------------------------------------------------------------------
  if (c4 > 0) {
    const f = clamp01(c4 / 0.74);

    const pullIn = smootherstep(0.03, 0.22, f);
    const pullOut = smootherstep(0.64, 0.78, f);
    const triggerAmt = clamp01(pullIn - pullOut);
    triggerRot = -0.38 * triggerAmt;
    fireTension = pullIn * (1 - smoothstep(0.22, 0.27, f));

    const tensionCam = smoothstep(0.03, 0.21, f) * (1 - smoothstep(0.24, 0.56, f));
    camZ = 5.45 - tensionCam * 0.20;

    if (f >= 0.225 && f <= 0.36) {
      flashIntensity = impulseCurve(f, 0.225, 0.245, 0.34);
      muzzleLightIntensity = flashIntensity * 24.0;
    }
    if (f >= 0.225 && f <= 0.48) {
      shockProgress = clamp01((f - 0.225) / 0.23);
    }
    if (f >= 0.225 && f <= 0.50) {
      bulletProgress = clamp01((f - 0.225) / 0.25);
    }
    if (f >= 0.24 && f <= 0.86) {
      vaporProgress = clamp01((f - 0.24) / 0.60);
    }

    if (f >= 0.24 && f <= 0.74) {
      const kick = impulseCurve(f, 0.24, 0.33, 0.68);
      const settleDip = impulseCurve(f, 0.58, 0.65, 0.74) * 0.034;
      recoilX = -0.16 * kick;
      recoilY = 0.035 * kick;
      recoilRotZ = 0.28 * kick - settleDip;
    }

    if (f >= 0.235 && f <= 0.62) {
      const blowback = impulseCurve(f, 0.235, 0.34, 0.59);
      slideX = -0.36 * blowback;
      barrelTilt = 0.052 * blowback;
    }

    if (f >= 0.265) {
      shellProgress = clamp01((f - 0.265) / 0.715);
    }

    const toInspect = smootherstep(0.76, 1.0, c4);
    if (toInspect > 0) {
      posX = lerp(posX, 0.04 * xScale, toInspect);
      posY = lerp(posY, 0.22, toInspect);
      posZ = lerp(posZ, 0.0, toInspect);
      rotX = lerp(rotX, 0.09, toInspect);
      rotY = lerp(rotY, -0.28, toInspect);
      rotZ = lerp(rotZ, 0.02, toInspect);
      scale = lerp(scale, 0.96 * mobileScale, toInspect);
      camZ = lerp(camZ, 5.38, toInspect);
      shadowOpacity = lerp(shadowOpacity, 0.13, toInspect);
    }
  }

  // -------------------------------------------------------------------------
  // Plate 05 — SPECIMEN: Interactive 360° Studio Plinth
  // -------------------------------------------------------------------------
  const inspectWeight = smootherstep(0.18, 0.62, c5);
  if (c5 > 0) {
    posX = lerp(posX, 0.04 * xScale, inspectWeight);
    posY = lerp(posY, 0.22, inspectWeight);
    scale = lerp(scale, 0.96 * mobileScale, inspectWeight);
    shadowOpacity = lerp(shadowOpacity, 0.13, inspectWeight);
  }

  let activeChapter = 0;
  if (c5 > 0.12) activeChapter = 4;
  else if (c4 > 0.02) activeChapter = 3;
  else if (c3 > 0.02) activeChapter = 2;
  else if (c2 > 0.02) activeChapter = 1;
  else activeChapter = 0;

  outState.posX = posX;
  outState.posY = posY;
  outState.posZ = posZ;
  outState.rotX = rotX;
  outState.rotY = rotY;
  outState.rotZ = rotZ;
  outState.scale = scale;
  outState.camZ = camZ;
  outState.camY = camY;
  outState.slideX = slideX;
  outState.barrelTilt = barrelTilt;
  outState.triggerRot = triggerRot;
  outState.slideStopRot = slideStopRot;
  outState.magReleaseZ = magReleaseZ;
  outState.magDrop = magDrop;
  outState.magOffsetX = magOffsetX;
  outState.magRotZ = magRotZ;
  outState.magRotX = magRotX;
  outState.magVisible = magVisible;
  outState.magRoundVisible = magRoundVisible;
  outState.chamberRoundVisible = chamberRoundVisible;
  outState.chamberFeedProgress = chamberFeedProgress;
  outState.recoilX = recoilX;
  outState.recoilY = recoilY;
  outState.recoilRotZ = recoilRotZ;
  outState.muzzleLightIntensity = muzzleLightIntensity;
  outState.flashIntensity = flashIntensity;
  outState.shockProgress = shockProgress;
  outState.vaporProgress = vaporProgress;
  outState.shellProgress = shellProgress;
  outState.bulletProgress = bulletProgress;
  outState.shadowOpacity = shadowOpacity;
  outState.inspectWeight = inspectWeight;
  outState.reloadStage = reloadStage;
  outState.fireTension = fireTension;
  outState.activeChapter = activeChapter;

  return outState;
}
