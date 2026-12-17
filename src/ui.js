import * as THREE from 'three';
import { COUNTIES, FACTS, FARMS, NATIONAL_STATS, REGIONS, SITE, TYPES } from './data.js';
import { $, pad, reduceMotion } from './util.js';
import { BIRD, HOME, camera, controls, renderer, scene, stage } from './core.js';
import { board, entById, ents } from './farms.js';
import { PRESETS, setPreset, weather } from './lighting.js';
import { pushLog } from './log.js';
import { rain, state, toast } from './simulation.js';
import { Q, setQuality } from './quality.js';
import { hold, musicAvailable, onMusicChange, setMusic } from './audio.js';

// ================= floating labels =================
const labelBox = $('#labels');
for (const e of ents) {
  const f = e.farm;
  const el = document.createElement('button');
  el.className = 'tag';
  const tMeta = TYPES[f.type];
  el.innerHTML = `<i style="background:${tMeta.color}"></i><b>${f.county.slice(0, 2)}</b>${f.name}`
    + (f.music ? '<span class="badge-mini">♪</span>' : '')
    + (f.blackPig ? '<span class="badge-mini">黑豬</span>' : '');
  el.onclick = () => select(e.id);
  el.onmouseenter = () => setHover(e);
  el.onmouseleave = () => setHover(null);
  e.tag = el;
  labelBox.append(el);
}

const v3 = new THREE.Vector3();
function updateLabels() {
  const w = stage.clientWidth, h = stage.clientHeight;
  const shown = [];
  for (const e of ents) {
    const show = e === state.sel || e === state.hover || state.found.has(e) || !state.found.size;
    e.g.getWorldPosition(v3);
    v3.y += 5.2;
    v3.project(camera);
    const vis = show && v3.z < 1 && Math.abs(v3.x) < 1.08 && Math.abs(v3.y) < 1.08;
    e.tag.style.display = vis ? '' : 'none';
    if (!vis) continue;
    if (!e.tag._w) { e.tag._w = e.tag.offsetWidth; e.tag._hgt = e.tag.offsetHeight; }
    shown.push({ e, x: (v3.x + 1) / 2 * w, y: (1 - v3.y) / 2 * h });
  }
  shown.sort((a, b) => b.y - a.y);
  const placed = [];
  for (const s of shown) {
    const tw = s.e.tag._w, th = s.e.tag._hgt;
    for (let guard = 0; guard < 12; guard++) {
      const hit = placed.find(p => Math.abs(p.x - s.x) < (p.w + tw) / 2 + 3 && Math.abs(p.y - s.y) < th + 3);
      if (!hit) break;
      s.y = hit.y - th - 4;
    }
    placed.push({ x: s.x, y: s.y, w: tw });
    const tf = `translate(${Math.round(s.x)}px, ${Math.round(s.y)}px) translate(-50%, -100%)`;
    if (s.e.tag._tf !== tf) s.e.tag.style.transform = s.e.tag._tf = tf;
  }
}

// ================= camera & picking =================
const tween = { active: false };
function flyTo(pos, target, dur = 1.25) {
  if (reduceMotion) dur = .001;
  Object.assign(tween, {
    active: true, t: 0, dur,
    p0: camera.position.clone(), t0: controls.target.clone(),
    p1: pos.clone(), t1: target.clone(),
  });
}
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

const marker = new THREE.Mesh(
  new THREE.TorusGeometry(5.6, .35, 8, 36),
  new THREE.MeshBasicMaterial({ color: '#d95830' })
);
marker.rotation.x = Math.PI / 2;
marker.visible = false;
scene.add(marker);

function setHover(e) {
  state.hover = e;
  renderer.domElement.style.cursor = e ? 'pointer' : '';
  for (const x of ents) x.tag?.classList.toggle('hot', x === e || x === state.sel);
  document.querySelectorAll('#list li[data-id]').forEach(li => li.classList.toggle('hot', !!e && li.dataset.id === e.id));
}

