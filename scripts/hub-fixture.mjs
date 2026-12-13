// Fictional hub answers for the Yondr home (/home-next), shaped exactly like src/worker/hub.js returns them, for the
// layout check (scripts/check-portal-layout.mjs) and the home check (scripts/check-home.mjs). Nobody real: the people
// are the platform's fictional cast. Dates are relative to today so "due today" and the week always make sense.
//   fixture('busy')      a marketing person with things in every portal (the approved mockup's content)
//   fixture('requester') someone who only asks for work: Requests and the Asset Library
//   fixture('clear')     nothing needs you
const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const ago = (h) => new Date(Date.now() - h * 3600e3).toISOString();

const APPS = [
  { id: 'requests', label: 'Requests', url: 'https://requests.overyondrdev.com/', icon: 'requests', group: 'apps' },
  { id: 'tasks', label: 'Tasks', url: 'https://tasks.overyondrdev.com/', icon: 'tasks', group: 'apps' },
  { id: 'assets', label: 'Asset Library', url: 'https://assets.overyondrdev.com/', icon: 'library', group: 'apps' },
  { id: 'ads', label: 'Ad Library', url: 'https://ads.overyondrdev.com/', icon: 'ads', group: 'apps' },
  { id: 'website', label: 'Website review', url: '/website', icon: 'website', group: 'apps' },
  { id: 'feedback', label: 'Feedback', url: 'https://feedback.overyondrdev.com/admin', icon: 'feedback', group: 'apps' },
  { id: 'schedule', label: 'Brand Schedule', url: 'https://schedule.overyondrdev.com/', icon: 'schedule', group: 'more' },
  { id: 'cards', label: 'Christmas cards', url: 'https://cards.overyondrdev.com/', icon: 'cards', group: 'more' },
  { id: 'status', label: 'Platform status', url: 'https://ops.overyondrdev.com/status', icon: 'status', group: 'more' },
];
const app = (id, count = 0, role = 'member') => ({ ...APPS.find((a) => a.id === id), role, count, countLabel: count ? `${count} need${count === 1 ? 's' : ''} you` : '', unavailable: false });

function item(portal, source, x) {
  return { key: `${portal}:${x.id}`, portal, source, kind: 'item', label: '', stage: 'off', action: 'Open', at: ago(30), due: null, from: null, late: false, you: true, ...x };
}
const week = (titles) => [0, 1, 2, 3, 4, 5, 6].map((i) => ({ date: day(i), items: (titles[i] || []).map((t, k) => item('tasks', 'Tasks', { id: `w${i}${k}`, title: t, url: `https://tasks.overyondrdev.com/t/w${i}${k}`, stage: 'tasks', label: 'Pouch 3', due: day(i), you: false })) }));

