// A short step sequencer stands in for the DAW. No microphone or uploads.
let draft, pattern = new Map(), testing = false;
const scale = [['C',72], ['A♭',68], ['F',65], ['E♭',63], ['C',60]];
function stopTest() {
  if (!testing) return;
  testing = false;
  audio.pause();
  audio.seek(current(), draft.position);
  if (draft.playing) audio.play(current());
  transport();
}
$('#dialog').addEventListener('close', stopTest);
function begin(recording, source, mix) {
  endPreview();
  draw();
  const backing = copy(audible(mix)).map(l => ({...l, solo:false}));
  const target = backing.some(l => l.id === source) ? source : '';
  draft = {recording, source, backing, target, position: audio.time(), playing: audio.playing};
  pattern.clear();
  studio();
}
actions.submit = () => begin(false,origin,mine);
actions.start = id => begin(true,id,item(id).mix);
actions.studio = () => begin(true,mode === 'mine' ? origin : selection(),current());

function studio() {
  const {recording, backing, target} = draft;
  modal(recording ? 'Create a collab' : mixAction(), `
    <form id="publish">
      <label>${recording ? 'Your layer' : 'Mix name'}
        <input required maxlength="36" pattern=".*\\S.*" name="name" placeholder="${recording ? 'Name your synth part' : 'Give your mix a name'}">
      </label>
      <h3>${recording ? 'Backing mix' : 'Included layers'} · ${backing.length}</h3>
      <div class="row chips">${backing.map(l => `<span>${esc(tracks[l.id].title)}</span>`).join('')}</div>
      ${recording ? `<label>Publish as
        <select name="target"><option value="">New session contribution</option>${backing.map(l =>
          `<option value="${l.id}" ${l.id === target ? 'selected':''}>Collab on ${esc(tracks[l.id].title)} · ${names[tracks[l.id].artist]}</option>`).join('')}</select></label>
        <h3>Synth · 1 bar</h3>
        <p>Tap squares to write a melody. It repeats over all eight bars.</p>
        <div class="sequence">${scale.map(([label, pitch]) => `<span>${label}</span>` +
          Array.from({length:16}, (_,i) => button('step','','',`${label}, step ${i+1}`,`${pitch}-${i}`)).join('')).join('')}</div>
        <div class="row">${button('example','Try a melody','text')}${button('clear','Clear','text')}</div>`
        : isLive() ? '<p>Your mix will appear in Activity and Up next. The host can play it on stream.</p>'
        : '<p>Your mix will appear in session activity and under Explore → Mixes.</p>'}
      <div class="row end">
        ${button('test',icon('play',14)+'Preview','pill')}
        <button class="pill green" type="submit">${recording ? 'Publish collab':mixAction()}</button>
      </div>
    </form>`);
  $('#publish').onsubmit = publish;
}
function notes() {
  return Array.from({length:8}, (_,bar) =>
    Array.from(pattern, ([i,pitch]) => ({step: bar*16+i, pitch}))).flat();
}
function refreshPattern() {
  document.querySelectorAll('.sequence button').forEach(btn => {
    const [pitch, i] = btn.dataset.id.split('-').map(Number);
    btn.setAttribute('aria-pressed', pattern.get(i) === pitch);
  });
  if (testing) test(audio.time());
}
actions.step = id => {
  const [pitch, i] = id.split('-').map(Number);
  if (pattern.get(i) === pitch) pattern.delete(i); else pattern.set(i,pitch);
  refreshPattern();
};
actions.example = () => {
  pattern = new Map([[0,65],[3,68],[6,72],[10,63],[12,60]]);
  refreshPattern();
};
actions.clear = () => { pattern.clear(); refreshPattern(); };
function test(position) {
  testing = true;
  const parts = copy(draft.backing);
  if (draft.recording && pattern.size) {
    audio.register('test', synth('Synth',0,notes()));
    parts.push(...layers(['test']));
  }
  audio.play(parts, position);
  $('[data-act=test]').innerHTML = icon('stop',14)+'Stop';
}
actions.test = () => {
  if (!testing) return test(0);
  stopTest();
  $('[data-act=test]').innerHTML = icon('play',14)+'Preview';
};
function publish(e) {
  e.preventDefault();
  const data = new FormData(e.currentTarget);
  const title = data.get('name').trim(), artist = 'me', id = `local${events.length}`;
  if (!title) return;
  if (draft.recording && !pattern.size) {
    $('.sequence').previousElementSibling.textContent = 'Choose at least one note or try the example melody.';
    return;
  }
  stopTest();
  actions.close();
  const mix = draft.backing;
  if (draft.recording) {
    const parent = data.get('target') || undefined;
    audio.register(id, synth('Synth',0,notes()));
    mix.push(...layers([id]));
    tracks[id] = {id,title,artist,parent,kind:'Synth',mix};
    events.unshift(activityEvent(artist, parent ? `collabed on ${tracks[parent].title}` : 'added a layer',id));
    branch = parent;
    actions.tab('Collabs');
    changeMix(copy(mix), id);
  } else {
    mixes[id] = {id,title,artist,mix,score:0};
    if (isLive()) queue.push(id);
    events.unshift(activityEvent(artist,isLive() ? 'submitted a mix' : 'published a mix',id));
    actions.tab('Mixes');
  }
  social = 'Activity';
  actions.panel('activity');
  draw();
  $('#feed').scrollTop = 0;
  message(draft.recording ? 'Collab published to the session' : isLive() ? 'Mix submitted to the host' : 'Mix published to the session');
}