const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
const hitBoxes = ents.map(e => e.hit);
function entAt(ev) {
  const rect = renderer.domElement.getBoundingClientRect();
  ndc.set((ev.clientX - rect.left) / rect.width * 2 - 1, -(ev.clientY - rect.top) / rect.height * 2 + 1);
  ray.setFromCamera(ndc, camera);
  return ray.intersectObjects(hitBoxes, false)[0]?.object.userData.ent ?? null;
}

let down = null, moveEv = null;
renderer.domElement.addEventListener('pointermove', ev => {
  if (down) return;
  if (!moveEv) {
    requestAnimationFrame(() => {
      if (!moveEv) return;
      const e = entAt(moveEv);
      moveEv = null;
      if (e !== state.hover) setHover(e);
    });
  }
  moveEv = ev;
});
renderer.domElement.addEventListener('pointerdown', ev => {
  down = { x: ev.clientX, y: ev.clientY };
  tween.active = false;
});
renderer.domElement.addEventListener('pointerup', ev => {
  if (down && Math.hypot(ev.clientX - down.x, ev.clientY - down.y) < 5) {
    const e = entAt(ev);
    if (e) select(e.id);
  }
  down = null;
});

// ================= URL hash routing =================
let routing = false;
function setHash(h) {
  if (routing || decodeURIComponent(location.hash.slice(1)) === h) return;
  history.pushState(null, '', h ? '#' + h : location.pathname + location.search);
}
function route(h) {
  routing = true;
  if (entById.has(h)) select(h);
  else if (h.startsWith('county:')) {
    const cname = h.slice(7);
    if (COUNTIES.some(c => c.name === cname)) selectCounty(cname);
    else goHome();
  } else {
    goHome();
  }
  routing = false;
}
window.addEventListener('popstate', () => route(decodeURIComponent(location.hash.slice(1))));

function select(id) {
  const e = entById.get(id);
  if (!e) return;
  setHash(id);
  state.sel = e;
  state.tourIndex = ents.indexOf(e);
  setBird(false);
  const p = new THREE.Vector3();
  e.g.getWorldPosition(p);
  flyTo(p.clone().add(new THREE.Vector3(-22, 26, 36)), p);
  board.userData.draw(e.farm.county);
  renderDetail(e);
  if (document.body.classList.contains('list-off')) toggleList(true);
  setHover(state.hover);
}

function selectCounty(countyName) {
  const c = COUNTIES.find(x => x.name === countyName);
  if (!c) return;
  setHash(`county:${c.name}`);
  state.sel = null;
  setBird(false);
  board.userData.draw(c.name);
  flyTo(new THREE.Vector3(c.x - 42, 68, c.z + 75), new THREE.Vector3(c.x, 4, c.z));

  const countyFarms = ents.filter(e => e.farm.county === c.name);
  const d = $('#detail');
  d.innerHTML = `<button class="back">← 返回牧場索引</button>
    <div class="dnum">#${pad(c.rank)}</div>
    <h2>${c.name}</h2>
    <span class="team"><i style="background:${c.color}"></i>農業部 113 年底養豬統計</span>
    <p>${c.note}</p>
    <dl>
      <dt>在養頭數</dt><dd>${c.pigs.toLocaleString()} 頭</dd>
      <dt>全國佔比</dt><dd>${c.share}%</dd>
      <dt>指標牧場</dt><dd>${countyFarms.length ? `${countyFarms.length} 座收錄牧場` : '詳見其他縣市'}</dd>
    </dl>
    ${countyFarms.length ? `<h3>本縣市收錄牧場</h3><div class="mates">${countyFarms.map(x => `<button data-id="${x.id}">${pad(x.farm.num)} ${x.farm.name}</button>`).join('')}</div>` : ''}
    <button class="cta" id="btnFlyBoard">飛向海上統計看板</button>`;

  d.querySelector('.back').onclick = goHome;
  d.querySelectorAll('.mates button').forEach(b => b.onclick = () => select(b.dataset.id));
  d.querySelector('#btnFlyBoard').onclick = () => {
    flyTo(new THREE.Vector3(-42, 24, -18), new THREE.Vector3(-74, 14, -64));
  };
  d.hidden = false;
  $('#index').hidden = true;
  $('#side').scrollTop = 0;
  if (document.body.classList.contains('list-off')) toggleList(true);
}

