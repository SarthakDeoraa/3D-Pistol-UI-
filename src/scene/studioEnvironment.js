import * as THREE from 'three';

/**
 * Constructs a Leica / Phase One industrial product-photography studio environment
 * inside a high-contrast PMREM cubemap.
 *
 * Razor-bright narrow specular softboxes flanked by deep negative-fill flags give
 * matte-black DLC metal and stippled polymer true photographic edge contrast.
 */
export function createStudioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#111216');

  const studioRoom = new THREE.Mesh(
    new THREE.BoxGeometry(30, 24, 30),
    new THREE.MeshBasicMaterial({
      color: '#23262c',
      side: THREE.BackSide,
    })
  );
  envScene.add(studioRoom);

  const addPanel = (w, h, color, intensity, pos, lookAt = [0, 0, 0]) => {
    const c = new THREE.Color(color).multiplyScalar(intensity);
    const mat = new THREE.MeshBasicMaterial({
      color: c,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(lookAt[0], lookAt[1], lookAt[2]);
    envScene.add(mesh);
    return mesh;
  };

  // 1. Razor-bright overhead linear strip softbox — draws liquid silver highlights along slide chamfers
  addPanel(19, 2.4, '#ffffff', 5.4, [0, 8.2, 2.2], [0, 0, 0]);

  // 2. Crisp rear-top rim strip — carves razor-clean silhouette edge on sights, optic plate & slide
  addPanel(19, 1.4, '#eaf3ff', 6.4, [0.4, 6.6, -5.6], [0, 0.2, 0]);

  // 3. Sculptural front-left key diffuser — illuminates +Z slide face, serration walls, Torx heads & stipple
  addPanel(11.5, 6.0, '#fffcf5', 2.85, [-4.8, 3.3, 8.6], [0, 0, 0]);

  // 4. Crisp grazing front-right reflector — catches ejection port bevel, front serrations & rail slots
  addPanel(4.8, 7.6, '#f4f8ff', 3.7, [6.8, 2.4, 6.6], [0, 0, 0]);

  // 5. Horizontal front-center tonal scrim — gives subtle sculpted sheen across broad flat slide & grip
  addPanel(10.0, 2.0, '#e6ebf5', 2.05, [0.6, 0.6, 10.6], [0, 0, 0]);

  // 6. Muzzle nose rim card — illuminates carry bull-nose bevel & 11° stainless target crown
  addPanel(4.4, 4.4, '#ffffff', 3.9, [10.4, 1.2, 2.4], [0, 0.2, 0]);

  // 7. Left-rear cool edge kicker — separates ergonomic palm-swell backstrap & rear serrations
  addPanel(4.8, 8.2, '#e4eeff', 3.6, [-9.8, 1.6, -4.4], [0, 0, 0]);

  // 8. Soft gallery-floor alabaster bounce — reveals trigger guard undercut, Picatinny slots & magwell
  addPanel(20, 15, '#eeeae1', 1.18, [0, -8.2, 1.6], [0, 0, 0]);

  // 9. Selective black velvet negative-fill flags off-axis for luxury high-contrast shading
  addPanel(7.0, 3.2, '#030304', 1.0, [0.2, -3.8, 8.6], [0, 0, 0]);
  addPanel(8.0, 4.2, '#030304', 1.0, [0, -1.6, -8.6], [0, 0, 0]);

  const envRT = pmrem.fromScene(envScene, 0.011);
  pmrem.dispose();

  envScene.traverse((obj) => {
    if (obj.isMesh) {
      obj.geometry.dispose();
      obj.material.dispose();
    }
  });

  return envRT.texture;
}

/**
 * Real-time studio light rig paired with 2048px soft gallery shadows and a dynamic
 * muzzle ignition flash point light.
 */
export function createStudioLights(scene) {
  const hemi = new THREE.HemisphereLight('#fcfaf6', '#d6d0c4', 0.42);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight('#fffdf8', 2.55);
  keyLight.position.set(-2.4, 5.6, 4.5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 1.0;
  keyLight.shadow.camera.far = 16.0;
  const d = 3.6;
  keyLight.shadow.camera.left = -d;
  keyLight.shadow.camera.right = d;
  keyLight.shadow.camera.top = d;
  keyLight.shadow.camera.bottom = -d;
  keyLight.shadow.bias = -0.00035;
  keyLight.shadow.normalBias = 0.008;
  keyLight.shadow.radius = 5;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight('#e5f0ff', 2.35);
  rimLight.position.set(2.8, 4.4, -4.6);
  scene.add(rimLight);

  // Sculptural front-right grazing light so front serrations, stipple texture & Torx screws catch crisp speculars
  const edgeKicker = new THREE.DirectionalLight('#f8faff', 1.45);
  edgeKicker.position.set(4.5, 1.4, 3.8);
  scene.add(edgeKicker);

  const bounceLight = new THREE.DirectionalLight('#f2ece2', 0.55);
  bounceLight.position.set(0.8, -3.8, 2.8);
  scene.add(bounceLight);

  const muzzleLight = new THREE.PointLight('#ff8438', 0, 6.0, 1.9);
  muzzleLight.position.set(1.2, 0.25, 0.35);
  scene.add(muzzleLight);

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 14),
    new THREE.ShadowMaterial({
      color: new THREE.Color('#121210'),
      opacity: 0.12,
      transparent: true,
      depthWrite: false,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(0, -1.14, 0);
  shadowPlane.receiveShadow = true;
  scene.add(shadowPlane);

  return {
    hemi,
    keyLight,
    rimLight,
    edgeKicker,
    bounceLight,
    muzzleLight,
    shadowPlane,
  };
}
