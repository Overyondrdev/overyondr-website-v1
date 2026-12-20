// The Yondr home, "One thing at a time" (src/pages/portal.astro; handbook 13 "The Yondr home").
// Renders everything from the hub: GET /api/hub/me and /api/hub/inbox (src/worker/hub.js), with your time zone.
//
// - The sidebar is the app switcher (UI kit yondr-shell.js, rendered with YondrShell.mount, then each app's tile from the
//   portal icon map yondr-icons.js). Counts per app; only the apps you can use; a requester sees a simpler set.
// - The next thing to do, one card at a time: "Do it" opens it where it lives; "Later" moves it to the back for today
//   (remembered in this browser only).
// - "See everything you have going on": a bottom sheet (role=dialog, aria-modal; focus stays inside; Escape, ×, the
//   scrim or a drag down past a third closes it; the page behind is inert; 250 ms up, 200 ms down, a fade under reduced
//   motion; full height on phones with the stages as a list).
// - Search everything: Cmd/Ctrl+K (or "/"), across the portals and people (GET /api/hub/search).
// No inline styles; every value from the hub is escaped (YondrShell.esc) and links are limited to safe ones.
(function () {
  'use strict';
  const S = window.YondrShell;
  const I = window.YondrIcons;
  if (!S || !I) return;
  const esc = S.esc;
  const safe = (u) => S.safeHref(u) || '#';
  const $ = (sel, root) => (root || document).querySelector(sel);
  const doc = document;
  const html = doc.documentElement;
  const TZ = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; } })();
  const MAC = /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent || '');
  const REDUCED = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const PORTAL_ICON = { requests: 'requests', tasks: 'tasks', assets: 'library', ads: 'ads', feedback: 'feedback', schedule: 'schedule', website: 'website', cards: 'cards', status: 'status' };
  const STAGE = {
    request: { label: 'Request', icon: 'inbox' }, approval: { label: 'Approval', icon: 'approve' }, tasks: { label: 'Tasks', icon: 'checkc' },
    review: { label: 'Review', icon: 'eye' }, library: { label: 'Library', icon: 'image' },
  };
  // Before the hub answers (or if it can't): the apps everyone has.
  const DEFAULT_APPS = [
    { id: 'requests', label: 'Requests', url: 'https://requests.overyondrdev.com/', icon: 'requests', group: 'apps' },
    { id: 'assets', label: 'Asset Library', url: 'https://assets.overyondrdev.com/', icon: 'library', group: 'apps' },
    { id: 'website', label: 'Website review', url: '/website', icon: 'website', group: 'apps' },
    { id: 'builder', label: 'Deck Builder', url: 'https://builder.overyondrdev.com/', icon: 'builder', group: 'apps' },
    { id: 'cards', label: 'Christmas cards', url: 'https://cards.overyondrdev.com/', icon: 'cards', group: 'more' },
    { id: 'status', label: 'Platform status', url: 'https://ops.overyondrdev.com/status', icon: 'status', group: 'more' },
  ];

  const state = { me: null, inbox: null, shell: null, failed: false, tour: null };

  // ---------------------------------------------------------------- the tour (yondr-tour.js; handbook 13 "Tours")
  // Shown once on a first visit, tracked by login (D1 yondr-home via /api/tour); "Tour" in the sidebar replays it.
  // A new step: add it with since: TOUR_VERSION + 1 and bump TOUR_VERSION (major: false keeps it out of the full tour).
  const TOUR_VERSION = 1;
  const TOUR_STEPS = [
    { id: 'next', target: '[data-hn-next]', title: 'Your next thing', body: 'Each day we pick the one thing that needs you most. Start here.', since: 1 },
    { id: 'do-later', target: '[data-hn-do], [data-hn-next]', title: 'Do it, or Later', body: 'Do it opens it where it lives. Later moves it to the back for today.', since: 1 },
    { id: 'everything', target: '[data-hn-open]', title: 'See everything', body: 'Everything you have going on, across every portal, in one list.', since: 1 },
    { id: 'search', target: '.hn-top [data-hn-search], .y-mbar-end [data-hn-search]', title: 'Search everything', body: `Press ${MAC ? '⌘K' : 'Ctrl K'} to find requests, tasks, assets, ads and people.`, since: 1 },
    { id: 'apps', target: '#y-sidebar .y-sb-nav, .y-mbar-menu', title: 'Every app, one click', body: 'The sidebar takes you to each portal. A number means something is waiting.', since: 1 },
  ];
  function startTour() {
    if (!state.tour) return;
    if (state.shell) state.shell.closeDrawer();
    state.tour.start();
  }

  // ---------------------------------------------------------------- small helpers
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
  const dayName = (iso, len = 'short') => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: len, timeZone: 'UTC' });
  const shortDate = (iso) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  function dueWords(x, today) {
    if (!x.due) return '';
    if (x.due < today) return `<span class="is-late">overdue</span>`;
    if (x.due === today) return `<span class="is-late">due today</span>`;
    const days = Math.round((Date.parse(x.due) - Date.parse(today)) / 864e5);
    return days < 7 ? `due ${dayName(x.due)}` : `due ${shortDate(x.due)}`;
  }
  function ago(iso) {
    const t = Date.parse(iso || '');
    if (!t) return '';
    const m = Math.max(0, Math.round((Date.now() - t) / 60000));
    if (m < 60) return m <= 1 ? 'just now' : `${m}m`;
    const h = Math.round(m / 60);
    if (h < 24) return `${h}h`;
    const d = Math.round(h / 24);
    return d < 7 ? `${d}d` : shortDate(new Date(t).toISOString().slice(0, 10));
  }
  /** "Approve Spring webinar slides": the action word in front, except where the title already is the instruction. */
  function nextTitle(x) {
    const verb = ['Approve', 'Review', 'Answer', 'Check', 'Decide', 'Reply'].includes(x.action) ? x.action : '';
    if (!verb || x.portal === 'tasks') return x.title;
    if (x.kind === 'question') return `Answer the question on ${x.title}`;
    if (x.kind === 'mention') return `Reply on ${x.title}`;
    if (x.kind === 'decision') return `Decide on ${x.title}`;
    if (x.kind === 'release_check') return `Check the media release for ${x.title}`;
    return `${verb} ${x.title}`;
  }
  function getJSON(path) {
    return fetch(path, { credentials: 'same-origin', headers: { accept: 'application/json' } }).then((r) => {
      if (r.status === 401) { location.reload(); throw new Error('signed out'); }
      if (!r.ok) throw new Error('status ' + r.status);
      return r.json();
    });
  }

  // "Later": moved to the back for today, in this browser only (a per-viewer convenience; any failure is ignored).
  const laterKey = () => 'yondr-home.later.' + S.personKey(state.me ? state.me.email : '');
  function readLater(today) {
    try { const v = JSON.parse(localStorage.getItem(laterKey()) || '{}'); return v.day === today ? v.keys || [] : []; } catch { return []; }
  }
  function saveLater(today, keys) { try { localStorage.setItem(laterKey(), JSON.stringify({ day: today, keys: keys.slice(-200) })); } catch { /* not remembered */ } }

  // ---------------------------------------------------------------- the sidebar (the app switcher)
  function renderSidebar() {
    const me = state.me;
    const apps = (me && me.apps) || DEFAULT_APPS;
    const item = (a) => {
      const down = a.id === 'status' && me && me.status && !me.status.all_up;
      const n = down ? me.status.incidents.length || 1 : a.count || 0;
      return { id: a.id, label: a.label, href: a.url, count: n || '', countLabel: down ? 'something isn’t right' : a.countLabel || '' };
    };
    const cfg = {
      tool: 'Home', home: '/', navLabel: 'Yondr apps', portalHome: 'https://overyondrdev.com/',
      logo: { light: '/brand/yondr-dark-green.svg' },
      groups: [
        { items: [{ id: 'home', label: 'Home', href: '/' }] },
        { label: 'Apps', items: apps.filter((a) => a.group === 'apps').map(item) },
        { label: 'More', items: apps.filter((a) => a.group !== 'apps').map(item) },
      ],
      foot: [{ id: 'tour', label: 'Tour', icon: 'help', onClick: startTour }],
      me: me ? { email: me.email, name: me.name, role: me.title || (me.simple ? '' : 'Marketing') } : null,
      active: 'home', user: me ? me.email : '',
    };
    if (state.shell) state.shell.destroy();
    state.shell = S.mount(cfg);
    const sb = state.shell.sidebar;
    for (const a of [{ id: 'home', icon: 'home' }, ...apps]) {
      const el = sb.querySelector(`[data-y-id="${a.id}"]`);
      if (!el) continue;
      el.insertAdjacentHTML('afterbegin', I.tile(a.icon || PORTAL_ICON[a.id] || 'home', { size: 'xs' }));
      if (a.id === 'status' && me && me.status && !me.status.all_up) el.classList.add('is-down');
    }
    // Phones: a search button in the menu bar (the kit's .y-mbar-end).
    const end = $('.y-mbar-end');
    if (end && !end.querySelector('[data-hn-search]'))
      end.insertAdjacentHTML('beforeend', `<button type="button" class="y-btn y-btn--icon y-btn--sm" data-hn-search aria-label="Search everything" aria-haspopup="dialog" aria-controls="hn-find">${S.icon('search', 'y-i--sm')}</button>`);
    if (window.YondrAvatar) { window.YondrAvatar.paint(doc); window.YondrAvatar.load().catch(() => {}); }
  }

  // ---------------------------------------------------------------- greeting, next card, strip
  function renderGreeting() {
    const h = new Date().getHours();
    const part = h >= 5 && h < 12 ? 'morning' : h >= 12 && h < 18 ? 'afternoon' : 'evening';
    $('[data-hn-hello]').textContent = `Good ${part}`;
    $('[data-hn-sun]').innerHTML = S.icon(part === 'evening' ? 'moon' : 'sun');
    const me = state.me;
    if (!me) return;
    $('[data-hn-first]').textContent = me.first ? `, ${me.first}` : '';
    const av = $('[data-hn-av]');
    av.setAttribute('data-y-av', me.email);
    av.setAttribute('data-y-name', me.name || '');
    if (window.YondrAvatar) window.YondrAvatar.paint(av.parentNode);
  }

  function queue() {
    const ib = state.inbox;
    if (!ib) return [];
    const later = new Set(readLater(ib.today));
    const now = ib.needs_you.filter((x) => !later.has(x.key));
    return now.concat(ib.needs_you.filter((x) => later.has(x.key)));
  }

  function renderNext(focusIt) {
    const wrap = $('[data-hn-next]');
    const lead = $('[data-hn-lead]');
    const ib = state.inbox;
    if (state.failed && !ib) {
      lead.innerHTML = 'We couldn’t load your day just now. <span class="y-muted">Your apps are on the left.</span>';
      wrap.innerHTML = `<div class="hn-done"><span class="hn-ring">${S.icon('sparkle')}</span><div><h2>Let’s try that again</h2><p>The other portals didn’t answer in time.</p>
        <p><button type="button" class="y-btn y-btn--sm" data-hn-retry>Try again</button></p></div></div>`;
      return;
    }
    if (!ib) return;
    const q = queue();
    const first = state.me && state.me.first ? `, ${esc(state.me.first)}` : '';
    if (!q.length) {
      lead.innerHTML = 'You’re all caught up. <span class="y-muted">Off you go.</span>';
      wrap.innerHTML = `<div class="hn-done"><span class="hn-ring">${S.icon('check')}</span><div><h2>You’re all caught up${first}.</h2>
        <p>Off you go. We’ll keep the rest quiet until it needs you.</p></div></div>${partialNote()}`;
      return;
    }
    lead.innerHTML = `You’ve got ${plural(q.length, 'thing')} today. <span class="y-muted">Let’s start with the one that matters most.</span>`;
    const x = q[0];
    const then = q[1];
    const from = x.from_name ? ` · from ${esc(x.from_name)}` : '';
    const meta = [esc(x.label), dueWords(x, ib.today), !x.due && x.at ? esc(ago(x.at)) : ''].filter(Boolean).join(' · ');
    wrap.innerHTML = `<article class="hn-next${q.length > 1 ? ' is-stacked' : ''}${focusIt ? ' is-in' : ''}" aria-labelledby="hn-next-t">
      <p class="hn-eb"><span class="hn-cn is-fill" aria-hidden="true">1</span><span>Next · 1 of ${q.length}</span>
        <span class="hn-src">${I.tile(PORTAL_ICON[x.portal] || 'home', { size: 'xs' })}<span>${esc(x.source)}${from}</span></span></p>
      <h2 id="hn-next-t">${esc(nextTitle(x))}</h2>
      <p class="hn-meta">${meta}</p>
      <div class="hn-acts">
        <a class="y-btn y-btn--primary" href="${esc(safe(x.url))}" data-hn-do aria-describedby="hn-next-t">Do it</a>
        ${q.length > 1 ? '<button type="button" class="y-btn" data-hn-later aria-describedby="hn-next-t">Later</button>' : ''}
        ${then ? `<span class="hn-then"><span class="hn-cn" aria-hidden="true">2</span><span>Then: ${esc(nextTitle(then))}</span></span>` : ''}
      </div></article>${partialNote()}`;
    if (focusIt) { const b = $('[data-hn-do]', wrap); if (b) b.focus(); }
  }
  function partialNote() {
    const ib = state.inbox;
    if (!ib || !ib.partial || !ib.partial.length || !state.me) return '';
    const names = ib.partial.map((id) => (state.me.apps.find((a) => a.id === id) || { label: id }).label);
    return `<p class="hn-note">${esc(names.join(', '))} didn’t answer in time, so ${ib.partial.length === 1 ? 'it isn’t' : 'they aren’t'} included. Reload to try again.</p>`;
  }

  function quickActions(inSheet) {
    const me = state.me || {};
    const roles = me.roles || {};
    const list = [{ label: '＋ New request', href: 'https://requests.overyondrdev.com/new', main: true }];
    if (roles.tasks) list.push({ label: 'New task', href: 'https://tasks.overyondrdev.com/my' });
    if (inSheet && roles.assets && roles.assets !== 'viewer') list.push({ label: 'Upload asset', href: 'https://assets.overyondrdev.com/upload' });
    list.push({ label: 'Find an asset', href: 'https://assets.overyondrdev.com/' });
    return list.map((a) => `<a href="${esc(safe(a.href))}"${a.main ? ' class="is-main"' : ''}>${esc(a.label)}</a>`).join('');
  }
  function workdays(week) {
    return (week || []).filter((d) => { const w = new Date(d.date + 'T12:00:00Z').getUTCDay(); return w >= 1 && w <= 5; }).slice(0, 5);
  }
  function renderStrip() {
    const ib = state.inbox;
    $('[data-hn-qa]').innerHTML = quickActions(false);
    const total = $('[data-hn-total]');
    if (ib) { total.textContent = String(ib.total); total.hidden = !ib.total; }
    const box = $('[data-hn-week]');
    const days = ib && workdays(ib.week);
    if (!days || !days.length) { box.hidden = true; return; }
    box.hidden = false;
    const n = days.reduce((t, d) => t + d.items.length, 0);
    $('[data-hn-wkmini]').textContent = `This week · ${plural(n, 'task')}`;
    $('[data-hn-days]').innerHTML = days.map((d) => `<li class="${d.date === ib.today ? 'is-today' : ''}" aria-label="${esc(dayName(d.date, 'long'))}: ${esc(plural(d.items.length, 'task'))}">
      <small aria-hidden="true">${esc(dayName(d.date))}</small><span aria-hidden="true">${d.items.length}</span></li>`).join('');
  }

  // ---------------------------------------------------------------- the sheet's content
  function itemHTML(x, today) {
    const sub = [x.portal === 'tasks' || x.portal === 'requests' ? '' : esc(x.source), esc(x.label), dueWords(x, today), x.you && x.from_name ? `from ${esc(x.from_name)}` : '']
      .filter(Boolean).join(' · ');
    if (!x.you) return `<li><a class="hn-it" href="${esc(safe(x.url))}">${esc(x.title)}<small>${sub}</small></a></li>`;
    const primary = ['Approve', 'Decide', 'Check'].includes(x.action);
    return `<li><div class="hn-it is-you">${esc(x.title)}<small>${sub}</small><div class="hn-row"><span class="hn-tag">Needs you</span>
      <a class="y-btn${primary ? ' y-btn--primary' : ''}" href="${esc(safe(x.url))}" aria-label="${esc(x.action)}: ${esc(x.title)}">${esc(x.action)}</a></div></div></li>`;
  }
  function renderSheet() {
    const ib = state.inbox;
    const body = $('[data-hn-sheet-body]');
    const sub = $('[data-hn-sheet-sub]');
    if (!ib) { sub.textContent = 'Loading…'; body.innerHTML = ''; return; }
    sub.textContent = `${ib.needs_you.length} need${ib.needs_you.length === 1 ? 's' : ''} you · ${ib.total} in all`;
    const stages = ib.flow.stages.map((s) => {
      const meta = STAGE[s.id];
      const small = s.you ? `${s.you} need${s.you === 1 ? 's' : ''} you` : s.id === 'library' && s.items.length ? 'Delivered' : plural(s.items.length, 'item');
      return `<li class="hn-st"><div class="hn-node${s.you ? ' is-on' : ''}"><span class="hn-dot" aria-hidden="true">${S.icon(meta.icon, 'y-i--sm')}</span>
        <h3>${meta.label}</h3><small>${esc(small)}</small></div>
        ${s.items.length ? `<ul class="hn-items">${s.items.map((x) => itemHTML(x, ib.today)).join('')}</ul>` : '<p class="hn-empty">Nothing here</p>'}</li>`;
    }).join('');
    const off = ib.flow.off.length
      ? `<div class="hn-off"><span>Off the path</span>${ib.flow.off.map((x) => `<span class="hn-it${x.you ? ' is-you' : ''}">${esc(x.title)} · ${esc(x.source)}
          <a class="y-btn" href="${esc(safe(x.url))}" aria-label="${esc(x.action)}: ${esc(x.title)}">${esc(x.action)}</a></span>`).join('')}
          <span class="hn-legend" aria-hidden="true"><span><i class="is-you"></i>Needs you</span><span><i class="is-moving"></i>Moving</span></span></div>`
      : `<div class="hn-off"><span class="hn-legend" aria-hidden="true"><span><i class="is-you"></i>Needs you</span><span><i class="is-moving"></i>Moving</span></span></div>`;
    const cards = [];
    const days = workdays(ib.week);
    if (days.length)
      cards.push(`<section class="hn-card is-week" aria-labelledby="hn-wk-h"><div class="hn-ch"><h3 id="hn-wk-h">This week</h3><a href="https://tasks.overyondrdev.com/my">Tasks</a></div>
        <ol class="hn-wk">${days.map((d) => `<li class="${d.date === ib.today ? 'is-today' : ''}"><small>${esc(dayName(d.date))}</small>${d.items[0] ? esc(d.items[0].title) + (d.items.length > 1 ? ` <span class="y-muted">+${d.items.length - 1}</span>` : '') : '<span class="y-muted">Clear</span>'}</li>`).join('')}</ol></section>`);
    cards.push(`<section class="hn-card" aria-labelledby="hn-start-h"><div class="hn-ch"><h3 id="hn-start-h">Start something</h3></div><div class="hn-qa2">${quickActions(true)}</div></section>`);
    if (ib.upcoming && ib.upcoming.items.length)
      cards.push(`<section class="hn-card" aria-labelledby="hn-up-h"><div class="hn-ch"><h3 id="hn-up-h">Upcoming</h3>${ib.upcoming.source === 'schedule' ? '<a href="https://schedule.overyondrdev.com/">Brand Schedule</a>' : ''}</div>
        <ul class="hn-list">${ib.upcoming.items.map((d) => `<li><time datetime="${esc(d.date)}">${esc(shortDate(d.date))}</time><span>${d.url ? `<a href="${esc(safe(d.url))}">${esc(d.title)}</a>` : esc(d.title)}${d.end && d.end !== d.date ? ` <span class="y-muted">to ${esc(shortDate(d.end))}</span>` : ''}</span></li>`).join('')}</ul></section>`);
    const news = whatsNew();
    if (news.length)
      cards.push(`<section class="hn-card" aria-labelledby="hn-new-h"><div class="hn-ch"><h3 id="hn-new-h">What’s new</h3></div>
        <ul class="hn-list">${news.slice(0, 3).map((n) => `<li><time datetime="${esc(n.date)}">${esc(shortDate(n.date))}</time><span>${n.url ? `<a href="${esc(safe(n.url))}">${esc(n.title)}</a>` : esc(n.title)}<p>${esc(n.text || '')}</p></span></li>`).join('')}</ul></section>`);
    body.innerHTML = `<section class="hn-flow" aria-label="Your work, from request to library"><ol class="hn-stages">${stages}</ol>${off}</section>
      <div class="hn-bot">${cards.join('')}</div>${partialNote()}`;
  }
  function whatsNew() {
    try { return JSON.parse(($('#hn-whats-new') || {}).textContent || '[]'); } catch { return []; }
  }

  // ---------------------------------------------------------------- the bottom sheet's behaviour
  const sheet = $('#hn-sheet');
  const scrim = $('[data-hn-scrim]');
  const opener = $('[data-hn-open]');
  const shellEl = $('#hn-shell');
  const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';
  let sheetOpen = false;
  let lastFocus = null;
  let closeTimer = 0;
  function openSheet() {
    if (sheetOpen) return;
    sheetOpen = true;
    clearTimeout(closeTimer);
    lastFocus = doc.activeElement;
    renderSheet();
    sheet.hidden = false;
    scrim.hidden = false;
    sheet.style.removeProperty('--hn-drag');
    shellEl.inert = true;
    opener.setAttribute('aria-expanded', 'true');
    html.classList.add('hn-sheet-open');
    void sheet.offsetHeight; // start the transition from the closed position
    sheet.classList.add('is-open');
    scrim.classList.add('is-open');
    $('#hn-sheet-t').focus();
  }
  function closeSheet() {
    if (!sheetOpen) return;
    sheetOpen = false;
    sheet.classList.remove('is-open', 'is-dragging');
    scrim.classList.remove('is-open');
    sheet.style.removeProperty('--hn-drag');
    shellEl.inert = false;
    opener.setAttribute('aria-expanded', 'false');
    html.classList.remove('hn-sheet-open');
    closeTimer = setTimeout(() => { if (!sheetOpen) { sheet.hidden = true; scrim.hidden = true; } }, REDUCED.matches ? 160 : 210);
    (lastFocus && doc.contains(lastFocus) ? lastFocus : opener).focus();
  }
  function trapIn(container, e) {
    const f = [...container.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null || el === doc.activeElement);
    if (!f.length) { e.preventDefault(); return; }
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (doc.activeElement === first || !container.contains(doc.activeElement) || doc.activeElement.id === 'hn-sheet-t')) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (doc.activeElement === last || !container.contains(doc.activeElement))) { e.preventDefault(); first.focus(); }
  }
  // Drag down to close (the handle or the header): past a third of the sheet's height, it closes; otherwise it springs back.
  let drag = null;
  function dragStart(e) {
    if (!sheetOpen || (e.button != null && e.button !== 0) || e.target.closest('button, a')) return;
    drag = { y: e.clientY, id: e.pointerId, h: sheet.getBoundingClientRect().height, dy: 0 };
    sheet.classList.add('is-dragging');
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* fine */ }
  }
  function dragMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    drag.dy = Math.max(0, e.clientY - drag.y);
    sheet.style.setProperty('--hn-drag', drag.dy + 'px');
  }
  function dragEnd(e) {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    const far = drag.dy > drag.h / 3;
    drag = null;
    sheet.classList.remove('is-dragging');
    if (far) closeSheet(); else sheet.style.removeProperty('--hn-drag');
  }
  for (const el of [$('[data-hn-grab]'), $('[data-hn-drag]')]) {
    el.addEventListener('pointerdown', dragStart);
    el.addEventListener('pointermove', dragMove);
    el.addEventListener('pointerup', dragEnd);
    el.addEventListener('pointercancel', dragEnd);
  }

  // ---------------------------------------------------------------- search everything
  const find = $('#hn-find');
  const findScrim = $('[data-hn-find-scrim]');
  const q = $('[data-hn-q]');
  const results = $('[data-hn-results]');
  const foot = $('[data-hn-find-foot]');
  let findOpen = false, findFocus = null, timer = 0, ctrl = null, active = -1, seq = 0;
  function openFind() {
    if (findOpen) return;
    if (sheetOpen) closeSheet();
    findOpen = true;
    findFocus = doc.activeElement;
    find.hidden = false;
    findScrim.hidden = false;
    shellEl.inert = true;
    q.value = '';
    results.innerHTML = '';
    foot.textContent = 'Type at least two letters. Results only include what you can open.';
    q.setAttribute('aria-expanded', 'false');
    q.focus();
  }
  function closeFind() {
    if (!findOpen) return;
    findOpen = false;
    find.hidden = true;
    findScrim.hidden = true;
    shellEl.inert = sheetOpen;
    if (ctrl) ctrl.abort();
    (findFocus && doc.contains(findFocus) ? findFocus : $('[data-hn-search]')).focus();
  }
  const options = () => [...results.querySelectorAll('[role=option]')];
  function setActive(i) {
    const opts = options();
    if (!opts.length) { active = -1; q.removeAttribute('aria-activedescendant'); return; }
    active = (i + opts.length) % opts.length;
    opts.forEach((o, k) => o.setAttribute('aria-selected', k === active ? 'true' : 'false'));
    q.setAttribute('aria-activedescendant', opts[active].id);
    opts[active].scrollIntoView({ block: 'nearest' });
  }
  function runSearch() {
    const text = q.value.trim();
    clearTimeout(timer);
    if (ctrl) ctrl.abort();
    if (text.length < 2) { results.innerHTML = ''; q.setAttribute('aria-expanded', 'false'); foot.textContent = 'Type at least two letters. Results only include what you can open.'; return; }
    timer = setTimeout(() => {
      const mine = ++seq;
      ctrl = new AbortController();
      foot.textContent = 'Searching…';
      fetch(`/api/hub/search?q=${encodeURIComponent(text)}`, { credentials: 'same-origin', signal: ctrl.signal, headers: { accept: 'application/json' } })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error('status ' + r.status))))
        .then((data) => {
          if (mine !== seq) return;
          let n = 0;
          results.innerHTML = data.groups.map((g) => `<div role="group" aria-labelledby="hn-g-${esc(g.id)}"><p class="hn-grp" id="hn-g-${esc(g.id)}">${esc(g.label)}</p>
            ${g.results.map((r) => `<a class="hn-opt" role="option" id="hn-o-${n++}" aria-selected="false" href="${esc(safe(r.url))}">${r.type === 'person'
              ? (window.YondrAvatar ? window.YondrAvatar.html(r.email, { name: r.title, size: 'sm' }) : '')
              : I.tile(PORTAL_ICON[g.id] || (g.id === 'pages' ? 'home' : 'home'), { size: 'sm' })}<span><b>${esc(r.title)}</b><small>${esc(r.subtitle)}</small></span></a>`).join('')}</div>`).join('');
          if (window.YondrAvatar) window.YondrAvatar.paint(results);
          const count = options().length;
          q.setAttribute('aria-expanded', count ? 'true' : 'false');
          foot.textContent = count ? `${plural(count, 'result')}. ↑ ↓ to move, Enter to open.` : `Nothing matches “${text}” in what you can open.`;
          if (data.partial && data.partial.length) foot.textContent += ` (${data.partial.length === 1 ? 'one portal' : data.partial.length + ' portals'} didn’t answer in time.)`;
          setActive(0);
        })
        .catch((e) => { if (e.name !== 'AbortError' && mine === seq) foot.textContent = 'Search didn’t answer. Try again in a moment.'; });
    }, 180);
  }
  q.addEventListener('input', runSearch);
  q.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
    else if (e.key === 'Enter') { const o = options()[active]; if (o) { e.preventDefault(); o.click(); } }
  });
  findScrim.addEventListener('click', closeFind);

  // ---------------------------------------------------------------- one listener for clicks and keys
  doc.addEventListener('click', (e) => {
    const t = e.target.closest ? e.target : null;
    if (!t) return;
    if (t.closest('[data-hn-open]')) { openSheet(); return; }
    if (t.closest('[data-hn-close]') || t === scrim) { closeSheet(); return; }
    if (t.closest('[data-hn-search]')) { openFind(); return; }
    if (t.closest('[data-hn-retry]')) { load(); return; }
    if (t.closest('[data-hn-later]')) {
      const x = queue()[0];
      if (!x) return;
      const keys = readLater(state.inbox.today).filter((k) => k !== x.key);
      keys.push(x.key);
      saveLater(state.inbox.today, keys);
      renderNext(true);
    }
  });
  doc.addEventListener('keydown', (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || '') || e.target.isContentEditable;
    if ((e.metaKey || e.ctrlKey) && !e.altKey && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); findOpen ? closeFind() : openFind(); return; }
    if (findOpen) {
      if (e.key === 'Escape') { e.preventDefault(); closeFind(); }
      else if (e.key === 'Tab') trapIn(find, e);
      return;
    }
    if (sheetOpen) {
      if (e.key === 'Escape') { e.preventDefault(); closeSheet(); }
      else if (e.key === 'Tab') trapIn(sheet, e);
      return;
    }
    if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); openFind(); }
  });

  // ---------------------------------------------------------------- load
  function load() {
    state.failed = false;
    const tz = encodeURIComponent(TZ);
    const me = getJSON(`/api/hub/me?tz=${tz}`).then((m) => { state.me = m; renderSidebar(); renderGreeting(); renderStrip(); renderNext(false); }).catch(() => {});
    const ib = getJSON(`/api/hub/inbox?tz=${tz}`).then((i) => { state.inbox = i; }).catch(() => { state.failed = true; });
    Promise.all([me, ib]).then(() => {
      renderNext(false); renderStrip(); if (sheetOpen) renderSheet();
      // The tour waits for the page to be drawn, and for the person (the progress is theirs).
      if (!state.tour && window.YondrTour && state.me) {
        state.tour = window.YondrTour.create({ id: 'home', version: TOUR_VERSION, steps: TOUR_STEPS, user: state.me.email, api: '/api/tour', headers: { 'X-Yondr-Home': '1' } });
        if (!sheetOpen && !findOpen) state.tour.auto();
      }
    });
  }
  doc.querySelectorAll('[data-hn-kbd]').forEach((k) => { k.textContent = MAC ? '⌘K' : 'Ctrl K'; });
  renderGreeting();
  renderSidebar();
  renderStrip();
  load();
})();
