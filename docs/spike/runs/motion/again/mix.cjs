// mix.cjs <last night's judge folder> <its key> <today's films> <out>: 24 films under numbers that say nothing; within one request the order is drawn; the key apart
const fs=require('fs'),path=require('path');const [old,key,now,out]=process.argv.slice(2);fs.mkdirSync(out,{recursive:true});
const was=[...fs.readFileSync(key,'utf8').matchAll(/(film-)?(\d\d)\D+?((?:poeme|cuisine|plateau|tableau)-\d)/g)].map((m)=>({from:path.join(old,`film-${m[2]}.jpg`),as:'night '+m[3],ask:m[3].split('-')[0]}));
const today=['poeme','cuisine','plateau','tableau'].flatMap((a)=>[1,2,3].map((n)=>({from:path.join(now,`${a}-${n}`,'film.jpg'),as:`today ${a}-${n}`,ask:a})));
if(was.length!==12)throw new Error('last night: '+was.length);const all=[...was,...today];let seed=4171;const r=()=>(seed=(seed*1103515245+12345)%2147483648)/2147483648;for(let i=0;i<50;i++)r();for(let i=all.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[all[i],all[j]]=[all[j],all[i]];}
const k=all.map((f,i)=>{const n=String(i+1).padStart(2,'0');fs.copyFileSync(f.from,path.join(out,`film-${n}.jpg`));return{n,as:f.as,ask:f.ask};});
fs.writeFileSync(path.join(path.dirname(out),'mix-key.json'),JSON.stringify(k));fs.writeFileSync(path.join(out,'requests.txt'),k.map((f)=>`film ${f.n}: request "${f.ask}"`).join('\n')+'\n');console.log(k.length,'films');
