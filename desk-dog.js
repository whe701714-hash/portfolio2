const desk = document.querySelector('.hero .desk');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const random = (min, max) => min + Math.random() * (max - min);
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

// Each index addresses one cell of the 6 × 5 transparent character atlas.
const actions = {
  enter: [14, 12, 13, 15, 16, 17],
  idle: [0, 0, 5, 0, 2, 0, 1, 0],
  watch: [3, 4, 5, 4, 3],
  walk: [6, 7, 8, 9, 10, 11],
  chase: [14, 12, 13, 15, 16, 17],
  sniff: [18, 19, 20, 19],
  nudge: [18, 20, 21, 21, 23],
  happy: [2, 5, 22, 23, 2, 5, 2],
  sit: [24, 24, 25, 24],
  roll: [26, 29, 28, 29, 26, 23],
  sleep: [26, 27, 27, 27],
};

if (desk) {
  const atlas = new Image();
  atlas.fetchPriority = 'low';
  atlas.src = new URL('./assets/desk-dog.webp?v=tail-frames', import.meta.url);
  const hasIntro = document.documentElement.classList.contains('intro-pending');
  const introReady = hasIntro
    ? new Promise(resolve => window.addEventListener('brandintroend', resolve, { once: true }))
    : Promise.resolve();
  const deskReady = hasIntro
    ? new Promise(resolve => window.addEventListener('homeentryend', resolve, { once: true }))
    : Promise.resolve();
  Promise.all([atlas.decode(), introReady]).then(() => mountPet(desk, atlas.src, deskReady)).catch(console.error);
}

