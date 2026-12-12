// The UI kit demo page (/design; public/portal-design.html): the sidebar from YondrShell.mount, avatars from YondrAvatar,
// a theme switch, tabs and the side panel. Fictional people only; the signed-in person's own avatar uses their address.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const me = ($('[data-user-email]').textContent || '').trim() || 'you@overyondr.com';

  // Icons for buttons in the static markup.
  for (const el of document.querySelectorAll('[data-y-shell-icon]')) el.insertAdjacentHTML('afterbegin', YondrShell.icon(el.dataset.yShellIcon));

  // Avatars for the rows: data-people="email:Name,email".
  for (const el of document.querySelectorAll('[data-people]'))
    el.innerHTML = el.dataset.people.split(',').map((p) => { const [email, name] = p.split(':'); return YondrAvatar.html(email, { name, size: 'sm' }); }).join('');
  const mine = $('[data-me]');
  if (mine) mine.dataset.yAv = me;

  const shell = YondrShell.mount({
    tool: 'UI kit', home: '/design', user: me,
    logo: { light: '/brand/yondr-dark-green.svg', dark: '/brand/yondr-off-white.svg' },
    search: { label: 'Search', kbd: '/', onClick: () => $('.demo-search input').focus() },
    action: { label: 'New request', icon: 'plus', onClick: () => {} },
    groups: [
      { items: [
        { id: 'home', label: 'Home', icon: 'home', href: '/design' },
        { id: 'mine', label: 'My requests', icon: 'inbox', href: '#h-card' },
        { id: 'approvals', label: 'Approvals', icon: 'approve', href: '#h-chip', count: 2, countLabel: '2 to approve' },
      ] },
      { label: 'Marketing team', items: [
        { id: 'queue', label: 'Work queue', icon: 'queue', href: '#h-tabs', count: 4, countLabel: '4 new' },
        { id: 'people', label: 'People & routing', icon: 'route', href: '#h-input' },
      ] },
      { label: 'Projects', items: [
        { id: 'p1', label: 'Pouch 3', color: 'moss', href: '#h-card' },
        { id: 'p2', label: 'Spring campaign', color: 'sage', href: '#h-card' },
        { id: 'p3', label: 'Trade show', color: 'lichen', href: '#h-card' },
      ] },
    ],
    foot: [{ id: 'all', label: 'All portals', icon: 'grid', href: 'https://overyondrdev.com/' }],
    me: { email: me, name: '', role: 'Signed in' },
    active: 'home',
  });
  window.yondrShell = shell;
  YondrAvatar.paint();
  YondrAvatar.load();

  // Theme: system, light or dark (data-theme on <html>), remembered for this browser.
  const setTheme = (t) => {
    if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme;
    for (const b of document.querySelectorAll('[data-theme-set]')) b.setAttribute('aria-pressed', String(b.dataset.themeSet === t));
    try { localStorage.setItem('yondr-ui.demo-theme', t); } catch {}
  };
  let saved = 'system';
  try { saved = localStorage.getItem('yondr-ui.demo-theme') || 'system'; } catch {}
  const q = new URLSearchParams(location.search).get('theme');
  setTheme(q || saved);
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-theme-set]');
    if (t) setTheme(t.dataset.themeSet);
    const seg = e.target.closest('.y-seg[aria-label=View] > button');
    if (seg) for (const b of seg.parentElement.children) b.setAttribute('aria-pressed', String(b === seg));
  });

  // Tabs: click and arrow keys; only the selected tab is in the tab order.
  const tabs = [...document.querySelectorAll('[role=tab]')];
  const pick = (t) => {
    for (const x of tabs) { const on = x === t; x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1; }
    $('#tp').setAttribute('aria-labelledby', t.id);
    t.focus();
  };
  for (const t of tabs) {
    t.addEventListener('click', () => pick(t));
    t.addEventListener('keydown', (e) => {
      const i = tabs.indexOf(t);
      if (e.key === 'ArrowRight') pick(tabs[(i + 1) % tabs.length]);
      if (e.key === 'ArrowLeft') pick(tabs[(i - 1 + tabs.length) % tabs.length]);
    });
  }

  // Side panel.
  const panel = $('#panel'), scrim = $('#panel-scrim'), opener = $('#open-panel');
  const close = () => { panel.hidden = scrim.hidden = true; $('.y-shell').inert = false; opener.focus(); };
  opener.addEventListener('click', () => { panel.hidden = scrim.hidden = false; $('.y-shell').inert = true; $('#close-panel').focus(); });
  for (const b of [$('#close-panel'), $('#cancel-panel'), scrim]) b.addEventListener('click', close);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) close(); });
})();
