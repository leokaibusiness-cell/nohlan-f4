/* NOHLAN F4 — Section 8 : monoplace de Formule 1 3D interactive.
   Modèle GLB fourni (Red Bull RB22), rotation au glisser + rotation
   automatique au repos. Chargé uniquement hors reduced-motion. */

const host = document.querySelector("[data-f1-viewport]");
if (!host) {
  throw new Error("f1 viewport missing");
}

let THREE;
let GLTFLoader;
let DRACOLoader;
try {
  THREE = await import("three");
  ({ GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js"));
  ({ DRACOLoader } = await import("three/addons/loaders/DRACOLoader.js"));
} catch (error) {
  throw new Error("three unavailable");
}

const width = () => host.clientWidth || 1;
const height = () => host.clientHeight || 1;

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(width(), height());
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
host.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(36, width() / height(), 0.1, 200);

scene.add(new THREE.HemisphereLight(0xf4f6f8, 0x2a2d30, 1.35));
const key = new THREE.DirectionalLight(0xffffff, 2.4);
key.position.set(5, 8, 6);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
scene.add(key);
const rim = new THREE.DirectionalLight(0xdfe6ec, 1.2);
rim.position.set(-6, 4, -5);
scene.add(rim);

const car = new THREE.Group();
scene.add(car);

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(6, 48),
  new THREE.ShadowMaterial({ opacity: 0.16 }),
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

/* Chargement du modèle (Draco + textures WebP) */
const loader = new GLTFLoader();
const draco = new DRACOLoader();
draco.setDecoderPath("./vendor/three/examples/jsm/libs/draco/gltf/");
loader.setDRACOLoader(draco);
loader.load(
  "assets/models/redbull-f1.glb",
  (gltf) => {
    const model = gltf.scene;
    model.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        if (child.material) child.material.envMapIntensity = 0.8;
      }
    });

    const preBox = new THREE.Box3().setFromObject(model);
    const preSize = preBox.getSize(new THREE.Vector3());
    if (preSize.x > preSize.z) model.rotation.y = Math.PI / 2;

    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const minY = box.min.y;
    const centerX = center.x;
    const centerZ = center.z;

    const scale = 5 / Math.max(size.x, size.z);
    model.scale.setScalar(scale);
    model.position.set(
      -centerX * scale,
      -minY * scale,
      -centerZ * scale,
    );

    const scaled = size.clone().multiplyScalar(scale);
    carRadius =
      0.5 * Math.sqrt(scaled.x ** 2 + scaled.y ** 2 + scaled.z ** 2);

    car.add(model);
    frameCamera();
  },
  undefined,
  () => {},
);

/* Interaction : glisser pour tourner + rotation automatique */
let autoSpin = true;
let dragVelocity = 0;
let dragging = false;
let lastX = 0;

host.addEventListener("pointerdown", (event) => {
  dragging = true;
  autoSpin = false;
  lastX = event.clientX;
  host.setPointerCapture(event.pointerId);
});

host.addEventListener("pointermove", (event) => {
  if (!dragging) return;
  dragVelocity = (event.clientX - lastX) * 0.006;
  car.rotation.y += dragVelocity;
  lastX = event.clientX;
});

const endDrag = () => {
  if (!dragging) return;
  dragging = false;
  autoSpin = true;
};

host.addEventListener("pointerup", endDrag);
host.addEventListener("pointercancel", endDrag);

const resize = () => {
  const w = width();
  const h = height();
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  frameCamera();
};
window.addEventListener("resize", resize);
new ResizeObserver(resize).observe(host);

/* Recadrage : la monoplace doit tenir dans le panneau, quel que soit son format. */
let carRadius = 3.2;
function frameCamera() {
  const vFov = (camera.fov * Math.PI) / 180;
  const hFov = 2 * Math.atan(camera.aspect * Math.tan(vFov / 2));
  const distance = carRadius / Math.sin(Math.min(vFov, hFov) / 2);
  camera.position.set(0, carRadius * 0.42, distance * 0.93);
  camera.lookAt(0, carRadius * 0.3, 0);
}
frameCamera();

let idleTime = 0;
renderer.setAnimationLoop(() => {
  if (autoSpin && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    idleTime += 0.016;
    car.rotation.y += 0.0035;
    car.position.y = Math.sin(idleTime * 1.2) * 0.02;
  } else {
    car.rotation.y += dragVelocity;
    dragVelocity *= 0.94;
  }
  renderer.render(scene, camera);
});