function deselect() {
  state.sel = null;
  $('#detail').hidden = true;
  $('#index').hidden = false;
  renderList();
  setHover(null);
}

function goHome() {
  setHash('');
  deselect();
  setBird(false);
  board.userData.draw(null);
  flyTo(HOME.pos, HOME.target);
}

function setBird(on) {
  const btn = document.querySelector('[data-mode=bird]');
  btn.classList.toggle('on', on);
  btn.setAttribute('aria-pressed', on);
  if (on) flyTo(BIRD.pos, BIRD.target);
}

// ================= sidebar header & summary =================
$('#brandBig').innerHTML = SITE.brand.big.join('<br>');
$('#brandSub').innerHTML = `${SITE.brand.sub[0]} <span>${SITE.brand.sub[1]}</span>`;
$('#eyebrow').textContent = SITE.eyebrow;
$('#headline').textContent = SITE.headline;
$('#introLine').textContent = SITE.intro;
$('#half').innerHTML = `<b>TAIWAN PIGS</b> 全台 ${FARMS.length} 座指標牧場・在養 ${(NATIONAL_STATS.totalPigs / 10000).toFixed(1)} 萬頭・<small>前六大縣市佔 ${NATIONAL_STATS.top6SharePct}%</small>`;

function renderScoreCard() {
  const maxPigs = COUNTIES[0].pigs;
  const rows = COUNTIES.slice(0, 6).map(c => `
    <button class="brow" data-county="${c.name}" title="點選聚焦 ${c.name}">
      <span class="cname">${c.name}</span>
      <span class="track"><span class="fill" style="width:${(c.pigs / maxPigs * 100).toFixed(1)}%;background:${c.color}"></span></span>
      <span class="cval">${(c.pigs / 10000).toFixed(1)}萬 (${c.share}%)</span>
    </button>
  `).join('');

  $('#score').innerHTML = `
    <div class="cap"><span><b>全台養豬概況</b>・${NATIONAL_STATS.surveyLabel}</span></div>
    <div class="kpis">
      <div class="kpi"><b>520.7萬</b><small>在養總頭數</small></div>
      <div class="kpi"><b>5,664場</b><small>登記養豬場</small></div>
      <div class="kpi"><b>87.56%</b><small>前六縣市佔比</small></div>
    </div>
    <div class="bars">${rows}</div>
  `;
  $('#score').querySelectorAll('.brow').forEach(btn => {
    btn.onclick = () => selectCounty(btn.dataset.county);
  });
}
renderScoreCard();

// ================= list & search =================
const norm = s => String(s).toLowerCase().replace(/\s+/g, '');
const farmSearchText = f => [
  f.name, f.brand, f.county, f.township, REGIONS[f.region].name, TYPES[f.type].label,
  f.scale, f.breed, f.summary, ...f.tags, ...f.certs, ...(f.aliases ?? []),
  f.biogas ? '沼氣綠能光電' : '', f.blackPig ? '黑豬' : '', f.music ? '古典音樂' : '',
].join(' ');

function farmRow(e) {
  const f = e.farm;
  const tMeta = TYPES[f.type];
  return `<li data-id="${e.id}" tabindex="0" role="button">
    <span class="num">${pad(f.num)}</span>
    <span class="info">
      <span class="name">${f.name}<span class="badge type" style="background:${tMeta.color}">${tMeta.label}</span>${f.music ? '<span class="badge music">♪ 古典樂</span>' : ''}${f.blackPig ? '<span class="badge black">黑豬</span>' : ''}</span>
      <span class="subline">${f.county}${f.township}・${f.brand}</span>
    </span>
    <span class="cnt">↗</span>
  </li>`;
}

