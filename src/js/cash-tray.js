// A before-snapshot lets older ledgers recover the order of surviving deposits.
// Keep just the visible surface of large stacks, without expanding full balances.
function surfacePieces() {
  const remaining = fundNotes(activeKey).slice(0, visibleKeys.length);
  const papers = [];
  const coins = [];
  if (!piled) {
    remaining.forEach((count, index) => {
      const group = index < 6 ? papers : coins;
      const maxLayers = index < 6 ? 12 : 5;
      for (let serial = Math.max(1, count - maxLayers + 1); serial <= count; serial++) {
        group.push({ index, serial, key: index + '-' + serial });
      }
    });
    return { papers, coins };
  }
  function collect(previous) {
    for (let index = remaining.length - 1; index >= 0; index--) {
      const group = index < 6 ? papers : coins;
      const limit = index < 6 ? 48 : 16;
      const floor = previous?.[index] || 0;
      while (remaining[index] > floor && group.length < limit) {
        const serial = remaining[index]--;
        group.push({ index, serial, key: index + '-' + serial });
      }
      remaining[index] = Math.min(remaining[index], floor);
    }
  }
  for (let i = state.moves.length - 1; i >= 0; i--) {
    if (
      (papers.length === 48 || !remaining.slice(0, 6).some(Boolean)) &&
      (coins.length === 16 || !remaining.slice(6).some(Boolean))
    )
      break;
    const entry = state.moves[i];
    if (entry.reversed || entry.type === 'reverse') continue;
    if ((entry.fundKey || 'free') !== activeKey) {
      if (activeKey === 'free' && ['allocate', 'reclaim'].includes(entry.type)) break;
      continue;
    }
    if (!entry.before || !isSavings(entry)) break;
    collect(entry.before);
  }
  collect(null);
  return { papers: papers.reverse(), coins: coins.reverse() };
}

const noteRatios = [
  2.171945701357466, 2.1447721179624666, 2.0546875, 2, 2.2646153846153845, 2.020779220779221,
];
const coinSpots = [
  [81, 66],
  [68, 70],
  [76, 70],
  [84, 62],
  [69, 66],
  [74, 65],
  [79, 68],
  [85, 64],
];
function poseFor(piece, layer, size) {
  const { index, serial } = piece;
  const coin = index >= 6;
  if (!piled) {
    if (coin)
      return {
        x: 22 + (index - 6) * 28,
        y: 83.7 - layer * 0.28,
        width: [12, 11, 10][index - 6],
        angle: 0,
        tilt: 0.78,
      };
    return {
      x: index % 2 ? 73 : 27,
      y: 18 + Math.floor(index / 2) * 24 - layer * 0.22,
      width: 39,
      angle: 0,
      tilt: 0.92,
    };
  }
  if (coin) {
    const [x, y] = coinSpots[layer % coinSpots.length];
    return {
      x: x + (layer >= 8 ? -4 : 0),
      y: y - Math.floor(layer / 8) * 1.7,
      width: [15, 13.7, 12.4][index - 6],
      angle: 0,
      tilt: 0.57,
    };
  }
  const phase = serial * 2.41 + index * 4.71;
  const drift = Math.min(1, layer / 6);
  const x = 50 + drift * ([0, -5, -3, 5, -5, 6][index] + Math.sin(phase) * 2.25);
  const height = Math.min(18, (size - 1) * 0.39);
  const y = 49 - (layer * height) / Math.max(size - 1, 1) + Math.cos(phase) * 1.25;
  const angle = [-18, -11, -20, -13, -22, -9][index] + Math.cos(phase * 0.81) * 4;
  return { x, y, width: 73 - index * 0.35, angle, tilt: 0.62 };
}

function makePiece(piece) {
  const value = keys[piece.index];
  const coin = coinDenominations[value];
  const element = document.createElement('button');
  element.type = 'button';
  element.className = 'note ' + (coin ? 'coin' : 'photo');
  element.dataset.note = piece.index;
  element.dataset.piece = piece.key;
  element.setAttribute('aria-label', (coin?.label || yuan(value)) + '，可拖动');
  element.tabIndex = -1;
  if (coin) {
    element.innerHTML = renderCoinFace(value, coin);
    element.style.setProperty('--spin', ((piece.serial * 73) % 155) - 78 + 'deg');
  } else {
    const image = new Image();
    image.src = faceImages[value];
    image.alt = '';
    image.draggable = false;
    element.append(image);
    element.style.setProperty('--ratio', noteRatios[piece.index]);
  }
  return element;
}
function landPiece(element, delay, height) {
  const coin = element.classList.contains('coin');
  const above = -((height * parseFloat(element.style.top)) / 100 + element.offsetHeight * 0.75);
  const frames = coin
    ? [
        { translate: '-13px ' + above + 'px', scale: '1.04 1.45', rotate: '-28deg' },
        { translate: '-2px 0px', scale: '1 .94', rotate: '-6deg', offset: 0.57 },
        { translate: '1px -9px', scale: '1 1.12', rotate: '5deg', offset: 0.74 },
        { translate: '0px 0px', scale: '1', rotate: '0deg' },
      ]
    : [
        {
          translate: '-3% ' + above + 'px',
          rotate: '3deg',
          scale: '1.07',
          easing: 'cubic-bezier(.18,.5,.34,.92)',
        },
        { translate: '1% -4px', rotate: '-1deg', scale: '1.015', offset: 0.78 },
        { translate: '0px 1px', rotate: '0deg', scale: '1', offset: 0.93 },
        { translate: '0px 0px', rotate: '0deg', scale: '1' },
      ];
  element.animate(frames, { duration: coin ? 260 : 245, delay, fill: 'backwards' });
  if (coin)
    element
      .querySelector('img')
      .animate([{ rotate: '-138deg' }, { rotate: '0deg' }], { duration: 220, delay, easing: 'ease-out' });
}

