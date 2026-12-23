'use strict';
(function () {
  const C = window.NewsroomCore;
  const $ = id => document.getElementById(id);
  const el = (tag, value, className) => {
    const node = document.createElement(tag);
    if (value !== undefined) node.textContent = value;
    if (className) node.className = className;
    return node;
  };
  const KEY = 'tdo-editor-drafts-v1';
  let drafts = [], posts = [], mode = 'overview', current = null, client = null;
  let sourceLabel = 'Not loaded', savingAvailable = true, busy = false, connectionPending = false;
  let connectedLogin = '', expiration = 0;
  const authEndpoint = window.EditorialAuth.validEndpoint(window.TDO_AUTH_ENDPOINT);
  const authParams = new URLSearchParams(location.search);
  const hasAuthCallback = ['code','state','error'].some(key=>authParams.has(key));
  // Remove sensitive authorization query parameters before making any API requests.
  if(hasAuthCallback) history.replaceState(null,'',location.pathname+location.hash);
  try {
    drafts = JSON.parse(localStorage.getItem(KEY) || '[]');
    if (!Array.isArray(drafts)) drafts = [];
    drafts = drafts.filter(d => d && d.id && d.post && Array.isArray(d.post.sources));
    const theme = localStorage.getItem('tdo-theme');
    if (theme === 'light') document.documentElement.dataset.theme = 'light';
  } catch (_) { drafts = []; savingAvailable = false; }
  function notify(message, link) {
    const notice = $('notice');
    notice.textContent = message;
    if (link) {
      notice.append(' ');
      const a = el('a', link.label);
      a.href = link.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
      notice.append(a);
    }
    notice.hidden = false;
  }
  function error(id, message) { $(id).textContent = message || ''; $(id).hidden = !message; }
  function persist() {
    try {
      localStorage.setItem(KEY, JSON.stringify(drafts));
      savingAvailable = true;
      if (current) $('save-state').textContent = current.request ? 'Review request created · local copy saved' : 'Draft saved on this browser';
    } catch (_) {
      savingAvailable = false;
      if (current) $('save-state').textContent = 'Storage unavailable — export this draft before leaving.';
    }
  }
  function dateLabel(value) {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';
    return new Intl.DateTimeFormat('en-GB', {dateStyle:'medium', timeZone:'UTC'}).format(date);
  }
  function safeRepoLink(suffix) { return 'https://github.com/' + C.REPO + suffix; }
  function navCounts() {
    const local = drafts.filter(d => !d.request).length, reviewed = drafts.length - local;
    $('stat-archive').textContent = sourceLabel === 'Not loaded' ? '—' : posts.length;
    $('stat-drafts').textContent = local; $('stat-review').textContent = reviewed;
    $('nav-total').textContent = posts.length + drafts.length;
    $('nav-drafts').textContent = drafts.length; $('nav-archive').textContent = posts.length;
  }
  function renderDashboard() {
    navCounts();
    $('content-state').textContent = sourceLabel;
    const q = $('search').value.trim().toLowerCase();
    const entries = [];
    if (mode !== 'archive') drafts.slice().reverse().forEach(d => entries.push({post:d.post, draft:d, status:d.request ? 'Review requested' : 'Local draft', type:d.request ? 'review' : 'draft'}));
    if (mode !== 'drafts') posts.forEach((p, i) => {const pub=C.publicationFor(p,i);entries.push({post:p,status:C.label(pub.home)+' · '+C.label(pub.section),type:pub.home==='lead'?'lead':'site'});});
    const filtered = entries.filter(({post}) => [post.title, post.topic, post.slug].join(' ').toLowerCase().includes(q));
    $('post-list').replaceChildren();
    filtered.forEach(item => {
      const row = el('tr'), title = el('td');
      title.append(el('span', item.post.title || 'Untitled draft','post-title'), el('span', item.post.topic || 'No topic','post-topic'));
      const status = el('td'); status.append(el('span',item.status,'status-tag '+item.type));
      const action = el('td'), btn = el('button',item.draft ? 'Open draft' : 'Edit post','table-action'); btn.type='button';
      btn.addEventListener('click', () => item.draft ? openDraft(item.draft) : editPost(item.post));
      action.append(btn); row.append(title,status,el('td',dateLabel(item.post.reviewedAt)),action); $('post-list').append(row);
    });
    $('empty').hidden = filtered.length !== 0;
  }
  function showDashboard(view = 'overview') {
    current = null; mode = view;
    $('dashboard').hidden = false; $('composer').hidden = true; $('search').value = '';
    document.querySelectorAll('[data-view]').forEach(b => { b.classList.toggle('active', b.dataset.view === view); if(b.dataset.view===view)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current'); });
    $('dashboard-title').textContent = {overview:'Editorial workspace',drafts:'Local drafts',archive:'Site content'}[view];
    $('dashboard-desc').textContent = {overview:'Create, review and manage source-linked reporting.',drafts:'Your drafts and submitted review requests on this browser.',archive:'Source-linked posts from the current content file.'}[view];
    $('list-title').textContent = {overview:'All posts',drafts:'Drafts and review requests',archive:'Current posts'}[view];
    $('stats').hidden = view !== 'overview'; renderDashboard();
  }
  function createDraft(post, original, lead = true) {
    const d = {id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10),post:C.clone(post),original:original ? C.clone(original) : null,lead,manualSlug:!!original,request:null};
    drafts.push(d); openDraft(d); persist(); return d;
  }
  function newPost() {
    createDraft({slug:'',topic:'',title:'',summary:'',reviewedAt:new Date().toISOString(),sources:[{name:'',url:''}],body:[],publication:{type:'news',section:'world',home:'latest',ticker:false,live:true,rss:true,author:'The Defense Outlook'}},null);
  }
  function editPost(post) {
    const existing = drafts.find(d => d.original && d.original.slug === post.slug && !d.request && JSON.stringify(d.original) === JSON.stringify(post));
    if (existing) return openDraft(existing);
    createDraft(post,post,false);
  }
  function renderSources() {
    $('source-list').replaceChildren();
    current.post.sources.forEach((source,index) => {
      const row = el('div',undefined,'source-row');
      ['name','url'].forEach(key => {
        const group = el('div'), id='source-'+index+'-'+key;
        const label=el('label',key==='name'?'Publisher':'Article URL'); label.htmlFor=id;
        const input=el('input'); input.id=id; input.type=key==='url'?'url':'text'; input.maxLength=key==='url'?1500:100; input.value=source[key]||''; input.placeholder=key==='url'?'https://…':'BBC News';
        input.addEventListener('input',()=>{source[key]=input.value;changed();});
        group.append(label,input);row.append(group);
      });
      const remove=el('button','×');remove.type='button';remove.setAttribute('aria-label','Remove source '+(index+1));remove.disabled=current.post.sources.length===1;remove.addEventListener('click',()=>{current.post.sources.splice(index,1);renderSources();changed();});row.append(remove);$('source-list').append(row);
    });
  }
  function openDraft(draft) {
    current=draft;
    if(!draft.post.publication){draft.post.publication=C.publicationFor(draft.post,draft.original?Math.max(0,posts.findIndex(p=>p.slug===draft.post.slug)):1);if(!draft.original)draft.post.publication.home=draft.lead?'lead':'featured';}
    $('dashboard').hidden=true;$('composer').hidden=false;
    $('editor-heading').textContent=draft.original?'Edit post':'Write a post';
    ['topic','title','slug','summary'].forEach(k=>$(k).value=draft.post[k]||'');
    $('body').value=(draft.post.body||[]).join('\n\n');
    $('reviewed').value=draft.post.reviewedAt ? draft.post.reviewedAt.slice(0,16) : '';
    $('slug').readOnly=!!draft.original;
    ['type','section','home','author'].forEach(k=>$(k).value=draft.post.publication[k]);
    ['ticker','live','rss'].forEach(k=>$(k).checked=draft.post.publication[k]);
    $('image-file').value='';$('image-status').textContent='';renderImageFields();
    error('editor-errors','');renderSources();updatePreview();renderSubmitted();
    $('save-state').textContent=savingAvailable?'Draft stored on this browser.':'Storage unavailable — export before leaving.';
    window.scrollTo(0,0);
  }
  function renderSubmitted() {
    const box=$('submitted-details');box.replaceChildren();box.hidden=!current.request;
    if(current.request){ const a=el('a','Open review request #'+current.request.number+' ↗');a.href=safeRepoLink('/pull/'+Number(current.request.number));a.target='_blank';a.rel='noopener noreferrer';box.append(el('p','A review request already exists for this local draft.'),a); }
    $('review').disabled=!!current.request;
  }
  function updatePreview() {
    const p=current.post;
    $('preview-topic').textContent=C.label(p.publication.type)+' · '+C.label(p.publication.section)+' · '+(p.topic||'TOPIC');$('preview-title').textContent=p.title||'Your headline appears here';
    $('preview-summary').textContent=p.summary||'Add your summary to see the reader view.';
    $('slug-hint').textContent=p.slug||'your-post';
    $('summary-count').textContent=p.summary.length+' characters';
    $('preview-date').textContent=(p.publication.author||'Author')+' · Reviewed '+dateLabel(p.reviewedAt)+' UTC';
    $('preview-placement').textContent=C.label(p.publication.home)+(p.publication.ticker?' · Breaking news':'')+(p.publication.live?' · Briefings':'')+(p.publication.rss?' · RSS':'');
    const image=$('preview-image');image.hidden=!p.image;if(p.image){image.src=current.imageData?'data:image/jpeg;base64,'+current.imageData:'../'+p.image.path;image.alt=p.image.alt||'';}else image.removeAttribute('src');
    $('preview-body').replaceChildren();
    (p.body||[]).forEach(line=>{
      const tag=line.startsWith('## ')?'h4':line.startsWith('> ')?'blockquote':'p';
      $('preview-body').append(el(tag,line.startsWith('## ')?line.slice(3):line.startsWith('> ')?line.slice(2):line));
    });
    $('preview-sources').textContent='Sources: ';
    const valid=p.sources.filter(s=>C.validSourceURL(s.url)&&s.name.trim());
    if(!valid.length)$('preview-sources').append('none yet');
    valid.forEach((s,i)=>{if(i)$('preview-sources').append(' · ');const a=el('a',s.name);a.href=s.url;a.target='_blank';a.rel='noopener noreferrer';$('preview-sources').append(a);});
    const checks=[
      ['Headline and topic',p.title.trim()&&p.topic.trim()],
      ['Unique URL format',/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.slug)&&(!posts.some(x=>x.slug===p.slug)||!!current.original)],
      ['Original summary',p.summary.trim()],
      ['Review date recorded',p.reviewedAt&&Number.isFinite(Date.parse(p.reviewedAt))&&Date.parse(p.reviewedAt)<=Date.now()+60000],
      ['Approved source links',p.sources.length&&valid.length===p.sources.length],
      ['GitHub signed in',!!client]
    ];
    $('checklist').replaceChildren(...checks.map(([label, ok])=> {const li=el('li',undefined,ok?'complete':'');li.append(el('span',ok?'✓':'○'),el('span',label));return li;}));
  }
  function changed() { error('editor-errors','');updatePreview();persist();navCounts(); }
  ['topic','title','slug','summary'].forEach(key=>$(key).addEventListener('input',()=>{
    if(!current)return;current.post[key]=$(key).value;
    if(key==='slug')current.manualSlug=true;
    if(key==='title'&&!current.manualSlug&&!current.original){current.post.slug=C.slugify(current.post.title);$('slug').value=current.post.slug;}
    changed();
  }));
  $('body').addEventListener('input',()=>{current.post.body=$('body').value.split(/\n\s*\n/).map(s=>s.trim()).filter(Boolean);changed();});
  $('reviewed').addEventListener('input',()=>{current.post.reviewedAt=$('reviewed').value?new Date($('reviewed').value+'Z').toISOString():'';changed();});
  ['type','section','home','author','ticker','live','rss'].forEach(k=>$(k).addEventListener(k==='author'?'input':'change',()=>{
    current.post.publication[k]=['ticker','live','rss'].includes(k)?$(k).checked:$(k).value;
    if(k==='type' && current.post.publication.type!=='news'){current.post.publication.ticker=false;$('ticker').checked=false;}
    if(k==='section' && ['opinion','analysis'].includes($(k).value)){current.post.publication.type=$(k).value;$('type').value=$(k).value;current.post.publication.ticker=false;$('ticker').checked=false;}
    changed();
  }));
  function renderImageFields(){
    const img=current.post.image;$('image-details').hidden=!img;$('image-alt').value=img?.alt||'';$('image-credit').value=img?.credit||'';
  }
  $('image-file').addEventListener('change',async()=>{
    const draft=current, file=$('image-file').files[0];if(!file)return;
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024){$('image-status').textContent='Choose a JPG, PNG or WebP under 8 MB.';return;}
    $('image-status').textContent='Preparing image…';$('review').disabled=true;
    let bitmap;
    try{
      bitmap=await createImageBitmap(file);
      const canvas=document.createElement('canvas'), scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
      canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
      const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
      let encoded='';for(let quality=.84;quality>=.30;quality-=.08){encoded=canvas.toDataURL('image/jpeg',quality).split(',')[1];if(C.validImageData(encoded))break;}
      if(!C.validImageData(encoded))throw Error('Image is too large after compression. Choose a smaller image.');
      if(current!==draft)return;
      draft.post.image={path:'assets/img/editorial/'+crypto.randomUUID().replace(/-/g,'')+'.jpg',alt:'',credit:''};draft.imageData=encoded;
      renderImageFields();$('image-status').textContent='Image prepared. Add alternative text and credit.';changed();
    }catch(e){if(current===draft)$('image-status').textContent=e.message||'Unable to read this image.';}
    finally{bitmap?.close();if(current===draft)$('review').disabled=!!draft.request;}
  });
  ['alt','credit'].forEach(k=>$('image-'+k).addEventListener('input',()=>{if(current.post.image){current.post.image[k]=$('image-'+k).value;changed();}}));
  $('image-remove').addEventListener('click',()=>{delete current.post.image;delete current.imageData;$('image-file').value='';$('image-status').textContent='';renderImageFields();changed();});
  $('add-source').addEventListener('click',()=>{current.post.sources.push({name:'',url:''});renderSources();changed();$('source-'+(current.post.sources.length-1)+'-name').focus();});
  function cleanedPost() {
    const p=C.clone(current.post);
    ['slug','topic','title','summary'].forEach(k=>p[k]=p[k].trim());
    p.publication.author=p.publication.author.trim();if(p.image){p.image.alt=p.image.alt.trim();p.image.credit=p.image.credit.trim();}
    p.sources=p.sources.map(s=>({name:s.name.trim(),url:s.url.trim()}));
    if(!p.body||!p.body.length)delete p.body;
    return p;
  }
  async function refresh() {
    $('refresh').disabled=true;
    try {
      if(client){const data=await client.latest();posts=data.posts;sourceLabel='Loaded from GitHub main · not a deployment confirmation';}
      else {const r=await fetch('../content/briefings.json',{cache:'no-store'});if(!r.ok)throw Error('Could not load the site content.');const data=await r.json();if(!Array.isArray(data))throw Error('Invalid site content.');posts=data;sourceLabel='Loaded from website content file';}
      renderDashboard();
    } catch(e){if(/invalid or expired/.test(e.message))disconnect();notify(e.message); if(!posts.length)sourceLabel='Not loaded';renderDashboard();}
    finally{$('refresh').disabled=false;}
  }
  function connectionUI() {
    $('connection-label').textContent=client?(connectedLogin?'@'+connectedLogin+' · Sign out':'GitHub connected · Sign out'):'Sign in with GitHub';
    $('connection-dot').classList.toggle('connected',!!client);if(current)updatePreview();
  }
  function disconnect(message) {
    client=null;connectedLogin='';expiration=0;connectionUI();
    if(message)notify(message);
  }
  function checkExpiration(){
    if(client&&expiration&&Date.now()>=expiration&&!busy){
      disconnect('GitHub sign-in expired. Sign in again; your local draft is still saved.');
      return true;
    }
    return false;
  }
  function showConnect() {
    error('connection-error','');$('token').value='';
    $('github-signin').disabled=!authEndpoint;
    $('auth-status').textContent=authEndpoint?'You will return to the Editorial Desk after authorizing GitHub.':'GitHub sign-in is awaiting secure service activation. Token access remains available.';
    $('token-fallback').open=!authEndpoint;
    $('connect-dialog').showModal();
  }
  $('connect').addEventListener('click',()=>{if(client){if(busy){notify('Wait for the current submission to finish before signing out.');return;}disconnect('Signed out of GitHub in this tab.');}else showConnect();});
  $('github-signin').addEventListener('click',async()=>{
    if(connectionPending||!authEndpoint)return;
    if(current){persist();if(!savingAvailable){error('connection-error','Export your draft before signing in; browser storage is unavailable.');return;}}
    connectionPending=true;$('github-signin').disabled=true;error('connection-error','');
    try{location.assign(await window.EditorialAuth.begin(authEndpoint,current?.id));}
    catch(e){error('connection-error',e.message);connectionPending=false;$('github-signin').disabled=false;}
  });
  $('connect-submit').addEventListener('click',async()=>{
    if(connectionPending)return;
    const candidate=$('token').value.trim();
    if(!candidate){error('connection-error','Enter a repository-scoped token.');return;}
    connectionPending=true;$('connect-submit').disabled=true;error('connection-error','');
    try{
      const candidateClient=C.createGitHubClient(candidate);
      const data=await candidateClient.latest();
      // The repository is public; a successful authenticated read does not prove write permissions.
      client=candidateClient;connectedLogin='';expiration=0;posts=data.posts;sourceLabel='Loaded from GitHub main · not a deployment confirmation';
      $('token').value='';$('connect-dialog').close();connectionUI();renderDashboard();notify('Connected to GitHub. Write and pull-request permissions are checked on submission.');
    }catch(e){error('connection-error',e.message);}
    finally{connectionPending=false;$('connect-submit').disabled=false;}
  });
  $('connect-dialog').addEventListener('close',()=>$('token').value='');
  function showReview(){
    const post=cleanedPost(), errors=C.validate(post);
    if(!current.original&&posts.some(x=>x.slug===post.slug))errors.push('This URL slug already exists.');
    if(errors.length){error('editor-errors',errors.join(' '));$('editor-errors').scrollIntoView({block:'center'});return;}
    if(current.request){notify('This draft already has a review request. Open it on GitHub.');return;}
    checkExpiration();
    if(!client){notify('Sign in with GitHub before submitting for review. Your draft is saved.');showConnect();return;}
    $('review-summary').replaceChildren(el('strong',post.title),el('small',C.label(post.publication.type)+' · '+C.label(post.publication.section)+' · '+C.label(post.publication.home)+' · '+post.sources.length+' source(s)'));
    $('confirm-review').checked=false;error('review-error','');$('review-progress').textContent='';$('submit').disabled=true;$('review-dialog').showModal();
  }
  $('review').addEventListener('click',showReview);
  $('confirm-review').addEventListener('change',()=>{$('submit').disabled=!$('confirm-review').checked||busy;});
  $('submit').addEventListener('click',async()=>{
    if(busy||!client||!current||!$('confirm-review').checked)return;
    if(checkExpiration()){$('review-dialog').close();showConnect();return;}
    busy=true;$('submit').disabled=true;$('review').disabled=true;error('review-error','');$('review-progress').textContent='Checking current GitHub content…';
    const branch='editorial/briefing-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8);
    let partialBranch='';
    try{
      const pr=await client.submit({post:cleanedPost(),original:current.original,lead:current.lead,branch,imageData:current.imageData,onProgress:(message,created)=>{$('review-progress').textContent=message;if(created)partialBranch=created;}});
      current.request=pr;persist();$('review-dialog').close();renderSubmitted();notify('Review request created. Review and merge in GitHub to publish.',{url:pr.url,label:'Open pull request #'+pr.number+' ↗'});
    }catch(e){
      if(/invalid or expired/.test(e.message)){disconnect('GitHub sign-in expired or was revoked. Your draft is saved.');}
      error('review-error',e.message+(partialBranch?' A review branch may have been created: '+partialBranch+'. Inspect it on GitHub before retrying.':''));
      $('review-progress').textContent='';$('review').disabled=false;
    }finally{busy=false;checkExpiration();$('submit').disabled=!$('confirm-review').checked||!client;}
  });
  $('review-dialog').addEventListener('cancel',e=>{if(busy)e.preventDefault();});
  $('connect-dialog').addEventListener('cancel',e=>{if(connectionPending)e.preventDefault();});
  document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>{if(!busy&&!connectionPending)$(b.dataset.close).close();}));
  $('export').addEventListener('click',()=>{
    if(!current)return;const blob=new Blob([JSON.stringify({...cleanedPost(),...(current.imageData?{draftImageData:current.imageData}:{})},null,2)+'\n'],{type:'application/json'}),url=URL.createObjectURL(blob),a=el('a');
    a.href=url;a.download=(C.slugify(current.post.slug)||'untitled-post')+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);notify('Draft exported as a JSON file. It is not published.');
  });
  $('discard').addEventListener('click',()=>$('discard-dialog').showModal());
  $('discard-confirm').addEventListener('click',()=>{drafts=drafts.filter(d=>d.id!==current.id);current=null;persist();$('discard-dialog').close();showDashboard('drafts');notify('Local draft discarded.');});
  $('theme').addEventListener('click',()=>{const next=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=next;try{localStorage.setItem('tdo-theme',next);}catch(_){}});
  $('save').addEventListener('click',()=>{persist();notify(savingAvailable?'Draft saved on this browser.':'Browser storage unavailable. Export the draft instead.');});
  $('back').addEventListener('click',()=>showDashboard());$('new-post').addEventListener('click',newPost);$('empty-new').addEventListener('click',newPost);
  document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>showDashboard(b.dataset.view)));
  $('search').addEventListener('input',renderDashboard);$('refresh').addEventListener('click',refresh);
  async function restoreSignIn(){
    if(!hasAuthCallback)return refresh();
    connectionPending=true;$('connect').disabled=true;notify('Verifying GitHub sign-in…');
    try {
      const session=await window.EditorialAuth.complete({endpoint:authEndpoint,params:authParams});
      const candidate=C.createGitHubClient(session.token);
      const data=await candidate.latest();
      client=candidate;connectedLogin=session.login;expiration=Date.now()+session.expiresIn*1000;
      posts=data.posts;sourceLabel='Loaded from GitHub main · not a deployment confirmation';
      const draft=drafts.find(d=>d.id===session.draftId);
      if(draft)openDraft(draft);
      connectionUI();renderDashboard();
      notify('Signed in as @'+connectedLogin+'. Your submissions still require editorial approval.');
    } catch(e){notify(e.message || 'GitHub sign-in could not be completed.');await refresh();}
    finally{connectionPending=false;$('connect').disabled=false;}
  }
  showDashboard();restoreSignIn();
  setInterval(checkExpiration,30000);
}());
