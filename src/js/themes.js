function header(title, detail, button) {
  return `<header class="header"><div><h1>${title}</h1>${detail ? '<p>' + detail + '</p>' : ''}</div>${button || ''}</header>`;
}
Object.assign(icons, {
  palette:
    '<path d="M12 21a9 9 0 1 1 9-9c0 4-2.6 4-5 4-3 0-1 5-4 5Z"/><circle cx="7.3" cy="11" r=".75"/><circle cx="10.5" cy="7" r=".75"/><circle cx="15.6" cy="8.5" r=".75"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  close: '<path d="M6 6l12 12M6 18 18 6"/>',
  upload: '<path d="M12 16V3m-5 5 5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  minus: '<path d="M5 12h14"/>',
});
const dyes = [
  ['香芋紫', '#b19afa'],
  ['蜜桃粉', '#ff9aca'],
  ['天青蓝', '#84bcff'],
  ['薄荷绿', '#6fddbf'],
  ['奶油黄', '#ffd77a'],
  ['杏子橙', '#ffa47e'],
  ['雾霾蓝', '#97a5ea'],
];
const validPair = (pair) =>
  Array.isArray(pair) &&
  pair.length === 2 &&
  pair[0] !== pair[1] &&
  pair.every((i) => Number.isInteger(i) && i >= 0 && i < dyes.length);
function mixPanel() {
  return `<section id="blend" hidden><div class="blend-demo">渐变预览</div>${['起点', '终点'].map((label, n) => `<div class="dyes"><span>${label}</span>${dyes.map(([name, col], i) => `<button type="button" data-end="${n}" data-dye="${i}" aria-label="${label}${name}" style="--sample:${col}">${svg('check')}</button>`).join('')}</div>`).join('')}</section>`;
}

const skins = {
  violet: { name: '经典紫', tint: '#e0dcf8', accent: '#674abd', opacity: 79 },
  rain: {
    name: '雨幕玻璃',
    tint: '#c1d5db',
    accent: '#30566b',
    opacity: 43,
    sky: ['#7b9bad', '#d5e7eb', '#f5f2e7', '#96bbc7'],
    hills: ['#92b2c0', '#6b93a5', '#427186', '#2f5b65'],
  },
  leaf: {
    name: '青禾',
    tint: '#e2edd3',
    accent: '#4d6c31',
    opacity: 64,
    sky: ['#b1cea1', '#e4f1ce', '#fff6dc', '#e2e6ae'],
    hills: ['#ced9a6', '#a6c188', '#83a961', '#53783e'],
  },
  bloom: {
    name: '晚樱',
    tint: '#ffddd8',
    accent: '#a9476a',
    opacity: 66,
    sky: ['#e8b2bf', '#ffded3', '#fff1dc', '#e7b7ce'],
    hills: ['#e9c5cf', '#d59daf', '#be7a95', '#903e6c'],
  },
  mix: { name: '渐变', tint: '#ecd9ff', accent: '#633490', opacity: 70 },
  night: {
    name: '暮咖',
    tint: '#292322',
    accent: '#d8ad89',
    opacity: 65,
    sky: ['#171828', '#473c45', '#bf8366', '#302839'],
    hills: ['#865d59', '#56424b', '#362c39', '#1d1921'],
  },
};
const hasSkin = (value) => Object.hasOwn(skins, value);
const validMedia = (s) =>
  typeof s === 'string' && /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(s);
