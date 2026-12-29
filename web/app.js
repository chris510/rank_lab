import {moments} from './moments.mjs';
import {browserOnly, browserJournal} from './storage.mjs';
import {recorder} from './recorder.mjs';
import {framePreview} from './frames.mjs';
import {analyze, day, followupText, gameLine, key, matchup, outcome, report} from './progress.mjs';
const $ = id => document.getElementById(id);
const value = id => $(id).value.trim();
const show = (id, visible) => { $(id).hidden = !visible; };
const set = (id, text) => { $(id).textContent = text; };
let entries = [];
let submission;
let saving = false;

async function api(method = 'GET', data) {
  if (browserOnly) return browserJournal(method, data);
  const res = await fetch('/sessions', {
    method, body: JSON.stringify(data),
    headers: {'X-RankLab': document.querySelector('meta[name="token"]').content,
              'Content-Type': 'application/json'}
  });
  if (!res.ok) throw new Error(await res.text());
  if (method === 'GET') return res.json();
}

$('storage').onclick = () => $('storageDialog').showModal();
if (browserOnly) {
  set('storage','This browser');
  set('locationText','Completed sessions are stored in this browser profile only. This journal is separate from the desktop app. Clearing browser data removes it. Export JSON before clearing storage. Videos stay on this device.');
}
recorder(openFile, download, !browserOnly);

function failure(err) {
  set('error', err.message);
  show('error', true);
  $('error').scrollIntoView();
}

function screen(id) {
  for (const step of ['recap', 'review', 'done']) show(step, step === id);
  show('useClip', id === 'review');
  window.scrollTo(0, 0);
}

function practice() {
  submission = crypto.randomUUID().replaceAll('-', '');
  for (const id of ['recall', 'rating', 'outcome', 'choice', 'observation', 'cue', 'opponent', 'cs', 'result', 'verdict']) $(id).value = '';
  for (const id of ['lastCue','priorText','savedCue']) set(id, '');
  $('choice').readOnly = $('recall').readOnly = false;
  $('continue').disabled = true;
  $('games').value = $('game').value = '1';
  $('champ').value = entries[0]?.Champion || 'Zed';
  $('focus').value = entries[0]?.Focus || 'Trading';
  fillOptions('opponents', 'Opponent');
  updateMemory();
  lockContext(false);
  updatePrompt();
  show('which', false);
  show('reveal', true);
  show('grade', false);
  show('prior', entries.length > 0);
  show('next', true);
  show('thinking', true);
  $('original').open = false;
  $('decision').classList.remove('second');
  $('record').disabled = false;
  $('useClip').disabled = false;
  show('warning', false);
  show('reflection', false);
  set('mediaInfo', emptyMessage);
  set('sessionNo', 'Session ' + String(entries.length + 1).padStart(2, '0') + '  /  Mid lane');
  screen(entries.length ? 'recap' : 'review');
}

$('again').onclick = practice;
$('reveal').onclick = () => {
  $('recall').readOnly = true;
  show('reveal', false);
  set('lastCue', entries[0].Cue);
  const blank = !value('recall');
  $('rating').value = blank ? 'forgot' : '';
  $('rating').disabled = blank;
  $('continue').disabled = !blank;
  show('grade', true);
};
$('rating').onchange = () => { $('continue').disabled = !value('rating'); };
$('continue').onclick = () => {
  set('priorText', entries[0].Cue);
  screen('review');
};

const general = {
  'Trading': 'What can they punish if you commit to this trade?',
  'Wave management': 'Where do you want the next wave to meet, and why?',
  'Teamfighting': 'Which threat changes when you should enter the fight?',
  'Jungle tracking': 'What did you last see of the enemy jungler, and where can you safely stand?',
  'Recall timing': 'What happens to the wave if you recall now instead of staying?',
  'Mechanics': 'Which input or movement needs to come first, and what are you reacting to?',
  'Rotations': 'What do you gain by leaving lane, and what do you give up?'
};
const specific = {
  'zed/Trading': 'Before using W to trade, what escape route would remain?',
  'akali/Teamfighting': 'Which threat makes entering risky, and what could you wait for?',
  'anivia/Wave management': 'What wave state should you leave before moving to river?'
};
function updatePrompt() {
  set('prompt', specific[value('champ').toLowerCase() + '/' + value('focus')] || general[value('focus')]);
}
function lockContext(locked) {
  for (const el of $('context').querySelectorAll('input,select')) el.disabled = locked;
}
$('champ').oninput = () => { updatePrompt(); updateMemory(); };
$('opponent').oninput = updateMemory;
$('focus').onchange = updatePrompt;
$('reuse').onclick = () => {
  if (value('cue') && !confirm('Replace this draft cue with the previous one?')) return;
  $('cue').value = entries[0].Cue;
  $('cue').focus();
};
$('games').onchange = () => {
  show('which', value('games') === '2');
  $('game').value = '1';
};

