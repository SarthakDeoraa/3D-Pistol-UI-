import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PISTOL_GLB_URL } from 'virtual:pistol-asset';
import { createProceduralPistol } from './createProceduralPistol.js';
import { createPistolMaterials, createSoftRadialTexture } from './materials.js';

/**
 * Loads ./assets/pistol.glb if present on disk (detected via virtual:pistol-asset
 * at dev/build time so zero 404 console errors ever occur when absent).
 *
 * When a GLB is loaded, auto-normalizes its scale & center to match our canonical
 * ~2.06-unit bounding frame, upgrades matte-black studio roughness/env reflections
 * if needed, and maps moving sub-parts (slide, barrel, magazine, trigger, slideStop,
 * magRelease) via case-insensitive name matching.
 */
export async function loadPistolRig(maxAnisotropy = 16) {
  const params = new URLSearchParams(window.location.search);
  const overrideUrl = params.get('glb');
  const targetUrl = overrideUrl || PISTOL_GLB_URL;

  if (!targetUrl) {
    return createProceduralPistol(maxAnisotropy);
  }

  try {
    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync(targetUrl);
    return wrapLoadedGltfPistol(gltf.scene, maxAnisotropy);
  } catch (err) {
    console.warn('[KALT 09] Could not load GLB asset; using procedural pistol fallback.', err);
    return createProceduralPistol(maxAnisotropy);
  }
}

function wrapLoadedGltfPistol(model, maxAnisotropy = 16) {
  const mats = createPistolMaterials(maxAnisotropy);

  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z) || 1;
  const normScale = 2.04 / maxDim;
  model.scale.multiplyScalar(normScale);
  model.position.sub(center.multiplyScalar(normScale));

  if (size.z > size.x * 1.15) {
    model.rotation.y = Math.PI / 2;
  }

  const root = new THREE.Group();
  root.name = 'KALT09_GLB_Root';

  const recoilPivot = new THREE.Group();
  recoilPivot.position.set(-0.52, -0.14, 0);
  root.add(recoilPivot);

  const body = new THREE.Group();
  body.position.set(0.52, 0.14, 0);
  recoilPivot.add(body);
  body.add(model);

  const found = {
    slide: null,
    barrel: null,
    frame: null,
    trigger: null,
    slideStop: null,
    magRelease: null,
    magazine: null,
  };

  model.traverse((node) => {
    if (node.isMesh) {
      node.castShadow = true;
      node.receiveShadow = true;
      if (node.material && 'envMapIntensity' in node.material) {
        node.material.envMapIntensity = Math.max(node.material.envMapIntensity ?? 1, 1.35);
      }
    }
    const n = (node.name || '').toLowerCase();
    if (!found.slide && /slide|bolt/.test(n)) found.slide = node;
    else if (!found.barrel && /barrel|chamber/.test(n)) found.barrel = node;
    else if (!found.magazine && /mag(azine)?(?!.*rel)/.test(n)) found.magazine = node;
    else if (!found.trigger && /trigger/.test(n)) found.trigger = node;
    else if (!found.slideStop && /slide.?stop|catch/.test(n)) found.slideStop = node;
    else if (!found.magRelease && /mag.?rel/.test(n)) found.magRelease = node;
    else if (!found.frame && /frame|grip|lower|receiver/.test(n)) found.frame = node;
  });

  Object.entries(found).forEach(([, node]) => {
    if (node) {
      node.userData.basePos = node.position.clone();
      node.userData.baseRot = node.rotation.clone();
    }
  });

  // Reuse procedural ballistic FX (floor-bouncing brass shell + shadow + bounce rings + muzzle impulse)
  const proceduralEffects = createProceduralPistol(maxAnisotropy);
  const {
    ejectedShell,
    shellShadow,
    shellShadowMat,
    bounceRing1,
    bounceRing2,
    projectile,
    projectileWakeMat,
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
  } = proceduralEffects.parts;

  const worldFx = proceduralEffects.worldFx;
  root.add(projectile);
  body.add(muzzleImpulse);

  const noop = () => new THREE.Group();

  return {
    root,
    worldFx,
    recoilPivot,
    body,
    mats,
    parts: {
      slide: found.slide || noop(),
      barrel: found.barrel || noop(),
      frame: found.frame || model,
      trigger: found.trigger || noop(),
      slideStop: found.slideStop || noop(),
      magRelease: found.magRelease || noop(),
      magazine: found.magazine || noop(),
      magRound: noop(),
      witnessMeshes: [],
      chamberRound: noop(),
      ejectedShell,
      shellShadow,
      shellShadowMat,
      bounceRing1,
      bounceRing2,
      projectile,
      projectileWakeMat,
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
    isProcedural: false,
    _vaporTex: createSoftRadialTexture(64, 0.25),
  };
}
