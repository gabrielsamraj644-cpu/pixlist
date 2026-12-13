import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

function createRoundedRectShape(width: number, height: number, radius: number) {
  const shape = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  shape.moveTo(x + radius, y);
  shape.lineTo(x + width - radius, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + radius);
  shape.lineTo(x + width, y + height - radius);
  shape.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  shape.lineTo(x + radius, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - radius);
  shape.lineTo(x, y + radius);
  shape.quadraticCurveTo(x, y, x + radius, y);
  return shape;
}

function createExtrudedPlate(
  width: number,
  height: number,
  depth: number,
  radius: number,
  bevel = 0.025
) {
  const shape = createRoundedRectShape(width, height, radius);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 6,
    curveSegments: 24,
  });
  geo.center();
  return geo;
}

interface StudioMaterials {
  obsidian: THREE.MeshPhysicalMaterial;
  cobalt: THREE.MeshPhysicalMaterial;
  pearl: THREE.MeshPhysicalMaterial;
  glass: THREE.MeshPhysicalMaterial;
  chrome: THREE.MeshStandardMaterial;
  leather: THREE.MeshPhysicalMaterial;
}

// 1. Flagship Smartphone (Obsidian chassis + Glass screen + Triple Camera Plateau)
function createSmartphoneModel(mats: StudioMaterials): THREE.Group {
  const group = new THREE.Group();

  const body = new THREE.Mesh(
    createExtrudedPlate(0.86, 1.72, 0.06, 0.14, 0.022),
    mats.obsidian
  );
  group.add(body);

  // Glossy front glass display
  const screen = new THREE.Mesh(
    createExtrudedPlate(0.78, 1.62, 0.01, 0.1, 0.004),
    mats.glass
  );
  screen.position.z = 0.052;
  group.add(screen);

  // Subtle Electric Cobalt top pill / accent on front
  const island = new THREE.Mesh(
    createExtrudedPlate(0.22, 0.055, 0.008, 0.025, 0.002),
    mats.cobalt
  );
  island.position.set(0, 0.68, 0.062);
  group.add(island);

  // Rear camera island
  const camBump = new THREE.Mesh(
    createExtrudedPlate(0.38, 0.4, 0.025, 0.08, 0.01),
    mats.obsidian
  );
  camBump.position.set(-0.16, 0.52, -0.065);
  group.add(camBump);

  // 3 precision lenses with cobalt metallic rings
  const lensOffsets = [
    [-0.24, 0.61],
    [-0.24, 0.43],
    [-0.08, 0.52],
  ];
  const ringGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.032, 32);
  const opticGeo = new THREE.CylinderGeometry(0.048, 0.048, 0.036, 32);

  lensOffsets.forEach(([lx, ly]) => {
    const ring = new THREE.Mesh(ringGeo, mats.cobalt);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(lx, ly, -0.09);
    group.add(ring);

    const optic = new THREE.Mesh(opticGeo, mats.glass);
    optic.rotation.x = Math.PI / 2;
    optic.position.set(lx, ly, -0.093);
    group.add(optic);
  });

  return group;
}

