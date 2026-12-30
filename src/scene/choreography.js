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
    posY: 0.05,
    posZ: 0,
    rotX: 0.08,
    rotY: -0.30,
    rotZ: 0.03,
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
    chamberFeedProgress: 0, // 0 = rear feed lips, 1 = seated inside barrel chamber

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
 * `chapters` ([c0..c4], each 0..1) into the full 3D pose, upgraded mechanical reload,
 * macro 4K inspection sweep, and full firing + floor-bounce shell sequence:
 *   0 — Plate 01 / MONOLITH  (Hero)
 *   1 — Plate 02 / CYCLE     (Enhanced 4-Stage Tactile Mechanical Reload)
 *   2 — Plate 03 / TOLERANCE (4K Macro CNC Surface Study)
 *   3 — Plate 04 / IMPULSE   (Firing, Muzzle Flip & Floor-Bouncing Brass Shell)
 *   4 — Plate 05 / SPECIMEN  (Interactive 360° Studio Plinth)
 *
 * Completely symmetric for forward AND reverse scrolling.
 */
export function evaluateChoreography(chapters, aspect, outState) {
  const c1 = clamp01(chapters[0]); // 01 Monolith
  const c2 = clamp01(chapters[1]); // 02 Cycle (Upgraded Reload)
  const c3 = clamp01(chapters[2]); // 03 Tolerance (Macro CNC)
  const c4 = clamp01(chapters[3]); // 04 Impulse (Fire + Shell Floor Bounce)
  const c5 = clamp01(chapters[4]); // 05 Specimen (Interactive Plinth)

  const xScale = THREE.MathUtils.clamp((aspect - 0.72) / (1.58 - 0.72), 0.35, 1.12);
  const mobileScale = aspect < 0.9 ? 0.76 : aspect < 1.15 ? 0.88 : 1.0;

  // -------------------------------------------------------------------------
  // Base pose: Plate 01 — MONOLITH (Hero)
  // Poised slightly right-of-center balancing the bold Swiss typography left.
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
  // Transition 01 -> 02: Hero glides across to Left Alabaster Reload Stage
  // -------------------------------------------------------------------------
  const toReload = smootherstep(0.08, 0.96, c1);
  if (toReload > 0) {
    posX = lerp(posX, -0.66 * xScale, toReload);
    posY = lerp(posY, 0.36, toReload);
    posZ = lerp(posZ, 0.06, toReload);
    rotX = lerp(rotX, 0.12, toReload);
    rotY = lerp(rotY, 0.38, toReload);
    rotZ = lerp(rotZ, 0.18, toReload);
    scale = lerp(scale, 0.92 * mobileScale, toReload);
    shadowOpacity = lerp(shadowOpacity, 0.08, toReload);
  }

  // -------------------------------------------------------------------------
  // Plate 02 — CYCLE: Enhanced Tactile 4-Stage Mechanical Reload
  //   01 LOCK    (r: 0.00..0.22): Slide kicks rear, fluted barrel tilts, helical spring exposed
  //   02 EJECT   (r: 0.22..0.49): Wrist flick-cant, mag release click, spent mag drops + tumbles clear
  //   03 SEAT    (r: 0.49..0.76): Loaded brass mag arcs into flared magwell, 2-stage hesitation & palm slam
  //   04 BATTERY (r: 0.76..1.00): Slide-stop drops, live 9mm round strips & feeds up into chamber, mass slam
  // Sticky hold spans c2 in [0..0.72]; exit handoff to Macro spans [0.74..1.0]
  // -------------------------------------------------------------------------
  if (c2 > 0) {
    const r = clamp01(c2 / 0.72);

    if (r < 0.22) reloadStage = 0;
    else if (r < 0.49) reloadStage = 1;
    else if (r < 0.76) reloadStage = 2;
    else reloadStage = 3;

    // 1. Slide Lock-Back & Crisp Forward Slam into Battery
    const lockOpen = smootherstep(0.02, 0.19, r);
    const slamShut = easeInCubic(clamp01((r - 0.78) / 0.10));
    const slideHold = clamp01(lockOpen - slamShut);
    slideX = -0.37 * slideHold;
    barrelTilt = 0.054 * slideHold;

    // Ambidextrous slide stop pivots up into notch at lock-back, drops right before battery slam
    slideStopRot = 0.21 * smoothstep(0.14, 0.21, r) * (1 - smoothstep(0.75, 0.79, r));

    // Tactile micro-kick when slide hits rear stop during Stage 01 Lock
    const lockKick = impulseCurve(r, 0.15, 0.185, 0.25);
    recoilX -= lockKick * 0.035;
    recoilRotZ += lockKick * 0.028;

    // 2. Dynamic Competition Reload Wrist-Cant Choreography
    //    Stage 01->02: opens ejection port & rotates magwell cleanly toward viewer for mag swap
    const portShowcase = smoothstep(0.03, 0.18, r) * (1 - smoothstep(0.84, 0.96, r));
    const ejectFlick = impulseCurve(r, 0.20, 0.30, 0.50);
    const seatHold = smoothstep(0.42, 0.54, r) * (1 - smoothstep(0.74, 0.88, r));

    posY += seatHold * 0.06 + ejectFlick * 0.04;
    rotY += portShowcase * 0.14 + ejectFlick * 0.10 + seatHold * 0.14;
    rotZ += ejectFlick * 0.16 + seatHold * 0.11;
    rotX += -ejectFlick * 0.06 - seatHold * 0.04;

    // 3. Stage 02 — EJECT: Mag release depresses, empty mag slides straight clear then tumbles out
    magReleaseZ = -0.032 * impulseCurve(r, 0.20, 0.245, 0.31);

    if (r < 0.22) {
      // Empty magazine still seated before release
      magRoundVisible = false;
      magDrop = 0;
    } else if (r >= 0.22 && r < 0.49) {
      const ejectT = clamp01((r - 0.22) / 0.25);
      // Clean straight slide through magwell for first 36%, then accelerating free-drop + subtle tumble!
      const straightPhase = clamp01(ejectT / 0.36);
      const freefallPhase = clamp01((ejectT - 0.36) / 0.64);
      magDrop = -0.46 * easeInQuad(straightPhase) - 1.24 * easeInCubic(freefallPhase);
      magRotZ = -0.34 * easeInQuad(freefallPhase);
      magRotX = 0.24 * easeInQuad(freefallPhase);
      magOffsetX = -0.08 * easeInQuad(freefallPhase);
      magRoundVisible = false;
      magVisible = ejectT < 0.96;
    } else if (r >= 0.49 && r <= 0.76) {
      // 4. Stage 03 — SEAT: Fresh loaded brass magazine arcs into flared billet magwell with tactile pause + palm slam!
      const seatT = clamp01((r - 0.50) / 0.24);
      let seatCurve;
      if (seatT < 0.46) {
        // Swift guided approach up to magwell mouth
        seatCurve = easeOutCubic(seatT / 0.46) * 0.56;
      } else if (seatT < 0.72) {
        // Brief tactile resistance glide up the mag chute right before latch
        const mid = (seatT - 0.46) / 0.26;
        seatCurve = 0.56 + mid * 0.22;
      } else {
        // Crisp palm-heel slam home!
        const slam = (seatT - 0.72) / 0.28;
        seatCurve = 0.78 + easeInCubic(slam) * 0.22;
      }

      const approachClear = clamp01((0.58 - seatCurve) / 0.58);
      magDrop = -1.48 * (1 - seatCurve);
      magRotZ = 0.16 * approachClear * approachClear;
      magOffsetX = 0.08 * approachClear * approachClear;
      magRoundVisible = true;
      magVisible = seatT > 0.03;
    } else {
      magDrop = 0;
      magRoundVisible = true;
      magVisible = true;
    }

    // Crisp upward palm-heel thud right when fresh magazine latches home (r ≈ 0.735)
    const seatSnap = impulseCurve(r, 0.725, 0.748, 0.805);
    recoilY += seatSnap * 0.052;
    recoilRotZ += seatSnap * 0.048;

    // 5. Stage 04 — BATTERY: Live brass+copper 9×19mm round visibly strips forward into tilting chamber!
    if (r >= 0.76 && r <= 0.885) {
      chamberRoundVisible = true;
      chamberFeedProgress = smootherstep(0.765, 0.868, r);
    }

    // Heavy forward slide-mass slam impulse into battery + subtle recovery bounce
    const batterySnap = impulseCurve(r, 0.855, 0.885, 0.975);
    recoilX += batterySnap * 0.068;
    recoilRotZ -= batterySnap * 0.058;

    // Transition out of Reload into Plate 03 4K Macro Surface Study (c2: 0.74 -> 1.0)
    const toMacro = smootherstep(0.74, 1.0, c2);
    if (toMacro > 0) {
      posX = lerp(posX, -0.24 * xScale, toMacro);
      posY = lerp(posY, 0.18, toMacro);
      posZ = lerp(posZ, 0.34, toMacro);
      rotX = lerp(rotX, 0.16, toMacro);
      rotY = lerp(rotY, -0.74, toMacro);
      rotZ = lerp(rotZ, 0.02, toMacro);
      scale = lerp(scale, 1.24 * mobileScale, toMacro);
      camZ = lerp(camZ, 4.78, toMacro);
    }
  }

  // -------------------------------------------------------------------------
  // Plate 03 — TOLERANCE: 4K Macro CNC Surface & Stipple Study
  // Sticky hold spans c3 in [0..0.56]; exit handoff to Firing spans [0.58..1.0]
  // -------------------------------------------------------------------------
  if (c3 > 0) {
    // Deliberate macro sweep revealing laser engravings, Torx screws, rifled crown,
    // fluted barrel ports, angled chevron serrations, and 3D lofted polymer grip stippling!
    const sweep = smootherstep(0.0, 0.56, c3);
    posX = lerp(-0.24 * xScale, 0.32 * xScale, sweep);
    posY = lerp(0.18, 0.24, sweep);
    posZ = lerp(0.34, 0.22, sweep);
    rotX = lerp(0.16, 0.26, sweep);
    rotY = lerp(-0.74, 0.38, sweep);
    rotZ = lerp(0.02, -0.035, sweep);
    scale = lerp(1.24 * mobileScale, 1.18 * mobileScale, sweep);
    camZ = lerp(4.78, 4.92, sweep);
    shadowOpacity = 0.06;

    // Pull back and lock horizontally onto elevated bore datum line for Plate 04 Firing
    // Positioned slightly higher (`posY = 0.42`) to open an unobstructed alabaster floor stage below!
    const toFire = smootherstep(0.58, 1.0, c3);
    if (toFire > 0) {
      posX = lerp(posX, -0.04 * xScale, toFire);
      posY = lerp(posY, 0.42, toFire);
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
  // Plate 04 — IMPULSE: Trigger Break, Ignition, Muzzle Flip & 3× Floor-Bouncing Brass Shell!
  // Sticky hold spans c4 in [0..0.74]; exit handoff to Specimen spans [0.76..1.0]
  // -------------------------------------------------------------------------
  if (c4 > 0) {
    const f = clamp01(c4 / 0.74);

    // 1. Trigger Take-up (0.03..0.22) + clean reset (0.64..0.78)
    const pullIn = smootherstep(0.03, 0.22, f);
    const pullOut = smootherstep(0.64, 0.78, f);
    const triggerAmt = clamp01(pullIn - pullOut);
    triggerRot = -0.38 * triggerAmt;
    fireTension = pullIn * (1 - smoothstep(0.22, 0.27, f));

    // Tight breath-hold camera push before shot breaks
    const tensionCam = smoothstep(0.03, 0.21, f) * (1 - smoothstep(0.24, 0.56, f));
    camZ = 5.45 - tensionCam * 0.22;

    // 2. Ignition & Optical Muzzle Impulse (shot breaks right at f = 0.225!)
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

    // 3. Weighted Ballistic Recoil & +16° Wrist-Pivot Muzzle Flip
    if (f >= 0.24 && f <= 0.74) {
      const kick = impulseCurve(f, 0.24, 0.33, 0.68);
      const settleDip = impulseCurve(f, 0.58, 0.65, 0.74) * 0.034;
      recoilX = -0.17 * kick;
      recoilY = 0.035 * kick;
      recoilRotZ = 0.28 * kick - settleDip;
    }

    // 4. Short-Recoil Slide Blowback & Tilting Fluted Barrel Action
    if (f >= 0.235 && f <= 0.62) {
      const blowback = impulseCurve(f, 0.235, 0.34, 0.59);
      slideX = -0.38 * blowback;
      barrelTilt = 0.055 * blowback;
    }

    // 5. FULL FLOOR-DROP & 3× BOUNCE BRASS CASING PHYSICS (f: 0.265 -> 0.995!)
    //    Wide scroll range so you watch the brass arc high, drop to the bottom of the screen,
    //    strike the gallery floor, bounce 3× with metallic spin, and roll smoothly to rest!
    if (f >= 0.265) {
      shellProgress = clamp01((f - 0.265) / 0.715);
    }

    // Transition out of Firing into Plate 05 Specimen Studio Plinth (c4: 0.76 -> 1.0)
    const toInspect = smootherstep(0.76, 1.0, c4);
    if (toInspect > 0) {
      posX = lerp(posX, 0.04 * xScale, toInspect);
      posY = lerp(posY, 0.26, toInspect);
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
    posY = lerp(posY, 0.26, inspectWeight);
    scale = lerp(scale, 0.96 * mobileScale, inspectWeight);
    shadowOpacity = lerp(shadowOpacity, 0.13, inspectWeight);
  }

  // Determine active chapter index (0..4)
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
