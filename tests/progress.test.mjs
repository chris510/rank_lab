import test from 'node:test';
import assert from 'node:assert/strict';
import {analyze, day, report} from '../web/progress.mjs';

function review(id, ago, extra = {}) {
  return {
    ID: String(id), Previous: id > 1 ? String(id - 1) : '',
    SavedAt: new Date(2026, 2, 10 - ago, 1).toISOString(),
    Champion: 'Zed', Focus: 'Trading', Opponent: 'Ahri', Cue: 'Watch river',
    Games: 1, Game: 1, Prompt: 'Which way out?', Choice: 'Wait', Observation: 'No vision',
    ...(id > 1 ? {Rating: 'remembered', Outcome: 'applied'} : {}),
    ...extra
  };
}
const now = new Date(2026, 2, 10, 20);

test('rolling local dates include today and six previous days, even through DST', () => {
  const rows = [0, 6, 7, 13, 14].map((ago,i) => review(5 - i, ago));
  const view = analyze(rows, {days: 7}, now);
  assert.equal(view.period, '2026-03-04 to 2026-03-10');
  assert.equal(view.current.total, 2);
  assert.equal(view.previous.total, 2);
  assert.equal(day(view.rows[1].row.SavedAt), '2026-03-04');
  assert.equal(analyze(rows, {days: 28}, now).current.total, 5);
});

test('missing fields are not zero and follow-ups join by predecessor before filtering', () => {
  const rows = [
    review(4, 0, {Opponent:'Lux', Outcome:'none', Observation:'Private', Rating:'forgot'}),
    review(3, 2, {CS10:0, Result:'loss', Verdict:'change', Outcome:'missed'}),
    review(2, 4, {Champion:'Akali', Rating:'partial', Outcome:'unclear'}),
    review(1, 6, {CS10:70, Result:'win', Verdict:'change', Evidence:{Name:'private.mp4',PointMS:97500}})
  ];
  const view = analyze(rows,{Champion:' zed ',Opponent:'AHRI'},now);
  const c = view.current;
  assert.equal(c.total, 2);
  assert.equal(c.avg,'35.0');
  assert.equal(c.win,1);
  assert.equal(c.partial,1);
  assert.equal(c.forgot,1);
  assert.equal(c.eligible,0);
  assert.equal(c.pending,0);
  assert.equal(c.none,1);
  assert.equal(c.unclear,1);
  assert.match(view.pattern,/2 of 2/);
  assert.deepEqual(view.habits[0].events, ['unclear','none']);
  const full = analyze(rows,{},now);
  assert.equal(full.current.csCount,2);
  assert.equal(full.current.avg,'35.0');
  assert.equal(full.current.missed,1);
  assert.equal(full.current.pending,1);
  assert.doesNotMatch(report(view), /private|Lux|Akali/i);
  assert.match(report(view),/97\.5/);
});

test('a changed focus or cue starts a separate habit', () => {
  const view = analyze([review(4,0,{Focus:'Rotations'}), review(3,1,{Cue:'Leave lane'}),
    review(2,2,{Cue:'watch  river '}), review(1,3)],{},now);
  assert.equal(view.habits.length,1);
  assert.deepEqual(view.habits[0].events,['applied','applied']);
  assert.equal(view.current.avg,'—');
  assert.equal(view.pattern,'');
  assert.equal(analyze([],{},now).current.eligible,0);
});

import {sampleTimes} from '../web/frames.mjs';

test('sample offsets are bounded near either edge of the video', () => {
  assert.deepEqual(sampleTimes({PointMS:0,DurationMS:500},'micro'),[0]);
  assert.deepEqual(sampleTimes({PointMS:50200,DurationMS:51000},'macro'),[5200,30200,45200,50200]);
  assert.deepEqual(sampleTimes({PointMS:3000,DurationMS:5000},'micro'),[0,1500,2500,3000,3500,4500]);
});
