import { useEffect, useRef, useState } from "react";
import type * as THREE from "three";
import type { Mineral } from "../../types";
import { createMineralAtomModel, type MineralAtomModel } from "../mineralComposition";
import type { FigureSpec } from "../content/types";
import { parsePath } from "../ids";
import { resolveEntity } from "../resolve";

interface MineralCrystalFigureProps {
  spec: FigureSpec;
  className: string;
}

function mineralForFigure(spec: FigureSpec): Mineral | null {
  const id = parsePath(spec.entityPath);
  if (!id || !("universeSeed" in id) || id.kind !== "mineral") return null;
  const entity = resolveEntity(id);
  return entity && "formula" in entity.payload ? entity.payload : null;
}

function disposeGroup(three: typeof import("three"), group: THREE.Group): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  group.traverse((object) => {
    if (object instanceof three.Mesh || object instanceof three.LineSegments) {
      geometries.add(object.geometry);
      const objectMaterials = Array.isArray(object.material) ? object.material : [object.material];
      objectMaterials.forEach((material) => materials.add(material));
    }
  });
  geometries.forEach((geometry) => geometry.dispose());
  materials.forEach((material) => material.dispose());
}

function createCrystalGroup(three: typeof import("three"), model: MineralAtomModel): THREE.Group {
  const group = new three.Group();
  const sphere = new three.SphereGeometry(1, 20, 16);
  const materials = new Map<string, THREE.MeshStandardMaterial>();

  for (const atom of model.atoms) {
    let material = materials.get(atom.element);
    if (!material) {
      material = new three.MeshStandardMaterial({ color: atom.color, roughness: 0.32, metalness: 0.08 });
      materials.set(atom.element, material);
    }
    const mesh = new three.Mesh(sphere, material);
    mesh.position.set(atom.x, atom.y, atom.z);
    mesh.scale.setScalar(atom.radius);
    group.add(mesh);
  }

  const [a, b, c] = model.cellVectors;
  const corners = Array.from({ length: 8 }, (_, mask) => {
    const x = mask & 1 ? 0.5 : -0.5;
    const y = mask & 2 ? 0.5 : -0.5;
    const z = mask & 4 ? 0.5 : -0.5;
    return new three.Vector3(
      x * a[0] + y * b[0] + z * c[0],
      x * a[1] + y * b[1] + z * c[1],
      x * a[2] + y * b[2] + z * c[2],
    );
  });
  const edges: THREE.Vector3[] = [];
  for (let mask = 0; mask < 8; mask++) {
    for (const bit of [1, 2, 4]) {
      if ((mask & bit) === 0) edges.push(corners[mask], corners[mask | bit]);
    }
  }
  const cell = new three.LineSegments(
    new three.BufferGeometry().setFromPoints(edges),
    new three.LineBasicMaterial({ color: "#777777", transparent: true, opacity: 0.72 }),
  );
  group.add(cell);
  return group;
}

export function MineralCrystalFigure({ spec, className }: MineralCrystalFigureProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [model, setModel] = useState<MineralAtomModel | null>(null);
  const [issue, setIssue] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const mineral = mineralForFigure(spec);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !mineral) return;
    setModel(null);
    setIssue(null);
    setReady(false);

    let atomModel: MineralAtomModel;
    try {
      atomModel = createMineralAtomModel(mineral.formula, mineral.crystalSystem);
    } catch (error) {
      setIssue(error instanceof Error ? error.message : "The mineral formula could not be parsed.");
      return;
    }
    setModel(atomModel);

    let cancelled = false;
    let disposeViewer = () => {};
    void Promise.all([
      import("three"),
      import("three/addons/controls/OrbitControls.js"),
    ]).then(([three, controlsModule]) => {
      if (cancelled) return;
      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new three.WebGLRenderer({ antialias: true, alpha: true });
      } catch {
        setIssue("WebGL is unavailable, so the 3D atom model cannot be displayed.");
        return;
      }

      const scene = new three.Scene();
      const camera = new three.PerspectiveCamera(38, 1, 0.1, 100);
      const group = createCrystalGroup(three, atomModel);
      scene.add(group);
      scene.add(new three.AmbientLight("#ffffff", 2));
      const keyLight = new three.DirectionalLight("#ffffff", 3);
      keyLight.position.set(4, 6, 8);
      scene.add(keyLight);

      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setClearColor("#181818", 0);
      renderer.domElement.setAttribute("aria-hidden", "true");
      host.replaceChildren(renderer.domElement);

      const cellScale = Math.max(...atomModel.cellVectors.map((vector) => Math.hypot(...vector)));
      camera.position.set(cellScale * 2.4, cellScale * 1.8, cellScale * 2.6);
      camera.lookAt(0, 0, 0);
      const controls = new controlsModule.OrbitControls(camera, renderer.domElement);
      controls.enablePan = false;
      controls.enableDamping = false;
      controls.minDistance = cellScale * 0.8;
      controls.maxDistance = cellScale * 8;

      const draw = () => renderer.render(scene, camera);
      const resize = () => {
        const { width, height } = host.getBoundingClientRect();
        if (width <= 0 || height <= 0) return;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        draw();
        setReady(true);
      };
      controls.addEventListener("change", draw);
      const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(resize);
      observer?.observe(host);
      resize();

      disposeViewer = () => {
        observer?.disconnect();
        controls.dispose();
        disposeGroup(three, group);
        renderer.dispose();
        renderer.domElement.remove();
      };
    }).catch((error: unknown) => {
      if (!cancelled) {
        setIssue(error instanceof Error
          ? `The 3D atom renderer could not be loaded: ${error.message}`
          : "The 3D atom renderer could not be loaded.");
      }
    });

    return () => {
      cancelled = true;
      disposeViewer();
    };
  }, [mineral?.formula, mineral?.crystalSystem]);

  if (!mineral) return null;

  return (
    <figure className={`${className} mineral-crystal-figure`}>
      <div
        className="mineral-crystal-stage"
        role="group"
        aria-label={`Three-dimensional ${mineral.speciesName} atom model for ${mineral.formula}; drag to rotate and use the mouse wheel to zoom`}
      >
        <div ref={hostRef} className="mineral-crystal-canvas-host" />
        {issue && <p className="mineral-crystal-issue" role="status">{issue}</p>}
        {!issue && !ready && <p className="mineral-crystal-issue" role="status">Loading 3D atom renderer…</p>}
      </div>
      {model && (
        <div className="mineral-crystal-composition">
          <p>Atoms in one formula unit</p>
          <ul>
            {model.composition.map((item) => (
              <li key={item.element}>
                <span className="mineral-element-marker" style={{ backgroundColor: item.color }} aria-hidden="true" />
                <span>{item.element}</span>
                <span>{item.count}</span>
              </li>
            ))}
          </ul>
          {model.variableSites.map((site) => (
            <p className="mineral-crystal-note" key={site.join("/")}>
              Variable site; the model shows {site[0]} (also {site.slice(1).join(", ")} are possible).
            </p>
          ))}
        </div>
      )}
      <figcaption>
        {spec.caption} Atom counts follow the formula; lattice positions are schematic, not refined crystal coordinates.
      </figcaption>
    </figure>
  );
}
