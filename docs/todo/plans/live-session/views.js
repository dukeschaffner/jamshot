// These are alternative previews of the same session, not changes to a real stream.
const views = {
  live: {
    room: 'Live session', label: 'Live stream', icon: 'radio',
    guide: 'Follow the host. Open Up next to vote or try playing a submission as the host.',
  },
  ended: {
    room: 'Session recap', label: 'Last played', icon: 'clock',
    guide: 'Listen to the last selection or open Played on stream to explore earlier picks.',
  },
  session: {
    room: 'Loop session', label: 'Featured', icon: 'layers',
    guide: 'Start with the featured mix or explore contributions from across the session.',
  },
};
let view = 'live';
const isLive = () => view === 'live';
const selection = () => view === 'session' ? 'haze' : live;
const mixAction = () => isLive() ? 'Submit mix' : 'Publish mix';
const played = ['keys', 'slow', 'drum', 'gtr'];

function drawHeader() {
  const state = views[view];
  document.title = `Pacific Afterglow · ${state.room} · Sterio`;
  for (const link of document.querySelectorAll('.views a')) {
    if (link.hash === `#${view}`) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  $('#room').innerHTML = icon(state.icon,21) + state.room;
  $('#status').innerHTML = isLive() ? '<span class="live">LIVE</span>' :
    view === 'ended' ? '<span class="ended">Stream ended</span>' : '';
  const artists = new Set([...Object.values(tracks), ...Object.values(mixes)].map(t => t.artist));
  $('#host').innerHTML = view === 'session'
    ? `Created by ${bio('kai')} <span>·</span> ${artists.size} contributors`
    : `Hosted by ${bio('kai')} <span>·</span> ${icon('headphones',16)} ${isLive() ? '128 listening' : '128 listeners'}`;
}

function switchView() {
  const next = location.hash.slice(1);
  if ($('#dialog').open) {
    stopTest();
    actions.close();
  }
  endPreview();
  const untouched = JSON.stringify(mine) === JSON.stringify(item(origin).mix);
  view = Object.hasOwn(views, next) ? next : 'live';
  if (untouched) {
    origin = selection();
    mine = copy(item(origin).mix);
  }
  mode = 'session';
  social = 'Activity';
  audio.sync(current());
  $('#toast').replaceChildren();
  actions.panel('listen');
  draw();
  $('#feed').scrollTop = 0;
}
window.addEventListener('hashchange', switchView);

function visibleEvents() {
  if (view !== 'session') return events;
  return events.filter(e => !e.streamOnly).map(e =>
    e.text === 'submitted a mix' ? {...e, text:'published a mix'} : e);
}

function drawHistory() {
  return played.map((id, i) => `
    <div class="queued">
      <div class="row">${previewButton(id)}
        ${button('detail',`<b>${esc(item(id).title)}</b><small>${names[item(id).artist]} · ${count(item(id).mix.length)}</small>`, 'grow align','',id)}
        ${i === 0 ? '<small>Last played</small>' : ''}
      </div>
      ${button('load',icon('mix',15)+'Open in My mix','text','',id)}
    </div>`).join('');
}
