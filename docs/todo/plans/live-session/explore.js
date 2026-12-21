const children = id => Object.values(tracks).filter(t => t.parent === id);
const count = n => `${n} layer${n === 1 ? '' : 's'}`;
function previewButton(id, single = false) {
  const active = preview?.id === id && preview.single === single;
  return button(active ? 'stop' : single ? 'single':'preview', icon(active ? 'stop':'play',15), `preview ${active ? 'active':''}`,
    `${active ? 'Stop':'Preview'} ${item(id).title}${single ? ' layer':''}`, id);
}
function audition(id, single) {
  actions.close();
  if (preview?.id === id && preview.single === single) return actions.stop();
  preview = {
    id, single, mix: single ? layers([id]) : item(id).mix,
    position: preview?.position ?? audio.time(), resumed: preview?.resumed ?? audio.playing,
  };
  audio.play(preview.mix, 0);
  draw();
}
actions.preview = id => audition(id, false);
actions.single = id => audition(id, true);
actions.add = id => {
  if (mine.some(l => l.id === id)) return message('Already in My mix');
  changeMix([...mine, ...layers([id])]);
};
actions.load = id => {
  actions.close();
  openCopy(copy(item(id).mix), id);
};
actions.detail = id => {
  const t = item(id);
  const used = Object.values(tracks).filter(other => other.id !== id && other.mix.some(l => l.id === id));
  modal(t.title, `
    <div class="row profile">By ${bio(t.artist)}<div class="grow"></div>${previewButton(id)}</div>
    <h3>Included layers</h3>
    ${t.mix.map(l => `<div class="row choice">${previewButton(l.id,true)}<strong class="grow">${esc(tracks[l.id].title)}</strong>${names[tracks[l.id].artist]}</div>`).join('')}
    ${used.length ? `<h3>Also used in</h3><div class="row chips">${used.map(u => button('detail',esc(u.title),'pill','',u.id)).join('')}</div>` : ''}
    <div class="row end">${tracks[id] ? button('branch',icon('branch')+'Collabs','pill','',id) : ''}
    ${button('load',icon('mix')+'Open in My mix', 'pill green','',id)}</div>`);
};
actions.tab = name => {
  activeTab = name;
  $('#query').value = '';
  category = 'All';
  drawExplore();
};
actions.branch = id => {
  actions.close();
  branch = id || undefined;
  actions.tab('Collabs');
  actions.panel('browse');
  $('.explorer').scrollIntoView({block:'nearest'});
};
actions.filter = kind => { category = kind; drawExplore(); };
$('#query').addEventListener('input', drawExplore);
function drawExplore() {
  const tree = activeTab === 'Collabs', single = activeTab === 'Layers';
  const query = $('#query').value.trim().toLowerCase();
  $('#tabs').innerHTML = ['Collabs','Layers','Mixes'].map(tab =>
    button('tab',tab,tab === activeTab ? 'selected':'','',tab)).join('');
  let list = Object.values(activeTab === 'Mixes' ? mixes : tracks);
  let trail = '';
  if (tree && !query) {
    list = children(branch);
    const path = [];
    for (let i = branch; i; i = tracks[i].parent) path.unshift(i);
    trail = `<div class="trail row">${button('branch','Session','text')}${path.map(id =>
      icon('next',13) + button('branch',esc(tracks[id].title),'text','',id)).join('')}
      ${branch ? button('detail',icon('more'), 'circle', 'Branch details',branch) +
        '<div class="grow"></div>' + button('start',icon('mic',15)+'Collab here','text start',`Collab on ${tracks[branch].title}`,branch) : ''}</div>`;
  } else if (single) {
    trail = `<div class="chips row">${['All',...Object.keys(shapes)].map(k => button('filter',k,k === category ? 'chosen':'','',k)).join('')}</div>`;
    if (category !== 'All') list = list.filter(t => t.kind === category);
  }
  $('#filters').innerHTML = trail;
  const matches = list.filter(t => `${t.title} ${names[t.artist]} ${t.kind || ''}`.toLowerCase().includes(query));
  $('#results').innerHTML = matches.map(t => {
    const n = children(t.id).length;
    const added = mine.some(l => l.id === t.id);
    const caption = tree ? `${n} collab${n === 1 ? '' : 's'}` : single ? t.kind : count(t.mix.length);
    return `<div class="result row">${previewButton(t.id, single)}
      ${button(tree ? 'branch':'detail', `<span class="grow"><b>${esc(t.title)}</b><small>${names[t.artist]}${tree ? ' · '+count(t.mix.length) : ''}</small></span>
        <span class="row caption">${tree ? icon('branch',15):''}${caption}${tree ? icon('next',15):''}</span>`, 'open row','',t.id)}
      ${single || tree ? button(added ? 'detail':'add',icon(added ? 'check':'plus'), `circle add ${added ? 'added':''}`,
        added ? `${t.title} in My mix · details` : `Add ${t.title} layer to My mix`, t.id) : isLive() ? voteButton(t.id) : button('load',icon('mix'),'circle add',`Open ${t.title} in My mix`,t.id)}
      ${button('detail',icon('more',20),'circle',`${t.title} details`,t.id)}
    </div>`;
  }).join('') || (tree && !query && branch ? `
    <div class="empty">No replies to ${esc(tracks[branch].title)} yet.
    ${button('start','Start a collab','pill pink','',branch)}</div>` : '<div class="empty">No results. Try a different search or filter.</div>');
}