// Video times are independent of the in-game clock.
const video = $('video');
const suggestions = moments(point => {
  if (!media || !$('reflection').hidden) return;
  stopPreview();
  video.pause();
  video.currentTime = point.VideoMS / 1000;
  markDecision(point.VideoMS);
}, clock);
const previewFrames = framePreview($('frameDialog'), download);
$('frames').onclick = () => previewFrames(video, evidence);
const emptyMessage = $('mediaInfo').textContent;
let evidence = null;
let media = null;
let stopAt = null;
let frame;
function clock(ms) {
  return Math.floor(ms / 60000) + ':' + String(Math.floor(ms / 1000) % 60).padStart(2, '0');
}
function bounds(e) {
  return [Math.max(0, e.PointMS - 60000), Math.min(e.DurationMS, e.PointMS + 30000)];
}
function rangeText(e) {
  const [start, end] = bounds(e);
  return e.Name + ' · ' + clock(start) + ' – ' + clock(end) + ' · Decision at ' + clock(e.PointMS);
}
function unload(el) {
  el.pause();
  if (el.src) URL.revokeObjectURL(el.src);
  el.removeAttribute('src');
  el.load();
}
function stopPreview() {
  cancelAnimationFrame(frame);
  stopAt = null;
}
function resetMedia(message = emptyMessage) {
  stopPreview();
  suggestions.clear();
  unload(video);
  media = null;
  evidence = null;
  $('file').value = '';
  show('empty', true);
  show('video', false);
  show('tools', false);
  show('timeline', false);
  show('frames', false);
  $('mark').disabled = $('lead').disabled = $('after').disabled = true;
  set('mediaInfo', message);
}
function duration(el) {
  return Math.round(el.duration * 1000);
}
// Some browser-recorded WebM files omit duration. Seek to the end to
// discover it before setting an evidence window, then rewind.
async function readDuration(el) {
  if (el.duration === Infinity) {
    await new Promise(resolve => {
      const done = () => {
        el.removeEventListener('seeked', done);
        clearTimeout(timeout);
        resolve();
      };
      const timeout = setTimeout(done, 8000);
      el.addEventListener('seeked', done);
      el.currentTime = 86401;
    });
    if (Number.isFinite(el.duration)) el.currentTime = 0;
  }
  return duration(el);
}
$('seek').oninput = () => { video.pause(); video.currentTime = Number(value('seek')); };
video.ontimeupdate = () => {
  $('seek').value = video.currentTime;
  set('position', clock(video.currentTime*1000) + ' / ' + clock(duration(video)));
};
function openFile(file, index) {
  if (!file || !$('reflection').hidden) return;
  resetMedia('Opening local recording…');
  show('empty', false);
  show('video', true);
  show('tools', true);
  const url = URL.createObjectURL(file);
  const fail = () => {
    if (video.src === url) resetMedia('Cannot play that file. Try H.264 MP4 or continue with notes.');
  };
  video.onerror = fail;
  video.onloadedmetadata = async () => {
    const ms = await readDuration(video);
    if (video.src !== url) return;
    if (!video.videoWidth || !Number.isFinite(ms) || ms <= 0 || ms > 86400000) return fail();
    media = {Name: file.name, DurationMS: ms};
    if (!browserOnly) suggestions.load(file, ms, index);
    $('seek').max = ms / 1000;
    $('seek').value = 0;
    show('timeline', true);
    set('position', '0:00 / ' + clock(ms));
    $('mark').disabled = false;
    set('mediaInfo', file.name + ' · Seek to the decision, then mark it.');
  };
  video.controls = true;
  set('mark', 'Mark decision');
  video.src = url;
}
$('mark').onclick = () => {
  stopPreview();
  video.pause();
  if (evidence) {
    evidence = null;
    show('timeline', true);
    video.controls = true;
    $('lead').disabled = true;
    set('mark', 'Mark decision');
    set('mediaInfo', 'Seek and mark the decision again.');
    return;
  }
  markDecision(Math.round(video.currentTime * 1000));
};
function markDecision(point) {
  if (point >= media.DurationMS) {
    set('mediaInfo', 'Choose a decision before the end of the recording.');
    return;
  }
  evidence = {...media, PointMS: point};
  set('mediaInfo', rangeText(evidence));
  $('lead').disabled = point === 0;
  video.controls = false;
  show('timeline', false);
  set('mark', 'Adjust marker');
};
$('open').onclick = () => $('file').click();
$('file').onchange = () => openFile($('file').files[0]);
$('remove').onclick = () => resetMedia();
$('player').ondragover = event => event.preventDefault();
$('player').ondrop = event => {
  event.preventDefault();
  openFile(event.dataTransfer.files[0]);
};

