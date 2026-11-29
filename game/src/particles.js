// Particles and floating text: debris from snapped beams, dust where balls land,
// confetti when a challenge completes. Purely visual; the simulation never reads them.
export function createParticles(random) {
  const particles = [];
  const texts = [];

  function add(x, y, vx, vy, life, size, color, gravity = 300) {
    if (particles.length > 400) particles.shift();
    particles.push({ x, y, vx, vy, life, maxLife: life, size, color, gravity });
  }

  function burst(x, y, count, color, speed = 160) {
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const power = speed * (0.3 + random() * 0.7);
      add(x, y, Math.cos(angle) * power, Math.sin(angle) * power - 60, 0.5 + random() * 0.6, 2 + random() * 3, color);
    }
  }

  function dust(x, y, n) {
    for (let i = 0; i < n; i += 1) {
      add(x + (random() - 0.5) * 14, y - 2, (random() - 0.5) * 40, -20 - random() * 30, 0.5 + random() * 0.4, 3 + random() * 4, '#cbb89a', 60);
    }
  }

  function confetti(x, y) {
    const colors = ['#f2c94c', '#e5534b', '#4fc3f7', '#7bc96f', '#c58cff'];
    for (let i = 0; i < 60; i += 1) {
      const angle = -Math.PI / 2 + (random() - 0.5) * 1.6;
      const power = 180 + random() * 220;
      add(x, y, Math.cos(angle) * power, Math.sin(angle) * power, 1.2 + random() * 0.8, 3 + random() * 3, colors[i % colors.length], 420);
    }
  }

  function floatText(x, y, value, color = '#f2c94c') {
    texts.push({ x, y, value, color, life: 1.4, maxLife: 1.4 });
  }

  function step(dt) {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.99;
    }
    for (let i = texts.length - 1; i >= 0; i -= 1) {
      const t = texts[i];
      t.life -= dt;
      t.y -= 26 * dt;
      if (t.life <= 0) texts.splice(i, 1);
    }
  }

  return { particles, texts, burst, dust, confetti, floatText, step };
}
