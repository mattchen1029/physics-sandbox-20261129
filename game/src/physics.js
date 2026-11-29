// The physics: verlet points + beams + balls. No drawing and no browser in here —
// step() advances one fixed step and returns what happened as bit flags, so the caller
// can react without the world knowing about screens or sound. All randomness comes from
// the seeded RNG passed in; nothing here reads the wall clock.
import { BALLS, CANYON, FIELD, GRAVITY, MATERIALS, STEP, TARGET, CART_START } from './config.js';

export const EVENT_SNAP = 1;
export const EVENT_POP = 2;
export const EVENT_PLACE = 4;
export const EVENT_LAND = 8;

const MAX_NODES = 400;
const MAX_BEAMS = 600;
const ITERATIONS = 8;
const DAMPING = 0.999;
const BLAST_RADIUS = 150;
const BLAST_POWER = 26000;

export function createWorld(random) {
  const nodes = [];
  const beams = [];
  const state = {
    nodes,
    beams,
    score: 0,
    elapsed: 0,
    wind: 0,
    windOn: false,
    shake: 0,
    effects: [],
    cart: null,
    cartTimer: 0,
    target: { x: TARGET.x, y: TARGET.y, fallen: false, homeX: TARGET.x, homeY: TARGET.y },
    bestHeight: 0,
    bestSpan: 0,
  };

  function groundHeight(x) {
    return x > CANYON.left && x < CANYON.right ? CANYON.floorY : FIELD.groundY;
  }

  function addNode(x, y, opts = {}) {
    if (nodes.length >= MAX_NODES) return null;
    const node = {
      x, y, px: x, py: y,
      fx: 0, fy: 0,
      pinned: !!opts.pinned,
      motor: !!opts.motor,
      radius: opts.radius ?? 4,
      kind: opts.kind ?? 'node',
      material: opts.material ?? 'wood',
      density: opts.density ?? 1,
      bounce: opts.bounce ?? 0.1,
      dead: false,
    };
    nodes.push(node);
    return node;
  }

  function nodeMass(node) {
    if (node.kind === 'ball') return node.density * (node.radius / 16) * (node.radius / 16);
    return node.density;
  }

  function invMass(node) {
    return node.pinned ? 0 : 1 / Math.max(0.2, nodeMass(node));
  }

  function addBeam(a, b, material) {
    if (!a || !b || a === b) return null;
    if (beams.length >= MAX_BEAMS) return null;
    for (const beam of beams) {
      if (!beam.broken && ((beam.a === a && beam.b === b) || (beam.a === b && beam.b === a))) return beam;
    }
    const mat = MATERIALS[material] ?? MATERIALS.wood;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const beam = {
      a, b,
      rest: Math.max(8, Math.hypot(dx, dy)),
      material,
      breakStrain: mat.breakStrain,
      tensionOnly: !!mat.tensionOnly,
      broken: false,
      strain: 0,
    };
    beams.push(beam);
    return beam;
  }

  function addBall(x, y, kind) {
    const def = BALLS[kind] ?? BALLS.rubber;
    return addNode(x, y, { kind: 'ball', radius: def.radius, density: def.density, bounce: def.bounce, material: kind });
  }

  function addBalloon(x, y) {
    return addBall(x, y, 'balloon');
  }

  function addBox(x0, y0, x1, y1, material) {
    const left = Math.min(x0, x1);
    const right = Math.max(x0, x1);
    const top = Math.min(y0, y1);
    const bottom = Math.max(y0, y1);
    if (right - left < 16 || bottom - top < 16) return null;
    const a = addNode(left, top, { material });
    const b = addNode(right, top, { material });
    const c = addNode(right, bottom, { material });
    const d = addNode(left, bottom, { material });
    if (!a || !b || !c || !d) return null;
    addBeam(a, b, material);
    addBeam(b, c, material);
    addBeam(c, d, material);
    addBeam(d, a, material);
    addBeam(a, c, material);
    return { a, b, c, d };
  }

  function nearestNode(x, y, maxDist) {
    let best = null;
    let bestDist = maxDist;
    for (const node of nodes) {
      if (node.dead) continue;
      const dist = Math.hypot(node.x - x, node.y - y);
      if (dist < bestDist) {
        bestDist = dist;
        best = node;
      }
    }
    return best;
  }

  function removeAt(x, y, radius) {
    let removed = 0;
    for (const node of nodes) {
      if (node.dead) continue;
      if (Math.hypot(node.x - x, node.y - y) < radius + node.radius) {
        node.dead = true;
        removed += 1;
        if (node.kind === 'ball' && node.material === 'balloon') {
          state.effects.push({ type: 'pop', x: node.x, y: node.y });
        }
      }
    }
    for (const beam of beams) {
      if (beam.broken) continue;
      if (beam.a.dead || beam.b.dead) beam.broken = true;
    }
    return removed;
  }

  function blast(x, y) {
    for (const node of nodes) {
      if (node.dead || node.pinned) continue;
      const dx = node.x - x;
      const dy = node.y - y;
      const dist = Math.hypot(dx, dy);
      if (dist < BLAST_RADIUS && dist > 1) {
        const force = BLAST_POWER * (1 - dist / BLAST_RADIUS) / Math.max(0.2, nodeMass(node));
        node.px -= (dx / dist) * force * STEP * STEP * 60;
        node.py -= (dy / dist) * force * STEP * STEP * 60;
      }
    }
    for (const beam of beams) {
      if (beam.broken) continue;
      const mx = (beam.a.x + beam.b.x) / 2;
      const my = (beam.a.y + beam.b.y) / 2;
      if (Math.hypot(mx - x, my - y) < BLAST_RADIUS * 0.7) {
        beam.broken = true;
        state.effects.push({ type: 'snap', x: mx, y: my });
      }
    }
    state.shake = Math.min(14, state.shake + 9);
    state.effects.push({ type: 'blast', x, y });
  }

  function spawnCart() {
    // A wind-up cart: two iron wheels, a chassis beam and a body node. It drives right.
    const y = CART_START.y;
    const wheelA = addNode(CART_START.x, y, { kind: 'ball', radius: 12, density: 3.2, bounce: 0.2, material: 'iron', motor: true });
    const wheelB = addNode(CART_START.x + 44, y, { kind: 'ball', radius: 12, density: 3.2, bounce: 0.2, material: 'iron', motor: true });
    const bodyA = addNode(CART_START.x + 6, y - 18, { material: 'steel' });
    const bodyB = addNode(CART_START.x + 38, y - 18, { material: 'steel' });
    if (!wheelA || !wheelB || !bodyA || !bodyB) return null;
    // The chassis beams are tagged: the cart's own wheels never collide with
    // them (the constraints already hold the cart together), so the wheels
    // cannot be kicked by their own rig. The diagonal braces triangulate the
    // body so it cannot swing down and drag on the ground.
    const chassis = [
      addBeam(wheelA, bodyA, 'steel'),
      addBeam(wheelB, bodyB, 'steel'),
      addBeam(bodyA, bodyB, 'steel'),
      addBeam(wheelA, bodyB, 'steel'),
      addBeam(wheelB, bodyA, 'steel'),
    ];
    for (const beam of chassis) if (beam) beam.cart = true;
    state.cart = { wheels: [wheelA, wheelB], body: [bodyA, bodyB], crossed: false, crossTimer: 0, alive: true };
    return state.cart;
  }

  function despawnCart() {
    if (!state.cart) return;
    for (const node of [...state.cart.wheels, ...state.cart.body]) node.dead = true;
    state.cart = null;
  }

  function clearAll() {
    nodes.length = 0;
    beams.length = 0;
    state.cart = null;
    state.target.fallen = false;
    state.target.x = state.target.homeX;
    state.target.y = state.target.homeY;
    state.bestHeight = 0;
    state.bestSpan = 0;
    state.effects.length = 0;
    state.score = 0;
    spawnCart();
  }

  function integrate() {
    const dt2 = STEP * STEP;
    for (const node of nodes) {
      if (node.dead || node.pinned) continue;
      // Balloons drag in the air, so they rise gently instead of rocketing up.
      const damping = node.kind === 'ball' && node.material === 'balloon' ? 0.95 : DAMPING;
      let vx = (node.x - node.px) * damping;
      let vy = (node.y - node.py) * damping;
      // Cap the per-step displacement: a ball falling faster than the beam
      // exclusion radius (15 px) tunnels through beams in a single step.
      const MAX_V = 12;
      vx = Math.max(-MAX_V, Math.min(MAX_V, vx));
      vy = Math.max(-MAX_V, Math.min(MAX_V, vy));
      node.px = node.x;
      node.py = node.y;
      let ax = node.fx + state.wind;
      let ay = node.fy + GRAVITY * node.density;
      if (node.kind === 'ball' && node.material === 'balloon') ay = GRAVITY * node.density;
      // The cart's wind-up motor: a gentle force, capped, so the cart drives at a
      // steady speed instead of teleporting (which pumped energy into the rig).
      if (node.motor && vx < 1.6) ax += 1200;
      node.x += vx + ax * dt2;
      node.y += vy + ay * dt2;
      node.fx = 0;
      node.fy = 0;
    }
  }

  function solveBeams() {
    for (const beam of beams) {
      if (beam.broken) continue;
      const { a, b } = beam;
      if (a.dead || b.dead) {
        beam.broken = true;
        continue;
      }
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist === 0) continue;
      if (beam.tensionOnly && dist < beam.rest) continue; // slack rope
      const diff = (dist - beam.rest) / dist;
      const ima = invMass(a);
      const imb = invMass(b);
      const sum = ima + imb;
      if (sum === 0) continue;
      const ox = dx * diff;
      const oy = dy * diff;
      a.x += (ox * ima) / sum;
      a.y += (oy * ima) / sum;
      b.x -= (ox * imb) / sum;
      b.y -= (oy * imb) / sum;
    }
  }

  function collideGround(node) {
    const r = node.radius;
    // Canyon walls: a node whose centre is below ground level cannot cross the
    // cliff faces. (A node rolling on the ground has its centre above the line,
    // so it crosses the edge freely; the old y + r test clamped it on any jitter.)
    if (node.y > FIELD.groundY) {
      // Entering the canyon from a cliff, or leaving it into a cliff, below
      // ground level: the cliff faces block the way.
      if (node.px <= CANYON.left && node.x > CANYON.left && node.x < CANYON.right) node.x = CANYON.left - r;
      else if (node.px >= CANYON.right && node.x < CANYON.right && node.x > CANYON.left) node.x = CANYON.right + r;
      else if (node.px > CANYON.left && node.px < CANYON.right && node.x >= CANYON.right) node.x = CANYON.right - r;
      else if (node.px > CANYON.left && node.px < CANYON.right && node.x <= CANYON.left) node.x = CANYON.left + r;
    }
    const gy = groundHeight(node.x);
    if (node.y + r > gy) {
      const vy = node.y - node.py;
      node.y = gy - r;
      // Bounce for bouncy balls, thud for the rest.
      node.py = node.y + vy * node.bounce;
      // Friction: rolling balls keep most of their speed, beams' nodes lose more.
      const keep = node.kind === 'ball' ? 0.985 : 0.9;
      node.px = node.x - (node.x - node.px) * keep;
      if (Math.abs(vy) > 3 && node.kind === 'ball') {
        state.effects.push({ type: 'dust', x: node.x, y: gy, n: 1 });
      }
    }
    // Side walls and the ceiling.
    if (node.x - r < 0) {
      node.x = r;
      node.px = node.x + (node.x - node.px) * node.bounce;
    } else if (node.x + r > FIELD.width) {
      node.x = FIELD.width - r;
      node.px = node.x + (node.x - node.px) * node.bounce;
    }
    if (node.y - r < 0) {
      node.y = r;
      node.py = node.y + (node.y - node.py) * node.bounce;
    }
  }

  function collideBalls() {
    for (let i = 0; i < nodes.length; i += 1) {
      const a = nodes[i];
      if (a.dead || a.kind !== 'ball') continue;
      for (let j = i + 1; j < nodes.length; j += 1) {
        const b = nodes[j];
        if (b.dead || b.kind !== 'ball') continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = a.radius + b.radius;
        const dist2 = dx * dx + dy * dy;
        if (dist2 >= min * min || dist2 === 0) continue;
        const dist = Math.sqrt(dist2);
        const push = (min - dist) / dist;
        const ima = invMass(a);
        const imb = invMass(b);
        const sum = ima + imb;
        if (sum === 0) continue;
        // Move both the position and the previous position, so the push becomes a
        // velocity change: a ball climbing a beam's end keeps its momentum instead
        // of being shoved back every step.
        const pax = (dx * push * ima) / sum;
        const pay = (dy * push * ima) / sum;
        const pbx = (dx * push * imb) / sum;
        const pby = (dy * push * imb) / sum;
        a.x -= pax;
        a.y -= pay;
        a.px -= pax;
        a.py -= pay;
        b.x += pbx;
        b.y += pby;
        b.px += pbx;
        b.py += pby;
      }
    }
  }

  function collideBallBeam() {
    for (const ball of nodes) {
      if (ball.dead || ball.kind !== 'ball') continue;
      for (const beam of beams) {
        if (beam.broken) continue;
        // A cart wheel never collides with its own chassis beams.
        if (beam.cart && ball.motor) continue;
        const { a, b } = beam;
        if (a.dead || b.dead) continue;
        // A cart wheel rolls on decks, not on bracing: it ignores beams
        // steeper than ~25 degrees, so it cannot wedge in an X-brace vertex.
        // Player-dropped balls still collide with every beam.
        if (ball.motor && Math.abs(b.y - a.y) > Math.abs(b.x - a.x) * 0.47) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len2 = dx * dx + dy * dy;
        if (len2 === 0) continue;
        let t = ((ball.x - a.x) * dx + (ball.y - a.y) * dy) / len2;
        t = Math.max(0, Math.min(1, t));
        const cx = a.x + dx * t;
        const cy = a.y + dy * t;
        const nx = ball.x - cx;
        const ny = ball.y - cy;
        const dist = Math.hypot(nx, ny);
        const min = ball.radius + 3;
        if (dist >= min || dist === 0) continue;
        // One-sided: a ball clearly below a beam passes under it (so a cart
        // wheel can ride up a diagonal and over an X-brace instead of wedging
        // between the diagonal and the chord above it). A ball just below the
        // line still gets pushed back up, so fast balls cannot tunnel through.
        if (ny > 4) continue;
        const push = (min - dist) / dist;
        const pushX = nx * push;
        const pushY = ny * push;
        ball.x += pushX;
        ball.y += pushY;
        ball.px += pushX;
        ball.py += pushY;
      }
    }
  }

  function checkBreaks() {
    let events = 0;
    for (const beam of beams) {
      if (beam.broken) continue;
      const dist = Math.hypot(beam.b.x - beam.a.x, beam.b.y - beam.a.y);
      const strain = Math.abs(dist - beam.rest) / beam.rest;
      beam.strain = strain;
      if (strain > beam.breakStrain) {
        beam.broken = true;
        events |= EVENT_SNAP;
        state.effects.push({ type: 'snap', x: (beam.a.x + beam.b.x) / 2, y: (beam.a.y + beam.b.y) / 2 });
        state.shake = Math.min(10, state.shake + 3);
      }
    }
    return events;
  }

  function updateTarget() {
    // The star hangs on its perch until something knocks it loose; once it falls below
    // the perch line it counts as popped.
    if (state.target.fallen) return;
    let pushed = false;
    for (const node of nodes) {
      if (node.dead || node.kind !== 'ball') continue;
      if (Math.hypot(node.x - state.target.x, node.y - state.target.y) < node.radius + 14) {
        pushed = true;
        break;
      }
    }
    if (pushed) {
      state.target.fallen = true;
      state.target.y = FIELD.groundY - 14;
      state.effects.push({ type: 'pop', x: state.target.x, y: state.target.y });
    }
  }

  function updateCart() {
    const cart = state.cart;
    if (!cart || !cart.alive) return;
    const wheels = cart.wheels.filter((w) => !w.dead);
    if (wheels.length === 0) {
      cart.alive = false;
      state.cartTimer = 3;
      return;
    }
    // Stuck assist: a wheel wedged in a beam pocket (for example an X-brace
    // vertex) gets a little hop after 1.5 s of no progress, so the cart can
    // climb over a crossing instead of sitting there forever.
    const speed = wheels.reduce((sum, w) => sum + Math.abs(w.x - w.px), 0) / wheels.length;
    if (speed < 0.08) {
      cart.stuckTimer = (cart.stuckTimer ?? 0) + STEP;
      if (cart.stuckTimer > 1.5) {
        for (const wheel of wheels) {
          wheel.py -= 5;
          wheel.px -= 3;
        }
        cart.stuckTimer = 0;
      }
    } else {
      cart.stuckTimer = 0;
    }
    const cx = wheels.reduce((sum, w) => sum + w.x, 0) / wheels.length;
    const cy = wheels.reduce((sum, w) => sum + w.y, 0) / wheels.length;
    if (!cart.crossed && cx > CANYON.right + 30 && cy < FIELD.groundY + 20) {
      cart.crossed = true;
      cart.crossTimer = 0;
    }
    if (cart.crossed) {
      // The cart must stay up on the right cliff for 5 s to bank the crossing.
      if (cy > FIELD.groundY - 24 && cy < FIELD.groundY + 40 && cx > CANYON.right) {
        cart.crossTimer += STEP;
      }
    }
    // A cart that fell into the canyon respawns after a while.
    if (cy > CANYON.floorY - 20) {
      cart.alive = false;
      state.cartTimer = 3;
    }
  }

  function step() {
    let events = 0;
    state.elapsed += STEP;
    state.wind = state.windOn ? Math.sin(state.elapsed * 0.45) * 140 : 0;
    if (state.cartTimer > 0) {
      state.cartTimer -= STEP;
      if (state.cartTimer <= 0) spawnCart();
    }
    integrate();
    for (let i = 0; i < ITERATIONS; i += 1) {
      solveBeams();
      collideBalls();
      collideBallBeam();
      for (const node of nodes) {
        if (!node.dead && !node.pinned) collideGround(node);
      }
    }
    events |= checkBreaks();
    updateTarget();
    updateCart();
    // Prune dead nodes/beams so the arrays stay small; beams referencing them break.
    if (nodes.some((n) => n.dead)) {
      for (let i = nodes.length - 1; i >= 0; i -= 1) {
        if (nodes[i].dead) nodes.splice(i, 1);
      }
      for (const beam of beams) {
        if (!beam.broken && (beam.a.dead || beam.b.dead)) beam.broken = true;
      }
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - 0.5);
    return events;
  }

  function reset() {
    nodes.length = 0;
    beams.length = 0;
    state.score = 0;
    state.elapsed = 0;
    state.wind = 0;
    state.shake = 0;
    state.effects.length = 0;
    state.cart = null;
    state.cartTimer = 0;
    state.target.fallen = false;
    state.target.x = state.target.homeX;
    state.target.y = state.target.homeY;
    state.bestHeight = 0;
    state.bestSpan = 0;
  }

  reset();
  spawnCart();
  return {
    state, step, reset, clearAll, despawnCart,
    addNode, addBeam, addBall, addBalloon, addBox,
    nearestNode, removeAt, blast, spawnCart,
  };
}
