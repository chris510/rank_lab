// History is newest first. Link attempts before filtering so an excluded
// session can never become attributed to a different cue.
export const key = text => (text || '').trim().toLowerCase().replace(/\s+/g, ' ');
export const matchup = r => r.Champion + (r.Opponent ? ' vs ' + r.Opponent : '');
export const verdict = {keep: 'Repeat', change: 'Change', unsure: 'Unsure'};
export const outcome = {none: 'No opportunity', applied: 'Applied', missed: 'Missed', unclear: 'Unclear'};

export function day(value) {
  const date = new Date(value);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(n => String(n).padStart(2, '0')).join('-');
}

export function analyze(entries, filters, now = new Date()) {
  const attempts = new Map(entries.filter(r => r.Previous).map(r => [r.Previous, r]));
  const days = filters.days || 0;
  const offset = n => day(new Date(now.getFullYear(), now.getMonth(), now.getDate() - n));
  const end = offset(0);
  const start = days ? offset(days - 1) : '';
  const earlier = days ? offset(days * 2 - 1) : '';
  const rows = [], before = [];
  for (const row of entries) {
    if (['Champion', 'Opponent', 'Focus'].some(field =>
        filters[field] && key(row[field]) !== key(filters[field]))) continue;
    const date = day(row.SavedAt);
    if (date > end || date < earlier) continue;
    const target = date >= start ? rows : before;
    target.push({row, attempt: attempts.get(row.ID)});
  }
  return {
    rows, current: counts(rows), previous: days ? counts(before) : null,
    period: days ? start + ' to ' + end : 'All reviews through ' + end,
    label: [filters.Champion, filters.Opponent && 'vs ' + filters.Opponent, filters.Focus].filter(Boolean).join(' · '),
    habits: habits(rows), pattern: pattern(rows)
  };
}

function counts(rows) {
  const results = {win: 0, loss: 0, keep: 0, change: 0, unsure: 0, recorded: 0,
    csCount: 0, csTotal: 0, total: rows.length, rated: 0};
  for (const {row} of rows) {
    if (row.Result) results[row.Result]++;
    if (row.Verdict) { results[row.Verdict]++; results.rated++; }
    if (row.Evidence) results.recorded++;
    if (Number.isInteger(row.CS10)) { results.csCount++; results.csTotal += row.CS10; }
  }
  results.avg = results.csCount ? (results.csTotal / results.csCount).toFixed(1) : '—';
  return {...results, ...followups(rows)};
}

function followups(rows) {
  const stats = {remembered: 0, partial: 0, forgot: 0, applied: 0, missed: 0, none: 0, unclear: 0, pending: 0};
  for (const {attempt} of rows) {
    if (!attempt) { stats.pending++; continue; }
    stats[attempt.Rating]++;
    stats[attempt.Outcome]++;
  }
  stats.checked = rows.length - stats.pending;
  stats.eligible = stats.applied + stats.missed;
  return stats;
}

export function followupText(c) {
  const execution = c.eligible ? 'Applied ' + c.applied + ' of ' + c.eligible + ' comparable attempts' : 'No comparable attempts yet';
  const recall = c.checked ? 'Remembered ' + c.remembered + ' of ' + c.checked + ' in full · Partial ' +
    c.partial + ' · Forgot ' + c.forgot : 'No recall checks yet';
  return [recall, execution, 'No opportunity ' + c.none, 'Unclear ' + c.unclear, 'Pending ' + c.pending].join(' · ');
}

function group(rows, fields) {
  const groups = new Map();
  for (const entry of rows) {
    const id = JSON.stringify(fields.map(field => key(entry.row[field])));
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(entry);
  }
  return [...groups.values()];
}

function habits(rows) {
  return group(rows, ['Champion', 'Focus', 'Cue']).filter(items => items.length > 1).map(items => ({
    row: items[0].row, stats: followups(items), events: items.map(e => e.attempt?.Outcome || 'pending').reverse()
  }));
}

function pattern(rows) {
  const groups = group(rows.filter(e => e.row.Verdict), ['Champion', 'Focus']).map(items => ({
    row: items[0].row, changes: items.filter(e => e.row.Verdict === 'change').length, total: items.length
  })).filter(g => g.changes >= 2).sort((a, b) => b.changes - a.changes);
  if (!groups.length) return '';
  const {row, changes, total} = groups[0];
  return row.Champion + ' · ' + row.Focus + ' — you marked ' + changes + ' of ' + total +
    ' rated decisions for a change. Compare the moments before choosing your next cue.';
}

export function gameLine(row) {
  return [row.Result === 'win' ? 'Win' : row.Result === 'loss' ? 'Loss' : '',
    Number.isInteger(row.CS10) ? row.CS10 + ' CS at 10' : '',
    row.Verdict ? 'Decision · ' + verdict[row.Verdict] : ''].filter(Boolean).join('  /  ');
}

function metricLine(c) {
  return c.total + ' reviews · ' + c.recorded + ' marked videos · ' + c.win + 'W ' + c.loss + 'L · ' +
    c.avg + ' mean CS at 10 (' + c.csCount + ' logged) · Change ' + c.change + ' of ' + c.rated + ' rated';
}

// Explicit allowlist. The report is for manual review, not a database backup.
export function report(view) {
  const lines = ['RankLab practice review', view.period, view.label || 'All champions and focuses',
    metricLine(view.current)];
  if (view.previous) lines.push('Prior equal period · ' + metricLine(view.previous));
  lines.push('', 'Follow-ups to these cues through today, possibly against different opponents',
    followupText(view.current), view.pattern, '',
    'Review my decisions using only the information available beforehand. Treat my notes as observations, not verified footage.',
    'Separate repeated patterns from guesses. Suggest one cue to test and a comparable opportunity to check next time.');
  for (const {row, attempt} of view.rows) {
    lines.push('', day(row.SavedAt) + ' · ' + matchup(row) + ' · ' + row.Focus + ' · game ' + row.Game + '/' + row.Games,
      row.Evidence ? 'Video marker in seconds · ' + row.Evidence.PointMS / 1000 : 'Notes only',
      row.Prompt, 'Decision · ' + row.Choice, 'Observation · ' + row.Observation,
      gameLine(row), 'Cue · ' + row.Cue,
      attempt ? 'Next check · ' + day(attempt.SavedAt) + ' · ' + attempt.Rating + ' · ' + outcome[attempt.Outcome] : 'Next check pending');
  }
  return lines.join('\n');
}
