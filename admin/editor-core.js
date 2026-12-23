(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NewsroomCore = factory();
}(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const REPO = 'HafizTalalAhmad/thedefenseoutlook.com';
  const CONTENT = 'content/briefings.json';
  const HOSTS = [
    'apnews.com', 'www.apnews.com', 'reuters.com', 'www.reuters.com',
    'afp.com', 'www.afp.com', 'bloomberg.com', 'www.bloomberg.com',
    'dpa-international.com', 'www.dpa-international.com', 'kyodonews.net',
    'english.kyodonews.net', 'aa.com.tr', 'www.aa.com.tr', 'bbc.com',
    'www.bbc.com', 'bbc.co.uk', 'www.bbc.co.uk', 'cnn.com', 'www.cnn.com',
    'aljazeera.com', 'www.aljazeera.com'
  ];
  const allowed = new Set(HOSTS);
  const clone = value => JSON.parse(JSON.stringify(value));
  const slugify = value => String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 100).replace(/-+$/, '');
  const string = value => typeof value === 'string' && value.trim().length;
  function validSourceURL(value) {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && allowed.has(url.hostname) &&
        !url.username && !url.password && !url.port && url.pathname !== '/';
    } catch (_) { return false; }
  }
  const SECTIONS = ['world','defense','politics','technology','intelligence','opinion','analysis','culture'];
  const TYPES = ['news','analysis','opinion'];
  const PLACEMENTS = ['lead','featured','latest','section-only'];
  const label = value => ({lead:'Main headline',featured:'Featured stories',latest:'Latest news','section-only':'Section only'}[value] || value.charAt(0).toUpperCase()+value.slice(1));
  function publicationFor(post, index = 0) {
    if (post.publication) return clone(post.publication);
    const topic = (post.topic || '').toLowerCase();
    const section = SECTIONS.find(x => topic.includes(x)) || (/nato|pentagon/.test(topic) ? 'defense' : 'world');
    return {type:'news',section,home:index===0?'lead':'featured',ticker:false,live:true,rss:true,author:'The Defense Outlook'};
  }
  const articleURL = post => 'articles/news-' + post.slug + '.html';
  const publicURL = articleURL;
  const imagePath = value => typeof value === 'string' && /^assets\/img\/editorial\/[a-f0-9]{32}\.jpg$/.test(value);
  function validImageData(data) {
    if (typeof data !== 'string' || data.length > 600000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return false;
    try { const b=atob(data); return b.length>4 && b.charCodeAt(0)===255 && b.charCodeAt(1)===216 && b.charCodeAt(2)===255 && b.charCodeAt(b.length-2)===255 && b.charCodeAt(b.length-1)===217; } catch (_) { return false; }
  }
  function validate(post) {
    const errors = [];
    if (!post || typeof post !== 'object') return ['Post must be an object.'];
    for (const [key, label] of [['slug', 'URL slug'], ['topic', 'Topic'], ['title', 'Headline'], ['summary', 'Summary'], ['reviewedAt', 'Review date']]) {
      if (!string(post[key])) errors.push(label + ' is required.');
    }
    if (post.slug && (post.slug.length>100 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(post.slug))) errors.push('URL slug must contain lowercase letters, numbers and single hyphens.');
    if (post.reviewedAt && (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(post.reviewedAt) || !Number.isFinite(Date.parse(post.reviewedAt)))) errors.push('Review date must be an ISO date and time in UTC.');
    if (post.reviewedAt && Number.isFinite(Date.parse(post.reviewedAt)) && Date.parse(post.reviewedAt) > Date.now() + 60000) errors.push('Review date cannot be in the future.');
    if (!Array.isArray(post.sources) || !post.sources.length) errors.push('Add at least one source.');
    else {
      post.sources.forEach((source, i) => {
        if (!source || !string(source.name)) errors.push('Source ' + (i + 1) + ': publisher name is required.');
        if (!source || !validSourceURL(source.url)) errors.push('Source ' + (i + 1) + ': use an HTTPS article link from an approved publisher.');
      });
    }
    if (post.body !== undefined && (!Array.isArray(post.body) || post.body.some(p => !string(p)))) errors.push('Full story must be an array of non-empty plain-text paragraphs.');
    if (post.publication !== undefined) {
      const p=post.publication;
      if (!p || !TYPES.includes(p.type) || !SECTIONS.includes(p.section) || !PLACEMENTS.includes(p.home) || ['ticker','live','rss'].some(k=>typeof p[k] !== 'boolean') || !string(p.author) || p.author.length>100)
        errors.push('Choose a valid content type, section, homepage position, distribution and author.');
      if (p && p.ticker && p.type!=='news') errors.push('Only news may be marked as breaking news.');
      if (p && (p.section==='opinion' && p.type!=='opinion' || p.section==='analysis' && p.type!=='analysis')) errors.push('The Opinion and Analysis sections require matching content types.');
    }
    if (post.image !== undefined && (!post.image || !imagePath(post.image.path) || !string(post.image.alt) || !string(post.image.credit) || post.image.alt.length>250 || post.image.credit.length>250)) errors.push('Featured image requires a valid JPEG, alt text and photo credit.');
    return errors;
  }
  function validateCollection(posts) {
    if (!Array.isArray(posts) || !posts.length) return ['At least one source-linked post is required.'];
    const errors = [], slugs = new Set();
    posts.forEach((post, i) => {
      validate(post).forEach(error => errors.push('Post ' + (i + 1) + ': ' + error));
      if (post && slugs.has(post.slug)) errors.push('Duplicate slug: ' + post.slug);
      if (post) slugs.add(post.slug);
    });
    if (posts.filter((p,i)=>p && publicationFor(p,i).home==='lead').length>1) errors.push('Only one homepage main headline is allowed.');
    return errors;
  }
  // Property order differences are not content conflicts; preserve any unknown
  // existing fields when editing a record.
  function sameValue(a, b) {
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
    if (Array.isArray(a) !== Array.isArray(b)) return false;
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every(k => Object.prototype.hasOwnProperty.call(b, k) && sameValue(a[k], b[k]));
  }
  function prepareCollection(latest, post, original, lead) {
    if (!Array.isArray(latest)) throw new Error('The repository content is not a valid collection.');
    const errors = validate(post);
    if (errors.length) throw new Error(errors.join(' '));
    lead = post.publication ? post.publication.home==='lead' : lead;
    const result = clone(latest);
    const index = result.findIndex(p => p.slug === (original ? original.slug : post.slug));
    if (original) {
      if (post.slug !== original.slug) throw new Error('Existing slugs cannot be changed because their public links would break.');
      if (index < 0 || !sameValue(result[index], original)) throw new Error('This post changed in GitHub since you opened it. Refresh the archive and reapply your edit to the latest version.');
      if (lead) { result.splice(index, 1); result.unshift(clone(post)); }
      else result[index] = clone(post);
    } else {
      if (index >= 0) throw new Error('This slug already exists. Choose a unique slug.');
      if (lead) result.unshift(clone(post));
      else result.splice(Math.min(1, result.length), 0, clone(post));
    }
    if (post.publication) {
      // Preserve the old lead when a non-lead story is added; a new lead demotes
      // the previous explicit lead, not other placements.
      if (post.publication.home==='lead') {
        result.forEach((p,i)=>{if(p.slug!==post.slug && p.publication?.home==='lead') p.publication.home='featured';});
      }
    }
    const allErrors = validateCollection(result);
    if (allErrors.length) throw new Error(allErrors.join(' '));
    return result;
  }
  function decodeContent(file) {
    if (!file || file.encoding !== 'base64' || typeof file.content !== 'string') throw new Error('GitHub did not return a readable content file.');
    const bytes = Uint8Array.from(atob(file.content.replace(/\s/g, '')), ch => ch.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    if (!Array.isArray(parsed)) throw new Error('GitHub content is not a post list.');
    return parsed;
  }
  function encodeContent(posts) {
    const bytes = new TextEncoder().encode(JSON.stringify(posts, null, 2) + '\n');
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary);
  }
  function createGitHubClient(token, fetcher = fetch) {
    const base = 'https://api.github.com/repos/' + REPO;
    async function call(path, method = 'GET', data) {
      const headers = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
      if (token) headers.Authorization = 'Bearer ' + token;
      if (data) headers['Content-Type'] = 'application/json';
      let response;
      try {
        response = await fetcher(base + path, { method, headers, cache: 'no-store', redirect: 'error', credentials: 'omit', ...(data ? { body: JSON.stringify(data) } : {}) });
      } catch (_) { throw new Error('Could not reach GitHub. Check your connection and retry.'); }
      if (!response.ok) {
        const messages = {401: 'GitHub token is invalid or expired.', 403: 'GitHub denied access. Check repository permissions and rate limits.', 404: 'GitHub resource not found or your token lacks access.', 409: 'GitHub reported a conflict. Refresh and try again.', 422: 'GitHub rejected the request. Check the branch or token permissions.'};
        throw new Error(messages[response.status] || 'GitHub request failed (HTTP ' + response.status + ').');
      }
      return response.json();
    }
    async function latest() {
      const ref = await call('/git/ref/heads/main');
      const sha = ref.object.sha;
      const file = await call('/contents/' + CONTENT + '?ref=' + encodeURIComponent(sha));
      return { sha, fileSha: file.sha, posts: decodeContent(file) };
    }
    async function submit({post, original, lead, branch, imageData, onProgress = () => {}}) {
      if (!token) throw new Error('Connect an authorized GitHub token first.');
      const current = await latest();
      const next = prepareCollection(current.posts, post, original, lead);
      const newImage = post.image && post.image.path !== original?.image?.path;
      if (newImage && !validImageData(imageData)) throw new Error('The new featured image is missing or invalid. Select the image again.');
      onProgress('Creating review branch…');
      await call('/git/refs', 'POST', {ref: 'refs/heads/' + branch, sha: current.sha});
      if (newImage) {
        onProgress('Saving featured image to review branch…', branch);
        await call('/contents/' + post.image.path,'PUT',{message:'Add featured image: '+post.slug,content:imageData,branch});
      }
      onProgress('Saving post to review branch…', branch);
      await call('/contents/' + CONTENT, 'PUT', {
        message: (original ? 'Update briefing: ' : 'Add briefing: ') + post.title,
        content: encodeContent(next), sha: current.fileSha, branch
      });
      onProgress('Opening pull request…', branch);
      const pull = await call('/pulls', 'POST', {
        title: (original ? 'Update briefing: ' : 'Publish briefing: ') + post.title,
        head: branch, base: 'main',
        body: 'Submitted from the Editorial Desk. Review the original source links and content changes before merging. Merging triggers the existing site build.\n\nPublic location: /' + articleURL(post) + (post.publication ? '\nSection: '+label(post.publication.section)+' · '+label(post.publication.home) : '')
      });
      if (!Number.isInteger(pull.number) || pull.number <= 0) throw new Error('The pull request response could not be verified; inspect the review branch on GitHub.');
      return { number: pull.number, url: 'https://github.com/' + REPO + '/pull/' + pull.number };
    }
    return { latest, submit };
  }
  return { REPO, CONTENT, HOSTS, SECTIONS, TYPES, PLACEMENTS, label, publicationFor, articleURL, publicURL, validImageData, clone, slugify, validSourceURL, validate, validateCollection, prepareCollection, encodeContent, decodeContent, createGitHubClient };
}));
