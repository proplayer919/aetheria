import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { SolidPlanet } from "../../types";
import { getPlanetRenderedCanvas } from "../textures";

export interface PlanetGlobeFrame {
  view: { scale: number; x: number; y: number };
  detailScale: number;
}

export interface PlanetGlobeThreeRenderer {
  render(frame: PlanetGlobeFrame): void;
  reset(): void;
  dispose(): void;
}

export function createPlanetGlobeThreeRenderer(
  canvas: HTMLCanvasElement,
  planet: SolidPlanet,
  width: number,
  height: number,
): PlanetGlobeThreeRenderer {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-width / 2, width / 2, height / 2, -height / 2, 0.1, 1000);
  camera.position.z = 500;
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false;
  controls.enableZoom = false;
  controls.enableDamping = false;
  controls.rotateSpeed = 1;
  controls.minPolarAngle = 0.05;
  controls.maxPolarAngle = Math.PI - 0.05;
  controls.saveState();

  scene.add(new THREE.AmbientLight(0xffffff, 0.72));
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.65);
  keyLight.position.set(-0.45, 0.65, 1);
  scene.add(keyLight);

  const geometry = new THREE.SphereGeometry(1, 96, 64);
  const textureCanvas = getPlanetRenderedCanvas(planet, 1);
  const texture = new THREE.CanvasTexture(textureCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();

  const material = new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 1,
    metalness: 0,
  });
  const globe = new THREE.Mesh(geometry, material);
  scene.add(globe);

  const atmosphereGeometry = new THREE.SphereGeometry(1.035, 96, 64);
  const atmosphereMaterial = new THREE.MeshBasicMaterial({
    color: "#7dd3fc",
    side: THREE.BackSide,
    transparent: true,
    opacity: 0.13,
    depthWrite: false,
  });
  const atmosphere = new THREE.Mesh(atmosphereGeometry, atmosphereMaterial);
  scene.add(atmosphere);

  function draw(): void {
    renderer.render(scene, camera);
  }
  controls.addEventListener("change", draw);

  return {
    render(frame): void {
      const { scale, x, y } = frame.view;
      const radius = Math.min(width, height) * 0.35;
      globe.scale.setScalar(radius);
      atmosphere.scale.setScalar(radius);
      camera.zoom = scale;
      controls.target.set(-x / scale, -y / scale, 0);
      camera.updateProjectionMatrix();
      controls.update();

      const detailScale = frame.detailScale >= 4 ? 4 : frame.detailScale >= 2 ? 2 : 1;
      const nextCanvas = getPlanetRenderedCanvas(planet, detailScale);
      if (texture.image !== nextCanvas) {
        texture.image = nextCanvas;
        texture.needsUpdate = true;
      }

      draw();
    },
    reset(): void {
      controls.reset();
      draw();
    },
    dispose(): void {
      controls.removeEventListener("change", draw);
      controls.dispose();
      geometry.dispose();
      atmosphereGeometry.dispose();
      texture.dispose();
      material.dispose();
      atmosphereMaterial.dispose();
      renderer.dispose();
    },
  };
}