function validateLook(data, check) {
  const a = data.appearance;
  if (a != null) {
    check(typeof a === 'object' && hasSkin(a.theme));
    check(!a.photo || validMedia(a.photo));
    check(a.pair == null || validPair(a.pair));
    check(Number.isInteger(a.opacity) && a.opacity >= 28 && a.opacity <= 95);
  }
  for (const goal of [...data.goals, ...savedFunds(data)]) {
    check(!goal.cover || validMedia(goal.cover));
    check(goal.focus == null || (Number.isInteger(goal.focus) && goal.focus >= 0 && goal.focus <= 100));
    check(goal.icon == null || typeof goal.icon === 'string');
  }
}
function getLook() {
  const saved = state.appearance || {};
  const theme = hasSkin(saved.theme) ? saved.theme : 'violet';
  return {
    theme,
    pair: validPair(saved.pair) ? [...saved.pair] : [0, 1],
    opacity: saved.opacity ?? skins[theme].opacity,
    photo: validMedia(saved.photo) ? saved.photo : '',
  };
}
// Each wallpaper uses a fixed composition, including in the theme strip.
function landscape(key) {
  const skin = skins[key];
  if (!skin.sky) return '';
  const dark = key === 'night',
    rain = key === 'rain',
    bloom = key === 'bloom',
    leaf = key === 'leaf';
  const [a, b, c, d] = skin.sky,
    [far, mid, close, ink] = skin.hills;
  let seed = 794;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
  const hills = [
    'M0 361L38 343L76 352L135 326L162 331L208 312L222 320L260 307L311 333L338 324L414 350L458 335V510H0Z',
    'M0 416L57 410L103 388L138 383L162 372L221 394L262 391L310 364L325 369L390 340L425 335L455 311V512H0Z',
    'M0 345L28 359L58 372L78 374L147 411L181 419L218 442L274 465L310 491H0Z',
    'M460 373L424 390L376 399L339 432L292 445L276 459L232 479H460Z',
  ];
  const paths = hills
    .map((p, i) => `<path fill="${[far, mid, close, ink][i]}" opacity=".74" d="${p}"/>`)
    .join('');
  const leaves = (side) =>
    repeat(21, () => {
      const x = random() * 140,
        h = 45 + random() * 180,
        curve = random() * 95 - 40;
      return `<path d="M${x} 924q${curve * 0.35 - 4} -${h * 0.65} ${curve} -${h}q${-curve * 0.68} ${h * 0.5} ${5 - curve} ${h}" fill="${random() > 0.5 ? ink : close}" opacity="${0.13 + random() * 0.47}" transform="${side ? 'translate(450) scale(-1 1)' : ''}"/>`;
    });
  const scatter = repeat(rain ? 115 : 68, () => {
    const x = random() * 450,
      y = random() * 906,
      r = random() * 3 + 1;
    if (rain)
      return `<path d="M${x} ${y}l-${2 * r} ${7 * r}" stroke="white" stroke-linecap="round" stroke-width="${r / 3}" opacity="${0.19 + random() * 0.5}"/>`;
    if (bloom)
      return `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 1.9}" transform="rotate(${random() * 155} ${x} ${y})" fill="${r < 2.8 ? '#fff' : '#fff0f6'}" opacity=".65"/>`;
    return `<circle cx="${x}" cy="${y}" r="${dark ? r * 0.42 : r}" fill="#fffde6" opacity="${random() * 0.65 + 0.2}"/>`;
  });
  const ripples = repeat(140, () => {
    const x = random() * 450,
      y = random() * 360 + 474;
    return `<path d="M${x} ${y}h${random() * 45}" opacity="${random() * 0.4}" stroke="#fffbe8" stroke-width="${random() * 1.8}"/>`;
  });
  const water = `<rect y="468" width="450" height="450" fill="url(#lake)"/><g opacity=".35" transform="translate(0 936) scale(1 -1)">${paths}</g>${ripples}`;
  const grass = `<path d="M0 493Q205 386 450 521V901H0" fill="${far}"/><path d="M0 648Q172 689 450 510V910H0Z" fill="${mid}"/><path d="M0 690Q310 598 450 795V910H0" fill="${close}"/>`;
  const picture = `<svg xmlns="http://www.w3.org/2000/svg" width="450" height="900" viewBox="0 0 450 900">
    <defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="${a}"/><stop offset=".6" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>
    <linearGradient id="lake" x2="0" y2="1"><stop stop-color="${c}"/><stop offset="1" stop-color="${d}"/></linearGradient>
    <radialGradient id="halo"><stop stop-color="#fffcdd" stop-opacity=".68"/><stop offset="1" stop-color="#fffbdd" stop-opacity="0"/></radialGradient></defs>
    <rect width="450" height="520" fill="url(#sky)"/>
    <circle cx="333" cy="180" r="148" fill="url(#halo)"/><circle cx="333" cy="180" r="${dark ? 29 : 46}" fill="#fff8da" opacity="${rain ? 0.33 : 0.88}"/>
    ${paths}${leaf ? grass : water}${leaves(false)}${leaves(true)}${scatter}
    </svg>`;
  return 'url("data:image/svg+xml,' + encodeURIComponent(picture) + '")';
}
const backgrounds = Object.fromEntries(Object.keys(skins).map((k) => [k, landscape(k)]));
let activePaper;
function applyLook(look = getLook()) {
  const root = document.documentElement;
  root.dataset.theme = look.theme;
  look.pair.forEach((i, n) => root.style.setProperty(n ? '--to' : '--from', dyes[i][1]));
  root.classList.toggle('glassy', look.theme !== 'violet' || !!look.photo);
  root.classList.toggle('wallpaper', !!look.photo);
  root.style.setProperty('--opacity', look.opacity / 100);
  const bg = $('#wall');
  const next = look.photo || look.theme;
  if (next !== activePaper) {
    activePaper = next;
    bg.style.backgroundImage = look.photo
      ? 'url("' + look.photo + '")'
      : look.theme === 'mix'
        ? 'var(--wash)'
        : backgrounds[look.theme] || 'none';
  }
  $('meta[name="theme-color"]').content = skins[look.theme].tint;
}
function mediaField(id, label, clearLabel) {
  return `<div class="media-field"><input id="${id}" hidden type="file" accept="image/jpeg,image/png,image/webp,image/avif"><button type="button" class="media-pick">${svg('image')}<span>${label}</span></button><button type="button" class="media-clear">${clearLabel}</button></div>`;
}
// Keep uploaded photos inside local backups, with a size cap for browser storage.
async function fitPhoto(file, isWall) {
  if (!/^image\/(png|jpeg|webp|avif)$/.test(file.type)) throw Error('请选择 JPG、PNG、WebP 或 AVIF 图片');
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, (isWall ? 1920 : 1360) / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.width * scale));
    c.height = Math.max(1, Math.round(img.height * scale));
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#eee8e1';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, c.width, c.height);
    let pic;
    for (const q of [0.9, 0.81, 0.72, 0.64]) {
      pic = c.toDataURL('image/webp', q);
      if (pic.length < (isWall ? 460000 : 230000)) break;
    }
    if (!validMedia(pic)) throw Error();
    return pic;
  } catch {
    throw Error('图片读取失败，请换一张照片再试');
  } finally {
    URL.revokeObjectURL(url);
  }
}
function wirePhoto(id, get, set) {
  const field = $('#' + id),
    container = field.parentNode;
  const add = container.querySelector('.media-pick'),
    remove = container.querySelector('.media-clear');
  const confirm = form.querySelector('[type=submit]');
  const span = add.querySelector('span'),
    initial = span.textContent;
  function sync() {
    span.textContent = get() ? (id === 'wall-file' ? '更换背景图' : '更换封面') : initial;
    remove.hidden = !get();
  }
  sync();
  add.onclick = () => field.click();
  remove.onclick = () => {
    set('');
    sync();
    $('#form-error').textContent = '';
  };
  field.onchange = async () => {
    const file = field.files[0];
    if (!file) return;
    const message = $('#form-error');
    message.textContent = '';
    confirm.disabled = add.disabled = remove.disabled = true;
    span.textContent = '正在读取…';
    try {
      const data = await fitPhoto(file, id === 'wall-file');
      if (!dialog.open || !field.isConnected) return;
      set(data);
    } catch (e) {
      message.textContent = e.message;
    } finally {
      field.value = '';
      confirm.disabled = add.disabled = remove.disabled = false;
      sync();
    }
  };
}
function openThemes() {
  const temp = getLook();
  const buttons = Object.entries(skins)
    .map(
      ([
        key,
        item,
      ]) => `<button class="skin" data-skin="${key}" type="button" aria-pressed="${temp.theme === key}" style="--sample:${item.accent}">
    <span class="swatch"><i></i><b>${svg('check')}</b></span><span>${item.name}</span></button>`
    )
    .join('');
  openForm(
    '主题与背景',
    `<div class="swatches">${buttons}</div>${mixPanel()}
    <div class="wall-row"><span class="wall-sample"></span>${mediaField('wall-file', '上传背景图', '移除背景')}</div>
    <div class="veil"><label for="veil">玻璃透明度</label><output id="veil-value"></output><input type="range" id="veil" min="5" max="72" step="1" value="${100 - temp.opacity}"></div>
    <small class="local">照片只保存在本机，导出账本时会一并备份。</small>`,
    '应用主题',
    () => {
      commit((next) => {
        next.appearance = temp;
      });
    },
    'theme'
  );
  function refresh() {
    applyLook(temp);
    const blend = $('#blend');
    blend.hidden = temp.theme !== 'mix';
    for (const b of blend.querySelectorAll('button')) {
      const n = Number(b.dataset.end),
        k = Number(b.dataset.dye);
      b.setAttribute('aria-pressed', temp.pair[n] === k);
      b.onclick = () => {
        if (temp.pair[1 - n] === k) temp.pair.reverse();
        else temp.pair[n] = k;
        refresh();
      };
    }
    const plain = temp.theme === 'violet' && !temp.photo;
    $('.veil').hidden = plain;
    $('#veil').value = 100 - temp.opacity;
    $('#veil-value').textContent = 100 - temp.opacity + '%';
    $('.wall-sample').style.backgroundImage = $('#wall').style.backgroundImage;
    for (const btn of form.querySelectorAll('.skin'))
      btn.setAttribute('aria-pressed', String(temp.theme === btn.dataset.skin));
  }
  for (const btn of form.querySelectorAll('.skin')) {
    const key = btn.dataset.skin;
    if (backgrounds[key]) btn.querySelector('.swatch').style.backgroundImage = backgrounds[key];
    btn.onclick = () => {
      if (key === temp.theme) return;
      temp.theme = key;
      temp.opacity = skins[key].opacity;
      refresh();
    };
  }
  wirePhoto(
    'wall-file',
    () => temp.photo,
    (value) => {
      temp.photo = value;
      refresh();
    }
  );
  $('#veil').oninput = (event) => {
    temp.opacity = 100 - Number(event.target.value);
    refresh();
  };
  dialog.addEventListener('close', () => applyLook(), { once: true });
  refresh();
}
