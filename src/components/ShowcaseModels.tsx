import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import applianceUrl from "../assets/models/aparelho-velura.glb?url";
import benchUrl from "../assets/models/banco-academia.glb?url";
import wornBagUrl from "../assets/models/bolsa-gasta.glb?url";
import restoredBagUrl from "../assets/models/bolsa-restaurada.glb?url";
import plateUrl from "../assets/models/prato-camarao.glb?url";
import cupUrl from "../assets/models/xicara-site-realista.glb?url";

type SceneName = "girar" | "provar" | "restaurar" | "montar" | "servir";
type ModelKey = "appliance" | "plate" | "wornBag" | "restoredBag" | "bench" | "cup";
type AssemblyPart = {
  object: THREE.Object3D;
  assembledPosition: THREE.Vector3;
  scatteredPosition: THREE.Vector3;
  assembledRotation: THREE.Quaternion;
  scatteredRotation: THREE.Quaternion;
};
type PreparedModel = {
  key: ModelKey;
  root: THREE.Group;
  assemblyParts: AssemblyPart[];
};

const modelUrls: Record<ModelKey, string> = {
  appliance: applianceUrl,
  plate: plateUrl,
  wornBag: wornBagUrl,
  restoredBag: restoredBagUrl,
  bench: benchUrl,
  cup: cupUrl,
};

const sceneModels: Record<SceneName, ModelKey[]> = {
  girar: ["appliance"],
  provar: ["plate"],
  restaurar: ["wornBag", "restoredBag"],
  montar: ["bench"],
  servir: ["cup"],
};

const modelCache = new Map<ModelKey, Promise<PreparedModel>>();
const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const smoothstep = (value: number) => {
  const progress = clamp01(value);
  return progress * progress * (3 - 2 * progress);
};

function prepareModel(key: ModelKey, gltf: Awaited<ReturnType<GLTFLoader["loadAsync"]>>) {
  const source = key === "cup"
    ? gltf.scenes.find((scene) => scene.name === "Xicara_Studio")
    : gltf.scene;
  if (!source) throw new Error(`The ${key} GLB does not contain its expected scene.`);

  const content = new THREE.Group();
  content.add(source);

  content.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(content);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const largestDimension = Math.max(size.x, size.y, size.z);
  if (!Number.isFinite(largestDimension) || largestDimension <= 0) {
    throw new Error(`The ${key} GLB has no usable geometry.`);
  }

  content.position.sub(center);
  const root = new THREE.Group();
  root.add(content);
  const isMobile = window.matchMedia("(max-width: 800px)").matches;
  root.scale.setScalar((isMobile ? 0.92 : 1.18) / largestDimension);
  root.rotation.y = key === "plate" ? -0.16 : 0.2;

  const assemblyParts: AssemblyPart[] = [];
  if (key === "bench") {
    let index = 0;
    source.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;

      const assembledPosition = object.position.clone();
      const direction = assembledPosition.clone().sub(center);
      if (direction.lengthSq() < 0.0001) {
        const angle = index * 2.399963;
        direction.set(Math.cos(angle), 0.25, Math.sin(angle));
      }
      direction.normalize();

      const assembledRotation = object.quaternion.clone();
      const scatteredRotation = assembledRotation.clone().multiply(
        new THREE.Quaternion().setFromEuler(
          new THREE.Euler(
            (index % 2 ? 1 : -1) * 0.34,
            (index % 3 ? 1 : -1) * 0.55,
            (index % 2 ? -1 : 1) * 0.28,
          ),
        ),
      );
      assemblyParts.push({
        object,
        assembledPosition,
        scatteredPosition: assembledPosition.clone()
          .addScaledVector(direction, (0.24 + (index % 4) * 0.075) * (isMobile ? 0.35 : 1))
          .add(new THREE.Vector3(0, 0.13 + (index % 5) * 0.045, 0)),
        assembledRotation,
        scatteredRotation,
      });
      index += 1;
    });
  }

  if (key === "wornBag" || key === "restoredBag") {
    source.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      const makeFadable = (material: THREE.Material) => {
        const copy = material.clone();
        copy.transparent = true;
        copy.depthWrite = false;
        return copy;
      };
      object.material = Array.isArray(object.material)
        ? object.material.map(makeFadable)
        : makeFadable(object.material);
    });
  }

  return { key, root, assemblyParts };
}

function setModelOpacity(model: PreparedModel, opacity: number) {
  model.root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    materials.forEach((material) => {
      material.opacity = opacity;
    });
  });
}

