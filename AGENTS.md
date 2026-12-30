# AGENTS.md — Kinetic Editorial Pistol Showcase

## North Star
Build a museum-grade, ultra-minimal interactive 3D scrollytelling experience designed to stand out in a short X showcase clip. Dummy editorial copy is completely fine—the entire focus is visual taste, sculptural lighting, creative choreography, and silky 60–120fps motion.

## Aesthetic & Taste
- **Vibe:** Swiss editorial gallery meets luxury industrial design (think Leica, Dieter Rams, or an Awwwards studio piece—not a video game menu or tactical dashboard).
- **Composition:** Stark, bright gallery-light surfaces with subtle architectural breathing room, occasional asymmetric tonal splits, generous negative space, crisp hairline accents, and monumental typography that plays with foreground/background depth around the 3D subject.
- **Color Restraint:** Predominantly clean alabaster/off-white and deep charcoal, paired with a single surgical accent color (e.g., international safety orange) used sparingly for emphasis.
- **Anti-Clutter Rule:** No sci-fi HUDs, floating stat cards, heavy boxes, neon glows, generic gradients, or visual noise. Every element on screen should feel deliberate and quiet.

## Concept & Experience Arc
- **Preloader:** Open with a minimal, high-tension loading beat inspired by a bullet being fired—when loading completes, let that firing impulse cleanly break open the screen into the live site.
- **Hero & Navigation:** A clean, restrained top navbar and bold editorial hero introducing a sleek, **matte-black slide pistol** (not a revolver) rendered in real-time Three.js.
- **Persistent Scroll Choreography:** Keep the 3D pistol alive across the scroll journey so it travels down the page with the viewer—fluidly shifting position, angle, and scale to balance alternating editorial content.
- **Kinetic & Mechanical Moments:** Weave expressive firearm motion naturally into the scroll narrative—for example, a weighted flourish spin, a crisp mechanical reload, a punchy firing/recoil moment, or a clean inspection state at the end. You have full creative freedom over the exact sequence, pacing, camera angles, and micro-details; prioritize what feels most fluid, surprising, and cinematic.

## Technical Direction
- Use real-time **Three.js** paired with a buttery smooth scroll + animation stack (e.g., Lenis + GSAP ScrollTrigger, or your preferred equivalent).
- **Lighting & Material Craft:** Matte-black metal disappears easily if lit poorly—use refined studio reflections and subtle rim lighting so the pistol's bevels, slide, and silhouette look sculpted and premium against the light background.
- **3D Asset Strategy:** Load `./assets/pistol.glb` if present (mapping its moving sub-parts for mechanical animation). If no model file exists yet, craft a sleek, well-proportioned procedural slide pistol with separated moving components so the full experience runs cleanly right away.
- **Polish:** Keep forward and reverse scrolling seamless, ensure copy and 3D geometry never clash awkwardly, and verify everything runs cleanly on localhost with zero console errors.