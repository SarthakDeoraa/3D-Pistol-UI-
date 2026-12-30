import * as THREE from 'three';
import gsap from 'gsap';
import { createStudioEnvironment, createStudioLights } from './studioEnvironment.js';
import { loadPistolRig } from './pistolLoader.js';
import { createChoreoState, evaluateChoreography } from './choreography.js';

const damp = (cur, target, lambda, dt) =>
  THREE.MathUtils.lerp(cur, target, 1 - Math.exp(-lambda * dt));

/**
 * Deterministic, physically grounded 3-bounce brass shell floor-drop solver.
 * Works identically for forward/reverse scroll scrubbing (Plate 04) and real-time
 * firing (Plate 05), guaranteeing the spent 9×19mm brass casing arcs out of the
 * ejection port, drops visibly to the bottom of the viewport (`floorY`), bounces
 * 3 times with diminishing energy & spin shifts, casts a height-accurate ground
 * contact shadow, and rolls smoothly to rest on its tapered brass body.
 */
function evaluateShellFloorBounce(u, startX, startY, startZ, floorY) {
  const T_TOTAL = 2.05; // physical seconds represented by u in [0..1]
  const t = Math.max(0, Math.min(1, u)) * T_TOTAL;
  const g = 12.8;
  const rShell = 0.056;
  const restY = floorY + rShell;

  // Initial ballistic extraction launch: crisp upward pop + slight right-center & forward drift
  const vx0 = 0.42;
  const vy0 = 2.25;
  const vz0 = 0.46;

  // Exact analytical time of 1st floor strike: restY = startY + vy0*t1 - 0.5*g*t1^2
  const dropH = Math.max(0.25, startY - restY);
  const t1 = (vy0 + Math.sqrt(vy0 * vy0 + 2 * g * dropH)) / g;
  const vImp1 = g * t1 - vy0;

  // Bounce #1 (high crisp brass rebound, e1 = 0.52)
  const vy1 = vImp1 * 0.52;
  const dt1 = (2 * vy1) / g;
  const t2 = t1 + dt1;
  const vx1 = vx0 * 0.72 + 0.14; // slight metallic rim-deflection kick to the right!
  const vz1 = vz0 * 0.52;

  // Bounce #2 (medium sharp metallic hop, e2 = 0.45)
  const vy2 = vy1 * 0.45;
  const dt2 = (2 * vy2) / g;
  const t3 = t2 + dt2;
  const vx2 = vx1 * 0.64;
  const vz2 = vz1 * 0.48;

  // Bounce #3 (tight rapid micro-chatter hop, e3 = 0.36)
  const vy3 = vy2 * 0.36;
  const dt3 = (2 * vy3) / g;
  const t4 = t3 + dt3;
  const vx3 = vx2 * 0.58;
  const vz3 = vz2 * 0.45;

  // Cumulative impact coordinates
  const x1 = startX + vx0 * t1;
  const z1 = startZ + vz0 * t1;
  const x2 = x1 + vx1 * dt1;
  const z2 = z1 + vz1 * dt1;
  const x3 = x2 + vx2 * dt2;
  const z3 = z2 + vz2 * dt2;
  const x4 = x3 + vx3 * dt3;
  const z4 = z3 + vz3 * dt3;

  let x, y, z, rx, ry, rz;
  let phase = 0;

  if (t <= t1) {
    // Phase 0: High brass extraction arc + plummet to floor
    phase = 0;
    x = startX + vx0 * t;
    y = startY + vy0 * t - 0.5 * g * t * t;
    z = startZ + vz0 * t;
    rx = t * 14.5;
    ry = t * 9.8;
    rz = -t * 18.2;
  } else if (t <= t2) {
    // Phase 1: Bounce #1 — energetic floor rebound + rim-kick spin shift
    phase = 1;
    const lt = t - t1;
    x = x1 + vx1 * lt;
    y = restY + vy1 * lt - 0.5 * g * lt * lt;
    z = z1 + vz1 * lt;
    rx = t1 * 14.5 - lt * 12.2;
    ry = t1 * 9.8 + lt * 13.5;
    rz = -t1 * 18.2 + lt * 11.4;
  } else if (t <= t3) {
    // Phase 2: Bounce #2 — secondary crisp bounce settling toward horizontal
    phase = 2;
    const lt = t - t2;
    const frac = lt / Math.max(0.001, dt2);
    x = x2 + vx2 * lt;
    y = restY + vy2 * lt - 0.5 * g * lt * lt;
    z = z2 + vz2 * lt;
    rx = t1 * 14.5 - dt1 * 12.2 + lt * 16.0;
    ry = t1 * 9.8 + dt1 * 13.5 + lt * 7.2;
    // Settles progressively flatter toward floor plane
    const prevRz = -t1 * 18.2 + dt1 * 11.4;
    const nearestFlat = Math.round(prevRz / Math.PI) * Math.PI;
    rz = THREE.MathUtils.lerp(prevRz, nearestFlat + 0.14, frac);
  } else if (t <= t4) {
    // Phase 3: Bounce #3 — rapid brass chatter micro-hop
    phase = 3;
    const lt = t - t3;
    const frac = lt / Math.max(0.001, dt3);
    x = x3 + vx3 * lt;
    y = restY + vy3 * lt - 0.5 * g * lt * lt;
    z = z3 + vz3 * lt;
    rx = t1 * 14.5 - dt1 * 12.2 + dt2 * 16.0 + lt * 11.0;
    ry = t1 * 9.8 + dt1 * 13.5 + dt2 * 7.2 + lt * 3.8;
    const prevRz = -t1 * 18.2 + dt1 * 11.4;
    const nearestFlat = Math.round(prevRz / Math.PI) * Math.PI;
    rz = THREE.MathUtils.lerp(nearestFlat + 0.14, nearestFlat, frac);
  } else {
    // Phase 4: Floor roll & conical brass wobble deceleration to crisp horizontal stop!
    // Because ejectedShell.rotation.order === 'YZX', rz = 0 guarantees it lies 100% FLAT
    // on its cylindrical brass body while rx rolls smoothly and ry steers slightly!
    phase = 4;
    const lt = t - t4;
    const decay = 1 - Math.exp(-lt * 4.4);
    const rollDist = (vx3 * 0.65) * (decay / 4.4);
    x = x4 + rollDist;
    y = restY;
    z = z4 + (vz3 * 0.45) * (decay / 4.4);
    rx = t1 * 14.5 - dt1 * 12.2 + dt2 * 16.0 + dt3 * 11.0 + decay * 7.8;
    ry = t1 * 9.8 + dt1 * 13.5 + dt2 * 7.2 + dt3 * 3.8 + 0.92 + decay * 0.52;
    const prevRz = -t1 * 18.2 + dt1 * 11.4;
    const nearestFlat = Math.round(prevRz / Math.PI) * Math.PI;
    rz = nearestFlat + Math.sin(lt * 20.0) * 0.04 * Math.exp(-lt * 5.2);
  }

  // Bounce acoustic ring normalized progress [0..1] after impact #1 & #2
  const ring1 = t >= t1 && t <= t1 + 0.34 ? (t - t1) / 0.34 : 0;
  const ring2 = t >= t2 && t <= t2 + 0.28 ? (t - t2) / 0.28 : 0;

  return {
    x,
    y: Math.max(restY, y),
    z,
    rx,
    ry,
    rz,
    heightAboveFloor: Math.max(0, y - restY),
    phase,
    x1,
    z1,
    ring1,
    x2,
    z2,
    ring2,
  };
}

