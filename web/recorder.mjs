// Capture is opt-in. Stop every track before dropping a denied or unused stream.
export function isWindow(stream) {
  return stream.getVideoTracks().length === 1 &&
    stream.getVideoTracks()[0].getSettings().displaySurface === 'window' &&
    stream.getAudioTracks().length === 0;
}

async function league(ID, Action) {
  const result = await fetch('/league', {
    method: 'POST', signal: AbortSignal.timeout(4000),
    headers: {'Content-Type': 'application/json', 'X-RankLab': document.querySelector('meta[name="token"]').content},
    body: JSON.stringify({Action, ID})
  });
  if (!result.ok) throw new Error('League tracker unavailable');
  return result.json();
}

export function recorder(open, download, desktop) {
  const el = id => document.getElementById(id);
  const dialog = el('recordDialog'), preview = el('source'), trigger = el('record');
  const status = el('captureStatus'), message = el('recordMessage');
  const hint = message.textContent;
  let stream, active, file, interval, timeout;
  const auto = el('auto'), begin = el('begin'), manual = el('beginNow');
  el('automatic').hidden = !desktop;
  let index, waiting, armTimer;
  function cancelWait() {
    waiting = null;
    clearTimeout(armTimer);
    manual.hidden = true;
    auto.disabled = false;
    begin.disabled = false;
    begin.textContent = auto.checked ? 'Arm for one game' : 'Start recording';
  }
  auto.onchange = cancelWait;
  function release() {
    cancelWait();
    stream?.getTracks().forEach(track => track.stop());
    preview.srcObject = null;
    stream = null;
    preview.hidden = true;
    el('begin').hidden = true;
    el('chooseWindow').hidden = false;
  }
  const notify = text => { status.hidden = false; status.textContent = text; };
  function stop() {
    if (active?.state === 'recording') active.stop();
    release();
    clearInterval(interval);
    clearTimeout(timeout);
  }
  function discard() {
    if (file && !confirm('Discard the in-tab copy of this recording? Save a download first if you want to keep it.')) return false;
    file = index = null;
    el('clipBar').hidden = status.hidden = true;
    return true;
  }
  trigger.onclick = () => {
    if (active) return stop();
    if (file) { notify('Download or discard the previous recording before starting another.'); return; }
    auto.checked = false;
    cancelWait();
    dialog.showModal();
    const supported = !!navigator.mediaDevices?.getDisplayMedia && !!window.MediaRecorder;
    el('chooseWindow').disabled = !supported;
    message.textContent = supported ? hint : 'Window recording is unavailable here. Use a desktop browser or open a local video.';
  };
  el('cancelCapture').onclick = () => dialog.close();
  dialog.onclose = () => { if (!active) release(); };
  el('chooseWindow').onclick = async () => {
    const pick = el('chooseWindow');
    pick.disabled = true;
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: {displaySurface: 'window', frameRate: {ideal: 30}, width: {ideal: 1920}},
        audio: false, monitorTypeSurfaces: 'exclude', surfaceSwitching: 'exclude'
      });
      if (!dialog.open || !isWindow(stream)) {
        release();
        message.textContent = 'Select one window. The browser must confirm window-only capture.';
        return;
      }
      const track = stream.getVideoTracks()[0];
      track.onended = () => {
        if (active) stop();
        else { release(); message.textContent = 'Sharing ended. Select a window to try again.'; }
      };
      preview.srcObject = stream;
      preview.hidden = false;
      pick.hidden = true;
      el('begin').hidden = false;
      message.textContent = 'Confirm this is your game. The preview is not being recorded.';
    } catch {
      release();
      message.textContent = 'No window shared. Try again or open an existing recording.';
    } finally { pick.disabled = false; }
  };
  begin.onclick = async () => {
    if (!desktop || !auto.checked) return start();
    if (waiting) return;
    const id = waiting = crypto.randomUUID().replaceAll('-', '');
    const until = performance.now() + 180000;
    begin.disabled = auto.disabled = true;
    begin.textContent = 'Waiting for League…';
    manual.hidden = false;
    message.textContent = 'Armed for up to three minutes. Keep this window selected. Recording has not started.';
    async function probe() {
      if (waiting !== id || !dialog.open) return;
      if (performance.now() > until) {
        release();
        message.textContent = 'League was not detected. Select the window again to retry or record manually.';
        return;
      }
      const response = await league(id, 'probe').catch(() => null);
      if (waiting !== id || !dialog.open) return;
      if (response?.State === 'ready') {
        cancelWait();
        start(id);
      } else {
        message.textContent = 'Waiting for a verified local game connection. You can still record manually.';
        armTimer = setTimeout(probe, 1500);
      }
    }
    await probe();
  };
  manual.onclick = () => { cancelWait(); start(); };
  function start(id) {
    if (!stream || !stream.active || !isWindow(stream)) { release(); return; }
    const pieces = [];
    let total = 0, failed = false;
    const started = Date.now();
    const startClock = performance.now();
    let tracking, state = id ? ' · Connecting to League' : '';
    let stoppedAt, heartbeat;
    async function follow(rec) {
      if (active !== rec || rec.state !== 'recording') return;
      const result = await league(id, 'status').catch(() => null);
      if (active !== rec || rec.state !== 'recording') return;
      if (result?.State === 'ended') return stop();
      state = result?.State === 'tracking' ? ' · League connected' : ' · Tracking interrupted';
      heartbeat = setTimeout(() => follow(rec), 2000);
    }
    try {
      const mimeType = ['video/mp4;codecs=avc1.42E01E','video/webm;codecs=vp8','video/mp4']
        .find(type => MediaRecorder.isTypeSupported(type));
      if (!mimeType) throw Error('Unsupported format');
      const type = mimeType.split(';')[0];
      const rec = new MediaRecorder(stream, {mimeType, videoBitsPerSecond: 3500000});
      rec.ondataavailable = ({data}) => {
        if (!data.size) return;
        total += data.size;
        pieces.push(data);
        if (total >= 1000000000 || performance.now() - startClock >= 2700000) stop();
      };
      rec.onerror = () => { failed = true; stop(); };
      rec.onstop = async () => {
        stoppedAt = performance.now();
        clearTimeout(heartbeat);
        trigger.disabled = true;
        stop();
        notify('Finishing recording…');
        const tracked = id && await tracking;
        const result = tracked ? await league(id, 'finish').catch(() => null) : null;
        trigger.disabled = false;
        active = null;
        trigger.classList.remove('recording');
        trigger.lastChild.textContent = 'Record window';
        el('next').disabled = el('journalTab').disabled = false;
        if (!pieces.length) return notify('No frames captured. Try another source or open an existing file.');
        file = new File(pieces, 'RankLab-' + started + '.' + type.split('/')[1], {type});
        index = id ? {
          Name: file.name, Size: file.size, ElapsedMS: Math.round(stoppedAt - startClock),
          Picks: result?.Picks || [], Gaps: !result || !!result.Gaps, Version: 1
        } : null;
        el('saveIndex').hidden = !index?.Picks.length;
        el('clipBar').hidden = false;
        notify((failed ? 'Capture interrupted. Check this partial file.' : 'Recording ready.') +
          (id ? (index.Picks.length ? ' Review markers ready.' : ' No reliable markers. Seek manually.') : '') +
          ' Download it before closing this tab.');
        if (id) open(file, index);
      };
      rec.start(1000);
      active = rec;
      if (id) {
        tracking = league(id, 'start').catch(() => null);
        tracking.then(result => {
          if (result) follow(rec);
          else state = ' · Tracking unavailable, stop manually';
        });
      }
      preview.srcObject = null;
      dialog.close();
      el('next').disabled = el('journalTab').disabled = true;
      trigger.classList.add('recording');
      trigger.lastChild.textContent = 'Stop recording';
      const tick = () => {
        const s = Math.floor((Date.now() - started) / 1000);
        notify('Recording window · ' + Math.floor(s/60) + ':' + String(s%60).padStart(2,'0') +
          ' · ' + Math.ceil(total/1000000) + ' MB · Audio off' + state);
      };
      tick();
      interval = setInterval(tick, 1000);
      timeout = setTimeout(stop, 45*60*1000);
    } catch {
      release();
      message.textContent = 'Recording failed to start. Try a different desktop browser.';
    }
  };
  el('useClip').onclick = () => open(file, index);
  el('saveIndex').onclick = () => download(file.name + '.markers.json', JSON.stringify(index), 'application/json');
  el('saveClip').onclick = () => download(file.name, file, file.type);
  el('discardClip').onclick = discard;
  window.addEventListener('beforeunload', e => {
    if (active || file) { e.preventDefault(); e.returnValue = ''; }
  });
  window.addEventListener('pagehide', stop);
}
