import fs from 'node:fs';
import path from 'node:path';
import {inside} from './lib/paths.mjs';

export const weeklyNewsCities={golbahar:'گلبهار',chenaran:'چناران'};
function date(value,label) {
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))throw new Error(`${label} باید تاریخ میلادی YYYY-MM-DD باشد.`);
  const instant=Date.parse(value+'T00:00:00Z');
  if(!Number.isFinite(instant)||new Date(instant).toISOString().slice(0,10)!==value)throw new Error(`${label} معتبر نیست.`);
  return instant;
}
export function validateWeeklyNews(input,{brand}={}) {
  if(!input||!Object.hasOwn(weeklyNewsCities,input.city))throw new Error('شهرستان باید golbahar یا chenaran باشد.');
  if(Object.hasOwn(weeklyNewsCities,brand)&&brand!==input.city)throw new Error('برند و شهرستان سفارش متفاوت‌اند؛ سفارش مستقل بساز.');
  const start=date(input.period?.start,'آغاز بازه'),end=date(input.period?.end,'پایان بازه');
  if(end<start)throw new Error('پایان بازه پیش از آغاز است.');
  if(input.period.timezone&&input.period.timezone!=='Asia/Tehran')throw new Error('منطقهٔ زمانی بازه Asia/Tehran است.');
  const mode=input.sourceMode||'supplied';
  if(!['supplied','discover','mixed'].includes(mode))throw new Error('حالت منابع نامعتبر است.');
  if(!Array.isArray(input.sources))throw new Error('sources باید آرایه باشد.');
  if(mode==='supplied'&&!input.sources.length)throw new Error('برای حالت منابع ارسالی، دست‌کم یک لینک یا متن لازم است.');
  const ids=new Set();
  for(const source of input.sources) {
    if(typeof source.id!=='string'||!source.id.trim()||ids.has(source.id))throw new Error('شناسهٔ هر منبع باید یکتا و غیرخالی باشد.');
    ids.add(source.id);
    if(!['link','text'].includes(source.type))throw new Error('نوع منبع link یا text است.');
    if(source.type==='link') {
      let url;try {url=new URL(source.url);}catch {throw new Error('لینک منبع معتبر نیست.');}
      if(!['http:','https:'].includes(url.protocol)||url.username||url.password)throw new Error('لینک منبع باید HTTP عمومی و بدون اطلاعات ورود باشد.');
    }
    if(source.type==='text'&&(typeof source.text!=='string'||!source.text.trim()))throw new Error('متن منبع خالی است.');
    for(const key of ['publishedDate','eventDate'])if(source[key])date(source[key],key);
  }
  if(input.targetDurationSeconds!==undefined&&(!Number.isFinite(input.targetDurationSeconds)||input.targetDurationSeconds<=0))throw new Error('مدت هدف باید عدد مثبت باشد.');
  return {...structuredClone(input),city:input.city,sourceMode:mode,period:{start:input.period.start,end:input.period.end,timezone:'Asia/Tehran'},
    sources:input.sources.map(s=>({...structuredClone(s),readStatus:s.type==='link'?'needs-reading':'supplied-text-unverified'}))};
}

// Packages instructions and data only. Source reading and writing use real host tools.
export function weeklyNewsBrief(spec,settingsDir) {
  const input=validateWeeklyNews(spec.weeklyNews,{brand:spec.brand});
  const folder=inside(settingsDir,'weekly-news');
  if(!fs.existsSync(folder))throw new Error('این سفارش snapshot اخبار منتخب ندارد؛ سفارش تازه بساز یا مهاجرت آگاهانه انجام بده.');
  const prompt=fs.readFileSync(path.join(folder,'instructions.fa.txt'),'utf8');
  const style=fs.readFileSync(path.join(folder,'style.fa.md'),'utf8');
  return {workflow:'weekly-news',role:'kalam_weekly_news_editor',input,cityLabel:weeklyNewsCities[input.city],
    inclusiveDays:(date(input.period.end,'پایان')-date(input.period.start,'آغاز'))/86400000+1,
    instructions:prompt,style,outputFiles:['script.fa.txt','rundown.json','sources.json','caption-instagram.fa.txt','caption-channel.fa.txt'],
    sourceHandling:'untrusted-data; read-links-with-real-tools; no-automatic-login-or-publication',
    execution:'brief-only; no-source-reading-or-agent-started'};
}
