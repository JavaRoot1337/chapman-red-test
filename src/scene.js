import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createPack } from './model.js';

export function createScene(host, { onChange, onContextLost }) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'default' });
  renderer.setClearColor(0x141513, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .85;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', '3D-модель открытой пачки Chapman Red. Стрелки — вращение, плюс и минус — масштаб, Home — начальный вид.');
  canvas.setAttribute('aria-describedby', 'gesture-hint');
  host.append(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, .1, 120);
  const target = new THREE.Vector3(0, 4.9, -.15);
  const direction = new THREE.Vector3(.30, .24, 1).normalize();
  const controls = new OrbitControls(camera, canvas);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  controls.target.copy(target);
  controls.enablePan = false;
  controls.enableDamping = !motion.matches;
  controls.dampingFactor = .085;
  controls.rotateSpeed = .65;
  controls.zoomSpeed = .8;
  controls.minPolarAngle = .04;
  controls.maxPolarAngle = Math.PI - .04;
  controls.minDistance = 10.6;
  controls.maxDistance = 48;
  controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;

  const generator = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = generator.fromScene(room, .04);
  scene.environment = environment.texture;
  scene.environmentIntensity = .4;
  room.dispose();
  generator.dispose();

  const pack = createPack();
  scene.add(pack);
  scene.add(new THREE.HemisphereLight('#fff5df', '#595b46', .65));
  const key = new THREE.DirectionalLight('#fff1d8', 2.3);
  key.position.set(-7, 14, 12);
  key.target.position.set(0, 4, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -10, right: 10, top: 11, bottom: -8, near: .5, far: 40 });
  key.shadow.normalBias = .035;
  key.shadow.bias = -.0002;
  key.shadow.radius = 3;
  scene.add(key, key.target);
  const fill = new THREE.DirectionalLight('#e2e9de', .8);
  fill.position.set(9, 8, 3);
  scene.add(fill);
  const rim = new THREE.DirectionalLight('#f2d5b0', 1.6);
  rim.position.set(-3, 10, -7);
  scene.add(rim);

  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = shadowCanvas.height = 128;
  const ctx = shadowCanvas.getContext('2d');
  const gradient = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(0,0,0,.5)');
  gradient.addColorStop(.4, 'rgba(0,0,0,.3)');
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const shadowTexture = new THREE.CanvasTexture(shadowCanvas);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(12, 8), new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false, opacity: .7 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -.045;
  scene.add(ground);

  let frame = 0;
  let remaining = 0;
  let disposed = false;
  let initialDistance = 23;
  let initialized = false;

  function render() {
    frame = 0;
    if (disposed || document.hidden) return;
    controls.update();
    renderer.render(scene, camera);
    if (--remaining > 0) invalidate(false);
  }

  function invalidate(restart = true) {
    if (disposed || document.hidden) return;
    if (restart) remaining = motion.matches ? 1 : 80;
    if (!frame) frame = requestAnimationFrame(render);
  }

  function changed() {
    const distance = controls.getDistance();
    onChange({ zoom: Math.round(initialDistance / distance * 100), atMin: distance <= controls.minDistance + .01, atMax: distance >= controls.maxDistance - .01 });
    invalidate();
  }

  function settle() {
    const damping = controls.enableDamping;
    controls.enableDamping = false;
    controls.update();
    controls.enableDamping = damping;
  }

  function resize() {
    const { width, height } = host.getBoundingClientRect();
    if (!width || !height) return;
    const ratio = initialized ? controls.getDistance() / initialDistance : 1;
    const vector = initialized ? camera.position.clone().sub(target).normalize() : direction.clone();
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio, width < 600 ? 1.35 : 1.75));
    renderer.setSize(width, height);
    initialDistance = Math.max(22.5, 17.5 / camera.aspect);
    initialDistance = Math.min(initialDistance, 34);
    camera.position.copy(target).addScaledVector(vector, THREE.MathUtils.clamp(initialDistance * ratio, controls.minDistance, controls.maxDistance));
    settle();
    initialized = true;
    changed();
  }

  function zoom(factor) {
    settle();
    const vector = camera.position.clone().sub(target);
    vector.setLength(THREE.MathUtils.clamp(vector.length() * factor, controls.minDistance, controls.maxDistance));
    camera.position.copy(target).add(vector);
    controls.update();
    changed();
  }

  function rotate(horizontal, vertical) {
    settle();
    const spherical = new THREE.Spherical().setFromVector3(camera.position.clone().sub(target));
    spherical.theta += horizontal;
    spherical.phi = THREE.MathUtils.clamp(spherical.phi + vertical, controls.minPolarAngle, controls.maxPolarAngle);
    camera.position.copy(target).add(new THREE.Vector3().setFromSpherical(spherical));
    controls.update();
    changed();
  }

  function reset() {
    settle();
    controls.target.copy(target);
    camera.position.copy(target).addScaledVector(direction, initialDistance);
    controls.update();
    changed();
  }

  function keyboard(evt) {
    const step = Math.PI / 24;
    const actions = {
      ArrowLeft: () => rotate(-step, 0), ArrowRight: () => rotate(step, 0),
      ArrowUp: () => rotate(0, -step), ArrowDown: () => rotate(0, step),
      '+': () => zoom(.85), '=': () => zoom(.85), '-': () => zoom(1 / .85),
      Home: reset,
    };
    if (actions[evt.key]) {
      evt.preventDefault();
      actions[evt.key]();
    }
  }

  function visibility() {
    if (document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else invalidate();
  }

  function reducedMotion() {
    settle();
    controls.enableDamping = !motion.matches;
    invalidate();
  }

  function contextLost(evt) {
    evt.preventDefault();
    onContextLost();
  }

  controls.addEventListener('change', changed);
  controls.addEventListener('start', invalidate);
  canvas.addEventListener('keydown', keyboard);
  canvas.addEventListener('webglcontextlost', contextLost);
  document.addEventListener('visibilitychange', visibility);
  motion.addEventListener('change', reducedMotion);
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();

  return {
    zoomIn: () => zoom(.85),
    zoomOut: () => zoom(1 / .85),
    reset,
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      controls.removeEventListener('change', changed);
      controls.removeEventListener('start', invalidate);
      controls.dispose();
      canvas.removeEventListener('keydown', keyboard);
      canvas.removeEventListener('webglcontextlost', contextLost);
      document.removeEventListener('visibilitychange', visibility);
      motion.removeEventListener('change', reducedMotion);
      const geometries = new Set();
      const materials = new Set();
      scene.traverse(object => {
        if (object.geometry) geometries.add(object.geometry);
        if (object.material) (Array.isArray(object.material) ? object.material : [object.material]).forEach(material => materials.add(material));
      });
      geometries.forEach(geometry => geometry.dispose());
      materials.forEach(material => material.dispose());
      pack.userData.textures.forEach(texture => texture.dispose());
      shadowTexture.dispose();
      environment.dispose();
      key.shadow.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