function activityEvent(artist, text, id, minutes = 0) {
  return {artist, text, id, time: Date.now()-minutes*60000};
}
events.push(
  activityEvent('ari','submitted a mix','haze',.2),
  activityEvent('june','added a layer','keys',1),
  activityEvent('liv','submitted a mix','tide',3),
  activityEvent('eli','collabed on Sunset guitar','lead',5),
  activityEvent('sam','submitted a mix','blue',6),
  activityEvent('mal','added a layer','sub',8),
  {...activityEvent('kai','started the stream','gtr',12), streamOnly:true},
);
function voteButton(id) {
  return button('vote',icon('up',15)+mixes[id].score, `vote ${votes.has(id) ? 'voted':''}`,
    `${votes.has(id) ? 'Remove vote for':'Vote for'} ${item(id).title}`, id);
}
actions.vote = id => {
  if (votes.has(id)) { votes.delete(id); mixes[id].score--; }
  else { votes.add(id); mixes[id].score++; }
  drawFeed();
  drawExplore();
};
actions.social = tab => { social = tab; drawFeed(); };
actions.host = id => {
  live = id;
  played.unshift(id);
  queue.splice(queue.indexOf(id), 1);
  events.unshift({...activityEvent('kai','played a mix',id), streamOnly:true});
  social = 'Activity';
  if (mode === 'session' && !preview) audio.sync(current());
  draw();
  message(`Live now: ${item(id).title}. My mix is unchanged.`);
};
function age(time) {
  const minutes = Math.floor((Date.now() - time)/60000);
  return minutes ? `${minutes}m` : 'Now';
}
function drawFeed() {
  const activity = social === 'Activity';
  const secondary = isLive() ? `Up next <span>${queue.length}</span>` : 'Played on stream';
  $('#socialTabs').innerHTML = button('social','Activity',activity ? 'selected':'','','Activity') +
    (view === 'session' ? '' : button('social',secondary,activity ? '':'selected','','Queue'));
  if (!activity && view === 'ended') {
    $('#feed').innerHTML = drawHistory();
    return;
  }
  if (!activity) {
    $('#feed').innerHTML = `<p class="muted hint">Vote for a mix. The host chooses what plays next.</p>` +
      [...queue].sort((a,b) => mixes[b].score-mixes[a].score).map(id => `
        <div class="queued">
          <div class="row">${previewButton(id)}${button('detail',`<b>${esc(item(id).title)}</b><small>${names[item(id).artist]}</small>`, 'grow align','',id)}${voteButton(id)}</div>
          ${button('host',icon('radio',15)+'Play as host','text','',id)}
        </div>`).join('') + (queue.length ? '' : '<div class="empty">No pending mixes.</div>');
    return;
  }
  $('#feed').innerHTML = visibleEvents().map(e => `
    <article>
      ${button('profile',face(e.artist,36), 'portrait',names[e.artist],e.artist)}
      <div class="story">
        <div class="row">${button('profile',names[e.artist],'author','',e.artist)}
          <time data-time="${e.time}">${age(e.time)}</time></div>
        <div class="description">${isLive() && e.id === live && e.artist === 'kai' ? 'is playing' : esc(e.text)}</div>
        <div class="clip row">${previewButton(e.id)}
          ${button('detail',esc(item(e.id).title),'grow align','',e.id)}
          ${isLive() && queue.includes(e.id) ? voteButton(e.id) : ''}
        </div>
      </div>
    </article>`).join('');
}
setInterval(() => document.querySelectorAll('time').forEach(el => el.textContent = age(+el.dataset.time)), 30000);
