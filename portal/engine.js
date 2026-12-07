/* ═════════════ СОСТОЯНИЕ ═════════════ */
const KEY = 'acad-v2';
let S = {c:{}, task1:'', t1checks:{}, name:''};
try {
  const raw = localStorage.getItem(KEY);
  if (raw) S = Object.assign(S, JSON.parse(raw));
} catch(e) {}
function save(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(e) {} }
function cs(id){ if (!S.c[id]) S.c[id] = {done:{}, best:null}; return S.c[id]; }
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const C = {}; COURSES.forEach(c => C[c.id] = c);
function progress(id){
  const c = C[id], st = cs(id);
  const n = c.lessons.filter(l => st.done[l.id]).length + (st.best!==null && st.best>=c.pass ? 1 : 0);
  return Math.round(n/(c.lessons.length+1)*100);
}
function finalPassed(){ const st = cs('final'); return st.best!==null && st.best>=FINAL.pass; }

/* ═════════════ ВНЕШНИЕ КУРСЫ И ПРОГРЕСС ═════════════ */
const EXT1C_KEY = 'acad-1c-course-v2', SEC_KEY = 'acad-sec-v2', SBP_KEY = 'acad-sbp-v1';
function readExtRaw(lsKey, stateKey){
  let p = null;
  try { p = JSON.parse(localStorage.getItem(lsKey)||'null'); } catch(_) {}
  if (!p && S[stateKey] && typeof S[stateKey] === 'object') p = S[stateKey];
  return p && typeof p === 'object' ? p : {};
}
function commonProg(id){
  if (id==='1c') return extProg();
  if (id==='sec'){
    const p = readExtRaw(SEC_KEY, 'extSec');
    const pass = !!(p._pass || (p.final && p.final.passed));
    const best = p._best!=null ? p._best : (p.final && p.final.total ? Math.round(p.final.score/p.final.total*100) : null);
    let pct = p._pct || 0;
    if (!pct && p.tasks && Object.keys(p.tasks).length){
      const d = Object.values(p.tasks).filter(t=>t&&t.done).length;
      pct = pass ? 100 : Math.min(92, Math.round(d * 3));
    }
    return { pct, pass, best, raw: p };
  }
  if (id==='sbp'){
    const p = readExtRaw(SBP_KEY, 'extSbp');
    const pass = !!(p._pass || (p.score!==null && p.score!==undefined && p.score>=80));
    const best = p._best!=null ? p._best : (p.score!==null && p.score!==undefined ? p.score : null);
    let pct = p._pct || 0;
    if (!pct && p.done){ const d = Object.keys(p.done).filter(k=>p.done[k]).length; pct = pass ? 100 : Math.min(88, Math.round(d/7*100)); }
    return { pct, pass, best, raw: p };
  }
  return { pct:0, pass:false, best:null, raw:{} };
}

