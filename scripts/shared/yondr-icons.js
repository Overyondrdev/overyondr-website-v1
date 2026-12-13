// Yondr UI kit: the portal icons (one family for every tool; the owner's final OK pending, 13 Dec 2026; handbook 13
// "Portal icons"). A 24 px grid, 1.75 stroke, round caps and joins, and one solid "pin" dot in every glyph: the lock pin of
// the Yondr pouch, the family's signature. The Home glyph is a drawn abstraction of the pouch, not official brand art (no
// official pouch icon exists in the brand files).
//
//   YondrIcons.line('tasks', { size: 20 })   // <svg> in currentColor (inline glyph)
//   YondrIcons.tile('tasks', { size: 'sm' }) // <span class="y-ptile" data-p="tasks"><svg…></span> (the coloured tile)
//   YondrIcons.names                         // every icon name
//
// Tile colours live in yondr-icons.css (same folder): no inline styles (strict CSP). Paths live here, once.
// No dependencies; works as a classic <script> or an ES module import (it sets globalThis.YondrIcons either way).
// To swap an icon, change its path here (and its colours in yondr-icons.css): every page that uses the map follows.
// Source of truth: overyondr-website-v1/scripts/shared/yondr-icons.js. Keep copies identical.
(function (root) {
  'use strict';
  const ICONS = {
    home: { label: "Home", d: '<path d="M6 19.2V9.6a6 6 0 0 1 12 0v9.6a1.8 1.8 0 0 1-1.8 1.8H7.8A1.8 1.8 0 0 1 6 19.2Z"/><path d="M6 12c3.6 1 8.4 1 12 0"/><circle class="pin" cx="14.6" cy="8.4" r="1.6"/>' },
    requests: { label: "Requests", d: '<path d="M3.8 11.2 20.2 4.3l-4.6 15.4-4.1-6.1Z"/><path d="m11.5 13.6 8.7-9.3"/><circle class="pin" cx="7.4" cy="16.6" r="1.5"/>' },
    tasks: { label: "Tasks", d: '<path d="M8.6 5.2 16.9 3.6a1.8 1.8 0 0 1 2.1 1.4l1.7 8.6"/><rect x="4" y="7.2" width="12.8" height="13.3" rx="2.4"/><path d="m7.6 14.1 2.3 2.3 4-4.4"/><circle class="pin" cx="18.9" cy="7.4" r="1.4"/>' },
    library: { label: "Asset Library", d: '<path d="M8 4.2h10a2.2 2.2 0 0 1 2.2 2.2v10"/><rect x="3.8" y="7.8" width="12.8" height="12.4" rx="2.2"/><path d="m6.2 18 3.4-3.6 2.4 2.2 1.4-1.4 1.8 2"/><circle class="pin" cx="12.9" cy="11.6" r="1.55"/>' },
    ads: { label: "Ad Library", d: '<rect x="3.5" y="4.2" width="17" height="12" rx="2.2"/><path d="M8.5 16.2v4M15.5 16.2v4M6.5 20.2h11"/><path d="M10.6 7.9v4.6l3.8-2.3Z"/><circle class="pin" cx="17.2" cy="7.5" r="1.4"/>' },
    website: { label: "Website review", d: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.4"/><path d="M3.5 8.6h17"/><path d="M12 18s-3.3-2.7-3.3-5.2a3.3 3.3 0 0 1 6.6 0C15.3 15.3 12 18 12 18Z"/><circle class="pin" cx="12" cy="12.8" r="1.2"/>' },
    feedback: { label: "Feedback", d: '<path d="M5.3 4.8h13.4a2.3 2.3 0 0 1 2.3 2.3v7.6a2.3 2.3 0 0 1-2.3 2.3H11l-4.2 3.2v-3.2H5.3A2.3 2.3 0 0 1 3 14.7V7.1a2.3 2.3 0 0 1 2.3-2.3Z"/><circle class="pin" cx="12" cy="10.9" r="1.7"/>' },
    schedule: { label: "Brand Schedule", d: '<rect x="3.5" y="5" width="17" height="15" rx="2.4"/><path d="M8 3v3.6M16 3v3.6M3.5 9.4h17"/><path d="M10.2 13.4h6.3M9.8 16.8h4.6"/><circle class="pin" cx="7.3" cy="13.4" r="1.4"/>' },
    cards: { label: "Christmas cards", d: '<rect x="3.5" y="8" width="17" height="12" rx="2.2"/><path d="m3.9 9.2 8.1 5.6 8.1-5.6"/><path d="M15.6 7.6c-.1-2.3 1.1-3.8 3.6-4.1.2 2.4-1.2 3.9-3.6 4.1Z"/><circle class="pin" cx="13.2" cy="5.4" r="1.4"/>' },
    status: { label: "Platform status", d: '<circle cx="12" cy="12" r="8.6"/><path d="M5.8 12.6h2.4l1.6-3.4 2.6 6.6 1.6-3.2h2"/><circle class="pin" cx="17.6" cy="12.6" r="1.45"/>' },
    ops: { label: "Ops", d: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.6"/><path d="M6.6 13h2.2l1.5-3.2 2.4 6 1.5-2.8h1.6"/><circle class="pin" cx="17.2" cy="13" r="1.4"/>' },
  };
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const SIZES = new Set(['xs', 'sm', 'md', 'lg']);
  /** The glyph's markup, the pin solid. Unknown names draw nothing. Pure. */
  function paths(name) {
    const i = ICONS[name];
    return i ? i.d.replace(/class="pin"/g, 'class="pin" fill="currentColor" stroke="none"') : '';
  }
  /** An inline line icon (aria-hidden) in currentColor. Pure. */
  function line(name, opts) {
    const o = opts || {};
    const p = paths(name);
    if (!p) return '';
    const s = Number(o.size) > 0 ? Number(o.size) : 24;
    return `<svg class="y-pic${o.cls ? ' ' + esc(o.cls) : ''}" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${p}</svg>`;
  }
  /** The coloured tile (xs 24, sm 28, md 40, lg 52 px; colours from yondr-icons.css). Pure. */
  function tile(name, opts) {
    const o = opts || {};
    if (!ICONS[name]) return '';
    const size = SIZES.has(o.size) ? o.size : 'md';
    return `<span class="y-ptile y-ptile--${size}${o.cls ? ' ' + esc(o.cls) : ''}" data-p="${esc(name)}" aria-hidden="true">${line(name)}</span>`;
  }
  const label = (name) => (ICONS[name] ? ICONS[name].label : '');
  root.YondrIcons = { line, tile, label, paths, names: Object.keys(ICONS), ICONS };
})(typeof globalThis !== 'undefined' ? globalThis : this);
