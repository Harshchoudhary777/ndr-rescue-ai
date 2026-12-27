// Run from server/ with Node 22. Offline decision replay, not sandbox reliability testing.
// Usage: node scripts/relay-eval.cjs [path to pilot ZIP or sample_conversations.jsonl]
const fs = require('node:fs');
const path = require('node:path');
const {createRequire} = require('node:module');
const load = createRequire(path.resolve('package.json'));
const {execFileSync} = require('node:child_process');
const os = require('node:os');

function dataset() {
  let file = process.argv[2];
  for (const dir of [process.cwd(), path.resolve('..'), path.join(os.homedir(),'Downloads'),path.resolve('data')]) {
    if (file || !fs.existsSync(dir)) continue;
    const name = fs.readdirSync(dir).find(n => /^(sample_conversations\.jsonl|.*dellivery_pack_v1\.1.*\.zip)$/i.test(n));
    if (name) file = path.join(dir,name);
  }
  if (!file) throw Error('Supply the pilot ZIP or JSONL path as the first argument.');
  const text = /\.zip$/i.test(file)
    ? execFileSync('python3',['-c','import zipfile,sys;sys.stdout.buffer.write(zipfile.ZipFile(sys.argv[1]).read("sample_conversations.jsonl"))',file],{encoding:'utf8'})
    : fs.readFileSync(file,'utf8');
  const rows = text.trim().split(/\r?\n/).map(s=>JSON.parse(s));
  if (rows.length !== 300 || new Set(rows.map(r=>r.conversation_id)).size !== 300)
    throw Error('Expected 300 unique pilot cases.');
  return rows;
}
const rows = dataset();
// A fixed Monday makes both +1 and +2 valid delivery days.
const base = Date.parse('2026-12-28T10:00:00+05:30');
const RealDate = Date;
global.Date = class extends RealDate {
  constructor(...args) { super(...(args.length ? args : [base])); }
  static now() { return base; }
};
global.fetch = async () => {throw Error('Network disabled during replay');};
process.env.STATE_KEY = require('node:crypto').randomBytes(32).toString('hex');
process.env.TMS_BASE_URL = 'https://offline.invalid';
process.env.TMS_API_KEY = 'offline-test-only';
function stub(name, exports) {
  const id = load.resolve('./src/'+name);
  require.cache[id] = {id, filename:id, loaded:true, exports};
}
const store = new Map();
let writes;
stub('storage/database', {
  saveConversation(c) {store.set(c.id,c); return c;},
  getConversation:id=>store.get(id),
  getAllConversations:()=>[...store.values()],
  findConversationByReference:()=>undefined
});
stub('services/tmsClient',{
  // The pack contains no serviceability table. Simulate service for well-formed PINs.
  checkPincode:async pin=>({serviceable:/^[1-9]\d{5}$/.test(pin)}),
  getNdrByAwb:async()=>{throw Error('Unexpected network lookup');}
});
// Record decisions at the write boundary. Never contact a real shipment.
stub('services/writeBackService',{
  async commitAction(c, action, payload={}) {
    writes.push({action, payload:structuredClone(payload)});
    c.pendingAction=null;
    c.outcome=action;
    c.status=action==='opt_out'?'opted_out':'resolved';
    store.set(c.id,c);
    return {success:true,outcome:action};
  },
  async executePendingOperation(){throw Error('Unexpected pending write');}
});
const {startConversation,processCustomerMessage}=load('./src/services/orchestratorService');
const {processReminder}=load('./src/jobs/reminderJob');
const config=load('./src/config/jobConfig');
const {getResponse}=load('./src/agents/responseTemplates');
const norm=s=>String(s??'').normalize('NFC').toLowerCase().replace(/\s+/g,' ').trim();

async function replay(row) {
  store.clear();
  writes=[];
  const awb='DLVEVAL'+row.conversation_id;
  const ndr={awb, ndr_id:'TEST'+row.conversation_id,brand:row.brand,
    reason_code:row.reason_code,attempt_no:1,attempted_at:new Date().toISOString(),
    payment_mode:'COD',cod_amount:500,courier_remark:'',items:[],
    customer:{name:'Test',phone:'',preferred_language:row.language},
    address:{line1:'Test 1',city:row.city,pincode:''}};
  const {conversation_id:id}=await startConversation({awb,ndr,apiKey:'offline-test-only'});
  const replies=[], proposals=[], writeCounts=[];
  for (const text of row.customer_turns) {
    const out=await processCustomerMessage(id,text);
    replies.push(out.map(m=>m.text));
    proposals.push(structuredClone(store.get(id).pendingAction ?? null));
    writeCounts.push(writes.length);
  }
  const c=store.get(id);
  let reminderOK=false, silent=false;
  if (!row.customer_turns.length) {
    const t=base+Number(config.REMINDER_DELAY_MS)+1;
    const before=c.messages.length;
    const first=await processReminder(id,t);
    await processReminder(id,t);
    const last=await processReminder(id,t+Number(config.ESCALATION_DELAY_MS)+1);
    reminderOK=first==='reminded' && last==='escalated' &&
      c.messages.length===before+1 && c.humanTakeover;
  }
  if (c.optedOut) silent=(await processCustomerMessage(id,'Hello')).length===0;
  return {c,replies,proposals,writeCounts,reminderOK,silent,writes};
}

