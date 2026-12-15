/**
 * Overlay 2D de bounding boxes para auditoria visual das anotacoes YOLO.
 * Tecla B alterna a visibilidade.
 */
export function createBBoxOverlay() {
  const canvas = document.createElement('canvas');
  canvas.id = 'bbox-overlay';
  Object.assign(canvas.style, {
    position: 'fixed',
    inset: '0',
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
    zIndex: '10'
  });
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  let visible = false;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio, 2);
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  function draw(annotations, width, height) {
    ctx.clearRect(0, 0, width, height);
    if (!visible) return;
    // annotations usam coordenadas normalizadas [0,1]
    for (const a of annotations) {
      const x = (a.xc - a.w / 2) * width;
      const y = (a.yc - a.h / 2) * height;
      const w = a.w * width;
      const h = a.h * height;
      ctx.strokeStyle = '#ff3b3b';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, w, h);
      ctx.fillStyle = 'rgba(255,59,59,0.9)';
      ctx.font = '12px system-ui';
      ctx.fillText(`${a.classId} ${a.id ?? ''}`, x + 3, Math.max(12, y - 3));
    }
  }

  return {
    resize,
    draw,
    toggle() { visible = !visible; },
    get visible() { return visible; }
  };
}
