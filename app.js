import { createEngine } from './engine.js';
import { EX, MUS, MUS_SCI, ROLE, WEEKS, PLAN, POOL, ROUTINES, CONDS, SWAPS, FOCUS, GROUPS } from './exercises.js';
import * as P from './progression.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const KEY = 'santa-app-v1';
let S; try { S = JSON.parse(localStorage.getItem(KEY)) || P.newState(); } catch (e) { S = P.newState(); }
S.cond = S.cond || {}; S.rt = S.rt || {};
const save = () => { S.mt = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } pushCloud(); };
if (!S.gripV2) { if (S.grip) delete S.grip.chest; S.gripV2 = 1; save(); }   // 체스트 프레스 기본 = 가로 손잡이
const today = () => window.__today || P.ymd(Date.now());

let eng = null, bootP = null, cur = 'squat', screen = 'today';
const boot = () => bootP || (bootP = createEngine().then(e => { eng = e; eng.onFrame = onFrame; eng.onPick = k => { sel = k; selG = null; renderGrp(); renderSel(); }; return e; }));

/* ---------- 공통 ---------- */
const week = () => P.weekOf(S, today());
const W = () => WEEKS[week() - 1];
const cond = () => S.cond[today()];
const plus = () => !!(S.plus || {})[today()];   // 쌩쌩해요: 기본 3세트, 강도 높이기 → 4세트
/* ---------- 코스(입문·기초·다지기): 처음 질문으로 정하고, 기록 탭에서 언제든 바꿉니다 ---------- */
const LEVELS = { 1: { em: '🌱', name: '입문', pace: 'slow', d: '기구와 맨몸 위주로 하루 4가지, 2세트부터 시작한다네. 무게보다 자세를 먼저 익히고, 덤벨·스미스로 하는 기술 동작은 3주차부터 꺼내 주겠네.' },
  2: { em: '🌿', name: '기초', pace: 'auto', d: '전신 위주로 하루 5가지, 1주차 2세트 → 2주차부터 3세트라네. 깔끔하게 해내면 조금씩 올려 주겠네.' },
  3: { em: '🌳', name: '다지기', pace: 'fast', d: '상체·하체를 번갈아 하루 6가지, 첫 주부터 3세트라네. 케이블·덤벨 보조 운동까지 넣고, 해내는 대로 바로 올려 주겠네.' } };
const lv = () => S.level || 2;
const goal = () => S.goal || 3;
const LV1_SUB = { rdl: 'hipthrust', smrdl: 'hipthrust', goodam: 'backext', rlunge: 'legpress', smsplit: 'legpress', dbbench: 'chest', smbench: 'chest', dbrow1: 'row', smrow: 'row', aspull: 'latpd' };   // 입문 1~2주차: 기술 동작 → 기구
const PAIN = { back: { n: '허리', sub: { rdl: 'hipthrust', smrdl: 'hipthrust', goodam: 'birddog', backext: 'birddog', smrow: 'row', dbrow1: 'row', squat: 'legpress', smsquat: 'legpress' } },
  knee: { n: '무릎', sub: { rlunge: 'hipthrust', smsplit: 'hipthrust', squat: 'boxsq', smsquat: 'boxsq', lext: 'lcurl' } },
  shoulder: { n: '어깨', sub: { dbsp: 'facepull', smsp: 'facepull', dboh: 'cpush', dbbench: 'chest', smbench: 'chest', inclpush: 'chest', aspull: 'latpd', clat: 'facepull' } } };
const jong = w => { const m = String(w).replace(/[^가-힣]/g, ''), c = m.charCodeAt(m.length - 1) - 0xAC00; return c >= 0 ? c % 28 : 0; };   // 받침 번호(0 = 없음)
const iga = w => w + (jong(w) ? '이' : '가'), euro = w => w + (jong(w) && jong(w) !== 8 ? '으로' : '로');
let lastSubs = [];   // 오늘 바뀐 운동(안내 문구용)
function itemsOf(rk) {   // 오늘 할 운동: 루틴 + 코스 + 불편한 곳에 맞춰
  const R = ROUTINES[rk]; if (!R) return { items: [], extra: [] };
  let items = R.items.map(r => r[0]).filter(k => EX[k]), extra = (R.extra || []).filter(k => EX[k]); const subs = [];
  if (rk !== 'easy') {
    const swap = (map, why) => { items = items.map(k => { const to = map[k]; if (to && EX[to]) { subs.push([k, to, why]); return to; } return k; }); extra = extra.filter(k => !map[k]); };
    if (lv() === 1 && week() <= 2) swap(LV1_SUB, 'lv');
    for (const p of S.pain || []) if (PAIN[p]) swap(PAIN[p].sub, p);
    const mine = (S.swapT || {})[today()]; if (mine) swap(mine, 'me');
    items = items.filter((k, i) => items.indexOf(k) === i);
    if (lv() === 1 && items.length > 4) items.splice(3, 1);
    if (lv() === 3 && extra.length) { const x = extra.find(k => !items.includes(k)); if (x) { items.push(x); extra = extra.filter(k => k !== x); } }
    extra = extra.filter(k => !items.includes(k));
  }
  lastSubs = subs; return { items, extra };
}
const setsOf = id => { if (EX[id].track !== 'weight') return EX[id].sets || 1;
  const base = lv() === 1 ? (week() <= 2 ? 2 : 3) : lv() === 3 ? 3 : W().sets;
  if (cond() === 'fresh') return (lv() === 1 ? base : 3) + (plus() ? 1 : 0);
  return Math.max(1, base - (cond() === 'normal' ? 1 : 0)); };
const recOpt = () => ({ noUp: cond() === 'normal' });
const todayHist = id => S.ex[id] && S.ex[id].hist.find(h => h.d === today());
const doneCount = id => { const h = todayHist(id); return h ? h.checks.filter(Boolean).length : 0; };
const isDone = id => doneCount(id) >= setsOf(id);
const OLD_RT = { squat: 'fullA', hinge: 'fullB' };   // 예전 기록 호환
function focusToday() {
  if (S.fPick && S.fPick[today()]) return S.fPick[today()];
  if (lv() === 3 && !S.focusUser) { const last = Object.keys(S.rt).filter(d => d < today()).sort().map(d => ROUTINES[S.rt[d]] && ROUTINES[S.rt[d]].f).filter(f => f === 'upper' || f === 'lower').pop(); return last === 'upper' ? 'lower' : 'upper'; }   // 다지기: 상체·하체 번갈아
  return S.focusPref || 'full';
}
function nextOf(f) {   // 같은 초점에서 지난번에 A를 했으면 B, 아니면 A
  const past = Object.keys(S.rt).filter(d => d < today()).sort().map(d => OLD_RT[S.rt[d]] || S.rt[d]).filter(k => ROUTINES[k] && ROUTINES[k].f === f);
  const l = past[past.length - 1]; return l === f + 'A' ? f + 'B' : f + 'A';
}
function routineToday() { const c = cond(); if (c === 'tired') return 'easy'; const f = focusToday(), pk = S.rtPick && S.rtPick[today()]; return pk && ROUTINES[pk] && ROUTINES[pk].f === f ? pk : nextOf(f); }
const thisWeek = () => S.days.filter(d => { const g = P.daysBetween(d, today()); return g >= 0 && g < 7; }).length;