function renderList() {
  const q = norm($('#search').value.trim());
  const list = $('#list');
  let html = '';

  state.found = new Set(q ? ents.filter(e => norm(farmSearchText(e.farm)).includes(q)) : []);

  if (q) {
    const matchedFarms = ents.filter(e => state.found.has(e));
    if (matchedFarms.length) {
      html += `<li class="head">符合的牧場（${matchedFarms.length}）</li>` + matchedFarms.map(farmRow).join('');
    }
    const matchedCounties = COUNTIES.filter(c => norm(c.name + c.note).includes(q));
    if (matchedCounties.length) {
      html += `<li class="head">相關縣市統計</li>` + matchedCounties.map(c => `
        <li data-county="${c.name}" tabindex="0" role="button">
          <span class="num">#${c.rank}</span>
          <span class="info">
            <span class="name">${c.name}</span>
            <span class="subline">${c.pigs.toLocaleString()} 頭・全國佔比 ${c.share}%</span>
          </span>
          <span class="cnt">↗</span>
        </li>
      `).join('');
    }
  } else if (state.tab === 'all') {
    for (const rk of ['north', 'central', 'south', 'east']) {
      const groupEnts = ents.filter(e => e.farm.region === rk);
      if (!groupEnts.length) continue;
      html += `<li class="head"><span class="dot" style="background:${REGIONS[rk].color}"></span>${REGIONS[rk].name}地區（${groupEnts.length}）</li>`
        + groupEnts.map(farmRow).join('');
    }
  } else if (state.tab === 'biogas') {
    const bioEnts = ents.filter(e => e.farm.biogas || e.farm.type === 'biogas');
    html += `<li class="head"><span class="dot" style="background:#278a82"></span>沼氣發電・光電・淨零循環（${bioEnts.length}）</li>`
      + bioEnts.map(farmRow).join('');
  } else if (state.tab === 'brand') {
    const brandEnts = ents.filter(e => ['brand', 'blackpig', 'tourism', 'net'].includes(e.farm.type) || e.farm.blackPig);
    html += `<li class="head"><span class="dot" style="background:#d95830"></span>台灣精品品牌豬與特色黑豬（${brandEnts.length}）</li>`
      + brandEnts.map(farmRow).join('');
  } else {
    html += `<li class="head">台灣養豬產業轉型重點</li>`;
    html += NATIONAL_STATS.trends.map(tr => `
      <li class="chips"><div class="stat-card"><h4>${tr.title}</h4><p>${tr.desc}</p></div></li>
    `).join('');
    html += `<li class="head">各縣市養豬頭數完整排行</li>`;
    html += COUNTIES.map(c => `
      <li data-county="${c.name}" tabindex="0" role="button">
        <span class="num">${pad(c.rank)}</span>
        <span class="info">
          <span class="name">${c.name}</span>
          <span class="subline">${c.pigs.toLocaleString()} 頭・全國 ${c.share}%</span>
        </span>
        <span class="cnt">查看 ↗</span>
      </li>
    `).join('');
  }

  list.innerHTML = html || '<li class="empty">找不到符合的牧場或縣市</li>';
}

$('#list').addEventListener('click', ev => {
  const li = ev.target.closest('li[data-id]');
  if (li) { select(li.dataset.id); return; }
  const cli = ev.target.closest('li[data-county]');
  if (cli) selectCounty(cli.dataset.county);
});
$('#list').addEventListener('mouseover', ev => {
  const li = ev.target.closest('li[data-id]');
  setHover(li ? entById.get(li.dataset.id) : null);
});
$('#list').addEventListener('mouseleave', () => setHover(null));
$('#list').addEventListener('keydown', ev => {
  if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches('li[tabindex]')) {
    ev.preventDefault();
    ev.target.click();
  }
});
$('#search').addEventListener('input', renderList);
document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => {
  state.tab = b.dataset.tab;
  document.querySelectorAll('.tabs button').forEach(x => {
    const on = x === b;
    x.classList.toggle('on', on);
    x.setAttribute('aria-selected', on);
  });
  renderList();
});

