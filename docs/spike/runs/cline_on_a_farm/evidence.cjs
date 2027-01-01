// node evidence.cjs <outdir>: the results and the traffic facts, without this computer's paths and names
const fs=require('fs'),path=require('path'),os=require('os');const out=process.argv[2];
const clean=(s)=>{let t=s;for(const b of [__dirname,path.dirname(__dirname),os.homedir()])for(const v of [b,b.replace(/\\/g,'\\\\'),b.replace(/\\/g,'\\\\\\\\'),b.replace(/\\/g,'/')])t=t.split(v).join('~');
  return t.replace(/C:(\\\\|\\|\/)+Users(\\\\|\\|\/)+[A-Za-z0-9._-]+/gi,'~').split(os.hostname()).join('COMPUTER').replace(new RegExp(os.userInfo().username,'gi'),'person').replace(/scratchpad/g,'trial');};
fs.writeFileSync(path.join(out,'results.jsonl'),clean(fs.readFileSync('logs/results.jsonl','utf8').split('\n').filter(Boolean).join('\n')+'\n'));
const keep=['t','run','url','bytes','fields','msgs','img','in','cached','out','firstS','s','finish','status','atOnce','err'];let n=0;
const rows=[];for(const f of fs.readdirSync('logs').filter(x=>/^gate-.*\.jsonl$/.test(x)))for(const l of fs.readFileSync('logs/'+f,'utf8').trim().split('\n')){const r=JSON.parse(l);const o={farm:/84/.test(f)?'qwen4':/218/.test(f)?'glimmer':f.replace(/gate-|\.jsonl/g,'')};for(const k of keep)if(r[k]!==undefined)o[k]=r[k];o.tools=r.tools?.length;rows.push(JSON.stringify(o));n++;}
fs.writeFileSync(path.join(out,'traffic.jsonl'),clean(rows.join('\n')+'\n'));
const cmds=[];for(const f of fs.readdirSync('logs').filter(x=>/^hook-(glimmer|qwen4|nomodel)/.test(x)))for(const l of fs.readFileSync('logs/'+f,'utf8').trim().split('\n')){const h=JSON.parse(l);if(h.commands)h.commands.forEach((c,i)=>cmds.push(JSON.stringify({run:f.replace(/^hook-|\.jsonl$/g,''),command:c.slice(0,400),refused:h.refused?.[i]||undefined})));}
fs.writeFileSync(path.join(out,'commands.jsonl'),clean(cmds.join('\n')+'\n'));
console.log('requests',n,'commands',cmds.length);
const vib=[];for(const farm of ['glimmer','qwen4'])for(const rep of [1,2]){const f=`vibe-${farm}-${rep}/results.jsonl`;if(fs.existsSync(f))for(const l of fs.readFileSync(f,'utf8').trim().split('\n')){const r=JSON.parse(l);vib.push(JSON.stringify({farm,task:r.task,rep,s:Math.round(r.wallS),end:r.end?.reason,check:r.task==='question'?'by hand':r.check,steps:r.steps,thinkingChars:r.reasoningChars,calls:r.callNames,answer:r.task==='question'?r.finalText:undefined}));}}
fs.writeFileSync(path.join(out,'lolvibe.jsonl'),clean(vib.join('\n')+'\n'));console.log('LOL Vibe runs',vib.length);
