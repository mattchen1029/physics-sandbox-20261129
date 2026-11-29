// The eight toolbar tools: what each pointer gesture does to the world, plus the ghost
// preview the renderer draws before a drag is released. Placement snaps to the 10 px
// grid unless Shift is held for free placement.
import { BALLS, MATERIALS, SNAP_RADIUS } from './config.js';
import { EVENT_PLACE } from './physics.js';

const BALL_KINDS = ['rubber', 'iron', 'balloon'];
const MATERIALS_LIST = ['wood', 'steel'];

export function createTools(world) {
  let tool = 'beam';
  let material = 'wood';
  let ballKind = 'rubber';
  let drag = null; // {start, startNode, current}
  let grabNode = null;
  let ghost = null;

  function setTool(id) {
    tool = id;
    drag = null;
    grabNode = null;
    ghost = null;
  }

  function cycleMaterial() {
    const index = MATERIALS_LIST.indexOf(material);
    material = MATERIALS_LIST[(index + 1) % MATERIALS_LIST.length];
    return material;
  }

  function cycleBall() {
    const index = BALL_KINDS.indexOf(ballKind);
    ballKind = BALL_KINDS[(index + 1) % BALL_KINDS.length];
    return ballKind;
  }

  function pointerDown(pos, snap) {
    const p = snap(pos);
    if (tool === 'beam' || tool === 'rope') {
      const startNode = world.nearestNode(p.x, p.y, SNAP_RADIUS) ?? world.addNode(p.x, p.y, { material: tool === 'rope' ? 'rope' : material });
      if (!startNode) return 0;
      drag = { start: startNode, current: p };
      ghost = { type: tool, x0: startNode.x, y0: startNode.y, x1: p.x, y1: p.y };
      return 0;
    }
    if (tool === 'ball') {
      const ball = world.addBall(p.x, p.y, ballKind);
      if (ball) {
        world.state.effects.push({ type: 'place', x: p.x, y: p.y });
        return EVENT_PLACE;
      }
      return 0;
    }
    if (tool === 'box') {
      drag = { start: p, current: p };
      ghost = { type: 'box', x0: p.x, y0: p.y, x1: p.x, y1: p.y };
      return 0;
    }
    if (tool === 'pin') {
      const node = world.nearestNode(p.x, p.y, SNAP_RADIUS);
      if (node && node.kind !== 'ball') {
        node.pinned = !node.pinned;
        node.px = node.x;
        node.py = node.y;
        return EVENT_PLACE;
      }
      return 0;
    }
    if (tool === 'grab') {
      grabNode = world.nearestNode(p.x, p.y, 34);
      return 0;
    }
    if (tool === 'eraser') {
      const removed = world.removeAt(p.x, p.y, 22);
      return removed > 0 ? EVENT_PLACE : 0;
    }
    if (tool === 'blast') {
      world.blast(p.x, p.y);
      return EVENT_PLACE;
    }
    return 0;
  }

  function pointerMove(pos, snap) {
    const p = snap(pos);
    if (drag) {
      drag.current = p;
      if (ghost && ghost.type !== 'box') {
        ghost.x1 = p.x;
        ghost.y1 = p.y;
      } else if (ghost) {
        ghost.x1 = p.x;
        ghost.y1 = p.y;
      }
    }
    if (grabNode && !grabNode.dead && !grabNode.pinned) {
      grabNode.px = grabNode.x;
      grabNode.py = grabNode.y;
      grabNode.x += (p.x - grabNode.x) * 0.45;
      grabNode.y += (p.y - grabNode.y) * 0.45;
    }
    if (tool === 'eraser' && pos.down) {
      world.removeAt(p.x, p.y, 22);
    }
  }

  function pointerUp(pos, snap) {
    const p = snap(pos);
    if (tool === 'beam' || tool === 'rope') {
      if (!drag) return 0;
      const mat = tool === 'rope' ? 'rope' : material;
      const endNode = world.nearestNode(p.x, p.y, SNAP_RADIUS) ?? world.addNode(p.x, p.y, { material: mat });
      const placed = endNode && world.addBeam(drag.start, endNode, mat);
      drag = null;
      ghost = null;
      if (placed) {
        world.state.effects.push({ type: 'place', x: p.x, y: p.y });
        return EVENT_PLACE;
      }
      return 0;
    }
    if (tool === 'box') {
      if (!drag) return 0;
      const placed = world.addBox(drag.start.x, drag.start.y, p.x, p.y, material);
      drag = null;
      ghost = null;
      return placed ? EVENT_PLACE : 0;
    }
    grabNode = null;
    drag = null;
    ghost = null;
    return 0;
  }

  return {
    get tool() { return tool; },
    get material() { return material; },
    get ballKind() { return ballKind; },
    get ghost() { return ghost; },
    set ghost(value) { ghost = value; },
    setTool,
    cycleMaterial,
    cycleBall,
    pointerDown,
    pointerMove,
    pointerUp,
    materialName() { return MATERIALS[material].name; },
    ballName() { return BALLS[ballKind].name; },
  };
}