// 2. Sleek Open Ultrabook Laptop (Satin Obsidian/Titanium + Angled Glass Display)
function createLaptopModel(mats: StudioMaterials): THREE.Group {
  const group = new THREE.Group();

  // Base deck
  const base = new THREE.Mesh(
    createExtrudedPlate(1.95, 1.32, 0.035, 0.08, 0.014),
    mats.obsidian
  );
  base.rotation.x = Math.PI / 2;
  group.add(base);

  // Recessed keyboard deck + trackpad
  const kbWell = new THREE.Mesh(
    createExtrudedPlate(1.62, 0.62, 0.01, 0.03, 0.003),
    mats.glass
  );
  kbWell.rotation.x = Math.PI / 2;
  kbWell.position.set(0, 0.032, -0.14);
  group.add(kbWell);

  const trackpad = new THREE.Mesh(
    createExtrudedPlate(0.56, 0.36, 0.008, 0.025, 0.002),
    mats.chrome
  );
  trackpad.rotation.x = Math.PI / 2;
  trackpad.position.set(0, 0.031, 0.36);
  group.add(trackpad);

  // Hinged display lid angled open (~108 degrees)
  const hinge = new THREE.Group();
  hinge.position.set(0, 0.02, -0.64);
  hinge.rotation.x = -0.32;

  const lid = new THREE.Mesh(
    createExtrudedPlate(1.95, 1.28, 0.022, 0.07, 0.01),
    mats.obsidian
  );
  lid.position.set(0, 0.65, 0);
  hinge.add(lid);

  const display = new THREE.Mesh(
    createExtrudedPlate(1.82, 1.15, 0.008, 0.03, 0.002),
    mats.glass
  );
  display.position.set(0, 0.65, 0.022);
  hinge.add(display);

  // Minimalist Electric Cobalt emblem bar on rear of lid
  const logoDot = new THREE.Mesh(
    new THREE.SphereGeometry(0.085, 24, 24),
    mats.cobalt
  );
  logoDot.scale.set(1, 1, 0.25);
  logoDot.position.set(0, 0.66, -0.025);
  hinge.add(logoDot);

  group.add(hinge);
  return group;
}

// 3. Structured Designer Leather Bag (Obsidian Leather + Twin Handles + Cobalt Clasp)
function createBagModel(mats: StudioMaterials): THREE.Group {
  const group = new THREE.Group();

  // Tapered luxury bag silhouette
  const bagShape = new THREE.Shape();
  bagShape.moveTo(-0.62, -0.45);
  bagShape.lineTo(0.62, -0.45);
  bagShape.quadraticCurveTo(0.68, -0.45, 0.66, -0.36);
  bagShape.lineTo(0.56, 0.42);
  bagShape.quadraticCurveTo(0.54, 0.5, 0.44, 0.5);
  bagShape.lineTo(-0.44, 0.5);
  bagShape.quadraticCurveTo(-0.54, 0.5, -0.56, 0.42);
  bagShape.lineTo(-0.66, -0.36);
  bagShape.quadraticCurveTo(-0.68, -0.45, -0.62, -0.45);

  const bodyGeo = new THREE.ExtrudeGeometry(bagShape, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 8,
    curveSegments: 24,
  });
  bodyGeo.center();

  const body = new THREE.Mesh(bodyGeo, mats.leather);
  group.add(body);

  // Front flap accent
  const flap = new THREE.Mesh(
    createExtrudedPlate(0.94, 0.34, 0.04, 0.07, 0.015),
    mats.obsidian
  );
  flap.position.set(0, 0.24, 0.22);
  group.add(flap);

  // Electric Cobalt designer clasp hardware
  const clasp = new THREE.Mesh(
    createExtrudedPlate(0.16, 0.22, 0.05, 0.04, 0.01),
    mats.cobalt
  );
  clasp.position.set(0, 0.08, 0.26);
  group.add(clasp);

  // Twin curved top handles
  const handleGeo = new THREE.TorusGeometry(0.24, 0.036, 20, 48, Math.PI);
  const frontHandle = new THREE.Mesh(handleGeo, mats.obsidian);
  frontHandle.position.set(0, 0.5, 0.12);
  group.add(frontHandle);

  const rearHandle = new THREE.Mesh(handleGeo, mats.obsidian);
  rearHandle.position.set(0, 0.5, -0.12);
  group.add(rearHandle);

  return group;
}

// 4. Sculptural Over-Ear Studio Headphones (Pearl + Cobalt Earcups + Obsidian Cushions)
function createHeadphonesModel(mats: StudioMaterials): THREE.Group {
  const group = new THREE.Group();

  // Curved headband
  const band = new THREE.Mesh(
    new THREE.TorusGeometry(0.68, 0.065, 24, 64, Math.PI * 1.06),
    mats.pearl
  );
  band.rotation.z = -Math.PI * 0.03;
  group.add(band);

  const cupGeo = new THREE.CylinderGeometry(0.26, 0.24, 0.16, 36);
  const cushionGeo = new THREE.TorusGeometry(0.21, 0.075, 20, 40);

  [-1, 1].forEach((side) => {
    const ear = new THREE.Group();
    ear.position.set(side * 0.66, -0.06, 0);
    ear.rotation.z = side * -0.14;

    const shell = new THREE.Mesh(cupGeo, mats.cobalt);
    shell.rotation.z = Math.PI / 2;
    ear.add(shell);

    const cushion = new THREE.Mesh(cushionGeo, mats.leather);
    cushion.rotation.y = Math.PI / 2;
    cushion.position.x = side * -0.09;
    ear.add(cushion);

    group.add(ear);
  });

  return group;
}

