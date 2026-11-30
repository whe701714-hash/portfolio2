// Original music-box phrase. Offsets are in eighth notes.
const phrase = [
  [0,72],[2,76],[3,79],[5,81],[7,79],[8,76],[10,74],[12,72],[14,69],
  [16,67],[18,71],[20,74],[21,79],[23,77],[24,76],[26,74],[28,72],[30,67]
];
const bass = [[0,48],[8,53],[16,55],[24,48]];
const beat = .24;
const period = 32 * beat;
const colors = ['#f5d77f','#efa5c7','#c6acf1','#a7c9fa'];

export function initSoundToy(button) {
  const vinyl = button.querySelector('.toy-vinyl');
  const notes = button.querySelector('.toy-notes');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let context, session, playing = false;
  let frame = 0, angle = 0, speed = 0, lastFrame = 0;
  const fading = new Set();

  function spin(time) {
    frame = 0;
    if (motion.matches) return;
    const dt = lastFrame ? Math.min((time - lastFrame) / 1000, .04) : 0;
    lastFrame = time;
    const target = playing ? 128 : 0;
    speed += (target - speed) * (1 - Math.exp(-dt * (playing ? 8 : 7)));
    angle = (angle + speed * dt) % 360;
    vinyl.style.rotate = angle + 'deg';
    if (playing || speed > .5) frame = requestAnimationFrame(spin);
    else lastFrame = speed = 0;
  }

  function showNote(index) {
    if (motion.matches || notes.childElementCount >= 6) return;
    const note = document.createElement('span');
    note.className = 'toy-note';
    note.textContent = index % 3 === 0 ? '♫' : '♪';
    note.style.setProperty('--ink', colors[index % colors.length]);
    note.style.setProperty('--size', (15 + index % 4 * 3) + 'px');
    note.style.setProperty('--x', (20 + index * 13 % 58) + '%');
    note.style.setProperty('--drift', ((index % 5) - 2) * 7 + 'px');
    note.addEventListener('animationend', () => note.remove(), { once: true });
    notes.append(note);
  }

  function tone(midi, at, bus, low = false) {
    const frequency = 440 * 2 ** ((midi - 69) / 12);
    for (const [ratio, level, decay] of low ? [[1, .10, .38]] : [[1, .22, .28], [2, .035, .11]]) {
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      oscillator.frequency.value = frequency * ratio;
      envelope.gain.setValueAtTime(.0001, at);
      envelope.gain.exponentialRampToValueAtTime(level, at + .022);
      envelope.gain.exponentialRampToValueAtTime(.0001, at + decay);
      oscillator.connect(envelope).connect(bus);
      oscillator.start(at);
      oscillator.stop(at + decay + .02);
      oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
    }
  }

  function schedule(run) {
    const now = context.currentTime;
    if (run.start + period < now - .15) {
      run.start = now + .04;
      run.next = run.low = 0;
    }
    const ahead = now + .12;
    while (run.start < ahead) {
      while (run.next < phrase.length && run.start + phrase[run.next][0] * beat < ahead) {
        const index = run.next++;
        const [offset, midi] = phrase[index];
        const at = run.start + offset * beat;
        if (at < now - .08) continue;
        tone(midi, Math.max(at, now), run.bus);
        const timer = setTimeout(() => {
          run.visuals.delete(timer);
          if (session === run) showNote(index);
        }, Math.max(0, 1000 * (at - now)));
        run.visuals.add(timer);
      }
      while (run.low < bass.length && run.start + bass[run.low][0] * beat < ahead) {
        const [offset, midi] = bass[run.low++];
        const at = run.start + offset * beat;
        if (at >= now - .08) tone(midi, Math.max(at, now), run.bus, true);
      }
      if (run.start + period >= ahead) break;
      run.start += period;
      run.next = run.low = 0;
    }
  }

  function setPlaying(value) {
    playing = value;
    button.toggleAttribute('data-sounding', value);
    button.setAttribute('aria-pressed', String(value));
    if (value && !frame && !motion.matches) frame = requestAnimationFrame(spin);
  }

  function pause() {
    setPlaying(false);
    button.setAttribute('data-paused', '');
    const run = session;
    session = undefined;
    if (!run) return;
    clearInterval(run.interval);
    run.visuals.forEach(clearTimeout);
    if (!run.bus) return;
    const at = context.currentTime;
    const gain = run.bus.gain;
    if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(at);
    else gain.setValueAtTime(gain.value, at);
    gain.linearRampToValueAtTime(0, at + .18);
    const cancellation = {bus: run.bus};
    cancellation.timer = setTimeout(() => {
      run.bus.disconnect();
      fading.delete(cancellation);
    }, 240);
    fading.add(cancellation);
  }

  async function activate() {
    if (session) return pause();
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    button.removeAttribute('data-paused');
    const run = { visuals: new Set(), next: 0, low: 0 };
    session = run;
    try {
      context ||= new Audio();
      if (context.state !== 'running') await context.resume();
      if (session !== run) return;
      run.bus = context.createGain();
      run.bus.gain.value = .23;
      run.bus.connect(context.destination);
      run.start = context.currentTime + .075;
      setPlaying(true);
      schedule(run);
      run.interval = setInterval(() => schedule(run), 30);
    } catch (error) {
      if (session === run) pause();
      console.warn('Sound Toy audio unavailable:', error);
    }
  }

  button.addEventListener('pointerleave', () => button.removeAttribute('data-paused'));
  motion.addEventListener('change', () => {
    if (motion.matches) {
      cancelAnimationFrame(frame);
      frame = lastFrame = speed = 0;
      notes.replaceChildren();
    } else if (playing && !frame) frame = requestAnimationFrame(spin);
  });
  window.addEventListener('pagehide', () => {
    pause();
    cancelAnimationFrame(frame);
    frame = lastFrame = speed = 0;
    notes.replaceChildren();
    for (const item of fading) {
      clearTimeout(item.timer);
      item.bus.disconnect();
    }
    fading.clear();
    if (context && context.state !== 'closed') context.close().catch(() => {});
    context = undefined;
  });
  return activate;
}
