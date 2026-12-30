import * as THREE from 'three';

/**
 * Deterministic fast PRNG for reproducible high-res procedural surface textures.
 */
function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Converts a scalar heightfield (Float32Array, 0..1) into a true RGB tangent-space
 * Normal Map CanvasTexture (OpenGL +Y convention) using Sobel gradients.
 */
function heightToNormalTexture(height, size, strength = 2.0, repeatX = 1, repeatY = 1, maxAniso = 16) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const mask = size - 1;

  for (let y = 0; y < size; y++) {
    const ym = ((y - 1) & mask) * size;
    const yc = y * size;
    const yp = ((y + 1) & mask) * size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1) & mask;
      const xp = (x + 1) & mask;

      const tl = height[ym + xm];
      const tc = height[ym + x];
      const tr = height[ym + xp];
      const ml = height[yc + xm];
      const mr = height[yc + xp];
      const bl = height[yp + xm];
      const bc = height[yp + x];
      const br = height[yp + xp];

      const dx = (tr + 2 * mr + br - (tl + 2 * ml + bl)) * strength;
      const dy = (bl + 2 * bc + br - (tl + 2 * tc + tr)) * strength;
      const invLen = 1.0 / Math.sqrt(dx * dx + dy * dy + 1.0);

      const idx = (yc + x) * 4;
      d[idx] = Math.max(0, Math.min(255, ((-dx * invLen) * 0.5 + 0.5) * 255)) | 0;
      d[idx + 1] = Math.max(0, Math.min(255, ((-dy * invLen) * 0.5 + 0.5) * 255)) | 0;
      d[idx + 2] = Math.max(0, Math.min(255, (invLen * 0.5 + 0.5) * 255)) | 0;
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Converts a scalar array (0..1) into a grayscale CanvasTexture.
 */
