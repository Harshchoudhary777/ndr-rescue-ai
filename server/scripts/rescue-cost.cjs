// Node 22. Example defaults are the 300-case replay's correct recovery actions.
const {parseArgs} = require('node:util');
const {values} = parseArgs({options:{
  actions:{type:'string'}, cost:{type:'string'}, rescues:{type:'string'}
}});
function count(s) {
  if (!/^\d+$/.test(s) || !Number.isSafeInteger(Number(s))) throw Error('Expected a nonnegative integer');
  return Number(s);
}
const actions=count(values.actions ?? '183');
const rescues=values.rescues===undefined ? null : count(values.rescues);
if (rescues!==null && rescues>actions) throw Error('Verified rescues exceed recovery actions');
if (values.cost!==undefined && !/^\d+(\.\d{1,2})?$/.test(values.cost)) throw Error('Enter INR with up to two decimal places');
const paise=values.cost===undefined ? null : Math.round(Number(values.cost)*100);
if (paise!==null && !Number.isSafeInteger(paise)) throw Error('Cost out of range');
const per=n=>paise===null || !n ? null : Number((paise/(100*n)).toFixed(2));
console.log(JSON.stringify({
  scope:values.actions===undefined?'pilot replay reference, 183 actions':'user-supplied cohort',
  actions, verifiedRescues:rescues, spendINR:paise===null?null:paise/100,
  costPerActionINR:per(actions), costPerVerifiedRescueINR:per(rescues),
  minimumRescuesAtTenINR:paise===null?null:Math.ceil(paise/1000),
  meetsVerifiedTarget:paise===null || !rescues?null:paise<=1000*rescues,
  actionBasedCeilingINR:10*actions
},null,2));
