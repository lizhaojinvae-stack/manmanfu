// Counting uses a read-only inventory. Only view and sound preferences persist.
const counter = (() => {
  'use strict';
  const view = $('#countView'),
    picker = $('#countPicker');
  const shapes = ASSET_SYMBOLS;
  const samples = ASSET_ORIGINAL;
  const recordings = ASSET_RECORDINGS;
  const toneKey = storeKey + '.flick';
  const toneNames = ['原版翻钞', ...recordings.names];
  const labelTone = (i) => (i ? '0' + i + ' · ' + toneNames[i] : toneNames[i]);
  let tone = 0,
    nextTone = 0;
  try {
    const saved = Number(localStorage.getItem(toneKey));
    if (toneNames[saved]) tone = saved;
  } catch {}
  const icon = (name) =>
    `<svg aria-hidden="true" class="ct-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round">${shapes[name]}</svg>`;
  const launch = `<button class="ct-launch" type="button" data-action="count">${icon('banknote')}数钱</button>`;
  const fixed = (value) =>
    '¥' + (value / 100).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const pref = storeKey + '.countView';
  let wide = true,
    left = false;
  try {
    const saved = JSON.parse(localStorage.getItem(pref));
    wide = saved?.wide !== false;
    left = saved?.left === true;
  } catch {}
  const keep = () => {
    try {
      localStorage.setItem(pref, JSON.stringify({ wide, left }));
    } catch {}
  };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const sideways = matchMedia('(orientation:landscape)');
  const canTurn = typeof window.CountDisplay?.orient === 'function';
  let forcedScreen = false;
  let session = null,
    list = [],
    paper,
    drag = null,
    raf = 0,
    revision = 0,
    flat = 0;
  let sampleIndex = 0,
    countVoice = null,
    deck = [],
    previous = -1;
  const clipCache = [];
  const previews = [];
  function unlock(preview = false) {
    if (!soundEnabled && !preview) return;
    try {
      const AudioEngine = window.AudioContext || window.webkitAudioContext;
      if (!AudioEngine) return;
      soundContext ||= new AudioEngine();
      if (soundContext.state === 'suspended') soundContext.resume().catch(() => {});
    } catch {}
  }
  function pickClip() {
    if (!tone) return sampleIndex++ % samples.length;
    if (!deck.length) {
      deck = recordings.groups[tone - 1].slice();
      for (let i = deck.length - 1; i > 0; i--) {
        const n = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[n]] = [deck[n], deck[i]];
      }
      if (deck[deck.length - 1] === previous) deck.reverse();
    }
    previous = deck.pop();
    return samples.length + previous;
  }
  function flick(previewIndex) {
    const preview = previewIndex !== undefined;
    if (!soundEnabled && !preview) return;
    unlock(preview);
    if (!soundContext) return;
    try {
      const index = preview ? previewIndex : pickClip();
      if (!clipCache[index]) {
        const original = index < samples.length;
        const bytes = Uint8Array.from(
          atob(original ? samples[index] : recordings.samples[index - samples.length]),
          (s) => s.charCodeAt(0)
        );
        const pcm = new DataView(bytes.buffer),
          clip = soundContext.createBuffer(1, bytes.length / 2, original ? 22050 : recordings.rate);
        const values = clip.getChannelData(0);
        for (let i = 0; i < values.length; i++) values[i] = pcm.getInt16(i * 2, true) / 32768;
        clipCache[index] = clip;
      }
      const now = soundContext.currentTime;
      if (countVoice && voices.has(countVoice.source)) {
        countVoice.gain.gain.setTargetAtTime(0, now, 0.024);
        countVoice.source.stop(now + 0.08);
      }
      const source = soundContext.createBufferSource(),
        gain = soundContext.createGain();
      gain.gain.value = 0.86;
      source.buffer = clipCache[index];
      source.connect(gain).connect(soundContext.destination);
      voices.add(source);
      source.onended = () => {
        voices.delete(source);
        source.disconnect();
        gain.disconnect();
      };
      countVoice = { source, gain };
      source.start();
    } catch {}
  }
  function stopPreview() {
    previews.splice(0).forEach(clearTimeout);
    if (countVoice && voices.has(countVoice.source)) countVoice.source.stop();
    countVoice = null;
  }
  function tones() {
    interrupt();
    stopPreview();
    nextTone = tone;
    const options = [1, 2, 3, 4, 5, 6, 0]
      .map(
        (i) =>
          '<button class="ct-audio-row" data-tone="' +
          i +
          '" aria-pressed="' +
          (i === tone) +
          '"><i>' +
          icon('volume-2') +
          '</i><span>' +
          labelTone(i) +
          '</span>' +
          icon('check') +
          '</button>'
      )
      .join('');
    picker.innerHTML =
      '<div class="ct-handle"></div><div class="ct-caption"><h2 id="countCaption">翻钞声</h2><button type="button" data-close aria-label="关闭">' +
      icon('x') +
      '</button></div>' +
      '<p>点选试听三张，使用后可以边数边听</p><div class="ct-wallets ct-tone-list">' +
      options +
      '</div>' +
      '<button class="ct-apply" data-use-tone>使用' +
      labelTone(tone) +
      '</button>';
    picker.showModal();
  }
  function audition(i) {
    stopPreview();
    nextTone = i;
    for (const row of picker.querySelectorAll('[data-tone]'))
      row.setAttribute('aria-pressed', +row.dataset.tone === i);
    picker.querySelector('[data-use-tone]').textContent = '使用 ' + labelTone(i);
    const ids = i ? recordings.groups[i - 1].map((n) => n + samples.length) : [0, 1, 2];
    flick(ids[0]);
    for (let k = 1; k <= 2; k++) previews.push(setTimeout(() => flick(ids[k]), k === 1 ? 570 : 1070));
  }
  const q = (sel) => view.querySelector(sel);
  function inventory(key) {
    const notes = fundNotes(key).slice();
    let bills = 0,
      coinCount = 0,
      paperSum = 0,
      coinSum = 0;
    const groups = [],
      coins = [];
    for (let i = 0; i < keys.length; i++) {
      const value = keys[i],
        count = notes[i];
      if (!count) continue;
      if (value >= 100) {
        groups.push({ value, first: bills, count, subtotal: paperSum });
        bills += count;
        paperSum += value * count;
      } else {
        coins.push({ value, count });
        coinCount += count;
        coinSum += value * count;
      }
    }
    const kind = groupOf(key);
    return {
      key,
      name: fundName(key),
      glyph: fundGlyph(kind, account(key)),
      kind,
      groups,
      coins,
      bills,
      coinCount,
      paperSum,
      coinSum,
      total: paperSum + coinSum,
      n: 0,
    };
  }
  function denomination(i) {
    const groups = session.groups;
    for (const g of groups) if (i < g.first + g.count) return g.value;
    return groups[groups.length - 1]?.value || 0;
  }
  function counted() {
    if (complete()) return session.total;
    const g = session.groups.find((g) => session.n < g.first + g.count);
    return g.subtotal + (session.n - g.first) * g.value;
  }
  const complete = () => session.n === session.bills;
  function open() {
    if (picker.open) return;
    interrupt();
    const selected = session?.key || activeKey;
    const all = [
      'free',
      ...state.goals.map((g) => keyOf('goal', g.id)),
      ...savedFunds(state).map((g) => keyOf('pocket', g.id)),
    ];
    list = all
      .map(inventory)
      .filter((x) => x.total > 0)
      .sort((a, b) => Number(b.key === selected) - Number(a.key === selected));
    const rows = list
      .map((wallet, i) => {
        const { key, name, kind, glyph, total, bills, coinCount } = wallet;
        const detail = [
          kind !== 'free' ? kindName(kind) : '',
          bills ? bills + ' 张纸币' : '',
          coinCount ? coinCount + ' 枚硬币' : '',
        ]
          .filter(Boolean)
          .join(' · ');
        return `<button type="button" class="ct-row" data-fund-index="${i}" aria-current="${key === selected}">
        <span class="ct-art">${glyph}</span><span class="ct-details"><b>${escape(name)}</b><small>${detail}</small></span>
        <strong>${fixed(total)}</strong>${icon('chevron-right')}</button>`;
      })
      .join('');
    picker.innerHTML = `<div class="ct-handle"></div><div class="ct-caption"><h2 id="countCaption">选择钱包</h2>
      <button type="button" data-close aria-label="关闭">${icon('x')}</button></div>
      ${rows ? ' <p>只显示有余额的钱包</p>' : ''}
      <div class="ct-wallets">${rows || '<div class="ct-blank">' + icon('wallet') + '<b>还没有存钱</b><p>先在攒钱页存一笔，就可以来数钱了。</p><button type="button" data-close>去攒钱</button></div>'}</div>
      <p class="ct-safe">数钱不会改变余额，也不会新增流水</p>`;
    picker.showModal();
  }
  picker.addEventListener('click', (ev) => {
    if (
      ev.target.closest('[data-close]') ||
      (ev.target === picker && ev.clientY < picker.getBoundingClientRect().top)
    ) {
      picker.close();
      return;
    }
    const row = ev.target.closest('[data-tone]');
    if (row) return audition(Number(row.dataset.tone));
    if (ev.target.closest('[data-use-tone]')) {
      tone = nextTone;
      deck = [];
      previous = -1;
      try {
        localStorage.setItem(toneKey, String(tone));
      } catch {}
      q('[data-ct=tones]').textContent = tone ? '音效 0' + tone : '选音效';
      picker.close();
      return;
    }
    const btn = ev.target.closest('[data-fund-index]');
    if (!btn) return;
    const wallet = list[Number(btn.dataset.fundIndex)];
    picker.close();
    unlock();
    if (!wallet || wallet.key === session?.key) return;
    start(wallet);
  });
  function makeScene() {
    view.innerHTML = `<div class="ct-body">
      <header class="ct-head">
        <div class="ct-options"><button data-ct="exit" aria-label="返回">${icon('chevron-left')}</button>
          <button data-ct="tones">${tone ? '音效 0' + tone : '选音效'}</button>
        </div>
        <h2>数钱</h2><div class="ct-options">
          ${canTurn ? '<button data-ct="rotate">' + icon('rotate-cw') + '<span></span></button>' : ''}
          <button data-ct="sound"></button>
        </div>
      </header>
      <div class="ct-summary">
       <button data-ct="choose"></button>
       <div class="ct-total" aria-live="polite" aria-atomic="true"><div class="ct-title"></div><div class="ct-amount"></div></div>
       <div class="ct-progress"><div class="ct-line"></div><div class="ct-bar"><i></i></div></div>
      </div>
      <div class="ct-play">
       <div class="ct-stage" tabindex="0" role="group" aria-label="纸币">
         <div class="ct-coins"></div>
         <div class="ct-guide" aria-hidden="true"><svg viewBox="0 0 150 50"><path d="M131 18Q82 41 14 23M25 15L14 23 22 35" stroke="white" stroke-width="7"/><path d="M131 18Q82 41 14 23M25 15L14 23 22 35" stroke="currentColor" stroke-width="3"/></svg><i></i></div>
       </div>
       <div class="ct-tip"><b></b><span></span></div>
      </div>
      <div class="ct-controls">
       <div class="ct-switches">
        <div class="ct-axis" role="group" aria-label="纸币方向">
         <button data-ct="wide">${icon('rectangle-horizontal')}横放</button>
         <button data-ct="tall">${icon('rectangle-vertical')}竖放</button>
        </div>
        <button data-ct="hand"></button>
       </div>
       <div class="ct-tools">
        <span class="ct-change"></span>
        <button data-ct="undo">${icon('rotate-ccw')}退一张</button>
       </div>
       <div class="ct-receipt"></div>
       <div class="ct-last">
        <button data-ct="again">${icon('rotate-ccw')}再数一次</button>
        <button data-ct="exit">完成</button>
       </div>
      </div></div>`;
    const stage = q('.ct-stage');
    paper = makePaper(stage);
    if (window.ResizeObserver)
      new ResizeObserver(([entry]) => {
        const { width, height } = entry.contentRect;
        if (!width || !height) return;
        stage.style.setProperty('--ct-width', width + 'px');
        stage.style.setProperty('--ct-height', height + 'px');
      }).observe(paper.cv);
    stage.addEventListener('pointerdown', press);
    stage.addEventListener('pointermove', move);
    stage.addEventListener('pointerup', release);
    for (const name of ['pointercancel', 'lostpointercapture'])
      stage.addEventListener(name, (e) => {
        if (drag && drag.id === e.pointerId) cancelDrag();
      });
    stage.addEventListener('keydown', (e) => {
      if (!session || !session.bills || e.repeat || drag) return;
      const next = wide ? (left ? 'ArrowRight' : 'ArrowLeft') : 'ArrowDown';
      const back = wide ? (left ? 'ArrowLeft' : 'ArrowRight') : 'ArrowUp';
      if (e.key !== next && e.key !== back) return;
      e.preventDefault();
      unlock();
      commitOne(0, 0.68, e.key === next ? 1 : -1);
    });
  }
  function start(wallet) {
    interrupt(false);
    session = wallet;
    flat = complete() ? 1 : 0;
    if (!paper) makeScene();
    q('[data-ct=choose]').innerHTML =
      wallet.glyph + '<span>' + escape(wallet.name) + '</span>' + icon('chevron-down');
    q('[data-ct=choose]').setAttribute('aria-label', '选择钱包，当前' + wallet.name);
    const { coins, coinSum, coinCount, bills, paperSum } = wallet;
    const photos = coins
      .map(
        (g) =>
          `<span class="ct-coin"><img alt="${escape(yuan(g.value))}" src="${faceImages[g.value]}" draggable="false">${g.count > 1 ? '<small>×' + g.count + '</small>' : ''}</span>`
      )
      .join('');
    q('.ct-coins').innerHTML = photos;
    q('.ct-change').innerHTML = coinCount
      ? icon('coins') + '<span>零钱 ' + fixed(coinSum) + ' 最后计入</span>'
      : icon('layers') + '<span>共 ' + bills + ' 张纸币</span>';
    q('.ct-receipt').innerHTML = [
      [bills, '纸币', '张', paperSum],
      [coinCount, '硬币', '枚', coinSum],
    ]
      .filter((a) => a[0])
      .map(([num, name, unit, sum]) => `<div><small>${name} ${num} ${unit}</small><b>${fixed(sum)}</b></div>`)
      .join('');
    if (!view.open) view.showModal();
    screenButton();
    display();
    drawRest();
    view.scrollTop = 0;
  }
  function drawRest() {
    if (session && session.bills) paint(denomination(complete() ? 0 : session.n), 0);
  }
  // The same material points are followed on the way out and on the way back.
  function turning(index, step, p, tip) {
    const from = step > 0 ? index : index - 1;
    if (index === session.bills) flat = Math.max(0, 1 - p * 4);
    paint(
      denomination(from),
      step > 0 ? p : 1 - p,
      denomination(from + 1 === session.bills ? 0 : from + 1),
      tip
    );
  }
  function paint(top, progress, under = top, tip = 0.67) {
    const s = session,
      depth = Math.min(s.bills - 1, 10);
    const base = Array.from({ length: depth }, (_, i) => denomination((complete() ? 0 : s.n) + i + 1));
    paper.paint({ wide, left, flat, progress, tip, top, under, base, depth });
  }
  function soundButton() {
    const btn = q('[data-ct=sound]');
    btn.innerHTML = icon(soundEnabled ? 'volume-2' : 'volume-x');
    btn.setAttribute('aria-label', soundEnabled ? '关闭音效' : '开启音效');
    btn.setAttribute('aria-pressed', soundEnabled);
  }
  function screenButton() {
    if (!canTurn || !session) return;
    const btn = q('[data-ct=rotate]'),
      name = sideways.matches ? '竖屏' : '横屏';
    btn.querySelector('span').textContent = name;
    btn.setAttribute('aria-label', '切换到' + name);
  }
  function display() {
    const s = session,
      done = complete(),
      dir = wide ? (left ? '右' : '左') : '下',
      back = wide ? (left ? '左' : '右') : '上';
    view.dataset.axis = wide ? 'wide' : 'tall';
    view.dataset.hand = left ? 'left' : 'right';
    view.classList.toggle('ct-done', done);
    view.classList.toggle('ct-only-coins', !s.bills);
    view.classList.toggle('ct-initial', s.n === 0 && !done);
    soundButton();
    const amount = fixed(counted()).slice(1),
      [integer, cents] = amount.split('.');
    q('.ct-title').innerHTML = done ? icon('check') + '全部数完' : '已数金额';
    q('.ct-amount').innerHTML = `<span>¥</span>${integer}<small>.${cents}</small>`;
    q('.ct-amount').style.setProperty('--digits', Math.max(1, integer.length + 2.7));
    q('.ct-line').innerHTML = `<b>已数 ${s.n} 张</b><span>还剩 ${s.bills - s.n} 张</span>`;
    q('.ct-bar i').style.width = (s.bills ? (s.n / s.bills) * 100 : 100) + '%';
    const helpBack = '向' + back + '翻回一张';
    q('.ct-stage').setAttribute(
      'aria-label',
      (done ? '数钱完成' : '当前面额' + yuan(denomination(s.n)) + '，向' + dir + '滑动数一张') +
        (s.n ? '，' + helpBack : '')
    );
    q('.ct-stage').tabIndex = s.bills ? 0 : -1;
    q('.ct-tip b').textContent = done
      ? helpBack
      : s.n
        ? '向' + dir + '数一张 · 向' + back + '翻回'
        : '按住纸币' + (wide ? (left ? '左边' : '右边') : '上半部') + '，向' + dir + '拨';
    q('.ct-tip span').textContent = '本张 ' + yuan(denomination(s.n)) + ' · 滑过中线后松手';
    q('[data-ct=wide]').setAttribute('aria-pressed', wide);
    q('[data-ct=tall]').setAttribute('aria-pressed', !wide);
    q('[data-ct=hand]').innerHTML = icon('arrow-left-right') + '切换' + (left ? '右' : '左') + '手';
    q('[data-ct=undo]').disabled = !s.n;
  }
  function interrupt(redraw = true) {
    revision++;
    cancelAnimationFrame(raf);
    raf = 0;
    if (drag) {
      const id = drag.id;
      drag = null;
      const el = q('.ct-stage');
      if (el?.hasPointerCapture(id)) el.releasePointerCapture(id);
    }
    view.classList.remove('ct-holding', 'ct-armed', 'ct-reverse');
    if (session) {
      flat = complete() ? 1 : 0;
      if (redraw) drawRest();
    }
  }
  function animate(ms, paintAt, finish) {
    const token = ++revision,
      at = performance.now();
    function next(t) {
      if (token !== revision || !session) return;
      const p = reduce.matches ? 1 : Math.max(0, Math.min(1, (t - at) / ms));
      if (p === 1) {
        raf = 0;
        finish();
        return;
      }
      paintAt(1 - (1 - p) ** 3);
      raf = requestAnimationFrame(next);
    }
    raf = requestAnimationFrame(next);
  }
  function press(e) {
    if (!session || !session.bills || drag || !e.isPrimary || e.button !== 0) return;
    const rect = paper.cv.getBoundingClientRect();
    const axis = wide ? 'clientX' : 'clientY',
      dir = wide && !left ? -1 : 1;
    const mid = wide ? (rect.left + rect.right) / 2 : (rect.top + rect.bottom) / 2;
    const len = wide ? rect.width : rect.height;
    const distance = (mid - e[axis]) * dir;
    const step = distance < 0 ? -1 : 1;
    if (
      len <= 0 ||
      Math.abs(distance) > len * 0.5 ||
      session.n + step < 0 ||
      session.n + step > session.bills
    )
      return;
    const cross = wide ? (e.clientY - rect.top) / rect.height : (e.clientX - rect.left) / rect.width;
    if (cross < 0 || cross > 1) return;
    e.preventDefault();
    interrupt(!!raf);
    unlock();
    drag = {
      axis,
      step,
      dir: dir * step,
      id: e.pointerId,
      origin: e[axis],
      need: Math.max(Math.abs(distance), len * 0.13),
      len,
      tip: wide || !left ? cross : 1 - cross,
      p: 0,
    };
    view.classList.toggle('ct-reverse', step < 0);
    if (step < 0)
      q('.ct-tip span').textContent = '翻回 ' + yuan(denomination(session.n - 1)) + ' · 滑过中线后松手';
    e.currentTarget.setPointerCapture(e.pointerId);
    view.classList.add('ct-holding');
  }
  function update(e) {
    const d = drag,
      px = (e[d.axis] - d.origin) * d.dir;
    d.over = px >= d.need;
    d.p = Math.max(
      0,
      Math.min(0.985, d.over ? 0.5 + (0.5 * (px - d.need)) / (d.len * 0.4) : (0.5 * px) / d.need)
    );
    view.classList.toggle('ct-armed', d.over);
  }
  function move(e) {
    if (!drag || drag.id !== e.pointerId) return;
    update(e);
    if (!raf)
      raf = requestAnimationFrame(() => {
        raf = 0;
        if (drag && session) turning(session.n, drag.step, drag.p, drag.tip);
      });
  }
  function cancelDrag() {
    if (!drag) return;
    const { p, tip, step } = drag;
    interrupt(!p);
    if (step < 0) display();
    if (p > 0)
      animate(
        190,
        (t) => turning(session.n, step, p * (1 - t), tip),
        () => {
          flat = complete() ? 1 : 0;
          drawRest();
        }
      );
  }
  function release(e) {
    if (!drag || drag.id !== e.pointerId) return;
    update(e);
    if (!drag.over) return cancelDrag();
    commitOne(drag.p, drag.tip, drag.step);
  }
  function commitOne(p, tip, step, audible = true) {
    if (!session || session.n + step < 0 || session.n + step > session.bills) return;
    const index = session.n;
    interrupt(false);
    session.n += step;
    if (audible) flick();
    display();
    if (!reduce.matches)
      q('.ct-amount').animate?.([{ transform: 'scale(1.055)' }, { transform: 'scale(1)' }], {
        duration: 170,
      });
    animate(
      125 + 180 * (1 - p),
      (t) => turning(index, step, p + (1 - p) * t, tip),
      () => {
        if (!complete()) {
          flat = 0;
          drawRest();
          return;
        }
        // Settle into a single flat stack after the last release.
        const whole = denomination(0);
        animate(
          460,
          (t) => {
            flat = t;
            paint(whole, 0);
          },
          () => {
            flat = 1;
            drawRest();
          }
        );
      }
    );
  }
  view.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-ct]');
    if (!session || !btn) return;
    const name = btn.dataset.ct;
    if (name === 'choose') return open();
    if (name === 'tones') return tones();
    if (name === 'exit') return end();
    if (name === 'undo') return commitOne(0, 0.65, -1, false);
    if (name === 'rotate' && canTurn) {
      interrupt();
      forcedScreen = true;
      window.CountDisplay.orient(sideways.matches ? 'portrait' : 'landscape');
      return;
    }
    if (name === 'sound') {
      toggleSound();
      soundButton();
      unlock();
      const home = main.querySelector('[data-action=sound]');
      if (home) {
        home.textContent = soundEnabled ? '音效开' : '音效关';
        home.setAttribute('aria-pressed', soundEnabled);
      }
      return;
    }
    interrupt(false);
    if (name === 'hand' || name === 'wide' || name === 'tall') {
      if (name === 'hand') left = !left;
      else wide = name === 'wide';
      keep();
    } else if (name === 'again') session.n = 0;
    flat = complete() ? 1 : 0;
    display();
    drawRest();
  });
  function clear() {
    interrupt(false);
    session = null;
    list = [];
    if (forcedScreen) {
      forcedScreen = false;
      window.CountDisplay.orient('auto');
    }
    stopPreview();
    if (paper) {
      q('.ct-coins').replaceChildren();
      q('[data-ct=choose]').replaceChildren();
    }
  }
  function end() {
    if (picker.open) picker.close();
    if (view.open) view.close();
    if (session) clear();
  }
  view.addEventListener('close', () => {
    if (!view.open && session) clear();
  });
  picker.addEventListener('close', () => {
    if (!picker.open) {
      if (picker.querySelector('[data-tone]')) stopPreview();
      list = [];
      picker.replaceChildren();
    }
  });
  window.addEventListener('resize', () => {
    if (session) {
      screenButton();
      interrupt();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && session) {
      stopPreview();
      interrupt();
    }
  });
  return { launch, open, end };
})();