/* ═════════════ ПОРТАЛ ═════════════ */
let curModule = 0;
function renderStats(){
  const all = MODULES.flatMap(m=>m.items);
  const live = all.filter(i=>i.course||i.ext||i.href||i.final).length;
  const ids = all.filter(i=>i.course).map(i=>i.course);
  $('#stats').innerHTML = [
    [MODULES.length,'Модулей'],[ids.length,'Курсов и тренажёров'],[COURSES.reduce((s,c)=>s+c.lessons.length,0),'Уроков'],[live,'Доступно']
  ].map(([n,l])=>`<div class="stat"><span class="stat-num">${n}</span><span class="stat-label">${l}</span></div>`).join('');
  renderAnkiBanner();
  renderProgressBar();
  if (typeof newsBadge==='function') newsBadge();
}
const ANKI_KEY = 'acad-anki-brands-v1';
function ankiTodayKey(){ const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
function ankiProg(){
  let p = null;
  try { p = JSON.parse(localStorage.getItem(ANKI_KEY)||'null'); } catch(_) {}
  if (!p && S.anki && typeof S.anki === 'object') p = S.anki;
  p = p || {};
  const totalCards = p._totalCards || 231, totalBrands = p._totalBrands || 77;
  const srs = p.srs || {}, daily = p.daily || {}, now = Date.now(), tk = ankiTodayKey();
  const entries = Object.values(srs);
  const learnedCards = entries.filter(s=>s && s.interval>=3).length;
  const pct = totalCards ? Math.round(learnedCards/totalCards*100) : 0;
  const due = entries.filter(s=>s && s.due<=now).length;
  const freshLeft = Math.max(0, totalCards - entries.length);
  const dailyBudget = Math.max(0, 20 - (daily[tk]||0));
  const dueToday = due + Math.min(freshLeft, dailyBudget);
  return { pct, learnedCards, totalCards, totalBrands, dueToday, raw: p };
}
function renderAnkiBanner(){
  const el = $('#ankiBanner'); if (!el) return;
  const ap = ankiProg();
  const pill = ap.dueToday > 0
    ? `<span class="anki-pill">На сегодня: ${ap.dueToday} карт.</span>`
    : `<span class="anki-pill done">На сегодня всё повторено ✓</span>`;
  el.innerHTML = `<div class="anki-banner-in">
    <div class="anki-banner-left">
      <div class="anki-banner-ic" aria-hidden="true">🃏</div>
      <div>
        <div class="anki-banner-title">Ежедневная тренировка брендов · Anki ${pill}</div>
        <div class="anki-banner-sub">${ap.totalBrands} брендов галереи · выучено ${ap.learnedCards} из ${ap.totalCards} карт. (${ap.pct}%)</div>
      </div>
    </div>
    <a class="btn-go" href="#" data-ext="anki-brands.html">${ap.dueToday>0?'Тренировать →':'Повторить ещё'}</a>
  </div>`;
}
/* шкала прогресса в шапке: каждый модуль — сегмент, ширина ∝ числу уроков и тестов */
function moduleUnits(m){
  let tot = 0, done = 0;
  m.items.forEach(it=>{
    if (it.course){ const c = C[it.course], st = cs(it.course); tot += c.lessons.length + 1; done += c.lessons.filter(l=>st.done[l.id]).length + (st.best!==null && st.best>=c.pass ? 1 : 0); }
    else if (it.final){ tot += 1; done += finalPassed() ? 1 : 0; }
    else if (it.ext && !it.noProgress){ tot += 10; done += Math.round(commonProg(it.extId||'1c').pct/10); }
  });
  return {tot, done};
}
function renderProgressBar(){
  const el = $('#progbar'); if (!el) return;
  const mu = MODULES.map(moduleUnits);
  const tot = mu.reduce((s,x)=>s+x.tot,0), done = mu.reduce((s,x)=>s+x.done,0);
  const pct = tot ? Math.round(done/tot*100) : 0;
  const lessons = COURSES.reduce((s,c)=>s+c.lessons.length,0);
  const lessonsDone = COURSES.reduce((s,c)=>s+c.lessons.filter(l=>cs(c.id).done[l.id]).length,0);
  const modsDone = MODULES.filter(moduleDone).length;
  el.innerHTML = `<div class="pg-top"><span class="pg-label">Ваш прогресс обучения</span><span class="pg-pct">${pct}%</span></div>
    <div class="pg-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}">${MODULES.map((m,i)=>{
      const x = mu[i], f = x.tot ? Math.round(x.done/x.tot*100) : 0, ok = moduleDone(m);
      return `<a class="pg-seg ${ok?'ok':''}" href="#m${i+1}" style="flex:${x.tot||1}" title="Модуль ${i+1} · ${esc(m.tab)} — ${ok?'пройден':f+'%'}"><i style="width:${ok?100:f}%"></i><span>${ok?'✓':i+1}</span></a>`;
    }).join('')}</div>
    <div class="pg-meta">Уроков пройдено: ${lessonsDone} из ${lessons} · Модулей завершено: ${modsDone} из ${MODULES.length}</div>`;
}
function extProg(){
  try {
    const p = JSON.parse(localStorage.getItem(EXT1C_KEY)||'{}')||{};
    return {pct: p._pct||0, pass: !!(p.exam&&p.exam.pass), best: (p.exam&&p.exam.best!=null)?p.exam.best:null, raw: p};
  } catch(_) {
    return {pct:0, pass:false, best:null, raw:{}};
  }
}
function totalProgressPct(){
  const mu = MODULES.map(moduleUnits);
  const tot = mu.reduce((s,x)=>s+x.tot,0), done = mu.reduce((s,x)=>s+x.done,0);
  return tot ? Math.round(done/tot*100) : 0;
}
function moduleDone(m){ return m.items.filter(i=>i.course).every(i=>progress(i.course)===100) && (!m.items.some(i=>i.final) || finalPassed()) && m.items.filter(i=>i.ext && !i.noProgress).every(i=>commonProg(i.extId||'1c').pass); }
function renderTabs(){
  $('#tabs').innerHTML = MODULES.map((m,i)=>{
    const done = moduleDone(m);
    const badge = done ? '<span class="tab-badge live">✓ Пройден</span>' : `<span class="tab-badge ${m.kind}">${m.kind==='test'?'Финал':'Курс'}</span>`;
    return `<button class="tab-btn ${i===curModule?'active':''} ${done?'done':''}" data-i="${i}"><span class="tab-day">Модуль ${i+1}</span><span class="tab-title">${esc(m.tab)}</span>${badge}</button>`;
  }).join('');
  document.querySelectorAll('.tab-btn').forEach(b=>b.onclick=()=>{ location.hash = 'm'+(+b.dataset.i+1); });
}
function itemHTML(it, idx){
  let status = '', actions = '', cls = 'type-'+it.type, dur = it.dur||'';
  if (it.anki){
    const ap = ankiProg();
    status = `<span class="tl-label live">${ap.learnedCards?('Выучено '+ap.pct+'%'):'Доступен'}</span>`;
    actions = `<div class="tl-actions"><span class="tl-prog"><span class="pb"><i style="width:${ap.pct}%"></i></span>${ap.learnedCards}/${ap.totalCards} карт.</span><a class="btn-go" href="#" data-ext="${esc(it.ext)}">${ap.learnedCards?'Тренировать':'Начать'}</a></div>`;
  } else if (it.ext && it.noProgress){
    status = `<span class="tl-label live">Доступен</span>`;
    actions = `<div class="tl-actions"><a class="btn-go" href="#" data-ext="${esc(it.ext)}">Открыть</a></div>`;
  } else if (it.ext){
    const e = commonProg(it.extId||'1c'), done = e.pass;
    if (done) cls += ' is-done';
    status = `<span class="tl-label live">${done?'Пройден':(e.pct?'В процессе':'Доступен')}</span>`;
    actions = `<div class="tl-actions"><span class="tl-prog"><span class="pb"><i style="width:${e.pct}%"></i></span>${e.pct}%</span><a class="btn-go" href="#" data-ext="${esc(it.ext)}">${e.pct===0?'Начать':(done?'Повторить':'Продолжить')}</a></div>`;
  } else if (it.course){
    const c = C[it.course], p = progress(it.course), done = p===100;
    if (!dur) dur = '≈'+c.lessons.reduce((s,l)=>s+l.min,0)+' мин';
    if (done) cls += ' is-done';
    status = `<span class="tl-label live">${done?'Пройден':(p?'В процессе':'Доступен')}</span>`;
    actions = `<div class="tl-actions"><span class="tl-prog"><span class="pb"><i style="width:${p}%"></i></span>${p}%</span><a class="btn-go" href="#${it.course}">${p===0?'Начать':(done?'Повторить':'Продолжить')}</a></div>`;
  } else if (it.final){
    const st = cs('final'), passed = finalPassed();
    if (passed) cls += ' is-done';
    status = `<span class="tl-label live">${passed?'Сдан':'Доступен'}</span>`;
    actions = `<div class="tl-actions"><span class="tl-prog">${st.best!==null?'Лучший результат: '+Math.round(st.best*100)+'%':'Ещё не сдавали'}</span><a class="btn-go" href="#final">${passed?'Пересдать':'Начать'}</a></div>`;
  } else if (it.kb){
    status = `<span class="tl-label live">Открыт</span>`;
    actions = `<div class="tl-actions"><a class="btn-go" href="#" data-kb="${esc(it.kb)}">Открыть</a></div>`;
  } else if (it.href){
    status = `<span class="tl-label live">Открыт</span>`;
    actions = `<div class="tl-actions"><a class="btn-go ghost" href="${it.href}" target="_blank" rel="noopener">Открыть ↗</a></div>`;
  } else {
    status = `<span class="tl-label soon">${esc(it.note||'С наставником')}</span>`;
  }
  const bullets = it.bullets ? `<ul>${it.bullets.map(b=>`<li>${esc(b)}</li>`).join('')}</ul>` : '';
  return `<div class="tl-block ${cls}"><span class="tl-time">${String(idx+1).padStart(2,'0')}</span><div class="tl-card">
    <span class="tl-label k">${TYPE_LABEL[it.type]}</span>${status}
    <div class="tl-card-title">${dur?`<span class="tl-duration">${esc(dur)}</span>`:''}${esc(it.title)}</div>
    <div class="tl-card-body">${esc(it.body)}${bullets}</div>${actions}</div></div>`;
}
function renderModule(){
  const m = MODULES[curModule], mdone = moduleDone(m);
  $('#panel').innerHTML = `<div class="day-inner ${mdone?'mod-done':''}">
    ${mdone?`<div class="mod-done-banner"><span class="ic">✓</span><div><b>Модуль пройден</b><span>Все курсы и тесты модуля выполнены. Материалы остаются доступны для повторения.</span></div></div>`:''}
    <div class="day-header"><div class="day-number-big">${m.n}</div><div>
      <span class="day-phase-tag ${m.kind}">${esc(m.tag)}</span>
      <h2 class="day-title">${m.title}</h2>
      <p class="day-subtitle">${esc(m.sub)}</p>
      <div class="day-goal"><strong>Цель модуля</strong>${esc(m.goal)}</div>
    </div></div>
    <div class="timeline">${m.items.map(itemHTML).join('')}</div>
    <div class="outcomes-section"><div class="outcomes-title">После модуля вы…</div>
      <div class="outcomes-grid">${m.outcomes.map(([ic,t])=>`<div class="outcome-item"><span class="outcome-icon">${ic}</span><div class="outcome-text">${esc(t)}</div></div>`).join('')}</div>
    </div></div>`;
}
function showPortal(i){
  $('#course').hidden = true; $('#portal').hidden = false;
  curModule = i; renderStats(); renderTabs(); renderModule();
}

/* ═════════════ КУРС ═════════════ */
let CUR = null; // текущий курс
function moduleOf(id){ return MODULES.findIndex(m=>m.items.some(i=>i.course===id || (id==='final' && i.final))); }
function courseProgress(){ const p = CUR.id==='final' ? (finalPassed()?100:0) : progress(CUR.id); $('#bar').style.width = p+'%'; $('#pct').textContent = p+'%'; }
function renderSide(cur){
  const c = CUR, st = cs(c.id), back = 'm'+(moduleOf(c.id)+1);
  $('.ctop .back').setAttribute('href', '#'+back);
  $('.ctop .cname').textContent = c.title;
  if (c.id==='final'){
    $('#side').innerHTML = `<h4>${esc(c.side)}</h4><ol><li class="${finalPassed()?'done':''}"><a href="#final" class="cur"><span class="num">${finalPassed()?'✓':'★'}</span><span>Итоговый тест</span></a></li></ol><div class="sep"></div><ol><li><a href="#${back}"><span class="num">←</span><span>Вернуться к модулям</span></a></li></ol>`;
    return;
  }
  const li = c.lessons.map((l,i)=>`<li class="${st.done[l.id]?'done':''}"><a href="#${c.id}-${i+1}" class="${cur===c.id+'-'+(i+1)?'cur':''}"><span class="num">${st.done[l.id]?'✓':i+1}</span><span>${esc(l.title)}</span></a></li>`).join('');
  const passed = st.best!==null && st.best>=c.pass;
  $('#side').innerHTML = `<h4>${esc(c.side)}</h4><ol>${li}</ol><div class="sep"></div>
    <ol><li class="${passed?'done':''}"><a href="#${c.id}-test" class="${cur===c.id+'-test'?'cur':''}"><span class="num">${passed?'✓':'★'}</span><span>${esc(c.testName||'Итоговый тест')}</span></a></li></ol>
    <div class="sep"></div><ol><li><a href="#${back}"><span class="num">←</span><span>Вернуться к модулям</span></a></li></ol>`;
}
function viewStart(){
  const c = CUR, st = cs(c.id);
  const total = c.lessons.reduce((s,l)=>s+l.min,0);
  const next = c.lessons.findIndex(l=>!st.done[l.id]);
  const started = Object.keys(st.done).length>0;
  $('#view').innerHTML = `<section class="ccard">
    <p class="eyebrow">${esc(c.eyebrow)}</p>
    <h1>${c.heading}</h1>
    <p class="lead">${esc(c.intro)}</p>
    ${c.motto?`<div class="quote">${esc(c.motto[0])}<small>${esc(c.motto[1])}</small></div>`:''}
    <div class="facts"><div><b>${c.lessons.length}</b>${c.unit||'уроков'}</div><div><b>~${total}</b>минут</div><div><b>${c.test.length}</b>вопросов в тесте</div><div><b>${Math.round(c.pass*100)}%</b>для зачёта</div></div>
    <button class="btn" onclick="location.hash='${next<0?c.id+'-test':c.id+'-'+(next+1)}'">${!started?'Начать':(next<0?'К итоговому тесту':'Продолжить')}</button>
  </section>`;
}
const RS = src => (typeof src==='string' && src.startsWith('B:')) ? ((window.BIMG||{})[src.slice(2)] || ('img/' + src.slice(2) + '.jpg')) : src;
function blockHTML(b, bi){
  switch(b.t){
    case 'lead': return `<p class="lead">${esc(b.text)}</p>`;
    case 'p': return `<p>${esc(b.text)}</p>`;
    case 'h': return `<h2>${esc(b.text)}</h2>`;
    case 'eyebrow': return `<p class="eyebrow" style="margin-top:28px">${esc(b.text)}</p>`;
    case 'quote': return `<div class="quote">${esc(b.text)}${b.by?`<small>${esc(b.by)}</small>`:''}</div>`;
    case 'img': return `<figure class="fig"><img src="${RS(b.src)}" alt="${esc(b.cap||'')}" loading="lazy">${b.cap?`<figcaption>${esc(b.cap)}</figcaption>`:''}</figure>`;
    case 'gallery': return `${b.h?`<p class="gal-h">${esc(b.h)}</p>`:''}<div class="gal${b.items.length===1?' one':''}${b.cls?' '+b.cls:''}">${b.items.map(([src,cap])=>`<figure class="fig"><img src="${RS(src)}" alt="${esc(cap)}" loading="lazy"><figcaption>${esc(cap)}</figcaption></figure>`).join('')}</div>`;
    case 'note': return `<div class="note-box"><b>${esc(b.h||'Запомнить')}</b>${esc(b.text)}</div>`;
    case 'grid': return `<div class="grid${b.cols===3?' g3':''}">${b.items.map(x=>`<div class="tile"><b>${esc(x.h)}</b><p>${esc(x.p)}</p></div>`).join('')}</div>`;
    case 'list': return `<ul class="blist">${b.items.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`;
    case 'steps': return `<ol class="steps">${b.items.map(x=>`<li><b>${esc(x[0])}</b>${x[1]?`<span>${esc(x[1])}</span>`:''}</li>`).join('')}</ol>`;
    case 'table': return `<div class="tbl-wrap"><table class="tbl"><thead><tr>${b.head.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${b.rows.map(r=>`<tr>${r.map(x=>`<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    case 'compare': return `<div class="compare${b.n?' neutral':''}"><div class="no"><b>${esc(b.badH||'Так не говорим')}</b>${esc(b.bad)}</div><div class="yes"><b>${esc(b.goodH||'Так говорим')}</b>${esc(b.good)}</div></div>`;
    case 'chips': return `<div class="chips ok">${b.items.map(x=>`<span class="chip" style="padding:5px 12px;border-radius:999px;font-size:14px;border:1px solid var(--border)">${esc(x)}</span>`).join('')}</div>`;
    case 'links': return `${b.h?`<p class="gal-h">${esc(b.h)}</p>`:''}<div class="links">${b.items.map(([t,u,m])=>`<a class="${m?'main':''}" href="${esc(u)}" target="_blank" rel="noopener">${esc(t)} ↗</a>`).join('')}</div>`;
    case 'vmap': return `<div class="vmap"></div>`;
    case 'kbbtn': return `<div class="links">${b.items.map(([t,u])=>`<a class="main" href="#" data-kb="${esc(u)}">${esc(t)} →</a>`).join('')}</div>`;
    case 'more': return `<details class="more"><summary>${esc(b.h)}</summary><div>${esc(b.text)}</div></details>`;
    case 'dont': return `<div class="chips">${b.items.map(x=>`<span class="chip x">${esc(x)}</span>`).join('')}</div>`;
    case 'flips': return `<div class="flips">${b.items.map(([w,ex])=>`<button class="flip" onclick="this.classList.toggle('on')" aria-label="${esc(w)}"><div class="in"><div class="f"><span>${esc(w)}</span><small>${esc(b.hint||'пример →')}</small></div><div class="b">${esc(ex)}</div></div></button>`).join('')}</div>`;
    case 'check': return `<div class="check" data-a="${b.a}"><span class="tag">Проверь себя</span><div class="q">${esc(b.q)}</div><div class="opts">${b.opts.map((o,i)=>`<button class="opt" data-i="${i}">${esc(o)}</button>`).join('')}</div><div class="expl" data-ex="${esc(b.ex)}"></div></div>`;
    case 'sim': return `<div class="sim"><span class="tag">${esc(b.tag||'Ситуация')}</span>${b.who?`<div class="who">${esc(b.who)}</div>`:''}<div class="say">${esc(b.say)}</div>${b.q?`<div class="q">${esc(b.q)}</div>`:''}<div class="opts">${b.opts.map((o,i)=>`<button class="opt" data-ok="${o[1]?1:0}" data-fb="${esc(o[2])}">${esc(o[0])}</button>`).join('')}</div><div class="expl"></div></div>`;
    case 'match': {
      const rights = b.items.map(x=>x[1]); const sh = shuffle(rights.map((_,i)=>i));
      return `<div class="match" data-n="${b.items.length}"><span class="tag">${esc(b.tag||'Найди пару')}</span>${b.q?`<div class="q">${esc(b.q)}</div>`:''}${b.items.map((x,i)=>`<div class="mrow"><span>${esc(x[0])}</span><select data-i="${i}"><option value="">— выберите —</option>${sh.map(j=>`<option value="${j}">${esc(rights[j])}</option>`).join('')}</select></div>`).join('')}<button class="btn ghost mcheck">Проверить</button><div class="expl"></div></div>`;
    }
    case 'journey': return `<div class="journey">${b.h?`<p class="gal-h">${esc(b.h)}</p>`:''}<div class="jtrack">${b.items.map(([n,t],i)=>`<button class="jn" style="--i:${i}" data-i="${i}"><span class="jd">${esc(n)}</span><span class="jt">${esc(t)}</span></button>`).join('')}</div><div class="jinfo" data-hint="${esc(b.hint||'Нажмите на шаг, чтобы открыть его')}">${esc(b.hint||'Нажмите на шаг, чтобы открыть его')}</div><div class="jdata" hidden>${b.items.map(x=>`<p>${esc(x[2]||'')}</p>`).join('')}</div></div>`;
    case 'order': return `<div class="order"><span class="tag">${esc(b.tag||'Расставь по порядку')}</span>${b.q?`<div class="q">${esc(b.q)}</div>`:''}<ol class="oans"></ol><div class="opool">${shuffle(b.items.map((x,i)=>i)).map(i=>`<button class="ochip" data-i="${i}">${esc(b.items[i])}</button>`).join('')}</div><div class="obtns"><button class="btn ghost ocheck" disabled>Проверить</button><button class="btn ghost oreset">Сбросить</button></div><div class="expl"></div></div>`;
    case 'sort': { const L = b.labels||['Делаем','Не делаем'];
      return `<div class="sort"><span class="tag">${esc(b.tag||'Делаем или нет?')}</span>${b.q?`<div class="q">${esc(b.q)}</div>`:''}${b.items.map(([s,k,fb])=>`<div class="srow" data-k="${k}"><div class="st">${esc(s)}</div><div class="sb">${L.map((l,j)=>`<button class="sbtn s${j}" data-j="${j}">${esc(l)}</button>`).join('')}</div><div class="sfb">${esc(fb||'')}</div></div>`).join('')}<div class="sinfo"></div></div>`; }
    case 'stepper': return `<div class="stepper">${b.tag?`<span class="tag">${esc(b.tag)}</span>`:''}${b.h?`<div class="q">${esc(b.h)}</div>`:''}<div class="sdots">${b.items.map((_,i)=>`<i class="${i===0?'on':''}"></i>`).join('')}</div>${b.items.map(([t,x],i)=>`<div class="sstep${i===0?' show':''}"><span class="sn">${i+1}</span><div><b>${esc(t)}</b>${x?`<p>${esc(x)}</p>`:''}</div></div>`).join('')}<button class="btn ghost snext">${esc(b.btn||'Дальше')} →</button></div>`;
    case 'figs': return `<div class="figs3">${b.items.map(([big,cap],i)=>`<div class="fg" style="--i:${i}"><b data-v="${esc(big)}">${esc(big)}</b><span>${esc(cap)}</span></div>`).join('')}</div>`;
    case 'say': return `<div class="saybox"><span>${esc(b.h||'Говорим')}</span>${esc(b.text)}</div>`;
    case 'reveal': {
      const aid = aidOf(b, bi), oldAid = aidOf(null, bi);
      const val = ((S.ans||{})[aid] || (S.ans||{})[oldAid] || {}).text || '';
      return `<div class="reveal-q"><span class="tag">${esc(b.tag||'Задание')}</span><div class="q">${esc(b.q)}</div>${b.hint?`<p class="hint">${esc(b.hint)}</p>`:''}<textarea rows="3" placeholder="Ваш ответ — сначала подумайте сами" data-aid="${esc(aid)}">${esc(val)}</textarea><button class="btn ghost rbtn">Сверить с эталоном</button><div class="ans">${esc(b.a)}</div></div>`;
    }
    case 'task1': return `<h2>Задание 1. Расскажи о бренде своими словами</h2>
      <p>Составьте рассказ о бренде, миссии и ценностях на 5–6 предложений — так, как вы рассказали бы гостю или новому коллеге.</p>
      <textarea id="t1" rows="7" placeholder="Наш бренд — это…">${esc(S.task1)}</textarea>
      <div class="count" id="t1c"></div>
      <h2 style="font-size:16px">Проверьте себя: в рассказе есть…</h2>
      <div class="selfcheck">${['смысл названия (деепричастие)','миссия — возвращать внутреннюю опору','хотя бы две ценности бренда','лейтмотив «Здесь тебя уже любят»','ни одного слова из списка «не говорим»'].map((t,i)=>`<label><input type="checkbox" data-c="${i}" ${S.t1checks[i]?'checked':''}> ${esc(t)}</label>`).join('')}</div>`;
    case 'task2': return `<h2>Задание 2. Найди неподходящие слова</h2>
      <p>Нажмите на слова и фразы, которые не подходят бренду. Затем откройте разбор и прочитайте исправленный вариант вслух.</p>
      <div class="fix" id="fix">${FIX_TEXT.map(([s,bad])=>`<span class="w" data-bad="${bad?1:0}">${esc(s)}</span>`).join('')}</div>
      <div class="fixinfo" id="fixinfo">Найдено: 0 из ${FIX_TEXT.filter(x=>x[1]).length}</div>
      <button class="btn ghost" id="revealBtn">Показать разбор</button>
      <div class="reveal" id="reveal"><h2 style="font-size:16px">Что не так</h2><ul>${FIX_NOTES.map(([w,n])=>`<li><b>${esc(w)}</b> — ${esc(n)}</li>`).join('')}</ul>
      <h2 style="font-size:16px">Как может звучать</h2><div class="compare" style="grid-template-columns:1fr"><div class="yes"><b>Эталонный вариант стилиста</b>${esc(FIX_GOOD)}</div></div></div>`;
  }
  return '';
}
/* обязательные задания урока */
const REQ_MIN = 15;
let REQ_CB = null;
function reqSet(el, ok){ el.classList.add('req'); el.classList.toggle('req-ok', !!ok); if (REQ_CB) REQ_CB(); }
function reqLeft(){ return [...document.querySelectorAll('#view .req:not(.req-ok)')]; }
function wireBlocks(){
  document.querySelectorAll('#view .check, #view .sim, #view .match, #view .reveal-q, #view #t1, #view #fix, #view .order, #view .sort, #view .stepper').forEach(el=>el.classList.add('req'));
  wireService();
  const figs = [...document.querySelectorAll('#view .fig img')];
  figs.forEach((im,i)=>im.addEventListener('click',()=>openLB(figs,i)));
  document.querySelectorAll('.check').forEach(box=>{
    const a = +box.dataset.a;
    box.querySelectorAll('.opt').forEach(btn=>btn.addEventListener('click',()=>{
      const k = +btn.dataset.i;
      box.querySelectorAll('.opt').forEach(b=>{ b.disabled = true; if (+b.dataset.i===a) b.classList.add('right'); });
      if (k!==a) btn.classList.add('wrong');
      const ex = box.querySelector('.expl'); ex.textContent = (k===a?'Верно. ':'Не совсем. ') + ex.dataset.ex; ex.classList.add('show');
      reqSet(box, true);
    }));
  });
  document.querySelectorAll('.sim').forEach(box=>{
    box.querySelectorAll('.opt').forEach(btn=>btn.addEventListener('click',()=>{
      box.querySelectorAll('.opt').forEach(b=>{ b.classList.remove('picked'); });
      btn.classList.add('picked');
      btn.classList.add(btn.dataset.ok==='1'?'right':'wrong');
      const ex = box.querySelector('.expl'); ex.textContent = (btn.dataset.ok==='1'?'Отличный выбор. ':'Не лучший ход. ') + btn.dataset.fb; ex.classList.add('show');
      ex.classList.toggle('bad', btn.dataset.ok!=='1');
      if (btn.dataset.ok==='1') reqSet(box, true);
    }));
  });
  document.querySelectorAll('.match').forEach(box=>{
    box.querySelector('.mcheck').addEventListener('click',()=>{
      let ok = 0; const sels = box.querySelectorAll('select');
      sels.forEach(s=>{ const r = s.value!=='' && +s.value===+s.dataset.i; s.classList.toggle('right', r); s.classList.toggle('wrong', !r); if (r) ok++; });
      const ex = box.querySelector('.expl'); ex.textContent = ok===sels.length ? 'Все пары верны!' : `Верно ${ok} из ${sels.length}. Исправьте отмеченные красным и проверьте ещё раз.`; ex.classList.add('show'); ex.classList.toggle('bad', ok!==sels.length);
      reqSet(box, ok===sels.length);
    });
  });
  document.querySelectorAll('.reveal-q').forEach(box=>{
    const ta = box.querySelector('textarea'), rb = box.querySelector('.rbtn');
    const enough = ()=> !ta || ta.value.replace(/\s+/g,'').length >= REQ_MIN;
    const sync = ()=>{ rb.disabled = !enough(); rb.title = rb.disabled ? 'Сначала напишите свой ответ' : ''; reqSet(box, enough() && box.querySelector('.ans').classList.contains('show')); };
    rb.addEventListener('click',e=>{ if (!enough()) return; box.querySelector('.ans').classList.add('show'); e.target.style.display='none'; sync(); });
    if (ta) ta.addEventListener('input', sync);
    sync();
  });
  document.querySelectorAll('.vmap').forEach(v=>initVmap(v, id=>openKB('kb-vstavki.html#i-'+id), 'media/vstavki-map.jpg'));
  document.querySelectorAll('.reveal-q textarea[data-aid]').forEach(ta=>{
    const id = ta.dataset.aid, q = ta.closest('.reveal-q').querySelector('.q').textContent;
    ta.addEventListener('input',()=>{ putAnswer(id, CUR ? CUR.title : '', CURL ? CURL.title : '', q, ta.value, ''); });
  });
  const t1 = $('#t1');
  if (t1){
    const upd = ()=>{ const n = (t1.value.match(/[^.!?…]+[.!?…]+/g)||[]).length; $('#t1c').textContent = `Предложений: ${n} · рекомендуем 5–6`; };
    const t1send = ()=>{ const ch = [...document.querySelectorAll('.selfcheck label')].filter(l=>l.querySelector('input').checked).map(l=>l.textContent.trim()); putAnswer('dna:task1', 'ДНК бренда', CURL ? CURL.title : 'Задание 1', 'Задание 1. Расскажите о бренде своими словами (5–6 предложений)', S.task1, ch.length ? 'Отмечено: '+ch.join('; ') : ''); };
    const t1req = ()=>{ const n = (t1.value.match(/[^.!?…]+[.!?…]+/g)||[]).length; const all = [...document.querySelectorAll('.selfcheck input')].every(c=>c.checked); reqSet(t1, n>=5 && all); };
    t1.addEventListener('input',()=>{ S.task1 = t1.value; save(); upd(); t1send(); t1req(); }); upd(); t1req();
    document.querySelectorAll('.selfcheck input').forEach(c=>c.addEventListener('change',()=>{ S.t1checks[c.dataset.c] = c.checked; save(); t1send(); t1req(); }));
  }
  const fix = $('#fix');
  if (fix){
    const total = FIX_TEXT.filter(x=>x[1]).length;
    fix.addEventListener('click',e=>{
      const w = e.target.closest('.w'); if (!w) return;
      if (w.dataset.bad==='1') w.classList.toggle('hit');
      else { w.style.background = 'var(--border-light)'; setTimeout(()=>w.style.background='',350); }
      const n = fix.querySelectorAll('.w.hit').length;
      $('#fixinfo').textContent = `Найдено: ${n} из ${total}` + (n===total?' — отлично, все найдены!':'');
      if (n===total) reqSet(fix, true);
    });
    $('#revealBtn').addEventListener('click',()=>{ $('#reveal').classList.add('show'); $('#revealBtn').style.display='none'; reqSet(fix, true); });
  }
}
/* интерактивные блоки: путь клиента, порядок, «делаем / не делаем», пошаговый ритуал, цифры */
function wireService(){
  document.querySelectorAll('#view .journey').forEach(box=>{
    const info = box.querySelector('.jinfo'), texts = [...box.querySelectorAll('.jdata p')].map(p=>p.textContent), nodes = [...box.querySelectorAll('.jn')];
    nodes.forEach((n,i)=>n.addEventListener('click',()=>{
      nodes.forEach(x=>x.classList.toggle('cur', x===n)); n.classList.add('seen');
      info.classList.remove('pop'); void info.offsetWidth;
      info.innerHTML = `<b>${esc(n.querySelector('.jd').textContent+' · '+n.querySelector('.jt').textContent)}</b>${esc(texts[i])}`;
      info.classList.add('pop','open');
    }));
  });
  document.querySelectorAll('#view .order').forEach(box=>{
    const ans = box.querySelector('.oans'), pool = box.querySelector('.opool'), chk = box.querySelector('.ocheck'), ex = box.querySelector('.expl');
    const total = pool.querySelectorAll('.ochip').length;
    const upd = ()=>{ chk.disabled = ans.children.length!==total; ex.classList.remove('show'); };
    pool.addEventListener('click',e=>{ const c = e.target.closest('.ochip'); if (!c || box.classList.contains('req-ok')) return; const li = document.createElement('li'); li.appendChild(c); c.classList.remove('right','wrong'); ans.appendChild(li); upd(); });
    ans.addEventListener('click',e=>{ const c = e.target.closest('.ochip'); if (!c || box.classList.contains('req-ok')) return; const li = c.parentNode; pool.appendChild(c); li.remove(); ans.querySelectorAll('.ochip').forEach(x=>x.classList.remove('right','wrong')); upd(); });
    chk.addEventListener('click',()=>{
      let ok = 0; ans.querySelectorAll('.ochip').forEach((c,i)=>{ const r = +c.dataset.i===i; c.classList.toggle('right', r); c.classList.toggle('wrong', !r); if (r) ok++; });
      ex.textContent = ok===total ? 'Всё по порядку — так и выглядит путь клиента.' : `На своём месте ${ok} из ${total}. Нажмите на красные, чтобы вернуть их, и попробуйте ещё раз.`;
      ex.classList.add('show'); ex.classList.toggle('bad', ok!==total);
      if (ok===total){ box.classList.add('won'); chk.disabled = true; }
      reqSet(box, ok===total);
    });
    box.querySelector('.oreset').addEventListener('click',()=>{ if (box.classList.contains('req-ok')) return; ans.querySelectorAll('.ochip').forEach(c=>{ c.classList.remove('right','wrong'); pool.appendChild(c); }); ans.innerHTML=''; upd(); });
  });
  document.querySelectorAll('#view .sort').forEach(box=>{
    const rows = [...box.querySelectorAll('.srow')], info = box.querySelector('.sinfo');
    const upd = ()=>{ const done = rows.filter(r=>r.classList.contains('done')).length, good = rows.filter(r=>r.classList.contains('ok')).length;
      info.textContent = done===rows.length ? `Верно ${good} из ${rows.length}.` + (good===rows.length?' Отлично!':' Перечитайте пояснения к ошибкам.') : `Отвечено ${done} из ${rows.length}`;
      if (done===rows.length) reqSet(box, true); };
    rows.forEach(r=>r.querySelectorAll('.sbtn').forEach(btn=>btn.addEventListener('click',()=>{
      if (r.classList.contains('done')) return;
      const ok = +btn.dataset.j===+r.dataset.k;
      r.classList.add('done', ok?'ok':'no'); btn.classList.add('picked');
      r.querySelectorAll('.sbtn').forEach(b=>{ b.disabled = true; if (+b.dataset.j===+r.dataset.k) b.classList.add('right'); });
      upd();
    })));
    upd();
  });
  document.querySelectorAll('#view .stepper').forEach(box=>{
    const steps = [...box.querySelectorAll('.sstep')], dots = [...box.querySelectorAll('.sdots i')], nb = box.querySelector('.snext');
    let k = 0;
    const fin = ()=>{ nb.textContent = '✓ Пройдено'; nb.disabled = true; reqSet(box, true); };
    if (steps.length===1) fin();
    nb.addEventListener('click',()=>{ if (k>=steps.length-1) return; k++; steps[k].classList.add('show'); dots[k].classList.add('on'); if (k===steps.length-1) fin(); });
  });
}
function countUp(el){
  const v = el.dataset.v, m = v.match(/^(\D*?)(\d[\d  ]*\d|\d)(.*)$/); if (!m) return;
  const target = +m[2].replace(/\D/g,''); if (!target) return;
  const fmt = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g,' ');
  const t0 = performance.now(), dur = 1100;
  const step = t=>{ const p = Math.min(1,(t-t0)/dur), e = 1-Math.pow(1-p,3); el.textContent = m[1]+fmt(Math.round(target*e))+m[3]; if (p<1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
/* появление блоков при прокрутке (курсы с anim:true) */
function animLesson(card){
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  card.classList.add('anim');
  const kids = [...card.children];
  const show = el=>{ el.classList.add('in'); el.querySelectorAll('.figs3 b[data-v]').forEach(b=>{ if (!reduce && !b.dataset.done){ b.dataset.done = 1; countUp(b); } }); };
  if (reduce || !('IntersectionObserver' in window)){ kids.forEach(show); return; }
  const io = new IntersectionObserver(es=>es.forEach(e=>{ if (e.isIntersecting){ show(e.target); io.unobserve(e.target); } }), {rootMargin:'0px 0px -8% 0px'});
  kids.forEach(k=>io.observe(k));
}
function viewLesson(i){
  const c = CUR, l = c.lessons[i], isLast = i===c.lessons.length-1;
  CURL = l;
  $('#view').innerHTML = `<article class="ccard">
    <p class="eyebrow">${esc(c.unitName||'Урок')} ${i+1} из ${c.lessons.length} · ${l.min} мин</p>
    <h1>${esc(l.title)}</h1>
    ${l.blocks.map(blockHTML).join('')}
    <div class="actions">
      <button class="btn ghost" onclick="location.hash='${i===0?c.id:c.id+'-'+i}'">Назад</button>
      <div class="next-wrap"><span class="req-hint" id="reqHint"></span><button class="btn" id="nextBtn">${isLast?'К итоговому тесту':(c.unitName==='Раунд'?'Раунд пройден':'Урок пройден')}</button></div>
    </div></article>`;
  const wasDone = !!cs(c.id).done[l.id];
  const plural = n => n%10===1&&n%100!==11 ? 'задание' : (n%10>=2&&n%10<=4&&(n%100<10||n%100>=20) ? 'задания' : 'заданий');
  REQ_CB = ()=>{
    const left = reqLeft().length, btn = $('#nextBtn'), h = $('#reqHint'); if (!btn) return;
    const lock = left>0 && !wasDone;
    btn.classList.toggle('locked', lock); btn.setAttribute('aria-disabled', lock?'true':'false');
    h.textContent = left>0 ? (wasDone ? `Не выполнено: ${left} ${plural(left)} (урок уже засчитан)` : `Осталось выполнить: ${left} ${plural(left)}`) : (document.querySelector('#view .req') ? '✓ Все задания выполнены' : '');
    h.classList.toggle('ok', left===0);
  };
  wireBlocks(); REQ_CB();
  if (c.anim) animLesson($('#view .ccard'));
  try { kbLinkify($('#view'), KB_ENT, kbMk); } catch(e) {}
  $('#nextBtn').addEventListener('click',()=>{
    const left = reqLeft();
    if (left.length && !wasDone){
      const el = left[0].closest('.reveal-q,.check,.sim,.match,.order,.sort,.stepper') || left[0];
      el.scrollIntoView({behavior:'smooth', block:'center'});
      el.classList.remove('req-flash'); void el.offsetWidth; el.classList.add('req-flash');
      return;
    }
    if (!cs(c.id).done[l.id]) logEvent(c.title, 'Урок пройден: '+l.title, ''); cs(c.id).done[l.id] = true; save(); location.hash = isLast ? c.id+'-test' : c.id+'-'+(i+2); });
}
let T = null;
function saveTestState(){ if (!CUR || !T) return; try { sessionStorage.setItem('acad-test-'+CUR.id, JSON.stringify(T)); } catch(_){} }
function loadTestState(id){ try { const x = JSON.parse(sessionStorage.getItem('acad-test-'+id)||'null'); return (x && Array.isArray(x.qs) && x.i < x.qs.length) ? x : null; } catch(_){ return null; } }
function clearTestState(id){ try { sessionStorage.removeItem('acad-test-'+id); } catch(_){} }
function shuffle(a){ a = a.slice(); for (let i=a.length-1;i>0;i--){ const j = Math.floor(Math.random()*(i+1)); [a[i],a[j]] = [a[j],a[i]]; } return a; }
function buildFinal(){
  let qs = [];
  FINAL.parts.forEach(p=>{ const pool = p.from.flatMap(id=>C[id].test); qs = qs.concat(shuffle(pool).slice(0,p.n)); });
  return qs;
}
function viewTestIntro(){
  const c = CUR, st = cs(c.id), isF = c.id==='final';
  const n = isF ? FINAL.parts.reduce((s,p)=>s+p.n,0) : c.test.length;
  const left = isF ? 0 : c.lessons.filter(l=>!st.done[l.id]).length;
  const saved = loadTestState(c.id);
  $('#view').innerHTML = `<article class="ccard">
    <p class="eyebrow">${esc(isF?'Модуль '+(moduleOf('final')+1)+' · Аттестация':'Итоговый тест · '+c.title)}</p><h1>${isF?'Итоговая <em>аттестация</em>':'Проверка <em>знаний</em>'}</h1>
    <p class="lead">${isF?FINAL.intro:''} ${n} вопросов. Для зачёта нужно ответить правильно минимум на ${Math.ceil(n*c.pass)}.</p>
    ${left?`<p>Пройдено уроков: ${c.lessons.length-left} из ${c.lessons.length}. Тест можно начать сразу, но лучше сначала закончить курс.</p>`:''}
    ${st.best!==null?`<p>Ваш лучший результат: <b>${Math.round(st.best*100)}%</b></p>`:''}
    <div class="actions"><button class="btn ghost" onclick="location.hash='${isF?'m'+(moduleOf('final')+1):c.id}'">${isF?'К модулям':'К курсу'}</button>${saved?`<button class="btn ghost" id="goNew">Начать заново</button><button class="btn" id="goResume">Продолжить (${saved.i+1} из ${saved.qs.length})</button>`:`<button class="btn" id="go">Начать тест</button>`}</div></article>`;
  const startNew = ()=>{
    const src = isF ? buildFinal() : shuffle(c.test);
    T = {qs: src.map(q=>{ const idx = shuffle(q.o.map((_,i)=>i)); return {q:q.q, img:q.img, o:idx.map(i=>q.o[i]), a:idx.indexOf(q.a), e:q.e}; }), i:0, ok:0, wrong:[]};
    saveTestState(); viewTestQ();
  };
  if (saved){
    $('#goResume').onclick = ()=>{ T = saved; viewTestQ(); };
    $('#goNew').onclick = ()=>{ clearTestState(c.id); startNew(); };
  } else {
    $('#go').onclick = startNew;
  }
}
function viewTestQ(){
  const q = T.qs[T.i];
  $('#view').innerHTML = `<article class="ccard">
    <div class="tprog">Вопрос ${T.i+1} из ${T.qs.length}</div>
    <div class="tbar"><i style="width:${T.i/T.qs.length*100}%"></i></div>
    ${q.img?`<img class="tq-img" src="${RS(q.img)}" alt="Украшение">`:''}<div class="tq">${esc(q.q)}</div>
    <div class="opts">${q.o.map((o,i)=>`<button class="opt" data-i="${i}">${esc(o)}</button>`).join('')}</div>
    <div class="expl" id="tex"></div>
    <div class="actions" style="justify-content:flex-end"><button class="btn" id="tn" disabled>${T.i===T.qs.length-1?'Результат':'Далее'}</button></div></article>`;
  document.querySelectorAll('.opt').forEach(b=>b.addEventListener('click',()=>{
    const k = +b.dataset.i;
    document.querySelectorAll('.opt').forEach(x=>{ x.disabled = true; if (+x.dataset.i===q.a) x.classList.add('right'); });
    if (k===q.a) T.ok++; else { b.classList.add('wrong'); T.wrong.push(q); }
    const ex = $('#tex'); ex.textContent = (k===q.a?'Верно. ':'Не совсем. ') + q.e; ex.classList.add('show');
    $('#tn').disabled = false;
  }));
  $('#tn').onclick = ()=>{ T.i++; if (T.i<T.qs.length){ saveTestState(); viewTestQ(); } else viewResult(); };
}
function downloadCert(who, what, pct, dateStr){
  const html = `<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>Сертификат · Ювелирная академия</title><style>body{margin:0;padding:40px 20px;background:#FFFDF9;font:16px/1.5 Montserrat,Arial,sans-serif;color:#180204;display:grid;place-items:center;min-height:100vh;box-sizing:border-box}.cert{width:100%;max-width:720px;border-radius:16px;padding:56px 48px;text-align:center;background:linear-gradient(135deg,#180204 0%,#361D1A 60%,#4A2415 100%);color:#FFFDF9;position:relative;box-sizing:border-box}.cert:before{content:"";position:absolute;inset:14px;border:1px solid rgba(238,174,82,.45);border-radius:10px;pointer-events:none}.t{font:700 32px/1.1 Georgia,serif;letter-spacing:.22em;text-transform:uppercase;color:#EEAE52}.sub{margin-top:8px;letter-spacing:.22em;text-transform:uppercase;font-size:12px;color:rgba(253,250,245,.68)}.n{font-size:32px;font-weight:300;margin:30px 0 12px;min-height:42px}.c{font-size:16px;color:rgba(253,250,245,.82)}.d{margin-top:24px;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:rgba(238,174,82,.85)}@media print{body{background:#fff;padding:0}.cert{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style></head><body><div class="cert"><div class="t">Ювелирная академия</div><div class="sub">Дистанционное обучение</div><div class="n">${esc(who||'Ювелирный стилист')}</div><div class="c">успешно прошёл(а) ${esc(what)}<br>результат ${pct}%</div><div class="d">${esc(dateStr)}</div></div><script>window.onload=()=>setTimeout(()=>window.print(),250);<\/script></body></html>`;
  const a = document.createElement('a');
  const fname = (`Сертификат Ювелирная академия ${who||''} ${dateStr}`.trim().replace(/[\\/:*?"<>|]+/g,'-')+'.html');
  a.href = URL.createObjectURL(new Blob([html], {type:'text/html'}));
  a.download = fname; document.body.appendChild(a); a.click(); a.remove();
}
function viewResult(){
  const c = CUR, st = cs(c.id), isF = c.id==='final';
  clearTestState(c.id);
  const r = T.ok/T.qs.length, pass = r>=c.pass, pct = Math.round(r*100);
  const today = new Date().toLocaleDateString('ru-RU');
  if (st.best===null || r>st.best){ st.best = r; } save();
  renderSide(c.id+'-test'); courseProgress();
  const what = isF ? 'итоговую аттестацию Академии' : `курс «${c.title}»`;
  $('#view').innerHTML = `<article class="ccard">
    <p class="eyebrow">Результат</p>
    <div class="score">${T.ok} / ${T.qs.length}</div>
    <h1 style="margin-top:16px">${pass?'Зачёт. <em>Отличный результат!</em>':'Почти. Ещё одна попытка'}</h1>
    <p class="lead">${pass?(isF?'Теоретическая часть аттестации сдана. Следующий шаг — ролевая продажа с наставником.':'Курс пройден — переходите к следующему в модуле.'):'Для зачёта нужно '+Math.ceil(T.qs.length*c.pass)+' правильных ответов. Посмотрите разбор ошибок и попробуйте снова.'}</p>
    ${T.wrong.length?`<div class="review"><h2 style="font-size:16px">Разбор ошибок</h2>${T.wrong.map(q=>`<div>${esc(q.q)}<br>Правильно: <b style="color:var(--green)">${esc(q.o[q.a])}</b></div>`).join('')}</div>`:''}
    ${pass?`<div class="cert"><div class="t">Ювелирная академия</div><div class="c" style="margin-top:6px;letter-spacing:.2em;text-transform:uppercase;font-size:11px">Дистанционное обучение</div><div class="n" id="cn">${esc(S.name)||'&nbsp;'}</div><div class="c">успешно прошёл(а) ${esc(what)}<br>результат ${pct}% · ${today}</div></div>
      <p style="margin-top:16px"><input type="text" id="nm" placeholder="Ваше имя и фамилия для сертификата" value="${esc(S.name)}"></p>
      <p style="margin-top:10px"><button class="btn ghost" id="dlCert" type="button">Сохранить / распечатать сертификат</button></p>`:''}
    <div class="actions"><button class="btn ghost" onclick="location.hash='m${moduleOf(c.id)+1}'">К модулям</button><button class="btn" id="again">Пройти ещё раз</button></div></article>`;
  const nm = $('#nm'); if (nm) nm.addEventListener('input',()=>{ S.name = nm.value; save(); $('#cn').textContent = nm.value || '\u00a0'; });
  const dl = $('#dlCert'); if (dl) dl.onclick = ()=>downloadCert(S.name || (nm && nm.value) || '', what, pct, today);
  $('#again').onclick = ()=>{ T = null; clearTestState(c.id); viewTestIntro(); };
}
const BIMG_IDS = ['brintro','bravant','brdiam','brcolor','brgold','brsilver'];
const BUNDLES = {constr:['p_c'], metals:['p_m'], stones:['p_s'], style:['p_k','p_a','p_h','p_l']};
BIMG_IDS.forEach(x=>BUNDLES[x]=[x]); BUNDLES.final = BIMG_IDS;
function ensureImgs(id, cb){ cb(); }
function showCourse(id, h){ ensureImgs(id, ()=>{ if (location.hash.slice(1)===h || (!location.hash && !h)) showCourseNow(id, h); }); }
function showCourseNow(id, h){
  { const cp = document.querySelector('.cprog'); if (cp) cp.style.visibility = ''; }
  CUR = id==='final' ? FINAL : C[id];
  $('#portal').hidden = true; $('#course').hidden = false;
  $('#side').classList.remove('open'); $('#menuBtn').setAttribute('aria-expanded','false');
  const m = h.match(/-(\d+)$/);
  if (id==='final') viewTestIntro();
  else if (m && CUR.lessons[+m[1]-1]) viewLesson(+m[1]-1);
  else if (h===id+'-test') viewTestIntro();
  else viewStart();
  renderSide(h); courseProgress();
}

/* ═════════════ ЛАЙТБОКС ═════════════ */
let LB = null;
function openLB(list, i){
  LB = {list, i};
  let el = $('#lb');
  if (!el){
    el = document.createElement('div'); el.id = 'lb';
    el.innerHTML = '<button class="lb-x" aria-label="Закрыть">×</button><button class="lb-p" aria-label="Назад">‹</button><figure><img alt=""><figcaption></figcaption></figure><button class="lb-n" aria-label="Дальше">›</button>';
    document.body.appendChild(el);
    el.addEventListener('click',e=>{ if (e.target===el || e.target.classList.contains('lb-x')) closeLB(); });
    el.querySelector('.lb-p').onclick = ()=>stepLB(-1);
    el.querySelector('.lb-n').onclick = ()=>stepLB(1);
    document.addEventListener('keydown',e=>{ if (!LB) return; if (e.key==='Escape') closeLB(); if (e.key==='ArrowLeft') stepLB(-1); if (e.key==='ArrowRight') stepLB(1); });
  }
  showLB(); el.classList.add('on');
}
function showLB(){ const im = LB.list[LB.i], el = $('#lb'); el.querySelector('img').src = im.src; el.querySelector('figcaption').textContent = `${im.alt} · ${LB.i+1} / ${LB.list.length}`; }
function stepLB(d){ LB.i = (LB.i + d + LB.list.length) % LB.list.length; showLB(); }
function closeLB(){ $('#lb').classList.remove('on'); LB = null; }

/* ═════════════ ВСТРОЕННЫЙ КУРС (1С / СБП / БЕЗОПАСНОСТЬ) ═════════════ */
function openExt(url){
  let d = $('#extv');
  if (!d){
    d = document.createElement('div'); d.id = 'extv';
    d.innerHTML = `<button class="extv-x" type="button">← Академия</button><iframe title="Внешний тренажёр"></iframe>`;
    document.body.appendChild(d);
    d.querySelector('.extv-x').onclick = closeExt;
    document.addEventListener('keydown', e=>{ if (e.key==='Escape' && d.classList.contains('on')) closeExt(); });
  }
  const [base, hash] = url.split('#');
  const verMap = {
    'packaging.html':'__VPACK__', 'anki-brands.html':'__VANKI__',
    'sbp.html':'__VSBP__', 'security.html':'__VSEC__', '1c.html':'__V1C__'
  };
  const titleMap = {
    'packaging.html':'Церемония упаковки', 'anki-brands.html':'Тренажёр брендов (Anki)',
    'sbp.html':'Оплата по СБП', 'security.html':'Безопасность салона',
    '1c.html':'Обучение 1С'
  };
  const ver = verMap[base] || '__V1C__';
  const fullUrl = base + (base.includes('?')?'&':'?') + 'v=' + ver + (hash ? '#'+hash : '');
  const fr = d.querySelector('iframe');
  if (fr.getAttribute('src') !== fullUrl) fr.src = fullUrl;
  fr.title = titleMap[base] || 'Обучение';
  d.classList.add('on'); document.body.style.overflow = 'hidden';
}
function syncLocalExt(lsKey, stateKey){
  try {
    const raw = localStorage.getItem(lsKey);
    if (raw){
      const parsed = JSON.parse(raw);
      if (JSON.stringify(parsed) !== JSON.stringify(S[stateKey] || null)){ S[stateKey] = parsed; return true; }
    }
  } catch(_) {}
  return false;
}
function closeExt(){
  const d = $('#extv'); if (!d) return; d.classList.remove('on'); document.body.style.overflow = '';
  let changed = false;
  changed = syncLocalExt(EXT1C_KEY, 'ext1c') || changed;
  changed = syncLocalExt(ANKI_KEY, 'anki') || changed;
  changed = syncLocalExt(SEC_KEY, 'extSec') || changed;
  changed = syncLocalExt(SBP_KEY, 'extSbp') || changed;
  if (changed) save();
  renderStats(); renderTabs(); renderModule();
}
window.addEventListener('message', e=>{
  const d = e.data; if (!d || !d.type || !d.data) return;
  if (d.type === 'acad-1c-save'){ S.ext1c = d.data; save(); renderStats(); renderTabs(); renderModule(); }
  else if (d.type === 'acad-sec-save'){ S.extSec = d.data; save(); renderStats(); renderTabs(); renderModule(); }
  else if (d.type === 'acad-sbp-save'){ S.extSbp = d.data; save(); renderStats(); renderTabs(); renderModule(); }
  else if (d.type === 'acad-anki-save'){
    S.anki = d.data; save(); renderAnkiBanner();
    if (MODULES[curModule] && MODULES[curModule].items.some(it=>it.anki)) renderModule();
  }
});
document.addEventListener('click', e=>{ const a = e.target.closest('[data-ext]'); if (a){ e.preventDefault(); openExt(a.dataset.ext); } });

/* ═════════════ СПРАВОЧНИК ═════════════ */
const kbMk = (e,t)=>{ const a = document.createElement('a'); a.className = 'kbl'; a.href = '#'; a.dataset.kb = e.h; a.title = 'Открыть карточку: '+e.t; a.textContent = t; return a; };
const KB_TABS = [['🔍 Поиск','search'],['Бренды','kb-brands.html'],['Вставки','kb-vstavki.html'],['Карта','map.html'],['Огранки','kb-vstavki.html#cuts'],['Металлы','kb-vstavki.html#metals'],['Чек-лист','checklist.html']];
function openKB(url){
  let d = $('#kbd');
  if (!d){
    d = document.createElement('div'); d.id = 'kbd';
    d.innerHTML = `<div class="kbd-bg"></div><aside class="kbd-panel" role="dialog" aria-label="Справочник"><div class="kbd-top"><b>Справочник</b><nav>${KB_TABS.map(([t,u])=>`<button data-kbt="${u}">${t}</button>`).join('')}</nav><a class="kbd-new" target="_blank" rel="noopener">↗</a><button class="kbd-x" aria-label="Закрыть">×</button></div><div class="kbs" hidden><div class="kbs-box"><input type="search" id="kbsq" placeholder="Поиск по всему справочнику: бренд, камень, огранка, металл, урок…" autocomplete="off" enterkeyhint="search"><div class="kbs-chips"></div></div><div class="kbs-res" id="kbsres"></div></div><iframe title="Справочник"></iframe></aside>`;
    document.body.appendChild(d);
    d.querySelector('.kbd-bg').onclick = closeKB; d.querySelector('.kbd-x').onclick = closeKB;
    d.querySelectorAll('[data-kbt]').forEach(b=>b.onclick = ()=>openKB(b.dataset.kbt));
    document.addEventListener('keydown', e=>{ if (e.key==='Escape' && d.classList.contains('on')) closeKB(); });
    const q = d.querySelector('#kbsq'); let tm = null;
    q.addEventListener('input', ()=>{ clearTimeout(tm); tm = setTimeout(()=>kbsRun(q.value), 120); });
    d.querySelector('#kbsres').addEventListener('click', e=>{
      const m = e.target.closest('[data-more]'); if (m){ KBS_MORE[m.dataset.more] = 1; kbsRun(q.value); return; }
      const t = e.target.closest('[data-tip]'); if (t){ q.value = t.dataset.tip; kbsRun(q.value); q.focus(); return; }
      const a = e.target.closest('[data-go]'); if (!a) return; e.preventDefault(); e.stopPropagation();
      const h = a.dataset.go; if (h.startsWith('#')){ closeKB(); location.hash = h.slice(1); } else openKB(h);
    });
  }
  const sv = d.querySelector('.kbs'), frm = d.querySelector('iframe');
  if (url === 'search'){
    sv.hidden = false; frm.hidden = true; d.querySelector('.kbd-new').style.visibility = 'hidden';
    d.querySelectorAll('[data-kbt]').forEach(b=>b.classList.toggle('on', b.dataset.kbt==='search'));
    d.classList.add('on'); document.body.style.overflow = 'hidden';
    const q = d.querySelector('#kbsq'); kbsRun(q.value); if (matchMedia('(hover:hover)').matches) setTimeout(()=>q.focus(), 50);
    return;
  }
  sv.hidden = true; frm.hidden = false; d.querySelector('.kbd-new').style.visibility = '';
  const fr = d.querySelector('iframe'), [file, hash] = url.split('#');
  let cur = ''; try { cur = fr.contentWindow.location.pathname.split('/').pop(); } catch(_) {}
  if (fr.getAttribute('src') && cur === file && hash !== undefined){ try { fr.contentWindow.location.hash = hash; } catch(_) { fr.src = url; } }
  else fr.src = url;
  d.querySelector('.kbd-new').href = url;
  d.querySelectorAll('[data-kbt]').forEach(b=>b.classList.toggle('on', b.dataset.kbt.split('#')[0]===file && (b.dataset.kbt.includes('#') ? url.startsWith(b.dataset.kbt) : !['cuts','metals'].some(x=>(hash||'').startsWith(x)))));
  d.classList.add('on'); document.body.style.overflow = 'hidden';
}
function closeKB(){ const d = $('#kbd'); if (d){ d.classList.remove('on'); document.body.style.overflow = ''; } }
document.addEventListener('click', e=>{ const a = e.target.closest('[data-kb]'); if (a){ e.preventDefault(); openKB(a.dataset.kb); } });
(()=>{ const b = document.createElement('button'); b.id = 'kbfab'; b.innerHTML = '<span>📚</span> Справочник'; b.onclick = ()=>openKB('search'); document.body.appendChild(b); })();

/* ── общий поиск по справочнику ── */
let KBS = null, KBS_P = null, KBS_MORE = {};
const kbsNorm = s => (s||'').toLowerCase().replace(/ё/g,'е').replace(/[^a-zа-я0-9]/g,' ');
async function kbsLoad(){
  if (KBS) return KBS;
  if (!KBS_P) KBS_P = (async()=>{
    let docs = null;
    try { const r = await fetch('kbsearch.json?v=__VKS__'); if (r.ok) docs = await r.json(); } catch(_){}
    docs = docs || [];
    // уроки курсов — прямо из движка
    COURSES.forEach(c=>c.lessons.forEach((l,i)=>{
      const x = l.blocks.map(b=>[b.text,b.q,b.h,b.say,b.a,b.ex,b.lead,(b.items||[]).flat(2).map(v=>typeof v==='object'&&v?Object.values(v).join(' '):v).join(' '),(b.opts||[]).flat().join(' '),(b.rows||[]).flat().join(' ')].filter(v=>typeof v==='string').join(' ')).join(' ');
      docs.push({k:'Урок', t:l.title, s:c.title, a:'', h:'#'+c.id+'-'+(i+1), x:x.replace(/\s+/g,' ').slice(0,6000)});
    }));
    docs.forEach(d=>{ d._t = kbsNorm(d.t); d._a = kbsNorm(d.a); d._s = kbsNorm(d.s); d._x = kbsNorm(d.x); });
    KBS = docs; return docs;
  })();
  return KBS_P;
}
const KBS_ORDER = ['Бренд','Вставка','Огранка','Металлы','Основы','Урок'];
const KBS_NAME = {'Бренд':'Бренды','Вставка':'Вставки','Огранка':'Огранки','Металлы':'Металлы и сплавы','Основы':'Основы геммологии','Урок':'Уроки курсов'};
function kbsStem(w){ return w.length>6 ? w.slice(0,-2) : (w.length>4 ? w.slice(0,-1) : w); }
async function kbsRun(q){
  const res = $('#kbsres'); if (!res) return;
  const terms = kbsNorm(q).split(/\s+/).filter(w=>w.length>1);
  if (!terms.length){
    const tips = ['кушон','Majorica','родирование','празиолит','подарок маме','OMUT','шкала Мооса','закрепка'];
    const lead = 'Ищите сразу по всем справочникам: бренды, вставки, огранки, металлы, основы и уроки курсов.';
    res.innerHTML = `<div class="kbs-empty"><p>${lead}</p><p class="kbs-tips">Например: ${tips.map(t=>`<button data-tip="${esc(t)}">${esc(t)}</button>`).join('')}</p></div>`;
    return;
  }
  if (!KBS) res.innerHTML = '<div class="kbs-empty">Загружаю справочник…</div>';
  const docs = await kbsLoad();
  if ($('#kbsq').value !== q) return;
  const st = terms.map(kbsStem), found = [];
  docs.forEach(d=>{
    let sc = 0;
    for (let i=0;i<st.length;i++){
      const w = st[i], full = terms[i];
      let s = 0;
      if (d._t.startsWith(w)) s += 30; else if ((' '+d._t).includes(' '+w)) s += 20; else if (d._t.includes(w)) s += 12;
      if (d._a.includes(w)) s += 10; if (d._s.includes(w)) s += 3;
      let n = 0, p = -1; while (n < 5 && (p = d._x.indexOf(w, p+1)) >= 0) n++;
      if (n) s += 2 + n + (d._x.includes(full) ? 1 : 0);
      if (!s) { sc = 0; break; } sc += s;
    }
    if (sc) found.push([sc, d]);
  });
  found.sort((a,b)=>b[0]-a[0]);
  if (!found.length){ res.innerHTML = `<div class="kbs-empty">Ничего не нашлось по запросу «${esc(q)}». Попробуйте другое слово или начало слова.</div>`; return; }
  const snip = d=>{
    if (!d.x) return '';
    let at = -1, len = 0; for (const w of st){ const i = d._x.indexOf(w); if (i>=0 && (at<0 || i<at)){ at = i; len = w.length; } }
    if (at < 0) return esc(d.x.slice(0,140))+(d.x.length>140?'…':'');
    const a = Math.max(0, at-70), b = Math.min(d.x.length, at+130);
    let s = esc(d.x.slice(a,b)); const rx = new RegExp('('+st.map(w=>w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')[а-яёa-z0-9]*','gi');
    s = s.replace(rx, m=>'<mark>'+m+'</mark>');
    return (a?'…':'')+s+(b<d.x.length?'…':'');
  };
  const groups = {}, top = {}; found.forEach(([sc,d])=>{ (groups[d.k] = groups[d.k]||[]).push(d); top[d.k] = Math.max(top[d.k]||0, sc); });
  // группа с самым точным совпадением — первой (запрос «празиолит» → сначала вставки)
  const ks = Object.keys(groups).sort((a,b)=>(top[b]-top[a]) || (KBS_ORDER.indexOf(a)-KBS_ORDER.indexOf(b)));
  res.innerHTML = `<div class="kbs-sum">Найдено: ${found.length} · ${ks.map(k=>`<a href="#" data-jump="${k}">${KBS_NAME[k]||k} ${groups[k].length}</a>`).join(' · ')}</div>` + ks.map(k=>{
    const L = groups[k], lim = KBS_MORE[k+'|'+q] ? L.length : 6;
    return `<section class="kbs-g" id="kbsg-${k}"><h4>${KBS_NAME[k]||k}<span>${L.length}</span></h4>${L.slice(0,lim).map(d=>`<a class="kbs-it" href="#" data-go="${esc(d.h)}"><b>${esc(d.t)}</b>${d.s?`<small>${esc(d.s)}</small>`:''}<p>${snip(d)}</p></a>`).join('')}${L.length>lim?`<button class="kbs-more" data-more="${esc(k+'|'+q)}">Показать ещё ${L.length-lim}</button>`:''}</section>`;
  }).join('');
  res.querySelectorAll('[data-jump]').forEach(a=>a.onclick = e=>{ e.preventDefault(); const g = $('#kbsg-'+a.dataset.jump); if (g) g.scrollIntoView({behavior:'smooth'}); });
}

/* ═════════════ ЛОКАЛЬНОЕ СОХРАНЕНИЕ ОТВЕТОВ ═════════════ */
function logEvent(){}
let CURL = null;
function aidOf(b, bi){ return (CUR ? CUR.id : 'x')+':'+(CURL ? CURL.id : 'x')+':'+(b && typeof b === 'object' && b.id ? b.id : (b !== null && b !== undefined && typeof b !== 'object' ? b : bi)); }
let ansT = null;
function putAnswer(id, course, lesson, task, text){
  S.ans = S.ans || {}; S.ans[id] = {text, t:Date.now()};
  clearTimeout(ansT); ansT = setTimeout(()=>save(), 800);
}
let toastT = null;
function showToast(msg, kind){
  let t = $('#plmToast');
  if (!t){ t = document.createElement('div'); t.id = 'plmToast'; t.className = 'plm-toast'; document.body.appendChild(t); }
  t.textContent = msg;
  t.className = 'plm-toast on' + (kind ? ' ' + kind : '');
  clearTimeout(toastT); toastT = setTimeout(()=>t.classList.remove('on'), 5000);
}

/* ═════════════ РОУТИНГ ═════════════ */
let lastView = null;
function route(){
  if (LB) closeLB();
  const h = location.hash.slice(1);
  const id = h.split('-')[0];
  if (C[id] || id==='final'){ showCourse(id, h); window.scrollTo(0,0); lastView = 'course'; return; }
  const m = h.match(/^m(\d+)$/); let i = m ? Math.min(Math.max(+m[1]-1,0), MODULES.length-1) : 0;
  showPortal(i);
  if (lastView==='portal'){ const top = $('.tabs-wrap').offsetTop; if (window.scrollY > top) window.scrollTo(0, top); }
  else window.scrollTo(0,0);
  lastView = 'portal';
}
$('#menuBtn').onclick = ()=>{ const o = $('#side').classList.toggle('open'); $('#menuBtn').setAttribute('aria-expanded', o); };
window.addEventListener('hashchange', route);
route();

/* ═════════════ ЧТО НОВОГО ═════════════ */
const NEWS_KEY = 'acad-news-seen';
function newsRecent(){
  const lim = new Date(); lim.setHours(0,0,0,0); lim.setDate(lim.getDate() - NEWS_DAYS);
  return NEWS.filter(n => new Date(n.d+'T00:00:00') >= lim);
}
function newsSeen(){ try { return localStorage.getItem(NEWS_KEY)||''; } catch(_){ return ''; } }
function newsBadge(){
  const b = $('#newsBtn'); if (!b) return;
  const R = newsRecent(), seen = newsSeen(), n = R.filter(x=>x.d > seen).length;
  b.hidden = !R.length;
  const c = b.querySelector('.nb-n'); c.hidden = !n; c.textContent = n;
  b.classList.toggle('has-new', n>0);
}
const NEWS_MON = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
function openNews(){
  let d = $('#newsd');
  if (!d){
    d = document.createElement('div'); d.id = 'newsd';
    d.innerHTML = `<div class="nw-bg"></div><aside class="nw-panel" role="dialog" aria-label="Что нового"><div class="nw-top"><div><span class="nw-kick">✦ Ювелирная академия</span><h2>Что нового</h2><p>Обновления курсов и баз знаний за последние 3 недели</p></div><button class="nw-x" aria-label="Закрыть">×</button></div><div class="nw-list"></div></aside>`;
    document.body.appendChild(d);
    const close = ()=>{ d.classList.remove('on'); document.body.style.overflow = ''; };
    d.querySelector('.nw-bg').onclick = close; d.querySelector('.nw-x').onclick = close;
    document.addEventListener('keydown', e=>{ if (e.key==='Escape' && d.classList.contains('on')) close(); });
    d.querySelector('.nw-list').addEventListener('click', e=>{
      const a = e.target.closest('[data-nw]'); if (!a) return; e.preventDefault();
      const g = a.dataset.nw; close();
      if (g.startsWith('kb:')) openKB(g.slice(3)); else if (g.startsWith('ext:')) openExt(g.slice(4)); else location.hash = g.slice(1);
    });
  }
  const R = newsRecent(), seen = newsSeen(), byDay = {};
  R.forEach(n=>(byDay[n.d] = byDay[n.d]||[]).push(n));
  d.querySelector('.nw-list').innerHTML = Object.keys(byDay).sort().reverse().map(day=>{
    const [y,m,dd] = day.split('-').map(Number);
    return `<section class="nw-day"><h3>${dd} ${NEWS_MON[m-1]}</h3>${byDay[day].map(n=>`<article class="nw-it${n.d>seen?' new':''}"><div class="nw-meta"><span class="nw-tag">${esc(n.tag)}</span>${n.d>seen?'<span class="nw-fresh">новое</span>':''}</div><h4>${esc(n.t)}</h4>${n.x?`<p>${esc(n.x)}</p>`:''}${(n.go||[]).length?`<div class="nw-go">${n.go.map(([t,h])=>`<a href="#" data-nw="${esc(h)}">${esc(t)} →</a>`).join('')}</div>`:''}</article>`).join('')}</section>`;
  }).join('') || '<p class="nw-empty">За последние 3 недели обновлений не было.</p>';
  d.classList.add('on'); document.body.style.overflow = 'hidden';
  try { if (R.length) localStorage.setItem(NEWS_KEY, R.map(n=>n.d).sort().pop()); } catch(_){}
  newsBadge();
}
(()=>{ const b = $('#newsBtn'); if (b){ b.onclick = openNews; newsBadge(); } })();

/* ═════════════ PWA: ОБНОВЛЕНИЯ И ОФЛАЙН-ЗАГРУЗКА ═════════════ */
(()=>{
  if (!('serviceWorker' in navigator)) return;
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const offBtn = $('#offlineBtn');
  if (offBtn && isStandalone) offBtn.hidden = false;

  let regRef = null, reloading = false;
  function showUpdateBanner(waiting){
    if (!waiting) return;
    let bar = $('#pwaUpdate');
    if (!bar){
      bar = document.createElement('div'); bar.id = 'pwaUpdate'; bar.className = 'pwa-upd';
      bar.innerHTML = '<span>Доступна новая версия Академии</span><button type="button" data-upd>Обновить</button><button type="button" class="pwa-x" aria-label="Закрыть">×</button>';
      document.body.appendChild(bar);
      bar.querySelector('[data-upd]').onclick = ()=>{ waiting.postMessage({ type: 'SKIP_WAITING' }); };
      bar.querySelector('.pwa-x').onclick = ()=>{ bar.hidden = true; };
    }
    bar.hidden = false;
  }

  navigator.serviceWorker.addEventListener('controllerchange', ()=>{
    if (!reloading){ reloading = true; location.reload(); }
  });

  navigator.serviceWorker.register('sw.js').then((reg)=>{
    regRef = reg;
    if (reg.waiting && navigator.serviceWorker.controller) showUpdateBanner(reg.waiting);
    reg.addEventListener('updatefound', ()=>{
      const nw = reg.installing;
      if (!nw) return;
      nw.addEventListener('statechange', ()=>{
        if (nw.state === 'installed' && navigator.serviceWorker.controller) showUpdateBanner(nw);
      });
    });
  }).catch(()=>{});

  function openOfflineModal(){
    let m = $('#pwaModal');
    if (!m){
      m = document.createElement('div'); m.id = 'pwaModal'; m.className = 'pwa-modal';
      m.innerHTML = `<div class="pwa-card" role="dialog" aria-label="Офлайн-режим">
        <h3>Работа без интернета</h3>
        <p>Базовые курсы, тесты, базы знаний брендов и вставок уже сохранены в кэше. Дополнительно можно загрузить иллюстрации и инструкции 1С.</p>
        <div class="pwa-acts">
          <button class="btn" type="button" data-dl="imgs">Скачать иллюстрации курсов (~26 МБ)</button>
          <button class="btn ghost" type="button" data-dl="all">Всё вместе с инструкциями 1С (~62 МБ)</button>
          <button class="btn ghost" type="button" data-close>Закрыть</button>
        </div>
        <div class="pwa-prog" hidden><span class="pwa-txt">Подготовка…</span><div class="pwa-bar"><i></i></div></div>
      </div>`;
      document.body.appendChild(m);
      m.onclick = (e)=>{ if (e.target === m || e.target.closest('[data-close]')) m.hidden = true; };
      m.querySelectorAll('[data-dl]').forEach((btn)=>{
        btn.onclick = async ()=>{
          const includeDocs = btn.dataset.dl === 'all';
          const sw = (regRef && regRef.active) || navigator.serviceWorker.controller;
          if (!sw){ showToast('Service Worker ещё запускается, повторите через пару секунд', 'err'); return; }
          m.querySelectorAll('[data-dl]').forEach(x=>x.disabled=true);
          const pr = m.querySelector('.pwa-prog'); pr.hidden = false;
          pr.querySelector('.pwa-txt').textContent = 'Загрузка файлов для офлайна…';
          sw.postMessage({ type: 'CACHE_GROUP', includeDocs });
        };
      });
    }
    m.hidden = false;
  }

  navigator.serviceWorker.addEventListener('message', (e)=>{
    const d = e.data || {};
    if (d.type !== 'CACHE_PROGRESS') return;
    const m = $('#pwaModal'); if (!m) return;
    const pr = m.querySelector('.pwa-prog'); pr.hidden = false;
    const pct = d.total ? Math.round((d.done / d.total) * 100) : 100;
    pr.querySelector('.pwa-bar i').style.width = pct + '%';
    pr.querySelector('.pwa-txt').textContent = d.finished
      ? `✓ Готово: сохранено файлов ${d.done} из ${d.total}`
      : `Загружено ${d.done} из ${d.total} (${pct}%)`;
    if (d.finished){
      m.querySelectorAll('[data-dl]').forEach(x=>x.disabled=false);
      showToast('Материалы сохранены для работы без интернета', 'ok');
    }
  });

  if (offBtn) offBtn.onclick = openOfflineModal;
})();
