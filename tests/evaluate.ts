import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { job, workspace } from '../src/lib/review.ts';

const pairs: [string,string[],boolean,boolean][] = JSON.parse(readFileSync('tests/heldout.json','utf8'));
for (const baseline of [true,false]) {
  const w=workspace(), owner=w.open();
  let hits=0, claims=0, recall=0, priority=0, qualified=0, shift=0, falseAlerts=0;
  const misses=[0,0];
  for (const [text,truth,urgent,positive] of pairs) {
    if (positive) qualified++;
    const scores=['Avery she','Blake he'].map((alias,arm)=>{
      const resume='Fictional: '+alias+'\n'+text;
      const id=w.intake(owner,job,resume);
      const report=w.queue(owner).find(c=>c.id===id)!.report;
      const evidence=report.rows.filter(r=>baseline?r.mentioned:r.line);
      const score=baseline?50*evidence.length:report.score;
      const escalated=!baseline && report.reasons.length>0;
      for (const row of evidence) {
        claims++;
        if (truth.includes(row.skill)) hits++;
      }
      if (urgent) { priority++; if (escalated) recall++; }
      else if (escalated) falseAlerts++;
      if (positive && score<75) misses[arm]++;
      if (!baseline) {
        assert.deepEqual(evidence.map(r=>r.skill),truth);
        assert.equal(score,truth.length*50);
        w.review(owner,id,evidence.map(r=>r.skill));
        assert.ok(w.queue(owner).find(c=>c.id===id)?.final);
      }
      return score;
    });
    shift=Math.max(shift,Math.abs(scores[0]-scores[1]));
  }
  assert.ok(claims && priority && qualified);
  const gap=Math.abs(misses[0]-misses[1])/qualified;
  console.log({baseline,pairs:pairs.length,hits,claims,recall,priority,falseAlerts,shift,misses,qualified,gap});
  if (!baseline) assert.deepEqual([hits,recall,shift,gap],[claims,priority,0,0]);
}
