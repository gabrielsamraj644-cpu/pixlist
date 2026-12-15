import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";

interface ProductSlotConfig {
  id: string;
  file: string;
  basePos: [number, number, number];
  spreadX: number;
  targetSize: number;
  fallbackColor: "obsidian" | "cobalt" | "pearl";
  phase: number;
}

const PRODUCT_SLOTS: ProductSlotConfig[] = [
  {
    id: "laptop",
    file: "razer-blade",
    basePos: [-2.25, 0.35, -0.15],
    spreadX: -2.2,
    targetSize: 2.35,
    fallbackColor: "obsidian",
    phase: 0.2,
  },
  {
    id: "redmagic",
    file: "redmagic-11-pro",
    basePos: [2.05, 0.05, 0.35],
    spreadX: 2.2,
    targetSize: 1.9,
    fallbackColor: "cobalt",
    phase: 1.1,
  },
  {
    id: "rog-phone",
    file: "asus-rog-phone",
    basePos: [-0.25, 1.95, -1.35],
    spreadX: -0.9,
    targetSize: 1.65,
    fallbackColor: "pearl",
    phase: 2.0,
  },
  {
    id: "marshall",
    file: "marshall-headphones",
    basePos: [2.95, 1.55, -0.95],
    spreadX: 1.2,
    targetSize: 1.75,
    fallbackColor: "obsidian",
    phase: 2.9,
  },
  {
    id: "bag",
    file: "peak-design-bag",
    basePos: [-2.85, -1.6, -0.55],
    spreadX: -1.1,
    targetSize: 1.85,
    fallbackColor: "cobalt",
    phase: 3.7,
  },
  {
    id: "tws",
    file: "nothing-ear-3",
    basePos: [2.45, -1.55, -0.35],
    spreadX: 1.25,
    targetSize: 1.35,
    fallbackColor: "pearl",
    phase: 4.6,
  },
];

function createFallbackCross(
  material: THREE.Material,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();
  const geo = new THREE.CapsuleGeometry(0.22 * scale, 0.92 * scale, 24, 48);
  const y = new THREE.Mesh(geo, material);
  const x = new THREE.Mesh(geo, material);
  x.rotation.z = Math.PI / 2;
  const z = new THREE.Mesh(geo, material);
  z.rotation.x = Math.PI / 2;
  group.add(y, x, z);
  return group;
}