export function LusionSculptureCanvas() {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
      34,
      window.innerWidth / window.innerHeight,
      0.1,
      60
    );
    camera.position.set(0, 0, 8.6);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.9);
    keyLight.position.set(-4, 6, 5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xdbeafe, 1.25);
    rimLight.position.set(5, -3, 3);
    scene.add(rimLight);

    const cobaltFill = new THREE.PointLight(0x1a38fa, 2.0, 18);
    cobaltFill.position.set(2.8, 0.6, 4.2);
    scene.add(cobaltFill);

    const mats: StudioMaterials = {
      obsidian: new THREE.MeshPhysicalMaterial({
        color: 0x14151b,
        roughness: 0.16,
        metalness: 0.25,
        clearcoat: 1.0,
        clearcoatRoughness: 0.07,
        envMapIntensity: 1.45,
      }),
      leather: new THREE.MeshPhysicalMaterial({
        color: 0x111216,
        roughness: 0.36,
        metalness: 0.06,
        clearcoat: 0.45,
        clearcoatRoughness: 0.28,
        envMapIntensity: 1.15,
      }),
      cobalt: new THREE.MeshPhysicalMaterial({
        color: 0x1a38fa,
        roughness: 0.15,
        metalness: 0.14,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        envMapIntensity: 1.45,
      }),
      pearl: new THREE.MeshPhysicalMaterial({
        color: 0xf4f5f8,
        roughness: 0.2,
        metalness: 0.05,
        clearcoat: 0.8,
        clearcoatRoughness: 0.12,
        envMapIntensity: 1.15,
      }),
      glass: new THREE.MeshPhysicalMaterial({
        color: 0x090b12,
        roughness: 0.05,
        metalness: 0.1,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        envMapIntensity: 1.8,
      }),
      chrome: new THREE.MeshStandardMaterial({
        color: 0x2b2e38,
        roughness: 0.22,
        metalness: 0.85,
      }),
    };

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // Build floating studio product fleet
    const phone = createSmartphoneModel(mats);
    phone.position.set(1.95, 0.1, 0.35);
    phone.scale.setScalar(1.08);

    const laptop = createLaptopModel(mats);
    laptop.position.set(-2.15, 0.4, -0.25);
    laptop.scale.setScalar(0.95);

    const bag = createBagModel(mats);
    bag.position.set(-2.65, -1.55, -0.45);
    bag.scale.setScalar(0.95);

    const headphones = createHeadphonesModel(mats);
    headphones.position.set(2.85, 1.55, -1.05);
    headphones.scale.setScalar(0.9);

    // Optional Jacket/Accessory slot (auto-loads `/models/jacket.glb` if placed in `public/models/`)
    const jacketSlot = new THREE.Group();
    jacketSlot.position.set(0.1, 1.85, -1.45);
    const fallbackMiniPhone = createSmartphoneModel(mats);
    fallbackMiniPhone.scale.setScalar(0.68);
    jacketSlot.add(fallbackMiniPhone);

    rootGroup.add(phone, laptop, bag, headphones, jacketSlot);

    // Silently check for user-supplied `public/models/jacket.glb` (for realistic black leather jacket mesh)
    let cancelled = false;
    fetch("/models/jacket.glb", { method: "HEAD" })
      .then((res) => {
        const contentType = res.headers.get("content-type") || "";
        if (!res.ok || contentType.includes("text/html") || cancelled) return;
        const loader = new GLTFLoader();
        loader.load("/models/jacket.glb", (gltf) => {
          if (cancelled) return;
          const model = gltf.scene;
          const box = new THREE.Box3().setFromObject(model);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);
          const maxDim = Math.max(size.x, size.y, size.z) || 1;
          model.scale.setScalar(1.85 / maxDim);
          model.position.sub(center.multiplyScalar(1.85 / maxDim));
          model.traverse((child) => {
            if ((child as THREE.Mesh).isMesh) {
              (child as THREE.Mesh).material = mats.leather;
            }
          });
          jacketSlot.clear();
          jacketSlot.position.set(2.55, -1.35, -0.35);
          jacketSlot.add(model);
        });
      })
      .catch(() => {
        // Keep clean procedural studio cluster if no custom .glb is present
      });

    const mouse = { tx: 0, ty: 0, cx: 0, cy: 0 };
    let smoothScroll = 0;

    const onMouseMove = (e: MouseEvent) => {
      mouse.tx = (e.clientX / window.innerWidth) * 2 - 1;
      mouse.ty = -(e.clientY / window.innerHeight) * 2 + 1;
    };

    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(window.innerWidth, window.innerHeight);
    };

    window.addEventListener("mousemove", onMouseMove, { passive: true });
    window.addEventListener("resize", onResize);

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      const t = clock.getElapsedTime();

      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const targetScroll = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      smoothScroll += (targetScroll - smoothScroll) * 0.08;

      mouse.cx += (mouse.tx - mouse.cx) * 0.05;
      mouse.cy += (mouse.ty - mouse.cy) * 0.05;

      camera.position.x = mouse.cx * 0.45;
      camera.position.y = mouse.cy * 0.35;
      camera.lookAt(0, 0, 0);

      // Part products gracefully outward in Stage 02 so forms remain clean & readable
      const studioSpread = Math.sin(smoothScroll * Math.PI);

      // Phone (right hero)
      phone.position.x = 1.95 + studioSpread * 2.1;
      phone.position.y = 0.05 + Math.cos(t * 0.7) * 0.15 - smoothScroll * 0.45;
      phone.rotation.set(
        0.18 + Math.sin(t * 0.5) * 0.12,
        -0.55 + t * 0.28 + smoothScroll * 2.2,
        -0.14
      );

      // Laptop (left hero)
      laptop.position.x = -2.15 - studioSpread * 2.2;
      laptop.position.y = 0.35 + Math.sin(t * 0.75) * 0.14 + smoothScroll * 0.35;
      laptop.rotation.set(
        0.24 + Math.cos(t * 0.45) * 0.08,
        0.52 - t * 0.2 + smoothScroll * 1.6,
        0.12
      );

      // Structured Bag (bottom left)
      bag.position.x = -2.65 - studioSpread * 1.1;
      bag.position.y = -1.55 + Math.cos(t * 0.8 + 0.9) * 0.14;
      bag.rotation.set(
        0.12,
        0.4 + Math.sin(t * 0.4) * 0.35 + smoothScroll * 1.5,
        -0.08
      );

      // Headphones (top right)
      headphones.position.x = 2.85 + studioSpread * 1.15;
      headphones.position.y = 1.55 + Math.sin(t * 0.85 + 1.4) * 0.13;
      headphones.rotation.set(
        0.2,
        -0.45 + t * 0.25,
        0.18 + Math.cos(t * 0.5) * 0.08
      );

      // Jacket / Rear slot
      jacketSlot.position.y = 1.85 + Math.sin(t * 0.6 + 2.0) * 0.12 - smoothScroll * 0.85;
      jacketSlot.rotation.set(0.15, t * 0.24 + smoothScroll * 1.4, -0.1);

      renderer.render(scene, camera);
      if (!reduced) rafId = requestAnimationFrame(animate);
    };

    // Reduced motion: one static studio frame, no animation loop.
    if (reduced) {
      animate();
    } else {
      rafId = requestAnimationFrame(animate);
    }

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("resize", onResize);
      rootGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry?.dispose();
        }
      });
      Object.values(mats).forEach((m) => m.dispose());
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none"
      style={{
        background:
          "radial-gradient(circle at 50% 42%, #F3F4F8 0%, #E6E8EF 100%)",
      }}
    />
  );
}
