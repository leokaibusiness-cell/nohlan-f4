import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const draco = new DRACOLoader()
  .setDecoderPath('vendor/three/examples/jsm/libs/draco/gltf/');
const loader = new GLTFLoader().setDRACOLoader(draco);

/* Software rasterisers stall the whole page on shadow passes and 2x buffers. */
function isSoftwareGL() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    return /swiftshader|llvmpipe|software|basic render/i.test(name);
  } catch {
    return true;
  }
}

/* Studio IBL built from emissive panels, so reflections read as real product
   lighting without shipping an HDR file. */
function studioEnvironment(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf3f4f4);
  const panel = (w, h, color, intensity, pos, rot) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }),
    );
    m.material.color.multiplyScalar(intensity);
    m.position.set(...pos);
    if (rot) m.rotation.set(...rot);
    scene.add(m);
  };
  panel(9, 5, 0xffffff, 5.2, [0, 4.4, 0], [Math.PI / 2, 0, 0]);
  panel(7, 6, 0xdfe6ee, 2.6, [-5, 1, 0], [0, Math.PI / 2, 0]);
  panel(7, 6, 0xffffff, 2.0, [5, 1, 0], [0, -Math.PI / 2, 0]);
  panel(9, 6, 0x9aa6b2, 1.1, [0, 1, -5], [0, 0, 0]);
  panel(9, 6, 0xffffff, 0.7, [0, 1, 5], [0, Math.PI, 0]);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(scene, 0.04).texture;
  pmrem.dispose();
  return tex;
}

/* Drag-to-rotate with inertia and an idle drift, shared by every stage. */
class Turntable {
  constructor(canvas, { minPolar = 0.55, maxPolar = 1.75, autoSpeed = 0.12 }) {
    this.yaw = 0; this.pitch = 0;
    this.vYaw = 0; this.vPitch = 0;
    this.dragging = false;
    this.autoSpeed = autoSpeed;
    this.minPolar = minPolar;
    this.maxPolar = maxPolar;
    this.t = 0;
    this.pointer = { x: 0, y: 0 };

    const down = (e) => {
      this.dragging = true;
      this.last = { x: e.clientX, y: e.clientY };
      canvas.classList.add('is-grabbing');
      canvas.setPointerCapture?.(e.pointerId);
    };
    const move = (e) => {
      const r = canvas.getBoundingClientRect();
      this.pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      this.pointer.y = ((e.clientY - r.top) / r.height) * 2 - 1;
      if (!this.dragging) return;
      this.vYaw = (e.clientX - this.last.x) * 0.008;
      this.vPitch = (e.clientY - this.last.y) * 0.005;
      this.last = { x: e.clientX, y: e.clientY };
    };
    /* A lifted finger leaves no hover position behind, so the lean returns to
       centre; a mouse keeps its last point, which is where the cursor still is. */
    const up = (e) => {
      this.dragging = false;
      canvas.classList.remove('is-grabbing');
      if (e && e.pointerType === 'touch') { this.pointer.x = 0; this.pointer.y = 0; }
    };

    canvas.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
  }

  step(dt) {
    this.t += dt;
    if (!this.dragging) {
      this.yaw += this.autoSpeed * dt;
      this.vYaw *= 0.9;
      this.vPitch *= 0.86;
    }
    this.yaw += this.vYaw;
    this.pitch = THREE.MathUtils.clamp(this.pitch + this.vPitch, this.minPolar - 1.15, this.maxPolar - 1.15);
    return { yaw: this.yaw, pitch: this.pitch };
  }
}

