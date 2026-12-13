import { useEffect, useRef } from "react";

const VERTEX_SHADER = `
  attribute vec2 a_position;
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  precision highp float;
  uniform vec2 u_resolution;
  uniform float u_time;
  uniform vec2 u_mouse;
  uniform float u_scroll;

  mat2 rot(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat2(c, -s, s, c);
  }

  float smin(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
  }

  float sdRoundBox(vec3 p, vec3 b, float r) {
    vec3 q = abs(p) - b;
    return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
  }

  // Sculptural 3D rounded jack/cross like Lusion's studio forms
  float sdCross(vec3 p, float arm, float thick, float r) {
    float bx = sdRoundBox(p, vec3(arm, thick, thick), r);
    float by = sdRoundBox(p, vec3(thick, arm, thick), r);
    float bz = sdRoundBox(p, vec3(thick, thick, arm), r);
    return smin(smin(bx, by, 0.08), bz, 0.08);
  }

  vec2 opU(vec2 d1, vec2 d2) {
    return (d1.x < d2.x) ? d1 : d2;
  }

  vec2 mapScene(vec3 p) {
    float t = u_time * 0.45;
    vec2 m = (u_mouse - 0.5) * 2.0;

    // Gentle camera-relative scroll & cursor parallax
    p.y += (u_scroll - 0.5) * 0.6;
    p.xz *= rot(m.x * 0.28);
    p.yz *= rot(-m.y * 0.22);

    // Scroll choreography: sculptures frame the hero at the top, part to
    // the edges through the studio (calm negative space), sweep back in
    // the archive. spread peaks mid-page and partially relaxes at the end.
    float spread = smoothstep(0.15, 0.55, u_scroll) * (1.0 - smoothstep(0.65, 0.95, u_scroll) * 0.45);

    vec2 res = vec2(100.0, -1.0);

    // 1. Center-left glossy obsidian cross (mat 0.0) — parts left on scroll
    vec3 p1 = p - vec3(-0.75, 0.15 + sin(t) * 0.12, 0.0);
    p1.x += spread * 0.75;
    p1.xy *= rot(t * 0.55 + 0.4 + u_scroll * 2.4);
    p1.xz *= rot(t * 0.35);
    res = opU(res, vec2(sdCross(p1, 0.52, 0.14, 0.09), 0.0));

    // 2. Hero Electric Cobalt sculptural cross (mat 1.0) — parts right
    vec3 p2 = p - vec3(0.42, -0.08 + cos(t * 0.9) * 0.14, 0.22);
    p2.x -= spread * 0.85;
    p2.xy *= rot(-t * 0.48 + 0.9 + u_scroll * 2.4);
    p2.yz *= rot(t * 0.42);
    res = opU(res, vec2(sdCross(p2, 0.56, 0.15, 0.1), 1.0));

    // 3. Upper-right obsidian accent cross (mat 0.0) — drifts right, rotates
    vec3 p3 = p - vec3(1.55, 0.68 + sin(t * 1.1 + 1.4) * 0.1, -0.55);
    p3.x -= spread * 0.45;
    p3.xz *= rot(t * 0.6 + u_scroll * 2.4);
    p3.xy *= rot(-t * 0.3);
    res = opU(res, vec2(sdCross(p3, 0.38, 0.11, 0.07), 0.0));

    // 4. Lower-left cobalt accent orb/pill (mat 1.0)
    vec3 p4 = p - vec3(-1.45, -0.78 + cos(t * 0.8 + 2.0) * 0.12, -0.4);
    p4.xy *= rot(t * 0.5);
    p4.yz *= rot(0.6);
    res = opU(res, vec2(sdRoundBox(p4, vec3(0.28, 0.12, 0.12), 0.14), 1.0));

    // 5. Soft satin alabaster floating cross in depth (mat 2.0)
    vec3 p5 = p - vec3(-0.08, 0.88 + sin(t * 0.7 + 0.5) * 0.09, -0.85);
    p5.yz *= rot(t * 0.4);
    p5.xz *= rot(-t * 0.5);
    res = opU(res, vec2(sdCross(p5, 0.4, 0.11, 0.08), 2.0));

    return res;
  }

  vec3 calcNormal(vec3 p) {
    vec2 e = vec2(0.0025, 0.0);
    return normalize(vec3(
      mapScene(p + e.xyy).x - mapScene(p - e.xyy).x,
      mapScene(p + e.yxy).x - mapScene(p - e.yxy).x,
      mapScene(p + e.yyx).x - mapScene(p - e.yyx).x
    ));
  }

  void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution.xy) / max(u_resolution.y, 1.0);

    // Clean matte studio alabaster backdrop (#ECEEF2) with soft center light
    vec3 bgBase = vec3(0.925, 0.933, 0.949);
    vec3 bgEdge = vec3(0.878, 0.886, 0.910);
    vec3 col = mix(bgBase, bgEdge, smoothstep(0.15, 1.15, length(uv)));

    vec3 ro = vec3(0.0, 0.0, 4.1);
    vec3 rd = normalize(vec3(uv, -1.65));

    float t = 0.0;
    float matId = -1.0;

    for (int i = 0; i < 48; i++) {
      vec3 p = ro + rd * t;
      vec2 h = mapScene(p);
      if (h.x < 0.002) {
        matId = h.y;
        break;
      }
      t += h.x;
      if (t > 10.0) break;
    }

    if (matId >= 0.0) {
      vec3 p = ro + rd * t;
      vec3 N = calcNormal(p);
      vec3 V = -rd;

      // 3-point softbox studio lighting
      vec3 L1 = normalize(vec3(-0.6, 0.85, 0.7));
      vec3 L2 = normalize(vec3(0.8, -0.35, 0.5));
      vec3 H1 = normalize(L1 + V);

      float diff1 = max(dot(N, L1), 0.0);
      float diff2 = max(dot(N, L2), 0.0);
      float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);
      float spec = pow(max(dot(N, H1), 0.0), 42.0);

      vec3 albedo = vec3(0.08, 0.085, 0.10); // Glossy obsidian charcoal
      if (matId > 0.5 && matId < 1.5) {
        albedo = vec3(0.10, 0.22, 0.98);     // Lusion Electric Cobalt (#1A38FA)
      } else if (matId >= 1.5) {
        albedo = vec3(0.95, 0.96, 0.98);     // Satin pearl white
      }

      vec3 ambient = albedo * 0.42 + bgBase * 0.16;
      vec3 objCol = ambient + albedo * (diff1 * 0.82 + diff2 * 0.25);
      objCol += vec3(1.0) * spec * (matId > 1.5 ? 0.35 : 0.75);
      objCol = mix(objCol, bgBase, fresnel * 0.32);

      // Subtle atmospheric blend at edges
      col = mix(objCol, col, smoothstep(5.5, 9.5, t));
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

export function LusionSculptureCanvas({ scrollProgress = 0 }: { scrollProgress?: number }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scrollRef = useRef(scrollProgress);

  useEffect(() => {
    scrollRef.current = scrollProgress;
  }, [scrollProgress]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { alpha: false, antialias: true });
    if (!gl) return;

    const compileShader = (type: number, source: string) => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    };

    const vs = compileShader(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compileShader(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const posLoc = gl.getAttribLocation(program, "a_position");
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const resLoc = gl.getUniformLocation(program, "u_resolution");
    const timeLoc = gl.getUniformLocation(program, "u_time");
    const mouseLoc = gl.getUniformLocation(program, "u_mouse");
    const scrollLoc = gl.getUniformLocation(program, "u_scroll");

    const targetMouse = { x: 0.5, y: 0.5 };
    const currentMouse = { x: 0.5, y: 0.5 };

    const handleResize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    const handleMouseMove = (e: MouseEvent) => {
      targetMouse.x = e.clientX / window.innerWidth;
      targetMouse.y = 1.0 - e.clientY / window.innerHeight;
    };

    handleResize();
    window.addEventListener("resize", handleResize);
    window.addEventListener("mousemove", handleMouseMove, { passive: true });

    let rafId = 0;
    const start = performance.now();

    const render = (now: number) => {
      currentMouse.x += (targetMouse.x - currentMouse.x) * 0.06;
      currentMouse.y += (targetMouse.y - currentMouse.y) * 0.06;

      gl.uniform2f(resLoc, canvas.width, canvas.height);
      gl.uniform1f(timeLoc, (now - start) * 0.001);
      gl.uniform2f(mouseLoc, currentMouse.x, currentMouse.y);
      gl.uniform1f(scrollLoc, scrollRef.current);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("mousemove", handleMouseMove);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.deleteBuffer(buffer);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 h-full w-full pointer-events-none z-0"
    />
  );
}