function scalarToGrayTexture(arr, size, repeatX = 1, repeatY = 1, maxAniso = 16, srgb = false) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;

  for (let i = 0; i < size * size; i++) {
    const v = Math.max(0, Math.min(255, (arr[i] * 255) | 0));
    const idx = i * 4;
    d[idx] = v;
    d[idx + 1] = v;
    d[idx + 2] = v;
    d[idx + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

/**
 * High-res tileable bead-blasted DLC / anodized metal PBR map set
 * (tangent-space normal map + organic anodized roughness variation map).
 */
function createMetalPbrMaps(size = 512, opts = {}) {
  const {
    seed = 4201,
    grainAmp = 0.22,
    brushAmp = 0.09,
    baseRough = 0.30,
    roughVar = 0.14,
    normalStrength = 1.4,
    repeatX = 4,
    repeatY = 4,
    maxAniso = 16,
  } = opts;

  const rng = createRng(seed);
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);

  const lowN = 16;
  const lowGrid = new Float32Array(lowN * lowN);
  for (let i = 0; i < lowGrid.length; i++) lowGrid[i] = rng();

  const rowStreaks = new Float32Array(size);
  for (let y = 0; y < size; y++) rowStreaks[y] = (rng() - 0.5) * brushAmp;

  const invSize = 1 / size;
  for (let y = 0; y < size; y++) {
    const gy = y * invSize * lowN;
    const y0 = gy | 0;
    const y1 = (y0 + 1) & 15;
    const fy = gy - y0;
    const sy = fy * fy * (3 - 2 * fy);
    const y0Row = y0 * lowN;
    const y1Row = y1 * lowN;
    const streak = rowStreaks[y];
    const rowOff = y * size;

    for (let x = 0; x < size; x++) {
      const gx = x * invSize * lowN;
      const x0 = gx | 0;
      const x1 = (x0 + 1) & 15;
      const fx = gx - x0;
      const sx = fx * fx * (3 - 2 * fx);

      const a = lowGrid[y0Row + x0];
      const b = lowGrid[y0Row + x1];
      const c = lowGrid[y1Row + x0];
      const d = lowGrid[y1Row + x1];
      const macro = (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;

      const fine = rng() - 0.5;
      const idx = rowOff + x;
      height[idx] = 0.5 + fine * grainAmp + streak + (macro - 0.5) * 0.07;
      rough[idx] = Math.max(
        0.1,
        Math.min(0.92, baseRough + (macro - 0.5) * roughVar + fine * 0.05 - streak * 0.22)
      );
    }
  }

  const normalMap = heightToNormalTexture(height, size, normalStrength, repeatX, repeatY, maxAniso);
  const roughnessMap = scalarToGrayTexture(rough, size, repeatX, repeatY, maxAniso, false);
  return { normalMap, roughnessMap };
}

/**
 * Photorealistic molded polymer / Magpul-style granular micro-stipple PBR pack:
 *   - Sharp tangent-space normal map (crisp diamond-pebble relief)
 *   - Roughness map (matte valleys, slightly satin pebble peaks)
 *   - Subtle albedo occlusion map (darkened micro-crevices so stippling pops like 4K macro!)
 */
function createPolymerStippleMaps(size = 512, maxAniso = 16) {
  const rng = createRng(99173);
  const height = new Float32Array(size * size);
  const rough = new Float32Array(size * size);
  const albedo = new Float32Array(size * size);

  const cell = 8;
  const cells = size / cell;
  const jitterX = new Float32Array(cells * cells);
  const jitterY = new Float32Array(cells * cells);
  const peakH = new Float32Array(cells * cells);

  for (let i = 0; i < cells * cells; i++) {
    jitterX[i] = (rng() - 0.5) * 0.36;
    jitterY[i] = (rng() - 0.5) * 0.36;
    peakH[i] = 0.72 + rng() * 0.28;
  }

  for (let y = 0; y < size; y++) {
    const cy = (y / cell) | 0;
    const ly = (y % cell) / cell - 0.5;
    const cRow = cy * cells;
    const rowOff = y * size;
    for (let x = 0; x < size; x++) {
      const cx = (x / cell) | 0;
      const lx = (x % cell) / cell - 0.5;
      const ci = cRow + cx;

      const dx = Math.abs(lx - jitterX[ci] * 0.34);
      const dy = Math.abs(ly - jitterY[ci] * 0.34);
      const diamond = Math.max(0, 1.0 - (dx + dy) * 2.1);
      const rounded = Math.pow(diamond, 0.68) * peakH[ci];
      const grit = (rng() - 0.5) * 0.14;

      const idx = rowOff + x;
      height[idx] = Math.max(0, Math.min(1, 0.10 + rounded * 0.82 + grit));
      rough[idx] = Math.max(0.42, Math.min(0.95, 0.88 - rounded * 0.32 + grit * 0.1));
      // Subtle crevice micro-AO so every granular pebble reads sharply in studio light!
      albedo[idx] = Math.max(0.06, Math.min(0.24, 0.085 + rounded * 0.115 + grit * 0.03));
    }
  }

  const repX = 4.2;
  const repY = 6.4;
  const normalMap = heightToNormalTexture(height, size, 5.2, repX, repY, maxAniso);
  const roughnessMap = scalarToGrayTexture(rough, size, repX, repY, maxAniso, false);
  const map = scalarToGrayTexture(albedo, size, repX, repY, maxAniso, true);
  return { map, normalMap, roughnessMap };
}

/**
 * Generates razor-sharp 2K transparent laser-engraved industrial markings decal.
 */
function createLaserMarkingDecal(lines, opts = {}) {
  const {
    width = 1024,
    height = 256,
    align = 'left',
    color = 'rgba(228, 232, 238, 0.78)',
    accentColor = 'rgba(240, 68, 22, 0.94)',
    maxAniso = 16,
  } = opts;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, width, height);

  ctx.textBaseline = 'middle';
  ctx.textAlign = align;

  lines.forEach((item) => {
    ctx.save();
    ctx.font = item.font || '600 44px "Archivo", "Helvetica Neue", Arial, sans-serif';
    ctx.fillStyle = item.accent ? accentColor : item.color || color;
    const x = item.x ?? (align === 'center' ? width / 2 : 32);
    const y = item.y ?? height / 2;

    if (item.letterSpacing && item.text) {
      const chars = item.text.split('');
      let cursor = x;
      ctx.textAlign = 'left';
      for (const ch of chars) {
        ctx.fillText(ch, cursor, y);
        cursor += ctx.measureText(ch).width + item.letterSpacing;
      }
    } else if (item.rect) {
      ctx.fillRect(item.rect[0], item.rect[1], item.rect[2], item.rect[3]);
    } else if (item.strokeRect) {
      ctx.strokeStyle = item.color || color;
      ctx.lineWidth = item.lineWidth || 3;
      ctx.strokeRect(item.strokeRect[0], item.strokeRect[1], item.strokeRect[2], item.strokeRect[3]);
    } else if (item.text) {
      ctx.fillText(item.text, x, y);
    }
    ctx.restore();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Soft radial optical plume & vapor texture helper.
 */
export function createSoftRadialTexture(size = 256, innerAlpha = 0.55) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size * 0.5;
  const grad = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
  grad.addColorStop(0, `rgba(255,255,255,${innerAlpha})`);
  grad.addColorStop(0.32, `rgba(255,255,255,${innerAlpha * 0.55})`);
  grad.addColorStop(0.68, `rgba(255,255,255,${innerAlpha * 0.14})`);
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Crisp dark radial contact shadow texture for the bouncing brass shell casing.
 */
export function createContactShadowTexture(size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size * 0.5;
  const grad = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
  grad.addColorStop(0, 'rgba(10, 10, 9, 0.78)');
  grad.addColorStop(0.38, 'rgba(10, 10, 9, 0.36)');
  grad.addColorStop(0.74, 'rgba(10, 10, 9, 0.08)');
  grad.addColorStop(1, 'rgba(10, 10, 9, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createPistolMaterials(maxAnisotropy = 16) {
  const aniso = Math.min(16, Math.max(4, maxAnisotropy || 8));

  const slideMaps = createMetalPbrMaps(512, {
    seed: 1107,
    grainAmp: 0.20,
    brushAmp: 0.10,
    baseRough: 0.29,
    roughVar: 0.14,
    normalStrength: 1.35,
    repeatX: 4,
    repeatY: 3,
    maxAniso: aniso,
  });

  const frameMaps = createMetalPbrMaps(512, {
    seed: 2293,
    grainAmp: 0.28,
    brushAmp: 0.03,
    baseRough: 0.42,
    roughVar: 0.16,
    normalStrength: 1.75,
    repeatX: 5,
    repeatY: 5,
    maxAniso: aniso,
  });

  const barrelMaps = createMetalPbrMaps(512, {
    seed: 7741,
    grainAmp: 0.08,
    brushAmp: 0.17,
    baseRough: 0.20,
    roughVar: 0.09,
    normalStrength: 1.05,
    repeatX: 2,
    repeatY: 6,
    maxAniso: aniso,
  });

  const stippleMaps = createPolymerStippleMaps(512, aniso);

  // 1. Matte-black bead-blasted DLC steel slide (deep sculpted satin graphite with razor chamfer highlights)
  const slideDLC = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#23262d'),
    metalness: 0.87,
    roughness: 1.0,
    roughnessMap: slideMaps.roughnessMap,
    normalMap: slideMaps.normalMap,
    normalScale: new THREE.Vector2(0.30, 0.30),
    clearcoat: 0.28,
    clearcoatRoughness: 0.24,
    envMapIntensity: 1.85,
  });

  // 2. Machined satin-bevel edge steel (serration lands, hip chamfer, carry nose bevel, levers)
  const slideBevelSteel = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#383d47'),
    metalness: 0.94,
    roughness: 1.0,
    roughnessMap: barrelMaps.roughnessMap,
    normalMap: barrelMaps.normalMap,
    normalScale: new THREE.Vector2(0.22, 0.22),
    clearcoat: 0.32,
    clearcoatRoughness: 0.18,
    envMapIntensity: 2.05,
  });

  // 3. Deep milled pocket DLC (serration valleys, milled recesses, combat sights)
  const slideSerration = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#0e1013'),
    metalness: 0.72,
    roughness: 0.48,
    normalMap: frameMaps.normalMap,
    normalScale: new THREE.Vector2(0.25, 0.25),
    clearcoat: 0.05,
    clearcoatRoughness: 0.55,
    envMapIntensity: 1.05,
  });

  // 4. Hard-coat Type-III anodized billet 7075-T6 aluminum lower frame
  const frameAnodized = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#1d2026'),
    metalness: 0.64,
    roughness: 1.0,
    roughnessMap: frameMaps.roughnessMap,
    normalMap: frameMaps.normalMap,
    normalScale: new THREE.Vector2(0.42, 0.42),
    clearcoat: 0.14,
    clearcoatRoughness: 0.38,
    envMapIntensity: 1.55,
  });

  // 5. Tactile molded glass-filled polymer / granular micro-stipple grip panels (Ref 1 MOE look!)
  const gripStipple = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ffffff'), // driven cleanly by stippleMaps.map (crevice AO + pebble highlights)
    map: stippleMaps.map,
    metalness: 0.14,
    roughness: 1.0,
    roughnessMap: stippleMaps.roughnessMap,
    normalMap: stippleMaps.normalMap,
    normalScale: new THREE.Vector2(1.45, 1.45),
    clearcoat: 0.08,
    clearcoatRoughness: 0.55,
    envMapIntensity: 1.35,
  });

  // 6. Satin PVD titanium-graphite fluted match barrel & laser-etched chamber hood
  const barrelPVD = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#4c5360'),
    metalness: 0.96,
    roughness: 1.0,
    roughnessMap: barrelMaps.roughnessMap,
    normalMap: barrelMaps.normalMap,
    normalScale: new THREE.Vector2(0.20, 0.20),
    clearcoat: 0.36,
    clearcoatRoughness: 0.15,
    envMapIntensity: 2.0,
  });

  // 7. Nitrited tool steel for Picatinny lugs, extractor, magwell funnel, basepad
  const controlsSteel = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#2a2e37'),
    metalness: 0.91,
    roughness: 0.24,
    normalMap: slideMaps.normalMap,
    normalScale: new THREE.Vector2(0.18, 0.18),
    clearcoat: 0.22,
    clearcoatRoughness: 0.22,
    envMapIntensity: 1.75,
  });

  // 8. Blued spring-steel magazine tube
  const magSteel = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#1f232a'),
    metalness: 0.92,
    roughness: 1.0,
    roughnessMap: barrelMaps.roughnessMap,
    normalMap: barrelMaps.normalMap,
    normalScale: new THREE.Vector2(0.16, 0.16),
    clearcoat: 0.22,
    clearcoatRoughness: 0.20,
    envMapIntensity: 1.65,
  });

  // 9. Deep black cavity / rifled bore / Torx sockets
  const cavityDark = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#050506'),
    metalness: 0.15,
    roughness: 0.96,
    envMapIntensity: 0.15,
  });

  // 10. Machined high-polish 9mm cartridge brass (gleams brilliantly during floor bounce!)
  const brass = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#e2b866'),
    metalness: 0.98,
    roughness: 0.13,
    clearcoat: 0.24,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.95,
  });

  // 11. Copper-jacketed 9mm FMJ projectile
  const copper = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#cf7d48'),
    metalness: 0.94,
    roughness: 0.19,
    clearcoat: 0.16,
    clearcoatRoughness: 0.18,
    envMapIntensity: 1.7,
  });

  // 12. Surgical International Safety Orange (#F04416)
  const safetyOrange = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#f04416'),
    emissive: new THREE.Color('#f04416'),
    emissiveIntensity: 0.14,
    metalness: 0.06,
    roughness: 0.25,
    clearcoat: 0.42,
    clearcoatRoughness: 0.18,
    envMapIntensity: 1.1,
  });

  // 13. Precision turned stainless steel (helical recoil spring, Torx rings, pins, crown rim)
  const machinedSteel = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#bec4ce'),
    metalness: 0.97,
    roughness: 0.15,
    clearcoat: 0.16,
    clearcoatRoughness: 0.15,
    envMapIntensity: 1.9,
  });

  // 14. Laser-etched industrial slide & chamber nomenclature decals
  const slideMarkingLeftTex = createLaserMarkingDecal(
    [
      { text: 'KALT', x: 36, y: 108, font: '800 84px "Archivo", "Helvetica Neue", Arial, sans-serif', letterSpacing: 14, color: 'rgba(228, 232, 238, 0.78)' },
      { text: '09', x: 368, y: 108, font: '700 84px "Barlow Condensed", Arial, sans-serif', letterSpacing: 4, accent: true },
      { rect: [36, 166, 420, 4], color: 'rgba(228, 232, 238, 0.36)' },
      { text: '9×19MM PARABELLUM · ZÜRICH SWISS', x: 36, y: 204, font: '600 28px "Archivo", Arial, sans-serif', letterSpacing: 6, color: 'rgba(210, 215, 224, 0.60)' },
    ],
    { width: 1024, height: 256, maxAniso: aniso }
  );

  const slideMarkingRightTex = createLaserMarkingDecal(
    [
      { text: 'SN 09-00412', x: 56, y: 96, font: '700 42px "Archivo", Arial, sans-serif', letterSpacing: 8, color: 'rgba(228, 232, 240, 0.66)' },
      { strokeRect: [56, 144, 52, 52], lineWidth: 5, color: 'rgba(228, 232, 240, 0.58)' },
      { rect: [77, 156, 10, 28], color: 'rgba(228, 232, 240, 0.58)' },
      { rect: [68, 165, 28, 10], color: 'rgba(228, 232, 240, 0.58)' },
      { text: 'PRO SERIES · DLC-7075', x: 132, y: 172, font: '600 32px "Archivo", Arial, sans-serif', letterSpacing: 6, color: 'rgba(210, 216, 226, 0.56)' },
    ],
    { width: 1024, height: 256, maxAniso: aniso }
  );

  const chamberMarkingTex = createLaserMarkingDecal(
    [
      { text: '9×19', x: 256, y: 96, font: '700 84px "Barlow Condensed", Arial, sans-serif', color: 'rgba(235, 239, 245, 0.84)' },
      { text: 'MATCH · 1:10 RH', x: 256, y: 176, font: '600 30px "Archivo", Arial, sans-serif', color: 'rgba(218, 222, 230, 0.58)' },
    ],
    { width: 512, height: 256, align: 'center', maxAniso: aniso }
  );

  const makeDecalMat = (map) =>
    new THREE.MeshStandardMaterial({
      map,
      transparent: true,
      roughness: 0.42,
      metalness: 0.25,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });

  return {
    slideDLC,
    slideBevelSteel,
    slideSerration,
    frameAnodized,
    gripStipple,
    barrelPVD,
    controlsSteel,
    magSteel,
    cavityDark,
    brass,
    copper,
    safetyOrange,
    machinedSteel,
    slideDecalLeft: makeDecalMat(slideMarkingLeftTex),
    slideDecalRight: makeDecalMat(slideMarkingRightTex),
    chamberDecal: makeDecalMat(chamberMarkingTex),
    textures: {
      slideNormal: slideMaps.normalMap,
      slideRough: slideMaps.roughnessMap,
      frameNormal: frameMaps.normalMap,
      frameRough: frameMaps.roughnessMap,
      barrelNormal: barrelMaps.normalMap,
      barrelRough: barrelMaps.roughnessMap,
      stippleMap: stippleMaps.map,
      stippleNormal: stippleMaps.normalMap,
      stippleRough: stippleMaps.roughnessMap,
      slideMarkingLeftTex,
      slideMarkingRightTex,
      chamberMarkingTex,
    },
  };
}