export default function ShowcaseModels() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"loading" | "error" | null>(null);
  const { t } = useTranslation();

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "high-performance" });
    } catch (error) {
      console.error("Could not initialize the product model renderer.", error);
      setStatus("error");
      return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
    camera.position.set(0, 0, 4);
    const cameraTargetPosition = new THREE.Vector3(0, 0, 4);
    scene.add(new THREE.HemisphereLight(0xfff3e8, 0x221b1d, 2.1));

    const keyLight = new THREE.DirectionalLight(0xfff4e8, 3.2);
    keyLight.position.set(-3, 4, 5);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xd7c8ff, 1.7);
    fillLight.position.set(4, 1, -3);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffd5bd, 2.4);
    rimLight.position.set(1, 3, -4);
    scene.add(rimLight);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.domElement.className = "showcase-model-canvas";
    renderer.domElement.setAttribute("aria-hidden", "true");
    host.appendChild(renderer.domElement);

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const loader = new GLTFLoader();
    const sections = Array.from(host.parentElement?.querySelectorAll<HTMLElement>(".showcase-section") ?? []);
    let activeScene: SceneName | null = null;
    let activeProgress = 0;
    let activeModels: PreparedModel[] = [];
    let activeStage: HTMLElement | null = null;
    let disposed = false;
    let frameId: number | null = null;

    const resize = () => {
      const width = Math.max(1, window.innerWidth);
      const height = Math.max(1, window.innerHeight);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    };

    const loadModel = (key: ModelKey) => {
      let pending = modelCache.get(key);
      if (!pending) {
        pending = loader.loadAsync(modelUrls[key]).then((gltf) => prepareModel(key, gltf));
        pending.catch(() => modelCache.delete(key));
        modelCache.set(key, pending);
      }
      return pending;
    };

    const moveCanvasToStage = (stage: HTMLElement | null) => {
      if (activeStage === stage) return;
      activeStage?.classList.remove("is-model-active");
      activeStage = stage;
      if (stage) {
        stage.classList.add("is-model-active");
        stage.appendChild(renderer.domElement);
        renderer.domElement.classList.add("is-visible");
      } else {
        renderer.domElement.classList.remove("is-visible");
      }
    };

    const activateScene = (name: SceneName | null, stage: HTMLElement | null, progress: number) => {
      activeProgress = progress;
      moveCanvasToStage(stage);
      if (name === activeScene) return;

      activeScene = name;
      cameraTargetPosition.set(0, name === "provar" ? 3 : 0, name === "provar" ? 2.2 : 4);
      activeModels.forEach((model) => scene.remove(model.root));
      activeModels = [];
      if (!name) {
        setStatus(null);
        if (frameId !== null) {
          window.cancelAnimationFrame(frameId);
          frameId = null;
        }
        return;
      }

      if (frameId === null) frameId = window.requestAnimationFrame(animate);
      setStatus("loading");
      void Promise.all(sceneModels[name].map(loadModel))
        .then((models) => {
          if (disposed || activeScene !== name) return;
          activeModels = models;
          activeModels.forEach((model) => {
            model.root.position.y = -0.1;
            scene.add(model.root);
          });
          setStatus(null);
        })
        .catch((error: unknown) => {
          console.error(`Could not load the 3D models for the ${name} scene.`, error);
          if (!disposed && activeScene === name) setStatus("error");
        });
    };

    const updateActiveScene = () => {
      const activeSection = sections.find((section) => {
        const bounds = section.getBoundingClientRect();
        return bounds.top <= 0 && bounds.bottom > 0;
      });

      if (!activeSection) {
        activateScene(null, null, 0);
        return;
      }

      const name = activeSection.className.match(/showcase-(girar|provar|restaurar|montar|servir)/)?.[1] as SceneName | undefined;
      const stage = activeSection.querySelector<HTMLElement>(".showcase-stage");
      if (!name || !stage) {
        activateScene(null, null, 0);
        return;
      }

      const bounds = activeSection.getBoundingClientRect();
      const progress = clamp01(-bounds.top / bounds.height);
      activateScene(name, stage, progress);
    };

    const animate = () => {
      if (!activeScene) {
        frameId = null;
        return;
      }
      frameId = window.requestAnimationFrame(animate);
      camera.position.lerp(cameraTargetPosition, reducedMotion ? 1 : 0.045);
      camera.lookAt(0, 0, 0);
      const bagProgress = reducedMotion ? 1 : smoothstep((activeProgress - 0.18) / 0.64);
      const assemblyProgress = reducedMotion ? 1 : smoothstep((activeProgress - 0.08) / 0.84);
      const entranceProgress = reducedMotion ? 1 : smoothstep(activeProgress / 0.52);
      const spinProgress = reducedMotion ? 1 : smoothstep(activeProgress / 0.58);

      activeModels.forEach((model) => {
        model.root.position.y = -0.1 + (1 - entranceProgress) * 0.16;
        const baseRotation = model.key === "plate" ? -0.16 : 0.2;
        const spins = model.key === "appliance" || model.key === "plate" || model.key === "cup" ? Math.PI * 2 : 0;
        model.root.rotation.y = baseRotation + spins * spinProgress;
        
      

        model.assemblyParts.forEach((part) => {
          part.object.position.lerpVectors(part.scatteredPosition, part.assembledPosition, assemblyProgress);
          part.object.quaternion.slerpQuaternions(part.scatteredRotation, part.assembledRotation, assemblyProgress);
        });

        if (model.key === "wornBag") setModelOpacity(model, 1 - bagProgress);
        if (model.key === "restoredBag") setModelOpacity(model, bagProgress);
      });

      renderer.render(scene, camera);
    };

    resize();
    updateActiveScene();
    window.addEventListener("resize", resize);
    window.addEventListener("resize", updateActiveScene);
    window.addEventListener("scroll", updateActiveScene, { passive: true });

    return () => {
      disposed = true;
      window.removeEventListener("resize", resize);
      window.removeEventListener("resize", updateActiveScene);
      window.removeEventListener("scroll", updateActiveScene);
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      activeStage?.classList.remove("is-model-active");
      renderer.domElement.remove();
      renderer.dispose();
    };
  }, []);

  return (
    <>
      <div ref={hostRef} className="showcase-model-host" aria-hidden="true" />
      {status && (
        <p className="showcase-model-status" role="status" aria-live="polite">
          {t(status === "loading" ? "showcase.modelLoading" : "showcase.modelError")}
        </p>
      )}
    </>
  );
}