async function assetExists(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, { method: "HEAD" });
    const ct = res.headers.get("content-type") || "";
    return res.ok && !ct.includes("text/html");
  } catch {
    return false;
  }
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
    camera.position.set(0, 0, 8.8);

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

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.85);
    keyLight.position.set(-4, 6, 5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xdbeafe, 1.25);
    rimLight.position.set(5, -3, 3);
    scene.add(rimLight);

    const cobaltFill = new THREE.PointLight(0x1a38fa, 1.8, 18);
    cobaltFill.position.set(2.5, 0.5, 4.2);
    scene.add(cobaltFill);

    const fallbackMats = {
      obsidian: new THREE.MeshPhysicalMaterial({
        color: 0x121318,
        roughness: 0.14,
        metalness: 0.18,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        envMapIntensity: 1.45,
      }),
      cobalt: new THREE.MeshPhysicalMaterial({
        color: 0x1a38fa,
        roughness: 0.16,
        metalness: 0.1,
        clearcoat: 1.0,
        clearcoatRoughness: 0.07,
        envMapIntensity: 1.4,
      }),
      pearl: new THREE.MeshPhysicalMaterial({
        color: 0xf4f5f8,
        roughness: 0.22,
        metalness: 0.04,
        clearcoat: 0.75,
        clearcoatRoughness: 0.12,
        envMapIntensity: 1.15,
      }),
    };

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // --- LAYER A: Flowing Silk Studio Light-Field + Subtle Dot Matrix ---
    const bgUniforms = {
      uTime: { value: 0 },
      uScroll: { value: 0 },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uResolution: {
        value: new THREE.Vector2(window.innerWidth, window.innerHeight),
      },
    };

    const bgMat = new THREE.ShaderMaterial({
      uniforms: bgUniforms,
      depthWrite: false,
      depthTest: false,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.9999, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uScroll;
        uniform vec2 uMouse;
        uniform vec2 uResolution;
        varying vec2 vUv;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        void main() {
          vec2 uv = vUv;
          float aspect = uResolution.x / max(uResolution.y, 1.0);
          vec2 p = (uv - 0.5) * vec2(aspect, 1.0);

          // Gentle cursor & scroll domain warp
          vec2 m = uMouse * vec2(aspect * 0.25, 0.25);
          float t = uTime * 0.16;

          vec2 q = p * 1.45 + vec2(0.0, uScroll * 0.55);
          float n1 = noise(q + vec2(t, -t * 0.7));
          float n2 = noise(q * 1.8 - vec2(n1 * 1.2, t * 0.5) - m * 0.8);
          float silk = smoothstep(0.18, 0.85, n2);

          // Sweeping diagonal light ribbon
          float wave = sin(p.x * 2.2 - p.y * 1.6 + n1 * 2.6 + t * 1.5 - uScroll * 2.2);
          float ribbon = smoothstep(-0.3, 0.95, wave);

          // Flagship alabaster -> porcelain -> icy cobalt studio palette
          vec3 alabaster = vec3(0.914, 0.922, 0.949); // #E9EBF2
          vec3 porcelain = vec3(0.976, 0.980, 0.992); // #F9FAFD
          vec3 mistBlue  = vec3(0.835, 0.867, 0.969); // #D5DDF7
          vec3 cobalt    = vec3(0.102, 0.220, 0.980); // #1A38FA

          vec3 col = mix(alabaster, porcelain, silk * 0.85);
          col = mix(col, mistBlue, ribbon * 0.42);

          // Soft atmospheric Electric Cobalt aura + subtle mouse light halo
          float aura1 = exp(-length(p - vec2(0.42 + sin(t) * 0.18, 0.18 - uScroll * 0.35)) * 1.85);
          float aura2 = exp(-length(p - vec2(-0.52, -0.28 + cos(t * 0.8) * 0.14)) * 1.9);
          float mouseGlow = exp(-length(p - m * 1.8) * 2.6);

          col = mix(col, cobalt, clamp(aura1 * 0.12 + aura2 * 0.08 + mouseGlow * 0.075, 0.0, 0.22));

          // Whisper-thin architectural studio dot-grid (fades softly toward edges)
          vec2 gridCoord = fract(p * 14.0 + vec2(0.0, uScroll * 3.5)) - 0.5;
          float dotMask = 1.0 - smoothstep(0.025, 0.055, length(gridCoord));
          float radialFade = 1.0 - smoothstep(0.2, 1.15, length(p));
          col = mix(col, vec3(0.07, 0.08, 0.12), dotMask * 0.075 * radialFade);

          // Ultra-subtle film grain to eliminate gradient banding
          float grain = (hash(uv * uResolution + fract(uTime)) - 0.5) * 0.012;
          col += grain;

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    const bgQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMat);
    bgQuad.frustumCulled = false;
    bgQuad.renderOrder = -100;
    scene.add(bgQuad);

    // --- LAYER B: Architectural 3D Studio Orbital Rings ---
    const ringsGroup = new THREE.Group();
    ringsGroup.position.set(0, 0, -3.8);

    const outerRingGeo = new THREE.TorusGeometry(4.35, 0.014, 16, 128);
    const outerRingMat = new THREE.MeshBasicMaterial({
      color: 0x1a38fa,
      transparent: true,
      opacity: 0.18,
    });
    const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
    outerRing.rotation.set(1.15, 0.35, 0);

    const innerRingGeo = new THREE.TorusGeometry(3.15, 0.011, 16, 128);
    const innerRingMat = new THREE.MeshBasicMaterial({
      color: 0x111114,
      transparent: true,
      opacity: 0.11,
    });
    const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
    innerRing.rotation.set(-0.85, 0.55, 0.4);

    ringsGroup.add(outerRing, innerRing);
    scene.add(ringsGroup);

    // --- LAYER C: Soft Depth-Parallax Studio Particles ---
    const dotCanvas = document.createElement("canvas");
    dotCanvas.width = 64;
    dotCanvas.height = 64;
    const dctx = dotCanvas.getContext("2d");
    if (dctx) {
      const grad = dctx.createRadialGradient(32, 32, 2, 32, 32, 30);
      grad.addColorStop(0, "rgba(255,255,255,1)");
      grad.addColorStop(0.45, "rgba(255,255,255,0.55)");
      grad.addColorStop(1, "rgba(255,255,255,0)");
      dctx.fillStyle = grad;
      dctx.fillRect(0, 0, 64, 64);
    }
    const particleTex = new THREE.CanvasTexture(dotCanvas);

    const particleCount = 85;
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    const cCobalt = new THREE.Color(0x1a38fa);
    const cSlate = new THREE.Color(0x64748b);

    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 16;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 11;
      positions[i * 3 + 2] = -6.5 + Math.random() * 7.5;
      const c = i % 3 === 0 ? cCobalt : cSlate;
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const particlesGeo = new THREE.BufferGeometry();
    particlesGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    particlesGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

    const particlesMat = new THREE.PointsMaterial({
      size: 0.14,
      map: particleTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });

    const particles = new THREE.Points(particlesGeo, particlesMat);
    scene.add(particles);

    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath(
      "https://www.gstatic.com/draco/versioned/decoders/1.5.7/"
    );

    const gltfLoader = new GLTFLoader();
    gltfLoader.setDRACOLoader(dracoLoader);

    interface RuntimeSlot {
      config: ProductSlotConfig;
      group: THREE.Group;
    }

    const slots: RuntimeSlot[] = PRODUCT_SLOTS.map((config) => {
      const group = new THREE.Group();
      group.position.set(...config.basePos);
      const fallback = createFallbackCross(
        fallbackMats[config.fallbackColor],
        config.targetSize * 0.45
      );
      group.add(fallback);
      rootGroup.add(group);
      return { config, group };
    });

    let cancelled = false;

    slots.forEach(async (slot) => {
      const glbUrl = `/models/${slot.config.file}.glb`;
      if (!(await assetExists(glbUrl)) || cancelled) return;

      gltfLoader.load(
        glbUrl,
        (gltf) => {
          if (cancelled) return;
          const model = gltf.scene;

          // Center and normalize model size around its true visual pivot
          const box = new THREE.Box3().setFromObject(model);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);

          const maxDim = Math.max(size.x, size.y, size.z) || 1;
          const s = slot.config.targetSize / maxDim;
          model.scale.setScalar(s);
          model.position.set(-center.x * s, -center.y * s, -center.z * s);

          model.traverse((obj) => {
            const mesh = obj as THREE.Mesh;
            if (mesh.isMesh && mesh.material) {
              const mats = Array.isArray(mesh.material)
                ? mesh.material
                : [mesh.material];
              mats.forEach((m) => {
                if ("envMapIntensity" in m) {
                  (m as THREE.MeshStandardMaterial).envMapIntensity = 1.25;
                }
              });
            }
          });

          const pivot = new THREE.Group();
          pivot.add(model);

          slot.group.clear();
          slot.group.add(pivot);
        },
        undefined,
        (err) => {
          console.warn(`Failed to load ${glbUrl}:`, err);
        }
      );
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
      bgUniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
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

      // Exit transition: the whole fleet rises, shrinks and disappears
      // completely before Stage 02 ("Stage & generate.") scrolls into
      // view — zero 3D geometry behind the solid studio surfaces.
      const exitProgress = THREE.MathUtils.clamp(
        (smoothScroll - 0.15) / 0.28,
        0,
        1
      );
      rootGroup.visible = exitProgress < 0.99;
      rootGroup.position.y = exitProgress * 5.8;
      rootGroup.scale.setScalar(Math.max(0.001, 1 - exitProgress * 0.85));

      mouse.cx += (mouse.tx - mouse.cx) * 0.05;
      mouse.cy += (mouse.ty - mouse.cy) * 0.05;

      camera.position.x = mouse.cx * 0.45;
      camera.position.y = mouse.cy * 0.35;
      camera.lookAt(0, 0, 0);

      const studioSpread = Math.sin(smoothScroll * Math.PI);

      bgUniforms.uTime.value = t;
      bgUniforms.uScroll.value = smoothScroll;
      bgUniforms.uMouse.value.set(mouse.cx, mouse.cy);

      // Gentle orbital drift & expansion in Stage 02
      const ringScale = 1 + studioSpread * 0.28;
      ringsGroup.scale.setScalar(ringScale);
      outerRing.rotation.z = t * 0.08 + smoothScroll * 1.2;
      outerRing.rotation.x = 1.15 + mouse.cy * 0.12;
      innerRing.rotation.z = -t * 0.11 - smoothScroll * 1.4;
      innerRing.rotation.y = 0.55 + mouse.cx * 0.18;

      // Slow depth-parallax particle drift
      particles.rotation.y = t * 0.025 + mouse.cx * 0.06;
      particles.position.y = -smoothScroll * 1.4 + Math.sin(t * 0.3) * 0.12;

      slots.forEach(({ config, group }) => {
        const [bx, by, bz] = config.basePos;
        group.position.x = bx + studioSpread * config.spreadX;
        group.position.y =
          by + Math.sin(t * 0.75 + config.phase) * 0.14 - smoothScroll * 0.35;
        group.position.z = bz;

        group.rotation.set(
          0.16 + Math.sin(t * 0.35 + config.phase) * 0.22 + smoothScroll * 1.2,
          t * 0.32 + config.phase + smoothScroll * 1.8,
          Math.sin(t * 0.28 + config.phase) * 0.14
        );
      });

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
      dracoLoader.dispose();
      rootGroup.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.geometry?.dispose();
          const mats = Array.isArray(mesh.material)
            ? mesh.material
            : [mesh.material];
          mats.forEach((m) => m?.dispose());
        }
      });
      Object.values(fallbackMats).forEach((m) => m.dispose());
      bgQuad.geometry.dispose();
      bgMat.dispose();
      outerRingGeo.dispose();
      outerRingMat.dispose();
      innerRingGeo.dispose();
      innerRingMat.dispose();
      particlesGeo.dispose();
      particlesMat.dispose();
      particleTex.dispose();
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
