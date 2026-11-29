// Drawing only: the world's state and the current screen in, pixels out. The 1280x480
// playfield is scaled to fit the window and centred. Dusk sky, parallax hills, wooden
// cliffs, a blueprint grid, strain-glowing beams, dust and confetti. No randomness here:
// the screen shake is a deterministic function of the world's elapsed time, so staged
// screenshots are byte-repeatable.
import { BALLS, CANYON, FIELD, FONT, MATERIALS, PALETTE, TOWER_LINE_Y } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_HELP = 'help';

const PANEL = { x: 1030, y: 64, width: 234, height: 230 };

function lerpColor(c1, c2, t) {
  const a = [parseInt(c1.slice(1, 3), 16), parseInt(c1.slice(3, 5), 16), parseInt(c1.slice(5, 7), 16)];
  const b = [parseInt(c2.slice(1, 3), 16), parseInt(c2.slice(3, 5), 16), parseInt(c2.slice(5, 7), 16)];
  const mix = a.map((v, i) => Math.round(v + (b[i] - v) * t));
  return `rgb(${mix[0]},${mix[1]},${mix[2]})`;
}

function strainColor(material, strainFrac) {
  const base = MATERIALS[material].color;
  if (strainFrac < 0.45) return base;
  if (strainFrac < 0.75) return lerpColor(base, '#f2c94c', (strainFrac - 0.45) / 0.3);
  return lerpColor('#f2c94c', '#e5534b', Math.min(1, (strainFrac - 0.75) / 0.25));
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align = 'left', baseline = 'alphabetic') {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = baseline;
    context.fillText(value, x, y);
  }

  function drawSky() {
    const grad = context.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(0.55, PALETTE.skyMid);
    grad.addColorStop(1, PALETTE.skyLow);
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Low sun.
    context.fillStyle = 'rgba(255,214,140,0.9)';
    context.beginPath();
    context.arc(1030, 120, 34, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255,214,140,0.25)';
    context.beginPath();
    context.arc(1030, 120, 52, 0, Math.PI * 2);
    context.fill();
    // Parallax hills.
    context.fillStyle = PALETTE.hillFar;
    context.beginPath();
    context.moveTo(0, 400);
    context.quadraticCurveTo(220, 300, 480, 380);
    context.quadraticCurveTo(760, 450, 1040, 360);
    context.quadraticCurveTo(1180, 330, 1280, 380);
    context.lineTo(1280, 400);
    context.lineTo(0, 400);
    context.fill();
    context.fillStyle = PALETTE.hillNear;
    context.beginPath();
    context.moveTo(0, 400);
    context.quadraticCurveTo(300, 340, 640, 392);
    context.quadraticCurveTo(980, 430, 1280, 372);
    context.lineTo(1280, 400);
    context.lineTo(0, 400);
    context.fill();
  }

  function drawGrid(show) {
    if (!show) return;
    context.strokeStyle = PALETTE.grid;
    context.lineWidth = 1;
    context.beginPath();
    for (let x = 0; x <= FIELD.width; x += 40) {
      context.moveTo(x, 56);
      context.lineTo(x, FIELD.height);
    }
    for (let y = 56; y <= FIELD.height; y += 40) {
      context.moveTo(0, y);
      context.lineTo(FIELD.width, y);
    }
    context.stroke();
  }

  function drawGround() {
    // Left cliff.
    context.fillStyle = PALETTE.cliff;
    context.fillRect(0, FIELD.groundY, CANYON.left, FIELD.height - FIELD.groundY);
    // Right cliff.
    context.fillRect(CANYON.right, FIELD.groundY, FIELD.width - CANYON.right, FIELD.height - FIELD.groundY);
    // Canyon floor.
    context.fillStyle = PALETTE.ground;
    context.fillRect(CANYON.left, CANYON.floorY - 6, CANYON.right - CANYON.left, 6);
    // Cliff faces: darker inner walls.
    context.fillStyle = PALETTE.cliffDark;
    context.fillRect(CANYON.left - 4, FIELD.groundY, 4, FIELD.height - FIELD.groundY);
    context.fillRect(CANYON.right, FIELD.groundY, 4, FIELD.height - FIELD.groundY);
    // Grass tops.
    context.fillStyle = PALETTE.grass;
    context.fillRect(0, FIELD.groundY - 6, CANYON.left, 8);
    context.fillRect(CANYON.right, FIELD.groundY - 6, FIELD.width - CANYON.right, 8);
    context.fillStyle = PALETTE.grassDark;
    for (let x = 8; x < CANYON.left; x += 26) context.fillRect(x, FIELD.groundY - 10, 4, 5);
    for (let x = CANYON.right + 8; x < FIELD.width; x += 26) context.fillRect(x, FIELD.groundY - 10, 4, 5);
    // 10 m line over the left cliff.
    context.strokeStyle = 'rgba(242,201,76,0.7)';
    context.setLineDash([8, 6]);
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(140, TOWER_LINE_Y);
    context.lineTo(CANYON.left - 20, TOWER_LINE_Y);
    context.stroke();
    context.setLineDash([]);
    text('10 m', CANYON.left - 24, TOWER_LINE_Y - 8, 15, PALETTE.accent, 'right');
  }

  function drawBeams(state) {
    for (const beam of state.beams) {
      if (beam.broken) continue;
      const { a, b } = beam;
      if (a.dead || b.dead) continue;
      const mat = MATERIALS[beam.material];
      const frac = Math.min(1, beam.strain / beam.breakStrain);
      const color = strainColor(beam.material, frac);
      context.strokeStyle = color;
      context.lineWidth = mat.width;
      context.lineCap = 'round';
      if (frac > 0.6) {
        context.shadowColor = '#e5534b';
        context.shadowBlur = 12 * frac;
      }
      context.beginPath();
      if (beam.material === 'rope') {
        // Sagging rope: a shallow curve below the straight line.
        const sag = Math.max(0, beam.rest - Math.hypot(b.x - a.x, b.y - a.y)) * 0.4 + 4;
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2 + sag;
        context.moveTo(a.x, a.y);
        context.quadraticCurveTo(mx, my, b.x, b.y);
      } else {
        context.moveTo(a.x, a.y);
        context.lineTo(b.x, b.y);
      }
      context.stroke();
      context.shadowBlur = 0;
      // Wood grain / steel hatching: a darker line down the middle.
      if (beam.material !== 'rope') {
        context.strokeStyle = mat.dark;
        context.lineWidth = 1.5;
        context.beginPath();
        context.moveTo(a.x, a.y);
        context.lineTo(b.x, b.y);
        context.stroke();
      }
    }
  }

  function drawNodes(state) {
    for (const node of state.nodes) {
      if (node.dead || node.kind === 'ball') continue;
      context.fillStyle = node.pinned ? PALETTE.pinned : PALETTE.node;
      context.beginPath();
      context.arc(node.x, node.y, node.pinned ? 6 : 4, 0, Math.PI * 2);
      context.fill();
      if (node.pinned) {
        context.strokeStyle = '#8a6d1f';
        context.lineWidth = 2;
        context.beginPath();
        context.arc(node.x, node.y, 6, 0, Math.PI * 2);
        context.stroke();
      }
    }
  }

  function drawBalls(state) {
    for (const node of state.nodes) {
      if (node.dead || node.kind !== 'ball') continue;
      const def = BALLS[node.material] ?? BALLS.rubber;
      const r = node.radius;
      if (node.material === 'balloon') {
        // Balloon: a round body with a knot and a dangling string.
        const grad = context.createRadialGradient(node.x - r * 0.35, node.y - r * 0.4, r * 0.1, node.x, node.y, r);
        grad.addColorStop(0, '#ffe9a8');
        grad.addColorStop(1, def.color);
        context.fillStyle = grad;
        context.beginPath();
        context.ellipse(node.x, node.y, r * 0.92, r, 0, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = '#d8c690';
        context.lineWidth = 1.5;
        context.beginPath();
        context.moveTo(node.x, node.y + r);
        context.quadraticCurveTo(node.x + 4, node.y + r + 12, node.x - 2, node.y + r + 22);
        context.stroke();
        continue;
      }
      const grad = context.createRadialGradient(node.x - r * 0.35, node.y - r * 0.4, r * 0.1, node.x, node.y, r);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.25, def.color);
      grad.addColorStop(1, '#2a2f3a');
      context.fillStyle = grad;
      context.beginPath();
      context.arc(node.x, node.y, r, 0, Math.PI * 2);
      context.fill();
      // Soft shadow on the ground.
      const gy = node.x > CANYON.left && node.x < CANYON.right ? CANYON.floorY : FIELD.groundY;
      if (node.y < gy - r) {
        const h = Math.min(1, (gy - node.y) / 220);
        context.fillStyle = `rgba(0,0,0,${0.28 * (1 - h)})`;
        context.beginPath();
        context.ellipse(node.x, gy + 3, r * (1 - h * 0.4), 3.5, 0, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawCart(state) {
    const cart = state.cart;
    if (!cart || !cart.alive) return;
    const [a, b] = cart.body;
    if (a.dead || b.dead) return;
    context.strokeStyle = PALETTE.cart;
    context.lineWidth = 5;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(a.x, a.y);
    context.lineTo(b.x, b.y);
    context.stroke();
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    context.fillStyle = PALETTE.cart;
    context.fillRect(mx - 12, my - 16, 24, 12);
    // Little flag.
    context.strokeStyle = PALETTE.accent;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(mx + 10, my - 16);
    context.lineTo(mx + 10, my - 30);
    context.stroke();
    context.fillStyle = PALETTE.accent;
    context.beginPath();
    context.moveTo(mx + 10, my - 30);
    context.lineTo(mx + 24, my - 26);
    context.lineTo(mx + 10, my - 22);
    context.closePath();
    context.fill();
  }

  function drawTarget(state) {
    const t = state.target;
    if (!t.fallen) {
      // Perch: a small wooden bracket on the right cliff.
      context.strokeStyle = MATERIALS.wood.color;
      context.lineWidth = 5;
      context.lineCap = 'round';
      context.beginPath();
      context.moveTo(t.homeX - 26, t.homeY + 34);
      context.lineTo(t.homeX, t.homeY + 14);
      context.lineTo(t.homeX + 26, t.homeY + 34);
      context.stroke();
    }
    drawStar(t.x, t.y, 15, t.fallen ? 0.5 : 0);
  }

  function drawStar(x, y, r, rotation) {
    context.save();
    context.translate(x, y);
    context.rotate(rotation);
    context.fillStyle = PALETTE.star;
    context.shadowColor = PALETTE.star;
    context.shadowBlur = 10;
    context.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const angle = (i * Math.PI) / 5 - Math.PI / 2;
      const rad = i % 2 === 0 ? r : r * 0.45;
      const px = Math.cos(angle) * rad;
      const py = Math.sin(angle) * rad;
      if (i === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawParticles(particles) {
    for (const p of particles.particles) {
      context.globalAlpha = Math.max(0, p.life / p.maxLife);
      context.fillStyle = p.color;
      context.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    context.globalAlpha = 1;
    for (const t of particles.texts) {
      context.globalAlpha = Math.max(0, t.life / t.maxLife);
      text(t.value, t.x, t.y, 18, t.color, 'center');
    }
    context.globalAlpha = 1;
  }

  function drawGhost(ghost) {
    if (!ghost) return;
    context.strokeStyle = PALETTE.ghost;
    context.fillStyle = 'rgba(242,201,76,0.15)';
    context.lineWidth = 2;
    context.setLineDash([6, 4]);
    if (ghost.type === 'box') {
      const x = Math.min(ghost.x0, ghost.x1);
      const y = Math.min(ghost.y0, ghost.y1);
      context.strokeRect(x, y, Math.abs(ghost.x1 - ghost.x0), Math.abs(ghost.y1 - ghost.y0));
      context.fillRect(x, y, Math.abs(ghost.x1 - ghost.x0), Math.abs(ghost.y1 - ghost.y0));
    } else {
      context.beginPath();
      context.moveTo(ghost.x0, ghost.y0);
      context.lineTo(ghost.x1, ghost.y1);
      context.stroke();
      context.beginPath();
      context.arc(ghost.x1, ghost.y1, 5, 0, Math.PI * 2);
      context.stroke();
    }
    context.setLineDash([]);
  }

  function drawHud(ui) {
    text(`Score ${ui.score}`, 20, 88, 24, PALETTE.text, 'left');
    text(`Best ${ui.best}`, 20, 114, 16, PALETTE.muted, 'left');
    if (ui.windOn) text('Wind ~~~', 20, 140, 16, PALETTE.accent, 'left');
    text(ui.toolHint, 20, FIELD.height - 16, 15, PALETTE.muted, 'left');
  }

  function drawChallengePanel(ui) {
    const { x, y, width, height } = PANEL;
    context.fillStyle = PALETTE.panel;
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.beginPath();
    context.roundRect(x, y, width, height, 10);
    context.fill();
    context.stroke();
    text('Challenges', x + 14, y + 26, 17, PALETTE.text, 'left');
    let cy = y + 52;
    for (const challenge of ui.challenges) {
      text(challenge.done ? '✓ ' + challenge.title : challenge.title, x + 14, cy, 15, challenge.done ? PALETTE.ok : PALETTE.text, 'left');
      cy += 18;
      text(challenge.detail, x + 14, cy, 11, PALETTE.muted, 'left');
      cy += 12;
      context.fillStyle = '#2a3040';
      context.fillRect(x + 14, cy, width - 28, 6);
      context.fillStyle = challenge.done ? PALETTE.ok : PALETTE.accent;
      context.fillRect(x + 14, cy, (width - 28) * challenge.progress, 6);
      cy += 22;
    }
    text('Cart: send it over the bridge (R)', x + 14, cy + 2, 11, PALETTE.muted, 'left');
  }

  function drawPanel(title, lines, prompt) {
    const width = 560;
    const height = 120 + lines.length * 30;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(10,12,18,0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.beginPath();
    context.roundRect(x, y, width, height, 12);
    context.fill();
    context.stroke();
    text(title, FIELD.width / 2, y + 52, 40, PALETTE.text, 'center');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 92 + i * 30, 18, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 26, 18, PALETTE.accent, 'center');
  }

  /** Paint one frame. `ui` carries the HUD/challenge/toolbar state from main.js. */
  function draw(state, screen, ui, particles) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    // Deterministic screen shake: a function of elapsed time, never Math.random.
    const shake = state.shake;
    const shX = shake > 0 ? Math.sin(state.elapsed * 97) * shake * 0.5 : 0;
    const shY = shake > 0 ? Math.cos(state.elapsed * 113) * shake * 0.5 : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shX * view.scale, view.y + shY * view.scale);
    drawSky();
    drawGrid(ui.grid);
    drawGround();
    drawBeams(state);
    drawNodes(state);
    drawBalls(state);
    drawCart(state);
    drawTarget(state);
    drawParticles(particles);
    drawGhost(ui.ghost);
    drawHud(ui);
    drawChallengePanel(ui);
    if (screen === SCREEN_TITLE) {
      drawPanel('TUMBLEWORKS', [
        'Build with beams, balls and rope. Then break it all.',
        'Bridge the canyon · Raise a 10 m tower · Pop the star',
        'Tools 1–8 · Space pause · C clear · G grid · H help',
      ], 'Click or press Space to start');
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The world waits for you.'], 'Press P or Space to resume');
    } else if (screen === SCREEN_HELP) {
      drawPanel('How to play', [
        '1 Beam · 2 Ball · 3 Box · 4 Rope · 5 Pin · 6 Grab · 7 Eraser · 8 Blast',
        'Drag to place beams and boxes. Click to drop balls and pins.',
        'M cycles wood/steel · B cycles ball type · W toggles wind · R new cart',
        'Shift = free placement (no grid snap) · C clears the world',
      ], 'Press H to close');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