function checkBoundary() {
  if (stopAt === null) return;
  if (video.currentTime >= stopAt) {
    video.pause();
    video.currentTime = stopAt;
    stopPreview();
  } else if (!video.paused) frame = requestAnimationFrame(checkBoundary);
}
// Background tabs can throttle animation callbacks past the decision.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    video.pause();
    for (const el of $('entries').querySelectorAll('video')) el.pause();
  }
});
video.onplaying = () => {
  cancelAnimationFrame(frame);
  checkBoundary();
};
async function preview(outcome) {
  stopPreview();
  video.pause();
  const [start, end] = bounds(evidence);
  stopAt = (outcome ? end : evidence.PointMS) / 1000;
  video.currentTime = (outcome ? evidence.PointMS : start) / 1000;
  try { await video.play(); }
  catch (err) {
    if (err.name !== 'AbortError') set('mediaInfo', 'Playback failed. Remove the file to continue with notes.');
  }
}
$('lead').onclick = () => preview(false);
$('after').onclick = () => preview(true);

function warn(text) {
  set('warning', text);
  show('warning', true);
}
$('next').onclick = () => {
  if (!value('champ') || !value('choice')) return warn('Enter your champion and decision first.');
  if (!video.hidden && !evidence) return warn('Mark a decision or remove the video to use notes.');
  show('warning', false);
  lockContext(true);
  $('choice').readOnly = true;
  $('mark').disabled = true;
  show('next', false);
  show('thinking', false);
  suggestions.clear();
  set('originalText',value('choice'));
  $('decision').classList.add('second');
  $('record').disabled = true;
  $('useClip').disabled = true;
  show('reflection', true);
  show('reuse', key(entries[0]?.Champion) === key(value('champ')) && entries[0]?.Focus === value('focus'));
  if (evidence) {
    video.controls = true;
    $('after').disabled = false;
    show('frames', true);
    preview(true);
  }
  $('observation').focus({preventScroll: true});
};

$('decision').onsubmit = async event => {
  event.preventDefault();
  if (saving || $('reflection').hidden) return;
  if (entries.length && !value('outcome')) {
    $('outcome').focus();
    return warn('Choose what happened with your previous cue.');
  }
  if (!value('observation') || !value('cue')) return warn('Add an observation and next game cue.');
  const review = {
    ID: submission, Previous: entries[0]?.ID || '',
    Champion: value('champ'), Focus: value('focus'), Games: Number(value('games')), Game: Number(value('game')),
    Opponent: value('opponent'), Result: value('result'), Verdict: value('verdict'),
    CS10: value('cs') === '' ? null : Number(value('cs')),
    Prompt: $('prompt').textContent, PromptVersion: 1, Choice: value('choice'),
    Observation: value('observation'), Cue: value('cue'), Evidence: evidence,
    Recall: value('recall'), Rating: value('rating'), Outcome: value('outcome')
  };
  saving = $('save').disabled = $('journalTab').disabled = true;
  try {
    await api('POST', review);
    entries = await api();
    resetMedia();
    set('savedCue', review.Cue);
    const habit = analyze(entries, {}).habits.find(h => h.row.ID === review.ID);
    show('cueStats', !!habit);
    if (habit) set('cueStats', 'Same cue · ' + habit.events.length + ' reviews. ' + followupText(habit.stats));
    screen('done');
  } catch (err) { warn(err.message); }
  finally { saving = $('save').disabled = $('journalTab').disabled = false; }
};

function add(parent, tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  parent.append(node);
  return node;
}

