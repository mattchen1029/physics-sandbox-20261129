// The screenshot scenes behind ?shot=cover|build|collapse|flight. Each one builds the
// scene with the real tools (nodes, beams, balls), then plays the real rules forward for
// a fixed number of steps, so the frame is what a short game really looks like and the
// same seed always gives the same frame. No wall clock, no unseeded randomness.
import { CANYON, FIELD, STEP } from './config.js';
import { SCREEN_PLAY } from './render.js';

/** A steel bridge across the canyon: pinned ends, a beam chain with diagonal braces. */
function buildBridge(world) {
  const y = FIELD.groundY;
  const xs = [470, 525, 580, 635, 690, 745, 800];
  const nodes = xs.map((x, i) => world.addNode(x, y - 2, { pinned: i === 0 || i === xs.length - 1, material: 'steel' }));
  for (let i = 0; i < nodes.length - 1; i += 1) world.addBeam(nodes[i], nodes[i + 1], 'steel');
  // A second chord above, X-braced, so the truss stays stiff instead of
  // sagging into a catenary. (Cart wheels ignore steep bracing, so the cart
  // still rolls across it.)
  const top = xs.map((x, i) => world.addNode(x, y - 34, { material: 'steel' }));
  for (let i = 0; i < top.length - 1; i += 1) world.addBeam(top[i], top[i + 1], 'steel');
  for (let i = 0; i < nodes.length - 1; i += 1) {
    world.addBeam(nodes[i], top[i + 1], 'steel');
    world.addBeam(top[i], nodes[i + 1], 'steel');
  }
  return nodes;
}

/** A lattice tower on the left cliff, tall enough to pass the 10 m line. */
function buildTower(world) {
  const levels = [400, 350, 300, 250, 200, 150, 100];
  const left = [];
  const right = [];
  for (let i = 0; i < levels.length; i += 1) {
    const y = levels[i];
    const a = world.addNode(200, y, { pinned: i === 0, material: 'wood' });
    const b = world.addNode(262, y, { pinned: i === 0, material: 'wood' });
    left.push(a);
    right.push(b);
    if (i > 0) {
      world.addBeam(left[i - 1], a, 'wood');
      world.addBeam(right[i - 1], b, 'wood');
      world.addBeam(a, b, 'wood');
      world.addBeam(left[i - 1], b, 'wood');
      world.addBeam(right[i - 1], a, 'wood');
    }
  }
  return { left, right };
}

/** Run the world forward `steps` fixed steps. */
function play(world, steps) {
  for (let i = 0; i < steps; i += 1) world.step();
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best
 * score to show. `tools` is used to pick the active tool and the ghost preview.
 */
export function stageShot(name, world, tools) {
  world.clearAll();
  tools.setTool('beam');
  if (name === 'build') {
    world.despawnCart();
    buildTower(world);
    // A half-built second tower, mid-drag: the ghost beam is the player's next move.
    const a = world.addNode(330, 400, { pinned: true, material: 'wood' });
    const b = world.addNode(392, 400, { pinned: true, material: 'wood' });
    const c = world.addNode(330, 350, { material: 'wood' });
    const d = world.addNode(392, 350, { material: 'wood' });
    world.addBeam(a, b, 'wood');
    world.addBeam(a, c, 'wood');
    world.addBeam(b, d, 'wood');
    world.addBeam(c, d, 'wood');
    world.addBeam(a, d, 'wood');
    play(world, 150);
    tools.ghost = { type: 'beam', x0: 361, y0: 350, x1: 420, y1: 310 };
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'collapse') {
    world.despawnCart();
    buildTower(world);
    play(world, 150);
    // Off-centre blast at the left foot: the tower tips right as it falls.
    world.blast(205, 390);
    play(world, 28);
    tools.setTool('blast');
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'flight') {
    world.despawnCart();
    // A ramp on the left cliff and a cart launched off it, mid-flight over the canyon,
    // with a ball arcing toward the star target.
    const rampA = world.addNode(380, 400, { pinned: true, material: 'steel' });
    const rampB = world.addNode(470, 310, { material: 'steel' });
    world.addBeam(rampA, rampB, 'steel');
    const cart = world.spawnCart();
    if (cart) {
      const parts = [...cart.wheels, ...cart.body];
      const spots = [[400, 310], [444, 310], [406, 292], [438, 292]];
      parts.forEach((node, i) => {
        const [x, y] = spots[i];
        node.x = x;
        node.y = y;
        node.px = x - 6;
        node.py = y + 3;
      });
    }
    const ball = world.addBall(520, 210, 'rubber');
    if (ball) {
      ball.px = ball.x - 5;
      ball.py = ball.y + 2;
    }
    world.addBalloon(980, 320);
    play(world, 20);
    tools.setTool('grab');
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // cover (default): bridge with the cart crossing, a tall tower, bouncing balls,
  // a rising balloon, toolbar on top, challenge panel on the right. The cart
  // starts at its spawn on the left cliff and drives onto the bridge itself.
  buildBridge(world);
  buildTower(world);
  const ballA = world.addBall(300, 150, 'rubber');
  if (ballA) {
    ballA.px = ballA.x - 2;
    ballA.py = ballA.y;
  }
  const ballB = world.addBall(920, 120, 'iron');
  if (ballB) {
    ballB.px = ballB.x - 1;
    ballB.py = ballB.y;
  }
  world.addBalloon(960, 340);
  world.addBall(150, 200, 'rubber');
  play(world, 200);
  return { screen: SCREEN_PLAY, best: 0 };
}