/* ---------- 4주 이후: 2라운드 · 자유 운동 ---------- */
const free = () => S.mode === 'free';
const round = () => S.round || 1;
const planDone = () => !free() && S.start && S.days.length && P.daysBetween(S.start, today()) >= 28;   // 4주(28일)가 지나면
function header() {
  $('#weekPill').textContent = free() ? `자유 운동${round() > 1 ? ' · ' + (round() - 1) + '라운드 완료' : ''}` : `${round() > 1 ? round() + '라운드 · ' : ''}${week()}주차 · ${W().title}`;
  $('#memo').textContent = free() ? '그날 하고 싶은 부위를 골라 하게. 무게는 기록을 보고 맞춰 주겠네.' : planDone() ? '4주를 끝까지 해냈구먼! 아래에서 다음 길을 골라 주게.' : W().memo;
}
function startRound() { S.round = round() + 1; S.start = today(); S.mode = 'plan'; delete S.lvChk; delete S.lvMsg; if (lv() < 3) setLevel(lv() + 1); save(); }
function goFree() { S.mode = 'free'; save(); }
function renderRound() {
  const box = $('#roundBox'); if (!box) return;
  if (!planDone()) { box.innerHTML = ''; return; }
  let sets = 0; for (const id in S.ex) for (const h of S.ex[id].hist) if (h.d >= S.start) sets += h.checks.filter(Boolean).length;
  const n = S.days.filter(d => d >= S.start).length, up = lv() < 3 ? `코스를 <b>${LEVELS[lv() + 1].em} ${LEVELS[lv() + 1].name}</b>로 한 단계 올려서` : '같은 코스에서 무게를 더 올려서';
  box.innerHTML = `<div class="round"><b>🎉 4주 플랜을 끝까지 해냈구먼!</b><p>이번 ${round() > 1 ? round() + '라운드' : '4주'} 동안 <b>${n}일</b> 운동하고 <b>${sets}세트</b>를 해냈다네. 이제 둘 중 하나를 골라 주게.</p>
    <button class="rb" id="rdGo"><i>🔁</i><span><b>${round() + 1}라운드 시작</b><small>1주차부터 다시, ${up}</small></span></button>
    <button class="rb" id="rdFree"><i>🧭</i><span><b>자유 운동</b><small>주차 없이 그날 하고 싶은 부위로. 기록과 무게 추천은 그대로</small></span></button></div>`;
  $('#rdGo').onclick = () => { startRound(); renderToday(); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  $('#rdFree').onclick = () => { goFree(); renderToday(); };
}

function setLevel(k) { S.level = k; S.pace = LEVELS[k].pace; delete S.focusUser; save(); }

/* ---------- 처음 질문: 경험을 물어 코스(입문·기초·다지기) 정하기 ---------- */
const ONB = [
  { k: 'exp', q: '헬스장에서 운동해 본 적 있나?', sub: '해 본 만큼 골라 주게. 정답은 없다네.', o: [['🐣', '거의 없어요', '처음이거나 몇 번 가 본 정도', 0], ['🙂', '3개월 안쪽', '띄엄띄엄 해 봤어요', 1], ['💪', '3개월 넘게 꾸준히', '주 2번 이상 다녔어요', 2]] },
  { k: 'mach', q: '랫 풀다운·레그 프레스 같은 기구, 혼자 맞출 수 있나?', sub: '의자 높이, 무게 핀 꽂기 같은 것 말이라네.', o: [['🤔', '처음 봐요', '어떻게 앉는지도 몰라요', 0], ['👌', '해 본 적 있어요', '물어보면서 해 봤어요', 1], ['🛠️', '익숙해요', '혼자 다 맞춰요', 2]] },
  { k: 'sq', q: '맨몸 스쿼트 15번은 어떤가?', sub: '의자에 앉았다 일어나듯, 지금 떠올려 보게.', o: [['😮‍💨', '힘들어요', '10번 넘으면 버거워요', 0], ['😊', '할 만해요', '15번은 돼요', 1], ['😎', '쉬워요', '20번도 거뜬해요', 2]] },
  { k: 'days', q: '일주일에 며칠 올 수 있나?', sub: '목표 일수에 맞춰 기록 링을 채워 주겠네.', o: [['📅', '2일', '', 2], ['📅', '3일', '가장 추천', 3], ['📅', '4일', '', 4]] },
  { k: 'pain', multi: 1, q: '요즘 불편한 곳이 있나?', sub: '여러 개 골라도 된다네. 고른 곳에 부담이 큰 운동은 덜 부담되는 운동으로 바꿔 주겠네.', o: [['🙆', '없어요', '', ''], ['🩹', '허리', '', 'back'], ['🩹', '무릎', '', 'knee'], ['🩹', '어깨', '', 'shoulder']] }
];
let onbStep = 0; const onbA = {};
const needOnb = () => !S.level && !S.onbSkip;
function enterApp() { $('#cover').classList.add('hide'); if (needOnb()) openOnb(); else boot(); }
function openOnb() { onbStep = 0; $('#onb').hidden = false; renderOnb(); }
function closeOnb() { $('#onb').hidden = true; boot(); renderToday(); }
function renderOnb() {
  const n = ONB.length, done = onbStep >= n;
  $('#onbDots').innerHTML = Array.from({ length: n + 1 }, (_, i) => `<i class="${i === onbStep ? 'on' : i < onbStep ? 'done' : ''}"></i>`).join('');
  $('#onbSkip').hidden = done;
  if (done) return renderOnbRes();
  const Q = ONB[onbStep], cur0 = onbA[Q.k];
  $('#onbBody').innerHTML = `<h2>${Q.q}</h2><p class="q-sub">${Q.sub}</p><div class="onb-opts">${Q.o.map(([em, t, d, v], i) => `<button data-i="${i}" class="${Q.multi ? ((cur0 || []).includes(v) || (v === '' && cur0 && !cur0.length) ? 'on' : '') : cur0 === v ? 'on' : ''}" aria-pressed="false"><span class="em">${em}</span><span><b>${t}</b>${d ? `<small>${d}</small>` : ''}</span></button>`).join('')}</div>` + (Q.multi ? `<button class="onb-next" id="onbNext" ${cur0 ? '' : 'disabled'}>결과 보기</button>` : '');
  $$('#onbBody .onb-opts button').forEach(b => b.onclick = () => {
    const v = Q.o[+b.dataset.i][3];
    if (!Q.multi) { onbA[Q.k] = v; onbStep++; renderOnb(); return; }
    const a = onbA[Q.k] || []; onbA[Q.k] = v === '' ? [] : a.includes(v) ? a.filter(x => x !== v) : [...a, v]; renderOnb();
  });
  if ($('#onbNext')) $('#onbNext').onclick = () => { onbStep++; renderOnb(); };
}
function renderOnbRes() {
  const sc = (onbA.exp || 0) + (onbA.mach || 0) + (onbA.sq || 0), k = sc <= 1 ? 1 : sc >= 5 ? 3 : 2, L = LEVELS[k], pains = onbA.pain || [];
  $('#onbBody').innerHTML = `<h2>자네에게 맞는 코스를 골랐다네</h2><p class="q-sub">대답을 보고 산타가 정했습니다.</p>
  <div class="onb-res"><div class="lvb"><span>${L.em}</span>${L.name} 코스</div><p>${L.d}</p>
  ${pains.length ? `<div class="onb-pain">🩹 ${pains.map(p => PAIN[p].n).join('·')}에 부담이 큰 운동은 덜 부담되는 운동으로 바꿔 두겠네. 통증이 계속되면 운동 전에 트레이너나 병원과 먼저 상의하게.</div>` : ''}
  <ol class="onb-how"><li><b>1</b><span>매일 <b>오늘 컨디션</b>을 고르면 그날 할 운동을 골라 주겠네.</span></li><li><b>2</b><span>운동을 누르면 <b>3D 동작</b>과 <b>기구 세팅</b>이 나온다네. 세팅부터 맞추게.</span></li><li><b>3</b><span>한 세트 끝날 때마다 아래 <b>✓ 세트 완료</b>를 누르게. 쉬는 시간은 산타가 재 주겠네.</span></li></ol>
  <p class="onb-note">코스·운동 날짜·불편한 곳은 <b>기록 → 나에게 맞추기</b>에서 언제든 바꿀 수 있습니다. 첫 주가 지나면 산타가 한 번 더 물어보겠습니다.</p></div>
  <button class="onb-next" id="onbGo">비법서 시작하기</button>`;
  $('#onbGo').onclick = () => { setLevel(k); S.goal = onbA.days || 3; S.pain = pains; S.lvAt = today(); save(); closeOnb(); };
}
$('#onbSkip').onclick = () => { S.onbSkip = 1; save(); closeOnb(); };

/* 첫 주가 지나면 한 번 묻기: 코스가 맞았는지 */
function renderLvAsk() {
  const box = $('#lvAsk'); if (!box) return;
  if (S.lvMsg) { box.innerHTML = `<div class="lvask"><button class="x" id="lvX" aria-label="닫기">✕</button><b>🎅 ${S.lvMsg}</b><p>기록 → 나에게 맞추기에서 언제든 다시 바꿀 수 있다네.</p></div>`; $('#lvX').onclick = () => { delete S.lvMsg; save(); renderLvAsk(); }; return; }
  if (!S.level || S.lvChk || week() < 2 || !S.days.length) { box.innerHTML = ''; return; }
  box.innerHTML = `<div class="lvask"><b>🎅 첫 주는 어땠나?</b><p>지금은 <b>${LEVELS[lv()].em} ${LEVELS[lv()].name} 코스</b>라네. 대답에 맞춰 둘째 주부터 조절해 주겠네.</p><div class="row"><button data-d="1">너무 쉬웠다</button><button data-d="0">딱 좋았다</button><button data-d="-1">힘들었다</button></div></div>`;
  box.querySelectorAll('button[data-d]').forEach(b => b.onclick = () => {
    const d = +b.dataset.d, k = Math.min(3, Math.max(1, lv() + d)); S.lvChk = 1;
    S.lvMsg = k !== lv() ? `${LEVELS[k].em} ${LEVELS[k].name} 코스로 바꿨다네.` : d ? `이미 ${LEVELS[k].name} 코스라 그대로 두겠네.` : '좋다네, 지금 코스 그대로 가세.';
    if (k !== lv()) setLevel(k); save(); renderToday();
  });
}

/* ---------- 오늘 ---------- */
let condOpen = false;
function renderToday() {
  header(); renderRound(); if (planDone()) $('#lvAsk').innerHTML = ''; else renderLvAsk();
  const c = cond();
  const mini = c && !condOpen; $('#condSec').hidden = mini;
  $('#conds').className = mini ? 'conds mini' : 'conds';
  $('#conds').innerHTML = mini ? `<button class="condmini" id="condMini"><span>${CONDS[c].em}</span><b>${CONDS[c].t}</b><small>${CONDS[c].lvT}</small><u>컨디션 바꾸기</u></button>` : Object.entries(CONDS).map(([k, v]) => `<button class="cond ${k === c ? 'on' : ''}" data-c="${k}"><span class="em">${v.em}</span><b>${v.t}</b><span class="lv">${'★'.repeat(v.lv)}<i>${'★'.repeat(3 - v.lv)}</i></span><small>${v.lvT}</small><em class="when">${v.w}</em></button>`).join('');
  $('#howto').innerHTML = !c && !S.days.length && !Object.keys(S.ex).length ? `<ol class="howto"><li><b>1</b><strong>컨디션 고르기</strong>오늘 할 운동이 나옵니다</li><li><b>2</b><strong>3D 보고 따라 하기</strong>운동을 누르면 열립니다</li><li><b>3</b><strong>세트마다 ✓</strong>다음 무게를 맞춰 줍니다</li></ol>` : '';
  $$('#conds .cond').forEach(b => b.onclick = () => { S.cond[today()] = b.dataset.c; condOpen = false; save(); renderToday(); });
  if ($('#condMini')) $('#condMini').onclick = () => { condOpen = true; renderToday(); };
  if (!c) { $('#rtBar').innerHTML = ''; $('#list').innerHTML = '<div class="pick">컨디션을 고르면 오늘 할 운동을 골라 주겠네.</div>'; $('#todayLead').textContent = '그날 몸 상태에 맞춰 운동합니다'; $('#finishBtn').style.display = 'none'; renderFind([]); return; }
  $('#finishBtn').style.display = '';
  const rk = routineToday(), R = ROUTINES[rk], C = CONDS[c], f = focusToday();
  $('#todayLead').textContent = rk === 'easy' ? '가볍게 걷고 풀어 주는 날 · 약 35분' : (c === 'normal' ? FOCUS[f].name + ' · 한 세트씩 덜어서 · 약 35분' : FOCUS[f].lead);
  const alt = rk === f + 'A' ? f + 'B' : f + 'A';
  $('#rtBar').innerHTML = (rk !== 'easy' ? `<div class="focus">${Object.entries(FOCUS).map(([k, v]) => `<button data-f="${k}" class="${k === f ? 'on' : ''}">${v.name}</button>`).join('')}</div>` : '') +
    (rk === 'easy' ? `<div class="rt"><div class="t">${R.name}<span class="wk">이번 주 ${thisWeek()}/${goal()}회</span></div><p>${R.focus}</p>` : `<div class="rt slim"><p>${R.focus}<span class="wk">이번 주 ${thisWeek()}/${goal()}회</span></p>`) +
    (rk !== 'easy' ? `<div class="sw2"><button id="altBtn">↻ 다른 구성으로 바꾸기</button><button id="mapBtn">부위별로 고르기 →</button></div>` : '') + '</div>';
  $$('#rtBar .focus button').forEach(b => b.onclick = () => { S.fPick = S.fPick || {}; S.fPick[today()] = b.dataset.f; S.focusPref = b.dataset.f; S.focusUser = 1; save(); renderToday(); });
  if ($('#altBtn')) $('#altBtn').onclick = () => { S.rtPick = S.rtPick || {}; S.rtPick[today()] = alt; save(); renderToday(); };
  if ($('#mapBtn')) $('#mapBtn').onclick = () => show('map');
  const IT = itemsOf(rk), why = lastSubs.filter(x => PAIN[x[2]]);
  const pn = why.length ? `<div class="painnote">🩹 ${iga([...new Set(why.map(x => PAIN[x[2]].n))].join('·'))} 불편하다고 해서 ${why.map(x => `<b>${EX[x[0]].name}</b> 대신 <b>${euro(EX[x[1]].name)}</b>`).join(', ')} 바꿨다네. 통증이 계속되면 운동 전에 트레이너나 병원과 먼저 상의하게.</div>` : '';
  $('#list').innerHTML = pn + IT.items.map((k, i) => exRow([k], i, IT.items)).join('') + (IT.extra.length && c === 'fresh' ? `<div class="xtra"><b>＋ 여유 있으면 (선택)</b><span>안 해도 오늘 운동은 완료됩니다</span></div>` + IT.extra.map((k, i) => exRow([k], IT.items.length + i, IT.items.concat(IT.extra))).join('') : '');
  bindEx($('#list')); $$('#list .exsw').forEach(b => b.onclick = ev => { ev.stopPropagation(); openRowSwap(b.dataset.sw, IT.items.concat(IT.extra)); });
  renderFind(IT.items.concat(IT.extra)); renderAcct();
}
/* 오늘의 숨은 비법: 아직 안 열어 본 운동을 하루 하나씩 꺼내 보여 줍니다 */
function renderFind(skip) {
  const box = $('#find'); if (!box) return;
  const done = S.days.includes(today()) || (cond() && trackables().length && allDoneToday());   // 오늘 운동을 마친 뒤에만 보여 줌
  if (!done) { box.innerHTML = ''; return; }
  const opened = S.opened || {}, all = Object.keys(EX).filter(k => !EX[k].guide && !skip.includes(k));
  const fresh = all.filter(k => !opened[k] && !(S.ex[k] && S.ex[k].hist.length)), pool = fresh.length ? fresh : all;
  const seed = [...today()].reduce((a, c) => a * 31 + c.charCodeAt(0) >>> 0, 7), k = pool[seed % pool.length], e = EX[k]; if (!e) { box.innerHTML = ''; return; }
  const r = e.roles ? e.roles(e.conc || 'up') : {}, mus = Object.keys(r).filter(m => r[m] === 'T' || r[m] === 'R').slice(0, 3).map(m => MUS[m]);
  const seenN = Object.keys(EX).filter(x => opened[x] || (S.ex[x] && S.ex[x].hist.length)).length, total = Object.keys(EX).length;
  box.innerHTML = `<div class="find"><div class="fk"><span>🎁 수고했네! 숨은 비법 하나 보여 주겠네</span><small>${seenN} / ${total}가지 펼쳐 봄</small></div>
  <button class="fx" data-ex="${k}"><b>${e.name}</b><span>${e.desc}</span><em>${mus.map(m => `<i>${m}</i>`).join('')}<u>3D로 보기 ›</u></em></button>
  <button class="fall" id="findAll">부위별로 ${total}가지 운동 모두 둘러보기 →</button></div>`;
  box.querySelector('.fx').onclick = () => openEx(k); $('#findAll').onclick = () => show('map');
}
const lastOf = k => { const H = (S.ex[k] && S.ex[k].hist || []).filter(h => h.d < today() && h.w != null && h.checks.some(Boolean)); return H.length ? H.reduce((a, b) => (b.d >= a.d ? b : a)) : null; };
function swapCands(k, taken) {   // 같은 부위를 쓰는 3D 운동 중 오늘 목록에 없는 것
  const e = EX[k], out = [];
  for (const n of e.swap || []) { const to = SWAPS[n] && SWAPS[n].to; if (to && EX[to] && to !== k && !taken.includes(to) && !out.includes(to)) out.push(to); }
  const r = e.roles ? e.roles(e.conc || 'up') : {}, main = Object.keys(r).filter(m => r[m] === 'T');
  for (const [id, ms] of POOL) { if (out.length >= 4) break; if (id !== k && EX[id] && !EX[id].guide && !taken.includes(id) && !out.includes(id) && ms[0] && main.includes(ms[0]) && EX[id].track === e.track) out.push(id); }
  return out.slice(0, 4);
}
function openRowSwap(k, taken) {
  const T = (S.swapT = S.swapT || {}), mine = (T[today()] = T[today()] || {}), from = Object.keys(mine).find(f => mine[f] === k);
  const C = swapCands(k, taken), box = $('#sheetIn'), musOf = id => { const r = EX[id].roles ? EX[id].roles(EX[id].conc || 'up') : {}; return Object.keys(r).filter(m => r[m] === 'T' || r[m] === 'R').slice(0, 3).map(m => MUS[m]).join(' · '); };
  box.innerHTML = `<h3>${EX[k].name} 대신</h3><p class="s">기구가 차 있으면 같은 부위를 쓰는 운동으로 오늘만 바꿔 주겠네.</p>
    <div class="swlist">${C.map(id => `<button data-to="${id}"><b>${EX[id].name}</b><span>${musOf(id)}</span></button>`).join('') || '<p class="s">바꿀 만한 운동이 없다네. 잠깐 기다렸다 하게.</p>'}
    ${from ? `<button data-to="${from}" class="back"><b>↺ 원래대로: ${EX[from].name}</b></button>` : ''}</div>
    <button class="btn" id="sx" style="width:100%;margin-top:10px">닫기</button>`;
  $('#sheet').classList.add('on'); $('#sx').onclick = closeSheet;
  box.querySelectorAll('.swlist button').forEach(b => b.onclick = () => { const to = b.dataset.to;
    if (from) { if (to === from) delete mine[from]; else mine[from] = to; } else mine[k] = to;
    save(); closeSheet(); renderToday(); });
}
function exRow([k, meta, mus], i, taken) {
  const e = EX[k];
  if (e) {
    const prim = Object.entries(e.roles(e.conc || (e.quad ? 'cat' : 'up'))).filter(([, r]) => r === 'R' || r === 'T').map(([m]) => m);
    const h = todayHist(k), dn = doneCount(k), ss = setsOf(k);
    const L = e.track === 'weight' ? lastOf(k) : null, rec = S.ex[k] && S.ex[k].w;
    const wt = L ? ` · <span class="last">지난번 ${L.w}kg${rec != null && rec !== L.w ? ` → <b>${rec}kg</b>` : ''}</span>` : rec != null ? ` · ${rec}kg` : '';
    const rx = e.track === 'weight' ? `${ss}세트 × ${(h && h.reps) || (S.ex[k] && S.ex[k].reps) || 10}회${wt}` : `${ss}세트 × ${e.reps}`;
    const canSw = taken && !e.guide && swapCands(k, taken).length;
    const row = `<button class="ex" data-ex="${k}"><span class="num ${dn >= ss ? 'done' : ''}">${dn >= ss ? '✓' : i + 1}</span><span><div class="nm">${e.name}</div><div class="meta">${rx}${dn && dn < ss ? ` · <b style="color:var(--green)">${dn}/${ss}세트</b>` : ''}</div><div class="mtag">${prim.map(m => `<i>${MUS[m]}</i>`).join('')}</div></span><span class="go arr" aria-hidden="true">›</span></button>`;
    return canSw ? `<div class="exw">${row}<button class="exsw" data-sw="${k}" aria-label="${e.name} 다른 운동으로 바꾸기">⇄<small>교체</small></button></div>` : row;
  }
  return `<div class="ex soon"><span class="num">${i + 1}</span><span><div class="nm">${k}</div><div class="meta">${meta ? meta + ' · ' : ''}${(mus || []).map(m => `<span><i class="dot" style="background:var(--mute)"></i>${MUS[m]}</span>`).join(' ')}</div></span><span class="go soon">곧 추가</span></div>`;
}
function bindEx(root) { root.querySelectorAll('.ex[data-ex]').forEach(b => b.onclick = () => openEx(b.dataset.ex)); }
$('#finishBtn').onclick = () => openSheet();

/* ---------- 화면 전환 ---------- */
function show(s, noWarp) {
  if (s !== 'detail') stopGuide();
  if (s === 'lib' && !noWarp && screen !== 'lib' && screen !== 'read' && !matchMedia('(prefers-reduced-motion: reduce)').matches) { warp(() => show('lib', true)); return; }
  $('.phone').classList.toggle('night', s === 'lib' || s === 'read');
  $('.phone').classList.toggle('arrive', s === 'lib' && !!noWarp);
  screen = s;
  $$('.scr').forEach(x => x.classList.toggle('on', x.id === 's-' + s));
  $$('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.s === (s === 'read' ? 'lib' : s)));
  if (s === 'lib') renderShelf();
  if (s === 'today') renderToday();
  if (s === 'map') boot().then(e => { $('#mapView .loading')?.remove(); e.mount($('#mapView'), 'map'); setRot($('#mapView'), false); e.setView($('#mapView .chip.on').dataset.mv); const G = GROUPS.find(x => x.k === selG); if (G && !sel) e.setSel(G.mus); }); if (s === 'map') renderGrp();
  if (s === 'detail' && !EX[cur].guide) boot().then(e => { $('#exView .loading')?.remove(); e.mount($('#exView'), 'ex'); setRot($('#exView'), false); if (e.S.ex !== cur || e.S.mode !== 'ex' || !e.__seen) { e.setEx(cur); e.setView(EX[cur].view || 'side'); e.__seen = true; } if ((S.grip || {})[cur]) e.setGrip(S.grip[cur]); e.setMistake(false); $('#mBtn').classList.remove('on'); $('#mcue').classList.remove('on'); syncChips(); });
  if (s === 'log') renderLog();
  renderSetbar(); if (s === 'detail') requestAnimationFrame(fitViewer);
  window.scrollTo(0, 0);
}
$$('#tabs button').forEach(b => b.onclick = () => show(b.dataset.s));
$('#backBtn').onclick = () => show('today');
$('#open').onclick = enterApp;
/* ---------- 교환 코드: 12월 챌린지에서 받은 코드로 처음 한 번만 열기(처음 연 휴대폰에 묶임) ---------- */
const SANTA_API = 'https://script.google.com/macros/s/AKfycbwJ0iPLXn4fdekuz0tzj2RKMudeb2A9xVcnHEP6Vkmj2MCZS8dLU33nyo7Qefb17Rc/exec';   // Apps Script 웹 앱 주소(배포 후 넣기). 비어 있으면 코드 없이 열림(미리보기용)
const KEY_LS = 'santaKey';
const devId = () => { try { let d = localStorage.getItem('santaDev'); if (!d) { d = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(36).slice(2)); localStorage.setItem('santaDev', d); } return d; } catch (e) { return 'nodev'; } };
const unlocked = () => { try { return !SANTA_API || !!localStorage.getItem(KEY_LS); } catch (e) { return false; } };
const normCode = v => v.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^SANTA/, '').replace(/^(.{4})(.{0,4}).*$/, (m, a, b) => 'SANTA-' + a + (b ? '-' + b : ''));
function initGate() {
  if (unlocked()) return;
  $('#open').hidden = true; $('#gate').hidden = false;
  const inp = $('#gCode'), msg = $('#gMsg');
  const h = (location.hash.match(/code=([A-Za-z0-9-]+)/) || [])[1];   // 12월 사이트의 '비법서 열기' 버튼이 코드를 붙여 보내면 자동 입력
  if (h) { inp.value = normCode(h); history.replaceState(null, '', location.pathname + location.search); }
  $('#gPaste').onclick = async () => { try { inp.value = normCode(await navigator.clipboard.readText()); inp.focus(); } catch (e) { msg.textContent = '입력칸을 길게 눌러 붙여 넣어 주게.'; } };
  $('#gate').onsubmit = async ev => {
    ev.preventDefault(); const code = inp.value.trim() ? normCode(inp.value) : '';
    if (code && !/^SANTA-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)) { msg.textContent = '코드 모양이 다릅니다. SANTA-XXXX-XXXX 형식입니다.'; return; }
    if (!sb) { msg.textContent = '로그인을 준비하는 중입니다. 잠시 뒤 다시 눌러 주세요.'; return; }
    if (sbUser) return activate(code);
    try { localStorage.setItem('santaPend', code || '-'); } catch (e) { }
    msg.className = 'gmsg'; msg.textContent = '카카오로 이동합니다…'; login('kakao');
  };
}
async function activate(code, quiet) {   // 코드 ↔ 카카오 계정 묶기(서버가 로그인 토큰으로 본인 확인)
  const msg = $('#gMsg'); if (!quiet) { msg.className = 'gmsg'; msg.textContent = '산타가 확인하는 중…'; $('#gGo2').disabled = true; }
  let r;
  try {
    const token = (await sb.auth.getSession()).data.session?.access_token;
    const call = async () => { const res = await fetch(SANTA_API, { method: 'POST', body: JSON.stringify({ action: 'activate', code, token, device: devId() }) }); const t = await res.text(); try { return JSON.parse(t); } catch (e) { throw new Error('응답이 JSON이 아님: ' + res.status + ' ' + t.slice(0, 120)); } };
    for (let k = 0; ; k++) { try { r = await call(); break; } catch (e) { console.warn('[santa] activate 실패', k + 1, e); if (k >= 2) throw e; await new Promise(z => setTimeout(z, 900 * (k + 1))); } }
  } catch (e) { r = { ok: false, err: 'net' }; }
  $('#gGo2').disabled = false;
  if (r.ok) { try { localStorage.setItem(KEY_LS, r.code || code); } catch (e) { } S.boundTo = sbUser && sbUser.id; save();
    if (!$('#gate').hidden) { msg.className = 'gmsg ok'; msg.textContent = '봉인이 풀렸습니다!'; setTimeout(() => { $('#gate').hidden = true; $('#open').hidden = false; enterApp(); }, 600); } return r; }
  if (!quiet || !$('#gate').hidden) msg.textContent = { server: '코드 장부를 열지 못했습니다. 데스크에 말해 주세요.', used: '이미 다른 카카오 계정에 연결된 코드입니다. 데스크에 문의해 주세요.', nocode: '처음 한 번만 교환 코드가 필요합니다. 코드를 넣고 다시 눌러 주세요. 다음부터는 카카오만 누르면 열립니다.', login: '로그인이 풀렸습니다. 다시 눌러 주세요.', net: '연결이 불안정합니다. 잠시 뒤 다시 눌러 주세요.' }[r.err] || '없는 코드입니다. 다시 확인해 주세요.';
  return r;
}
initGate();
/* ---------- 로그인(구글·카카오) + 기록 저장: 그랑서울 전용 Supabase 프로젝트의 santa_state 표 ---------- */
const SB_URL = 'https://wdpyntalpjjtrjfkjvuq.supabase.co', SB_KEY = 'sb_publishable_Qudn21bm3LsoKPMmKX6Qlg_b8_6UFFi';   // 그랑서울 전용 Supabase(gran-seoul-fitness · santa-workout)
const SSO_READY = /(^|\.)github\.io$|^localhost$|^127\./.test(location.hostname);   // Supabase에 이 사이트 주소(Redirect URL)를 등록하면 true로 바꿔 회원에게 열기
const CLOUD_OK = SSO_READY;   // 관리자 미리보기(claude.ai)에서는 로그인 숨김
var sb = null, sbUser = null, pushT = null;
async function sbInit() {
  if (!CLOUD_OK) return renderAcct();
  try {
    if (!window.supabase) await new Promise((ok, no) => { const t = document.createElement('script'); t.src = 'lib/supabase.js'; t.onload = ok; t.onerror = no; document.head.appendChild(t); });   // 같은 사이트에 둔 파일(외부 CDN 안 씀)
    const { createClient } = window.supabase;
    sb = createClient(SB_URL, SB_KEY, { auth: { persistSession: true, detectSessionInUrl: true, flowType: 'pkce' } });
    const { data } = await sb.auth.getSession(); await onAuth(data.session);
    sb.auth.onAuthStateChange((ev, ses) => { if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT') setTimeout(() => onAuth(ses), 0); });
  } catch (e) { console.warn('login unavailable', e); }
  renderAcct();
}
let acctErr = '';
async function onAuth(ses) {
  const u = (ses && ses.user) || null; if ((u && u.id) === (sbUser && sbUser.id)) return renderAcct(); sbUser = u; acctErr = '';
  if (u) {
    let pend = null; try { pend = localStorage.getItem('santaPend'); localStorage.removeItem('santaPend'); } catch (e) { }
    if (!unlocked()) { const r = await activate(pend && pend !== '-' ? pend : '', !pend); if (!r.ok) { renderAcct(); return; } }
    else if (S.boundTo !== u.id) { let k = ''; try { k = localStorage.getItem(KEY_LS) || ''; } catch (e) { }   // 예전에 폰으로만 연 사람: 이 계정에 코드 묶기
      const r = SANTA_API && /^SANTA-/.test(k) ? await activate(k, true) : { ok: true };
      if (!r.ok) { acctErr = r.err === 'used' ? '이 휴대폰의 코드는 다른 카카오 계정에 연결돼 있어 이 계정에는 저장할 수 없습니다.' : '연결을 확인하지 못했습니다. 잠시 뒤 다시 시도해 주세요.'; await sb.auth.signOut(); sbUser = null; renderAcct(); return; }
      S.boundTo = u.id; save(); }
    await pullCloud();
  }
  renderAcct();
}
async function pullCloud() {
  const { data, error } = await sb.from('santa_state').select('data').eq('user_id', sbUser.id).maybeSingle(); if (error) return;
  const R = data && data.data, localEmpty = !S.days.length && !Object.keys(S.ex).length;
  if (R && (localEmpty || (R.mt || 0) > (S.mt || 0))) {   // 서버 기록이 더 최신이면 가져오기
    delete R.santaKey; Object.keys(S).forEach(k => delete S[k]); Object.assign(S, R);
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { }
    header(); renderToday(); if (screen === 'log') renderLog();
  } else pushCloud(true);
}
function pushCloud(now) {
  if (!sb || !sbUser) return; clearTimeout(pushT);
  pushT = setTimeout(() => { const d = { ...S };
    sb.from('santa_state').upsert({ user_id: sbUser.id, data: d, updated_at: new Date().toISOString() }).then(r => { if (r.error) console.warn('save failed', r.error.message); }); }, now ? 0 : 1500);
}
const login = p => sb && sb.auth.signInWithOAuth({ provider: p, options: { redirectTo: location.origin + location.pathname } });
const SSO_P = ['kakao'];   // 구글은 설정이 끝나면 'google' 추가
const ssoBtns = () => (SSO_P.includes('google') ? `<button class="sso g" data-p="google"><i>G</i>구글로 로그인</button>` : '') + `<button class="sso k" data-p="kakao"><i>💬</i>카카오로 로그인</button>`;
function renderAcct() {
  const on = CLOUD_OK && sb, el = $('#acct'), ban = $('#saveBan')
  if (el) el.innerHTML = !on ? '' : sbUser ? `<div class="acct on"><b>☁️ 카카오 계정에 기록이 저장되고 있습니다</b><span>${sbUser.user_metadata?.full_name || sbUser.user_metadata?.name || sbUser.email || '로그인됨'} · 시크릿 모드나 다른 폰에서도 같은 카카오로 로그인하면 그대로 이어집니다. 카카오 로그인은 운동 기록 저장에만 씁니다.</span><button id="logout">로그아웃</button></div>`
    : `<div class="acct"><b>🔒 기록 지키기</b><span>지금 기록은 이 휴대폰 브라우저에만 있습니다. 카카오로 연결하면 시크릿 모드·다른 폰에서도 기록이 그대로 이어집니다. <b>카카오 로그인은 운동 기록 저장에만 씁니다.</b></span><div class="ssos">${ssoBtns()}</div>${acctErr ? `<span class="err">${acctErr}</span>` : ''}</div>`;
  if (ban) ban.innerHTML = !on ? '' : !sbUser ? `<button class="saveban" id="saveGo">🔒 카카오로 연결하면 시크릿 모드·다른 폰에서도 기록이 이어집니다 · <b>연결하기 ›</b></button>`
    : S.days.length < 3 ? `<p class="cloudnote">☁️ 카카오 계정에 기록이 저장됩니다 · 시크릿 모드에서도 이어집니다</p>` : '';
  $$('.sso').forEach(b => b.onclick = () => login(b.dataset.p));
  if ($('#logout')) $('#logout').onclick = async () => { await sb.auth.signOut(); sbUser = null; renderAcct(); };
  if ($('#saveGo')) $('#saveGo').onclick = () => { show('log'); setTimeout(() => $('#acct').scrollIntoView({ behavior: 'smooth', block: 'center' }), 80); };
}
if (unlocked() && !needOnb()) { $('#cover').classList.add('hide', 'now'); boot(); }   // 다시 온 사람은 표지 없이 바로 오늘 운동

/* ---------- 운동 상세 ---------- */
/* 그립 그림: 위에서 본 어깨·손 너비 + 미는 방향 화살표 + 손목 일직선 */
function gripSVG(g) {
  const cx = 110, sh = 34, gw = sh * g.wMul, hy = 34, by = 92;
  const hand = x => g.handle === 'h'
    ? `<rect x="${x - 13}" y="${hy - 5}" width="26" height="10" rx="5" fill="#2b2f36"/><circle cx="${x}" cy="${hy}" r="8" fill="#f2c9a8" stroke="#c99577"/>`
    : `<rect x="${x - 5}" y="${hy - 13}" width="10" height="26" rx="5" fill="#2b2f36"/><circle cx="${x}" cy="${hy}" r="8" fill="#f2c9a8" stroke="#c99577"/>`;
  const arr = g.push === 'pull' ? `<path d="M204 28 V84" stroke="#E8322A" stroke-width="3" marker-end="url(#ah)"/><text x="198" y="104" font-size="10" text-anchor="end" fill="#E8322A" font-weight="700">팔꿈치를 몸 쪽으로</text>` : g.push === 'fwd' ? `<path d="M${cx} 74 V30" stroke="#E8322A" stroke-width="3" marker-end="url(#ah)"/><text x="${cx + 7}" y="40" font-size="10" fill="#E8322A" font-weight="700">정면으로 밀기</text>` : '';
  return `<svg viewBox="0 0 220 128" class="gsvg" aria-label="그립 너비와 미는 방향">
  <defs><marker id="ah" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10z" fill="#E8322A"/></marker></defs>
  <ellipse cx="${cx}" cy="${by}" rx="${sh + 8}" ry="16" fill="#e9ecf2"/><circle cx="${cx}" cy="${by + 2}" r="11" fill="#d6dae3"/>
  <line x1="${cx - sh}" y1="${by}" x2="${cx - gw}" y2="${hy}" stroke="#9aa3b2" stroke-width="7" stroke-linecap="round"/><line x1="${cx + sh}" y1="${by}" x2="${cx + gw}" y2="${hy}" stroke="#9aa3b2" stroke-width="7" stroke-linecap="round"/>
  ${hand(cx - gw)}${hand(cx + gw)}${arr}
  <path d="M${cx - sh} 116 v-4 M${cx - sh} 114 H${cx + sh} M${cx + sh} 116 v-4" stroke="#7a8496" stroke-width="1.5" fill="none"/><text x="${cx}" y="126" font-size="9" text-anchor="middle" fill="#7a8496">어깨너비</text>
  <text x="4" y="12" font-size="9.5" fill="#7a8496">위에서 본 모습</text><text x="216" y="12" font-size="9.5" text-anchor="end" fill="#3b4250" font-weight="700">${g.wTxt || ''}</text></svg>`;
}
function renderHold(id, e) {
  const gs = e.grips, k = gs && ((S.grip || {})[id] || gs[0].k), g = gs ? gs.find(x => x.k === k) || gs[0] : e.hold;
  if (!g) { $('#hold').innerHTML = ''; return; }
  const chips = gs && gs.length > 1 ? `<div class="gchips">${gs.map(x => `<button class="gchip${x.k === g.k ? ' on' : ''}" data-g="${x.k}">${x.name}</button>`).join('')}</div>` : '';
  $('#hold').innerHTML = `${chips}<span class="ht">${g.t}</span>${g.wMul ? gripSVG(g) : ''}<ul>${g.how.map(h => `<li>${h}</li>`).join('')}</ul><div class="hb">✕ ${g.bad}</div>`;
  $('#hold').querySelectorAll('.gchip').forEach(b => b.onclick = () => {
    S.grip = S.grip || {}; S.grip[id] = b.dataset.g; save();
    eng && eng.setGrip(b.dataset.g); renderHold(id, e);
  });
}
function openEx(id) {
  cur = id; const e = EX[id]; S.opened = S.opened || {}; S.opened[id] = 1;
  $('#dName').textContent = e.name;
  $('#s-detail').classList.toggle('guide', !!e.guide); stopGuide();
  if (e.guide) renderGuide(e);
  else { $('#tempo').innerHTML = e.phases.map(() => '<i></i>').join(''); renderHold(id, e); }
  const first = !(S.ex[id] && S.ex[id].hist.some(h => h.checks.some(Boolean))); $('#setupWrap').open = $('#holdWrap').open = first || lv() === 1;
  $('#setupWrap').hidden = !e.setup; if (e.setup) $('#setupT').textContent = e.setup.title || '머신 세팅';
  $('#setup').innerHTML = e.setup ? `<ol>${e.setup.steps.map(x => `<li><b>${x[0]}</b><span>${x[1]}</span></li>`).join('')}</ol>${e.setup.tip ? `<div class="tip">💡 ${e.setup.tip}</div>` : ''}` : '';
  $('#cues').innerHTML = e.cues.map((c, i) => `<div class="cue"><b>${i + 1}</b><span>${c}</span></div>`).join('');
  renderGloss(e);
  $('#swap').innerHTML = e.swap.map(s => { const w = SWAPS[s] || {}; return `<button class="chip swapc" data-s="${s}">${s}${w.to ? ' <b>3D ›</b>' : ' <b>방법 ›</b>'}</button>`; }).join('');
  $$('#swap .swapc').forEach(b => b.onclick = () => openSwap(b.dataset.s)); $('#swapSec').hidden = $('#swap').hidden = !e.swap.length;
  $('#mBtn').classList.remove('on'); $('#mcue').classList.remove('on'); $('#mcue').textContent = '✕ ' + (e.mcue || '');
  legendKey = '';
  if (eng && eng.S.ex !== id) eng.__seen = false;
  save(); renderLogbox(); show('detail');
}
/* 낯선 말 풀이: 이 운동 설명에 나온 말만 골라 한 줄씩 */
const GLOSS = [['골반', '허리 아래 엉덩이뼈 전체. "골반을 세웁니다" = 엉덩이를 뒤로 빼지도, 말아 넣지도 않게'], ['날개뼈', '등 뒤 양쪽의 넓적한 뼈(견갑골). 팔을 따라 위아래·앞뒤로 움직입니다'],
  ['쇄골', '목 아래 양쪽으로 가로지르는 뼈'], ['흉추', '등 윗부분(가슴 뒤쪽) 등뼈'], ['고관절', '허벅지와 골반이 만나는 엉덩이 관절'], ['햄스트링', '허벅지 뒤쪽 근육'],
  ['코어', '배·옆구리·등허리를 둘러싼 몸통 근육'], ['오버핸드', '손등이 위·앞을 보게 잡기'], ['언더핸드', '손바닥이 위·몸 쪽을 보게 잡기'], ['뉴트럴', '손바닥끼리 마주 보게 잡기'],
  ['스미스', '바가 레일을 따라 위아래로만 움직이는 기구. 균형 잡기가 쉽습니다'], ['케이블', '줄에 손잡이를 달아 당기는 기구. 도르래 높이를 바꿀 수 있습니다'], ['반동', '몸을 흔들어 그 힘으로 드는 것'], ['원판', '바에 끼우는 둥근 무게판']];
function renderGloss(e) {
  const txt = JSON.stringify([e.name, e.desc, e.cues, e.setup, e.hold, e.mcue, e.phases, (e.checks || []).map(c => [c[0], c[2]])]);
  const hit = GLOSS.filter(([w]) => txt.includes(w));
  $('#gloss').innerHTML = hit.length ? `<details class="fold gl"><summary class="sec"><span>📖 낯선 말 풀이 <span class="fh">· ${hit.map(x => x[0]).join(' · ')}</span></span><i class="chev"></i></summary><div class="card"><dl>${hit.map(([w, d]) => `<div><dt>${w}</dt><dd>${d}</dd></div>`).join('')}</dl></div></details>` : '';
}
/* 3D 화면 높이: 아래 세트 바·메뉴에 '흔한 실수 보기' 버튼이 가리지 않게 화면 높이에 맞춰 */
function fitViewer() {
  const v = $('#exView'); if (!v || !cur || EX[cur].guide) return;
  v.style.height = ''; v.style.aspectRatio = '';
  const top = v.getBoundingClientRect().top + window.scrollY, w = v.clientWidth, tools = ($('#s-detail .tools') || {}).offsetHeight || 46;
  const avail = window.innerHeight - top - 92 - 84 - tools - 18, h = Math.round(Math.max(Math.min(w * 1.25, avail), Math.min(w * .78, 300)));
  if (h < w * 1.25 - 2) { v.style.aspectRatio = 'auto'; v.style.height = h + 'px'; }
  dispatchEvent(new Event('resize')); tuckSetbar();
}
addEventListener('resize', () => { if (screen === 'detail') { clearTimeout(fitViewer.t); fitViewer.t = setTimeout(() => { const v = $('#exView'); if (v && v.style.height && Math.abs(v.offsetHeight - parseFloat(v.style.height)) > 1) fitViewer(); }, 150); } });
/* 가이드 카드(3D 없이 타이머로): 횡격막 호흡, 인클라인 걷기 */
let gT = null, gLeft = 0, gRun = false, gBreath = null;
function stopGuide() { clearInterval(gT); clearTimeout(gBreath); gT = null; gRun = false; }
const mmss = v => `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`;
function renderGuide(e) {
  const g = e.guide; gLeft = g.count ? 0 : g.min * 60;
  const top = g.kind === 'breath' ? `<div class="orb" id="orb">준비</div>` : `<div class="walker">🚶</div><div class="info">${g.info.map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('')}</div>`;
  $('#guideWrap').innerHTML = `<div class="gcard">${top}<div class="tm" id="gTm">${g.count ? `0 / ${g.count}<small style="font-size:15px;font-weight:600;color:var(--mute)"> 호흡</small>` : mmss(gLeft)}</div><div class="row"><button class="pri" id="gGo">시작</button><button id="gRe">다시</button></div></div>`;
  $('#gGo').onclick = () => { if (gRun) { stopGuide(); $('#gGo').textContent = '이어서'; return; } gRun = true; $('#gGo').textContent = '잠깐 멈춤'; if (g.count) breathe(g.pace, g.count); else gT = setInterval(tick, 1000); };
  $('#gRe').onclick = () => { stopGuide(); renderGuide(e); };
}
function breathe([inn, out], n) {   // n번 숨쉬기: 원이 커지면 들이마시기, 작아지면 내쉬기
  const o = $('#orb'); if (!o || !gRun) return;
  o.style.transitionDuration = inn + 's'; o.classList.add('in'); o.textContent = '들이마시기';
  gBreath = setTimeout(() => { if (!gRun) return; o.style.transitionDuration = out + 's'; o.classList.remove('in'); o.textContent = '내쉬기';
    gBreath = setTimeout(() => { gLeft++; const t = $('#gTm'); if (t) t.firstChild.textContent = `${gLeft} / ${n}`;
      if (gLeft >= n) { stopGuide(); o.textContent = '잘했습니다'; $('#gGo').textContent = '끝!'; const b = $('#logbox .ck:not(.on)'); if (b) b.click(); return; }
      breathe([inn, out], n); }, out * 1000); }, inn * 1000);
}
function tick() {
  gLeft = Math.max(0, gLeft - 1); const t = $('#gTm'); if (t) t.textContent = mmss(gLeft);
  if (!gLeft) { stopGuide(); $('#gGo').textContent = '끝!'; const b = $('#logbox .ck:not(.on)'); if (b) b.click(); }
}
/* ---------- 산타의 서고 ---------- */
const LETTERS = [
  { v: 'Vol.01', m: '2026. 08', s: '목은 뇌로 가는 길', t: '목은 뇌로 가는 길', bk: '#5f7f6f', fg: '#fff', h: 214, img: 'letters/vol1.webp', stamp: 86,
    note: '목뼈 안에는 뇌와 온몸을 잇는 <b>척수</b>가 지나간다네. 목이 굳으면 어깨·등·허리·골반까지 <b>도미노</b>처럼 무너지지. 담은 근육이 놀라서 생긴 반응이니, 굳히지 말고 <b>부드럽게 자주 움직여</b> 주게.', links: ['catcow', 'tspine', 'wallang'] },
  { v: 'Vol.02', m: '2026. 09', s: '눈 · 턱 · 귀', t: '목이 안 돌아가는 진짜 이유', bk: '#4f6f94', fg: '#fff', h: 226, img: 'letters/vol2.webp', stamp: 93,
    note: '목을 돌리는 힘의 절반은 <b>위쪽 목뼈(C1·C2)</b>가 맡고, 그 신호는 <b>눈·턱·귀</b>로 뻗어 있다네. 목이 뻐근할 땐 억지로 꺾지 말고 눈동자, 턱, 귀부터 풀어 주게. 그다음에 등을 돌려 주면 목이 한결 가볍지.', links: ['tspine', 'catcow', 'wallang'] },
  { v: 'Vol.03', m: '2026. 10', s: '라운드 숄더', t: '내가 정말 라운드 숄더일까?', bk: '#e2c89c', fg: '#2a2520', h: 206, img: 'letters/vol3.webp', stamp: 94,
    note: '라운드 숄더는 느낌이 아니라 <b>구조</b>의 문제라네. 등(흉추)이 굽으면 그 위의 어깨뼈가 앞으로 밀리고, 쇄골 아래·소흉근 밑 <b>좁은 통로</b>가 눌리지. 등을 펴고 날개뼈를 제자리로 돌려놓는 운동부터 시작하게.', links: ['wallang', 'tspine', 'facepull', 'rdfly'] },
  { v: 'Vol.04', m: '2026. 11', s: '호흡', t: '나는 호흡을 제대로 하고 있을까?', bk: '#e8742a', fg: '#fff', h: 232, img: 'letters/vol4.webp', stamp: 95,
    note: '<b>횡격막</b>이 제대로 내려가지 않으면 목과 어깨가 대신 숨을 쉬느라 뻐근해진다네. 숨은 앞뒤가 아니라 <b>360°</b>로. 무거운 걸 들 땐 버티는 구간에 들이마시고, 힘쓰는 순간에 내쉬게.', links: ['breath', 'squat', 'latpd'] },
  { v: 'Vol.05', m: '2026. 12', s: '무릎', t: '무릎이 아파 보신 적 있습니까?', bk: '#b4573a', fg: '#fff', h: 200, img: 'letters/vol5.webp', stamp: 95, stampFrom: '2027-01-01',
    note: '무릎은 <b>뼈는 기둥, 연골은 쿠션, 인대는 밧줄</b>처럼 한 덩어리로 움직인다네. 앉고 설 땐 무릎이 <b>안으로 꺾이지 않게</b> 엉덩이 힘으로 잡아 주고, 서 있을 땐 <b>뒤로 쫙 펴지 말게</b>. 연골은 스펀지라 걸을 때 영양을 받으니, 트레드밀에선 <b>보폭은 짧게, 발걸음은 빠르게</b> 걸어 보게.', links: ['boxsq', 'rlunge', 'hipthrust', 'incwalk'] }
];
function renderShelf() {
  const MUTE = ['#a0623e', '#c48a5c', '#7a4a2e', '#d6a879', '#8c5a3c', '#e2c29a', '#5e3a24', '#b67a4c', '#9a6d4f', '#c9a27a', '#6d4a34', '#e8d2b0', '#8a8a6a', '#7a6f86', '#b2563a'];
  let seed = 7; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const deco = () => { let h = '', w = 0; while (w < 460) { const r = rnd(); if (r < .07) { h += `<span class="stk">${[0, 1, 2].map(() => `<span style="--bk:${MUTE[Math.floor(rnd() * MUTE.length)]};width:${34 + Math.round(rnd() * 14)}px"></span>`).join('')}</span>`; w += 52; continue; } if (r < .1) { h += '<span class="orb"></span>'; w += 34; continue; } const bw = 11 + Math.round(rnd() * 12), bh = 62 + Math.round(rnd() * 34); h += `<span class="fb ${r > .95 ? 'lean' : ''}" style="--bk:${MUTE[Math.floor(rnd() * MUTE.length)]};width:${bw}px;height:calc(${bh}% - 9px)"></span>`; w += bw + 2; } return `<div class="cr" aria-hidden="true">${h}</div>`; };
  const feat = `<div class="feat"><div class="tagt">WELLNESS LETTER · 2026</div><div class="row">${LETTERS.map((L, i) => `<button class="book ${L.lock ? 'lock' : ''} l${i + 1}" data-i="${i}" style="--bk:${L.bk};--fg:${L.fg};--h:${L.h}px;--i:${i}" aria-label="${L.v} ${L.t}"><span class="band b1"></span><span class="band b2"></span><span class="band b3"></span><span class="band b4"></span><span class="v">${L.v.replace('Vol.0', '')}</span><span class="lbl"><span class="t">${L.s}</span></span>${L.lock ? '<span class="seal">🔒</span>' : `<span class="m">${L.m.slice(6)}월</span>`}</button>`).join('')}</div><div class="plate tag">8월 ─ 12월 · 그랑서울 피트니스 웰니스 레터</div></div>`;
  const sh = $('#shelf');
  const fit = () => {   // 화면 높이에 맞춰 위·아래 칸 수를 정해 책장이 세로를 꽉 채우게
    seed = 7; sh.innerHTML = feat; sh.style.height = '';
    const top = sh.getBoundingClientRect().top + window.scrollY, fh = sh.querySelector('.feat').offsetHeight;
    const H = window.innerHeight - top - 112, n = Math.max(2, Math.min(6, Math.floor((H - fh - 26) / 78)));
    const up = Math.ceil(n / 2); sh.innerHTML = Array.from({ length: up }, deco).join('') + feat + Array.from({ length: n - up }, deco).join('');
    sh.style.height = Math.max(fh + 26 + n * 70, H) + 'px';
    $$('#shelf .book').forEach(b => b.onclick = () => { const L = LETTERS[+b.dataset.i]; if (L.lock) { b.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(0)' }], { duration: 300 }); toastLock(b); return; } b.style.transform = 'translateY(-40px)'; setTimeout(() => openLetter(+b.dataset.i), 260); });
  };
  fit(); window.onresize = () => { if (screen === 'lib') fit(); };
}
function toastLock(b) { const t = document.createElement('div'); t.className = 'tag'; t.textContent = '🎅 12월 호는 아직 산타가 쓰는 중이라네. 곧 꽂아 두지!'; const old = $('#shelf .tag'); old.replaceWith(t); setTimeout(() => renderShelf(), 2600); }
function openLetter(i) {
  const L = LETTERS[i];
  $('#rVol').textContent = `${L.m} — ${L.v}`; $('#rTitle').textContent = L.t;
  $('#letter').innerHTML = `<img src="${L.img}" alt="${L.t} 웰니스 레터" loading="lazy">${L.stamp && !(L.stampFrom && today() < L.stampFrom) ? `<div class="stamp" style="top:${L.stamp}%">지난 호 · 마감<small>QR 참여는 끝났습니다</small></div>` : ''}`;
  $('#rNote').innerHTML = `🎅 <b>산타의 한 줄</b><br>${L.note}`;
  $('#rLinks').innerHTML = L.links.map((k, j) => exRow([k], j)).join(''); bindEx($('#rLinks'));
  $('#rKeepMsg').textContent = ''; $('#rKeep').onclick = () => keepLetter(L);
  show('read');
}
$('#libBack').onclick = () => show('lib', true);
$('#libGo').onclick = () => show('lib');
let warping = false;
async function warp(done) {   // 촤라라락 종이가 흩날리고 → 웅장한 원형 도서관을 위에서부터 훑어 내려와 → 서재 문으로 들어가기
  if (warping) return; warping = true; const w = $('#warp'); w.className = ''; void w.offsetWidth; w.classList.add('go');
  try { navigator.vibrate && navigator.vibrate(10); } catch (e) { }
  let arrived = false; const arrive = () => { if (arrived) return; arrived = true; w.classList.add('flash'); setTimeout(done, 260); };
  const end = () => { w.classList.add('flash'); setTimeout(() => { w.className = ''; warping = false; }, 520); };
  $('#warpSkip').onclick = () => { arrive(); end(); };
  try {
    const m = await import('./library3d.js');
    setTimeout(() => w.classList.add('on3d'), 120);
    await m.flyToLibrary($('#stage3d'), arrive, window.__warpMs || 3200);
  } catch (e) { console.error('warp', e); arrive(); }
  end();
}
async function keepLetter(L) {   // 레터 이미지를 휴대폰에 저장(앱 안에서는 저장 확인창, 일반 웹에서는 바로 내려받기)
  const name = `그랑서울_웰니스레터_${L.v}.webp`, msg = $('#rKeepMsg');
  try {
    const blob = await (await fetch(L.img)).blob();
    const dl = window.claude && window.claude.use ? await window.claude.use('downloads') : null;
    if (dl) { await dl.save({ filename: name, data: blob }); msg.textContent = '🎅 서재에서 한 권 챙겨 갔구먼!'; return; }
    const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
  } catch (e) { if (e && e.code === 'declined') return; msg.textContent = '저장이 안 되면 레터 이미지를 길게 눌러 저장해 주세요.'; }
}
function subLine() {
  const e = EX[cur], h = todayHist(cur), ss = setsOf(cur);
  return e.guide ? `${e.desc} · ${e.reps}` : e.track === 'weight' ? `${e.desc} · ${ss}세트 × ${h ? h.reps : 10}회 · 휴식 ${restOf(cur, 0) >= 120 ? '2분' : restOf(cur, 0) + '초'}` : `${e.desc} · ${ss}세트 × ${e.reps} · 천천히`;
}
function syncChips() {
  if (!eng) return;
  $$('#exView [data-v]').forEach(x => x.classList.toggle('on', x.dataset.v === eng.S.view));
  $('#jBtn').classList.toggle('on', eng.S.showJ); $('#sBtn').classList.toggle('on', eng.S.slow);
}
$$('#exView [data-v]').forEach(b => b.onclick = () => { eng && eng.setView(b.dataset.v); syncChips(); setRot($('#exView'), b.dataset.v === 'q'); });   // 3D를 누르면 바로 돌려볼 수 있게
$$('#mapView [data-mv]').forEach(b => b.onclick = () => { $$('#mapView [data-mv]').forEach(x => x.classList.toggle('on', x === b)); if (eng) { eng.S.mapView = b.dataset.mv; eng.setView(b.dataset.mv); } });
$('#jBtn').onclick = () => { if (!eng) return; eng.setJoints(!eng.S.showJ); syncChips(); };
$('#sBtn').onclick = () => { if (!eng) return; eng.setSlow(!eng.S.slow); syncChips(); };
$('#mBtn').onclick = () => { if (!eng) return; const v = !eng.S.mk; eng.setMistake(v); $('#mBtn').classList.toggle('on', v); $('#mcue').classList.toggle('on', v); };

let legendKey = '';
function onFrame({ ex, ph, i, roles, q }) {
  if (screen !== 'detail' || EX[cur].guide) return;
  $('#phTxt').textContent = ph[0]; $('#phSub').textContent = ph[1];
  $$('#tempo i').forEach((x, j) => x.classList.toggle('on', j === i));
  $('#checks').innerHTML = ex.checks.map(([lb, ok, badTxt]) => { const g = ok(q); return `<div class="ck2 ${g ? '' : 'bad'}"><i>${g ? '✓' : '!'}</i><span>${g ? lb : badTxt}</span></div>`; }).join('');
  const k = JSON.stringify(roles);
  if (k !== legendKey) {
    legendKey = k;
    $('#legend').innerHTML = ['T', 'R', 'B', 'G'].map(r => { const ms = Object.entries(roles).filter(([, x]) => x === r).map(([m]) => m); return ms.length ? `<div class="row"><span class="tagc" style="background:${ROLE[r].c}">${ROLE[r].t}</span><span>${ms.map(m => MUS[m]).join(' · ')}<br><small>${ms.map(m => MUS_SCI[m]).join(' · ')}</small></span></div>` : ''; }).join('');
  }
}

/* 기록 + 추천 */
// 세트 체크(목록의 ✓와 아래 세트 바가 함께 씁니다)
function checkSet(i) {
  const e = EX[cur], id = cur, h = P.startToday(S, id, e, today(), recOpt()), ss = setsOf(id);
  h.checks[i] = !h.checks[i]; P.markDay(S, today()); if (cond()) S.rt[today()] = routineToday();
  if (h.checks[i]) { S.sess = S.sess || {}; const t = today(), n = Date.now(), o = S.sess[t]; S.sess[t] = o ? { a: Math.min(o.a, n), b: Math.max(o.b, n) } : { a: n, b: n }; }
  h.done = h.checks.filter(Boolean).length >= ss; save(); renderLogbox();
  if (!h.checks[i]) return;
  try { navigator.vibrate && navigator.vibrate(12); } catch (er) { }
  if (allDoneToday() && !S.ratings[today()]) { stopRest(); setTimeout(openSheet, 500); return; }
  const left = ss - h.checks.filter(Boolean).length;
  if (left > 0) startRest(restOf(id, i), `다음 ${Array.from({ length: ss }, (_, k) => k).find(k => !h.checks[k]) + 1}세트`);
  else showNext(id);
}
/* ---------- 세트 바: 운동 화면 아래에 늘 떠 있는 실전 조작(무게 ± · 세트 완료) ---------- */
function tuckSetbar() {   // '흔한 실수 보기' 줄이 세트 바 자리에 걸려 있으면 바를 잠깐 내려 둠(스크롤하면 다시 나옴)
  const bar = $('#setbar'), t = $('#s-detail .tools'); if (!bar || !t) return;
  const r = t.getBoundingClientRect(), barTop = window.innerHeight - 92 - 80;
  bar.classList.toggle('tuck', screen === 'detail' && r.height > 0 && r.bottom > barTop && r.top < window.innerHeight);
}
addEventListener('scroll', () => { if (screen === 'detail') tuckSetbar(); }, { passive: true });
function renderSetbar() {
  let bar = $('#setbar');
  if (!bar) { bar = document.createElement('div'); bar.id = 'setbar'; document.body.appendChild(bar); }
  const on = screen === 'detail' && cur && EX[cur];
  document.body.classList.toggle('has-setbar', !!on);
  if (!on) { bar.classList.remove('on'); return; }
  const e = EX[cur], h = P.startToday(S, cur, e, today(), recOpt()), ss = setsOf(cur);
  const next = Array.from({ length: ss }, (_, k) => k).find(k => !h.checks[k]);
  const dots = Array.from({ length: ss }, (_, k) => `<i class="${h.checks[k] ? 'on' : k === next ? 'cur' : ''}"></i>`).join('');
  const step = S.step || 2;
  const load = e.track !== 'weight' ? `<b class="sbL">${e.reps}</b>`
    : h.w == null ? `<button class="sbW" id="sbFind">무게 적기</button><b class="sbL">× ${h.reps}회</b>`
    : `<button class="sbPm" id="sbMinus" aria-label="${step}kg 내리기">−</button><b class="sbL"><span id="sbKg">${h.w}</span>kg × ${h.reps}회</b><button class="sbPm" id="sbPlus" aria-label="${step}kg 올리기">+</button>`;
  bar.innerHTML = next == null
    ? `<div class="sbInfo"><small>${e.name}</small><b class="sbL">${ss}세트 다 했다네 👏</b></div><button class="sbGo" id="sbNext">다음 운동</button>`
    : `<div class="sbInfo"><small><span class="sbDots">${dots}</span>${next + 1} / ${ss}세트</small><div class="sbLoad">${load}</div></div><button class="sbGo" id="sbCk" aria-label="${next + 1}세트 완료">✓<span>${next + 1}세트 완료</span></button>`;
  bar.classList.add('on'); requestAnimationFrame(tuckSetbar);
  const setW = v => { h.w = Math.max(0, Math.round(v * 10) / 10); S.ex[cur].w = h.w; save(); renderLogbox(); };
  if ($('#sbMinus')) $('#sbMinus').onclick = () => setW(h.w - step);
  if ($('#sbPlus')) $('#sbPlus').onclick = () => setW(h.w + step);
  if ($('#sbFind')) $('#sbFind').onclick = () => { const t = $('#startw') || $('#logbox'); t.scrollIntoView({ behavior: 'smooth', block: 'center' }); if (!$('#startw')) setTimeout(() => $('#wIn') && $('#wIn').focus(), 400); };
  if ($('#sbCk')) $('#sbCk').onclick = () => checkSet(next);
  if ($('#sbNext')) $('#sbNext').onclick = () => { const nx = trackables().find(k => k !== cur && !isDone(k)); if (nx) openEx(nx); else show('today'); };
}
/* 처음 무게 고르기: 쉬운 쪽부터. 코스에 맞는 칸을 진하게 */
const SM = ['빈 바부터(원판 없이) 시작하세요. 기록은 끼운 원판 무게만 적어도 됩니다.', [0, 5, 10], ['빈 바', '+5kg', '+10kg']];
const MC = t => [t || '기구의 무게 핀입니다. 가장 가벼운 칸부터 10번 해 보고 정하세요.'], CB = '케이블 핀 무게(한쪽)입니다. 가벼운 칸부터 해 보고 정하세요.';
const START = {
  squat: ['덤벨 하나를 세워 가슴에 안으세요.', [4, 6, 8]], goodam: ['덤벨 하나를 가슴에, 가볍게.', [2, 4, 6]], rdl: ['양손에 하나씩 드는 덤벨 한 개 무게입니다.', [4, 6, 8]],
  dbcurl: ['한 손 덤벨 무게입니다.', [2, 3, 5]], dboh: ['덤벨 하나 무게입니다.', [3, 5, 7]], rdfly: ['한 손 덤벨 무게입니다. 아주 가볍게.', [1, 2, 3]], dbbench: ['한 손 덤벨 무게입니다.', [3, 5, 7]],
  dbrow1: ['한 손 덤벨 무게입니다.', [4, 6, 8]], dbsp: ['한 손 덤벨 무게입니다.', [2, 3, 5]], hipthrust: ['맨몸으로 먼저 해 보고, 쉬우면 덤벨 하나를 골반 위에 올리세요.', [0, 6, 10], ['맨몸', '6kg', '10kg']],
  smsquat: SM, smrdl: SM, smrow: SM, smcalf: SM, smbench: SM, smsp: SM, smsplit: SM,
  latpd: [...MC(), [10, 15, 20]], chest: [...MC(), [5, 10, 15]], row: [...MC(), [10, 15, 20]], facepull: [CB, [5, 7.5, 10]], cpush: [CB, [5, 7.5, 10]],
  lext: [...MC(), [10, 15, 20]], lcurl: [...MC(), [10, 15, 20]], hadd: [...MC(), [15, 20, 25]], habd: [...MC(), [15, 20, 25]], legpress: [...MC('기구에 적힌 원판·핀 무게예요(썰매 무게 빼고). 가볍게 시작하세요.'), [20, 30, 40]],
  aspull: ['보조 무게입니다. 숫자가 클수록 쉽습니다. 처음엔 넉넉하게 도움 받고 시작하세요.', [40, 30, 20]],
  cfly: [CB, [2.5, 5, 7.5]], cflyl: [CB, [2.5, 5, 7.5]], cflyh: [CB, [2.5, 5, 7.5]], clat: [CB, [2.5, 5, 7.5]], cfrontr: [CB, [2.5, 5, 7.5]], sapd: [CB, [5, 10, 15]], cstrow: [CB, [10, 15, 20]],
  cshrug: [CB, [10, 15, 20]], ccurl: [CB, [5, 7.5, 10]], cohtri: [CB, [5, 7.5, 10]], pallof: [CB, [5, 7.5, 10]], wchop: [CB, [5, 7.5, 10]]
};
function startBox(id, h) {
  const st = START[id]; if (!st || h.w != null) return '';
  const rec = Math.min(lv() - 1, st[1].length - 1);
  return `<div class="startw" id="startw"><b>🎅 처음 무게 고르기</b><p>${st[0]} <b>${LEVELS[lv()].name} 코스</b>라면 진한 칸부터 권하네.</p><div class="sw">${st[1].map((v, i) => `<button data-w="${v}" class="${i === rec ? 'rec' : ''}">${st[2] ? st[2][i] : v + 'kg'}</button>`).join('')}</div><span class="sm">이 무게로 <b>10번이 편하게(15번은 될 만큼)</b> 되면 딱 맞다네. 버거우면 한 칸 내리고, 너무 쉬우면 다음 세트에서 한 칸 올리게.</span></div>`;
}
function renderLogbox() {
  const e = EX[cur], id = cur, h = P.startToday(S, id, e, today(), recOpt()), ss = setsOf(id);
  $('#dSub').textContent = subLine();
  let html = '';
  if (e.track === 'weight' && cond() === 'fresh') html += `<div class="setpick"><span>오늘 세트</span><button data-p="0" class="${plus() ? '' : 'on'}">3세트 · 기본</button><button data-p="1" class="${plus() ? 'on' : ''}">4세트 · 강도 높이기</button></div>`;
  if (e.track === 'weight') html += startBox(id, h);
  if (e.track === 'weight') html += `<div class="wrow">오늘 무게 <input inputmode="decimal" id="wIn" value="${h.w ?? ''}" placeholder="kg"> kg<span class="tg">목표 ${h.reps}회 × ${ss}세트</span></div>`;
  html += '<div class="sets">' + Array.from({ length: ss }, (_, i) => `<div class="set"><span>${i + 1}세트</span><em>${e.track === 'weight' ? (h.w ?? '-') + 'kg × ' + h.reps + '회' : e.reps}</em><button class="ck ${h.checks[i] ? 'on' : ''}" data-i="${i}" aria-label="${i + 1}세트 완료">✓</button></div>`).join('') + '</div>';
  $('#logbox').innerHTML = html;
  $('#logbox').querySelectorAll('#startw button').forEach(b => b.onclick = () => { h.w = +b.dataset.w; S.ex[id].w = h.w; save(); renderLogbox(); });
  $('#logbox').querySelectorAll('.setpick button').forEach(b => b.onclick = () => { S.plus = S.plus || {}; S.plus[today()] = b.dataset.p === '1'; save(); renderLogbox(); });
  const wIn = $('#wIn');
  if (wIn) wIn.onchange = () => { const v = parseFloat(wIn.value); h.w = isNaN(v) ? null : v; S.ex[id].w = h.w; save(); renderLogbox(); };
  $$('#logbox .ck').forEach(b => b.onclick = () => checkSet(+b.dataset.i));
  renderSetbar();
  rxBox();
}
function rxBox() {
  const e = EX[cur], h = todayHist(cur);
  if (e.track !== 'weight') { $('#rx').innerHTML = '🎅 무게 없이 하는 동작이라네. 아프지 않은 범위에서 매일 해도 좋다네.'; return; }
  if (h.w == null) { $('#rx').innerHTML = '🎅 처음이라면 <b>편하게 15번은 될 무게</b>를 찾아 적어 두게. 오늘은 그 무게로 10번씩이라네.'; return; }
  if (h.rated) { const r = P.recommend(S, cur, e, P.ymd(Date.now() + 864e5)); $('#rx').innerHTML = '🎅 다음 번: ' + r.msg; return; }
  $('#rx').innerHTML = h.done ? '🎅 다 해냈구먼! <b>오늘 운동 마치기</b>에서 어땠는지 알려 주면 다음 무게를 정해 주겠네.' : `🎅 오늘은 <b>${h.w}kg × ${h.reps}회</b>를 ${setsOf(cur)}세트라네. 자세가 무너지면 바로 멈추게.`;
}
/* ---------- 쉬는 시간 타이머: 세트를 체크하면 아래에 살짝 뜹니다 ---------- */
// 쉬는 시간(ACSM 권고 기반): 큰 하체·전신 다관절 2분, 상체 다관절 90초, 작은 근육 고립 60초, 코어·스트레칭 30초. 4세트째 전엔 +30초
const REST_BIG = ['squat', 'smsquat', 'boxsq', 'rdl', 'smrdl', 'legpress', 'hipthrust', 'rlunge', 'smsplit', 'goodam'], REST_SMALL = ['dbcurl', 'dboh', 'smcalf', 'bwcalf', 'facepull', 'bandfp', 'rdfly', 'bandpa', 'backext', 'lext', 'lcurl', 'hadd', 'habd', 'cfly', 'cflyl', 'cflyh', 'cfrontr', 'clat', 'cshrug', 'ccurl', 'cohtri', 'sapd', 'pallof', 'wchop'];
const restOf = (id, i) => { const e = EX[id]; if (e.rest) return e.rest; if (e.track !== 'weight') return 30;
  const base = REST_BIG.includes(id) ? 120 : REST_SMALL.includes(id) ? 60 : 90; return base + (cond() === 'fresh' && plus() && i >= 2 ? 30 : 0); };
let rEnd = 0, rTot = 0, rT = null;
function restUI(html) { let el = $('#rest'); if (!el) { el = document.createElement('div'); el.id = 'rest'; document.body.appendChild(el); } el.innerHTML = html; el.classList.add('on'); document.body.classList.add('resting'); return el; }
function stopRest() { clearInterval(rT); rT = null; const el = $('#rest'); if (el) el.classList.remove('on'); document.body.classList.remove('resting'); }
function startRest(sec, nextLbl) {
  clearInterval(rT); rTot = sec; rEnd = Date.now() + sec * 1000;
  const el = restUI(`<svg class="ring" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="19"/><circle class="pg" cx="22" cy="22" r="19"/></svg><div class="rtx"><small>숨 고르기 · ${nextLbl}</small><b id="rTm">${mmss(sec)}</b></div><button id="rAdd">+30초</button><button id="rSkip" class="sk">건너뛰기</button>`);
  $('#rAdd').onclick = () => { rEnd += 30000; rTot += 30; tickRest(); };
  $('#rSkip').onclick = stopRest;
  tickRest(); rT = setInterval(tickRest, 250);
}
function tickRest() {
  const left = Math.max(0, Math.ceil((rEnd - Date.now()) / 1000)), t = $('#rTm'), pg = $('#rest .pg');
  if (t) t.textContent = mmss(left); if (pg) pg.style.strokeDashoffset = String(119.4 * (1 - left / rTot));
  if (!left) { clearInterval(rT); rT = null; try { navigator.vibrate && navigator.vibrate([80, 60, 80]); } catch (e) { }
    restUI('<div class="rtx go"><b>다음 세트 시작!</b><small>자세부터 다시 잡고 천천히</small></div>'); setTimeout(stopRest, 2200); }
}
function showNext(id) {
  clearInterval(rT); rT = null; const list = trackables(), nx = list.find(k => k !== id && !isDone(k));
  if (!nx) { stopRest(); return; }
  const el = restUI(`<div class="rtx nx"><small>${EX[id].name} 끝! 1~2분 쉬고</small><b>다음: ${EX[nx].name}</b></div><button id="rGo" class="gob">가기</button><button id="rX" class="sk" aria-label="닫기">✕</button>`);
  $('#rGo').onclick = () => { stopRest(); openEx(nx); }; $('#rX').onclick = stopRest;
  clearTimeout(showNext.t); showNext.t = setTimeout(() => { if (el.querySelector('#rGo')) stopRest(); }, 12000);
}
function trackables() { return itemsOf(routineToday()).items; }
function allDoneToday() { return trackables().every(isDone); }

/* ---------- 운동 후 질문 ---------- */
function openSheet() {
  const done = Object.keys(S.ex).filter(id => { const h = todayHist(id); return h && h.checks.some(Boolean); });
  const box = $('#sheetIn');
  if (!done.length) {
    box.innerHTML = `<h3>아직 체크한 세트가 없다네</h3><p class="s">운동 카드에서 세트를 끝낼 때마다 ✓를 눌러 주게. 그래야 다음 무게를 맞춰 줄 수 있다네.</p><button class="btn dark" id="sx">알겠어요</button>`;
    $('#sheet').classList.add('on'); $('#sx').onclick = closeSheet; return;
  }
  const opts = [['hard', '😮‍💨'], ['ok', '🙂'], ['easy', '😌']];
  box.innerHTML = `<h3>오늘 운동, 어땠나?</h3><p class="s">마지막 세트를 끝냈을 때를 떠올려 보게. 몇 번이나 더 할 수 있었을 것 같은가?</p>` +
    opts.map(([k, em]) => `<button class="opt" data-r="${k}"><span class="em">${em}</span><span><b>${P.RATING[k].t}</b><small>${P.RATING[k].s}</small></span></button>`).join('') +
    `<button class="btn ghost" id="sx" style="margin-top:4px">나중에</button>`;
  $('#sheet').classList.add('on');
  $('#sx').onclick = closeSheet;
  $$('#sheetIn .opt').forEach(b => b.onclick = () => { P.rateDay(S, today(), b.dataset.r); save(); afterRate(b.dataset.r, done); });
}
function afterRate(r, done) {
  const tm = P.ymd(Date.now() + 864e5);
  const lines = done.filter(id => EX[id].track === 'weight' && S.ex[id].w != null).map(id => `<div><b>${EX[id].name}</b><br>${P.recommend(S, id, EX[id], tm).msg}</div>`);
  const head = { hard: '수고했네. 버거운 날도 있는 법이라네.', ok: '좋구먼. 딱 알맞게 했다네.', easy: '허허, 여유가 있었구먼!' }[r];
  const sub = S.days.length < 3 ? '처음 몇 번은 몸이 익숙해지는 기간이라네. 느낌을 쌓아 가며 맞춰 주겠네.' : P.mode(S, today()) === 'steady' ? '요즘 꾸준히 오고 있으니 조금 빠르게 올려도 된다네.' : '띄엄띄엄 와도 괜찮다네. 대신 무게는 천천히 올리세.';
  $('#sheetIn').innerHTML = `<h3>${head}</h3><p class="s">${sub}</p>` +
    (lines.length ? `<div class="nextbox">${lines.join('')}</div>` : '') + `<button class="btn dark" id="sx">확인</button>`;
  $('#sx').onclick = () => { closeSheet(); if (screen === 'detail') rxBox(); renderToday(); };
}
/* 대체 운동: 3D 동작이 있으면 그 운동으로, 없으면 방법 카드 */
function openSwap(name) {
  const w = SWAPS[name];
  if (w && w.to) { if (w.grip) { S.grip = S.grip || {}; S.grip[w.to] = w.grip; save(); } openEx(w.to); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  const box = $('#sheetIn');
  box.innerHTML = w ? `<h3>${name}</h3><p class="s">${w.what}</p>
    ${w.mus ? `<div class="swmus">${w.mus.map(m => `<span>${MUS[m]}</span>`).join('')}</div>` : ''}
    <ol class="swhow">${w.how.map(h => `<li>${h}</li>`).join('')}</ol>
    <div class="hb">✕ ${w.bad}</div>
    <p class="s" style="margin-top:12px">${w.soon ? '3D 동작은 곧 추가됩니다.' : '이 운동은 방법만 안내합니다.'}</p>
    <button class="btn dark" id="sx" style="width:100%">닫기</button>`
    : `<h3>${name}</h3><p class="s">방법을 준비 중입니다.</p><button class="btn dark" id="sx" style="width:100%">닫기</button>`;
  $('#sheet').classList.add('on'); $('#sx').onclick = closeSheet;
}
function closeSheet() { $('#sheet').classList.remove('on'); }
$('#sheet').onclick = e => { if (e.target.id === 'sheet') closeSheet(); };

/* ---------- 부위 ---------- */
let sel = null, selG = null;
const GEN = { chest: 'CHEST', back: 'BACK', shoulder: 'SHOULDER', arm: 'ARMS', lower: 'LOWER', core: 'CORE' };
function renderGrp() {
  const g = $('#grpChips'); if (!g) return;
  g.innerHTML = GROUPS.map(G => `<button class="${selG === G.k ? 'on' : ''}" data-g="${G.k}" aria-pressed="${selG === G.k}">${G.name}<small>${GEN[G.k]}</small></button>`).join('');
  g.querySelectorAll('button').forEach(b => b.onclick = () => {
    selG = selG === b.dataset.g ? null : b.dataset.g; sel = null; const G = GROUPS.find(x => x.k === selG);
    eng && eng.setSel(G ? G.mus : null); renderGrp(); renderSel();
    if (G) $('#selbox').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}
function renderSel() {
  const b = $('#selbox');
  if (selG && !sel) {
    const G = GROUPS.find(x => x.k === selG), mus = Object.fromEntries(POOL);
    b.innerHTML = `<div class="ttl"><b>${G.name}</b><small>${G.ids.length}가지 운동</small></div>` + G.ids.filter(k => EX[k]).map((k, i) => exRow([k, '', mus[k] || []], i)).join('');
    bindEx(b); return;
  }
  if (!sel) { b.innerHTML = ''; return; }
  const list = POOL.filter(([, ms]) => ms.includes(sel));
  b.innerHTML = `<div class="ttl"><b>${MUS[sel] || sel}</b><small>${MUS_SCI[sel] || ''}</small></div>` + (list.length ? list.map(([k, ms], i) => exRow([k, '', ms], i)).join('') : '<p class="lead">이 부위 운동은 곧 추가될 거라네.</p>');
  bindEx(b);
}

/* ---------- 기록 ---------- */
/* ---------- 하루 운동 정리: 세 개의 링 + 숫자 ---------- */
let sumDay = null;
function daySummary(d) {
  let sets = 0, vol = 0; const mus = {}, names = [];
  for (const id in S.ex) for (const h of S.ex[id].hist) {
    if (h.d !== d || !EX[id]) continue; const n = h.checks.filter(Boolean).length; if (!n) continue;
    sets += n; names.push(EX[id].name); if (EX[id].track === 'weight' && h.w) vol += h.w * (h.reps || 10) * n;
    const r = EX[id].roles ? EX[id].roles(EX[id].conc || 'up') : {}; for (const k in r) if (r[k] === 'T' || r[k] === 'R') mus[k] = (mus[k] || 0) + n * (r[k] === 'T' ? 1 : .6);
  }
  const ses = (S.sess || {})[d]; let min = ses ? Math.round((ses.b - ses.a) / 60000) + 2 : Math.round(sets * 2.5);
  if (!sets) min = 0; min = Math.min(min, 150);
  const rt = S.rt[d] || (d === today() && cond() ? routineToday() : null);
  const plan = rt && ROUTINES[rt] ? (d === today() ? itemsOf(rt).items : ROUTINES[rt].items.map(r => r[0]).filter(k => EX[k])).reduce((a, k) => a + (d === today() ? setsOf(k) : (EX[k].track === 'weight' ? 3 : (EX[k].sets || 1))), 0) : 0;
  const c = (S.cond || {})[d] || (d === today() ? cond() : null), met = c === 'fresh' ? 5 : c === 'tired' ? 2.8 : 3.5;
  const kcal = S.bw && min ? Math.round(met * S.bw * min / 60) : null;
  const top = Object.entries(mus).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k]) => MUS[k].replace(/\(.*\)/, ''));
  return { sets, plan: Math.max(plan, sets), vol: Math.round(vol), min, kcal, top, names };
}
function renderDaySum() {
  const t = today(); if (!sumDay) sumDay = t;
  const days = Array.from({ length: 7 }, (_, i) => P.ymd(Date.now() - (6 - i) * 864e5));
  const D = daySummary(sumDay), wk = S.days.filter(x => { const g = P.daysBetween(x, sumDay); return g >= 0 && g < 7; }).length;
  const R = [[52, '#ff7a1a', D.plan ? D.sets / D.plan : 0], [38, '#e8a93a', D.min / 40], [24, '#5f7f6f', wk / goal()]];
  const ring = ([r, col, v]) => { const L = 2 * Math.PI * r, off = L * (1 - Math.min(1, v)); return `<circle class="bg" cx="70" cy="70" r="${r}" stroke="${col}"/><circle class="fg" cx="70" cy="70" r="${r}" stroke="${col}" stroke-dasharray="${L.toFixed(1)}" stroke-dashoffset="${L.toFixed(1)}" data-off="${off.toFixed(1)}"/>`; };
  const wd = ['일', '월', '화', '수', '목', '금', '토'], lbl = d => d === t ? '오늘' : `${+d.slice(5, 7)}/${+d.slice(8)}`;
  const has = d => Object.values(S.ex).some(x => x.hist.some(h => h.d === d && h.checks.some(Boolean)));
  $('#daySum').innerHTML = `<div class="dh"><b>${sumDay === t ? '오늘의 운동 정리' : lbl(sumDay) + ' 운동 정리'}</b><span>${D.names.length ? D.names.length + '가지 운동' : '아직 기록이 없습니다'}</span></div>
  <div class="days">${days.map(d => `<button data-d="${d}" class="${d === sumDay ? 'on' : ''}"><b>${+d.slice(8)}</b>${wd[new Date(d + 'T12:00').getDay()]}<i class="${has(d) ? '' : 'no'}"></i></button>`).join('')}</div>
  <div class="rings"><svg viewBox="0 0 140 140" role="img" aria-label="세트 ${D.sets}/${D.plan}, 운동 ${D.min}분, 이번 주 ${wk}일">${R.map(ring).join('')}</svg>
  <div class="lg"><div><small><i style="background:#ff7a1a"></i>세트</small><b>${D.sets}<em>${D.plan ? ' / ' + D.plan + '세트' : '세트'}</em></b></div><div><small><i style="background:#e8a93a"></i>운동 시간</small><b>${D.min}<em> / 40분</em></b></div><div><small><i style="background:#5f7f6f"></i>이번 주</small><b>${wk}<em> / ${goal()}일</em></b></div></div></div>
  <div class="tiles"><div><small>들어 올린 무게(총합)</small>${D.vol || !D.sets ? `<b>${D.vol.toLocaleString()}<em> kg</em></b>` : '<div class="bw">운동 화면에서 무게를 적으면 계산됩니다</div>'}</div>
  <div><small>소모 칼로리(추정)</small>${S.bw ? `<b>${D.kcal ?? 0}<em> kcal</em></b><button class="bwx" id="bwX">${S.bw}kg 기준 · 바꾸기</button>` : `<div class="bw">몸무게 <input id="bwIn" inputmode="decimal" placeholder="kg" aria-label="몸무게"> kg</div>`}</div>
  <div class="wide"><small>오늘 가장 많이 일한 근육</small><div class="mus">${D.top.length ? D.top.map(m => `<span>${m}</span>`).join('') : '<span>세트를 체크하면 보입니다</span>'}</div></div></div>
  <p class="fine">칼로리는 몸무게와 운동 시간으로 낸 대략값입니다. 근육량 변화는 테크노짐 체크업으로 확인해 보세요.</p>`;
  $$('#daySum .days button').forEach(b => b.onclick = () => { sumDay = b.dataset.d; renderDaySum(); });
  const bx = $('#bwX'); if (bx) bx.onclick = () => { S.bw = null; save(); renderDaySum(); setTimeout(() => $('#bwIn') && $('#bwIn').focus(), 50); };
  const bw = $('#bwIn'); if (bw) bw.onchange = () => { const v = parseFloat(bw.value); if (v > 25 && v < 250) { S.bw = v; save(); renderDaySum(); } };
  requestAnimationFrame(() => requestAnimationFrame(() => $$('#daySum .fg').forEach(c => c.style.strokeDashoffset = c.dataset.off)));
}
/* ---------- 성장 기록: 주간 운동 일수 · 운동별 무게 변화 ---------- */
const svgTip = (svg, x, y, txt) => {   // 탭한 막대·점 위에 값 말풍선
  svg.querySelector('.tip')?.remove();
  const w = txt.length * 6.4 + 14, g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.setAttribute('class', 'tip');
  const bx = Math.min(Math.max(x - w / 2, 0), 320 - w);
  g.innerHTML = `<rect class="tipbox" x="${bx}" y="${y - 26}" width="${w}" height="20" rx="6"/><text class="tiptx" x="${bx + w / 2}" y="${y - 12}" text-anchor="middle">${txt}</text>`;
  svg.appendChild(g); clearTimeout(svgTip.t); svgTip.t = setTimeout(() => g.remove(), 2500);
};
let growPer = 'w';
const PER = { w: '주', m: '월', y: '년', all: '전체' };
// 날짜별 세트 수·들어 올린 무게(kg) 모으기
function dayStats() {
  const m = {};
  for (const id in S.ex) for (const h of S.ex[id].hist) {
    const n = h.checks.filter(Boolean).length; if (!n) continue;
    const o = m[h.d] || (m[h.d] = { sets: 0, vol: 0 }); o.sets += n;
    if (h.w != null && EX[id] && EX[id].track === 'weight') o.vol += h.w * (h.reps || 0) * n;
  }
  for (const d of S.days) m[d] = m[d] || { sets: 0, vol: 0 };
  return m;
}
// 기간 → 시작일과 막대 묶음(일·주·월)
function periodRange(per) {
  const t = new Date(today() + 'T00:00'), add = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const first = [...S.days].sort()[0] || today();
  if (per === 'w') return { from: P.ymd(add(t, -6)), unit: 'd', n: 7 };
  if (per === 'm') return { from: P.ymd(add(t, -29)), unit: 'd', n: 30 };
  if (per === 'y') return { from: P.ymd(new Date(t.getFullYear(), t.getMonth() - 11, 1)), unit: 'mo', n: 12 };
  const span = P.daysBetween(first, today());   // 전체: 기간 길이에 맞춰 일·주·월로
  if (span < 14) return { from: first, unit: 'd', n: span + 1 };
  if (span < 120) { const f = new Date(first + 'T00:00'); const mon = add(f, -((f.getDay() + 6) % 7)); return { from: P.ymd(mon), unit: 'wk', n: Math.floor(P.daysBetween(P.ymd(mon), today()) / 7) + 1 }; }
  const f = new Date(first + 'T00:00'); return { from: P.ymd(new Date(f.getFullYear(), f.getMonth(), 1)), unit: 'mo', n: (t.getFullYear() - f.getFullYear()) * 12 + t.getMonth() - f.getMonth() + 1 };
}
function buckets(rg, ds) {
  const out = [], start = new Date(rg.from + 'T00:00'), WD = '일월화수목금토';
  for (let i = 0; i < rg.n; i++) {
    let a, b, lbl;
    if (rg.unit === 'd') { a = new Date(start); a.setDate(start.getDate() + i); b = a; lbl = rg.n <= 7 ? WD[a.getDay()] : (a.getMonth() + 1) + '/' + a.getDate(); }
    else if (rg.unit === 'wk') { a = new Date(start); a.setDate(start.getDate() + 7 * i); b = new Date(a); b.setDate(a.getDate() + 6); lbl = (a.getMonth() + 1) + '/' + a.getDate(); }
    else { a = new Date(start.getFullYear(), start.getMonth() + i, 1); b = new Date(a.getFullYear(), a.getMonth() + 1, 0); lbl = (a.getMonth() + 1) + '월'; }
    const A = P.ymd(a), B = P.ymd(b); let sets = 0, days = 0, vol = 0;
    for (const d in ds) if (d >= A && d <= B) { sets += ds[d].sets; vol += ds[d].vol; days++; }
    out.push({ A, B, lbl, sets, days, vol });
  }
  return out;
}
function renderGrowWeek() {
  const box = $('#growWeek'); if (!box) return;
  const ds = dayStats(), rg = periodRange(growPer), bs = buckets(rg, ds);
  const daily = rg.unit === 'd', val = b => daily ? b.sets : b.days, unitTx = daily ? '세트' : '일';
  const inR = Object.keys(ds).filter(d => d >= rg.from && d <= today());
  const totDays = inR.length, totSets = inR.reduce((s, d) => s + ds[d].sets, 0), totVol = Math.round(inR.reduce((s, d) => s + ds[d].vol, 0));
  const seg = `<div class="seg pseg">${Object.entries(PER).map(([k, v]) => `<button data-k="${k}" class="${growPer === k ? 'on' : ''}">${v}</button>`).join('')}</div>`;
  const per = growPer === 'all' ? `${rg.from.slice(2).replace(/-/g, '.')} 시작부터` : { w: '최근 7일', m: '최근 30일', y: '최근 12개월' }[growPer];
  const sum = `<div class="gsum"><div><b>${totDays}</b><span>운동한 날</span></div><div><b>${totSets}</b><span>완료 세트</span></div><div><b>${totVol >= 10000 ? (totVol / 1000).toFixed(1) + 't' : totVol.toLocaleString() + 'kg'}</b><span>들어 올린 무게</span></div></div>`;
  const W = 320, H = 130, top = 14, bot = 22, maxY = Math.max(daily ? 6 : 4, ...bs.map(val)), y = v => top + (H - top - bot) * (1 - v / maxY);
  const slot = W / bs.length, bw = Math.max(3, Math.min(22, slot * .62)), lblEvery = Math.ceil(bs.length / 7);
  let g = `<line class="gl" x1="0" x2="${W}" y1="${y(0)}" y2="${y(0)}"/><line class="gl" x1="0" x2="${W}" y1="${y(maxY)}" y2="${y(maxY)}"/><text class="ax" x="${W}" y="${y(maxY) - 4}" text-anchor="end">${maxY}${unitTx}</text>`;
  if (!daily && rg.unit === 'wk') g += `<line class="goal" x1="0" x2="${W}" y1="${y(goal())}" y2="${y(goal())}"/><text class="ax" x="0" y="${y(goal()) - 4}">목표 주 ${goal()}일</text>`;
  bs.forEach((b, i) => {
    const v = val(b), x = i * slot + (slot - bw) / 2, h = y(0) - y(v), r = Math.min(bw / 2, 4, h / 2), last = i === bs.length - 1;
    if (v) g += `<path class="bar ${last ? '' : 'dim'}" d="M${x},${y(0)} V${y(v) + r} Q${x},${y(v)} ${x + r},${y(v)} H${x + bw - r} Q${x + bw},${y(v)} ${x + bw},${y(v) + r} V${y(0)} Z"/>`;
    if ((i % lblEvery === 0 && bs.length - 1 - i >= lblEvery) || last) g += `<text class="ax" x="${x + bw / 2}" y="${H - 6}" text-anchor="middle">${last && growPer !== 'all' ? (daily ? '오늘' : rg.unit === 'mo' ? '이번 달' : '이번 주') : b.lbl}</text>`;
    g += `<rect class="hit" data-i="${i}" x="${i * slot}" y="0" width="${slot}" height="${H}"/>`;
  });
  const title = daily ? '하루 세트 수' : rg.unit === 'wk' ? '주별 운동한 날' : '월별 운동한 날';
  box.innerHTML = `${seg}<div class="gh"><b>${title}</b><span>${per}</span></div>${sum}<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${title}: ${bs.map(b => b.lbl + ' ' + val(b) + unitTx).join(', ')}">${g}</svg>`;
  const svg = box.querySelector('svg');
  box.querySelectorAll('.hit').forEach(r => r.onclick = () => { const i = +r.dataset.i, b = bs[i]; svgTip(svg, i * slot + slot / 2, y(val(b)), daily ? `${b.A.slice(5).replace('-', '/')} · ${b.sets}세트` : `${b.lbl}${rg.unit === 'wk' ? ' 주' : ''} · ${b.days}일 · ${b.sets}세트`); });
  box.querySelectorAll('.pseg button').forEach(b => b.onclick = () => { growPer = b.dataset.k; renderGrowWeek(); renderGrowEx(); });
}
let growPick = null;
function renderGrowEx() {
  const box = $('#growEx'); if (!box) return;
  const series = {};
  for (const id in S.ex) { if (!EX[id] || EX[id].track !== 'weight') continue; const pts = S.ex[id].hist.filter(h => h.w != null && h.checks.some(Boolean)).map(h => ({ d: h.d, w: h.w, r: h.reps })); if (pts.length) series[id] = pts.sort((a, b) => a.d.localeCompare(b.d)); }
  const ids = Object.keys(series).sort((a, b) => series[b].length - series[a].length);
  if (!ids.length) { box.innerHTML = `<div class="gh"><b>운동별 무게 변화</b></div><p class="empty">무게를 적고 세트를 체크하면, 운동마다 무게가 어떻게 늘었는지 산타가 여기에 그려 주겠네.</p>`; return; }
  if (!growPick || !series[growPick]) growPick = ids[0];
  const from = periodRange(growPer).from, inP = series[growPick].filter(p => p.d >= from), pts = (inP.length ? inP : series[growPick].slice(-1)).slice(-150), first = pts[0], last = pts[pts.length - 1], best = Math.max(...pts.map(p => p.w)), diff = Math.round((last.w - first.w) * 10) / 10;
  const chips = `<div class="chips">${ids.map(id => `<button data-id="${id}" class="${id === growPick ? 'on' : ''}">${EX[id].name}</button>`).join('')}</div>`;
  const head = `<div class="gh"><b>운동별 무게 변화</b><span>${{ w: '최근 7일', m: '최근 30일', y: '최근 12개월', all: '시작부터' }[growPer]} · ${pts.length}번</span></div>${chips}<p class="gs">${growPer === 'all' ? '처음' : '이 기간 처음'} <b>${first.w}kg</b> → 지금 <b>${last.w}kg</b>${diff > 0 ? ` · <b>+${diff}kg</b> 늘었다네` : diff < 0 ? ` · 자세를 다지는 중이라네` : ''} · 최고 <b>${best}kg</b></p>`;
  if (pts.length < 2) { box.innerHTML = head + `<p class="empty">한 번 더 적으면 그래프가 그려진다네.</p>`; bindChips(); return; }
  const W = 320, H = 130, top = 16, bot = 22, l = 4, r = 4, ws = pts.map(p => p.w), lo = Math.min(...ws), hi = Math.max(...ws), pad = Math.max(1, (hi - lo) * .25);
  const y = v => top + (H - top - bot) * (1 - (v - (lo - pad)) / ((hi + pad) - (lo - pad))), x = i => l + (W - l - r) * (i / (pts.length - 1));
  let g = `<line class="gl" x1="0" x2="${W}" y1="${y(hi)}" y2="${y(hi)}"/><text class="ax" x="0" y="${y(hi) - 4}">${hi}kg</text>`;
  if (lo !== hi) g += `<line class="gl" x1="0" x2="${W}" y1="${y(lo)}" y2="${y(lo)}"/><text class="ax" x="0" y="${y(lo) + 12}">${lo}kg</text>`;
  g += `<path class="ln" d="${pts.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ',' + y(p.w).toFixed(1)).join(' ')}"/>`;
  pts.forEach((p, i) => { if (pts.length <= 16 || i === pts.length - 1) g += `<circle class="dot" cx="${x(i)}" cy="${y(p.w)}" r="${i === pts.length - 1 ? 5 : 3.5}"/>`; });
  g += `<text class="vl" x="${x(pts.length - 1)}" y="${y(last.w) - 10}" text-anchor="end">${last.w}kg</text>`;
  g += `<text class="ax" x="${x(0)}" y="${H - 6}">${pts[0].d.slice(5).replace('-', '/')}</text><text class="ax" x="${x(pts.length - 1)}" y="${H - 6}" text-anchor="end">${last.d.slice(5).replace('-', '/')}</text>`;
  const hw = (W - l - r) / (pts.length - 1); pts.forEach((p, i) => { g += `<rect class="hit" data-i="${i}" x="${x(i) - hw / 2}" y="0" width="${hw}" height="${H}"/>`; });
  box.innerHTML = head + `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${EX[growPick].name} 무게 변화: ${pts.map(p => p.d.slice(5) + ' ' + p.w + 'kg').join(', ')}">${g}</svg>`;
  const svg = box.querySelector('svg');
  box.querySelectorAll('.hit').forEach(h => h.onclick = () => { const i = +h.dataset.i, p = pts[i]; svgTip(svg, x(i), y(p.w) - 4, `${p.d.slice(5).replace('-', '/')} · ${p.w}kg × ${p.r}회`); });
  bindChips();
  function bindChips() { box.querySelectorAll('.chips button').forEach(b => b.onclick = () => { growPick = b.dataset.id; renderGrowEx(); }); }
}
function renderLog() {
  header(); renderAcct(); renderDaySum(); renderGrowWeek(); renderGrowEx();
  const t = today(), wk = S.days.filter(d => { const g = P.daysBetween(d, t); return g >= 0 && g < 7; }).length;
  let sets = 0; for (const id in S.ex) for (const h of S.ex[id].hist) sets += h.checks.filter(Boolean).length;
  const sq = S.ex.squat ? Math.max(0, ...S.ex.squat.hist.filter(h => h.done && h.w).map(h => h.w)) : 0;
  const md = P.mode(S, t);
  $('#modeNote').innerHTML = !S.days.length ? `아직 첫 운동 전이라네. <b>${LEVELS[lv()].em} ${LEVELS[lv()].name} 코스</b>로 시작하고, 세트를 체크하고 운동 후 느낌을 알려 주면 다음 무게를 맞춰 주겠네. 올릴 땐 <b>횟수 먼저(+2회), 12회가 되면 무게 한 단계</b>라네.` : (S.pace === 'auto' ? `최근 2주 출석을 보니 <b>${md === 'steady' ? '꾸준 모드' : '천천히 모드'}</b>라네. ` : `직접 고른 <b>${P.PACE[S.pace]}</b> 속도라네. `) +
    (md === 'steady' ? '같은 무게로 두 번 연속 깔끔하게 해내거나, "쉬웠어요"가 나오면 바로 올려 주겠네.' : '같은 무게로 두 번 연속 해내고 여유가 있을 때, 또는 3주 차에 한 단계 올리겠네.') +
    ' 올릴 땐 <b>횟수 먼저(+2회), 12회가 되면 무게 한 단계</b>라네.';
  $('#planSeg').innerHTML = `<button data-k="plan" class="${free() ? '' : 'on'}">4주 플랜${round() > 1 ? ' · ' + round() + '라운드' : ''}</button><button data-k="free" class="${free() ? 'on' : ''}">자유 운동</button>`;
  $('#planHint').textContent = free() ? '주차 없이 하고 싶은 부위로 운동합니다. 4주 플랜을 누르면 1주차부터 새 라운드를 시작합니다.' : '1주차부터 4주 동안 단계별로 올라갑니다. 4주가 끝나면 2라운드와 자유 운동 중에 고를 수 있습니다.';
  $$('#planSeg button').forEach(b => b.onclick = () => { if (b.dataset.k === 'free') { if (!free()) goFree(); } else if (free()) { S.round = round() + 1; S.start = today(); S.mode = 'plan'; delete S.lvChk; save(); } renderLog(); });
  $('#lvSeg').innerHTML = [1, 2, 3].map(k => `<button data-k="${k}" class="${lv() === k ? 'on' : ''}">${LEVELS[k].em} ${LEVELS[k].name}</button>`).join('');
  $('#lvHint').textContent = LEVELS[lv()].d;
  $$('#lvSeg button').forEach(b => b.onclick = () => { setLevel(+b.dataset.k); renderLog(); });
  $('#goalSeg').innerHTML = [2, 3, 4].map(k => `<button data-k="${k}" class="${goal() === k ? 'on' : ''}">주 ${k}일</button>`).join('');
  $$('#goalSeg button').forEach(b => b.onclick = () => { S.goal = +b.dataset.k; save(); renderLog(); });
  const pains = S.pain || [];
  $('#painSeg').className = 'seg multi'; $('#painSeg').innerHTML = `<button data-k="" class="${pains.length ? '' : 'on'}">없음</button>` + Object.entries(PAIN).map(([k, v]) => `<button data-k="${k}" class="${pains.includes(k) ? 'on' : ''}">${v.n}</button>`).join('');
  $$('#painSeg button').forEach(b => b.onclick = () => { const k = b.dataset.k; S.pain = !k ? [] : pains.includes(k) ? pains.filter(x => x !== k) : [...pains, k]; save(); renderLog(); });
  $('#paceSeg').innerHTML = Object.entries(P.PACE).map(([k, v]) => `<button data-k="${k}" class="${S.pace === k ? 'on' : ''}">${v}</button>`).join('');
  $('#paceHint').textContent = { auto: '출석 빈도와 운동 후 느낌을 보고 알아서 정합니다. (추천)', slow: '띄엄띄엄 오는 분께. 여유가 확실할 때나 3주 차에만 올립니다.', fast: '자주 오는 분께. 깔끔하게 해내면 바로 올립니다.' }[S.pace];
  $$('#paceSeg button').forEach(b => b.onclick = () => { S.pace = b.dataset.k; save(); renderLog(); });
  $('#stepSeg').innerHTML = [1, 2, 2.5].map(v => `<button data-v="${v}" class="${S.step === v ? 'on' : ''}">${v}kg</button>`).join('');
  $$('#stepSeg button').forEach(b => b.onclick = () => { S.step = +b.dataset.v; save(); renderLog(); });
  const rows = [];
  for (const id in S.ex) for (const h of S.ex[id].hist) if (h.checks.some(Boolean)) rows.push([h.d, id, h]);
  rows.sort((a, b) => b[0].localeCompare(a[0]));
  $('#hist').innerHTML = rows.slice(0, 12).map(([d, id, h]) => `<div><b>${d.slice(5).replace('-', '/')}</b><span>${EX[id].name}</span><small>${EX[id].track === 'weight' ? `${h.w ?? '-'}kg × ${h.reps}회 · ` : ''}${h.checks.filter(Boolean).length}세트${h.rating ? ' · ' + P.RATING[h.rating].t : ''}</small></div>`).join('') || '<p class="lead">아직 기록이 없다네.</p>';
}

/* ---------- 1월부터 '운동 가이드': 산타 말투·표지를 기본 앱으로 (12월 31일까지는 산타) ---------- */
const PLAIN = today() >= '2027-01-01';
const SKIP_IMP = '#cues,#checks,#setup,#hold,#mcue,#phTxt,#phSub,.meta,#legend,#gloss,#guideWrap,#dSub,#dName,.nm,.swlist,input,textarea,script,style';
const jamo = (ch, fin) => String.fromCharCode(ch.charCodeAt(0) - (ch.charCodeAt(0) - 0xAC00) % 28 + fin);
const hasFin = ch => ch >= '가' && ch <= '힣' && (ch.charCodeAt(0) - 0xAC00) % 28 > 0;
const finOf = ch => (ch.charCodeAt(0) - 0xAC00) % 28;
const E = '(?=[.!?,…)\\s]|$)';
const PLAIN_RULES = [
  [/산타의 한마디/g, '오늘의 한마디'], [/산타의 서고/g, '웰니스 레터 서고'], [/산타의 비법서|산타의 운동 비법서|산타 비법서/g, '운동 가이드'], [/산타가 /g, ''], [/산타의 /g, ''], [/산타/g, '가이드'],
  [/🎅/g, '💬'], [/자네에게/g, '회원님께'], [/자네/g, '회원님'], [/비법서/g, '운동 가이드'], [/비법/g, '팁'],
  [new RegExp('주겠네' + E, 'g'), '드리겠습니다'], [new RegExp('주게' + E, 'g'), '주세요'],
  [new RegExp('([가-힣])겠네' + E, 'g'), '$1겠습니다'],
  [new RegExp('아니라네' + E, 'g'), '아닙니다'], [new RegExp('거라네' + E, 'g'), '것입니다'],
  [new RegExp('^이?라네' + E), '입니다'], [new RegExp('^이?다네' + E), '입니다'],   // <b>…</b>라네 처럼 굵은 글씨 뒤에 붙은 경우
  [new RegExp('([가-힣])이라네' + E, 'g'), '$1입니다'], [new RegExp('([가-힣])라네' + E, 'g'), '$1입니다'],
  [new RegExp('([가-힣])다네' + E, 'g'), (m, c) => finOf(c) === 4 ? jamo(c, 17) + '니다' : hasFin(c) ? c + '습니다' : c + '답니다'],
  [new RegExp('([가-힣])구먼' + E, 'g'), (m, c) => hasFin(c) ? c + '습니다' : jamo(c, 17) + '니다'],
  [new RegExp('하네' + E, 'g'), '합니다'], [new RegExp('([가-힣])네' + E, 'g'), (m, c) => hasFin(c) && finOf(c) !== 4 ? c + '습니다' : m],
  [/([가-힣])(나|가)\?/g, '$1$2요?'], [/어떤가요\?/g, '어떠세요?'],
];
const IMP = /([가-힣])게(?=[.!])/g;   // '~하게.' 명령 → '~하세요.' (운동 설명 문장에는 안 씀)
function plainText(t, imp) {
  for (const [re, to] of PLAIN_RULES) t = t.replace(re, to);
  if (imp) t = t.replace(IMP, (m, c) => (hasFin(c) ? c + '으' : c) + '세요');
  if (imp) t = t.replace(/([가-힣])지(?=[.!])/g, (m, c) => hasFin(c) ? c + '습니다' : jamo(c, 17) + '니다');   // '~무너지지.' → '무너집니다.'
  return t;
}
function plainize(root) {
  if (!root || !root.nodeType) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) { const el = n.parentElement; if (!el || el.closest('script,style')) continue;
    const v = plainText(n.nodeValue, !el.closest(SKIP_IMP)); if (v !== n.nodeValue) n.nodeValue = v; }
}
if (PLAIN) {
  document.documentElement.classList.add('plain'); document.title = '운동 가이드 · 그랑서울 피트니스';
  const img = $('#cover img'); if (img) { img.src = 'guide-cover.png'; img.alt = '운동 가이드'; }
  $$('#cover .tag, #onb .tag').forEach(t => t.textContent = 'GRAN SEOUL FITNESS');
  const cp = $('#cover p'); if (cp) cp.innerHTML = '3D로 보고 따라 하는<br>그랑서울 피트니스 운동 가이드입니다.';
  const gi = $('#gCode'); if (gi) gi.placeholder = '교환 코드 (XXXX-XXXX)';
  $$('[aria-label],[alt],[title]').forEach(el => ['aria-label', 'alt', 'title'].forEach(k => { const v = el.getAttribute(k); if (v) el.setAttribute(k, plainText(v, false)); }));
  plainize(document.body);
  new MutationObserver(ms => { for (const m of ms) { if (m.type === 'characterData') { const el = m.target.parentElement; if (el) { const v = plainText(m.target.nodeValue, !el.closest(SKIP_IMP)); if (v !== m.target.nodeValue) m.target.nodeValue = v; } } else m.addedNodes.forEach(x => x.nodeType === 3 ? plainize(x.parentNode) : x.nodeType === 1 && plainize(x)); } })
    .observe(document.body, { childList: true, subtree: true, characterData: true });
}
header(); renderToday(); sbInit();
window.__app = { S, openEx, show, openSheet, save };
window.__openEx = openEx;
/* 3D 화면 잠금: 기본은 고정(스크롤해도 안 돌아감), 버튼을 누르면 손가락으로 돌려보기 */
function setRot(view, on) {
  const b = view.querySelector('.rotbtn'); if (!b) return;
  b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.textContent = on ? '🔓 돌리는 중' : '🔒 고정';
  view.classList.toggle('rot', on); eng && eng.setRotate(on);
}
document.querySelectorAll('.rotbtn').forEach(b => b.onclick = ev => { ev.stopPropagation(); const v = b.closest('.viewer'); setRot(v, !v.classList.contains('rot')); });