/**
 * Core real-time Three.js WebGL studio renderer & damped motion controller.
 *
 * Upgraded to crisp high-DPI 4K-grade rendering (up to 3× DPR, 16× anisotropic filtering,
 * 2048px soft shadows, tangent-space normal + roughness-varied matte DLC materials) with
 * deterministic world-space floor-bouncing brass casings and enhanced mechanical reload.
 */
export class PistolExperience {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.callbacks = callbacks;

    this.chapters = [0, 0, 0, 0, 0];
    this.targetState = createChoreoState();
    this.currentState = createChoreoState();

    // Pointer parallax (-1..1)
    this.pointer = { x: 0, y: 0, smoothX: 0, smoothY: 0 };

    // Post-preloader hero sweep entrance (0 = tucked before reveal, 1 = poised)
    this.entrance = { progress: 0 };

    // Interactive Specimen inspection state (Plate 05)
    this.inspect = {
      isDragging: false,
      lastX: 0,
      lastY: 0,
      targetRotY: 0,
      targetRotX: 0,
      rotY: 0,
      rotX: 0,
      slideOverride: 0,
      magEjected: false,
      magOverride: 0,
      triggerOverride: 0,
      recoilRotOverride: 0,
      recoilXOverride: 0,
      flashOverride: 0,
      shockOverride: 0,
      shellOverride: 0,
      shellStart: new THREE.Vector3(0.14, 0.56, 0.16),
    };

