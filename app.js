(function () {
  'use strict';

  const DATA = window.REVIEW_DATA;
  const STORAGE_KEY = 'animal-biology-15day-v1';
  const $ = (sel, root = document) => root.querySelector(sel);
  const main = $('#main');
  const header = $('#appHeader');
  const tabbar = $('#tabbar');
  const overlay = $('#overlayRoot');
  const toastEl = $('#toast');

  const icons = {
    today: '<svg viewBox="0 0 24 24"><path d="M5 4.5h14a1.5 1.5 0 0 1 1.5 1.5v13a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V6A1.5 1.5 0 0 1 5 4.5Z"/><path d="M8 2.8v3.4M16 2.8v3.4M3.8 9.2h16.4M8 13h2M14 13h2M8 17h2"/></svg>',
    map: '<svg viewBox="0 0 24 24"><path d="M4 6.5 9 4l6 2.5L20 4v13.5L15 20l-6-2.5L4 20V6.5Z"/><path d="M9 4v13.5M15 6.5V20"/></svg>',
    review: '<svg viewBox="0 0 24 24"><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9"/><path d="M4.5 4.5V9H9M12 8v4.5l3 1.7"/></svg>',
    arrow: '<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    bulb: '<svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4"/><path d="M8.4 14.6a6 6 0 1 1 7.2 0c-.9.7-1.4 1.4-1.6 2.4H10c-.2-1-.7-1.7-1.6-2.4Z"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="m5 12.5 4.2 4.2L19 7"/></svg>',
    close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    shield: '<svg viewBox="0 0 24 24"><path d="M12 3 5.5 5.8v5.6c0 4 2.5 7.1 6.5 9.1 4-2 6.5-5.1 6.5-9.1V5.8L12 3Z"/><path d="m9 12 2 2 4-4"/></svg>',
    spark: '<svg viewBox="0 0 24 24"><path d="m12 3 1.6 4.6L18 9.2l-4.4 1.6L12 15.5l-1.6-4.7L6 9.2l4.4-1.6L12 3Z"/><path d="m18.5 15 .7 2 2 .8-2 .7-.7 2-.7-2-2-.7 2-.8.7-2Z"/></svg>'
  };

  const TYPE_LABEL = { concept: '概念解释', compare: '概念比较', chain: '过程链', facts: '精确辨认' };
  const STATUS_LABEL = {
    v: { text: '课件已核', cls: 'teal' },
    i: { text: '沿用资料', cls: 'gray' }
  };
  const RATING = {
    again: { label: '没想起', sub: '明天优先再见', cls: 'again' },
    hint: { label: '提示后想起', sub: '下次少给提示', cls: 'hint' },
    good: { label: '自己讲出来了', sub: '隔几天再复查', cls: 'good' }
  };

  let state = loadState();
  let view = 'home';
  let session = null;

  function defaultState() {
    return { startDate: isoDate(new Date()), selectedDay: 1, progress: {}, completed: {}, quizzes: {} };
  }
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return Object.assign(defaultState(), JSON.parse(raw));
    } catch (e) { return null; }
  }
  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
  }
  function isoDate(d) {
    const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  }
  function parseISO(s) {
    const p = s.split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2]);
  }
  function addDays(iso, n) {
    const d = parseISO(iso); d.setDate(d.getDate() + n); return isoDate(d);
  }
  function daysBetween(a, b) {
    return Math.round((parseISO(b) - parseISO(a)) / 86400000);
  }
  function calendarDay() {
    const n = daysBetween(state.startDate, isoDate(new Date())) + 1;
    return Math.max(1, Math.min(15, n));
  }
  function selectedDay() { return Math.max(1, Math.min(15, state.selectedDay || calendarDay())); }
  function getPlan(day) { return DATA.plan.find(p => p.day === day); }
  function getUnit(id) { return DATA.units.find(u => u.id === id); }
  function getQuiz(id) { return DATA.quizzes.find(q => q.id === id); }
  function ensureDay(day) {
    if (!state.completed[day]) state.completed[day] = { units: [], quizzes: [], finalDone: false };
    return state.completed[day];
  }
  function planQuizIds(plan) {
    if (!plan.quiz) return [];
    return plan.quiz[0] === 'all' ? DATA.quizzes.map(q => q.id) : plan.quiz.slice();
  }
  function dayDone(day) {
    const p = getPlan(day), c = state.completed[day] || { units: [], quizzes: [], finalDone: false };
    if (day === 15) return !!c.finalDone;
    const unitsDone = p.units.every(id => c.units.includes(id));
    const quizDone = planQuizIds(p).every(id => c.quizzes.includes(id));
    return unitsDone && quizDone;
  }
  function dueUnits(today = isoDate(new Date())) {
    return DATA.units.filter(u => {
      const p = state.progress[u.id];
      return p && p.nextDate && p.nextDate <= today;
    }).sort((a, b) => rankRating(state.progress[a.id].lastRating) - rankRating(state.progress[b.id].lastRating));
  }
  function rankRating(r) { return r === 'again' ? 0 : r === 'hint' ? 1 : 2; }
  function weakUnits() {
    return DATA.units.filter(u => state.progress[u.id] && state.progress[u.id].lastRating !== 'good')
      .sort((a, b) => {
        const pa = state.progress[a.id], pb = state.progress[b.id];
        return rankRating(pa.lastRating) - rankRating(pb.lastRating) || (pa.lastAt || '').localeCompare(pb.lastAt || '');
      });
  }
  function stats() {
    const seen = Object.keys(state.progress).length;
    const weak = weakUnits().length;
    const stable = DATA.units.filter(u => state.progress[u.id] && state.progress[u.id].lastRating === 'good').length;
    return { seen, weak, stable, due: dueUnits().length, total: DATA.units.length };
  }
  function showToast(msg) {
    toastEl.textContent = msg; toastEl.classList.add('show');
    clearTimeout(showToast.t); showToast.t = setTimeout(() => toastEl.classList.remove('show'), 1800);
  }
  function ring(progress) {
    const c = 2 * Math.PI * 26;
    return `<div class="ring-wrap" aria-label="今日进度 ${progress}%"><svg viewBox="0 0 64 64"><circle class="ring-track" cx="32" cy="32" r="26"/><circle class="ring-value" cx="32" cy="32" r="26" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - progress / 100)).toFixed(1)}"/></svg><div class="ring-text">${progress}%<small>今日</small></div></div>`;
  }

  function startApp() {
    if (!state) {
      header.classList.add('hidden'); tabbar.classList.add('hidden'); main.classList.add('no-tabs');
      main.innerHTML = `<section class="welcome">
        <div><div class="welcome-mark">动</div><p class="eyebrow">动物生物学 · 15 天复习</p><h1>先把熟悉的记忆，一点点找回来。</h1>
        <p class="lead">不需要一上来就独立作答。每题都可以先回忆，再按需打开方向、关键词和完整要点。</p>
        <ul class="welcome-list">
          <li><span class="dot">${icons.bulb}</span><div><b>分级提示</b><br>想不起来时逐级打开，不把空白当作失败。</div></li>
          <li><span class="dot">${icons.map}</span><div><b>每天约 60 分钟</b><br>一小块新内容，加到期复查和少量辨析。</div></li>
          <li><span class="dot">${icons.shield}</span><div><b>来源透明</b><br>校正题标注教师课件页；沿用内容也明确标出。</div></li>
        </ul></div>
        <div><button class="btn primary block" id="startPlan">开始我的 15 天计划 ${icons.arrow}</button><p class="welcome-foot">进度只保存在这台设备上，不需要登录。</p></div>
      </section>`;
      bindStatic();
      return;
    }
    header.classList.remove('hidden'); tabbar.classList.remove('hidden'); main.classList.remove('no-tabs');
    render();
  }
  function bindStatic() {
    const btn = $('#startPlan');
    if (btn) btn.addEventListener('click', () => {
      state = defaultState(); saveState(); header.classList.remove('hidden'); tabbar.classList.remove('hidden'); main.classList.remove('no-tabs'); render();
    });
  }
  function renderHeader() {
    const day = calendarDay();
    header.innerHTML = `<div class="brand"><div class="brand-mark">动</div><div class="brand-copy"><strong>动物生物学</strong><span>15 DAY REVIEW</span></div></div><div class="day-chip">计划第 ${day} / 15 天</div>`;
  }
  function renderTabs() {
    const tabs = [ ['home','今日',icons.today], ['plan','15天',icons.map], ['review','回顾',icons.review] ];
    tabbar.innerHTML = tabs.map(t => `<button class="tab-btn ${view === t[0] ? 'active' : ''}" data-tab="${t[0]}" aria-label="${t[1]}">${t[2]}<span>${t[1]}</span></button>`).join('');
  }
  function render() {
    if (!state) return startApp();
    renderHeader(); renderTabs();
    if (view === 'home') renderHome();
    else if (view === 'plan') renderPlan();
    else renderReviewPage();
    main.scrollTop = 0;
  }
  function renderHome() {
    const day = selectedDay(), plan = getPlan(day), c = ensureDay(day);
    const qIds = planQuizIds(plan);
    const remainingUnits = day === 15 ? dueUnits().map(u => u.id) : plan.units.filter(id => !c.units.includes(id));
    const remainingQuiz = day === 15 ? (c.finalDone ? [] : qIds) : qIds.filter(id => !c.quizzes.includes(id));
    const totalToday = plan.units.length + qIds.length;
    const doneToday = day === 15
      ? (c.finalDone ? qIds.length : 0)
      : plan.units.filter(id => c.units.includes(id)).length + qIds.filter(id => c.quizzes.includes(id)).length;
    const pct = totalToday ? Math.round(doneToday / totalToday * 100) : (dayDone(day) ? 100 : 0);
    const completed = dayDone(day);
    const due = dueUnits();
    const actual = calendarDay();
    const ctaText = completed ? '再练一遍今天的内容' : doneToday > 0 ? '继续今日复习' : '开始今日复习';
    const firstCardTitle = day === 15 ? '回收到期与薄弱题' : '回魂：先看一眼之前的内容';
    const firstCardBody = day === 15 ? (due.length ? `当前有 ${due.length} 题到期或需要回收。` : '当前没有到期题，直接进入综合快练。') : (due.length ? `当前有 ${due.length} 题到期；想不起来仍然可以用提示。` : '今天还没有到期旧题，先安心完成主复习。');
    const planDayNote = day !== actual ? `<div class="notice soft">${icons.spark}<div>你正在查看计划第 ${day} 天，系统日期对应第 ${actual} 天。可随时从“15天”地图切回。</div></div>` : '';
    main.innerHTML = `<div class="home-layout"><div class="home-primary">
      ${planDayNote}
      <section class="hello"><p class="eyebrow">${plan.phase} · DAY ${String(day).padStart(2,'0')}</p><h1>${greeting()}，先回忆。</h1><p>今天不用一次答完整。先尝试提取，再按需打开线索；每组只专注一小块。</p></section>
      <section class="hero-card">
        <div class="hero-top"><div><span class="phase-tag">${completed ? '今日已完成' : '今日主线'}</span><h2>${plan.title}</h2><p class="focus">${plan.focus}</p></div>${ring(pct)}</div>
        <div class="hero-meta"><div class="meta-pill"><b>${remainingUnits.length}</b><span>待回忆</span></div><div class="meta-pill"><b>${remainingQuiz.length}</b><span>待辨析</span></div><div class="meta-pill"><b>${due.length}</b><span>到期旧题</span></div></div>
        <button class="hero-cta" data-action="start-day">${ctaText} ${icons.arrow}</button>
      </section>
      </div><div class="home-secondary">
      <div class="section-head"><h2>今天的 60 分钟</h2><span>不必赶时间</span></div>
      <div class="stack">
        <article class="task-card"><div class="task-index blue">01</div><div class="task-copy"><h3>${firstCardTitle}</h3><p>${firstCardBody}</p><span class="task-state">${due.length ? '有好几道可以先试' : '轻松启动'}</span></div></article>
        <article class="task-card"><div class="task-index">02</div><div class="task-copy"><h3>${day === 15 ? '混合检验' : '主复习'} · ${day === 15 ? qIds.length : plan.units.length} 组</h3><p>${day === 15 ? '按正式题型随机混合，做完立即看解释。' : '每题先自己想；需要时逐级点开方向、关键词和要点。'}</p><span class="task-state ${remainingUnits.length === 0 ? 'done' : ''}">${remainingUnits.length === 0 ? '已完成' : '约 35 分钟'}</span></div></article>
        <article class="task-card"><div class="task-index amber">03</div><div class="task-copy"><h3>快速辨析 · ${qIds.length} 题</h3><p>判断或单选只检查细节，答错必须看“错在哪里”。</p><span class="task-state ${remainingQuiz.length === 0 ? 'done' : ''}">${remainingQuiz.length === 0 ? '已完成' : '约 10 分钟'}</span></div></article>
        <article class="task-card"><div class="task-index blue">04</div><div class="task-copy"><h3>收尾：只记住今天最难的</h3><p>结束后看看哪些标成了“提示后想起”或“没想起”，它们会进入回顾。</p><span class="task-state">约 5 分钟</span></div></article>
      </div>
      <div class="section-head"><h2>复习口径</h2></div>
      <div class="notice">${icons.shield}<div>“课件已核”条目已按教师幻灯片校正或补全；“沿用资料”条目来自原复习提纲，本次未发现与课件冲突。课件自身不规范的学名会在解析里特别说明。</div></div>
      </div></div>`;
  }
  function greeting() {
    const h = new Date().getHours();
    if (h < 6) return '夜深了';
    if (h < 11) return '早上好';
    if (h < 14) return '中午好';
    if (h < 18) return '下午好';
    return '晚上好';
  }
  function renderPlan() {
    const actual = calendarDay();
    const phases = ['唤醒与基础','多样性与演化','结构与调节','整合与收口'];
    let html = `<section class="plan-header"><p class="eyebrow">15-DAY ROADMAP</p><h1>十五天，不是十五场考试</h1><p>先回忆与重建，再做辨析。可以点开任一计划日查看或重练。</p></section><div class="plan-grid">`;
    phases.forEach((phase, idx) => {
      const days = DATA.plan.filter(p => p.phase === phase);
      const dot = idx === 1 ? 'amber' : idx === 2 ? 'blue' : '';
      html += `<section class="phase-row"><h2 class="phase-title ${dot}"><i></i>${phase}</h2>`;
      days.forEach(p => {
        const done = dayDone(p.day), current = p.day === actual, selected = p.day === selectedDay();
        const q = planQuizIds(p).length;
        html += `<button class="day-card ${done ? 'done' : ''} ${current ? 'current' : ''} ${selected ? 'selected' : ''}" data-day="${p.day}">
          <span class="day-num"><b>${String(p.day).padStart(2,'0')}</b><small>DAY</small></span>
          <span class="day-info"><h3>${p.title}</h3><p>${p.focus}</p></span>
          <span class="day-tail">${done ? '<span class="check">✓</span>' : ''}${p.units.length ? p.units.length + ' 组' : q + ' 题'}${q && p.units.length ? '<br>+' + q + ' 快练' : ''}</span>
        </button>`;
      });
      html += '</section>';
    });
    html += `</div><div class="notice soft">${icons.bulb}<div>第 15 天不安排新知识。到期题会优先出现；即使到期题为空，也会提供整套混合快练。</div></div>`;
    main.innerHTML = html;
  }
  function renderReviewPage() {
    const s = stats(), due = dueUnits(), weak = weakUnits();
    let listHtml = '';
    if (!s.seen) {
      listHtml = `<div class="empty">完成第一组回忆后，这里会记录哪些已经能自己想起、哪些还需要提示。</div>`;
    } else {
      const items = Array.from(new Map([...due, ...weak].map(u => [u.id, u])).values()).slice(0, 12);
      listHtml = items.map(u => {
        const p = state.progress[u.id], r = RATING[p.lastRating];
        return `<article class="review-card"><div class="review-top"><div><h3>${u.title}</h3><p>上次：${r.label} · 下次 ${p.nextDate === isoDate(new Date()) ? '今天' : p.nextDate}</p></div><span class="badge ${p.lastRating === 'good' ? 'teal' : p.lastRating === 'hint' ? 'amber' : 'coral'}">${r.label}</span></div></article>`;
      }).join('');
    }
    main.innerHTML = `<section class="plan-header"><p class="eyebrow">REVIEW</p><h1>看看记忆留下的痕迹</h1><p>提示不是失败。能说出自己需要几级提示，比笼统的“会／不会”更有用。</p></section>
      <div class="review-summary"><div class="summary-box teal"><b>${s.stable}</b><span>能自己讲出</span></div><div class="summary-box amber"><b>${s.weak}</b><span>仍需提示</span></div><div class="summary-box"><b>${s.seen}/${s.total}</b><span>已回忆</span></div></div>
      <div class="inline-actions"><button class="btn primary grow" data-action="start-review" ${due.length || weak.length ? '' : 'disabled'}>回顾到期与薄弱题${due.length || weak.length ? ' · ' + Math.max(due.length, Math.min(6, weak.length || due.length)) : ''}</button></div>
      <div class="section-head"><h2>${due.length ? '今天优先回收' : '当前薄弱项'}</h2><span>${due.length ? due.length + ' 题到期' : ''}</span></div>
      <div class="review-list">${listHtml}</div>
      <div class="section-head"><h2>进度管理</h2></div>
      <button class="btn block" data-action="reset">重新开始 15 天计划</button>
      <p class="source-line" style="text-align:center">所有记录仅保存在此设备浏览器。</p>`;
  }

  function buildQueueForDay(day) {
    const p = getPlan(day), c = ensureDay(day);
    const allDone = dayDone(day);
    let units = day === 15 ? dueUnits().map(u => u.id) : p.units.filter(id => allDone || !c.units.includes(id));
    let quizzes = planQuizIds(p).filter(id => allDone || !c.quizzes.includes(id));
    if (day === 15 && c.finalDone) { units = dueUnits().map(u => u.id); quizzes = planQuizIds(p); }
    if (!units.length && day !== 15) units = p.units.slice();
    if (!quizzes.length && !units.length) quizzes = planQuizIds(p);
    return { mode: 'day', day, units, quizzes };
  }
  function startDay(day) {
    const q = buildQueueForDay(day);
    if (!q.units.length && !q.quizzes.length) { showToast('今天没有待完成任务'); return; }
    openSession(q);
  }
  function startReview() {
    const due = dueUnits();
    let ids = due.length ? due.map(u => u.id) : weakUnits().map(u => u.id);
    if (!ids.length) { showToast('目前没有需要回顾的题'); return; }
    if (!due.length) ids = ids.slice(0, 6);
    openSession({ mode: 'review', day: null, units: ids, quizzes: [] });
  }
  function openSession(config) {
    session = { mode: config.mode, day: config.day, units: config.units.slice(), quizzes: config.quizzes.slice(), phase: config.units.length ? 'unit' : 'quiz', index: 0, qIndex: 0, answers: {}, hint: 0, revealed: false };
    renderSession();
  }
  function closeSession() {
    if (session && session.mode === 'day' && session.day && (session.index > 0 || session.qIndex > 0)) {}
    session = null; overlay.innerHTML = ''; document.body.style.overflow = ''; render();
  }
  function sessionTotal() { return session.units.length + session.quizzes.length; }
  function sessionDoneCount() {
    if (session.phase === 'unit') return session.index;
    if (session.phase === 'quiz') return session.units.length + session.qIndex;
    return sessionTotal();
  }
  function renderSession() {
    document.body.style.overflow = 'hidden';
    if (!session) return;
    if (session.phase === 'unit' && session.index >= session.units.length) {
      session.phase = session.quizzes.length ? 'quiz' : 'complete';
      session.qIndex = 0;
    }
    if (session.phase === 'quiz' && session.qIndex >= session.quizzes.length) session.phase = 'complete';
    const done = sessionDoneCount(), total = Math.max(1, sessionTotal());
    const pct = session.phase === 'complete' ? 100 : Math.round(done / total * 100);
    const label = session.phase === 'unit' ? `回忆 ${session.index + 1}/${session.units.length}` : session.phase === 'quiz' ? `快练 ${session.qIndex + 1}/${session.quizzes.length}` : '本次完成';
    overlay.innerHTML = `<section class="focus-shell" aria-modal="true" role="dialog"><div class="focus-top"><button class="icon-btn" data-action="close-session" aria-label="关闭">${icons.close}</button><div class="focus-progress"><div class="row"><b>${label}</b><span>${pct}%</span></div><div class="bar"><i style="width:${pct}%"></i></div></div></div><div class="focus-scroll" id="focusScroll">${session.phase === 'unit' ? unitHTML() : session.phase === 'quiz' ? quizHTML() : completeHTML()}</div></section>`;
    const sc = $('#focusScroll'); if (sc) sc.scrollTop = 0;
    bindSessionEvents();
  }
  function unitHTML() {
    const u = getUnit(session.units[session.index]), st = STATUS_LABEL[u.status];
    const hint1On = session.hint >= 1, hint2On = session.hint >= 2, show = session.revealed;
    return `<article class="recall-card"><div class="card-kicker"><span class="badge blue">${TYPE_LABEL[u.type]}</span><span class="badge ${st.cls}">${st.text}</span><span class="badge gray">第 ${u.day} 天</span></div>
      <h2 class="recall-title">${u.title}</h2><p class="recall-prompt">${u.prompt}</p>
      <div class="gentle-note">${icons.bulb}<div>先合上资料，用自己的话回忆 20～30 秒。零散词、图景或例子都可以，不必一次成段。</div></div>
      <div class="hints">
        ${hint1On ? `<div class="hint-box"><div class="hint-label">方向提示</div><p>${u.hint1}</p></div>` : ''}
        ${hint2On ? `<div class="hint-box keyword"><div class="hint-label">关键词骨架</div><p>${u.hint2}</p></div>` : ''}
      </div>
      ${show ? answerHTML(u, st) : `<div class="session-actions"><div class="hint-buttons">
        ${!hint1On ? `<button class="btn amber block" data-action="hint">${icons.bulb} 给一点方向提示</button>` : ''}
        ${hint1On && !hint2On ? `<button class="btn amber block" data-action="hint">${icons.bulb} 再给关键词骨架</button>` : ''}
        ${hint2On ? `<button class="btn primary block" data-action="reveal">看要点，自己核对</button>` : ''}
        ${!hint1On ? `<button class="btn block" data-action="reveal">我想直接看要点</button>` : ''}
      </div></div>`}
      ${show ? `<p class="rate-title">刚才更接近哪一种？按真实情况选，页面会安排下次出现</p><div class="rate-grid">
        <button class="rate-btn again" data-rating="again"><b>${RATING.again.label}</b><span>${RATING.again.sub}</span></button>
        <button class="rate-btn hint" data-rating="hint"><b>${RATING.hint.label}</b><span>${RATING.hint.sub}</span></button>
        <button class="rate-btn good" data-rating="good"><b>${RATING.good.label}</b><span>${RATING.good.sub}</span></button>
      </div>` : ''}
    </article>`;
  }
  function answerHTML(u, st) {
    return `<div class="answer-box"><p class="answer-heading">核对要点 · 用自己的话表达即可</p><ul class="points">${u.points.map(x => `<li>${x}</li>`).join('')}</ul>
      <div class="pitfall"><b>容易说错</b>${u.pitfall}</div>
      <div class="source-line"><b>依据：</b>${u.source}</div>
      <div class="source-line" style="margin-top:4px"><b>口径：</b>${st.text}${u.status === 'i' ? '，本次核对未发现与教师课件冲突' : '，已按教师课件校正或补全'}。</div></div>`;
  }
  function quizHTML() {
    const q = getQuiz(session.quizzes[session.qIndex]), picked = session.answers[q.id];
    return `<article class="quiz-card"><div class="card-kicker"><span class="badge amber">${q.type}</span><span class="badge gray">快速辨析</span></div><h2 class="quiz-question">${q.question}</h2>
      <div class="options">${q.options.map((o, i) => { let cls = ''; if (picked !== undefined) { if (i === q.answer) cls = 'correct'; else if (i === picked) cls = 'wrong'; } return `<button class="option-btn ${cls}" data-option="${i}" ${picked !== undefined ? 'disabled' : ''}><span class="option-letter">${String.fromCharCode(65 + i)}</span><span>${o}</span></button>`; }).join('')}</div>
      ${picked !== undefined ? `<div class="quiz-feedback ${picked === q.answer ? 'ok' : 'no'}"><b>${picked === q.answer ? '答对了' : '这一步需要改'}</b>${q.explain}<div class="source-line"><b>依据：</b>${q.source}</div></div><div class="session-actions"><button class="btn primary block" data-action="next-quiz">${session.qIndex + 1 >= session.quizzes.length ? '完成本次复习' : '下一题'} ${icons.arrow}</button></div>` : ''}
    </article>`;
  }
  function completeHTML() {
    const ratings = (session.ratings || []);
    const again = ratings.filter(r => r === 'again').length, hint = ratings.filter(r => r === 'hint').length, good = ratings.filter(r => r === 'good').length;
    const correct = session.quizzes.filter(id => session.answers[id] === getQuiz(id).answer).length;
    return `<article class="recall-card complete-card"><div class="complete-mark">${icons.check}</div><h2>${session.mode === 'review' ? '这一轮回顾完成' : '今天的回忆完成了'}</h2><p>${again ? '“没想起”的题已经排到明天，不需要今晚硬背。' : '你完成了今天的主线。明天会先从需要提示的内容开始。'}</p>
      <div class="complete-stats"><div><b>${good}</b><span>自己讲出</span></div><div><b>${hint}</b><span>提示后想起</span></div><div><b>${again}</b><span>没想起</span></div></div>
      ${session.quizzes.length ? `<p>快练答对 ${correct} / ${session.quizzes.length} 题。答错的题已经在回顾中留下记录。</p>` : ''}
      <button class="btn primary block" data-action="finish-session">回到${session.mode === 'review' ? '回顾' : '今日'} ${icons.arrow}</button></article>`;
  }
  function bindSessionEvents() {
    const root = overlay;
    root.querySelectorAll('[data-action]').forEach(btn => btn.addEventListener('click', e => {
      const action = btn.dataset.action;
      if (action === 'close-session') closeSession();
      else if (action === 'hint') { session.hint = Math.min(2, session.hint + 1); renderSession(); }
      else if (action === 'reveal') { session.revealed = true; renderSession(); }
      else if (action === 'next-quiz') { session.qIndex++; renderSession(); }
      else if (action === 'finish-session') { const mode = session.mode; closeSession(); view = mode === 'review' ? 'review' : 'home'; render(); }
    }));
    root.querySelectorAll('[data-rating]').forEach(btn => btn.addEventListener('click', () => rateUnit(btn.dataset.rating)));
    root.querySelectorAll('[data-option]').forEach(btn => btn.addEventListener('click', () => answerQuiz(Number(btn.dataset.option))));
  }
  function rateUnit(rating) {
    const u = getUnit(session.units[session.index]), today = isoDate(new Date());
    const prev = state.progress[u.id] || { streak: 0 };
    let streak = rating === 'good' ? (prev.streak || 0) + 1 : 0;
    const interval = rating === 'again' || rating === 'hint' ? 1 : streak >= 2 ? 5 : 3;
    state.progress[u.id] = { seen: true, lastRating: rating, lastAt: today, streak, interval, nextDate: addDays(today, interval), lastHint: session.hint, attempts: (prev.attempts || 0) + 1 };
    if (session.mode === 'day' && session.day) {
      const c = ensureDay(session.day);
      if (!c.units.includes(u.id)) c.units.push(u.id);
    }
    saveState(); (session.ratings || (session.ratings = [])).push(rating);
    session.index++; session.hint = 0; session.revealed = false; renderSession();
  }
  function answerQuiz(pick) {
    const id = session.quizzes[session.qIndex], q = getQuiz(id), today = isoDate(new Date());
    session.answers[id] = pick;
    state.quizzes[id] = { attempts: ((state.quizzes[id] && state.quizzes[id].attempts) || 0) + 1, lastAnswer: pick, correct: pick === q.answer, lastAt: today };
    if (session.mode === 'day' && session.day) { const c = ensureDay(session.day); if (!c.quizzes.includes(id)) c.quizzes.push(id); }
    saveState(); renderSession();
  }
  function completeSessionBookkeeping() {
    if (!session) return;
    if (session.mode === 'day' && session.day) {
      const c = ensureDay(session.day);
      if (session.day === 15) c.finalDone = true;
      c.lastCompletedAt = new Date().toISOString();
      saveState();
    }
  }
  // Mark a day final only when the completion screen is actually reached.
  const originalRenderSession = renderSession;
  renderSession = function () {
    originalRenderSession();
    if (session && session.phase === 'complete') { completeSessionBookkeeping(); }
  };

  document.addEventListener('click', e => {
    const tab = e.target.closest('[data-tab]');
    if (tab) { view = tab.dataset.tab; render(); return; }
    const day = e.target.closest('[data-day]');
    if (day) { state.selectedDay = Number(day.dataset.day); saveState(); view = 'home'; render(); return; }
    const action = e.target.closest('[data-action]');
    if (!action) return;
    if (action.dataset.action === 'start-day') startDay(selectedDay());
    else if (action.dataset.action === 'start-review') startReview();
    else if (action.dataset.action === 'reset') {
      if (window.confirm('确定清除这台设备上的复习进度并重新开始 15 天计划吗？')) { localStorage.removeItem(STORAGE_KEY); state = null; view = 'home'; render(); }
    }
  });

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    const swPath = document.body.classList.contains('ipad') ? '../sw.js' : './sw.js';
    window.addEventListener('load', () => navigator.serviceWorker.register(swPath).catch(() => {}));
  }
  startApp();
})();