function attachReplay(parent, e) {
  add(parent, 'p', rangeText(e));
  const input = add(parent, 'input', '');
  input.type = 'file';
  input.accept = 'video/*,.mkv';
  input.hidden = true;
  add(parent, 'button', 'Reopen original video').onclick = () => input.click();
  const message = add(parent, 'p', '');
  const replay = add(parent, 'video', '');
  const frames = add(parent, 'button', 'Preview frames');
  frames.hidden = true;
  frames.onclick = () => previewFrames(replay, e);
  replay.controls = true;
  replay.hidden = true;
  input.onchange = () => {
    const file = input.files[0];
    if (!file) return;
    input.value = '';
    unload(replay);
    frames.hidden = replay.hidden = true;
    const mismatch = () => {
      frames.hidden = replay.hidden = true;
      message.textContent = 'Choose the original playable recording with the same filename and duration.';
      unload(replay);
    };
    if (file.name !== e.Name) return mismatch();
    replay.onerror = mismatch;
    replay.onloadedmetadata = () => {
      if (!replay.videoWidth || duration(replay) !== e.DurationMS) return mismatch();
      message.textContent = 'Name and length match. Verify the play before using it.';
      replay.currentTime = bounds(e)[0] / 1000;
      frames.hidden = replay.hidden = false;
    };
    replay.src = URL.createObjectURL(file);
  };
  parent.ontoggle = () => { if (!parent.open) replay.pause(); };
}

function fillOptions(id, field, label) {
  const previous = label ? value(id) : '';
  const select = $(id);
  const options = new Map();
  for (const entry of entries) {
    if (entry[field]) options.set(key(entry[field]), entry[field].trim());
  }
  select.replaceChildren();
  if (label) select.add(new Option(label, ''));
  for (const name of [...options.values()].sort((a,b) => a.localeCompare(b))) {
    select.append(new Option(name, name));
  }
  if (label && options.has(key(previous))) select.value = options.get(key(previous));
}

function updateMemory() {
  const matches = entries.filter(row => key(row.Champion) === key(value('champ')) &&
    value('opponent') && key(row.Opponent) === key(value('opponent')));
  show('memory', matches.length > 0);
  $('memory').open = false;
  $('memoryList').replaceChildren();
  if (!matches.length) return;
  set('memoryTitle', 'Your notes on ' + matchup(matches[0]) + ' · ' + matches.length + ' reviewed');
  for (const row of matches.slice(0, 3)) {
    add($('memoryList'), 'p', day(row.SavedAt) + ' · ' + row.Focus + ' — ' + row.Observation);
    add($('memoryList'), 'strong', row.Cue);
  }
}

function renderStats(view) {
  const metrics = $('metrics');
  metrics.replaceChildren();
  function metric(label, format, caption) {
    const box = add(metrics, 'div', '');
    add(box, 'span', label);
    add(box, 'b', format(view.current));
    add(box, 'span', caption(view.current));
    if (view.previous) add(box, 'em', 'Previous · ' + format(view.previous));
  }
  metric('Reviews', c => c.total, c => c.recorded + ' with a marker');
  metric('Reviewed games', c => c.win + 'W ' + c.loss + 'L', c => c.total - c.loss - c.win + ' results missing');
  metric('Average CS at 10', c => c.avg, c => c.csCount + ' games logged');
  metric('Would change', c => c.rated ? c.change + ' / ' + c.rated : '—', c => c.keep + ' repeat · ' + c.unsure + ' unsure');
  set('pattern', view.pattern);
  show('pattern', !!view.pattern);
  set('summary', followupText(view.current));
  set('range', view.period);
  $('habits').replaceChildren();
  for (const habit of view.habits) {
    const box = add($('habits'), 'div', '');
    box.className = 'habit';
    add(box, 'strong', habit.row.Champion + ' · ' + habit.row.Focus + ' — ' + habit.row.Cue);
    const trail = add(box, 'div', '');
    trail.className = 'row';
    add(trail, 'span', 'Oldest → newest');
    for (const event of habit.events) add(trail, 'span', outcome[event] || 'Pending').className = event;
  }
}

function releaseReplays() {
  for (const el of $('entries').querySelectorAll('video')) unload(el);
  $('entries').replaceChildren();
}

