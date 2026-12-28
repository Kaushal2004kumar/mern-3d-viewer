import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { CSS2DRenderer, CSS2DObject } from "three/examples/jsm/renderers/CSS2DRenderer.js";

// Some models have no texture coordinates (UVs), so create simple ones
function addUVs(geometry) {
  if (geometry.attributes.uv) return;
  if (!geometry.attributes.normal) geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  const size = max.clone().sub(min);
  const { position, normal } = geometry.attributes;
  const uv = [];
  const p = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i).sub(min);
    const x = Math.abs(normal.getX(i)), y = Math.abs(normal.getY(i)), z = Math.abs(normal.getZ(i));
    const [u, v] = x >= y && x >= z ? ["z", "y"] : y >= z ? ["x", "z"] : ["x", "y"];
    uv.push(p[u] / (size[u] || 1), p[v] / (size[v] || 1));
  }
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
}

export function createViewer(el) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  el.appendChild(renderer.domElement);

  const labels = new CSS2DRenderer();
  Object.assign(labels.domElement.style, { position: "absolute", top: 0, left: 0, pointerEvents: "none" });
  el.appendChild(labels.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#e8eef2");
  const camera = new THREE.PerspectiveCamera(45, 1, 0.01, 1000);
  camera.position.set(2.5, 1.5, 3);

  // Rotate (left drag), zoom (wheel or pinch), pan (right drag or two fingers)
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;

  // Required lights: ambient + directional
  scene.add(new THREE.AmbientLight(0xffffff, 0.6));
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.position.set(3, 5, 4);
  scene.add(sun);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const studio = pmrem.fromScene(new RoomEnvironment()).texture;
  let hdri = null;
  let background = new THREE.Color("#e8eef2");
  let model = null;
  let texture = null;
  let wireframe = false;
  const hotspots = new THREE.Group();
  scene.add(hotspots);

  const eachMesh = (fn) => model?.traverse((o) => o.isMesh && fn(o));
  const eachMaterial = (fn) => eachMesh((o) => [o.material].flat().forEach(fn));

  const disposeModel = () => {
    eachMesh((o) => {
      o.geometry.dispose();
      [o.material, o.userData.original].flat().forEach((m) => {
        Object.values(m).forEach((v) => v?.isTexture && v.dispose());
        m.dispose();
      });
    });
    if (model) scene.remove(model);
  };

  const clearHotspots = () => {
    [...hotspots.children].forEach((h) => {
      h.element.remove();
      hotspots.remove(h);
    });
  };

  // Scale to a standard size and centre it, so any model fits the view
  const setModel = (object) => {
    disposeModel();
    clearHotspots();
    const box = new THREE.Box3().setFromObject(object);
    const size = box.getSize(new THREE.Vector3());
    const scale = 2 / (Math.max(size.x, size.y, size.z) || 1);
    object.scale.multiplyScalar(scale);
    object.position.sub(box.getCenter(new THREE.Vector3())).multiplyScalar(scale);
    model = new THREE.Group();
    model.add(object);
    eachMesh((o) => {
      o.userData.original = o.material;
      o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
    });
    eachMaterial((m) => (m.wireframe = wireframe));
    scene.add(model);
    camera.position.set(2.5, 1.5, 3);
    controls.target.set(0, 0, 0);
  };

  // Sample shape shown until a file is uploaded
  setModel(new THREE.Mesh(
    new THREE.TorusKnotGeometry(0.8, 0.26, 160, 24),
    new THREE.MeshStandardMaterial({ color: "#d9601f", roughness: 0.4, metalness: 0.2 })
  ));

  const raycaster = new THREE.Raycaster();
  let start = null;
  let onPick = null;
  const down = (e) => (start = [e.clientX, e.clientY]);
  const up = (e) => {
    // Ignore drags: only a click places a hotspot
    if (!onPick || !start || Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 5) return;
    const r = renderer.domElement.getBoundingClientRect();
    const point = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(point, camera);
    const hit = raycaster.intersectObject(model, true)[0];
    if (!hit) return;
    const div = document.createElement("div");
    div.className = "hotspot";
    div.textContent = onPick();
    const label = new CSS2DObject(div);
    label.position.copy(hit.point);
    hotspots.add(label);
  };
  renderer.domElement.addEventListener("pointerdown", down);
  renderer.domElement.addEventListener("pointerup", up);

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = el;
    if (!w || !h) return;
    renderer.setSize(w, h);
    labels.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(el);
  resize();

  renderer.setAnimationLoop(() => {
    controls.update();
    renderer.render(scene, camera);
    labels.render(scene, camera);
  });

  // Local files are read through a temporary object URL
  const withUrl = (file, loader) => {
    const url = URL.createObjectURL(file);
    return loader.loadAsync(url).finally(() => URL.revokeObjectURL(url));
  };

  return {
    loadModelUrl: async (url) => setModel((await new GLTFLoader().loadAsync(url)).scene),
    loadModel: async (file) => setModel((await withUrl(file, new GLTFLoader())).scene),
    setBackground: (color) => {
      background = new THREE.Color(color);
      scene.background = background;
    },
    setWireframe: (on) => {
      wireframe = on;
      eachMaterial((m) => (m.wireframe = on));
    },
    setColor: (color) => eachMaterial((m) => m.color?.set(color)),
    setTexture: async (file) => {
      texture?.dispose();
      texture = await withUrl(file, new THREE.TextureLoader());
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.flipY = false;
      eachMesh((o) => addUVs(o.geometry));
      eachMaterial((m) => {
        m.color?.set("#ffffff"); // so the paint color does not tint the image
        m.map = texture;
        m.needsUpdate = true;
      });
    },
    resetMaterials: () => eachMesh((o) => {
      [o.material].flat().forEach((m) => m.dispose());
      const copy = (m) => Object.assign(m.clone(), { wireframe });
      const original = o.userData.original;
      o.material = Array.isArray(original) ? original.map(copy) : copy(original);
    }),
    setStudio: (on) => {
      scene.environment = on ? hdri || studio : null;
      scene.background = on && hdri ? hdri : background;
    },
    loadHdri: async (file) => {
      const next = await withUrl(file, new RGBELoader());
      next.mapping = THREE.EquirectangularReflectionMapping;
      hdri?.dispose();
      hdri = next;
      scene.environment = hdri;
      scene.background = hdri; // show the HDRI behind the model too
    },
    setPicker: (fn) => (onPick = fn),
    clearHotspots,
    dispose: () => {
      renderer.setAnimationLoop(null);
      observer.disconnect();
      controls.dispose();
      disposeModel();
      clearHotspots();
      texture?.dispose();
      hdri?.dispose();
      studio.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      labels.domElement.remove();
    },
  };
}