function renderDetail(e) {
  const f = e.farm;
  const rMeta = REGIONS[f.region];
  const tMeta = TYPES[f.type];
  const peers = ents.filter(x => x !== e && (x.farm.county === f.county || x.farm.region === f.region)).slice(0, 6);
  const nextEnt = ents[(ents.indexOf(e) + 1) % ents.length];

  const d = $('#detail');
  d.innerHTML = `
    <button class="back">← 返回牧場索引</button>
    <div class="dnum">${pad(f.num)}</div>
    <h2>${f.name}</h2>
    <span class="team"><i style="background:${tMeta.color}"></i>${tMeta.label}・${rMeta.name}地區</span>
    <div class="chips-row">${f.tags.map(t => `<span class="badge">${t}</span>`).join('')}</div>
    <p>${f.summary}</p>
    <dl>
      <dt>所在位置</dt><dd>${f.county} ${f.township}</dd>
      <dt>代表品牌</dt><dd>${f.brand}</dd>
      <dt>飼養規模</dt><dd>${f.scale}</dd>
      <dt>主力品種</dt><dd>${f.breed}</dd>
      <dt>認證特色</dt><dd>${f.certs.join('・')}</dd>
    </dl>
    <h3>牧場亮點</h3>
    <ul style="margin:0;padding-left:18px;color:var(--muted);font-size:13.5px;line-height:1.8">
      ${f.highlights.map(h => `<li>${h}</li>`).join('')}
    </ul>
    ${peers.length ? `<h3>同區／鄰近牧場</h3><div class="mates">${peers.map(x => `<button data-id="${x.id}">${x.farm.county.slice(0, 2)}｜${x.farm.name}</button>`).join('')}</div>` : ''}
    <button class="cta" id="btnNextFarm">下一座：${nextEnt.farm.name} →</button>
  `;

  d.querySelector('.back').onclick = goHome;
  d.querySelectorAll('.mates button').forEach(b => b.onclick = () => select(b.dataset.id));
  d.querySelector('#btnNextFarm').onclick = () => select(nextEnt.id);
  d.hidden = false;
  $('#index').hidden = true;
  $('#side').scrollTop = 0;
}

// ================= toolbar & controls =================
function setTimePreset(name) {
  if (!PRESETS[name]) return;
  setPreset(PRESETS[name]);
  document.querySelectorAll('[data-time]').forEach(x => {
    const on = x.dataset.time === name;
    x.classList.toggle('on', on);
    x.setAttribute('aria-pressed', on);
  });
}

const isPhone = () => matchMedia('(max-width: 900px)').matches;
document.querySelectorAll('[data-time]').forEach(b => b.onclick = () => {
  const all = [...document.querySelectorAll('[data-time]')];
  const pick = isPhone() && b.classList.contains('on') ? all[(all.indexOf(b) + 1) % all.length] : b;
  setTimePreset(pick.dataset.time);
});

function setMode(mode, on) {
  const btn = document.querySelector(`[data-mode=${mode}]`);
  if (mode === 'tour') {
    state.tourIndex = (state.tourIndex + 1) % ents.length;
    const next = ents[state.tourIndex];
    select(next.id);
    pushLog('巡覽', `前往 ${next.farm.county}${next.farm.township}「${next.farm.name}」`);
    return;
  }
  on ??= !btn.classList.contains('on');
  if (mode === 'bird') return on ? setBird(true) : goHome();
  btn.classList.toggle('on', on);
  btn.setAttribute('aria-pressed', on);
  if (mode === 'tags') document.body.classList.toggle('tags-off', !on);
  if (mode === 'traffic') state.traffic = on;
  if (mode === 'pigs') state.pigs = on;
  if (mode === 'log') document.body.classList.toggle('log-on', on);
  if (mode === 'pause') {
    state.paused = on;
    hold('pause', on);
    document.body.classList.toggle('paused', on);
    btn.querySelector('span').textContent = on ? '播放' : '暫停';
  }
}
document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => setMode(b.dataset.mode));

function setRain(on, quiet = false) {
  weather.rain = !!on;
  $('#btnRain').classList.toggle('on', weather.rain);
  $('#btnRain').setAttribute('aria-pressed', weather.rain);
  rain.visible = weather.rain;
  if (weather.rain && !quiet) {
    toast('豪雨／颱風防疫警戒！<small>密閉負壓水簾豬舍與防疫排水系統啟動</small>', 2600);
    pushLog('氣象', '豪雨來襲，各現代化水簾與高床豬舍同步啟動防潮與廢水分流');
  }
}
$('#btnRain').onclick = () => setRain(!weather.rain);