let sample = false;
function sampleJournal() {
  const now = new Date();
  return ['Ahri','Lux','Ahri','Syndra','Azir'].map((Opponent,i) => ({
    ID: String(i+1), Previous: i ? String(i) : '', SavedAt: new Date(now.getTime()-(4-i)*86400000).toISOString(),
    Champion:'Zed', Opponent, Focus:'Trading', Cue:'Before using W to trade, name my escape route.',
    Games:1, Game:1, Prompt:specific['zed/Trading'], Choice:['Wait until I can see the jungler.','Trade from behind the wave.','Keep W until I see charm.','Stay near the warded side.','Take a short trade.'][i],
    Observation:['I had no vision in river.','The wave was pushing back.','I had a clear exit.','My ward expired before the trade.','I had room to disengage.'][i],
    CS10: [60,66,73,64,71][i], Result:i%2?'loss':'win', Verdict:i%2?'change':'keep',
    Rating:i?'remembered':'', Recall:i?'Check the escape route.':'', Outcome:['','missed','applied','none','applied'][i]
  })).reverse();
}
$('sample').onclick = () => {
  sample = !sample;
  entries = sample ? sampleJournal() : [];
  set('sample', sample ? 'Exit sample journal' : 'Explore sample journal');
  switchTab(true);
};
function renderJournal() {
  releaseReplays();
  const view = analyze(entries, {
    days: Number(value('period')), Champion: value('byChamp'),
    Opponent: value('byOpponent'), Focus: value('byFocus')
  });
  const hasRows = view.rows.length > 0;
  show('actions', entries.length > 0 && !sample);
  show('sample', !entries.length || sample);
  document.querySelector('#journal h1').textContent = sample ? 'Sample journal' : 'Journal';
  show('filters', entries.length > 0);
  show('insights', hasRows);
  show('prepare', hasRows && !sample);
  show('emptyJournal', !hasRows);
  set('emptyJournal', entries.length ? 'No matching reviews. Try a different time range or reset the filters.' :
    'Your first saved session will appear here.');
  renderStats(view);
  $('prepare').onclick = () => {
    $('reportText').value = report(view);
    $('reportDialog').showModal();
  };
  for (const {row, attempt} of view.rows) {
    const item = add($('entries'), 'details', '');
    add(item, 'summary', matchup(row) + ' · ' + row.Focus + ' · Game ' + row.Game + ' of ' + row.Games + ' · ' + day(row.SavedAt));
    if (gameLine(row)) add(item, 'p', gameLine(row));
    add(item, 'h2', row.Prompt);
    add(item, 'strong', 'Decision');
    add(item, 'p', row.Choice);
    add(item, 'strong', 'Observation');
    add(item, 'p', row.Observation);
    add(item, 'strong', 'Next game cue');
    add(item, 'blockquote', row.Cue);
    if (attempt) {
      add(item, 'strong', 'Next session · ' + day(attempt.SavedAt) + ' · ' + matchup(attempt));
      add(item, 'p', 'Recall (' + attempt.Rating + ') · ' + (attempt.Recall || 'Left blank'));
      add(item, 'p', 'Execution · ' + outcome[attempt.Outcome]);
    }
    if (row.Evidence) attachReplay(item, row.Evidence);
  }
}

$('filters').onchange = renderJournal;
$('reset').onclick = () => {
  for (const field of $('filters').querySelectorAll('select')) field.selectedIndex = 0;
  renderJournal();
};
$('cancelReport').onclick = () => $('reportDialog').close();
$('saveReport').onclick = () => {
  download('ranklab-review-' + day(new Date()) + '.txt', $('reportText').value, 'text/plain');
  $('reportDialog').close();
};
$('reportDialog').onclose = () => { $('reportText').value = ''; };

function switchTab(journal) {
  video.pause();
  if (!journal && sample) {
    sample = false;
    entries = [];
    set('sample','Explore sample journal');
  }
  if (journal) {
    fillOptions('byChamp', 'Champion', 'All champions');
    fillOptions('byOpponent', 'Opponent', 'All opponents');
    fillOptions('byFocus', 'Focus', 'All focuses');
    renderJournal();
  } else releaseReplays();
  $('journalTab').setAttribute('aria-pressed', String(journal));
  $('practiceTab').setAttribute('aria-pressed', String(!journal));
  show('journal', journal);
  show('useClip', !journal && !$('review').hidden);
  show('practice', !journal);
  document.title = journal ? 'RankLab · Journal' : 'RankLab · Practice';
}
$('journalTab').onclick = () => switchTab(true);
$('practiceTab').onclick = () => switchTab(false);
$('download').onclick = () => download('ranklab-journal.json', JSON.stringify(entries, null, 2), 'application/json');
function download(name, content, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], {type}));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
};
$('erase').onclick = async () => {
  if (!confirm('Erase all saved sessions and the current draft? This cannot be undone. Original videos and exports will stay on disk.')) return;
  $('erase').disabled = $('practiceTab').disabled = true;
  try {
    await api('DELETE', {Head: entries[0].ID});
    location.reload();
  } catch (err) {
    failure(err);
    $('erase').disabled = $('practiceTab').disabled = false;
  }
};

$('practiceTab').disabled = $('journalTab').disabled = true;
api().then(rows => {
  entries = rows;
  practice();
  switchTab(false);
  $('practiceTab').disabled = $('journalTab').disabled = false;
}).catch(failure);
