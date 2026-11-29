// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and help.
//
// ?seed=N fixes the world. ?shot=cover|build|collapse|flight (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, STEP, TOOLS } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './physics.js';
import {
  ACTION_BALL, ACTION_CART, ACTION_CLEAR, ACTION_CONFIRM, ACTION_GRID,
  ACTION_HELP, ACTION_MATERIAL, ACTION_PAUSE, ACTION_WIND, createInput,
} from './input.js';
import { createTools } from './tools.js';
import { createChallenges } from './challenges.js';
import { createParticles } from './particles.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_HELP, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 7;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const toolbar = document.getElementById('toolbar');
const world = createWorld(createRandom(seed));
const particles = createParticles(createRandom(seed + 101));
const audio = createAudio();
const tools = createTools(world);
const challenges = createChallenges(world);
const renderer = createRenderer(canvas);

window.__errors = [];
window.addEventListener('error', (event) => {
  window.__errors.push(String(event.message));
});

const TOOL_HINTS = {
  beam: 'Beam: drag node to node · M wood/steel · Shift free place',
  ball: 'Ball: click to drop · B cycles rubber / iron / balloon',
  box: 'Box: drag to size a plank box · M wood/steel',
  rope: 'Rope: drag node to node — holds only in tension',
  pin: 'Pin: click a node to anchor or release it',
  grab: 'Grab: drag parts around with a spring',
  eraser: 'Eraser: click or drag to remove parts',
  blast: 'Blast: click to explode — breaks beams, pops balloons',
};

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

// ---- Toolbar (DOM, above the canvas) ----
const toolButtons = new Map();
function buildToolbar() {
  toolbar.innerHTML = '';
  const title = document.createElement('span');
  title.className = 'tb-title';
  title.textContent = 'TUMBLEWORKS';
  toolbar.appendChild(title);
  for (const def of TOOLS) {
    const button = document.createElement('button');
    button.className = 'tb-tool';
    button.dataset.tool = def.id;
    button.innerHTML = `<b>${def.key}</b> ${def.label}`;
    button.title = def.hint;
    button.addEventListener('click', () => {
      audio.unlock();
      tools.setTool(def.id);
      refreshToolbar();
    });
    toolbar.appendChild(button);
    toolButtons.set(def.id, button);
  }
  const material = document.createElement('button');
  material.className = 'tb-meta';
  material.id = 'tb-material';
  material.addEventListener('click', () => {
    tools.cycleMaterial();
    refreshToolbar();
  });
  toolbar.appendChild(material);
  const ball = document.createElement('button');
  ball.className = 'tb-meta';
  ball.id = 'tb-ball';
  ball.addEventListener('click', () => {
    tools.cycleBall();
    refreshToolbar();
  });
  toolbar.appendChild(ball);
  const wind = document.createElement('button');
  wind.className = 'tb-meta';
  wind.id = 'tb-wind';
  wind.addEventListener('click', () => {
    world.state.windOn = !world.state.windOn;
    refreshToolbar();
  });
  toolbar.appendChild(wind);
  const sound = document.createElement('button');
  sound.className = 'tb-meta';
  sound.id = 'tb-sound';
  sound.addEventListener('click', () => {
    audio.unlock();
    audio.toggleMute();
    refreshToolbar();
  });
  toolbar.appendChild(sound);
  const clear = document.createElement('button');
  clear.className = 'tb-meta';
  clear.textContent = 'Clear';
  clear.addEventListener('click', () => {
    world.clearAll();
    challenges.reset();
  });
  toolbar.appendChild(clear);
  const help = document.createElement('button');
  help.className = 'tb-meta';
  help.textContent = '? Help';
  help.addEventListener('click', () => {
    helpRequested = true;
  });
  toolbar.appendChild(help);
}

function refreshToolbar() {
  for (const [id, button] of toolButtons) {
    button.classList.toggle('active', tools.tool === id);
  }
  const material = document.getElementById('tb-material');
  if (material) material.textContent = `Material: ${tools.materialName()}`;
  const ball = document.getElementById('tb-ball');
  if (ball) ball.textContent = `Ball: ${tools.ballName()}`;
  const wind = document.getElementById('tb-wind');
  if (wind) {
    wind.textContent = world.state.windOn ? 'Wind: on' : 'Wind: off';
    wind.classList.toggle('active', world.state.windOn);
  }
  const sound = document.getElementById('tb-sound');
  if (sound) sound.textContent = audio.isMuted() ? 'Sound: off' : 'Sound: on';
}