function updatePile({ deposited = false, transition = false } = {}) {
  const tray = $('#canvas .notes');
  if (!tray) return;
  const { papers, coins } = surfacePieces();
  const pieces = papers.concat(coins);
  const old = new Map(Array.from(tray.children, (node) => [node.dataset.piece, node]));
  const animate = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const arrivals = [];
  const moved = [];
  const groups = new Map();
  for (const piece of pieces) {
    const group = piled ? (piece.index < 6 ? 'paper' : 'coin') : piece.index;
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(piece);
  }
  tray.classList.toggle('piled', piled);
  for (const group of groups.values()) {
    for (const [position, piece] of group.entries()) {
      const retained = old.get(piece.key);
      const element = retained || makePiece(piece);
      const canBrowse = piled && (piece.index < 6 || papers.length < 2);
      const layer = canBrowse ? (position + pileOffset) % group.length : position;
      const pose = poseFor(piece, layer, group.length);
      if (retained && transition && animate) moved.push([element, element.getBoundingClientRect()]);
      if (transition) element.style.translate = '';
      element.style.left = pose.x + '%';
      element.style.top = pose.y + '%';
      element.style.width = pose.width + '%';
      element.style.setProperty('--angle', pose.angle + 'deg');
      element.style.setProperty('--tilt', pose.tilt);
      element.style.zIndex = layer + 1 + (piece.index >= 6 ? 55 : 0);
      element.tabIndex = layer === group.length - 1 ? 0 : -1;
      if (retained) old.delete(piece.key);
      else {
        tray.append(element);
        if (deposited) arrivals.push({ element, index: piece.index });
      }
    }
  }
  for (const node of old.values()) node.remove();
  if (!pieces.length) tray.innerHTML = '<p class="empty">点下面的钞票，放进第一笔钱</p>';
  const canFlip = piled && (papers.length > 1 || coins.length > 1);
  $('#canvas .flip').hidden = !canFlip;
  $('#canvas .canvas-hint').textContent = !pieces.length
    ? ''
    : (canFlip ? '上滑翻看 · ' : '') + (piled ? '点一下散开' : '点一下收拢') + ' · 长按拖动';
  for (const [element, before] of moved) {
    const after = element.getBoundingClientRect();
    const dx = before.left + before.width / 2 - after.left - after.width / 2;
    const dy = before.top + before.height / 2 - after.top - after.height / 2;
    element.animate(
      [
        { translate: dx + 'px ' + dy + 'px', scale: before.width / after.width },
        { translate: '0px 0px', scale: 1 },
      ],
      { duration: 275, easing: 'ease-out' }
    );
  }
  const drops = arrivals.slice(-10);
  const interval = drops.length <= 5 ? 95 : 68;
  for (const [step, drop] of drops.entries()) {
    drop.delay = step * interval;
    if (animate) landPiece(drop.element, drop.delay, tray.clientHeight);
  }
  depositSounds(drops);
}

function flipPile(direction) {
  const tray = $('#canvas .notes');
  if (!tray || !piled) return;
  const papers = [...tray.querySelectorAll('.photo')];
  const group = papers.length > 1 ? papers : [...tray.querySelectorAll('.coin')];
  if (group.length < 2) return;
  const previous = group.find((item) => item.tabIndex === 0);
  pileOffset += direction;
  if (pileOffset < 0) pileOffset = group.length - 1;
  updatePile();
  const current = group.find((item) => item.tabIndex === 0);
  if (previous === document.activeElement) current.focus({ preventScroll: true });
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  current.animate(
    [
      { translate: '0px -18%', rotate: '-4deg' },
      { translate: '0px 0px', rotate: '0deg' },
    ],
    { duration: 195, easing: 'ease-out' }
  );
}
