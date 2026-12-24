let pendingPrize = '';
const prize = document.createElement('dialog');
prize.id = 'prize';
prize.setAttribute('aria-labelledby', 'prize-title');
document.body.append(prize);
let fanfare;
function startFanfare() {
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  if (!AudioEngine || !soundEnabled) return;
  try {
    soundContext ||= new AudioEngine();
    if (soundContext.state === 'suspended') soundContext.resume().catch(() => {});
    const source = soundContext.createBufferSource(),
      vol = soundContext.createGain();
    source.buffer = sampleBuffer('victory', 0);
    vol.gain.value = 0.65;
    source.connect(vol).connect(soundContext.destination);
    voices.add(source);
    fanfare = { source, vol };
    source.onended = () => {
      voices.delete(source);
      if (fanfare?.source === source) fanfare = null;
    };
    source.start();
  } catch {}
}
function fadeFanfare() {
  if (!fanfare) return;
  const { source, vol } = fanfare;
  const now = soundContext.currentTime;
  vol.gain.setTargetAtTime(0, now, 0.043);
  source.stop(now + 0.23);
  fanfare = null;
}
prize.addEventListener('close', fadeFanfare);
prize.addEventListener('close', () => {
  syncDestination();
  if (page === 'savings') render();
});
function presentPrize() {
  const g = state.goals.find((g) => g.id === pendingPrize);
  pendingPrize = '';
  if (!g || !g.target || g.allocated < g.target) return;
  $('#toast').hidden = true;
  const icon = validMedia(g.cover)
    ? `<img src="${g.cover}" alt="" style="object-position:${g.focus || 50}% ${g.focus || 50}%">`
    : smallObject(goalSymbol(g));
  prize.innerHTML = `<div class="prize-stage">
    <div class="shower" aria-hidden="true"></div>
    <div class="laurel">目标达成</div>
    <h2 id="prize-title">攒够啦！</h2>
    <div class="envelope">
      <div class="mail-back"></div>
      <div class="award"><div class="award-icon">${icon}</div><strong>${escape(g.name)}</strong>
       <b>${yuan(g.allocated)}</b>
       <span>目标 ${yuan(g.target)}${g.allocated > g.target ? '　超出 ' + yuan(g.allocated - g.target) : '　·　100%'}</span>
      </div>
      <div class="pocket"></div><div class="wax">${svg('check')}</div>
    </div>
    <p>这笔钱已留在目标中，随时可以取回。</p>
    <button class="prize-finish" type="button">标记完成</button>
    <button class="prize-close" type="button">稍后再说</button>
  </div>`;
  prize.querySelector('.prize-close').onclick = () => prize.close();
  prize.querySelector('.prize-finish').onclick = () => {
    try {
      commit((next) => {
        next.goals.find((item) => item.id === g.id).completed = true;
      });
      prize.close();
      render();
      announce('目标已完成');
    } catch (e) {
      prize.querySelector('p').textContent = e.message;
    }
  };
  prize.showModal();
  startFanfare();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = prize.querySelector('.shower');
  const w = box.clientWidth,
    h = box.clientHeight;
  for (let i = 0; i < 70; i++) {
    const bit = document.createElement('i');
    const colors = ['#ffd683', '#f3a9bb', '#b4f7eb', '#e6b1ff', '#fff1d9'];
    bit.style.cssText = 'background:' + colors[i % 5] + ';border-radius:' + (i % 3 ? '1px' : '50%');
    box.append(bit);
    const x = (i % 2 ? 1 : -1) * (0.15 + Math.random() * 0.66) * w;
    const up = (0.52 + Math.random() * 0.64) * h;
    const spin = (Math.random() - 0.5) * 1200;
    const frames = Array.from({ length: 27 }, (_, j) => {
      const t = j / 26;
      return {
        transform: `translate(${x * (1 - (1 - t) ** 2) + Math.sin(11 * t) * 8}px,${-4 * t * (1 - t) * up + h * 0.56 * t * t}px) rotate(${spin * t}deg) rotateY(${t * 790}deg)`,
        opacity: Math.min(1, (1 - t) * 5),
      };
    });
    bit.animate(frames, {
      duration: 2100 + Math.random() * 1100,
      delay: 180 + Math.random() * 360,
      fill: 'backwards',
    }).onfinish = () => bit.remove();
  }
}
