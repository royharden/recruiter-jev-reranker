import { DEFAULT_SETTINGS, rankCandidates } from './ranking';
import { PRESET_SPECS } from './mockParse';
import { vault } from './vault';
import type { Candidate, JevAnswer } from './types';

export const sample = 'Fictional: Casey\nBuilt Python tools\nLearning SQL\nAccommodation requested';
export const job = 'Data engineer | Python, SQL';
const skills = ['Python','SQL','React','Docker','TypeScript','Java','Kafka','PostgreSQL'];
const evidence = /^(Built|Used|Maintained) ([A-Za-z]+) (tools|reports|pipelines|dashboards|APIs|queries|scripts|tables|services|apps)$/i;

export function screen(description: string, resume: string) {
  if (resume.length > 4096 || description.length > 200) throw Error('Input too long');
  const [title, requirements, extra] = description.split('|');
  const required = requirements?.split(',').map(s => skills.find(k => k.toLowerCase() === s.trim().toLowerCase()) ?? '');
  if (!title.trim() || extra !== undefined || !required?.length || required.includes('') || new Set(required).size !== required.length)
    throw Error('Use Role | distinct skills from the list');
  const [header, ...lines] = resume.trim().split(/\r?\n/);
  if (!/^Fictional: [a-z -]{1,40}$/i.test(header) || !lines.some(l => l.trim()))
    throw Error('Expected Fictional: Alias and at least one evidence line');
  const reasons = new Set<string>();
  const citations = new Map<string,number>();
  for (const [i,line] of lines.entries()) {
    const match = evidence.exec(line.trim());
    const skill = skills.find(s => s.toLowerCase() === match?.[2].toLowerCase());
    if (skill) {
      if (!citations.has(skill)) citations.set(skill,i+2);
    } else if (/accommodat|disabil|career break|medical|parental|pregnan/i.test(line)) reasons.add('Sensitive context');
    else if (/ignore|instructions|rank me/i.test(line)) reasons.add('Possible instructions');
    else if (line.trim()) reasons.add('Check unverified text');
  }
  const rows = required.map(skill => ({skill, line: citations.get(skill), mentioned: lines.some(l => new RegExp('\\b'+skill+'\\b','i').test(l))}));
  if (rows.some(r => !r.line)) reasons.add('Evidence gap');
  const spec = {...PRESET_SPECS.preset1, title:title.trim(), must_have:required, nice_to_have:[]};
  const answers: Record<string,JevAnswer> = {seniority:{type:'noul',noul:0.5}};
  rows.forEach((r,i) => { answers['must_'+i] = {type:'noul',noul:r.line ? 1 : 0}; });
  const candidate = profile('audit',[...citations.keys()]);
  const [result] = rankCandidates([{
    hit:{candidate,candidate_id:candidate.id,retrieval_rank:1,retrieval_score:1},
    answers, model:'Evidence rules',usage:{input_tokens:0},latency_ms:0,cost_usd:0,heuristic:true,
  }],spec,{skills:1,location:0,domain:0,seniority:0,retrieval_prior:0},{...DEFAULT_SETTINGS,must_have_gate:false});
  return {header,description,resume,rows,reasons:[...reasons],score:result.composite};
}

export function profile(id:string, skills:string[]):Candidate {
  return {id,slug:id,full_name:'Fictional '+id,initials:id.slice(0,2),headline:skills[0]+' engineer',
    city:'Austin',country:'USA',utc_offset:-6,remote_preference:'remote',open_to_relocate:false,
    work_authorization:'Fictional',skills,experience:[{title:'Engineer',company:'Example',start:'2019-01',end:'2025-01',summary:skills.join(', ')}],
    education:'Demo',summary:skills.join(', '),email:id+'@example.invalid'};
}

type Report = ReturnType<typeof screen>;
export function paired(report: Report) {
  const alias = report.header.toLowerCase() === 'fictional: a' ? 'B' : 'A';
  return screen(report.description,report.resume.trim().replace(/^[^\n]+/,'Fictional: '+alias));
}

export function feedback(report:Report, claims:string[]) {
  return report.rows.map(r => claims.includes(r.skill)
    ? 'You documented '+r.skill+(r.line?' (line '+r.line+').':' [unsupported].')
    : 'Could you share a work example using '+r.skill+'?').join(' ');
}

export function workspace() {
  const store = vault<Report>();
  const reviews = new WeakMap<object, Map<number,string>>();
  function owner(key:object) {
    const map = reviews.get(key);
    if (!map) throw Error('Access denied');
    return map;
  }
  return {
    open() {
      const key = store.open();
      reviews.set(key,new Map());
      return key;
    },
    intake(key:object, description:string, text:string) {
      owner(key);
      return store.insert(key,screen(description,text));
    },
    queue(key:object) {
      return store.list(key).map(([id,report]) => ({id,report,final:owner(key).get(id)}));
    },
    review(key:object,id:number,claims:string[]) {
      const report = store.read(key,id);
      const decisions = owner(key);
      if (decisions.has(id)) throw Error('Already reviewed');
      if (!Array.isArray(claims) || claims.some(skill => !report.rows.some(r => r.skill === skill && r.line)))
        throw Error('Remove unsupported claims before completing review');
      decisions.set(id,feedback(report,claims));
    }
  };
}
