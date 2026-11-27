// Fake CanvasRenderingContext2D for tests: records every method call and,
// for path building, the point in WORLD coordinates (current transform applied).
// recordCalls(fn) -> array of { op, args, world?, style? }

const IDENT = [1, 0, 0, 1, 0, 0];
const mul = (m, n) => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];
const apply = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const r6 = (v) => Math.round(v * 1e6) / 1e6;

export function createFakeCtx() {
  const calls = [];
  let m = IDENT.slice();
  const stack = [];
  const state = { strokeStyle: '#000', fillStyle: '#000', lineWidth: 1, globalAlpha: 1, lineCap: 'butt', lineJoin: 'miter', font: '', textAlign: 'start', textBaseline: 'alphabetic', globalCompositeOperation: 'source-over' };
  const rec = (op, args, extra = {}) => calls.push({ op, args: args.map((a) => (typeof a === 'number' ? r6(a) : a)), ...extra });
  const pt = (op) => (x, y) => { const [wx, wy] = apply(m, x, y); rec(op, [x, y], { world: [r6(wx), r6(wy)] }); };
  const ctx = {
    calls,
    save() { stack.push({ m: m.slice(), s: { ...state } }); rec('save', []); },
    restore() { const t = stack.pop(); if (t) { m = t.m; Object.assign(state, t.s); } rec('restore', []); },
    translate(x, y) { m = mul(m, [1, 0, 0, 1, x, y]); rec('translate', [x, y]); },
    scale(x, y) { m = mul(m, [x, 0, 0, y, 0, 0]); rec('scale', [x, y]); },
    rotate(a) { const c = Math.cos(a), s = Math.sin(a); m = mul(m, [c, s, -s, c, 0, 0]); rec('rotate', [a]); },
    setTransform(a, b, c, d, e, f) { m = [a, b, c, d, e, f]; rec('setTransform', [a, b, c, d, e, f]); },
    beginPath() { rec('beginPath', []); },
    closePath() { rec('closePath', []); },
    moveTo: pt('moveTo'),
    lineTo: pt('lineTo'),
    stroke() { rec('stroke', [], { style: state.strokeStyle, width: r6(state.lineWidth), alpha: state.globalAlpha }); },
    fill() { rec('fill', [], { style: state.fillStyle, alpha: state.globalAlpha }); },
    clip() { rec('clip', []); },
    measureText: (s) => ({ width: String(s).length * 10 }),
  };
  for (const op of ['arc', 'ellipse', 'arcTo', 'quadraticCurveTo', 'bezierCurveTo', 'rect', 'fillRect', 'strokeRect', 'clearRect', 'fillText', 'strokeText', 'drawImage']) {
    ctx[op] = (...args) => {
      const [wx, wy] = typeof args[0] === 'number' && typeof args[1] === 'number' ? apply(m, args[0], args[1]) : [NaN, NaN];
      rec(op, args, { world: [r6(wx), r6(wy)], style: op.startsWith('fill') ? state.fillStyle : op.startsWith('stroke') ? state.strokeStyle : undefined });
    };
  }
  ctx.createLinearGradient = ctx.createRadialGradient = () => ({ addColorStop() {} });
  return new Proxy(ctx, {
    get(t, k) { if (k in t) return t[k]; return state[k]; },
    set(t, k, v) { state[k] = v; rec('set', [k, v]); return true; },
  });
}

export function recordCalls(fn) {
  const ctx = createFakeCtx();
  fn(ctx);
  return ctx.calls;
}

// Stroked polylines in world space: [{ style, width, points: [[x,y],...] }]
export function strokes(calls) {
  const out = [];
  let cur = [];
  for (const c of calls) {
    if (c.op === 'beginPath') cur = [];
    else if (c.op === 'moveTo' || c.op === 'lineTo') cur.push(c.world);
    else if (c.op === 'stroke' && cur.length) out.push({ style: c.style, width: c.width, alpha: c.alpha, points: cur.slice() });
  }
  return out;
}
