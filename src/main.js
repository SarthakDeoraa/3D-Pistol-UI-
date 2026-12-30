import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { PistolExperience } from './scene/PistolExperience.js';
import { createPreloader } from './ui/preloader.js';

gsap.registerPlugin(ScrollTrigger);

const clamp01 = (v) => Math.max(0, Math.min(1, v));

function boot() {
  const canvas = document.getElementById('webgl-canvas');
  const navSteps = Array.from(document.querySelectorAll('.nav-step'));
  const scrollRailFill = document.getElementById('scroll-rail-fill');
  const reloadStepEls = Array.from(document.querySelectorAll('#reload-steps .reload-step'));
  const fireTensionBar = document.getElementById('fire-tension-bar');
  const fireStatusLabel = document.getElementById('fire-status-label');

  // Background depth layers behind WebGL canvas (5 Plates)
  const bgHero = document.getElementById('bg-hero');
  const bgReload = document.getElementById('bg-reload');
  const bgMacro = document.getElementById('bg-macro');
  const bgFire = document.getElementById('bg-fire');
  const bgSpecimen = document.getElementById('bg-specimen');
  const heroWordmark = bgHero.querySelector('.bg-hero__wordmark');
  const heroAccentBar = bgHero.querySelector('.bg-hero__accent-bar');
  const macroType = bgMacro.querySelector('.bg-macro__type');

  // -------------------------------------------------------------------------
  // 1. Silky Lenis Smooth Scroll synced into GSAP ticker & ScrollTrigger
  // -------------------------------------------------------------------------
  const lenis = new Lenis({
    duration: 1.15,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    orientation: 'vertical',
    gestureOrientation: 'vertical',
    smoothWheel: true,
    wheelMultiplier: 0.92,
    touchMultiplier: 1.5,
  });

  lenis.stop();

  lenis.on('scroll', () => {
    ScrollTrigger.update();
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const globalP = clamp01(window.scrollY / maxScroll);
    scrollRailFill.style.transform = `scaleY(${globalP})`;
  });

  gsap.ticker.add((time) => {
    lenis.raf(time * 1000);
  });
  gsap.ticker.lagSmoothing(500, 33);

  // -------------------------------------------------------------------------
  // 2. Real-Time 4K-DPI Three.js WebGL Pistol Experience
  // -------------------------------------------------------------------------
  const experience = new PistolExperience(canvas, {
    onChapterChange(chapterIndex) {
      navSteps.forEach((btn, idx) => {
        btn.classList.toggle('is-active', idx === chapterIndex);
      });
    },

    onReloadStageChange(stageIndex) {
      reloadStepEls.forEach((el, idx) => {
        el.classList.toggle('is-active', idx === stageIndex);
        el.classList.toggle('is-done', stageIndex >= 0 && idx < stageIndex);
      });
    },

    onFrameTelemetry({ fireTension, inspectWeight, shellProgress }) {
      const ignited = shellProgress > 0.01;
      const barScale = ignited ? 1 : fireTension * 0.42;
      fireTensionBar.style.transform = `scaleX(${barScale})`;
      fireStatusLabel.classList.toggle('is-hot', ignited || fireTension > 0.65);

      if (shellProgress > 0.34) {
        fireStatusLabel.textContent = 'BRASS IMPACT — BOUNCE';
      } else if (ignited) {
        fireStatusLabel.textContent = 'IGNITION — EXTRACTION';
      } else if (fireTension > 0.12) {
        fireStatusLabel.textContent = 'TRIGGER TAKE-UP';
      } else {
        fireStatusLabel.textContent = 'BORE AXIS LOCKED';
      }

      document.body.classList.toggle('is-inspect-ready', inspectWeight > 0.42);
    },
  });

  // Initialize WebGL after initial paint frames so preloader shutter renders immediately
  const sceneReadyPromise = new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        experience.init().then(resolve);
      });
    });
  });

  // -------------------------------------------------------------------------
  // 3. GSAP ScrollTrigger — Lock 5 Editorial Plates & Architectural Backdrops
  // -------------------------------------------------------------------------
  const chapterEls = Array.from(document.querySelectorAll('.chapter'));
  const chapterReloadEl = document.getElementById('chapter-reload');
  const chapterProgress = [0, 0, 0, 0, 0];

  function clipCurtainToSection(bgEl, sectionEl) {
    const vh = Math.max(1, window.innerHeight);
    const rect = sectionEl.getBoundingClientRect();
    const topClip = Math.max(0, Math.min(vh, rect.top));
    const botClip = Math.max(0, Math.min(vh, vh - rect.bottom));
    bgEl.style.clipPath = `inset(${topClip.toFixed(1)}px 0 ${botClip.toFixed(1)}px 0)`;
  }

  function syncBackdropLayers() {
    const [c1, c2, c3, c4, c5] = chapterProgress;

    // Plate 01 Hero backdrop parallax & clean handoff to Plate 02 charcoal wall
    const heroAlpha = clamp01(1 - c1 * 1.45);
    bgHero.style.opacity = heroAlpha.toFixed(4);
    heroWordmark.style.transform = `translate3d(${(-c1 * 4.5).toFixed(2)}%, ${(-c1 * 8).toFixed(2)}%, 0)`;
    heroAccentBar.style.transform = `scaleX(${Math.max(0, 1 - c1 * 1.35).toFixed(4)})`;

    // Plate 02 Deep-charcoal split tracks its DOM section 1:1 physically BEHIND WebGL canvas
    clipCurtainToSection(bgReload, chapterReloadEl);

    // Plate 03 Monumental "9×19" behind 4K Macro CNC Surface Study
    const macIn = clamp01((c2 - 0.72) / 0.24);
    const macOut = clamp01(1 - Math.max(0, (c3 - 0.62) / 0.34));
    bgMacro.style.opacity = (macIn * macOut).toFixed(4);
    macroType.style.transform = `translateX(${((0.5 - c3) * 7).toFixed(2)}%)`;

    // Plate 04 "IMPULSE", Bore Axis & Floor Datum
    const fireIn = clamp01((c3 - 0.62) / 0.32);
    const fireOut = clamp01(1 - Math.max(0, (c4 - 0.76) / 0.22));
    bgFire.style.opacity = (fireIn * fireOut).toFixed(4);

    // Plate 05 Specimen Plinth
    const specIn = clamp01((c4 - 0.76) / 0.22);
    bgSpecimen.style.opacity = Math.max(specIn, clamp01(c5 * 1.6)).toFixed(4);
  }

  chapterEls.forEach((sectionEl, idx) => {
    const triggerStart = idx === chapterEls.length - 1 ? 'top bottom' : 'top top';
    const triggerEnd = idx === chapterEls.length - 1 ? 'bottom bottom' : 'bottom top';

    ScrollTrigger.create({
      trigger: sectionEl,
      start: triggerStart,
      end: triggerEnd,
      scrub: true,
      onUpdate: (self) => {
        chapterProgress[idx] = self.progress;
        experience.setChapterProgress(idx, self.progress);
        syncBackdropLayers();
      },
    });
  });

  lenis.on('scroll', syncBackdropLayers);
  window.addEventListener('resize', syncBackdropLayers, { passive: true });
  syncBackdropLayers();

  // Subtle editorial plate copy reveal
  document.querySelectorAll('.editorial-col, .macro-frame, .fire-frame, .specimen-frame').forEach((el) => {
    gsap.fromTo(
      el,
      { opacity: 0, y: 18 },
      {
        opacity: 1,
        y: 0,
        duration: 0.7,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: el.closest('.chapter'),
          start: 'top 62%',
          end: 'top 25%',
          toggleActions: 'play none none reverse',
        },
      }
    );
  });

  // -------------------------------------------------------------------------
  // 4. Smooth Navigation Anchor Jumps via Lenis
  // -------------------------------------------------------------------------
  document.querySelectorAll('[data-scroll-to]').forEach((trigger) => {
    trigger.addEventListener('click', (e) => {
      e.preventDefault();
      const targetSel = trigger.getAttribute('data-scroll-to');
      const targetEl = document.querySelector(targetSel);
      if (!targetEl) return;
      lenis.scrollTo(targetEl, {
        offset: 0,
        duration: 1.4,
        easing: (t) => 1 - Math.pow(1 - t, 4),
      });
    });
  });

  // -------------------------------------------------------------------------
  // 5. Plate 05 Interactive Specimen Mechanical Controls
  // -------------------------------------------------------------------------
  const btnCycleSlide = document.getElementById('btn-cycle-slide');
  const btnToggleMag = document.getElementById('btn-toggle-mag');
  const btnFireImpulse = document.getElementById('btn-fire-impulse');
  const btnResetView = document.getElementById('btn-reset-view');
  const btnReplayIntro = document.getElementById('btn-replay-intro');

  btnCycleSlide.addEventListener('click', () => {
    experience.cycleSlide();
  });

  btnToggleMag.addEventListener('click', () => {
    const ejected = experience.toggleMagazine();
    btnToggleMag.textContent = ejected ? 'SEAT MAG' : 'EJECT MAG';
  });

  btnFireImpulse.addEventListener('click', () => {
    experience.fireImpulse();
  });

  btnResetView.addEventListener('click', () => {
    experience.resetInspectionView();
    btnToggleMag.textContent = 'EJECT MAG';
  });

  // -------------------------------------------------------------------------
  // 6. Ballistic Preloader & Choreographed Hero Reveal
  // -------------------------------------------------------------------------
  const heroReveals = document.querySelectorAll('.reveal-hero');
  gsap.set(heroReveals, { opacity: 0, y: 24 });

  const preloader = createPreloader({
    onCleave() {
      experience.triggerHeroEntrance();
      gsap.to(heroReveals, {
        opacity: 1,
        y: 0,
        duration: 0.9,
        stagger: 0.08,
        ease: 'power3.out',
        delay: 0.14,
      });
    },
    onComplete() {
      lenis.start();
      ScrollTrigger.refresh();
    },
  });

  btnReplayIntro.addEventListener('click', () => {
    lenis.scrollTo(0, { immediate: true });
    lenis.stop();
    chapterProgress.fill(0);
    for (let i = 0; i < 5; i++) experience.setChapterProgress(i, 0);
    syncBackdropLayers();
    gsap.set(heroReveals, { opacity: 0, y: 24 });
    preloader.play(Promise.resolve());
  });

  preloader.play(sceneReadyPromise);

  window.__KALT09__ = {
    experience,
    lenis,
    chapterProgress,
    getScrollMax: () => Math.max(1, document.documentElement.scrollHeight - window.innerHeight),
  };
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