    this.clock = new THREE.Clock();
    this.elapsed = 0;
    this.isDisposed = false;
    this.lastActiveChapter = -1;
    this.lastReloadStage = -2;
    this._tmpVec = new THREE.Vector3();

    this._initRenderer();
    this._initScene();
    this._bindEvents();
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    // Crisp 4K / Retina pixel density (supports up to 3x DPR for razor edges)
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 3));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setClearColor(0x000000, 0);
  }

  _initScene() {
    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(
      32,
      window.innerWidth / Math.max(1, window.innerHeight),
      0.1,
      40
    );
    this.camera.position.set(0, 0.04, 5.45);
    this.camera.lookAt(0, 0.02, 0);

    // High-contrast Phase One / Leica studio PMREM reflection environment
    this.envTexture = createStudioEnvironment(this.renderer);
    this.scene.environment = this.envTexture;

    // 2048px soft studio key, rim, grazing kicker, bounce & dynamic muzzle ignition flash
    this.lights = createStudioLights(this.scene);
  }

  async init() {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy?.() || 16;
    this.rig = await loadPistolRig(maxAniso);
    this.scene.add(this.rig.root);
    if (this.rig.worldFx) {
      this.scene.add(this.rig.worldFx);
    }

    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    evaluateChoreography(this.chapters, aspect, this.targetState);
    Object.assign(this.currentState, this.targetState);
    this._applyStateToRig(this.currentState, 0);

    // Pre-compile all shaders cleanly during preloader so hero reveal has zero hitch
    this.renderer.compile(this.scene, this.camera);
    this.renderer.render(this.scene, this.camera);

    this._startLoop();
    return { isProcedural: this.rig.isProcedural };
  }

  triggerHeroEntrance() {
    gsap.killTweensOf(this.entrance);
    this.entrance.progress = 0;
    gsap.to(this.entrance, {
      progress: 1,
      duration: 1.25,
      ease: 'power3.out',
    });
  }

  setChapterProgress(index, value) {
    this.chapters[index] = value;
  }

  /**
   * Computes exact world-space studio floor Y at ~84% down the visible viewport
   * so the bouncing brass casing visibly strikes & bounces cleanly at the bottom
   * of the screen on every aspect ratio!
   */
  _getViewportFloorY(depthZ = 0.5) {
    const dist = Math.max(1.5, this.camera.position.z - depthZ);
    const halfH = dist * Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
    return this.camera.position.y - halfH * 0.77;
  }

  /**
   * Interactive Specimen controls (Plate 05).
   */
  cycleSlide() {
    const tl = gsap.timeline();
    tl.to(this.inspect, {
      slideOverride: -0.37,
      recoilXOverride: -0.025,
      duration: 0.22,
      ease: 'power2.out',
    })
      .to(this.inspect, {
        slideOverride: 0,
        recoilXOverride: 0.04,
        recoilRotOverride: -0.036,
        duration: 0.14,
        ease: 'power3.in',
      })
      .to(this.inspect, {
        recoilXOverride: 0,
        recoilRotOverride: 0,
        duration: 0.35,
        ease: 'power2.out',
      });
  }

  toggleMagazine() {
    this.inspect.magEjected = !this.inspect.magEjected;
    if (this.inspect.magEjected) {
      gsap.to(this.inspect, {
        magOverride: -0.52,
        duration: 0.42,
        ease: 'power2.out',
      });
    } else {
      const tl = gsap.timeline();
      tl.to(this.inspect, {
        magOverride: 0,
        duration: 0.34,
        ease: 'power3.in',
      })
        .to(this.inspect, {
          recoilRotOverride: 0.042,
          duration: 0.08,
          ease: 'power2.out',
        })
        .to(this.inspect, {
          recoilRotOverride: 0,
          duration: 0.28,
          ease: 'power2.out',
        });
    }
    return this.inspect.magEjected;
  }

  fireImpulse() {
    // Capture live world-space ejection port origin for real-time Specimen firing bounce!
    if (this.rig) {
      this._tmpVec.set(0.08, 0.30, 0.14);
      this.rig.body.localToWorld(this._tmpVec);
      this.inspect.shellStart.copy(this._tmpVec);
    }

    gsap.killTweensOf(this.inspect, 'triggerOverride,slideOverride,recoilRotOverride,recoilXOverride,flashOverride,shockOverride,shellOverride');
    this.inspect.shellOverride = 0;
    this.inspect.shockOverride = 0;

    const tl = gsap.timeline();
    // 1. Trigger break
    tl.to(this.inspect, {
      triggerOverride: -0.36,
      duration: 0.10,
      ease: 'power2.in',
    })
      // 2. Ignition, blowback & shell launch
      .to(this.inspect, {
        slideOverride: -0.38,
        recoilRotOverride: 0.24,
        recoilXOverride: -0.15,
        flashOverride: 1.0,
        shockOverride: 0.01,
        shellOverride: 0.01,
        duration: 0.075,
        ease: 'power3.out',
      })
      .to(
        this.inspect,
        {
          flashOverride: 0,
          shockOverride: 1,
          duration: 0.24,
          ease: 'power2.out',
        },
        '<0.02'
      )
      // Full 2.05-second physical floor-drop & 3× bounce!
      .to(
        this.inspect,
        {
          shellOverride: 1,
          duration: 2.05,
          ease: 'none',
          onComplete: () => {
            this.inspect.shockOverride = 0;
            // Hold briefly on floor before clean reset
            gsap.delayedCall(0.55, () => {
              if (this.inspect.shellOverride >= 0.99) {
                this.inspect.shellOverride = 0;
              }
            });
          },
        },
        '<'
      )
      // 3. Slide forward + weighted recoil settle
      .to(
        this.inspect,
        {
          slideOverride: 0,
          triggerOverride: 0,
          recoilRotOverride: -0.024,
          recoilXOverride: 0.022,
          duration: 0.22,
          ease: 'power2.inOut',
        },
        '<0.14'
      )
      .to(this.inspect, {
        recoilRotOverride: 0,
        recoilXOverride: 0,
        duration: 0.30,
        ease: 'power2.out',
      });
  }

  resetInspectionView() {
    gsap.to(this.inspect, {
      targetRotX: 0,
      targetRotY: 0,
      magOverride: 0,
      duration: 0.75,
      ease: 'power3.out',
    });
    this.inspect.magEjected = false;
    this.inspect.shellOverride = 0;
  }

  _bindEvents() {
    this._onResize = () => {
      const w = window.innerWidth;
      const h = Math.max(1, window.innerHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 3));
      this.renderer.setSize(w, h, false);
    };

    this._onPointerMove = (e) => {
      this.pointer.x = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      this.pointer.y = -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1;

      if (this.inspect.isDragging) {
        const dx = e.clientX - this.inspect.lastX;
        const dy = e.clientY - this.inspect.lastY;
        this.inspect.lastX = e.clientX;
        this.inspect.lastY = e.clientY;
        this.inspect.targetRotY += dx * 0.0085;
        this.inspect.targetRotX = THREE.MathUtils.clamp(
          this.inspect.targetRotX + dy * 0.0065,
          -0.95,
          0.95
        );
      }
    };

    this._onPointerDown = (e) => {
      if (this.currentState.inspectWeight < 0.35) return;
      if (e.target.closest('button, a, nav')) return;
      this.inspect.isDragging = true;
      this.inspect.lastX = e.clientX;
      this.inspect.lastY = e.clientY;
      document.body.classList.add('is-orbiting');
    };

    this._onPointerUp = () => {
      if (!this.inspect.isDragging) return;
      this.inspect.isDragging = false;
      document.body.classList.remove('is-orbiting');
    };

    window.addEventListener('resize', this._onResize, { passive: true });
    window.addEventListener('pointermove', this._onPointerMove, { passive: true });
    window.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerUp);
  }

  _startLoop() {
    const tick = () => {
      if (this.isDisposed) return;
      this._rafId = requestAnimationFrame(tick);

      const dt = Math.min(this.clock.getDelta(), 0.05);
      this.elapsed += dt;

      this._update(dt);
      this.renderer.render(this.scene, this.camera);
    };
    this._rafId = requestAnimationFrame(tick);
  }

  _update(dt) {
    if (!this.rig) return;

    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    evaluateChoreography(this.chapters, aspect, this.targetState);

    const poseLambda = 12.0;
    const mechLambda = 22.0;
    const cur = this.currentState;
    const tgt = this.targetState;

    cur.posX = damp(cur.posX, tgt.posX, poseLambda, dt);
    cur.posY = damp(cur.posY, tgt.posY, poseLambda, dt);
    cur.posZ = damp(cur.posZ, tgt.posZ, poseLambda, dt);
    cur.rotX = damp(cur.rotX, tgt.rotX, poseLambda, dt);
    cur.rotY = damp(cur.rotY, tgt.rotY, poseLambda, dt);
    cur.rotZ = damp(cur.rotZ, tgt.rotZ, poseLambda, dt);
    cur.scale = damp(cur.scale, tgt.scale, poseLambda, dt);
    cur.camZ = damp(cur.camZ, tgt.camZ, poseLambda, dt);
    cur.camY = damp(cur.camY, tgt.camY, poseLambda, dt);
    cur.shadowOpacity = damp(cur.shadowOpacity, tgt.shadowOpacity, 8, dt);
    cur.inspectWeight = damp(cur.inspectWeight, tgt.inspectWeight, 7.5, dt);

    // Crisp mechanical damping
    cur.slideX = damp(cur.slideX, tgt.slideX, mechLambda, dt);
    cur.barrelTilt = damp(cur.barrelTilt, tgt.barrelTilt, mechLambda, dt);
    cur.triggerRot = damp(cur.triggerRot, tgt.triggerRot, mechLambda, dt);
    cur.slideStopRot = damp(cur.slideStopRot, tgt.slideStopRot, mechLambda, dt);
    cur.magReleaseZ = damp(cur.magReleaseZ, tgt.magReleaseZ, mechLambda, dt);
    cur.magDrop = damp(cur.magDrop, tgt.magDrop, 18, dt);
    cur.magOffsetX = damp(cur.magOffsetX, tgt.magOffsetX, 18, dt);
    cur.magRotZ = damp(cur.magRotZ, tgt.magRotZ, 18, dt);
    cur.magRotX = damp(cur.magRotX, tgt.magRotX, 18, dt);
    cur.recoilX = damp(cur.recoilX, tgt.recoilX, mechLambda, dt);
    cur.recoilY = damp(cur.recoilY, tgt.recoilY, mechLambda, dt);
    cur.recoilRotZ = damp(cur.recoilRotZ, tgt.recoilRotZ, mechLambda, dt);

    // Deterministic ballistic effects track immediately
    cur.muzzleLightIntensity = damp(cur.muzzleLightIntensity, tgt.muzzleLightIntensity, 28, dt);
    cur.flashIntensity = damp(cur.flashIntensity, tgt.flashIntensity, 28, dt);
    cur.shockProgress = tgt.shockProgress;
    cur.vaporProgress = tgt.vaporProgress;
    cur.shellProgress = tgt.shellProgress;
    cur.bulletProgress = tgt.bulletProgress;
    cur.magVisible = tgt.magVisible;
    cur.magRoundVisible = tgt.magRoundVisible;
    cur.chamberRoundVisible = tgt.chamberRoundVisible;
    cur.chamberFeedProgress = tgt.chamberFeedProgress;
    cur.fireTension = tgt.fireTension;

    this.pointer.smoothX = damp(this.pointer.smoothX, this.pointer.x, 5.5, dt);
    this.pointer.smoothY = damp(this.pointer.smoothY, this.pointer.y, 5.5, dt);

    if (cur.inspectWeight < 0.08 && !this.inspect.isDragging) {
      this.inspect.targetRotX = damp(this.inspect.targetRotX, 0, 4.5, dt);
      this.inspect.targetRotY = damp(this.inspect.targetRotY, 0, 4.5, dt);
      this.inspect.magOverride = damp(this.inspect.magOverride, 0, 8, dt);
      this.inspect.magEjected = false;
    }

    this.inspect.rotX = damp(this.inspect.rotX, this.inspect.targetRotX, 9.5, dt);
    this.inspect.rotY = damp(this.inspect.rotY, this.inspect.targetRotY, 9.5, dt);

    this._applyStateToRig(cur, this.elapsed);

    if (tgt.activeChapter !== this.lastActiveChapter) {
      this.lastActiveChapter = tgt.activeChapter;
      this.callbacks.onChapterChange?.(tgt.activeChapter);
    }
    if (tgt.reloadStage !== this.lastReloadStage) {
      this.lastReloadStage = tgt.reloadStage;
      this.callbacks.onReloadStageChange?.(tgt.reloadStage);
    }
    this.callbacks.onFrameTelemetry?.({
      fireTension: tgt.fireTension,
      inspectWeight: cur.inspectWeight,
      shellProgress: tgt.shellProgress,
    });
  }

  _applyStateToRig(s, time) {
    const { root, recoilPivot, parts, mats } = this.rig;

    const invEntrance = 1 - this.entrance.progress;
    const entX = invEntrance * 0.52;
    const entZ = -invEntrance * 0.45;
    const entRotY = invEntrance * 0.36;
    const entRotZ = invEntrance * -0.09;

    const breathAmp = (1 - Math.min(1, s.fireTension * 1.4)) * (this.inspect.isDragging ? 0.15 : 1.0);
    const floatY = Math.sin(time * 1.35) * 0.016 * breathAmp;
    const floatRotZ = Math.cos(time * 1.05) * 0.007 * breathAmp;

    const parallaxAmt = (1 - s.inspectWeight * 0.78) * 0.085;
    const pRotY = this.pointer.smoothX * parallaxAmt;
    const pRotX = -this.pointer.smoothY * parallaxAmt * 0.65;

    root.position.set(s.posX + entX, s.posY + floatY, s.posZ + entZ);
    root.rotation.set(
      s.rotX + pRotX + this.inspect.rotX * s.inspectWeight,
      s.rotY + entRotY + pRotY + this.inspect.rotY * s.inspectWeight,
      s.rotZ + entRotZ + floatRotZ
    );
    root.scale.setScalar(s.scale);

    // Camera distance & floor plane alignment
    this.camera.position.z = s.camZ;
    this.camera.position.y = s.camY + this.pointer.smoothY * 0.028 * (1 - s.inspectWeight);
    this.camera.lookAt(0, 0.02, 0);

    const floorY = this._getViewportFloorY(0.45);
    this.lights.shadowPlane.material.opacity = s.shadowOpacity;
    this.lights.shadowPlane.position.y = floorY;

    // Combine scroll mechanicals with Plate 05 live interactive overrides
    const totalSlideX = Math.min(0, s.slideX + this.inspect.slideOverride * s.inspectWeight);
    const totalBarrelTilt = Math.max(s.barrelTilt, Math.abs(this.inspect.slideOverride) * 0.14 * s.inspectWeight);
    const totalTrigger = s.triggerRot + this.inspect.triggerOverride * s.inspectWeight;
    const totalMagDrop = s.magDrop + this.inspect.magOverride * s.inspectWeight;
    const totalRecoilX = s.recoilX + this.inspect.recoilXOverride * s.inspectWeight;
    const totalRecoilRotZ = s.recoilRotZ + this.inspect.recoilRotOverride * s.inspectWeight;

    recoilPivot.position.set(-0.48 + totalRecoilX, -0.14 + s.recoilY, 0);
    recoilPivot.rotation.set(0, 0, totalRecoilRotZ);

    const setPos = (obj, dx, dy, dz) => {
      if (!obj) return;
      const bp = obj.userData?.basePos;
      if (bp) obj.position.set(bp.x + dx, bp.y + dy, bp.z + dz);
      else obj.position.set(dx, dy, dz);
    };
    const setRot = (obj, rx, ry, rz) => {
      if (!obj) return;
      const br = obj.userData?.baseRot;
      if (br) obj.rotation.set(br.x + rx, br.y + ry, br.z + rz);
      else obj.rotation.set(rx, ry, rz);
    };

    setPos(parts.slide, totalSlideX, 0, 0);
    setRot(parts.barrel, 0, 0, totalBarrelTilt);
    setRot(parts.trigger, 0, 0, totalTrigger);
    setRot(parts.slideStop, 0, 0, s.slideStopRot);
    if (parts.magRelease) {
      if (this.rig.isProcedural) {
        parts.magRelease.position.z = s.magReleaseZ;
      } else {
        setPos(parts.magRelease, 0, 0, s.magReleaseZ);
      }
    }

    // Enhanced tactile magazine movement (chute drop + freefall tumble + fresh insertion cant!)
    setPos(parts.magazine, s.magOffsetX, totalMagDrop, 0);
    setRot(parts.magazine, s.magRotX, 0, s.magRotZ);
    parts.magazine.visible = s.magVisible;
    // Show seated top 9mm cartridge only once mag clears the grip tang slightly (zero clipping at rest!)
    parts.magRound.visible = s.magRoundVisible && totalMagDrop < -0.10;

    // Witness holes gleam bright brass when magazine is loaded, dark cavity when empty!
    if (parts.witnessMeshes?.length && mats) {
      const targetMat = s.magRoundVisible ? mats.brass : mats.cavityDark;
      for (let i = 0; i < parts.witnessMeshes.length; i++) {
        if (parts.witnessMeshes[i].material !== targetMat) {
          parts.witnessMeshes[i].material = targetMat;
        }
      }
    }

    // Live feeding brass+copper 9×19mm cartridge climbing up the feed ramp into the refined chamber!
    parts.chamberRound.visible = s.chamberRoundVisible;
    if (s.chamberRoundVisible) {
      const fp = s.chamberFeedProgress;
      parts.chamberRound.position.set(
        THREE.MathUtils.lerp(-0.20, -0.02, fp),
        THREE.MathUtils.lerp(0.148, 0.218, Math.pow(fp, 0.72)),
        0
      );
      parts.chamberRound.rotation.set(0, 0, THREE.MathUtils.lerp(0.32, 0.0, fp));
    }

    // =========================================================================
    // Firing & Ballistic Impulse Visuals (Plate 04 Scroll + Plate 05 Live Fire)
    // =========================================================================
    const activeFlash = Math.max(s.flashIntensity, this.inspect.flashOverride * s.inspectWeight);
    const activeShock = Math.max(s.shockProgress, this.inspect.shockOverride * s.inspectWeight);
    const useInspectShell = this.inspect.shellOverride > 0.005 && s.inspectWeight > 0.35;
    const activeShell = useInspectShell ? this.inspect.shellOverride : s.shellProgress;

    // World-space muzzle ignition flash light
    this._tmpVec.set(1.07, 0.218, 0.2);
    this.rig.body.localToWorld(this._tmpVec);
    this.lights.muzzleLight.position.copy(this._tmpVec);
    this.lights.muzzleLight.intensity = Math.max(
      s.muzzleLightIntensity,
      this.inspect.flashOverride * 20.0 * s.inspectWeight
    );

    const anyImpulse = activeFlash > 0.005 || activeShock > 0.005 || s.vaporProgress > 0.005;
    parts.muzzleImpulse.visible = anyImpulse;

    if (anyImpulse) {
      const r1Scale = 0.35 + activeShock * 3.1;
      const r1Alpha = activeShock > 0 ? Math.sin(activeShock * Math.PI) * (1 - activeShock) * 0.88 : 0;
      parts.shockRing1.scale.setScalar(r1Scale);
      parts.shockRing1.position.x = activeShock * 0.34;
      parts.shockRing1Mat.opacity = r1Alpha;

      const r2Scale = 0.25 + activeShock * 4.3;
      const r2Alpha = activeShock > 0.05 ? (1 - activeShock) * 0.38 : 0;
      parts.shockRing2.scale.setScalar(r2Scale);
      parts.shockRing2.position.x = 0.04 + activeShock * 0.58;
      parts.shockRing2Mat.opacity = r2Alpha;

      const plumeW = 0.42 + activeFlash * 0.54;
      const plumeH = 0.24 + activeFlash * 0.24;
      parts.flashCone.scale.set(plumeW, plumeH, 1);
      parts.flashConeMat.opacity = activeFlash * 0.60;

      const coreW = 0.22 + activeFlash * 0.28;
      const coreH = 0.14 + activeFlash * 0.14;
      parts.flashCore.scale.set(coreW, coreH, 1);
      parts.flashCoreMat.opacity = activeFlash * 0.88;

      const vp = s.vaporProgress;
      for (let i = 0; i < parts.vaporSprites.length; i++) {
        const v = parts.vaporSprites[i];
        if (vp <= 0.01) {
          v.mat.opacity = 0;
        } else {
          const drift = Math.pow(vp, 0.72);
          v.sprite.position.set(
            v.seedX + drift * (0.45 + i * 0.14),
            v.seedY * drift + drift * drift * 0.32,
            v.seedZ * drift
          );
          const sc = v.baseScale * (0.55 + drift * 2.1);
          v.sprite.scale.set(sc, sc, 1);
          v.mat.opacity = Math.sin(vp * Math.PI) * (1 - vp * 0.5) * 0.22;
        }
      }
    }

    // Departing 9×19mm Copper FMJ Projectile along the bore axis
    if (s.bulletProgress > 0.005 && s.bulletProgress < 0.995) {
      parts.projectile.visible = true;
      const bp = s.bulletProgress;
      const travelX = 1.02 + Math.pow(bp, 0.85) * 4.4;
      parts.projectile.position.set(travelX, 0.218, 0);
      parts.projectile.rotation.set(bp * 24, 0, 0);
      parts.projectileWakeMat.opacity = (1 - bp) * 0.55;
    } else {
      parts.projectile.visible = false;
    }

    // =========================================================================
    // WORLD-SPACE FLOOR-DROPPING & 3× BOUNCING 3D BRASS CASING!
    // =========================================================================
    // Fade gracefully only as we scroll out of Plate 04 into Plate 05 Specimen
    const showShell = activeShell > 0.004 && (useInspectShell || s.inspectWeight < 0.45);
    if (showShell) {
      const startX = useInspectShell ? this.inspect.shellStart.x : 0.09;
      const startY = useInspectShell ? this.inspect.shellStart.y : 0.69;
      const startZ = useInspectShell ? this.inspect.shellStart.z : 0.15;

      const b = evaluateShellFloorBounce(activeShell, startX, startY, startZ, floorY);

      parts.ejectedShell.visible = true;
      parts.ejectedShell.position.set(b.x, b.y, b.z);
      parts.ejectedShell.rotation.set(b.rx, b.ry, b.rz, 'YZX');

      // Height-reactive ground contact shadow directly underneath the brass casing!
      if (parts.shellShadow && parts.shellShadowMat) {
        parts.shellShadow.visible = true;
        parts.shellShadow.position.set(b.x, floorY + 0.004, b.z);
        parts.shellShadow.rotation.z = -b.ry;
        const prox = Math.exp(-b.heightAboveFloor * 1.45); // 1.0 on floor, softens cleanly when high
        const spread = 1.0 + b.heightAboveFloor * 0.65;
        parts.shellShadow.scale.set(spread, spread, 1);
        parts.shellShadowMat.opacity = (0.12 + prox * 0.72) * (1 - s.inspectWeight * 0.35);
      }

      // Surgical architectural floor-impact ping rings on Bounce #1 & Bounce #2
      if (parts.bounceRing1) {
        const r1 = b.ring1;
        parts.bounceRing1.mesh.visible = r1 > 0.005 && r1 < 0.995;
        if (parts.bounceRing1.mesh.visible) {
          parts.bounceRing1.mesh.position.set(b.x1, floorY + 0.005, b.z1);
          parts.bounceRing1.mesh.scale.setScalar(0.55 + r1 * 3.1);
          parts.bounceRing1.mat.opacity = (1 - r1) * (1 - r1) * 0.78;
        }
      }
      if (parts.bounceRing2) {
        const r2 = b.ring2;
        parts.bounceRing2.mesh.visible = r2 > 0.005 && r2 < 0.995;
        if (parts.bounceRing2.mesh.visible) {
          parts.bounceRing2.mesh.position.set(b.x2, floorY + 0.005, b.z2);
          parts.bounceRing2.mesh.scale.setScalar(0.45 + r2 * 2.1);
          parts.bounceRing2.mat.opacity = (1 - r2) * (1 - r2) * 0.48;
        }
      }
    } else {
      parts.ejectedShell.visible = false;
      if (parts.shellShadow) parts.shellShadow.visible = false;
      if (parts.bounceRing1) parts.bounceRing1.mesh.visible = false;
      if (parts.bounceRing2) parts.bounceRing2.mesh.visible = false;
    }
  }

  dispose() {
    this.isDisposed = true;
    cancelAnimationFrame(this._rafId);
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerUp);
    this.envTexture?.dispose();
    this.renderer.dispose();
  }
}