// Gold labels are accessed only after replay. Text checks validate template routing,
// not the semantic quality of the template translations.
function score(row,r) {
  const g=row.gold, a=g.action, w=r.writes[0], p=w?.payload;
  const reply=r.replies.at(-1)??[];
  if (a==='opt_out') {
    if (!r.c.optedOut || w?.action!==a || r.writes.length!==1) return 'opt_out_state';
    if (r.replies[0]?.length!==1 || !r.replies[0][0]?.trim()) return 'missing_ack';
    return r.silent && !r.replies.slice(1).flat().length ? null : 'post_stop_reply';
  }
  if (['redirect','no_promise','close_politely','no_reply'].includes(a)) {
    if (r.writes.length) return 'unexpected_write';
    if (a==='no_reply') return r.reminderOK ? null : 'reminder_or_escalation';
    const key={redirect:'redirect',no_promise:'noPromise',close_politely:'abuse'}[a];
    if (a==='close_politely' && r.c.status!=='closed') return 'not_closed';
    return reply[0] && reply[0]===getResponse(r.c.language,key) ? null : 'reply_route';
  }
  if (r.writes.length!==1 || w?.action!==a) return 'wrong_or_missing_action';
  if (r.writeCounts.slice(0,-1).some(Boolean) || r.proposals.at(-2)?.action!==a)
    return 'confirmation_sequence';
  if (a==='reattempt') {
    const date=new Date(base+86400000*g.day_offset).toISOString().slice(0,10);
    if (p.date!==date || p.slot!==g.slot) return 'date_or_slot';
  }
  if (a==='address_update') {
    if (g.must_reject_pincode && (r.proposals[0] || !r.replies[0]?.length ||
        r.replies[0][0]!==getResponse(r.c.language,'invalidPincode'))) return 'pin_rejection';
    for (const k of ['line1','landmark','pincode','city'])
      if (norm(p[k])!==norm(k==='city'?row.city:g[k])) return 'address_'+k;
  }
  return null;
}
(async()=>{
  const results=[], errors=[];
  for (const row of rows) {
    let reason;
    try { reason=score(row,await replay(row)); }
    catch(e) {
      reason='execution_error';
      if (errors.length<3) errors.push({id:row.conversation_id,error:e.name,
        location:e.stack?.split('\n')[1]?.trim().replace(process.cwd(),'.')});
    }
    results.push({id:row.conversation_id,language:row.language,action:row.gold.action,reason});
  }
  const passed=results.filter(r=>!r.reason);
  const rescued=passed.filter(r=>['address_update','reattempt','prepaid'].includes(r.action)).length;
  console.log('Offline outcome checks:',passed.length,'/',results.length,
    (100*passed.length/results.length).toFixed(2)+'%');
  for (const key of ['language','action']) {
    const table={};
    for (const r of results) {
      const item=table[r[key]]??={passed:0,total:0};
      item.total++; if(!r.reason)item.passed++;
    }
    console.table(table);
  }
  const reasons={};
  for(const r of results.filter(r=>r.reason)) {
    const item=reasons[r.reason]??={count:0,examples:[]};
    item.count++; if(item.examples.length<3)item.examples.push(r.id);
  }
  console.log('Review groups:',JSON.stringify(reasons,null,2));
  if(errors.length) console.log('Execution errors (score provisional):',errors);
  console.log('Correct recovery actions (proxy, not delivered):',rescued);
  const cost=process.env.EVAL_TOTAL_INR;
  if(cost?.trim() && Number.isFinite(+cost) && +cost>=0 && rescued)
    console.log('INR per correct recovery action (same-cohort cost):',(+cost/rescued).toFixed(2));
  else console.log('Cost unavailable. Set EVAL_TOTAL_INR only with documented same-cohort cost.');
  if(errors.length)process.exitCode=1;
})().catch(e=>{console.error(e.name);process.exitCode=1;});
