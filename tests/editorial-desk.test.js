'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const C = require('../admin/editor-core.js');
const existing = require('../content/briefings.json');
const testPost = {
  slug: 'editorial-desk-test', topic: 'Testing', title: 'Synthetic test headline',
  summary: 'This content is for a temporary test only. It must not be posted.',
  reviewedAt: '2025-06-01T12:00:00Z',
  sources: [{name: 'BBC',url:'https://www.bbc.com/news/test-fixture'}],
  body: ['## Test heading', '<script>alert(1)</script>', '> Quoted test text']
};
async function main() {
  assert.deepEqual(C.validateCollection(existing), []);
  assert.deepEqual(C.validate(testPost), []);
  assert.equal(C.slugify('A New — Éditorial post!'), 'a-new-editorial-post');
  for (const url of ['http://www.bbc.com/news/test','https://www.bbc.com.evil.test/story','https://user@bbc.com/story','https://bbc.com/','javascript:alert(1)']) assert.equal(C.validSourceURL(url), false);
  assert(C.validate({...testPost, sources:[]}).length);
  assert(C.validate({...testPost,reviewedAt:'2099-01-01T00:00:00Z'}).length);
  assert(C.validate({...testPost,body:['']}).length);
  assert(C.validate({...testPost,slug:'../x'}).length);
  const lead = C.prepareCollection(existing,testPost,null,true);
  assert.equal(lead[0].slug,testPost.slug);
  assert.equal(C.prepareCollection(existing,testPost,null,false)[0].slug, existing[0].slug);
  assert.equal(existing.length,lead.length-1);
  assert.throws(()=>C.prepareCollection(lead,testPost,null,true),/already exists/);
  const updated = {...existing[0],title:'Updated title'};
  assert.equal(C.prepareCollection(existing,updated,existing[0],false)[0].title,'Updated title');
  assert.throws(()=>C.prepareCollection(existing,updated,{...existing[0],title:'Old stale title'},false),/changed in GitHub/);
  assert.throws(()=>C.prepareCollection(existing,{...updated,slug:'other-slug'},existing[0],false),/cannot be changed/);
  const unicode = {...testPost,title:'الأخبار — résumé 📰'};
  assert.deepEqual(C.decodeContent({encoding:'base64',content:C.encodeContent([unicode])}),[unicode]);

  const calls=[];
  const fakeFetch=async(url, opts)=>{
    const route=url.replace('https://api.github.com/repos/'+C.REPO,'');
    calls.push({route,method:opts.method,headers:opts.headers,data:opts.body?JSON.parse(opts.body):null});
    let payload;
    if(route==='/git/ref/heads/main')payload={object:{sha:'base-commit'}};
    else if(route.startsWith('/contents/')&&opts.method==='GET')payload={sha:'file-sha',encoding:'base64',content:C.encodeContent(existing)};
    else if(route==='/git/refs')payload={ref:'refs/heads/editorial/test'};
    else if(route.startsWith('/contents/')&&opts.method==='PUT')payload={commit:{sha:'changed-commit'}};
    else if(route==='/pulls')payload={number:51};
    else throw new Error('Unexpected request '+route);
    return {ok:true,json:async()=>payload};
  };
  const client=C.createGitHubClient('test-token-never-real',fakeFetch);
  const progress=[];
  const result=await client.submit({post:unicode,original:null,lead:true,branch:'editorial/test',onProgress:(msg,branch)=>progress.push([msg,branch])});
  assert.equal(result.number,51);
  assert.deepEqual(calls.map(c=>c.method),['GET','GET','POST','PUT','POST']);
  assert(calls.every(c=>c.headers.Authorization==='Bearer test-token-never-real'));
  assert.equal(calls[3].data.branch,'editorial/test');
  assert.equal(calls[3].data.sha,'file-sha');
  assert.equal(C.decodeContent({encoding:'base64',content:calls[3].data.content})[0].title,unicode.title);
  assert.equal(calls[4].data.base,'main');
  assert.equal(calls[4].data.head,'editorial/test');
  assert(progress.some(p=>p[1]==='editorial/test'));
  const blocked = C.createGitHubClient('bad-token',async()=>({ok:false,status:403}));
  await assert.rejects(()=>blocked.latest(),/denied access/);
  calls.length=0;
  await assert.rejects(()=>client.submit({post:updated,original:{...existing[0],summary:'stale'},lead:false,branch:'editorial/conflict'}),/changed in GitHub/);
  assert.deepEqual(calls.map(c=>c.method),['GET','GET']); // no branch created on conflict

  // Build against an isolated fixture; never touch the real content file.
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'tdo-editor-test-'));
  try{
    for (const file of ['scripts/build-briefings.js','admin/editor-core.js','index.html','live.html','assets/search-index.json']){
      const target=path.join(temp,file);fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(path.join(__dirname,'..',file),target);
    }
    fs.mkdirSync(path.join(temp,'content'));fs.writeFileSync(path.join(temp,'content/briefings.json'),JSON.stringify(lead));
    execFileSync(process.execPath,[path.join(temp,'scripts/build-briefings.js')],{stdio:'pipe'});
    const read=file=>fs.readFileSync(path.join(temp,file),'utf8');
    assert(read('index.html').includes('Synthetic test headline'));
    assert(read('live.html').includes('id="editorial-desk-test"'));
    assert(read('live.html').includes('<h3>Test heading</h3>'));
    assert(read('live.html').includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
    assert(!read('live.html').includes('<script>alert(1)</script>'));
    assert(read('rss.xml').includes('editorial-desk-test'));
    assert.equal(JSON.parse(read('assets/search-index.json'))[0].url,'live.html#editorial-desk-test');
    const first=read('live.html');execFileSync(process.execPath,[path.join(temp,'scripts/build-briefings.js')],{stdio:'pipe'});assert.equal(read('live.html'),first);
    // A malformed half-marker must fail rather than corrupting the homepage.
    // Removing the closing briefings marker breaks every supported homepage
    // layout — with or without ticker markers — so the build must throw.
    fs.writeFileSync(path.join(temp,'index.html'),read('index.html').replace('<!-- HOME_BRIEFINGS_END -->',''));
    assert.throws(()=>execFileSync(process.execPath,[path.join(temp,'scripts/build-briefings.js')],{stdio:'pipe'}));
  }finally{fs.rmSync(temp,{recursive:true,force:true});}
  console.log('Editorial desk tests passed: existing content, validation, source policy, draft placement, stale-edit protection, Unicode, mocked GitHub review requests, escaped rendering, RSS/search and rebuild idempotence.');
}
main().catch(error=>{console.error(error);process.exitCode=1;});
