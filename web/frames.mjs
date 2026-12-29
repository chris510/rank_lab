// The sampled times are seek targets. Frame rate and keyframes can limit precision.
export function sampleTimes(e, mode) {
  const offsets = mode === 'micro' ? [-3000, -1500, -500, 0, 500, 1500] :
    [-45000, -20000, -5000, 0, 5000, 15000];
  return offsets.map(delta => e.PointMS + delta).filter(t => t >= 0 && t < e.DurationMS);
}

function waitFor(video, event, signal, start) {
  return new Promise((resolve, reject) => {
    const clean = () => {
      clearTimeout(timer);
      video.removeEventListener(event, ready);
      video.removeEventListener('error', fail);
      signal.removeEventListener('abort', fail);
    };
    const ready = () => { clean(); resolve(); };
    const fail = () => { clean(); reject(new Error('Video seek failed')); };
    const timer = setTimeout(fail, 8000);
    video.addEventListener(event, ready);
    video.addEventListener('error', fail);
    signal.addEventListener('abort', fail);
    if (signal.aborted) return fail();
    try { start(); } catch { fail(); }
  });
}

function stamp(ms) {
  return Math.floor(ms / 60000) + ':' + ((ms % 60000) / 1000).toFixed(3).padStart(6,'0');
}

async function draw(canvas, url, evidence, mode, signal) {
  const source = document.createElement('video');
  source.muted = true;
  source.preload = 'auto';
  try {
    await waitFor(source, 'loadeddata', signal, () => { source.src = url; });
    const times = sampleTimes(evidence, mode);
    if (!times.length) throw new Error('No valid samples');
    const width = 1280, height = 720, band = 50;
    const scale = Math.min(width / source.videoWidth, height / source.videoHeight);
    const w = source.videoWidth * scale, h = source.videoHeight * scale;
    const cols = Math.min(2, times.length);
    canvas.width = cols * width;
    canvas.height = Math.ceil(times.length / cols) * (height + band);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0a101b';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = 'bold 25px system-ui';
    for (const [i, ms] of times.entries()) {
      if (source.currentTime !== ms / 1000) {
        await waitFor(source, 'seeked', signal, () => { source.currentTime = ms / 1000; });
      }
      if (signal.aborted || source.readyState < 2) throw new Error('Frame unavailable');
      const x = i % cols * width, y = Math.floor(i / cols) * (height + band);
      const delta = (ms - evidence.PointMS) / 1000;
      const label = delta === 0 ? 'Decision' : Math.abs(delta) + (delta < 0 ? 's before' : 's after');
      ctx.fillStyle = delta === 0 ? '#70e2ff' : '#f3f7ff';
      ctx.fillText(stamp(ms) + '     ' + label, x + 20, y + 34);
      ctx.drawImage(source, x + (width - w) / 2, y + band + (height - h) / 2, w, h);
    }
  } finally {
    source.removeAttribute('src');
    source.load();
  }
}

export function framePreview(dialog, save) {
  const canvas = dialog.querySelector('canvas');
  const mode = dialog.querySelector('select');
  const status = dialog.querySelector('[role=status]');
  const download = dialog.querySelector('.primary');
  let current;
  dialog.querySelector('.close').onclick = () => dialog.close();
  dialog.onclose = () => {
    current?.abort();
    canvas.width = canvas.height = 0;
    download.onclick = mode.onchange = null;
  };
  return (video, evidence) => {
    video.pause();
    const url = video.src;
    const render = async () => {
      current?.abort();
      const task = current = new AbortController();
      canvas.hidden = download.disabled = true;
      status.textContent = 'Reading local frames…';
      try {
        await draw(canvas, url, evidence, mode.value, task.signal);
        if (task.signal.aborted) return;
        status.textContent = 'Approximate video times. Samples outside the recording are skipped.';
        canvas.hidden = download.disabled = false;
        download.onclick = () => {
          canvas.toBlob(blob => {
            if (task.signal.aborted) return;
            if (blob) save('ranklab-' + mode.value + '-' + evidence.PointMS + 'ms.jpg', blob, 'image/jpeg');
            else status.textContent = 'Could not create an image.';
          }, 'image/jpeg', 0.92);
        };
      } catch {
        if (!task.signal.aborted) status.textContent = 'Could not read the frames. Try another recording or continue with notes.';
      }
    };
    mode.onchange = render;
    dialog.showModal();
    render();
  };
}
