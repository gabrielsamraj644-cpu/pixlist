import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

function createSculptedCross(
  material: THREE.Material,
  armLength = 1.1,
  radius = 0.24
): THREE.Group {
  const group = new THREE.Group();
  const geo = new THREE.CapsuleGeometry(radius, armLength, 24, 48);

  const axisY = new THREE.Mesh(geo, material);
  const axisX = new THREE.Mesh(geo, material);
  axisX.rotation.z = Math.PI / 2;
  const axisZ = new THREE.Mesh(geo, material);
  axisZ.rotation.x = Math.PI / 2;

  group.add(axisY, axisX, axisZ);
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
      50
    );
    camera.position.set(0, 0, 8.2);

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

    // Real Cinema4D-style studio softbox reflections via PMREM RoomEnvironment
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;

    // 3-point studio lighting
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.8);
    keyLight.position.set(-4, 6, 5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xdbeafe, 1.2);
    rimLight.position.set(5, -3, 3);
    scene.add(rimLight);

    const cobaltFill = new THREE.PointLight(0x1a38fa, 2.2, 16);
    cobaltFill.position.set(2.5, 0.5, 4);
    scene.add(cobaltFill);

    // Flagship PBR Clearcoat Materials
    const obsidianMat = new THREE.MeshPhysicalMaterial({
      color: 0x121318,
      roughness: 0.14,
      metalness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.45,
    });

    const cobaltMat = new THREE.MeshPhysicalMaterial({
      color: 0x1a38fa,
      roughness: 0.16,
      metalness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.07,
      envMapIntensity: 1.4,
    });

    const pearlMat = new THREE.MeshPhysicalMaterial({
      color: 0xf4f5f8,
      roughness: 0.22,
      metalness: 0.04,
      clearcoat: 0.7,
      clearcoatRoughness: 0.14,
      envMapIntensity: 1.1,
    });

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // Sculptural cluster matching Lusion's composition
    const heroCobalt = createSculptedCross(cobaltMat, 1.15, 0.27);
    heroCobalt.position.set(1.35, -0.15, 0.35);

    const heroObsidian = createSculptedCross(obsidianMat, 1.05, 0.25);
    heroObsidian.position.set(-1.75, 0.35, -0.1);

    const topRightObsidian = createSculptedCross(obsidianMat, 0.75, 0.19);
    topRightObsidian.position.set(3.15, 1.55, -1.1);

    const bottomLeftCobalt = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.26, 0.85, 24, 48),
      cobaltMat
    );
    bottomLeftCobalt.position.set(-2.95, -1.65, -0.7);

    const rearPearl = createSculptedCross(pearlMat, 0.85, 0.22);
    rearPearl.position.set(-0.1, 1.75, -1.5);

    rootGroup.add(
      heroCobalt,
      heroObsidian,
      topRightObsidian,
      bottomLeftCobalt,
      rearPearl
    );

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

      // Read native scroll directly (zero React re-renders!)
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const targetScroll = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      smoothScroll += (targetScroll - smoothScroll) * 0.08;

      mouse.cx += (mouse.tx - mouse.cx) * 0.05;
      mouse.cy += (mouse.ty - mouse.cy) * 0.05;

      // Subtle camera parallax
      camera.position.x = mouse.cx * 0.45;
      camera.position.y = mouse.cy * 0.35;
      camera.lookAt(0, 0, 0);

      // Part sculptures cleanly outward during Stage 02 (middle of page) so forms stay clear
      const studioSpread = Math.sin(smoothScroll * Math.PI);

      heroCobalt.position.x = 1.35 + studioSpread * 2.2;
      heroCobalt.position.y = -0.15 + Math.cos(t * 0.7) * 0.16 - smoothScroll * 0.5;
      heroCobalt.rotation.set(t * 0.28 + smoothScroll * 2.1, t * 0.36, 0.4);

      heroObsidian.position.x = -1.75 - studioSpread * 2.1;
      heroObsidian.position.y = 0.35 + Math.sin(t * 0.8) * 0.15 + smoothScroll * 0.4;
      heroObsidian.rotation.set(-t * 0.24, t * 0.32 + smoothScroll * 1.8, -0.35);

      topRightObsidian.position.x = 3.15 + studioSpread * 1.1;
      topRightObsidian.position.y = 1.55 + Math.sin(t * 0.9 + 1.2) * 0.12;
      topRightObsidian.rotation.set(t * 0.35, -t * 0.25, t * 0.15);

      bottomLeftCobalt.position.x = -2.95 - studioSpread * 1.0;
      bottomLeftCobalt.position.y = -1.65 + Math.cos(t * 0.75 + 0.8) * 0.14;
      bottomLeftCobalt.rotation.set(0.7, t * 0.3, t * 0.45 + smoothScroll * 1.5);

      rearPearl.position.y = 1.75 + Math.sin(t * 0.6 + 2.0) * 0.12 - smoothScroll * 0.9;
      rearPearl.rotation.set(t * 0.2, -t * 0.25, 0.5);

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
      cancelAnimationFrame(rafId);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("resize", onResize);
      envTarget.dispose();
      pmrem.dispose();
      rootGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh) obj.geometry.dispose();
      });
      obsidianMat.dispose();
      cobaltMat.dispose();
      pearlMat.dispose();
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
