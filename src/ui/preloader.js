import gsap from 'gsap';

/**
 * Ballistic Ignition Preloader:
 * 1. Builds crisp loading tension from 00 -> 100 along a 1px horizontal bore axis.
 * 2. Fires the machined 9mm projectile across the viewport with a surgical primer flash.
 * 3. Cleaves the matte-charcoal shutter halves open vertically into the bright alabaster
 *    gallery, firing `onCleave()` at the exact instant the 3D pistol sweeps into frame.
 */
export function createPreloader({ onCleave, onComplete }) {
  const root = document.getElementById('preloader');
  const topHalf = root.querySelector('.preloader__half--top');
  const bottomHalf = root.querySelector('.preloader__half--bottom');
  const boreAxis = root.querySelector('.preloader__bore-axis');
  const chargeLine = document.getElementById('preloader-charge');
  const flash = document.getElementById('preloader-flash');
  const trace = document.getElementById('preloader-trace');
  const bullet = document.getElementById('preloader-bullet');
  const counterEl = document.getElementById('preloader-counter');
  const statusEl = document.getElementById('preloader-status');

  let activeTimeline = null;

  function resetVisuals() {
    root.classList.remove('is-done');
    document.body.classList.add('is-loading');
    gsap.set([topHalf, bottomHalf], { yPercent: 0 });
    gsap.set(boreAxis, { opacity: 1 });
    gsap.set(chargeLine, { scaleX: 0, opacity: 1 });
    gsap.set(flash, { opacity: 0, scale: 0.2 });
    gsap.set(trace, { scaleX: 0, opacity: 0 });
    gsap.set(bullet, { x: 0, opacity: 1, scaleX: 1 });
    counterEl.textContent = '00';
    statusEl.textContent = 'CHAMBERING';
  }

  /**
   * Runs the full ballistic preloader sequence once `readyPromise` resolves
   * (with a crisp ~1.05s minimum pacing beat so the ignition feels deliberate).
   */
  function play(readyPromise = Promise.resolve()) {
    if (activeTimeline) activeTimeline.kill();
    resetVisuals();

    const progress = { value: 0 };
    let assetReady = false;
    readyPromise.finally(() => {
      assetReady = true;
    });

    const tl = gsap.timeline();
    activeTimeline = tl;

    // Phase 1: Crisp chambering charge 00 -> 94%
    tl.to(progress, {
      value: 94,
      duration: 0.85,
      ease: 'power2.inOut',
      onUpdate: () => {
        const pct = Math.round(progress.value);
        counterEl.textContent = String(pct).padStart(2, '0');
        gsap.set(chargeLine, { scaleX: pct / 100 });
      },
    });

    // Wait briefly if WebGL shaders/GLB are still compiling, then snap 94 -> 100 & FIRE!
    tl.add(() => {
      const waitUntilReady = () => {
        if (!assetReady) {
          requestAnimationFrame(waitUntilReady);
          return;
        }
        fireSequence();
      };
      waitUntilReady();
    });

    function fireSequence() {
      const fireTl = gsap.timeline();
      activeTimeline = fireTl;

      // Snap to 100% locked
      fireTl.to(progress, {
        value: 100,
        duration: 0.16,
        ease: 'power2.out',
        onUpdate: () => {
          const pct = Math.round(progress.value);
          counterEl.textContent = String(pct).padStart(2, '0');
          gsap.set(chargeLine, { scaleX: pct / 100 });
        },
        onComplete: () => {
          statusEl.textContent = 'IGNITION';
        },
      });

      // Split-second breathless pause before primer strike
      fireTl.to({}, { duration: 0.11 });

      // Primer ignition micro-flash at breech
      fireTl.to(flash, {
        opacity: 1,
        scale: 1.45,
        duration: 0.065,
        ease: 'power3.out',
      });
      fireTl.to(
        flash,
        {
          opacity: 0,
          scale: 2.2,
          duration: 0.18,
          ease: 'power2.out',
        },
        '>'
      );

      // Projectile fires horizontally across the full viewport, cleaving the bore line!
      const travelPx = window.innerWidth + 140;
      fireTl.to(
        bullet,
        {
          x: travelPx,
          scaleX: 1.45,
          duration: 0.28,
          ease: 'power4.in',
        },
        '<0.015'
      );

      // Surgical safety-orange / white vapor trace slices edge-to-edge right behind bullet
      fireTl.to(
        trace,
        {
          opacity: 1,
          scaleX: 1,
          duration: 0.24,
          ease: 'power3.in',
        },
        '<'
      );

      // Screen recoil cleave: top & bottom matte charcoal shutters kick open vertically!
      fireTl.add(() => {
        onCleave?.();
      }, '<0.19');

      fireTl.to(
        boreAxis,
        {
          opacity: 0,
          duration: 0.18,
          ease: 'power2.out',
        },
        '<0.03'
      );

      fireTl.to(
        topHalf,
        {
          yPercent: -102,
          duration: 0.72,
          ease: 'power4.inOut',
        },
        '<'
      );

      fireTl.to(
        bottomHalf,
        {
          yPercent: 102,
          duration: 0.72,
          ease: 'power4.inOut',
          onComplete: () => {
            root.classList.add('is-done');
            document.body.classList.remove('is-loading');
            onComplete?.();
          },
        },
        '<'
      );
    }
  }

  return { play };
}
