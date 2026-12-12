import { useEffect, useRef, useState } from "react";
import type * as ThreeTypes from "three";

/**
 * Igloo-style hero backdrop for the Overview landing hero.
 *
 * Slowly floating, semi-transparent low-poly ice shards plus a fine drifting
 * particle field, with gentle mouse parallax and a scroll-linked drift.
 * Three.js is dynamic-imported inside the effect so it never blocks first
 * paint. Falls back to the static CSS gradient (rendered underneath) when
 * WebGL is unavailable, `three` fails to load, or the user prefers reduced
 * motion. Rendering pauses when the tab is hidden or the hero is off-screen;
 * geometries/materials/renderer and all listeners are disposed on unmount.
 */
export default function HeroScene() {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [reduced] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  useEffect(() => {
    if (reduced) return;
    const host = hostRef.current;
    if (!host) return;

    let disposed = false;
    let cleanup: (() => void) | null = null;

    (async () => {
      let THREE: typeof import("three");
      try {
        THREE = await import("three");
      } catch {
        return; // static gradient fallback remains visible
      }
      if (disposed || !hostRef.current) return;
      const hostEl = hostRef.current;

      // WebGL availability probe — fail soft to the gradient.
      try {
        const probe = document.createElement("canvas");
        if (!probe.getContext("webgl2") && !probe.getContext("webgl")) return;
      } catch {
        return;
      }

      const width0 = hostEl.clientWidth || 1;
      const height0 = hostEl.clientHeight || 1;

      let renderer: ThreeTypes.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: true,
          alpha: true,
          powerPreference: "low-power",
        });
      } catch {
        return;
      }

      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width0, height0);
      renderer.setClearColor(0x000000, 0);
      renderer.domElement.className = "hero-scene-canvas";
      hostEl.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.fog = new THREE.Fog(0x0a1e3c, 16, 42);

      const camera = new THREE.PerspectiveCamera(
        45,
        width0 / height0,
        0.1,
        100,
      );
      camera.position.set(0, 1.1, 14);

      scene.add(new THREE.AmbientLight(0x9db8ff, 0.75));
      const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
      keyLight.position.set(5, 8, 6);
      scene.add(keyLight);
      const rimLight = new THREE.PointLight(0x38bdf8, 18, 32);
      rimLight.position.set(-7, 2, 5);
      scene.add(rimLight);

      const group = new THREE.Group();
      scene.add(group);

      // Deterministic pseudo-random layout (stable across reloads).
      function mulberry32(seed: number) {
        return function () {
          seed |= 0;
          seed = (seed + 0x6d2b79f5) | 0;
          let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
          t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
      }
      const rand = mulberry32(20261210);
      const isNarrow = width0 < 720;

      const shardMat = new THREE.MeshStandardMaterial({
        color: 0x9fd8ff,
        metalness: 0.1,
        roughness: 0.18,
        transparent: true,
        opacity: 0.68,
        flatShading: true,
      });
      const shardMat2 = new THREE.MeshStandardMaterial({
        color: 0xd6ecff,
        metalness: 0.05,
        roughness: 0.28,
        transparent: true,
        opacity: 0.52,
        flatShading: true,
      });
      const edgeMat = new THREE.LineBasicMaterial({
        color: 0xeaf6ff,
        transparent: true,
        opacity: 0.35,
      });

      interface Shard {
        mesh: ThreeTypes.Mesh;
        baseY: number;
        phase: number;
        rotSpeed: number;
        floatSpeed: number;
      }
      const shards: Shard[] = [];
      const shardCount = isNarrow ? 9 : 15;
      for (let i = 0; i < shardCount; i++) {
        const radius = 0.5 + rand() * 1.3;
        const geo =
          i % 3 === 2
            ? new THREE.OctahedronGeometry(radius, 0)
            : new THREE.IcosahedronGeometry(radius, 0);
        const mesh = new THREE.Mesh(geo, i % 2 ? shardMat : shardMat2);
        mesh.position.set(-11 + rand() * 22, -3.2 + rand() * 7.2, -6 + rand() * 9);
        mesh.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
        if (i % 3 === 2) mesh.scale.y = 1.6;
        if (i % 3 === 0) {
          mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat));
        }
        group.add(mesh);
        shards.push({
          mesh,
          baseY: mesh.position.y,
          phase: rand() * Math.PI * 2,
          rotSpeed: (rand() - 0.5) * 0.55,
          floatSpeed: 0.4 + rand() * 0.5,
        });
      }

      // Drifting particle field
      const pCount = isNarrow ? 160 : 340;
      const positions = new Float32Array(pCount * 3);
      const speeds = new Float32Array(pCount);
      for (let i = 0; i < pCount; i++) {
        positions[i * 3] = -14 + rand() * 28;
        positions[i * 3 + 1] = -6 + rand() * 13;
        positions[i * 3 + 2] = -8 + rand() * 12;
        speeds[i] = 0.12 + rand() * 0.35;
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      const points = new THREE.Points(
        pGeo,
        new THREE.PointsMaterial({
          color: 0xbfe3ff,
          size: 0.07,
          transparent: true,
          opacity: 0.8,
          sizeAttenuation: true,
          depthWrite: false,
        }),
      );
      group.add(points);

      // Interaction + visibility state
      let onScreen = true;
      let tabVisible = !document.hidden;
      let targetX = 0;
      let targetY = 0;
      let curX = 0;
      let curY = 0;
      let rotY = 0;

      const onPointerMove = (event: PointerEvent) => {
        targetX = (event.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
        targetY = (event.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
      };
      const onVisibility = () => {
        tabVisible = !document.hidden;
      };
      window.addEventListener("pointermove", onPointerMove, { passive: true });
      document.addEventListener("visibilitychange", onVisibility);

      const io = new IntersectionObserver(
        (entries) => {
          onScreen = entries.some((entry) => entry.isIntersecting);
        },
        { threshold: 0.02, rootMargin: "80px" },
      );
      io.observe(hostEl);

      const ro = new ResizeObserver(() => {
        const w = hostEl.clientWidth;
        const h = hostEl.clientHeight;
        if (w > 0 && h > 0) {
          renderer.setSize(w, h);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
        }
      });
      ro.observe(hostEl);

      const clock = new THREE.Clock();
      renderer.setAnimationLoop(() => {
        const delta = Math.min(clock.getDelta(), 0.05);
        const elapsed = clock.elapsedTime;
        if (!onScreen || !tabVisible) return; // paused: no render cost

        const progress = Math.min(
          1,
          window.scrollY / Math.max(hostEl.offsetHeight, 1),
        );
        const k = 1 - Math.exp(-delta * 4);
        curX += (targetX - curX) * k;
        curY += (targetY - curY) * k;
        const targetRotY = curX * 0.16 + progress * 0.55;
        rotY += (targetRotY - rotY) * k;

        group.rotation.y = rotY;
        group.rotation.x = -curY * 0.1;
        camera.position.x = curX * 1.1;
        camera.position.y = 1.1 - curY * 0.6 + progress * 1.2;
        camera.position.z = 14 - progress * 2.5;
        camera.lookAt(0, 0.5, 0);

        for (const shard of shards) {
          shard.mesh.position.y =
            shard.baseY + Math.sin(elapsed * shard.floatSpeed + shard.phase) * 0.3;
          shard.mesh.rotation.y += shard.rotSpeed * delta * (1 + progress);
          shard.mesh.rotation.x += shard.rotSpeed * 0.6 * delta;
        }

        const attr = pGeo.getAttribute("position") as ThreeTypes.BufferAttribute;
        const arr = attr.array as Float32Array;
        for (let i = 0; i < pCount; i++) {
          arr[i * 3 + 1] += speeds[i] * delta;
          if (arr[i * 3 + 1] > 7) arr[i * 3 + 1] = -6;
        }
        attr.needsUpdate = true;

        renderer.render(scene, camera);
      });

      cleanup = () => {
        window.removeEventListener("pointermove", onPointerMove);
        document.removeEventListener("visibilitychange", onVisibility);
        io.disconnect();
        ro.disconnect();
        renderer.setAnimationLoop(null);
        scene.traverse((obj) => {
          const mesh = obj as ThreeTypes.Mesh;
          if (mesh.isMesh) {
            mesh.geometry.dispose();
            const mat = mesh.material as
              | ThreeTypes.Material
              | ThreeTypes.Material[];
            if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
            else mat.dispose();
          }
          const lines = obj as ThreeTypes.LineSegments;
          if (lines.isLineSegments) {
            lines.geometry.dispose();
            (lines.material as ThreeTypes.Material).dispose();
          }
          const pts = obj as ThreeTypes.Points;
          if (pts.isPoints) {
            pts.geometry.dispose();
            (pts.material as ThreeTypes.Material).dispose();
          }
        });
        renderer.dispose();
        renderer.domElement.remove();
      };
    })();

    return () => {
      disposed = true;
      cleanup?.();
    };
  }, [reduced]);

  return (
    <div ref={hostRef} className="hero-scene" aria-hidden="true">
      <div className="hero-scene-gradient" />
      <div className="hero-scene-glow" />
    </div>
  );
}