export function createStage(canvas, options = {}) {
  const {
    fov = 32,
    keyIntensity = 2.4,
    groundShadow = true,
    autoSpeed = 0.12,
    fit = 1.12,
    baseYaw = 0,
    pointerFollow = 0,
  } = options;

  const soft = isSoftwareGL();
  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: !soft, alpha: true,
    powerPreference: soft ? 'low-power' : 'high-performance',
  });
  renderer.setPixelRatio(soft ? 1 : Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = !soft;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 100);

  const env = studioEnvironment(renderer);
  scene.environment = env;

  const key = new THREE.DirectionalLight(0xffffff, keyIntensity);
  key.position.set(3.2, 5.4, 4.2);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 22;
  key.shadow.camera.left = -4; key.shadow.camera.right = 4;
  key.shadow.camera.top = 4; key.shadow.camera.bottom = -4;
  key.shadow.bias = -0.0012;
  key.shadow.normalBias = 0.02;
  scene.add(key);

  const rim = new THREE.DirectionalLight(0xcfe0ff, 1.15);
  rim.position.set(-4.5, 2.6, -3.4);
  scene.add(rim);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xbfc6cc, 0.55));

  const group = new THREE.Group();
  scene.add(group);

  let ground = null;
  if (groundShadow) {
    ground = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 14),
      new THREE.ShadowMaterial({ opacity: 0.24 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);
  }

  const turn = new Turntable(canvas, { autoSpeed });
  turn.yaw = baseYaw;

  const box = new THREE.Box3();
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();

  function reframe() {
    const aspect = Math.max(canvas.clientWidth / Math.max(canvas.clientHeight, 1), 0.25);
    const vFov = THREE.MathUtils.degToRad(fov);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
    // Fit the silhouette against the real canvas aspect: a bounding sphere makes
    // a flat subject like the F4 float tiny in a wide panel.
    const distV = (size.y * 0.5) / Math.tan(vFov / 2);
    const distH = (Math.max(size.x, size.z) * 0.5) / Math.tan(hFov / 2);
    dist = Math.max(distV, distH) * activeFit;
    camera.aspect = aspect;
    camera.position.set(0, dist * 0.12, dist);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    key.shadow.camera.far = dist * 4;
    key.shadow.camera.updateProjectionMatrix();
  }

  function applySubject() {
    // Fit the shadow frustum and the ground plate to the current subject.
    const s = Math.max(size.x, size.z) * 0.85;
    key.shadow.camera.left = -s; key.shadow.camera.right = s;
    key.shadow.camera.top = s; key.shadow.camera.bottom = -s;
    key.shadow.camera.near = 0.5;
    reframe();
    if (ground) {
      ground.position.y = -(size.y / 2) - 0.001;
      const g = Math.max(size.x, size.z) * 4;
      ground.geometry.dispose();
      ground.geometry = new THREE.PlaneGeometry(g, g);
    }
  }

  function frameModel(root) {
    box.setFromObject(root);
    box.getSize(size);
    box.getCenter(center);
    root.position.sub(center);
    root.userData.frameSize = size.clone();
    applySubject();
    return dist;
  }

  let dist = 1;
  let activeFit = fit;
  const api = {
    group,
    async load(src, opts) {
      const gltf = await new Promise((res, rej) => loader.load(src, res, undefined, rej));
      const root = gltf.scene;
      root.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
          if (o.material) {
            o.material.envMapIntensity = 1.05;
            o.material.needsUpdate = true;
          }
        }
      });
      group.add(root);
      activeFit = (opts && opts.fit) || fit;
      root.userData.frameFit = activeFit;
      dist = frameModel(root);
      return root;
    },
    /* A stage can hold several models with very different silhouettes: the tall
       driver bust and the flat F4 need different camera distances. Each load
       records its own framing, and focus() restores the one for the model on
       screen, otherwise the last model loaded crops every earlier one. */
    focus(root) {
      if (!root || !root.userData.frameSize) return;
      size.copy(root.userData.frameSize);
      activeFit = root.userData.frameFit || fit;
      applySubject();
    },
    resize() {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return false;
      const dpr = soft ? 1 : Math.min(window.devicePixelRatio, 2);
      const bw = Math.round(w * dpr), bh = Math.round(h * dpr);
      const sized = canvas.width !== bw || canvas.height !== bh;
      const reshaped = Math.abs(camera.aspect - w / h) > 0.01;
      if (sized) renderer.setSize(w, h, false);
      // Framing depends on aspect, so a shape change at constant pixel size still needs a reframe.
      if (sized || reshaped) { if (size.lengthSq() > 0) reframe(); else camera.aspect = w / h; }
      return true;
    },
    render(dt) {
      const { yaw, pitch } = turn.step(dt);
      group.rotation.y = yaw + (pointerFollow ? turn.pointer.x * pointerFollow : 0);
      group.rotation.x = pitch + (pointerFollow ? turn.pointer.y * pointerFollow * 0.35 : 0);
      renderer.render(scene, camera);
    },
    dispose() {
      renderer.dispose();
      env.dispose();
    },
  };
  return api;
}

/* Drives a stage only while its section is on screen. */
export function runStage(stage) {
  let last = performance.now();
  let raf = null;
  let live = false;

  const loop = (now) => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (stage.resize()) stage.render(dt);
    raf = requestAnimationFrame(loop);
  };

  return {
    start() { if (!live) { live = true; last = performance.now(); raf = requestAnimationFrame(loop); } },
    stop() { live = false; if (raf) cancelAnimationFrame(raf); raf = null; },
    running: () => live,
  };
}
