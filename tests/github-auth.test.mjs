import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {createRequire} from 'node:module';
import {handle} from '../auth-worker/worker.mjs';
const require=createRequire(import.meta.url);
const A=require('../admin/github-auth.js');
const SITE='https://thedefenseoutlook.com';
const worker='https://tdo-editorial-auth.example.workers.dev';
const env={GITHUB_CLIENT_ID:'test-client',GITHUB_CLIENT_SECRET:'test-secret',GITHUB_INSTALLATION_ID:'42'};
const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
assert.equal(A.validEndpoint('https://evil.example'),null);
assert.equal(A.validEndpoint(worker+'/path'),null);
const start=new URL(await A.begin(worker,'draft-1',storage,webcrypto));
const state=start.searchParams.get('state'),challenge=start.searchParams.get('challenge');
assert.match(state,/^[A-Za-z0-9_-]{43}$/);assert.match(challenge,/^[A-Za-z0-9_-]{43}$/);
const pending=JSON.parse([...map.values()][0]);
assert.notEqual(state,pending.verifier);
const redirect=await handle(new Request(start),env);
assert.equal(redirect.status,302);
const auth=new URL(redirect.headers.get('Location'));
assert.equal(auth.origin,'https://github.com');assert.equal(auth.searchParams.get('redirect_uri'),SITE+'/admin/');
assert.equal(auth.searchParams.get('code_challenge'),challenge);assert.equal(auth.searchParams.get('state'),state);
assert(!redirect.headers.get('Location').includes(env.GITHUB_CLIENT_SECRET));
assert.equal((await handle(new Request(worker+'/start'),env)).status,400);
assert.equal((await handle(new Request(worker+'/health'),{})).status,503);

const requests=[];
const upstream=async(url,opts)=>{
  requests.push([url,opts]);
  if(url.endsWith('/access_token')){
    assert.equal(opts.body.get('client_secret'),env.GITHUB_CLIENT_SECRET);
    assert.equal(opts.body.get('code_verifier'),pending.verifier);
    assert.equal(opts.body.get('repository_id'),'1479775373');
    return Response.json({access_token:'ghu_test-not-real',expires_in:28800,refresh_token:'ghr_do-not-return'});
  }
  if(url.endsWith('/user'))return Response.json({login:'test-author'});
  if(url.includes('/user/installations/42/repositories'))return Response.json({repositories:[
    {id:1479775373,full_name:'HafizTalalAhmad/thedefenseoutlook.com',permissions:{push:true}}
  ]});
  throw Error('Unexpected request');
};
const exchange=(origin,input)=>new Request(worker+'/exchange',{method:'POST',
  headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(input)});
const before=await handle(exchange('https://attacker.test',{code:'abc',verifier:pending.verifier}),env,upstream);
assert.equal(before.status,403);assert.equal(before.headers.get('Access-Control-Allow-Origin'),null);
assert.equal(requests.length,0);
const preflight=await handle(new Request(worker+'/exchange',{method:'OPTIONS',headers:{Origin:SITE}}),env);
assert.equal(preflight.status,204);assert.equal(preflight.headers.get('Access-Control-Allow-Origin'),SITE);
const session=await A.complete({
  endpoint:worker,params:new URLSearchParams({code:'test-code',state}),storage,
  fetcher:async(url,opts)=>handle(new Request(url,{...opts,headers:{...opts.headers,Origin:SITE}}),env,upstream)
});
assert.equal(session.draftId,'draft-1');assert.equal(session.login,'test-author');assert.equal(session.token,'ghu_test-not-real');
assert(!JSON.stringify(session).includes('ghr_'));assert.equal(map.size,0);
await assert.rejects(()=>A.complete({endpoint:worker,params:new URLSearchParams({code:'test-code',state}),storage}),/missing or expired/);
const s2=new URL(await A.begin(worker,null,storage,webcrypto));
await assert.rejects(()=>A.complete({endpoint:worker,params:new URLSearchParams({code:'test-code',state:'wrong'}),storage}),/missing or expired/);
await assert.rejects(async()=>{
 const s3=new URL(await A.begin(worker,null,storage,webcrypto));
 return A.complete({endpoint:worker,params:new URLSearchParams({code:'test-code',state:s3.searchParams.get('state')}),storage,now:Date.now()+660000});
},/missing or expired/);
const noWrite=async(url,opts)=>url.includes('/repositories?')?Response.json({repositories:[{id:1479775373,full_name:'HafizTalalAhmad/thedefenseoutlook.com',permissions:{push:false}}]}):upstream(url,opts);
const denied=await handle(exchange(SITE,{code:'test-code',verifier:pending.verifier}),env,noWrite);
assert.equal(denied.status,403);assert(!JSON.stringify(await denied.json()).includes('ghu_'));
const badInstall=async(url,opts)=>url.includes('/repositories?')?Response.json({repositories:[]}):upstream(url,opts);
assert.equal((await handle(exchange(SITE,{code:'test-code',verifier:pending.verifier}),env,badInstall)).status,403);
const malformed=await handle(exchange(SITE,{code:'test-code',verifier:'a'}),env,upstream);
assert.equal(malformed.status,400);
console.log('GitHub sign-in tests passed: PKCE, state and replay protection, timeout, exact-origin CORS, secret handling, repository scope, and collaborator access checks.');