function mountPet(desk, atlasUrl, deskReady) {
  const layer = document.createElement('div');
  layer.className = 'desk-pet';
  layer.innerHTML = `
    <button type="button" class="desk-pet__dog" aria-label="摸摸小狗"><span class="desk-pet__sprite"></span></button>
    <button type="button" class="desk-pet__ball" aria-label="滚动粉色玩具球"></button>`;
  desk.prepend(layer);
  const [dog, ball] = layer.querySelectorAll('button');
  const sprite = dog.firstElementChild;
  sprite.style.backgroundImage = `url("${atlasUrl}")`;
  const figma = desk.querySelector('.pixel');
  const camera = desk.querySelector('.identity');
  let size, radius, floor, left, right, x, ballX;
  let facing = 1, ballSpeed = 0, turn = 0, target = 0, contact = false;
  let state, age, duration, frame, previousTime, request = 0;
  let visible = true;
  let canPlay = false;

  function layout() {
    const width = desk.clientWidth;
    const height = desk.clientHeight;
    const mobile = matchMedia('(max-width: 640px)').matches;
    // Use the props' layout coordinates so entrance and hover transforms cannot move the play area.
    left = mobile ? 2 : Math.round(width * .022);
    right = mobile ? Math.round(width * .24) - 4 : camera.offsetLeft + 4;
    size = Math.min(185, Math.round((right - left) * .71));
    radius = Math.max(7, Math.round(size * .096));
    floor = mobile ? height - 8 : Math.min(height - 15,
      Math.max(figma.offsetTop + figma.offsetHeight + size + 15, height * .68));
    layer.style.setProperty('--dog-size', size + 'px');
    layer.style.setProperty('--ball-size', radius * 2 + 'px');
    if (state !== 'enter' || x === undefined) x = clamp(x ?? left + size / 2, dogMin(), dogMax());
    ballX = clamp(ballX ?? right - radius - size * .15, left + radius, right - radius);
    if (state === 'enter') target = left + (right - left) * .44;
    if (state === 'walk') target = clamp(target, dogMin(), dogMax());
    render();
  }

  const dogMin = () => left + size * .35;
  const dogMax = () => right - size * .37;
  const noseOffset = () => size * .36;
  const nose = () => x + facing * noseOffset();

  function start(next, seconds) {
    state = next;
    age = 0;
    duration = seconds;
    contact = false;
  }

  function decide() {
    const choice = Math.random();
    if (state === 'nudge' || choice < .37) return start('chase', 3.4);
    if (choice < .62) {
      target = x < (dogMin() + dogMax()) / 2 ? dogMax() : dogMin();
      return start('walk', 2.5);
    }
    if (choice < .73) return start('sniff', 1.3);
    if (choice < .85) return start('sit', random(2, 4));
    if (choice < .94) return start('roll', 1.4);
    start('sleep', random(4, 8));
  }

  function move(destination, speed, dt) {
    const difference = destination - x;
    if (Math.abs(difference) > 1) facing = Math.sign(difference);
    x += clamp(difference, -speed * dt, speed * dt);
  }

  function kick(direction, speed) {
    ballSpeed = direction * speed;
  }

  function render() {
    const frames = actions[state] ?? actions.idle;
    const oneShot = state === 'nudge' || state === 'roll' || state === 'happy';
    const fps = state === 'chase' || state === 'enter' ? 14 : state === 'walk' ? 9 : 4;
    const index = oneShot ? Math.min(frames.length - 1, Math.floor(age / duration * frames.length))
      : Math.floor((age || 0) * fps) % frames.length;
    const nextFrame = reduced.matches && !oneShot ? (state === 'watch' ? 4 : 0) : frames[index];
    if (nextFrame !== frame) {
      frame = nextFrame;
      sprite.style.backgroundPosition = `${(frame % 6) * 20}% ${Math.floor(frame / 6) * 25}%`;
    }
    dog.style.setProperty('--facing', facing);
    dog.style.transform = `translate3d(${x - size / 2}px,${floor - size * .9}px,0)`;
    ball.style.transform = `translate3d(${ballX - radius}px,${floor - 2 * radius}px,0) rotate(${turn}rad)`;
  }

  function tick(time) {
    request = 0;
    const dt = Math.min(.05, (time - (previousTime ?? time)) / 1000);
    previousTime = time;
    age += dt;
    if (ballSpeed) {
      const next = clamp(ballX + ballSpeed * dt, left + radius, right - radius);
      turn += (next - ballX) / radius;
      ballX = next;
      if (next === left + radius || next === right - radius) ballSpeed *= -.45;
      ballSpeed *= Math.exp(-2.7 * dt);
      if (Math.abs(ballSpeed) < 7) ballSpeed = 0;
    }
    if (state === 'enter') {
      move(target, Math.max(25, (target - x) * 3.5), dt);
      if (target - x < 2) start(canPlay ? 'watch' : 'settle', .8);
    }
    if (state === 'walk') {
      move(target, size * .38, dt);
      if (Math.abs(x - target) < 2) start('idle', random(.6, 1.4));
    }
    if (state === 'chase') {
      const offset = noseOffset() + radius * .72;
      let side = Math.sign(ballX - x) || facing;
      if (ballX - side * offset < dogMin() || ballX - side * offset > dogMax()) {
        const other = ballX + side * offset;
        if (other >= dogMin() && other <= dogMax()) side *= -1;
      }
      const approach = clamp(ballX - side * offset, dogMin(), dogMax());
      move(approach, size * .83, dt);
      facing = side;
      if (Math.abs(nose() - ballX) < radius * 1.2 && !ballSpeed) start('nudge', .75);
    }
    if (state === 'nudge' && !contact && age >= duration * .6) {
      contact = true;
      if (Math.abs(nose() - ballX) <= radius * 1.25) kick(facing, Math.max(60, size * .9));
    }
    if (state !== 'enter' && age >= duration) {
      if (reduced.matches) start('idle', Infinity);
      else if (!canPlay) start('settle', Infinity);
      else if (state === 'idle' || state === 'nudge') decide();
      else start('idle', random(.7, 2.2));
    }
    render();
    run();
  }

  function run() {
    if (!request && visible && !document.hidden && state !== 'settle' && (!reduced.matches || state !== 'idle')) {
      request = requestAnimationFrame(tick);
    }
  }

  function pause() {
    cancelAnimationFrame(request);
    request = 0;
    previousTime = undefined;
  }

  desk.addEventListener('pointermove', event => {
    if (['enter', 'happy', 'watch'].includes(state) || event.pointerType !== 'mouse') return;
    const bounds = layer.getBoundingClientRect();
    if (Math.abs(event.clientX - bounds.left - x) < size * .66 &&
        Math.abs(event.clientY - bounds.top - floor + size * .48) < size * .58) {
      facing = event.clientX > bounds.left + x ? 1 : -1;
      start('watch', 1.1);
      run();
    }
  });
  dog.addEventListener('click', () => {
    start('happy', .95);
    for (let index = 0; index < 3; index++) {
      const heart = document.createElement('span');
      heart.className = 'desk-pet__heart';
      heart.textContent = '♥';
      heart.setAttribute('aria-hidden', 'true');
      heart.style.left = x + (index - 1) * size * .14 + 'px';
      heart.style.top = floor - size * .93 + 'px';
      heart.style.setProperty('--drift', (index - 1) * 15 + 'px');
      heart.style.animationDelay = index * 70 + 'ms';
      heart.addEventListener('animationend', () => heart.remove(), { once: true });
      layer.append(heart);
    }
    run();
  });
  ball.addEventListener('click', () => {
    const direction = ballX < (left + right) / 2 ? 1 : -1;
    if (reduced.matches) {
      ballX = clamp(ballX + direction * size * .3, left + radius, right - radius);
      facing = Math.sign(ballX - x) || facing;
      start('watch', .8);
      run();
      return;
    }
    kick(direction, Math.max(85, size * 1.5));
    start('chase', 3.6);
    run();
  });
  // Observe the desk instead of modifying the existing resize or drag handlers.
  new ResizeObserver(layout).observe(desk);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) run();
    else pause();
  }).observe(desk);
  document.addEventListener('visibilitychange', () => document.hidden ? pause() : run());
  reduced.addEventListener('change', () => {
    pause();
    ballSpeed = 0;
    start('idle', reduced.matches ? Infinity : .8);
    layout();
    run();
  });
  start(reduced.matches ? 'idle' : 'enter', Infinity);
  deskReady.then(() => {
    canPlay = true;
    if (state === 'settle') {
      start('watch', .8);
      previousTime = undefined;
      run();
    }
  });
  layout();
  if (!reduced.matches) x = -size / 2;
  render();
  run();
}