function toggleList(on) {
  on ??= document.body.classList.contains('list-off');
  document.body.classList.toggle('list-off', !on);
  $('#btnList').setAttribute('aria-expanded', on);
}
$('#btnHome').onclick = goHome;

const mBtn = $('#btnMusic');
musicAvailable.then(ok => { if (!ok) mBtn.hidden = true; });
onMusicChange(({ enabled, held }) => {
  mBtn.classList.toggle('on', enabled);
  mBtn.classList.toggle('held', enabled && held);
  mBtn.setAttribute('aria-pressed', enabled);
  $('#musicNow').textContent = !enabled ? '點我播放' : held ? '已暫停' : '望春風播放中';
});
try {
  if (!localStorage.getItem('pig-music-tried')) mBtn.classList.add('hint');
} catch {
  mBtn.classList.add('hint');
}
mBtn.onclick = () => {
  if (mBtn.classList.contains('hint')) {
    mBtn.classList.remove('hint');
    try { localStorage.setItem('pig-music-tried', '1'); } catch {}
  }
  const on = !mBtn.classList.contains('on');
  setMusic(on);
  if (on) toast('♪ 望春風播放中<small>鄧雨賢經典台灣民謠・牧場舒壓配樂</small>', 1700);
};
document.addEventListener('visibilitychange', () => hold('hidden', document.hidden));

document.querySelectorAll('[data-mode]:not([data-mode=tour])').forEach(b => b.setAttribute('aria-pressed', b.classList.contains('on')));
document.querySelectorAll('[data-time]').forEach(b => b.setAttribute('aria-pressed', b.classList.contains('on')));
$('#btnRain').setAttribute('aria-pressed', weather.rain);

const qSel = $('#quality');
qSel.value = Q.choice;
$('#qualityNow').textContent = { low: '低', medium: '中', high: '高' }[Q.tier];
qSel.onchange = () => setQuality(qSel.value);

function toggleUI(min) {
  min ??= !document.body.classList.contains('ui-min');
  document.body.classList.toggle('ui-min', min);
  try { localStorage.setItem('pig-ui-min', min ? '1' : ''); } catch {}
}
$('#btnUI').onclick = () => toggleUI();
document.addEventListener('keydown', ev => {
  if (ev.target.closest('input, textarea') || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  if ((ev.key === 'h' || ev.key === 'H') && $('#help').hidden) toggleUI();
});
try { if (localStorage.getItem('pig-ui-min')) toggleUI(true); } catch {}
$('#btnList').onclick = () => toggleList();
$('#sideClose').onclick = () => { toggleList(false); $('#btnList').focus(); };

function openHelp() { $('#help').hidden = false; $('#help .box').focus(); }
function closeHelp() { $('#help').hidden = true; $('#btnHelp').focus(); }
$('#btnHelp').onclick = openHelp;
$('#help').onclick = ev => { if (ev.target === ev.currentTarget || ev.target.closest('.close')) closeHelp(); };
$('#help').addEventListener('keydown', ev => {
  if (ev.key === 'Escape') { ev.preventDefault(); closeHelp(); return; }
  if (ev.key !== 'Tab') return;
  const items = [...$('#help').querySelectorAll('button, select, [href], input')].filter(el => !el.disabled);
  const first = items[0], last = items.at(-1);
  if (ev.shiftKey && (document.activeElement === first || document.activeElement === $('#help .box'))) {
    ev.preventDefault(); last.focus();
  } else if (!ev.shiftKey && document.activeElement === last) {
    ev.preventDefault(); first.focus();
  }
});
document.body.classList.add('log-on');

// ================= rotating facts =================
let factI = 3, nextFact = 6;
FACTS.slice(0, 3).forEach(f => pushLog(...f));
function tickFacts(t) {
  if (t > nextFact) {
    pushLog(...FACTS[factI++ % FACTS.length]);
    nextFact = t + 6;
  }
}

export {
  updateLabels, tween, ease, marker, flyTo,
  renderList, select, selectCounty, goHome, setBird,
  setTimePreset, setRain, setMode, toggleList, tickFacts, route,
};