let helpRequested = false;

function drainEffects() {
  for (const effect of world.state.effects) {
    if (effect.type === 'snap') {
      particles.burst(effect.x, effect.y, 10, '#b07a3e', 120);
      audio.snap();
    } else if (effect.type === 'pop') {
      particles.burst(effect.x, effect.y, 14, '#f2c94c', 160);
      audio.pop();
    } else if (effect.type === 'place') {
      audio.place();
    } else if (effect.type === 'dust') {
      particles.dust(effect.x, effect.y, effect.n ?? 2);
    } else if (effect.type === 'blast') {
      particles.burst(effect.x, effect.y, 26, '#e08a4e', 260);
      audio.blast();
    }
  }
  world.state.effects.length = 0;
}

function runShot(name) {
  const scene = stageShot(name, world, tools);
  refreshToolbar();
  drainEffects();
  particles.step(STEP);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, {
      score: world.state.score,
      best: scene.best,
      challenges: challenges.challenges,
      ghost: tools.ghost,
      windOn: world.state.windOn,
      grid: true,
      toolHint: TOOL_HINTS[tools.tool],
    }, particles);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else {
      if (window.__errors.length > 0) document.title = `ERRORS: ${window.__errors.join(' | ')}`;
      window.__shotReady = true;
    }
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (index) => {
    tools.setTool(TOOLS[index].id);
    refreshToolbar();
  });
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let pointerWasDown = false;

  challenges.onComplete((finished) => {
    audio.win();
    particles.confetti(640, 200);
    const challenge = challenges.challenges.find((c) => c.id === finished[0]);
    if (challenge) particles.floatText(640, 160, `+${challenge.points} ${challenge.title}!`);
  });

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    screen = SCREEN_PLAY;
    announce('Playing. Build with beams, balls and rope.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && screen === SCREEN_TITLE) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (actions & ACTION_CLEAR) {
      world.clearAll();
      challenges.reset();
    }
    if (actions & ACTION_GRID) gridOn = !gridOn;
    if (actions & ACTION_HELP || helpRequested) {
      helpRequested = false;
      screen = screen === SCREEN_HELP ? SCREEN_PLAY : SCREEN_HELP;
    }
    if (actions & ACTION_CART) world.spawnCart();
    if (actions & ACTION_WIND) {
      world.state.windOn = !world.state.windOn;
      refreshToolbar();
    }
    if (actions & ACTION_MATERIAL) {
      tools.cycleMaterial();
      refreshToolbar();
    }
    if (actions & ACTION_BALL) {
      tools.cycleBall();
      refreshToolbar();
    }
  }

  let gridOn = true;

  function step() {
    world.step(STEP);
    challenges.update(STEP);
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    drainEffects();
    particles.step(STEP);
  }

  function handlePointer() {
    const pointer = input.pointer;
    if (pointer.down && !pointerWasDown) {
      audio.unlock();
      tools.pointerDown(pointer, input.snap);
      refreshToolbar();
    } else if (pointer.down && pointerWasDown) {
      tools.pointerMove(pointer, input.snap);
    } else if (!pointer.down && pointerWasDown) {
      tools.pointerUp(pointer, input.snap);
      refreshToolbar();
    }
    pointerWasDown = pointer.down;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    handlePointer();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
      }
    } else if (screen === SCREEN_TITLE) {
      // The title screen's backdrop simmers: the world idles behind the panel.
      while (accumulator >= STEP) {
        world.step(STEP);
        accumulator -= STEP;
      }
      drainEffects();
      particles.step(STEP);
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, {
      score: world.state.score,
      best,
      challenges: challenges.challenges,
      ghost: tools.ghost,
      windOn: world.state.windOn,
      grid: gridOn,
      toolHint: TOOL_HINTS[tools.tool],
    }, particles);
  }

  buildToolbar();
  refreshToolbar();
  announce('Tumbleworks. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) {
  buildToolbar();
  runShot(shot);
} else {
  runGame();
}
