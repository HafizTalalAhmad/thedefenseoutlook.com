(function(root,factory){
  'use strict';
  if(typeof module==='object' && module.exports) module.exports=factory();
  else root.EditorialAuth=factory();
}(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const KEY='tdo-github-oauth-pending-v1';
  const MAX_AGE=10*60*1000;
  function b64url(bytes){return btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
  function validEndpoint(value){
    try{const url=new URL(value);return url.protocol==='https:' && url.origin===value && url.hostname.endsWith('.workers.dev')?url.origin:null;}
    catch{return null;}
  }
  async function begin(endpoint,draftId,storage=sessionStorage,cryptoProvider=crypto){
    endpoint=validEndpoint(endpoint);if(!endpoint)throw Error('GitHub sign-in is not configured yet.');
    const state=b64url(cryptoProvider.getRandomValues(new Uint8Array(32)));
    const verifier=b64url(cryptoProvider.getRandomValues(new Uint8Array(32)));
    const challenge=b64url(new Uint8Array(await cryptoProvider.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
    storage.setItem(KEY,JSON.stringify({state,verifier,createdAt:Date.now(),draftId:draftId || null}));
    return endpoint+'/start?'+new URLSearchParams({state,challenge}).toString();
  }
  async function complete({endpoint,params,storage=sessionStorage,fetcher=fetch,now=Date.now()}){
    const code=params.get('code'), state=params.get('state'), authError=params.get('error');
    if(!params.has('code')&&!params.has('error')&&!params.has('state'))return null;
    let pending;
    try{pending=JSON.parse(storage.getItem(KEY)||'null');}catch{}
    storage.removeItem(KEY);
    if(!pending||!state||state!==pending.state||!Number.isFinite(pending.createdAt)||
      now<pending.createdAt||now-pending.createdAt>MAX_AGE)
      throw Error('This sign-in request is missing or expired. Please start again.');
    if(authError||!code)throw Error('GitHub sign-in was cancelled or denied.');
    endpoint=validEndpoint(endpoint);if(!endpoint)throw Error('GitHub sign-in is not configured.');
    const r=await fetcher(endpoint+'/exchange',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({code,verifier:pending.verifier}),cache:'no-store',credentials:'omit',redirect:'error'});
    let result;try{result=await r.json();}catch{throw Error('Could not reach the editorial sign-in service.');}
    if(!r.ok)throw Error(typeof result.error==='string'?result.error:'GitHub sign-in failed.');
    if(typeof result.token!=='string'||!result.token.startsWith('ghu_')||typeof result.login!=='string'||
       !Number.isInteger(result.expiresIn)||result.expiresIn<=0||result.expiresIn>28800)
      throw Error('GitHub returned an invalid sign-in result.');
    return {token:result.token,login:result.login,expiresIn:result.expiresIn,draftId:pending.draftId};
  }
  return {begin,complete,validEndpoint};
}));
