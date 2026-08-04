/* =========================================================================
   Lotus Gold Jewellery — jewellery renderer
   -------------------------------------------------------------------------
   A small dependency-free WebGL layer used by two surfaces: the home hero
   and the product 360° viewer. It draws a gold piece lit by a procedural
   studio environment — no texture downloads, no 3D library, ~1 request.

   Everything degrades: no WebGL, no canvas, or reduced-motion all fall back
   to the static art behind it (see .hero__fallback).

   Exposes window.LG.gl
   ========================================================================= */
(function (window, document) {
  'use strict';

  /* ------------------------------------------------------------- mat4 */

  const M4 = {
    create() {
      const m = new Float32Array(16);
      m[0] = m[5] = m[10] = m[15] = 1;
      return m;
    },
    perspective(out, fovy, aspect, near, far) {
      const f = 1 / Math.tan(fovy / 2);
      const nf = 1 / (near - far);
      out.fill(0);
      out[0] = f / aspect;
      out[5] = f;
      out[10] = (far + near) * nf;
      out[11] = -1;
      out[14] = 2 * far * near * nf;
      return out;
    },
    lookAt(out, eye, center, up) {
      const [ex, ey, ez] = eye;
      let z0 = ex - center[0],
        z1 = ey - center[1],
        z2 = ez - center[2];
      let len = 1 / Math.hypot(z0, z1, z2);
      z0 *= len;
      z1 *= len;
      z2 *= len;
      let x0 = up[1] * z2 - up[2] * z1,
        x1 = up[2] * z0 - up[0] * z2,
        x2 = up[0] * z1 - up[1] * z0;
      len = Math.hypot(x0, x1, x2) || 1;
      x0 /= len;
      x1 /= len;
      x2 /= len;
      const y0 = z1 * x2 - z2 * x1,
        y1 = z2 * x0 - z0 * x2,
        y2 = z0 * x1 - z1 * x0;
      out[0] = x0; out[1] = y0; out[2] = z0; out[3] = 0;
      out[4] = x1; out[5] = y1; out[6] = z1; out[7] = 0;
      out[8] = x2; out[9] = y2; out[10] = z2; out[11] = 0;
      out[12] = -(x0 * ex + x1 * ey + x2 * ez);
      out[13] = -(y0 * ex + y1 * ey + y2 * ez);
      out[14] = -(z0 * ex + z1 * ey + z2 * ez);
      out[15] = 1;
      return out;
    },
    multiply(out, a, b) {
      for (let c = 0; c < 4; c++) {
        const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
        out[c * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
        out[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
        out[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
        out[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
      }
      return out;
    },
    /** Model matrix from Euler YXZ + uniform scale + translation. */
    compose(out, rx, ry, rz, s, tx, ty, tz) {
      const cx = Math.cos(rx), sx = Math.sin(rx);
      const cy = Math.cos(ry), sy = Math.sin(ry);
      const cz = Math.cos(rz), sz = Math.sin(rz);
      // R = Ry * Rx * Rz
      const m00 = cy * cz + sy * sx * sz;
      const m01 = cx * sz;
      const m02 = -sy * cz + cy * sx * sz;
      const m10 = -cy * sz + sy * sx * cz;
      const m11 = cx * cz;
      const m12 = sy * sz + cy * sx * cz;
      const m20 = sy * cx;
      const m21 = -sx;
      const m22 = cy * cx;
      out[0] = m00 * s; out[1] = m01 * s; out[2] = m02 * s; out[3] = 0;
      out[4] = m10 * s; out[5] = m11 * s; out[6] = m12 * s; out[7] = 0;
      out[8] = m20 * s; out[9] = m21 * s; out[10] = m22 * s; out[11] = 0;
      out[12] = tx; out[13] = ty; out[14] = tz; out[15] = 1;
      return out;
    },
    /** Rotation part only — valid normal matrix while scale stays uniform. */
    normalFrom(out3, m) {
      out3[0] = m[0]; out3[1] = m[1]; out3[2] = m[2];
      out3[3] = m[4]; out3[4] = m[5]; out3[5] = m[6];
      out3[6] = m[8]; out3[7] = m[9]; out3[8] = m[10];
      // strip uniform scale
      const s = Math.hypot(out3[0], out3[1], out3[2]) || 1;
      for (let i = 0; i < 9; i++) out3[i] /= s;
      return out3;
    },
  };

  /* --------------------------------------------------------- geometry */

  /**
   * Torus swept in the XY plane, so the ring stands facing the camera.
   *
   * The tube cross-section is an ellipse (`a` radial, `b` depth) and `taper`
   * thickens the shank toward the bottom — a real band is not a doughnut, and
   * on a mirror-finish metal that silhouette difference is very visible.
   */
  function torus(R, a, b, seg, side, taper) {
    const pos = [], nrm = [], idx = [];
    taper = taper || 0;
    for (let i = 0; i <= seg; i++) {
      const u = (i / seg) * Math.PI * 2;
      const cu = Math.cos(u), su = Math.sin(u);
      const k = 1 + taper * Math.max(0, -su); // bottom of the ring is heaviest
      const ai = a * k, bi = b * k;
      for (let j = 0; j <= side; j++) {
        const v = (j / side) * Math.PI * 2;
        const cv = Math.cos(v), sv = Math.sin(v);
        pos.push((R + ai * cv) * cu, (R + ai * cv) * su, bi * sv);
        // Ellipse normal: (b·cos v) radially, (a·sin v) in depth.
        let nr = bi * cv, nz = ai * sv;
        const l = Math.hypot(nr, nz) || 1;
        nr /= l; nz /= l;
        nrm.push(nr * cu, nr * su, nz);
      }
    }
    for (let i = 0; i < seg; i++) {
      for (let j = 0; j < side; j++) {
        const p = i * (side + 1) + j;
        const q = p + side + 1;
        idx.push(p, q, p + 1, q, q + 1, p + 1);
      }
    }
    return { pos: new Float32Array(pos), nrm: new Float32Array(nrm), idx: new Uint16Array(idx) };
  }

  /**
   * Surface of revolution around Y from a `[radius, y]` profile. Normals come
   * from the profile tangent, so it stays smooth. Used for the setting basket
   * and the prongs — the parts that make a stone look *set* rather than parked.
   */
  function lathe(profile, seg) {
    const pos = [], nrm = [], idx = [];
    const rows = profile.length;
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      for (let j = 0; j < rows; j++) {
        const [r, y] = profile[j];
        const p = profile[Math.max(0, j - 1)];
        const q = profile[Math.min(rows - 1, j + 1)];
        // Profile tangent (dr, dy) → outward normal (dy, -dr).
        let nr = q[1] - p[1], ny = -(q[0] - p[0]);
        const l = Math.hypot(nr, ny) || 1;
        nr /= l; ny /= l;
        pos.push(ca * r, y, sa * r);
        nrm.push(ca * nr, ny, sa * nr);
      }
    }
    for (let i = 0; i < seg; i++) {
      for (let j = 0; j < rows - 1; j++) {
        const p = i * rows + j;
        const q = p + rows;
        idx.push(p, q, p + 1, q, q + 1, p + 1);
      }
    }
    return { pos: new Float32Array(pos), nrm: new Float32Array(nrm), idx: new Uint16Array(idx) };
  }

  /**
   * Round brilliant, built non-indexed so every facet keeps a flat normal —
   * that hard edge is what makes it read as cut stone rather than a ball.
   * Rings alternate by half a step so the crown zig-zags like a real cut.
   */
  function gem(sides) {
    const pos = [], nrm = [];
    const ring = (radius, y, offset) =>
      Array.from({ length: sides }, (_, i) => {
        const ang = ((i + offset) / sides) * Math.PI * 2;
        return [Math.cos(ang) * radius, y, Math.sin(ang) * radius];
      });

    const table = ring(0.5, 0.44, 0);
    const upper = ring(0.86, 0.2, 0.5);
    const girdle = ring(1.0, 0, 0);
    const pav = ring(0.56, -0.44, 0.5);
    const culet = [0, -1.02, 0];
    const centre = [0, 0.44, 0];

    const tri = (A, B, C) => {
      const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2];
      const vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1;
      pos.push(A[0], A[1], A[2], B[0], B[1], B[2], C[0], C[1], C[2]);
      for (let k = 0; k < 3; k++) nrm.push(nx / l, ny / l, nz / l);
    };

    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      tri(centre, table[i], table[j]);              // table
      tri(table[i], upper[i], upper[j]);            // star facets
      tri(table[i], upper[j], table[j]);
      tri(upper[i], girdle[i], girdle[j]);          // bezel / kite facets
      tri(upper[i], girdle[j], upper[j]);
      tri(girdle[i], pav[i], pav[j]);               // pavilion mains
      tri(girdle[i], pav[j], girdle[j]);
      tri(pav[i], culet, pav[j]);                   // culet
    }
    return { pos: new Float32Array(pos), nrm: new Float32Array(nrm), idx: null };
  }

  /* ---------------------------------------------------------- shaders */

  const VERT = `
attribute vec3 aPos;
attribute vec3 aNrm;
uniform mat4 uProj, uView, uModel;
uniform mat3 uNrmMat;
varying vec3 vN, vW;
void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vW = wp.xyz;
  vN = normalize(uNrmMat * aNrm);
  gl_Position = uProj * uView * wp;
}`;

  /* Procedural studio: a key light, a warm rim, a cool fill, and the long
     horizontal softbox strip that every jewellery photograph has. */
  const ENV = `
vec3 envSample(vec3 d, float rough) {
  float s = 1.0 - rough;
  float y = d.y * 0.5 + 0.5;
  // Ambient stays deliberately dim: a teal room reflected in gold turns olive,
  // so nearly all the brightness has to come from the lights below.
  vec3 c = mix(vec3(0.004, 0.016, 0.015), vec3(0.016, 0.058, 0.054), smoothstep(0.0, 1.0, y));
  c += vec3(1.00, 0.90, 0.66) * pow(max(dot(d, normalize(vec3(-0.55, 0.72, 0.42))), 0.0), mix(3.0, 60.0, s)) * mix(2.2, 6.5, s);
  c += vec3(1.00, 0.72, 0.30) * pow(max(dot(d, normalize(vec3( 0.85, 0.16, -0.50))), 0.0), mix(2.0, 34.0, s)) * mix(1.3, 3.2, s);
  c += vec3(0.55, 0.78, 0.72) * pow(max(dot(d, normalize(vec3( 0.15, -0.80, 0.58))), 0.0), mix(2.0, 20.0, s)) * 0.55;
  // The long softbox strip every jewellery photograph has.
  c += vec3(1.00, 0.93, 0.74) * smoothstep(0.30, 0.0, abs(d.y - 0.06)) * mix(0.35, 1.5, s);
  c += vec3(0.90, 0.72, 0.36) * smoothstep(0.16, 0.0, abs(d.y + 0.42)) * mix(0.10, 0.45, s);
  return c;
}`;

  const FRAG_METAL = `
precision highp float;
varying vec3 vN, vW;
uniform vec3 uEye, uF0;
uniform float uRough, uExposure;
${ENV}
void main() {
  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uEye - vW);
  vec3 R = reflect(-V, N);
  float ndv = max(dot(N, V), 0.0);
  vec3 F = uF0 + (1.0 - uF0) * pow(1.0 - ndv, 5.0);
  vec3 col = envSample(R, uRough) * F + envSample(N, 0.9) * uF0 * 0.30;
  col *= uExposure;
  col = col / (col + vec3(1.0));
  gl_FragColor = vec4(pow(col, vec3(1.0 / 2.2)), 1.0);
}`;

  const FRAG_GEM = `
precision highp float;
varying vec3 vN, vW;
uniform vec3 uEye, uTint;
uniform float uExposure;
${ENV}
void main() {
  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uEye - vW);
  float ndv = max(dot(N, V), 0.0);
  float fres = pow(1.0 - ndv, 3.0);

  // Split the refracted ray per channel — cheap dispersion, real fire.
  vec3 r = refract(-V, N, 0.655);
  vec3 g = refract(-V, N, 0.665);
  vec3 b = refract(-V, N, 0.675);
  vec3 disp = vec3(envSample(r, 0.06).r, envSample(g, 0.06).g, envSample(b, 0.06).b);

  vec3 refl = envSample(reflect(-V, N), 0.02);
  vec3 col = mix(uTint * (0.30 + disp * 2.6), refl, 0.10 + fres * 0.60);
  col += vec3(1.0) * pow(max(dot(reflect(-V, N), normalize(vec3(-0.55, 0.72, 0.42))), 0.0), 180.0) * 2.5;
  col *= uExposure;
  col = col / (col + vec3(1.0));
  gl_FragColor = vec4(pow(col, vec3(1.0 / 2.2)), 1.0);
}`;

  const VERT_DUST = `
attribute vec3 aPos;
attribute float aSeed;
uniform mat4 uProj, uView;
uniform float uTime, uDpr, uSpread;
varying float vTw;
void main() {
  vec3 p = aPos;
  p.y = mod(p.y + uTime * 0.05 * (0.4 + aSeed * 0.9) + uSpread, uSpread * 2.0) - uSpread;
  p.x += sin(uTime * 0.32 + aSeed * 24.0) * 0.16;
  p.z += cos(uTime * 0.26 + aSeed * 31.0) * 0.16;
  vec4 mv = uView * vec4(p, 1.0);
  gl_Position = uProj * mv;
  gl_PointSize = (0.9 + aSeed * 3.2) * (52.0 / max(-mv.z, 0.1)) * uDpr;
  vTw = 0.30 + 0.70 * abs(sin(uTime * 1.1 + aSeed * 37.0));
}`;

  const FRAG_DUST = `
precision mediump float;
varying float vTw;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  float r = length(d);
  if (r > 0.5) discard;
  float a = pow(1.0 - r * 2.0, 2.4) * vTw;
  gl_FragColor = vec4(vec3(1.0, 0.82, 0.45) * a, a);
}`;

  /* ------------------------------------------------------------- core */

  function compile(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.warn('[lg-gl] shader:', gl.getShaderInfoLog(sh));
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  function program(gl, vs, fs) {
    const v = compile(gl, gl.VERTEX_SHADER, vs);
    const f = compile(gl, gl.FRAGMENT_SHADER, fs);
    if (!v || !f) return null;
    const p = gl.createProgram();
    gl.attachShader(p, v);
    gl.attachShader(p, f);
    gl.linkProgram(p);
    gl.deleteShader(v);
    gl.deleteShader(f);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      console.warn('[lg-gl] link:', gl.getProgramInfoLog(p));
      return null;
    }
    // Cache locations so the draw loop never touches getUniformLocation.
    const u = {};
    const nU = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < nU; i++) {
      const name = gl.getActiveUniform(p, i).name.replace(/\[0\]$/, '');
      u[name] = gl.getUniformLocation(p, name);
    }
    const a = {};
    const nA = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES);
    for (let i = 0; i < nA; i++) {
      const name = gl.getActiveAttrib(p, i).name;
      a[name] = gl.getAttribLocation(p, name);
    }
    return { p, u, a };
  }

  function upload(gl, mesh) {
    const buf = {
      pos: gl.createBuffer(),
      nrm: gl.createBuffer(),
      idx: null,
      count: mesh.idx ? mesh.idx.length : mesh.pos.length / 3,
      indexed: !!mesh.idx,
    };
    gl.bindBuffer(gl.ARRAY_BUFFER, buf.pos);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.pos, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf.nrm);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.nrm, gl.STATIC_DRAW);
    if (mesh.idx) {
      buf.idx = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf.idx);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.idx, gl.STATIC_DRAW);
    }
    return buf;
  }

  function bindMesh(gl, prog, buf) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buf.pos);
    gl.enableVertexAttribArray(prog.a.aPos);
    gl.vertexAttribPointer(prog.a.aPos, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf.nrm);
    gl.enableVertexAttribArray(prog.a.aNrm);
    gl.vertexAttribPointer(prog.a.aNrm, 3, gl.FLOAT, false, 0, 0);
    if (buf.indexed) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf.idx);
  }

  const GEM_TINTS = {
    ruby: [0.72, 0.09, 0.22],
    emerald: [0.08, 0.55, 0.36],
    sapphire: [0.12, 0.24, 0.68],
    topaz: [0.82, 0.6, 0.14],
    amethyst: [0.42, 0.2, 0.62],
    pearl: [0.85, 0.82, 0.74],
    onyx: [0.09, 0.1, 0.12],
  };

  /**
   * Mount a rotating piece on a canvas.
   *
   * @param {HTMLCanvasElement} canvas
   * @param {object} [opts]
   * @param {string} [opts.stone='topaz']   gem tint key
   * @param {boolean} [opts.spin=true]      idle rotation
   * @param {boolean} [opts.drag=false]     pointer drag to orbit
   * @param {boolean} [opts.parallax=false] pointer parallax on the camera
   * @param {number}  [opts.dust=0]         gold particle count
   * @param {number}  [opts.scale=1]        size of the piece within the frame
   * @param {'ring'|'band'} [opts.piece='ring']  'band' drops the stone and its setting
   * @param {number}  [opts.exposure=1]
   * @returns {{destroy:Function, setStone:Function}|null} null when unsupported
   */
  function mount(canvas, opts) {
    const o = Object.assign(
      { stone: 'topaz', piece: 'ring', spin: true, drag: false, parallax: false, dust: 0, exposure: 1, distance: 4.15, scale: 1 },
      opts
    );

    let gl;
    try {
      gl =
        canvas.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' }) ||
        canvas.getContext('experimental-webgl', { antialias: true, alpha: true });
    } catch (e) {
      gl = null;
    }
    if (!gl) return null;

    const metal = program(gl, VERT, FRAG_METAL);
    const stoneP = program(gl, VERT, FRAG_GEM);
    if (!metal || !stoneP) return null;
    const dustP = o.dust ? program(gl, VERT_DUST, FRAG_DUST) : null;

    // Band: elliptical section, heavier at the shank.
    // Basket: the cone that cradles the pavilion. Prong: one claw, drawn 4×.
    // Collet: the fine rail at the girdle line.
    const isBand = o.piece === 'band';
    const band = upload(
      gl,
      isBand ? torus(1.0, 0.17, 0.15, 200, 34, 0) : torus(1.0, 0.115, 0.086, 200, 34, 0.36)
    );
    const collet = upload(gl, torus(0.435, 0.028, 0.028, 96, 16, 0));
    const basket = upload(
      gl,
      lathe([[0.07, -0.94], [0.2, -0.66], [0.34, -0.36], [0.42, -0.1], [0.435, 0.0]], 40)
    );
    const prong = upload(
      gl,
      lathe([[0.0, -0.16], [0.05, -0.1], [0.058, 0.2], [0.05, 0.42], [0.03, 0.53], [0.0, 0.56]], 18)
    );
    const stone = upload(gl, gem(12));

    let dustBuf = null;
    const SPREAD = 3.4;
    if (dustP) {
      const n = o.dust;
      const p = new Float32Array(n * 3);
      const s = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const rad = 1.1 + Math.random() * 2.6;
        const ang = Math.random() * Math.PI * 2;
        p[i * 3] = Math.cos(ang) * rad;
        p[i * 3 + 1] = (Math.random() * 2 - 1) * SPREAD;
        p[i * 3 + 2] = Math.sin(ang) * rad * 0.6 - 0.4;
        s[i] = Math.random();
      }
      dustBuf = { pos: gl.createBuffer(), seed: gl.createBuffer(), count: n };
      gl.bindBuffer(gl.ARRAY_BUFFER, dustBuf.pos);
      gl.bufferData(gl.ARRAY_BUFFER, p, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, dustBuf.seed);
      gl.bufferData(gl.ARRAY_BUFFER, s, gl.STATIC_DRAW);
    }

    const proj = M4.create();
    const view = M4.create();
    const root = M4.create();
    const local = M4.create();
    const part = M4.create();
    const tmpA = M4.create();
    const tmpB = M4.create();
    const nrmMat = new Float32Array(9);
    const eye = [0, 0.28, o.distance];
    let tint = GEM_TINTS[o.stone] || GEM_TINTS.topaz;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let spinning = o.spin && !reduced;

    /* ------------------------------------------------------- pointer */
    let yaw = -0.5, pitch = 0.16;
    let targetYaw = yaw, targetPitch = pitch;
    let vel = 0;
    let dragging = false;
    let lastX = 0, lastY = 0, movedAt = 0;
    let px = 0, py = 0, tpx = 0, tpy = 0;

    function onDown(e) {
      if (!o.drag) return;
      dragging = true;
      canvas.setPointerCapture?.(e.pointerId);
      lastX = e.clientX;
      lastY = e.clientY;
      vel = 0;
      canvas.style.cursor = 'grabbing';
    }
    function onMove(e) {
      if (o.parallax) {
        const r = canvas.getBoundingClientRect();
        tpx = ((e.clientX - r.left) / r.width - 0.5) * 2;
        tpy = ((e.clientY - r.top) / r.height - 0.5) * 2;
      }
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      targetYaw += dx * 0.0095;
      targetPitch = Math.max(-0.75, Math.min(0.75, targetPitch + dy * 0.006));
      vel = dx * 0.0095;
      movedAt = performance.now();
      e.preventDefault();
    }
    function onUp(e) {
      if (!dragging) return;
      dragging = false;
      canvas.style.cursor = o.drag ? 'grab' : '';
      if (performance.now() - movedAt > 90) vel = 0;
      canvas.releasePointerCapture?.(e.pointerId);
    }

    if (o.drag) {
      canvas.style.cursor = 'grab';
      canvas.style.touchAction = 'pan-y';
      canvas.addEventListener('pointerdown', onDown);
    }
    if (o.drag || o.parallax) {
      window.addEventListener('pointermove', onMove, { passive: !o.drag });
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    }

    /* --------------------------------------------------------- sizing */
    let dpr = 1;
    function resize() {
      const r = canvas.getBoundingClientRect();
      if (!r.width || !r.height) return false;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(r.width * dpr);
      const h = Math.round(r.height * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      M4.perspective(proj, 0.62, w / h, 0.1, 60);
      return true;
    }

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    /* ------------------------------------------------------ visibility */
    let onScreen = true;
    const io = new IntersectionObserver(
      (entries) => {
        onScreen = entries[0].isIntersecting;
        if (onScreen && raf === 0) loop(performance.now());
      },
      { threshold: 0.01 }
    );
    io.observe(canvas);

    /* ------------------------------------------------------------ draw */
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.clearColor(0, 0, 0, 0);

    function drawPart(prog, buf, uniforms, mx) {
      gl.useProgram(prog.p);
      bindMesh(gl, prog, buf);
      gl.uniformMatrix4fv(prog.u.uProj, false, proj);
      gl.uniformMatrix4fv(prog.u.uView, false, view);
      gl.uniformMatrix4fv(prog.u.uModel, false, mx);
      gl.uniformMatrix3fv(prog.u.uNrmMat, false, M4.normalFrom(nrmMat, mx));
      gl.uniform3fv(prog.u.uEye, eye);
      gl.uniform1f(prog.u.uExposure, o.exposure);
      for (const k in uniforms) {
        const v = uniforms[k];
        if (typeof v === 'number') gl.uniform1f(prog.u[k], v);
        else gl.uniform3fv(prog.u[k], v);
      }
      if (buf.indexed) gl.drawElements(gl.TRIANGLES, buf.count, gl.UNSIGNED_SHORT, 0);
      else gl.drawArrays(gl.TRIANGLES, 0, buf.count);
    }

    function drawDust(t) {
      gl.useProgram(dustP.p);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.depthMask(false);
      gl.bindBuffer(gl.ARRAY_BUFFER, dustBuf.pos);
      gl.enableVertexAttribArray(dustP.a.aPos);
      gl.vertexAttribPointer(dustP.a.aPos, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, dustBuf.seed);
      gl.enableVertexAttribArray(dustP.a.aSeed);
      gl.vertexAttribPointer(dustP.a.aSeed, 1, gl.FLOAT, false, 0, 0);
      gl.uniformMatrix4fv(dustP.u.uProj, false, proj);
      gl.uniformMatrix4fv(dustP.u.uView, false, view);
      gl.uniform1f(dustP.u.uTime, spinning ? t : 0);
      gl.uniform1f(dustP.u.uDpr, dpr);
      gl.uniform1f(dustP.u.uSpread, SPREAD);
      gl.drawArrays(gl.POINTS, 0, dustBuf.count);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    let raf = 0;
    let t0 = performance.now();
    let lost = false;

    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      lost = true;
      cancelAnimationFrame(raf);
      raf = 0;
      canvas.classList.add('is-lost');
    });

    function loop(now) {
      raf = 0;
      if (lost || !onScreen || document.hidden) return;
      const t = (now - t0) / 1000;

      if (resize()) {
        if (spinning && !dragging) targetYaw += 0.0042;
        if (!dragging && Math.abs(vel) > 0.0001) {
          targetYaw += vel;
          vel *= 0.94;
        }
        // Critically-damped-ish follow keeps the motion slow and deliberate.
        yaw += (targetYaw - yaw) * 0.085;
        pitch += (targetPitch - pitch) * 0.085;
        px += (tpx - px) * 0.05;
        py += (tpy - py) * 0.05;

        const breathe = spinning ? Math.sin(t * 0.55) * 0.045 : 0;
        eye[0] = px * 0.55;
        eye[1] = 0.28 - py * 0.35;
        eye[2] = o.distance;
        M4.lookAt(view, eye, [0, 0, 0], [0, 1, 0]);

        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

        // One root transform; every part is placed in the ring's own frame so
        // the whole piece turns as a single object.
        M4.compose(root, pitch + breathe, yaw, 0, o.scale, 0, -0.28 * o.scale, 0);
        drawPart(metal, band, { uF0: [1.0, 0.78, 0.36], uRough: 0.07 }, root);

        if (isBand) {
          if (dustP) drawDust(t);
          raf = requestAnimationFrame(loop);
          return;
        }

        const GEM_Y = 1.4;
        const GEM_S = 0.42;
        const GIRDLE = GEM_S * 0.435;

        gl.disable(gl.CULL_FACE); // open shells + two-sided facets
        M4.compose(local, 0, 0, 0, GEM_S, 0, GEM_Y, 0);
        drawPart(metal, basket, { uF0: [1.0, 0.79, 0.38], uRough: 0.16 }, M4.multiply(part, root, local));

        M4.compose(local, 0, t * 0.22, 0, GEM_S, 0, GEM_Y, 0);
        drawPart(stoneP, stone, { uTint: tint }, M4.multiply(part, root, local));
        gl.enable(gl.CULL_FACE);

        // Collet rail sits flat at the girdle line.
        M4.compose(local, Math.PI / 2, 0, 0, GEM_S, 0, GEM_Y, 0);
        drawPart(metal, collet, { uF0: [1.0, 0.81, 0.42], uRough: 0.13 }, M4.multiply(part, root, local));

        // Four claws, leaning in over the crown.
        for (let i = 0; i < 4; i++) {
          const az = (i / 4) * Math.PI * 2 + Math.PI / 4;
          M4.compose(tmpA, 0, az, 0, 1, 0, GEM_Y, 0);
          M4.compose(tmpB, 0, 0, 0.2, GEM_S, GIRDLE, 0, 0);
          M4.multiply(local, tmpA, tmpB);
          drawPart(metal, prong, { uF0: [1.0, 0.82, 0.44], uRough: 0.1 }, M4.multiply(part, root, local));
        }

        if (dustP) drawDust(t);
      }

      raf = requestAnimationFrame(loop);
    }

    const onVis = () => {
      if (!document.hidden && raf === 0) {
        t0 = performance.now() - 1;
        loop(performance.now());
      }
    };
    document.addEventListener('visibilitychange', onVis);

    canvas.classList.add('is-live');
    loop(performance.now());

    return {
      setStone(name) {
        tint = GEM_TINTS[name] || tint;
      },
      setSpin(on) {
        spinning = on && !reduced;
      },
      destroy() {
        cancelAnimationFrame(raf);
        raf = 0;
        ro.disconnect();
        io.disconnect();
        document.removeEventListener('visibilitychange', onVis);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        canvas.removeEventListener('pointerdown', onDown);
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      },
    };
  }

  window.LG = window.LG || {};
  window.LG.gl = { mount, GEM_TINTS };
})(window, document);