export function fixture(kind = 'busy') {
  const today = day(0);
  if (kind === 'requester') {
    const needs = [item('requests', 'Requests', { id: 'MR-1042', kind: 'round', title: 'Open house one-pager', url: 'https://requests.overyondrdev.com/requests/MR-1042', stage: 'review', label: 'Ready for your review', action: 'Review' })];
    return {
      me: { email: 'sam.requester@overyondr.com', name: 'Sam Requester', first: 'Sam', title: 'Account executive', photo: null, simple: true, needs_you: 1, partial: [],
        apps: [app('requests', 1, 'requester'), app('assets', 0, 'viewer'), app('website'), app('cards'), app('status')],
        roles: { requests: 'requester', tasks: null, assets: 'viewer', ads: 'viewer', feedback: null, schedule: null }, status: { all_up: true, incidents: [], updated_at: ago(0.1) } },
      inbox: { today, needs_you: needs, total: 3, partial: [], week: [], pulse: null, upcoming: { source: 'list', items: [] },
        flow: { off: [], stages: [
          { id: 'request', you: 0, items: [item('requests', 'Requests', { id: 'MR-1050', title: 'Customer story video', url: 'https://requests.overyondrdev.com/requests/MR-1050', stage: 'request', label: 'Queued', you: false })] },
          { id: 'approval', you: 0, items: [item('requests', 'Requests', { id: 'MR-1051', title: 'Trade show banner', url: 'https://requests.overyondrdev.com/requests/MR-1051', stage: 'approval', label: 'Awaiting approval', you: false })] },
          { id: 'tasks', you: 0, items: [] },
          { id: 'review', you: 1, items: needs },
          { id: 'library', you: 0, items: [] },
        ] } },
    };
  }
  const needs = kind === 'clear' ? [] : [
    item('requests', 'Requests', { id: 'MR-1038', kind: 'approval', title: 'Spring webinar slides', url: 'https://requests.overyondrdev.com/requests/MR-1038', stage: 'approval', label: 'Needed before Thursday’s rehearsal · 18 slides', action: 'Approve', from: 'jo.patel@overyondr.com', from_name: 'Jo Patel', at: ago(2) }),
    item('tasks', 'Tasks', { id: 't-copy', kind: 'task_due', title: 'Write the email copy', url: 'https://tasks.overyondrdev.com/t/t-copy', stage: 'tasks', label: 'Pouch 3', due: today }),
    item('assets', 'Asset Library', { id: 'a-flyer', kind: 'asset_review', title: 'Education flyer v3', url: 'https://assets.overyondrdev.com/a/a-flyer/education-flyer-v3', stage: 'review', label: '3 comments', action: 'Review', from: 'dana.designer@overyondr.com', from_name: 'Dana Designer' }),
    item('ads', 'Ad Library', { id: 'q1-ent', kind: 'ads_review', title: 'Q1 Entertainment ads', url: 'https://ads.overyondrdev.com/c/q1-ent/ads', stage: 'review', label: '6 ads to review', action: 'Review' }),
    item('feedback', 'Feedback', { id: 'feedback-88', kind: 'feedback_assigned', title: 'Pricing page spacing', url: 'https://feedback.overyondrdev.com/admin#inbox', stage: 'off', label: 'Feedback · Pricing' }),
  ];
  const moving = (portal, source, x) => item(portal, source, { you: false, ...x });
  const stages = kind === 'clear'
    ? [{ id: 'request', you: 0, items: [] }, { id: 'approval', you: 0, items: [] }, { id: 'tasks', you: 0, items: [] }, { id: 'review', you: 0, items: [] },
      { id: 'library', you: 0, items: [moving('assets', 'Asset Library', { id: 'a-bts', title: 'Back-to-school post', url: 'https://assets.overyondrdev.com/a/a-bts/post', stage: 'library', label: 'Published Fri' })] }]
    : [
      { id: 'request', you: 0, items: [moving('requests', 'Requests', { id: 'MR-1050', title: 'Customer story video', url: 'https://requests.overyondrdev.com/requests/MR-1050', stage: 'request', label: 'Queued', due: day(30) }),
        moving('requests', 'Requests', { id: 'MR-1042', title: 'Open house one-pager', url: 'https://requests.overyondrdev.com/requests/MR-1042', stage: 'request', label: 'Round 1 ready' })] },
      { id: 'approval', you: 1, items: [needs[0]] },
      { id: 'tasks', you: 1, items: [needs[1], moving('tasks', 'Tasks', { id: 't-crops', title: 'Hero visual crops', url: 'https://tasks.overyondrdev.com/t/t-crops', stage: 'tasks', label: 'Dana Designer', due: day(2) })] },
      { id: 'review', you: 2, items: [needs[2], needs[3]] },
      { id: 'library', you: 0, items: [moving('assets', 'Asset Library', { id: 'a-bts', title: 'Back-to-school post', url: 'https://assets.overyondrdev.com/a/a-bts/post', stage: 'library', label: 'Published Fri' }),
        moving('assets', 'Asset Library', { id: 'a-deck', title: 'Venue partner deck', url: 'https://assets.overyondrdev.com/a/a-deck/deck', stage: 'library', label: 'Published Thu' })] },
    ];
  const busy = kind !== 'clear';
  return {
    me: { email: 'sam.rivera@overyondr.com', name: 'Sam Rivera', first: 'Sam', title: 'Marketing', photo: null, simple: false, needs_you: needs.length, partial: [],
      apps: [app('requests', busy ? 1 : 0, 'marketing'), app('tasks', busy ? 1 : 0), app('assets', busy ? 1 : 0, 'admin'), app('ads', busy ? 1 : 0, 'editor'), app('website'),
        app('feedback', busy ? 1 : 0, 'admin'), app('schedule', 0, 'viewer'), app('cards'), app('status')],
      roles: { requests: 'marketing', tasks: 'member', assets: 'admin', ads: 'editor', feedback: 'admin', schedule: 'viewer' }, status: { all_up: true, incidents: [], updated_at: ago(0.1) } },
    inbox: { today, needs_you: needs, total: busy ? 10 : 1, partial: [],
      week: week(busy ? [['Email copy', 'Brief review'], ['Sales training'], ['Booth sign-off', 'Hero crops', 'Banner sizes'], ['Rehearsal'], ['Banner']] : []),
      upcoming: { source: 'schedule', items: [{ title: 'Website V1.5 live', date: day(9), end: null, url: 'https://schedule.overyondrdev.com/' }, { title: 'Spring campaign kickoff', date: day(23), end: day(25), url: 'https://schedule.overyondrdev.com/' }] },
      pulse: null, flow: { stages, off: busy ? [needs[4]] : [] } },
  };
}

export const SEARCH = {
  q: 'as',
  groups: [
    { id: 'requests', label: 'Requests', results: [{ type: 'request', id: 'MR-1031', title: 'ASCD booth deck', subtitle: 'MR-1031 · In progress', url: 'https://requests.overyondrdev.com/requests/MR-1031' }] },
    { id: 'tasks', label: 'Tasks', results: [{ type: 'project', id: 'p-ascd', title: 'ASCD 2027', subtitle: 'Project', url: 'https://tasks.overyondrdev.com/p/p-ascd/board' }] },
    { id: 'assets', label: 'Asset Library', results: [{ type: 'asset', id: 'a-ascd', title: 'ASCD banner', subtitle: 'Photo', url: 'https://assets.overyondrdev.com/a/a-ascd/ascd-banner' }] },
    { id: 'people', label: 'People', results: [{ type: 'person', id: 'dana.designer@overyondr.com', title: 'Dana Designer', subtitle: 'Designer · Marketing', url: 'mailto:dana.designer@overyondr.com', email: 'dana.designer@overyondr.com' }] },
  ],
  partial: [],
};

/** A Playwright route handler for https://overyondrdev.com/api/hub/* answering from a fixture. */
export function hubRoute(kind = 'busy') {
  const f = fixture(kind);
  return (route) => {
    const p = new URL(route.request().url()).pathname;
    const body = p === '/api/hub/me' ? f.me : p === '/api/hub/inbox' ? f.inbox : p === '/api/hub/search' ? SEARCH : null;
    return body ? route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) }) : route.fulfill({ status: 404, body: '{}' });
  };
}
