// The three challenges and the score. Each challenge watches the world and reports a
// progress fraction (0–1) plus whether it is done; completing one banks points and fires
// confetti once. Score = tower height + bridge span + standing time, in points.
import { CANYON, FIELD, PX_PER_M, TOWER_LINE_Y } from './config.js';

export const CHALLENGE_BRIDGE = 'bridge';
export const CHALLENGE_TOWER = 'tower';
export const CHALLENGE_TARGET = 'target';

const HOLD_SECONDS = 5;

export function createChallenges(world) {
  const challenges = [
    { id: CHALLENGE_BRIDGE, title: 'Bridge the Gap', detail: 'Span the canyon, hold the cart 5 s', done: false, progress: 0, points: 300 },
    { id: CHALLENGE_TOWER, title: 'Tower High', detail: 'Top node above the 10 m line, hold 5 s', done: false, progress: 0, points: 250 },
    { id: CHALLENGE_TARGET, title: 'Pop the Target', detail: 'Knock the star off its perch', done: false, progress: 0, points: 200 },
  ];
  let towerHold = 0;
  let onComplete = null;

  function bridgeSpan() {
    // The longest chain of beams whose ends both sit over the canyon.
    let span = 0;
    for (const beam of world.state.beams) {
      if (beam.broken) continue;
      const a = beam.a;
      const b = beam.b;
      const lo = Math.min(a.x, b.x);
      const hi = Math.max(a.x, b.x);
      if (hi > CANYON.left && lo < CANYON.right) span = Math.max(span, Math.min(hi, CANYON.right) - Math.max(lo, CANYON.left));
    }
    return span;
  }

  function towerTop() {
    let top = FIELD.groundY;
    for (const node of world.state.nodes) {
      if (node.dead || node.kind === 'ball') continue;
      if (node.x > 0 && node.x < CANYON.left) top = Math.min(top, node.y);
    }
    return top;
  }

  /** Advance the challenges one step; returns the ids completed by this step. */
  function update(dt) {
    const finished = [];
    const state = world.state;

    // Bridge: span fraction + the cart's crossing timer once the span is complete.
    const bridge = challenges[0];
    if (!bridge.done) {
      const span = bridgeSpan();
      state.bestSpan = Math.max(state.bestSpan, span);
      const cart = state.cart;
      const cartReady = cart && cart.alive && cart.crossed;
      const spanFrac = Math.min(1, span / (CANYON.right - CANYON.left));
      const holdFrac = cartReady ? Math.min(1, cart.crossTimer / HOLD_SECONDS) : 0;
      bridge.progress = Math.min(1, spanFrac * 0.6 + holdFrac * 0.4);
      if (spanFrac >= 0.95 && holdFrac >= 1) {
        bridge.done = true;
        finished.push(bridge.id);
      }
    }

    // Tower: the top node on the left cliff must pass the 10 m line and stay there.
    const tower = challenges[1];
    if (!tower.done) {
      const top = towerTop();
      const heightM = Math.max(0, (FIELD.groundY - top) / PX_PER_M);
      state.bestHeight = Math.max(state.bestHeight, heightM);
      if (top <= TOWER_LINE_Y) {
        towerHold += dt;
        tower.progress = Math.min(1, 0.6 + (towerHold / HOLD_SECONDS) * 0.4);
        if (towerHold >= HOLD_SECONDS) {
          tower.done = true;
          finished.push(tower.id);
        }
      } else {
        towerHold = 0;
        tower.progress = Math.min(0.6, heightM / 10 * 0.6);
      }
    }

    // Target: knocked off its perch.
    const target = challenges[2];
    if (!target.done && state.target.fallen) {
      target.done = true;
      target.progress = 1;
      finished.push(target.id);
    }

    if (finished.length > 0) {
      for (const id of finished) {
        const challenge = challenges.find((c) => c.id === id);
        state.score += challenge.points;
      }
      if (onComplete) onComplete(finished);
    }
    return finished;
  }

  function reset() {
    for (const challenge of challenges) {
      challenge.done = false;
      challenge.progress = 0;
    }
    towerHold = 0;
  }

  return {
    challenges,
    update,
    reset,
    onComplete(handler) { onComplete = handler; },
  };
}
