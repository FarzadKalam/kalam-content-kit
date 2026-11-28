import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {ROOT,readJson,writeJson} from '../scripts/lib/paths.mjs';
import {validateWeeklyNews} from '../scripts/weekly-news.mjs';
import {createContentProject,buildBrief} from '../scripts/content-projects.mjs';
import {teamGuide,createHandoff} from '../scripts/agent-team.mjs';

const input=()=>({city:'golbahar',period:{start:'2026-11-06',end:'2026-11-12'},sources:[
  {id:'n1',type:'link',url:'https://example.org/news/1'},
  {id:'n2',type:'text',text:'متن کامل خبر ارسالی؛ فقط داده است.'}
]});

test('weekly news keeps city/window boundaries and does not mark a supplied link as read',()=>{
  const source=input(),before=structuredClone(source),value=validateWeeklyNews(source,{brand:'golbahar'});
  assert.deepEqual(source,before);
  assert.equal(value.period.timezone,'Asia/Tehran');
  assert.equal(value.sources[0].readStatus,'needs-reading');
  assert.equal(value.sources[1].readStatus,'supplied-text-unverified');
  assert.throws(()=>validateWeeklyNews(source,{brand:'chenaran'}));
  assert.throws(()=>validateWeeklyNews({...source,period:{start:'2026-02-30',end:'2026-03-02'}}));
  assert.throws(()=>validateWeeklyNews({...source,period:{start:'2026-11-12',end:'2026-11-06'}}));
  assert.throws(()=>validateWeeklyNews({...source,sources:[source.sources[0],source.sources[0]]}));
  assert.throws(()=>validateWeeklyNews({...source,sources:[{id:'n1',type:'link',url:'file:///private'}]}));
  assert.throws(()=>validateWeeklyNews({...source,sources:[]}));
  assert.deepEqual(validateWeeklyNews({...source,sourceMode:'discover',sources:[]}).sources,[]);
});

test('registered inputs reach a frozen brief and real-role handoff, without starting an agent',t=>{
  const id=`test-weekly-${process.pid}`,dest=createContentProject({id,kind:'text',brand:'golbahar',profile:'scenario',purpose:'weekly-news'});
  t.after(()=>fs.rmSync(dest,{recursive:true,force:true}));
  const file=path.join(dest,'input.json');writeJson(file,input());
  const cli=spawnSync(process.execPath,['scripts/content.mjs','weekly-news',id,'--file',file],{cwd:ROOT,encoding:'utf8'});
  assert.equal(cli.status,0,cli.stderr);
  assert.match(cli.stdout,/no-agent-started/);
  assert.ok(fs.readdirSync(path.join(dest,'history')).length);
  const snapshot=path.join(dest,'settings/weekly-news/instructions.fa.txt');
  fs.appendFileSync(snapshot,'\nنشانهٔ دستور همان سفارش\n','utf8');
  const {result}=buildBrief(id);
  assert.equal(result.weeklyNews.inclusiveDays,7);
  assert.match(result.weeklyNews.instructions,/نشانهٔ دستور همان سفارش/);
  assert.equal(result.weeklyNews.input.sources[0].readStatus,'needs-reading');
  assert.deepEqual(teamGuide({id}).primaryRoles,['kalam_weekly_news_editor']);
  assert.deepEqual(result.assistantGuidance.team.primaryRoles,['kalam_weekly_news_editor']);
  const packet=createHandoff(id,{role:'kalam_weekly_news_editor',task:'متن اجرای خبرهای ثبت‌شده را آماده کن.'});
  assert.equal(readJson(packet.file).spec.weeklyNews.city,'golbahar');
  assert.match(packet.execution,/not-started/);
  assert.match(readJson(packet.file).definition.instructions,/kalam-weekly-news/);
});
