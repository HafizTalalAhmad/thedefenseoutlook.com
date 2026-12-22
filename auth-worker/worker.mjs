// Authentication only. The public news site stays on GitHub Pages.
const SITE = 'https://thedefenseoutlook.com';
const CALLBACK = SITE + '/admin/';
const REPO_ID = 1479775373;
const REPO = 'HafizTalalAhmad/thedefenseoutlook.com';
const API = 'https://api.github.com';
const B64URL = /^[A-Za-z0-9_-]{43}$/;
const CODE = /^[A-Za-z0-9_-]{1,256}$/;
const configured = env => !!(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET && /^\d+$/.test(env.GITHUB_INSTALLATION_ID || ''));
const baseHeaders = {
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'"
};
function json(data, status=200, cors=false) {
  return new Response(JSON.stringify(data), {status, headers: {
    ...baseHeaders, 'Content-Type': 'application/json; charset=utf-8',
    ...(cors ? {'Access-Control-Allow-Origin': SITE, Vary:'Origin'} : {})
  }});
}
function problem(message,status,cors=true) { return json({error:message},status,cors); }
async function github(path, token, fetcher) {
  const result = await fetcher(API + path, {
    headers: {Accept:'application/vnd.github+json',Authorization:'Bearer '+token,
      'X-GitHub-Api-Version':'2022-11-28', 'User-Agent':'TDO-Editorial-Desk'},
    redirect:'error'
  });
  if (!result.ok) throw new Error('GitHub access check failed');
  return result.json();
}
export async function handle(request,env,fetcher=fetch) {
  const url = new URL(request.url), origin = request.headers.get('Origin');
  if (url.pathname === '/health' && request.method === 'GET') {
    return json({ready:configured(env)},configured(env)?200:503,origin===SITE);
  }
  if (url.pathname === '/start' && request.method === 'GET') {
    if (!configured(env)) return problem('Editorial sign-in is not configured.',503,false);
    const state=url.searchParams.get('state'), challenge=url.searchParams.get('challenge');
    if (!B64URL.test(state || '') || !B64URL.test(challenge || '')) return problem('Invalid sign-in request.',400,false);
    const auth = new URL('https://github.com/login/oauth/authorize');
    auth.search = new URLSearchParams({client_id:env.GITHUB_CLIENT_ID,redirect_uri:CALLBACK,state,
      code_challenge:challenge,code_challenge_method:'S256'}).toString();
    return new Response(null,{status:302,headers:{...baseHeaders,Location:auth.toString()}});
  }
  if (url.pathname !== '/exchange') return problem('Not found.',404,false);
  if (origin !== SITE) return problem('Origin not allowed.',403,false);
  if (request.method === 'OPTIONS') return new Response(null,{status:204,headers:{...baseHeaders,
    'Access-Control-Allow-Origin':SITE,'Access-Control-Allow-Methods':'POST, OPTIONS',
    'Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'600',Vary:'Origin'}});
  if (request.method !== 'POST') return problem('Method not allowed.',405);
  if (!configured(env)) return problem('Editorial sign-in is not configured.',503);
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) return problem('Expected JSON.',415);
  try {
    const reader=request.body?.getReader();
    if(!reader) return problem('Invalid request.',400);
    const decoder=new TextDecoder(); let raw='', length=0;
    for(;;){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;
      if(length>2048){await reader.cancel();return problem('Request too large.',413);}raw+=decoder.decode(value,{stream:true});}
    raw+=decoder.decode();
    let input;try{input=JSON.parse(raw);}catch{return problem('Invalid request.',400);}
    if (!input || typeof input.code!=='string' || typeof input.verifier!=='string' ||
        !CODE.test(input.code) || !B64URL.test(input.verifier)) return problem('Invalid sign-in request.',400);
    // Exchange the one-use code. The secret never goes to the browser.
    const response=await fetcher('https://github.com/login/oauth/access_token',{
      method:'POST',headers:{Accept:'application/json','Content-Type':'application/x-www-form-urlencoded'},
      body:new URLSearchParams({client_id:env.GITHUB_CLIENT_ID,client_secret:env.GITHUB_CLIENT_SECRET,
        code:input.code,code_verifier:input.verifier,redirect_uri:CALLBACK,repository_id:String(REPO_ID)}),
      redirect:'error'
    });
    if(!response.ok) return problem('GitHub sign-in failed. Please try again.',401);
    const data=await response.json();
    if(typeof data.access_token!=='string' || !data.access_token.startsWith('ghu_') ||
      !Number.isInteger(data.expires_in) || data.expires_in<=0 || data.expires_in>28800)
      return problem('GitHub sign-in failed. Please try again.',401);
    const token=data.access_token;
    // Check the intended installation, rather than relying on public repository reads.
    const [user, installation]=await Promise.all([
      github('/user',token,fetcher),
      github('/user/installations/'+env.GITHUB_INSTALLATION_ID+'/repositories?per_page=100',token,fetcher)
    ]);
    const target=Array.isArray(installation.repositories) && installation.repositories.find(r=>
      r.id===REPO_ID && r.full_name.toLowerCase()===REPO.toLowerCase());
    if(!target || target.permissions?.push!==true || typeof user.login!=='string')
      return problem('Your GitHub account does not have editorial write access to this repository.',403);
    // Do not return or persist refresh tokens. Sign in again after expiration.
    return json({token,login:user.login,expiresIn:data.expires_in},200,true);
  } catch {
    // Never expose or log OAuth credentials or upstream response bodies.
    return problem('Could not verify GitHub editorial access. Please try again.',502);
  }
}
export default {fetch(request,env){return handle(request,env);}};
