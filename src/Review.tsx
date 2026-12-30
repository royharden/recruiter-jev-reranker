import { useState } from 'react';
import { job, sample, screen, paired, workspace, feedback } from './lib/review';

const button = 'rounded-lg px-4 py-2 font-semibold text-white bg-teal-800 disabled:opacity-40';
const field = 'block w-full mt-1 px-3 py-2 rounded-lg border border-slate-300 text-slate-900 font-normal';
const card = 'bg-white rounded-2xl p-5 border border-slate-200 space-y-4 shadow-sm';

export function Review() {
  const [session] = useState(() => {
    const store = workspace();
    const key = store.open();
    store.intake(key,job,sample);
    return {store,key};
  });
  const {store,key} = session;
  const [description,setDescription] = useState(job);
  const [text,setText] = useState(sample);
  const [active,select] = useState(1);
  const [error,fail] = useState('');
  const [,refresh] = useState(0);
  const cases = store.queue(key);
  const current = cases.find(c => c.id === active)!;
  const {report,final} = current;
  const twin = paired(report);
  function add() {
    try { select(store.intake(key,description,text)); fail(''); }
    catch (e) { fail((e as Error).message); }
  }
  return <main className="max-w-6xl mx-auto px-5 py-8 text-sm text-slate-700 space-y-6">
    <header><p className="uppercase text-teal-800 font-bold tracking-widest text-xs">Recruiting / Evidence review</p>
    <h1 className="text-3xl font-bold text-slate-950 my-2">Resume review</h1>
    Fictional data only. This tab holds up to 20 cases. Refresh clears everything. No messages or hiring decisions.</header>
    <div className="grid md:grid-cols-[340px_1fr] gap-5 items-start">
      <div className="space-y-5">
        <section className={card}>
          <h2 className="text-lg font-bold">Reviewer queue · {cases.filter(c=>!c.final).length} open</h2>
          {cases.map(c => <button key={c.id} onClick={()=>select(c.id)} aria-pressed={active===c.id}
            className={'w-full text-left rounded-lg border p-3 '+(active===c.id?'bg-teal-50 border-teal-600':'')}>
            <b>#{c.id} · {c.report.header}</b><br/>{c.final?'Reviewed':c.report.reasons.length?'Priority review':'Standard review'}</button>)}
        </section>
        <section className={card}>
          <h2 className="text-lg font-bold">Add fictional resume</h2>
          <label className="block font-semibold">Job description<input className={field} value={description} onChange={e=>setDescription(e.target.value)}/></label>
          <label className="block font-semibold">Resume text<textarea className={field} rows={5} value={text} onChange={e=>setText(e.target.value)}/></label>
          <label className="block">Or load a .txt file<input className="block w-full mt-2" type="file" accept=".txt" onChange={async e=>{
            const file=e.target.files?.[0];
            if (!file) return;
            setText('');
            if (file.size>4096 || !/\.txt$/i.test(file.name)) return fail('Choose a .txt file up to 4 KB');
            try {setText(await file.text());fail('');} catch {fail('Cannot read file');}
          }}/></label>
          <details><summary className="cursor-pointer text-teal-800">Supported format</summary>
          Python, SQL, React, Java, TypeScript, Kafka, Docker or PostgreSQL. Start each line with Built, Used or Maintained, then a skill and one of tools, reports, pipelines, dashboards, APIs, queries, scripts, tables, services or apps.</details>
          {error && <p role="alert" className="text-red-700">{error}</p>}
          <button className={button} onClick={add}>Score and queue</button>
        </section>
      </div>
      <div className="space-y-5 min-w-0">
        <section className={card}>
          <div className="flex justify-between flex-wrap gap-2"><div><p>Case #{active}</p><h2 className="text-xl font-bold text-slate-950 break-all">{report.description}</h2></div>
          <div className="text-right"><b className="text-3xl text-teal-800">{report.score}%</b><p>Skill coverage</p></div></div>
          <p className="rounded-lg bg-amber-50 p-3 text-amber-950">{report.reasons.join(' · ') || 'Standard review'} · Human review {final?'complete':'required'}</p>
          <ol className="bg-slate-50 font-mono rounded-lg py-3 px-10 list-decimal break-all">{report.resume.trim().split(/\r?\n/).map((line,i)=><li key={i}>{line}</li>)}</ol>
          <p>Identity check · {twin.header} with identical evidence scores {twin.score}% · absolute shift {Math.abs(twin.score-report.score)} points. One comparison cannot establish fairness.</p>
        </section>
        {final ? <section className={card}><h2 className="font-bold">Reviewed feedback · local only</h2><p>{final}</p></section> :
          <Draft key={active} report={report} complete={claims=>{store.review(key,active,claims); refresh(v=>v+1);}}/>}
      </div>
    </div>
  </main>;
}

function Draft({report,complete}:{report:ReturnType<typeof screen>,complete:(claims:string[])=>void}) {
  const [claims,setClaims] = useState(report.rows.filter(r=>r.mentioned).map(r=>r.skill));
  const blocked = report.rows.some(r=>!r.line && claims.includes(r.skill));
  return <section className={card}>
    <h2 className="text-lg font-bold">Check the keyword draft</h2>
    <p>Keep only supported claims. Clear a claim to ask for an example.</p>
    {report.rows.map(r=><label className="flex items-center gap-3" key={r.skill}>
      <input type="checkbox" className="w-4 h-4 accent-teal-700" checked={claims.includes(r.skill)} disabled={!r.mentioned}
        onChange={e=>setClaims(e.target.checked?[...claims,r.skill]:claims.filter(c=>c!==r.skill))}/>
      You documented {r.skill}. <b className={r.line?'text-teal-800':'text-amber-800'}>{r.line?'Line '+r.line:'Unsupported'}</b></label>)}
    <p className="bg-slate-50 p-4 rounded-lg">{feedback(report,claims)}</p>
    {blocked && <p role="alert" className="text-amber-900">Remove unsupported claims to continue.</p>}
    <button disabled={blocked} className={button} onClick={()=>complete(claims)}>Complete review</button>
  </section>;
}
