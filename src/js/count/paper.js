// All coordinates are defined on one physical sheet. u runs from the resting
// edge to the edge under the thumb. Mirroring the grip never mirrors the print.
function makePaper(stage) {
  const images = new Map(),
    textures = new Map();
  let cv = document.createElement('canvas');
  cv.setAttribute('aria-hidden', 'true');
  stage.prepend(cv);
  let gl = cv.getContext('webgl', {
    alpha: true,
    antialias: true,
    depth: false,
    preserveDrawingBuffer: true,
    premultipliedAlpha: false,
    powerPreference: 'low-power',
  });
  let ctx,
    program,
    buffer,
    last,
    positions,
    ready = false;
  const stride = 5;
  const nx = 36,
    ny = 12;
  const data = new Float32Array((nx + 1) * (ny + 1) * stride);
  const order = new Uint16Array(nx * ny * 6);
  const front = new Uint16Array(order.length),
    back = new Uint16Array(order.length);
  let offset = 0;
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < ny; j++) {
      const n = i * (ny + 1) + j,
        m = n + ny + 1;
      order.set([n, m, m + 1, n, m + 1, n + 1], offset);
      offset += 6;
    }
  function initGL() {
    const make = (kind, source) => {
      const s = gl.createShader(kind);
      gl.shaderSource(s, source);
      gl.compileShader(s);
      gl.attachShader(program, s);
      gl.deleteShader(s);
    };
    program = gl.createProgram();
    make(
      gl.VERTEX_SHADER,
      'attribute vec2 xy;attribute vec3 stl;varying highp vec3 point;void main(){gl_Position=vec4(xy,0.,1.);point=stl;}'
    );
    make(
      gl.FRAGMENT_SHADER,
      `precision mediump float;
    uniform sampler2D img;varying highp vec3 point;uniform float opacity;
    void main(){
      vec3 rgb=texture2D(img,point.xy).rgb;
      float light=point.z;
      vec3 tint=mix(vec3(.094,.043,.145),rgb,min(1.,light));
      gl_FragColor=vec4(mix(tint,vec3(1.),max(0.,light-1.)),opacity);
    }`
    );
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error('纸币渲染不可用');
    gl.useProgram(program);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, order, gl.STATIC_DRAW);
    buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    for (const [attr, size, shift] of [
      ['xy', 2, 0],
      ['stl', 3, 8],
    ]) {
      const loc = gl.getAttribLocation(program, attr);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride * 4, shift);
    }
    positions = gl.getUniformLocation(program, 'opacity');
    gl.clearColor(0, 0, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    ready = true;
  }
  function fallback() {
    if (gl) {
      const fresh = cv.cloneNode(false);
      cv.replaceWith(fresh);
      cv = fresh;
      gl = null;
      ready = false;
      textures.clear();
    }
    ctx = cv.getContext('2d');
    if (last) paint(last);
  }
  function setup() {
    if (!gl) return fallback();
    try {
      initGL();
    } catch {
      return fallback();
    }
    cv.addEventListener('webglcontextlost', fallback, { once: true });
  }
  function texture(id, img) {
    if (!textures.has(id)) {
      const tex = gl.createTexture();
      textures.set(id, tex);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    } else gl.bindTexture(gl.TEXTURE_2D, textures.get(id));
  }
  // WebViews without WebGL use the same mesh. Rasterize directly into an
  // offscreen pixel buffer so adjacent patches meet without antialiased seams.
  let pixels;
  const sourcePixels = new Map();
  function software(img, w, h, alpha, edgeOnly, indices) {
    const W = cv.width,
      H = cv.height,
      colors = pixels.data;
    if (!sourcePixels.has(img)) {
      const temp = document.createElement('canvas');
      temp.width = img.naturalWidth;
      temp.height = img.naturalHeight;
      const c = temp.getContext('2d');
      c.drawImage(img, 0, 0);
      sourcePixels.set(img, c.getImageData(0, 0, temp.width, temp.height));
    }
    const texture = sourcePixels.get(img),
      tw = texture.width,
      th = texture.height,
      bytes = texture.data;
    const tx = W / w,
      ty = H / h;
    for (let n = 0; n < indices.length; n += 3) {
      if (edgeOnly) {
        const cell = (n / 6) | 0;
        if (cell >= ny && cell < (nx - 1) * ny && cell % ny > 0 && cell % ny < ny - 1) continue;
      }
      const a = indices[n] * stride,
        b = indices[n + 1] * stride,
        d = indices[n + 2] * stride;
      const x0 = (data[a] + w / 2) * tx,
        y0 = (data[a + 1] + h / 2) * ty;
      const dx = (data[b] - data[a]) * tx,
        dy = (data[b + 1] - data[a + 1]) * ty;
      const ex = (data[d] - data[a]) * tx,
        ey = (data[d + 1] - data[a + 1]) * ty;
      const det = dx * ey - ex * dy;
      if (Math.abs(det) < 0.0001) continue;
      const xlo = Math.max(0, Math.floor(x0 + Math.min(0, dx, ex))),
        xhi = Math.min(W, Math.ceil(x0 + Math.max(0, dx, ex)));
      const ylo = Math.max(0, Math.floor(y0 + Math.min(0, dy, ey))),
        yhi = Math.min(H, Math.ceil(y0 + Math.max(0, dy, ey)));
      const db = ey / det,
        dd = -dy / det;
      for (let y = ylo; y < yhi; y++) {
        let fb = ((xlo + 0.5 - x0) * ey - (y + 0.5 - y0) * ex) / det,
          fd = (dx * (y + 0.5 - y0) - dy * (xlo + 0.5 - x0)) / det;
        for (let x = xlo; x < xhi; x++, fb += db, fd += dd) {
          const fa = 1 - fb - fd;
          if (fa < -0.00001 || fb < -0.00001 || fd < -0.00001) continue;
          const u = (data[a + 2] * fa + data[b + 2] * fb + data[d + 2] * fd) * (tw - 1.001);
          const v = (data[a + 3] * fa + data[b + 3] * fb + data[d + 3] * fd) * (th - 1.001);
          const l = data[a + 4] * fa + data[b + 4] * fb + data[d + 4] * fd;
          const ix = u | 0,
            iy = v | 0,
            p = (iy * tw + ix) * 4,
            target = (y * W + x) * 4,
            fx = u - ix,
            fy = v - iy;
          const k = (l > 1 ? 2 - l : l) * alpha,
            bias = (l > 1 ? (l - 1) * 255 : (1 - l) * 23) * alpha;
          for (let i = 0; i < 3; i++) {
            const ind = p + i,
              snd = ind + tw * 4;
            const rgb =
              (bytes[ind] + fx * (bytes[ind + 4] - bytes[ind])) * (1 - fy) +
              (bytes[snd] + fx * (bytes[snd + 4] - bytes[snd])) * fy;
            colors[target + i] = rgb * k + bias + colors[target + i] * (1 - alpha);
          }
          colors[target + 3] = 255;
        }
      }
    }
  }

  function getImage(id) {
    if (!images.has(id)) {
      const img = new Image();
      images.set(id, img);
      img.onload = () => {
        if (last && cv.isConnected) paint(last);
      };
      img.src = faceImages[id];
    }
    return images.get(id);
  }
  function paint(frame) {
    last = frame;
    const { wide, left, flat, progress, tip, top, under, base, depth } = frame;
    const w = wide ? 390 : 330,
      h = wide ? 260 : 434;
    const res = Math.min(gl ? 2.6 : 2, Math.max(1.4, window.devicePixelRatio || 1));
    if (cv.width !== Math.round(w * res) || cv.height !== Math.round(h * res)) {
      cv.width = Math.round(w * res);
      cv.height = Math.round(h * res);
    }
    if (gl) {
      if (!ready) return;
      gl.viewport(0, 0, cv.width, cv.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
    } else {
      if (!pixels || pixels.width !== cv.width || pixels.height !== cv.height)
        pixels = ctx.createImageData(cv.width, cv.height);
      else pixels.data.fill(0);
    }
    const PI = Math.PI;
    const phase = progress * PI,
      bend = Math.sin(phase),
      turning = progress > 0 && progress < 1;
    const half = (wide ? 155 : 176) + (wide ? 10 : 14) * flat;
    const cross = (wide ? 76 : 89) * (1 - flat) + half * faceRatio(progress >= 1 ? under : top) * flat;
    const mirror = wide && left,
      relax = 1 - flat;
    const origin = wide ? -0.023 : -0.032;
    function renderPart(id, indices = order, edge = false) {
      const img = getImage(id);
      if (!img.naturalWidth || !indices.length) return;
      if (gl) {
        texture(id, img);
        gl.uniform1f(positions, 1);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.DYNAMIC_DRAW);
        gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
      } else software(img, w, h, 1, edge, indices);
    }
    // Line integrals of unit tangents give the moving leaf a fixed arc length.
    // Each transverse strip is a circular arc with a small grip-dependent lag.
    function surface(layer, part) {
      const moving = part === 'turn',
        rest = part === 'rest';
      const stagger = layer * relax,
        rot = origin * relax + Math.sin(layer * 9.32) * stagger * 0.0027;
      const cos = Math.cos(rot),
        sin = Math.sin(rot);
      for (let j = 0; j <= ny; j++) {
        const v = j / ny,
          q = 2 * v - 1;
        const lead = (v - 0.5) * (tip >= 0.5 ? 1 : -1) * (0.68 + Math.abs(tip - 0.5) * 0.94);
        const angle = phase + bend * (lead + 0.01);
        const spread = Math.min(1.86 * bend, 1.82 * angle, 1.82 * (PI - angle));
        const first = angle - spread * 0.5;
        const edge =
          bend > 0.0001 && spread > 0.0001
            ? (Math.sin(first + spread) - Math.sin(first)) / spread
            : Math.cos(angle);
        const radius = spread > 0.0001 ? half / spread : 0;
        const grip = 1 - 0.085 * Math.abs(v - tip);
        for (let i = 0; i <= nx; i++) {
          const u = i / nx,
            side = rest ? 2 * u - 1 : part === 'held' ? u - 1 : u;
          const s = Math.abs(side),
            theta = first + spread * s;
          // A soft valley at the spine. The unturned sheet and turning edge
          // share the same rest curve and endpoints, including on reverse.
          const arch = Math.sin(s * PI * 0.91),
            crest = Math.sin(s * PI * 0.65);
          const archZ = (13 * arch + 3 * s) * relax;
          const edgeWidth = half + q * 1.5 * relax + stagger * 0.18;
          let run = side * edgeWidth,
            z = archZ;
          let light = 1 + relax * (0.048 * crest - 0.15 * Math.exp(-s * 7) - 0.023 * q - 0.018 * s);
          if (moving) {
            const arc = radius ? radius * (Math.sin(theta) - Math.sin(first)) : s * half * Math.cos(angle);
            const rise = radius ? radius * (Math.cos(first) - Math.cos(theta)) : 0;
            run = (arc * edgeWidth) / half;
            z = archZ * (1 - bend) + rise * grip;
            // The edge catches the light before settling into the receiving pile.
            light += bend * (0.075 - 0.205 * Math.sin(theta) ** 4 + 0.095 * Math.sin(2 * theta) - 0.045 * q);
          } else if (!layer && turning) {
            const distance = Math.max(0, Math.abs(side - edge * 0.5) - Math.abs(edge * 0.5));
            const width = 0.045 + 0.225 * bend;
            const shadow = Math.exp(-(distance * distance) / (width * width));
            light -= shadow * bend * (0.27 - 0.14 * s) + 0.1 * bend * Math.exp(-s * 4);
          }
          // Project with a slightly tilted camera, using a common perspective
          // for shape, printed artwork and the visible paper edges.
          const focus = 1 / (1 - z / 1480);
          const lateral = q * (cross + stagger * 0.07) + 0.9 * relax * Math.sin(PI * s + q * 0.6);
          let x = wide ? (mirror ? -run : run) : left ? -lateral : lateral;
          let y = wide ? lateral : -run;
          x = x * focus + z * (wide ? 0.016 : left ? -0.145 : 0.145);
          y = y * focus - z * (wide ? 0.213 : 0.086);
          const px = x * cos - y * sin + Math.sin(layer * 42) * stagger * 0.39 + layer * 0.11;
          const py = y * cos + x * sin + layer * (wide ? 1.52 : 1.67) * (1 - 0.38 * flat) - depth * 0.58;
          const tu = 0.5 + 0.5 * side;
          const k = (i * (ny + 1) + j) * stride;
          data[k] = gl ? (px * 2) / w : px;
          data[k + 1] = gl ? (-py * 2) / h : py;
          data[k + 2] = mirror || !wide ? 1 - tu : tu;
          data[k + 3] = !wide && !left ? 1 - v : v;
          data[k + 4] = layer ? light * (0.938 - 0.014 * layer) : light;
        }
      }
    }
    function leaf() {
      surface(0, 'turn');
      // Separate the two faces at the silhouette. No triangle ever crosses
      // a UV discontinuity. Adjacent printed details stay glued to the sheet.
      let f = 0,
        b = 0;
      const orientation = (left ? -1 : 1) * (gl ? -1 : 1);
      for (let i = 0; i < order.length; i += 3) {
        const a = order[i] * stride,
          c = order[i + 1] * stride,
          d = order[i + 2] * stride;
        const det =
          (data[c] - data[a]) * (data[d + 1] - data[a + 1]) -
          (data[c + 1] - data[a + 1]) * (data[d] - data[a]);
        const first = det * orientation > 0,
          indices = first ? front : back,
          k = first ? f : b;
        indices[k] = order[i];
        indices[k + 1] = order[i + 1];
        indices[k + 2] = order[i + 2];
        if (first) f += 3;
        else b += 3;
      }
      if (f) renderPart(top, front.subarray(0, f));
      if (b) {
        for (let k = 2; k < data.length; k += stride) data[k] = 1 - data[k];
        renderPart(under, back.subarray(0, b));
      }
    }
    getImage(top);
    getImage(under);
    const count = gl ? depth : Math.min(4, depth);
    for (let i = count; i >= 1; i--) {
      const layer = (i * depth) / count;
      surface(layer, 'rest');
      renderPart(base[i - 1] || under, order, true);
    }
    if (turning) {
      surface(0, 'held');
      renderPart(top);
      surface(0, 'exposed');
      renderPart(under);
      leaf();
    } else {
      surface(0, 'rest');
      renderPart(progress >= 1 ? under : top);
    }
    if (!gl) ctx.putImageData(pixels, 0, 0);
  }
  function faceRatio(id) {
    const img = getImage(id);
    return img.naturalWidth ? img.naturalHeight / img.naturalWidth : 0.467;
  }
  setup();
  return {
    paint,
    get cv() {
      return cv;
    },
  };
}
