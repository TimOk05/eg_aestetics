// Water refraction adapts the texture offset and specular light approach from
// Sirxemic's MIT-licensed jQuery Ripples. See assets/Ripples-LICENSE.txt.
const vertexShader = `
  attribute vec2 vertex;
  void main() { gl_Position = vec4(vertex, 0.0, 1.0); }
`;

const fragmentShader = `
  precision mediump float;
  uniform sampler2D photo;
  uniform vec2 resolution;
  uniform vec2 cover;
  uniform float elapsed;

  void main() {
    vec2 uv = vec2(gl_FragCoord.x, resolution.y - gl_FragCoord.y) / resolution;
    float aspect = resolution.x / resolution.y;
    vec2 centre = vec2(0.71, 0.37 + 0.22 * aspect);
    vec2 position = (uv - centre) * vec2(1.0, 1.0 / aspect) / 0.22;
    float radius = length(position);
    if (radius > 1.0) discard;

    vec2 origin = position - vec2(-0.28, -0.24);
    float distanceFromDrop = length(origin);
    float front = distanceFromDrop - elapsed * 0.66;
    float ripple = cos(front * 28.0) * exp(-abs(front) * 7.0);
    ripple *= smoothstep(0.0, 0.10, elapsed) * (1.0 - smoothstep(0.75, 2.7, elapsed));
    ripple *= smoothstep(0.0, 0.12, distanceFromDrop);

    // The curvature of the glass and the travelling wave both bend the photographed light.
    vec2 waveSlope = normalize(origin + vec2(0.0001)) * ripple * 0.064;
    vec2 lensSlope = position * (0.072 - 0.090 * pow(radius, 5.0));
    vec2 offset = (lensSlope + waveSlope) * vec2(1.0, aspect) * 0.22;
    vec2 sampleAt = ((uv - offset) - 0.5) * cover + 0.5;
    vec3 colour = texture2D(photo, sampleAt).rgb;
    float highlight = max(0.0, dot(waveSlope, vec2(-0.65, -0.75)));
    float rim = smoothstep(0.85, 0.993, radius);
    colour += vec3(1.0, 0.89, 0.63) * (highlight * 0.95 + rim * 0.056);

    gl_FragColor = vec4(colour, 1.0 - smoothstep(0.984, 1.0, radius));
  }
`;

function compileShader(gl, kind, source) {
  const shader = gl.createShader(kind);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
}

function makeRenderer(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: false });
  if (!gl) return null;

  const vertex = compileShader(gl, gl.VERTEX_SHADER, vertexShader);
  const fragment = compileShader(gl, gl.FRAGMENT_SHADER, fragmentShader);
  const program = gl.createProgram();
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const location = gl.getAttribLocation(program, 'vertex');
  gl.enableVertexAttribArray(location);
  gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0);

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const cover = gl.getUniformLocation(program, 'cover');
  const resolution = gl.getUniformLocation(program, 'resolution');
  const elapsed = gl.getUniformLocation(program, 'elapsed');
  let imageAspect = 1;

  function usePhoto(photo) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, photo);
    imageAspect = photo.naturalWidth / photo.naturalHeight;
  }

  function draw(time) {
    const aspect = canvas.width / canvas.height;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(resolution, canvas.width, canvas.height);
    gl.uniform2f(cover, Math.min(1, aspect / imageAspect), Math.min(1, imageAspect / aspect));
    gl.uniform1f(elapsed, time);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  return { usePhoto, draw };
}

export function prepareRefraction(scene) {
  if (!scene) return;
  const canvas = scene.querySelector('canvas');
  const photo = scene.querySelector('img');
  const replay = scene.querySelector('.replay-button');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const duration = 2.7;
  let renderer;
  let frame = 0;
  let elapsed = duration;
  let available = false;
  let active = false;

  function resize() {
    if (!active) return;
    const { width, height } = scene.getBoundingClientRect();
    if (!width || !height) return;
    const scale = Math.min(devicePixelRatio, 800 / width);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    renderer.draw(elapsed);
  }

  function play() {
    if (!active) return;
    cancelAnimationFrame(frame);
    const start = performance.now();

    function step(now) {
      elapsed = Math.min(duration, (now - start) / 1000);
      renderer.draw(elapsed);
      if (elapsed < duration) frame = requestAnimationFrame(step);
    }

    frame = requestAnimationFrame(step);
  }

  function update() {
    if (!photo.naturalWidth) return;
    if (!reducedMotion.matches && renderer === undefined) {
      renderer = makeRenderer(canvas);
      available = Boolean(renderer);
    }
    const wasActive = active;
    active = available && !reducedMotion.matches;
    scene.toggleAttribute('data-refraction', active);
    replay.hidden = !active;
    if (!active) {
      cancelAnimationFrame(frame);
      elapsed = duration;
      return;
    }
    renderer.usePhoto(photo);
    resize();
    if (!wasActive) play();
  }

  const observer = new ResizeObserver(resize);
  observer.observe(scene);
  photo.addEventListener('load', update);
  reducedMotion.addEventListener('change', update);
  replay.addEventListener('click', play);
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    available = false;
    update();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    renderer = undefined;
    update();
  });
  update();
}
