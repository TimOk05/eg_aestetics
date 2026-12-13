// The ray compression approach follows Evan Wallace's WebGL Water caustics.
// Here a curved sheet and coloured ray offsets project onto a flat photo.
const wavelengths = [
  { offset: -0.14, colour: '222, 167, 255' },
  { offset: 0.01, colour: '250, 191, 220' },
  { offset: 0.16, colour: '255, 196, 157' }
];
const duration = 2800;

function project(ray, distance, phase) {
  const aperture = Math.sin(Math.PI * distance);
  const edge = 1.07 - 0.84 * distance ** 1.48;
  const swing = 0.12 * Math.sin(distance * 4.2 + phase) * aperture;
  const fold = 0.067 * Math.sin(ray * 3.4 + distance * 4.5 + phase) * aperture;
  const separation = 0.16 * (0.45 + aperture);
  return edge + swing + fold + separation * ray;
}

function paintLight(context, width, height, progress) {
  context.clearRect(0, 0, width, height);
  context.globalCompositeOperation = 'lighter';
  const pulse = Math.sin(progress * Math.PI);
  const phase = 2.3 + progress * 3.45;
  const glow = 0.48 + 0.65 * pulse;
  const size = Math.min(width, height);
  const attenuation = width < height ? 0.88 : 1;

  for (const { offset, colour } of wavelengths) {
    const haze = context.createLinearGradient(width * 0.12, height, width * 0.95, height * 0.29);
    haze.addColorStop(0, `rgba(${colour},0)`);
    haze.addColorStop(0.44, `rgba(${colour},0.32)`);
    haze.addColorStop(0.76, `rgba(${colour},0.58)`);
    haze.addColorStop(1, `rgba(${colour},0)`);
    context.strokeStyle = haze;

    for (let index = 0; index < 9; index++) {
      const ray = -0.64 + index * 0.16 + offset;
      const density = Math.abs(project(ray + 0.05, 0.66, phase) - project(ray, 0.66, phase));
      // Where neighbouring rays bunch together, the light on that strip intensifies.
      const concentration = Math.min(1, 0.005 / Math.max(0.0025, density));
      context.beginPath();
      for (let point = 0; point <= 54; point++) {
        const distance = point / 54;
        const x = width * (0.065 + 1.07 * distance);
        const y = height * project(ray, distance, phase);
        if (point === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      context.globalAlpha = glow * (0.075 + 0.12 * concentration) * attenuation;
      context.lineWidth = size * (0.009 + concentration * 0.014);
      context.stroke();
      context.globalAlpha = glow * (0.1 + 0.32 * concentration) * attenuation;
      context.lineWidth = Math.max(0.55, size * (0.001 + concentration * 0.0017));
      context.stroke();
    }
  }

  context.globalAlpha = 1;
  context.globalCompositeOperation = 'source-over';
}

export function prepareLightScene(scene) {
  const canvas = scene?.querySelector('.light-canvas');
  const replay = scene?.querySelector('.replay-button');
  const context = canvas?.getContext('2d');
  if (!context || !replay) return;

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;
  let progress = 1;

  function draw() {
    paintLight(context, canvas.width, canvas.height, progress);
  }

  function resize() {
    const { width, height } = canvas.getBoundingClientRect();
    if (width <= 0 || height <= 0) return;
    const scale = Math.min(devicePixelRatio, 1000 / Math.max(width, height));
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    draw();
  }

  function play() {
    if (reducedMotion.matches) return;
    cancelAnimationFrame(frame);
    const start = performance.now();

    function tick(now) {
      progress = Math.max(0, Math.min(1, (now - start) / duration));
      draw();
      if (progress < 1) frame = requestAnimationFrame(tick);
    }

    frame = requestAnimationFrame(tick);
  }

  function syncMotion() {
    const active = !reducedMotion.matches;
    scene.toggleAttribute('data-light-motion', active);
    replay.hidden = !active;
    if (active) {
      play();
    } else {
      cancelAnimationFrame(frame);
      progress = 1;
      draw();
    }
  }

  new ResizeObserver(resize).observe(canvas);
  resize();
  replay.addEventListener('click', play);
  reducedMotion.addEventListener('change', syncMotion);
  syncMotion();
}
