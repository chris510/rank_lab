const labels = {lane: 'Lane checkpoint', fight: 'Fight setup', objective: 'Objective setup'};

// Executed only after capture stops. Never trust a reloaded sidecar as a file path.
export function verifiedPicks(index, file, duration) {
  if (index?.Version !== 1 || index.Name !== file.name || index.Size !== file.size ||
      !Number.isSafeInteger(index.ElapsedMS) || index.ElapsedMS <= 0 ||
      !Array.isArray(index.Picks) || index.Picks.length > 3) {
    throw Error('Choose the matching markers file for this recording.');
  }
  if (Math.abs(duration - index.ElapsedMS) > 2500) {
    throw Error('The video and recording clock differ by over 2.5 seconds. Seek manually.');
  }
  for (const m of index.Picks) {
    if (!m || !Object.hasOwn(labels, m.Kind) || !Number.isSafeInteger(m.GameMS) ||
        m.GameMS < 0 || m.GameMS > 86400000 || !Number.isSafeInteger(m.VideoMS) ||
        m.VideoMS < 0 || m.VideoMS >= duration) {
      throw Error('Invalid marker or video length. Seek manually.');
    }
  }
  return index.Picks;
}

export function moments(choose, clock) {
  const el = id => document.getElementById(id);
  const panel = el('moments'), list = el('suggestions'), hint = el('indexHint');
  const input = el('indexFile');
  let current;
  el('loadIndex').onclick = () => input.click();
  input.onchange = async () => {
    const selected = input.files[0];
    const media = current;
    input.value = '';
    if (!selected || !media) return;
    try {
      if (selected.size > 4096) throw Error();
      const index = JSON.parse(await selected.text());
      if (media === current) render(index);
    } catch {
      if (media === current) hint.textContent = 'Cannot read this file. Choose the small .markers.json download.';
    }
  };
  function render(index) {
    list.replaceChildren();
    if (!index) {
      hint.textContent = 'Have a saved markers file? Load it here or choose a decision by hand.';
      return;
    }
    try {
      const picks = verifiedPicks(index, current.file, current.duration);
      hint.textContent = picks.length ? 'Choose an estimated pause point. Check the play and adjust as needed.' :
        'No reliable markers. Seek manually.';
      if (index.Gaps) hint.textContent += ' Some game data was unavailable.';
      for (const point of picks) {
        const button = document.createElement('button');
        button.type = 'button';
        const at = document.createElement('strong');
        at.textContent = clock(point.VideoMS);
        const kind = document.createElement('span');
        kind.textContent = labels[point.Kind];
        button.append(at, kind);
        button.onclick = () => {
          for (const b of list.children) b.setAttribute('aria-pressed', String(b === button));
          choose(point);
        };
        list.append(button);
      }
    } catch (err) { hint.textContent = err.message; }
  }
  return {
    load(file, duration, index) {
      current = {file, duration};
      panel.hidden = false;
      render(index);
    },
    clear() {
      current = null;
      panel.hidden = true;
      list.replaceChildren();
    }
  };
}
