// Price Vault background worker: opens each shop in a background tab, reads it, closes it.
// To add a platform: add one entry to SITES (search URL(s) + a CSS selector for product links).
const SITES = [
  { id: 'shopee', name: 'Shopee', pages: 1, url: q => `https://shopee.ph/search?keyword=${q}`, link: 'a[href*="-i."],a[href*="/product/"]' },
  { id: 'lazada', name: 'Lazada', pages: 2, url: q => `https://www.lazada.com.ph/catalog/?q=${q}`, link: 'a[href*="/products/"]' },
  { id: 'carousell', name: 'Carousell', url: q => `https://www.carousell.ph/search/${q}/`, link: 'a[href*="/p/"]' },
  { id: 'marketplace', name: 'FB Marketplace', url: q => `https://www.facebook.com/marketplace/search/?query=${q}`, link: 'a[href*="/marketplace/item/"]' }
];
const get = async k => (await chrome.storage.local.get(k))[k];
const set = o => chrome.storage.local.set(o);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const withTimeout = (p, ms) => Promise.race([p, sleep(ms).then(() => { throw new Error('timeout'); })]);
const peso = n => '₱' + Math.round(n).toLocaleString('en-PH');
const sane = u => { try { const x = new URL(u); return x.origin + x.pathname; } catch { return u.split(/[?#]/)[0]; } };

// Match complete title words/model codes, including harmless spaces and hyphens.
const STOP = new Set(['the','a','an','for','and','with','of','to','in']);
const tokens = value => String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().match(/[a-z0-9]+/g) || [];
function relScore(query, title) {
  const q = tokens(query).filter(x => !STOP.has(x)), t = tokens(title);
  if (!q.length) return 0;
  const memo = new Map();
  // Exact ordered tokens, allowing common merged/split spellings (Speed Cat, Hero68XS).
  function walk(i,j) {
    if (i === q.length) return true;
    const key = i+':'+j; if(memo.has(key)) return memo.get(key);
    for(let start=j; start<t.length && (i===0 || start-j<=4); start++) {
      for(let a=1;a<=3 && i+a<=q.length;a++) {
        const wanted=q.slice(i,i+a).join('');
        for(let c=1;c<=3 && start+c<=t.length;c++) {
          if((a>1 || c>1) && wanted.length<4) continue;
          if(wanted===t.slice(start,start+c).join('') && walk(i+a,start+c)) {memo.set(key,true);return true;}
        }
      }
    }
    memo.set(key,false);return false;
  }
  if(walk(0,0)) {
    // A query referenced only as compatibility or comparison is not the actual product.
    const first = q[0];
    const reference = t.some((w,i) => w === first && i>0 &&
      (/^(?:for|versus|vs|fits|replaces)$/.test(t[i-1]) ||
       /^(?:compatible with|similar to|inspired by|alternative to|replacement for)$/.test(t.slice(Math.max(0,i-2),i).join(' '))));
    const direct = t.some((w,i) => w === first && (i===0 || !/^(?:for|versus|vs|fits|replaces|with|to|by)$/.test(t[i-1])));
    if (!reference || direct) return 1;
    return 0;
  }
  // Explicit partial-match mode only; wrong/missing model numbers never count as close matches.
  const has = word => t.some((_,i)=>[1,2,3].some(n=>i+n<=t.length && (n===1 || word.length>=4) && t.slice(i,i+n).join('')===word));
  if(q.some(w=>/\d/.test(w)&&!has(w)))return 0;
  return Math.min(0.99,q.filter(has).length/q.length);
}
const ACC = /\b(?:cases?|covers?|protectors?|tempered|straps?|stickers?|skins?|chargers?|pouches?|holders?|keycaps?|switches|switch|cables?|shoelaces?|insoles?|laces?|decals?|replacement|spare parts?|accessories|accessory|dust covers?|screen guards?|mouse skates?|grip tape|carrying bags?|storage bags?|dust bags?|keyboard films?|foam kits?|replacement parts?|repair kits?|shoe charms?|shoe trees?|display stands?)\b/gi;
function isAccessory(query,title) {
  const q=tokens(query).map(w=>w.replace(/switches$/,'switch').replace(/s$/,'')).join(' ');
  const text=String(title||'');
  const hits=text.match(ACC)||[];
  return hits.some(x=>{
    const word=tokens(x).map(w=>w.replace(/switches$/,'switch').replace(/s$/,'')).join(' ');
    if((' '+q+' ').includes(' '+word+' '))return false;
    // Complete keyboards can advertise their included switches/keycaps/cable.
    if(/^(?:switch|keycap|cable)$/.test(word) && /\bkeyboard\b/i.test(text) && !/\b(?:for|compatible with)\b[^.!]{0,60}\bkeyboard\b/i.test(text) && !/\b(?:only|replacement|spare parts?)\b/i.test(text))return false;
    return true;
  });
}
// A single synchronous DOM snapshot. The worker polls it even when background-page timers are throttled.
function extract(cfg) {
  const target = new URL(cfg.url), current = new URL(location.href);
  const sameHost = (a,b) => a.replace(/^www\./,'') === b.replace(/^www\./,'');
  const result = (status, note = '', items = [], extra = {}) => ({items, status, note, ...extra, ...(cfg.id==='shopee'?{visibility:document.visibilityState}:{})});
  if (!document.body || current.protocol !== 'https:') return result('loading');
  const path = current.pathname, title = document.title || '';
  const lines = (document.body.innerText || '').split(/\n+/).map(x => x.trim().replace(/\s+/g,' ')).filter(x=>x && x.length<=400);
  const blocked = /\/(?:login|signin|checkpoint|captcha|verify|security)(?:\/|$)/i.test(path) || /captcha|access denied|security (?:check|verification)|verify (?:that )?you are human|just a moment|log in to facebook/i.test(title) || lines.some(x=>/^(?:please (?:complete|perform) (?:the )?(?:security |captcha )?verification|verify (?:that )?you are (?:a )?human|unusual traffic|access denied|please log in to (?:continue|view|search)|log in to (?:continue|see marketplace)|security verification|security check|something went wrong|this page (?:isn't|is not) available|marketplace (?:isn't|is not) available to you|product not available in this country or region)[.!]?$/i.test(x));
  if (blocked || (cfg.id === 'lazada' && /_____tmd_____|\/punish|x5secdata|slide to verify/i.test(current.href + ' ' + (document.body.innerText || '').slice(0, 600)))) return result('blocked', cfg.id === 'lazada' ? 'Lazada is asking for a slider check. Open lazada.com.ph in Brave, solve it once, then search again.' : 'Login, verification or site access required.');
  if (!sameHost(current.hostname,target.hostname)) return result('redirect','Search redirected to '+current.hostname);
  const norm = x => String(x || '').trim().replace(/\s+/g,' ').toLowerCase();
  const query = target.searchParams.get('query') || target.searchParams.get('keyword') || target.searchParams.get('q') || '';
  const queryOK = key => norm(current.searchParams.get(key)) === norm(query) || (!current.searchParams.has(key) && [...document.querySelectorAll('input[type="search"],input[placeholder*="search" i],input[aria-label*="search" i]')].some(e=>norm(e.value)===norm(query)));
  const decode = x => { try {return decodeURIComponent(x).replace(/\/$/,'');} catch {return x;} };
  const routeOK = cfg.id === 'marketplace' ? /^\/marketplace\/(?:[^/]+\/)?search\/?$/i.test(path) && queryOK('query') :
    cfg.id === 'carousell' ? norm(decode(path)) === norm(decode(target.pathname)) :
    cfg.id === 'tiktok' ? /^\/ph\/(?:s|search)\/?$/i.test(path) && queryOK('q') :
    cfg.id === 'lazada' ? (/^\/catalog\/?$/i.test(path) && queryOK('q')) || (/^\/tag\/[^/]+\/?$/i.test(path) && (queryOK('q') || decode(path.split('/')[2] || '').toLowerCase() === norm(query).replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,''))) :
    decode(path) === decode(target.pathname) && queryOK(cfg.id === 'shopee' ? 'keyword' : 'q');
  if (routeOK && ['shopee','lazada'].includes(cfg.id) && target.searchParams.has('page') && current.searchParams.get('page') !== target.searchParams.get('page')) return result('loading');
  if (!routeOK) return result('redirect', cfg.id==='tiktok' ? 'Philippine search redirected; check region or sign in.' : 'Search redirected to '+path);
  // Only explicit empty-result wording, not a blank screen or an ordinary slow load.
  const carousellEmpty = cfg.id === 'carousell' && (() => {
    const expected = norm(decode(target.pathname.replace(/^\/search\//i, '')));
    const texts = [(document.body.innerText || ''), ...[...document.querySelectorAll('h1,h2,h3,p,[role="heading"],[role="status"]')].map(e=>e.innerText || '')];
    return texts.some(raw => {
      const text = raw.replace(/\s+/g,' ').trim();
      const matches = text.matchAll(/your search\s+["“‘']([^"”’']{1,200})["”’']\s+(?:did not|didn['’]t|does not)\s+match\s+any\s+listings\b/gi);
      for (const m of matches) if (norm(m[1]) === expected) return true;
      return false;
    });
  })();
  const empty = carousellEmpty || lines.some(line => {
    const x = line.replace(/^sorry[!,.:]?\s+/i,'').replace(/[.!]+$/,'');
    return /^(?:no\s+(?:(?:matching|search|available|relevant)\s+)*(?:results?|listings?|products?|items?|matches|match)(?:\s+(?:found|were found|available|to show|yet))?(?:\s+(?:for|matching|that match|within|near|in|around|on)\b.*)?(?:[.!]\s*(?:try|please try|check|change|search)\b.*)?|(?:we |i )?(?:couldn['’]t|could not|can['’]t|cannot|didn['’]t|did not) find (?:any |matching )?(?:results?|listings?|products?|items?|matches|anything|a match)(?:\s+.*)?|(?:there (?:are|were) )?no (?:results?|listings?|products?|items?|matches) (?:that match|match|matching|available|found|within|for)\b.*|0\s+(?:search\s+)?(?:results?|listings?|products?|items?|matches)(?:\s+(?:for|found|in)\b.*)?|walang (?:resulta|nahanap)(?:\s+.*)?)$/i.test(x);
  });
  // Read only the keyword-matched search response captured in this temporary Shopee tab.
  // This is normal page traffic, not an additional HTTP request. The page can modify
  // its DOM, so treat the small, data-only bridge as untrusted and validate every field.
  let feed = null;
  if (cfg.id === 'shopee' && target.hash === '#price-vault-search') {
    try {
      const raw = document.documentElement.getAttribute('data-price-vault-feed') || '';
      if (raw.length <= 100000) {
        const f = JSON.parse(raw);
        if (norm(f.query) === norm(query) && Array.isArray(f.items) && f.items.length <= 100) {
          const items = f.items.filter(x => x && typeof x.title === 'string' && x.title.length >= 3 && x.title.length <= 140 &&
            typeof x.url === 'string' && /^https:\/\/shopee\.ph\/product\/\d+\/\d+$/.test(x.url) &&
            Number.isFinite(x.price) && x.price > 0 && x.price <= 100000000).map(x => ({
              title:x.title, url:x.url, price:x.price,
              rating:Number.isFinite(x.rating) && x.rating>=0 && x.rating<=5 ? x.rating : null,
              sold:Number.isSafeInteger(x.sold) && x.sold>=0 ? x.sold : null,
              cond:x.cond==='used'?'used':'new', soldOut:x.soldOut===true,
              image: typeof x.image==='string' && /^https:\/\/down-ph\.img\.susercontent\.com\/file\/[a-z0-9_-]+$/i.test(x.image) ? x.image : ''
            }));
          if (items.length) feed = {items, complete:f.complete===true && items.length===f.items.length};
        }
      }
    } catch {}
  }
  // A complete page of structured product records needs no further visual scrolling.
  if (feed?.complete) return result('cards','',feed.items,{links:feed.items.length,networkComplete:true,networkCount:feed.items.length,atEnd:true,busy:false});
  const seen = new Map(), fast = ['shopee','marketplace'].includes(cfg.id), cap = cfg.id === 'marketplace' ? 160 : cfg.id === 'shopee' ? 100 : cfg.id === 'lazada' ? 40 : 60;
  const money = /(?:₱|\bPHP\s*|\bP(?=\s*[\d]))[\s\u200b]*([\d,]+(?:\.\d{1,2})?)/i;
  const cleanUrl = value => {
    try {
      const u = new URL(value, location.href);
      if (!sameHost(u.hostname,target.hostname) || u.protocol !== 'https:') return null;
      const patterns = { shopee: /(?:-i\.\d+\.\d+|\/product\/\d+\/\d+)(?:\/|$)/i, lazada: /\/products\//i, carousell: /\/p\//i, marketplace: /\/marketplace\/item\/\d+/i, tiktok: /^\/(?:ph\/(?:pdp|view\/product)\/|view\/product\/)/i };
      if (!patterns[cfg.id]?.test(u.pathname)) return null;
      if (cfg.id==='tiktok') { if (u.searchParams.has('region') && u.searchParams.get('region').toUpperCase() !== 'PH') return null; if (/^\/view\/product\//i.test(u.pathname) && !u.searchParams.has('region')) u.searchParams.set('region','PH'); u.hash=''; return u.href; }
      return u.origin + u.pathname;
    } catch { return null; }
  };
  const linkCache = new Map();
  const productUrl = a => { if (!linkCache.has(a)) linkCache.set(a,cleanUrl(a.href)); return linkCache.get(a); };
  // Snapshot links once per invocation. Repeated querySelectorAll calls force
  // unnecessary work on large Shopee/Marketplace result grids.
  const anchors = [...document.querySelectorAll(cfg.link)].filter(a => productUrl(a));
  const links = () => fast ? anchors : [...document.querySelectorAll(cfg.link)].filter(a => productUrl(a));
  const known = new Set(fast && Array.isArray(cfg.known) ? cfg.known : []);
  // Empty messages sometimes coexist with recommended products. Ignore those suggestions.
  if (empty && !cfg.hadItems) return result('empty','No results');
  // Optional image metadata only: never wait for images or fetch a product page.
  const imageUrl = node => {
    if (!node) return '';
    const label = [node.alt,node.className,node.getAttribute('data-testid')].join(' ');
    if (/\b(?:avatar|profile|logo|icon|badge|placeholder|sprite)\b/i.test(label)) return '';
    if ((node.naturalWidth && node.naturalWidth < 48) || (node.naturalHeight && node.naturalHeight < 48)) return '';
    const srcset = (node.getAttribute('data-srcset') || node.getAttribute('srcset') || '').split(',').map(v=>v.trim().split(/\s+/)[0]).filter(Boolean);
    for (const value of [node.getAttribute('data-src'),node.getAttribute('data-lazy-src'),node.getAttribute('data-original'),node.currentSrc,node.getAttribute('src'),...srcset]) {
      if (!value || /(?:placeholder|spacer|transparent|blank\.(?:gif|png)|avatar|sprite)/i.test(value)) continue;
      try { const u = new URL(value,location.href); if (u.protocol==='https:' && !u.username && !u.password && u.href.length<=2048 && !/\.svg(?:$|[?#])/i.test(u.href)) return u.href; } catch {}
    }
    return '';
  };
  const imagesByListing = new Map();
  for (const a of anchors) {
    const key=productUrl(a);
    if (!key || known.has(key) || imagesByListing.has(key)) continue;
    for (const img of a.querySelectorAll('img')) { const src=imageUrl(img); if(src){imagesByListing.set(key,src);break;} }
  }
  const collect = () => {
    const anchors = links();
    const cardUrls = new WeakMap(), textCache = new WeakMap();
    // Index the nearest ancestors of all result links once, rather than doing
    // a fresh nested selector search for every card and ancestor.
    // 11 levels cover the 8-level price search plus the 3-level title search.
    if (fast) for (const a of anchors) {
      const url = productUrl(a);
      for (let e = a, depth = 0; e && e !== document.body && depth < 11; e = e.parentElement, depth++) {
        const old = cardUrls.get(e);
        if (old === undefined) cardUrls.set(e, url);
        else if (old !== url) cardUrls.set(e, null);
      }
    }
    const cardText = el => {
      if (!fast) return el.innerText || '';
      if (textCache.has(el)) return textCache.get(el);
      // Read normal rendered text first. For hidden tabs / split currency markup,
      // also collect DOM text nodes without depending on visual layout.
      let text = el.innerText || '';
      if (!money.test(text)) {
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        const parts=[]; let node;
        while ((node=walker.nextNode()) && parts.length<200) {
          if (node.parentElement?.closest('script,style,noscript,[hidden],[aria-hidden="true"]')) continue;
          const value=node.nodeValue.trim(); if(value)parts.push(value);
        }
        const fallback=parts.join('\n');
        if(money.test(fallback)) text=fallback;
      }
      textCache.set(el,text); return text;
    };
    const countCache = new WeakMap();
    const cardCount = el => {
      if (!fast) return new Set([...el.querySelectorAll(cfg.link)].map(productUrl).filter(Boolean)).size;
      if (cardUrls.has(el) && cardUrls.get(el) === null) return 2;
      if (countCache.has(el)) return countCache.get(el);
      const ids=new Set();
      if(el.matches(cfg.link)) {const u=productUrl(el); if(u)ids.add(u);}
      for (const node of el.querySelectorAll(cfg.link)) {const u=productUrl(node);if(u)ids.add(u);if(ids.size>1)break;}
      countCache.set(el,ids.size);return ids.size;
    };
    const pricedTextLinks = new Set(cfg.id === 'carousell' ? anchors.filter(a => money.test(a.innerText || '')).map(a => cleanUrl(a.href)) : []);
    for (const a of anchors) {
      const url = productUrl(a);
      if (!url) continue;
      if (seen.has(url) || known.has(url)) continue;
      if (cfg.id === 'carousell' && !(a.innerText || '').trim() && pricedTextLinks.has(url)) continue;
      let el = a, txt = '', card = a;
      for (let i = 0; i < 8 && el && el !== document.body; i++, el = el.parentElement) {
        const n = cardCount(el);
        if (n > 1) break; // never borrow a neighboring listing's price
        const raw = cardText(el);
        if (raw.length > 1800) break;
        if (money.test(raw)) { txt = raw; card = el; break; }
      }
      const m = txt.match(money);
      if (!m) continue;
      const price = parseFloat(m[1].replace(/,/g, ''));
      const cleanTitle = value => String(value || '').split(money)[0].trim().replace(/\s+/g, ' ');
      const validTitle = value => value.length >= 3 && !/^(?:see listing details|view (?:item|product|listing)|image|photo|sold out|brand new|like new|lightly used|well used|heavily used|description|free shipping|\d+(?:\.\d+)?(?:[kKmM])?\s*(?:sold|hours? ago|minutes? ago|days? ago)?)$/i.test(value) && !/^(?:\(category:|submitted by|listing id)/i.test(value);
      const lines = txt.split('\n').map(cleanTitle).filter(validTitle);
      const anchorLines = (fast ? cardText(a) : (a.innerText || '')).split('\n').map(cleanTitle).filter(validTitle);
      const img = a.querySelector('img[alt]');
      let title = [cleanTitle(a.getAttribute('title')), ...anchorLines, cleanTitle(a.getAttribute('aria-label')), cleanTitle(img?.alt), ...lines.sort((x,y)=>y.length-x.length)].find(validTitle) || '';
      if(fast) {
        // Marketplace often places the price before the title, and Shopee can
        // place the title in a separate div. Prefer title-like text over badges.
        let titleRoot=card;
        for(let parent=card.parentElement,j=0;parent && parent!==document.body && j<3;j++,parent=parent.parentElement){
          if(cardCount(parent)!==1 || cardText(parent).length>1200)break;titleRoot=parent;
        }
        const titleCandidates = [cleanTitle(a.getAttribute('title')), ...anchorLines, ...[...titleRoot.querySelectorAll('[title],h2,h3,[role="heading"], [data-testid*="title" i]')].map(e=>cleanTitle(e.getAttribute('title') || e.textContent)), ...lines, ...cardText(titleRoot).split('\n').map(cleanTitle), cleanTitle(img?.alt), cleanTitle(a.getAttribute('aria-label'))].filter(v=>validTitle(v) && !/^(?:sponsored|ad|sale|mall|preferred|free delivery|free shipping|[\d,.]+|\d+% off|\d+ (?:sold|km away)|available|see more|shop now|buy now|new listing)$/i.test(v));
        const queryWords = String(query).toLowerCase().match(/[a-z0-9]+/g)||[];
        const score = v => {const t=v.toLowerCase().replace(/[^a-z0-9]/g,'');return queryWords.filter(w=>t.includes(w)).length;};
        titleCandidates.sort((a,b)=>score(b)-score(a));
        title=titleCandidates[0]||title;
      }
      if (!title || !(price > 0)) continue;
      let rating = null, sold = null;
      for (const l of txt.split('\n').map(s => s.trim())) {
        const r = l.match(/^([1-5]\.\d{1,2})\s*(?:★|⭐)?$/);
        if (r) { rating = +r[1]; break; }
      }
      if (rating === null) { const r = txt.match(/([1-5]\.\d{1,2})\s*(?:★|⭐|stars?)|(?:★|⭐)\s*([1-5]\.\d{1,2})/i); if (r) rating = +(r[1] || r[2]); }
      const sm = txt.match(/([\d][\d.,]*)\s*([kKmM])?\+?\s*(?:sold|nabenta)\b/i) || txt.match(/\b(?:sold|nabenta)\s*:?\s*([\d][\d.,]*)\s*([kKmM])?/i);
      if (sm) { let n = parseFloat(sm[1].replace(/,/g, '')); const u = (sm[2] || '').toLowerCase(); if (u === 'k') n *= 1e3; if (u === 'm') n *= 1e6; if (!isNaN(n)) sold = Math.round(n); }
      let image=imagesByListing.get(url)||'';
      if (!image) {
        // Use only the same single-listing card, never a neighboring product.
        for (const node of card.querySelectorAll('img')) { image=imageUrl(node); if(image)break; }
      }
      seen.set(url, { title: title.slice(0, 140), price, url, rating, sold, image, cond: /(used|pre-?owned|pre-?loved|second ?hand|like new)/i.test(txt) ? 'used' : 'new', soldOut: /sold\s*out|out\s*of\s*stock|no longer available/i.test(txt) });
      if (seen.size >= cap) break;
    }
  };
  collect();
  if (feed) {
    const identity = u => {const m=u.match(/-i\.(\d+)\.(\d+)|\/product\/(\d+)\/(\d+)/);return m?(m[1]||m[3])+':'+(m[2]||m[4]):u;};
    const ids=new Set([...seen.keys(),...known].map(identity));
    for(const item of feed.items) if(!ids.has(identity(item.url))) {seen.set(item.url,item);ids.add(identity(item.url));}
  }
  // Facebook may use a nested scrolling feed instead of the document. Scroll
  // the actual feed when present. Never alter site visibility or security checks.
  let scroller = document.scrollingElement || document.documentElement;
  if (fast) {
    const first = links()[0];
    for(let e=first?.parentElement; e && e!==document.body; e=e.parentElement) {
      if(e.clientHeight>150 && e.scrollHeight>e.clientHeight+40 && /auto|scroll/.test(getComputedStyle(e).overflowY)) {scroller=e;break;}
    }
  }
  const root = scroller === document.scrollingElement || scroller === document.documentElement;
  const pos = fast ? scroller.scrollTop : window.scrollY, height = fast ? scroller.scrollHeight : document.documentElement.scrollHeight;
  const viewport = fast && !root ? scroller.clientHeight : innerHeight;
  const busy = !!document.querySelector('[aria-busy="true"]');
  const atEnd = pos + viewport >= height - 8;
  if (cfg.scroll && (seen.size || cfg.hadItems || links().length)) {
    if(fast) {
      const step=Math.max(viewport * 0.95,350);
      if(root) window.scrollBy({top:step,left:0,behavior:'instant'}); else scroller.scrollTop+=step;
    } else if(cfg.id==='lazada') window.scrollBy(0, Math.max(innerHeight * 0.8, 250));
    else window.scrollBy(0, Math.max(innerHeight * 1.25, 400));
  }
  return result(seen.size || (known.size && anchors.length) ? 'cards' : 'loading', '', [...seen.values()], {links:links().length, atEnd, pos, height, busy, ...(feed?{networkCount:feed.items.length}:{})});
}
// Runs inside a saved PRODUCT page. Prefer the displayed selling price over old prices,
// vouchers, delivery charges, installments and unrelated recommendations.
async function extractOne(expected = {}) {
  const fail = reason => ({ price: null, soldOut: false, reason });
  if (!document.body) return fail('Page content has not loaded');
  const host = location.hostname.toLowerCase(), path = location.pathname;
  const site = (expected.sid === 'facebook' ? 'marketplace' : expected.sid) || (host.includes('shopee') ? 'shopee' : host.includes('lazada') ? 'lazada' : host.includes('carousell') ? 'carousell' : host.includes('facebook') ? 'marketplace' : host.includes('tiktok') ? 'tiktok' : '');
  const patterns = { shopee: /(?:-i\.\d+\.\d+|\/product\/\d+\/\d+)(?:\/|$)/i, lazada: /\/products\//i, carousell: /\/p\//i, marketplace: /\/marketplace\/item\//i, tiktok: /\/(?:pdp|product)\//i };
  if (!patterns[site]) return fail('Unknown marketplace');
  const expectedHosts = { shopee: 'shopee.ph', lazada: 'lazada.com.ph', carousell: 'carousell.ph', marketplace: 'facebook.com', tiktok: 'tiktok.com' };
  if (host !== expectedHosts[site] && !host.endsWith('.' + expectedHosts[site])) return fail('Redirected outside the saved marketplace');
  // Reject redirects to a different listing when IDs are available.
  const identity = p => {
    if (site === 'shopee') { const m = p.match(/-i\.(\d+)\.(\d+)|\/product\/(\d+)\/(\d+)/i); return m && (m[1] || m[3]) + ':' + (m[2] || m[4]); }
    if (site === 'lazada') return p.match(/-i(\d+)/i)?.[1];
    if (site === 'marketplace') return p.match(/\/item\/(\d+)/i)?.[1];
    if (site === 'carousell') return p.match(/-(\d+)\/?$/)?.[1];
    if (site === 'tiktok') return p.match(/\/(\d+)\/?$/)?.[1];
  };
  try { const a = identity(new URL(expected.url).pathname), b = identity(path); if (a && b && a !== b) return fail('Redirected to a different item'); } catch {}
  if (/captcha|access denied|security verification|verify (?:that )?you are human|just a moment|log in to facebook/i.test(document.title) || /(?:^|\/)(?:login|signin|captcha|verify|checkpoint)(?:\/|$)/i.test(path)) return fail('Login or verification required');
  const amount = (value, plain = false) => {
    const s = String(value ?? '').replace(/[\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g, '').replace(/\s+/g, ' ').trim();
    const m = s.match(/^(?:PHP|₱|P|₱\s*PHP)\s*([\d,]+(?:\.\d{1,2})?)(?:\s*(?:[-–—~]|to)\s*(?:₱|PHP|P)?\s*[\d,]+(?:\.\d{1,2})?)?$/i)
      || (plain && s.match(/^([\d,]+(?:\.\d{1,2})?)$/));
    const n = m && Number(m[1].replace(/,/g, ''));
    return Number.isFinite(n) && n > 0 ? n : null;
  };
  const visible = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const excluded = e => {
    for (let a = e, i = 0; a && a !== document.body && i < 5; a = a.parentElement, i++) {
      const label = [a.className, a.id, a.getAttribute('data-testid'), a.getAttribute('aria-label')].filter(x => typeof x === 'string').join(' ');
      if (/original.?price|old.?price|list.?price|market.?price|strike|crossed|discount.?amount|voucher|coupon|installment|shipping|delivery|recommend|related.?product|similar.?item|seller.?other|price.?before|price.?was|price.?discount|price.?del/i.test(label)) return true;
      if (/^(DEL|S|STRIKE)$/.test(a.tagName) || getComputedStyle(a).textDecorationLine.includes('line-through')) return true;
    }
    return false;
  };
  const headings = [...document.querySelectorAll('h1,h2,[role="heading"], [data-testid="product-title"], .pdp-mod-product-badge-title')].filter(visible);
  const norm = s => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const wanted = norm(expected.title);
  const titleMatches = s => { const n = norm(s); return !wanted || (n && (wanted.includes(n) || n.includes(wanted) || wanted.split(' ').filter(w => w.length > 2).some(w => n.split(' ').includes(w)))); };
  const primaryTitle = headings.find(e => titleMatches(e.innerText)) || null;
  if (!patterns[site].test(path) && !primaryTitle) return fail('Product page not recognized after redirect');
  const distance = e => primaryTitle ? Math.abs(e.getBoundingClientRect().top - primaryTitle.getBoundingClientRect().top) : Math.abs(e.getBoundingClientRect().top);
  const read = (e, plain = false) => {
    if (!visible(e) || excluded(e)) return null;
    const raw = e.innerText || e.textContent || '';
    return amount(raw, plain) || (plain ? amount(e.getAttribute('data-price'), true) : null);
  };
  const findPrice = (selectors, plain = false, root = document) => {
    for (const selector of selectors) {
      const hits = [...root.querySelectorAll(selector)].map(e => ({ e, p: read(e, plain) })).filter(x => x.p != null && distance(x.e) < 1600);
      hits.sort((a, b) => distance(a.e) - distance(b.e));
      if (hits.length) return hits[0].p;
    }
    return null;
  };
  const siteSelectors = {
    shopee: ['[data-testid="product-price"]','[data-testid="price"]','._3n5NQx','.pqTWkA','.IZPeQz','.G27FPf','.Ybrg9j','.pmmxKx','[class*="product-price" i]','[class*="price-current" i]'],
    lazada: ['.pdp-price_type_normal','.pdp-price_type_promo','.pdp-product-price .pdp-price:not(.pdp-price_type_deleted)'],
    carousell: ['[data-testid="listing-price"]','[data-testid="price"]','[data-testid*="listing-price" i]','[itemprop="price"]'],
    marketplace: ['[data-testid="marketplace_listing_price"]','[data-testid="marketplace-listing-price"]'],
    tiktok: ['[data-testid="product-price"]','[data-testid="sale-price"]','[data-e2e="product-price"]','[class*="SalePrice"]','[class*="ProductPrice"]']
  };
  // Product-only JSON-LD; never walk into arbitrary recommendation/offer objects.
  const products = [];
  const collect = o => { if (!o || typeof o !== 'object') return; if (Array.isArray(o)) { o.forEach(collect); return; } if ([o['@type']].flat().some(t => /(?:^|\/)Product$/i.test(String(t)))) products.push(o); if (o['@graph']) collect(o['@graph']); if (o.mainEntity) collect(o.mainEntity); };
  for (const sc of document.querySelectorAll('script[type="application/ld+json"]')) { try { collect(JSON.parse(sc.textContent)); } catch {} }
  const product = products.find(p => { try { const u = new URL(p.url || p['@id'], location.href); return u.origin === location.origin && u.pathname === path; } catch { return false; } }) || (products.length === 1 && titleMatches(products[0].name) ? products[0] : null);
  const offers = product ? [product.offers || []].flat().filter(o => o && (!o.priceCurrency || /^(PHP)$/i.test(o.priceCurrency))) : [];
  const available = offers.filter(o => !/OutOfStock|SoldOut|Discontinued/i.test(o.availability || ''));
  const structuredOut = offers.length > 0 && available.length === 0;
  const structured = available.map(o => amount(o.price ?? o.lowPrice, true)).filter(p => p != null);
  let price = findPrice(siteSelectors[site], true);
  // Marketplace and Carousell often have no semantic price class: use the small
  // heading area, not the whole page, and require a standalone peso amount.
  if (price == null && primaryTitle) {
    let root = primaryTitle.parentElement;
    for (let i = 0; root && root !== document.body && i < 5; i++, root = root.parentElement) {
      if ((root.innerText || '').length > 1800 || root.querySelectorAll('h1,h2,[role="heading"]').length > 5) break;
      price = findPrice(['[itemprop="price"]','[data-testid*="price" i]','[class*="sale-price" i]','[class*="current-price" i]','[class*="price" i]'], true, root);
      if (price != null) break;
    }
  }
  if (price == null) price = findPrice(['[itemprop="price"]','[data-testid*="current-price" i]','[class*="sale-price" i]','[class*="current-price" i]'], true);
  if (price == null && structured.length) price = Math.min(...structured);
  if (price == null) {
    const currency = document.querySelector('meta[property="product:price:currency"],meta[itemprop="priceCurrency"]')?.content;
    if (!currency || /^PHP$/i.test(currency)) price = amount(document.querySelector('meta[property="product:price:amount"],meta[itemprop="price"],meta[property="og:price:amount"]')?.content, true);
  }
  // Last resort for marketplaces with generated/obfuscated CSS class names.
  // Match visible currency text, including currency and digits in separate spans.
  if (price == null) {
    const anchor = primaryTitle || headings.find(e => e.tagName === 'H1');
    const root = anchor?.closest('main,[role="main"],article') || document.querySelector('main,[role="main"]') || document.body;
    const anchorRect = anchor?.getBoundingClientRect();
    const currencyText = /(?:₱|PHP\s*|\bP\s*)[\s\u200b]*[\d,]+(?:\.\d{1,2})?/i;
    const badText = /\b(?:shipping|delivery|voucher|coupon|cashback|discount|save|off|installment|per month|monthly|minimum spend|original price|was)\b/i;
    const hits = [];
    for (const e of root.querySelectorAll('span,div,p,strong,b,h2,h3,output')) {
      if (!visible(e) || excluded(e) || (anchor && (e === anchor || e.contains(anchor)))) continue;
      const raw = (e.innerText || e.textContent || '').trim();
      if (!raw || raw.length > 90 || !currencyText.test(raw)) continue;
      let p = amount(raw);
      if (p == null) {
        const m = raw.match(/^(?:price|selling price|sale price|now|from)\s*:?\s*(.+)$/i);
        if (m) p = amount(m[1]);
      }
      if (p == null || badText.test(raw)) continue;
      // Only use the smallest readable element for a split currency/number group.
      if ([...e.children].some(c => visible(c) && amount(c.innerText || c.textContent) === p)) continue;
      const r = e.getBoundingClientRect();
      const dy = anchorRect ? Math.abs(r.top - anchorRect.top) : r.top;
      if (dy > (anchorRect ? 650 : Math.max(innerHeight, 900)) || r.bottom < 0) continue;
      // Check immediate price labels without rejecting an entire product panel.
      const parentText = (e.parentElement?.innerText || '').trim();
      if (parentText.length < 100 && badText.test(parentText) && (parentText.match(/(?:₱|PHP|\bP)\s*[\d,]+/gi) || []).length <= 1) continue;
      const font = parseFloat(getComputedStyle(e).fontSize) || 0;
      const weight = parseInt(getComputedStyle(e).fontWeight) || 400;
      const semantic = /price|amount/i.test([e.className, e.id, e.getAttribute('data-testid')].join(' '));
      const score = (semantic ? 40 : 0) + Math.min(font, 48) * 2 + (weight >= 600 ? 10 : 0) - dy / 12;
      hits.push({ p, score, dy, font });
    }
    hits.sort((a, b) => b.score - a.score);
    const best = hits[0], other = hits.find(h => h.p !== best?.p);
    if (best && (anchor || best.font >= 18) && (!other || best.score - other.score >= 7)) price = best.p;
    else if (best) return fail('Multiple possible prices; could not identify the item price');
  }
  const statusRoot = primaryTitle?.parentElement?.parentElement;
  const explicitOut = statusRoot && [...statusRoot.querySelectorAll('button,span,div,p')].some(e => visible(e) && /^(?:sold out|out of stock|item sold|no longer available|currently unavailable|this listing is sold)$/i.test((e.innerText || '').trim()));
  return { price, soldOut: !!(structuredOut || (price == null && explicitOut)), reason: price == null ? 'No readable item price found on the loaded page' : '' };
}
const waitLoad = (id, ms) => new Promise(res => {
  const done = () => { clearTimeout(t); chrome.tabs.onUpdated.removeListener(l); res(); };
  const t = setTimeout(done, ms), l = (i, c) => { if (i === id && c.status === 'complete') done(); };
  chrome.tabs.onUpdated.addListener(l);
  chrome.tabs.get(id).then(x => { if (x.status === 'complete') done(); }).catch(done);
});
// Search tabs never intentionally take focus from the user's browser. Shopee can
// use an active tab in a separate unfocused window.
async function runOnce(s, url, tab, onGrowth) {
  let last = '', redirectSince = 0, retried = false;
  const byUrl = new Map();
  let firstCards = 0, lastGrowth = 0, stable = 0, priorPos = null, priorHeight = null, scrolls = 0, lastScroll = 0, lastLinks = 0;
  let pendingRead = null; // Never queue overlapping DOM reads in a slow tab.
  let shopeeVisible = false, shopeeFeedCount = 0;
  let lazadaImageWaitSince = null;
  const focused = ['shopee','marketplace'].includes(s.id);
  const lazada = s.id === 'lazada';
  const immediate = focused || lazada;
  const began = Date.now(), maxWait = focused ? 40000 : lazada ? 55000 : 120000; // safety cap; never an empty-results signal
  const finish = (status,note='')=>({items:[...byUrl.values()],status,note: [note, ...(s.id==='shopee' && byUrl.size ? [shopeeFeedCount ? `${shopeeFeedCount} structured records observed` : 'HTML text reader', shopeeVisible ? 'Page reported visible' : 'Page remained hidden'] : [])].filter(Boolean).join(' · ')});
  try {
    while (!cancelSearch && Date.now()-began < maxWait) {
      const now = Date.now();
      try {
        const current = await chrome.tabs.get(tab.id);
        const u = new URL(current.url || 'about:blank'), target = new URL(url);
        const base = target.hostname.replace(/^www\./,'');
        const same = u.protocol==='https:' && u.hostname.replace(/^www\./,'')===base;
        if (current.status === 'loading' && u.href !== target.href && !['marketplace','shopee','carousell','tiktok','lazada'].includes(s.id)) { await sleep(650); continue; }
        if (same || (u.protocol==='https:' && u.hostname.endsWith('.'+base))) {
          const doScroll = (byUrl.size>0 || lastLinks>0) && now-lastScroll>=(focused?700:lazada?1800:900) && scrolls<(focused?26:12);
          const args = {id:s.id,link:s.link,url,hadItems:byUrl.size>0,scroll:doScroll};
          if(focused) args.known = [...byUrl.values()].map(x=>x.url);
          const read = () => chrome.scripting.executeScript({target:{tabId:tab.id},...(['shopee','marketplace','carousell','tiktok','lazada'].includes(s.id)?{injectImmediately:true}:{}),func:extract,args:[args]});
          // A timeout cannot cancel an executeScript call. Reuse the in-flight
          // promise for these slow feeds rather than piling more work onto them.
          if (immediate && !pendingRead) {
            const promise = read();
            pendingRead = {promise, scroll:doScroll};
            // Prevent unhandled rejection if the tab closes during a timeout.
            promise.catch(()=>{});
          }
          let [r] = [];
          let scrolled = doScroll;
          if(immediate) {
            const job = pendingRead;
            scrolled = job.scroll;
            let timer;
            try {
              const ready = await Promise.race([job.promise.then(value=>({value}),error=>({error})),new Promise(resolve=>{timer=setTimeout(()=>resolve(null),5000);})]);
              if(!ready) {last='Page reader still busy';continue;}
              pendingRead = null;
              if(ready.error) throw ready.error;
              [r] = ready.value;
            } finally {clearTimeout(timer);}
          } else [r] = await withTimeout(read(),5000);
          const out = r?.result;
          if (out) {
            if(s.id==='shopee') {shopeeVisible ||= out.visibility==='visible'; shopeeFeedCount=Math.max(shopeeFeedCount,out.networkCount||0);}
            if (out.status==='empty') return finish(byUrl.size?'done':'empty',byUrl.size?'':'No results');
            if (out.status==='blocked') return finish(byUrl.size?'partial':'blocked',out.note);
            if (out.status==='redirect') {
              if (!redirectSince) redirectSince=now;
              last=out.note;
              if (lazada && current.status==='complete' && now-redirectSince>=5000) return finish(byUrl.size?'partial':'unreadable',last);
              // Facebook may first resolve your saved Marketplace city, then navigate to results.
              // Retry once using the location path, never scrape the generic feed as query results.
              const city=u.pathname.match(/^\/marketplace\/([^/]+)\/?$/i)?.[1];
              if (s.id==='marketplace' && !retried && current.status==='complete' && now-redirectSince>=2500 && /^\/marketplace(?:\/[^/]+)?\/?$/i.test(u.pathname)) {
                const dest = new URL(url);
                if(city && !/^(?:search|item|you|create|category|categories|saved|selling|buying|inbox)$/i.test(city)) dest.pathname='/marketplace/'+city+'/search/';
                retried=true; redirectSince=0; await chrome.tabs.update(tab.id,{url:dest.href});
              }
            } else {
              redirectSince=0; last=''; lastLinks=out.links||0;
              const before=byUrl.size;
              let imagesAdded = false;
              for(const it of out.items||[]) {
                const key=searchKey(s,it), previous=byUrl.get(key);
                if(!previous) byUrl.set(key,it);
                else if(lazada && !previous.image && it.image) {byUrl.set(key,{...previous,image:it.image});imagesAdded=true;}
              }
              if(byUrl.size>before) {lastGrowth=now;stable=0;if(!firstCards)firstCards=now;}
              if((byUrl.size>before || imagesAdded) && onGrowth) await onGrowth([...byUrl.values()]);
              if (s.id==='shopee' && out.networkComplete && out.networkCount>0) return finish('done','Read '+out.networkCount+' products from Shopee’s search response; variant prices may be starting prices');
              if(scrolled){scrolls++;lastScroll=now;}
              if(byUrl.size && !out.busy && byUrl.size===before && out.atEnd && priorPos===out.pos && priorHeight===out.height) stable++; else if(byUrl.size===before) stable=0;
              priorPos=out.pos;priorHeight=out.height;
              const cap=s.id==='marketplace'?160:s.id==='shopee'?100:s.id==='lazada'?40:60;
              // Original style: several scroll passes, accumulating all unique
              // listings. Require a real stable bottom for these two lazy feeds;
              // a still-loading page is never described as empty.
              // A small hidden Shopee batch is not evidence of a complete page.
              // For normal visible pages settle sooner once a full-sized batch arrives.
              const shopeeSettled = s.id==='shopee' && byUrl.size>0 && !out.busy && out.atEnd && (
                (byUrl.size>=60 && stable>=3 && now-lastGrowth>=2000 && scrolls>=2) ||
                (out.visibility==='visible' && stable>=5 && now-lastGrowth>=5000 && scrolls>=6 && now-firstCards>=18000));
              const focusedSettled = s.id==='shopee' ? shopeeSettled : focused && byUrl.size>0 && !out.busy && out.atEnd && stable>=5 && now-lastGrowth>=5500 && scrolls>=6 && now-firstCards>=6500;
              const otherSettled = !focused && ((byUrl.size && !out.busy && stable>=3 && now-lastGrowth>=2000) || (firstCards && now-firstCards>=25000 && now-lastGrowth>=4000));
              if(byUrl.size>=cap || focusedSettled || otherSettled) {
                // Lazada may expose listing text before its lazy image URLs. Give
                // those URLs a bounded grace period; never wait for image downloads.
                if(!lazada || ![...byUrl.values()].some(it=>!it.image)) return finish('done');
                if(lazadaImageWaitSince===null) lazadaImageWaitSince=Date.now();
                if(Date.now()-lazadaImageWaitSince>=15000) return finish('done');
              }
            }
          }
        } else if (u.protocol!=='about:' && current.status==='complete') {
          last='Search redirected to '+u.hostname;
          if (!redirectSince) redirectSince=now;
          if(lazada && now-redirectSince>=5000) return finish(byUrl.size?'partial':'unreadable',last);
        }
      } catch(e) {last=String(e.message||e);if(lazada && /No tab with id|Invalid tab ID|tab was closed/i.test(last)) return finish(byUrl.size?'partial':'unreadable',last);}
      // Faster while these two feeds are actively loading; no polling after close.
      await sleep(focused ? (byUrl.size ? 400 : 300) : 650);
    }
    return finish(byUrl.size?'partial':'unreadable',byUrl.size?'Finished with available listings; page remained slow':last||(lastLinks?'Listings appeared but their prices could not be read in the background':'Page did not finish loading in the background; retry or check Brave site access'));
  } finally { /* the owning runSite closes the reusable tab */ }
}
// Merge by product identity within the single search page.
function searchKey(s, item) {
  const path = new URL(item.url).pathname;
  if (s.id === 'shopee') { const m = path.match(/-i\.(\d+)\.(\d+)|\/product\/(\d+)\/(\d+)/); if (m) return (m[1] || m[3]) + ':' + (m[2] || m[4]); }
  if (s.id === 'lazada') { const m = path.match(/-i(\d+)/i); if (m) return m[1]; }
  if (s.id === 'tiktok') { const m=path.match(/\/(\d+)\/?$/); if(m)return m[1]; }
  return item.url.replace(/\/$/, '');
}
// A failed desktop request does not establish regional unavailability.
// Retain exact matching PH search results as phone links if desktop verification is inconclusive.
async function validateTikTok(item) {
  const unavailable = /(?:not (?:currently )?available in (?:your|this|the current) (?:country|region)|product (?:is |has been )?(?:unavailable|removed|delisted))/i;
  const blocked = /<title[^>]*>\s*(?:security check|access denied|just a moment|captcha|verify)/i;
  const ctrl = new AbortController(), timer=setTimeout(()=>ctrl.abort(),4500);
  try {
    const response=await fetch(item.url,{credentials:'include',redirect:'follow',signal:ctrl.signal});
    const final=new URL(response.url || item.url), original=new URL(item.url);
    const id=original.pathname.match(/\/(\d+)\/?$/)?.[1];
    if(final.searchParams.get('enter_method')==='region_not_match' || (final.searchParams.has('region') && final.searchParams.get('region').toUpperCase()!=='PH') || /^\/(?:us|gb|sg|my|th|vn|id|mx|jp)\//i.test(final.pathname))return 'unavailable';
    const html=await response.text();
    // JSON errors and short error documents are explicit; do not match generic error strings in JS bundles.
    if(/^\s*\{/.test(html)) {try {const data=JSON.parse(html); if(unavailable.test(String(data.message||data.error||data.msg||'')))return 'unavailable';}catch{} return 'unverified';}
    if(unavailable.test(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,3000)))return 'unavailable';
    if(!response.ok || blocked.test(html) || !id || final.hostname!=='shop.tiktok.com' || !final.pathname.match(new RegExp('/'+id+'/?$')))return 'unverified';
    if(!/^\/ph\/(?:pdp|view\/product)\//i.test(final.pathname) && !(/^\/view\/product\//i.test(final.pathname)&&final.searchParams.get('region')?.toUpperCase()==='PH'))return 'unverified';
    const product=/<meta\b[^>]*(?:property|name)=["']og:type["'][^>]*content=["'](?:product|product\.item)["']/i.test(html)|| /"@type"\s*:\s*"Product"/i.test(html) || /"(?:product_id|productId)"\s*:\s*"?\d+"?/i.test(html);
    const php=/(?:₱|&#8369;|&#x20b1;|"(?:priceCurrency|currency|currency_code)"\s*:\s*"PHP"|\bPHP\s*\d)/i.test(html);
    return product && php && html.includes(id) ? 'verified' : 'unverified';
  } catch {return 'unverified';} finally {clearTimeout(timer);}
}
async function screenTikTok(items,q) {
  const candidates=items.filter(x=>relScore(q,x.title)===1 && !isAccessory(q,x.title) && !x.soldOut);
  const limit=18, confirmed=[]; let skipped=0, unverified=0;
  for(let i=0;!cancelSearch && i<Math.min(limit,candidates.length);i+=6){
    const batch=candidates.slice(i,i+6), verdicts=await Promise.all(batch.map(validateTikTok));
    batch.forEach((x,j)=>{
      if(verdicts[j]==='unavailable'){skipped++;return;}
      const id=new URL(x.url).pathname.match(/\/(\d+)\/?$/)?.[1];
      if(!id){skipped++;return;}
      const verified=verdicts[j]==='verified'; if(!verified)unverified++;
      confirmed.push({...x,regionVerified:verified,regionStatus:verified?'verified':'unverified',mobileUrl:'https://shop.tiktok.com/ph/view/product/'+id});
    });
  }
  return {items:confirmed,skipped,unverified,limited:Math.max(0,candidates.length-limit)};
}
// A search owns exactly one temporary window. Keep the original Shopee
// visibility workaround, but route every marketplace into that same window.
function searchPageUrl(s,q,page=1) {
  const dest=new URL(s.url(encodeURIComponent(q)));
  if(page>1)dest.searchParams.set('page',String(page));
  if(s.id==='shopee')dest.hash='price-vault-search';
  return dest.href;
}
async function createSearchSession(q, originWindowId) {
  let windowId;
  const firstTabs=new Map(), owned=new Set();
  let tabOperations=Promise.resolve(), parked=null;
  // Serialize tab creation/retirement so the last tab cannot close the
  // window between Lazada pages or while another platform is starting.
  const queue=fn=>{const job=tabOperations.catch(()=>{}).then(fn);tabOperations=job;return job;};
  const removeTab=async id=>{
    // Do not remove a tab the user has moved outside our temporary window.
    const current=await chrome.tabs.get(id).catch(()=>null);
    if(current && (windowId==null || current.windowId===windowId))await chrome.tabs.remove(id).catch(()=>{});
  };
  try {
    const shopee=SITES.find(s=>s.id==='shopee');
    // Match the user's normal browser bounds without requesting a focused/maximized window.
    let bounds={width:1280,height:800};
    if(Number.isInteger(originWindowId)&&originWindowId>=0){
      const origin=await chrome.windows.get(originWindowId).catch(()=>null);
      if(origin && origin.state!=='minimized' && origin.width>=800 && origin.height>=500){
        bounds={width:origin.width,height:origin.height};
        if(Number.isInteger(origin.left)&&Number.isInteger(origin.top)){bounds.left=origin.left;bounds.top=origin.top;}
      }
    }
    const w=await chrome.windows.create({url:searchPageUrl(shopee,q),focused:false,type:'normal',...bounds});
    windowId=w.id;
    const tab=w.tabs?.[0] || (await chrome.tabs.query({windowId,active:true}))[0];
    if(!tab || tab.id==null)throw new Error('No search tab in worker window');
    owned.add(tab.id);firstTabs.set(shopee.id,tab);
  } catch(e) {
    if(windowId!=null)await chrome.windows.remove(windowId).catch(()=>{});
    windowId=undefined;firstTabs.clear();owned.clear();
  }
  const open=async(s,url,page)=>{
    if(page===1 && firstTabs.has(s.id)){const tab=firstTabs.get(s.id);firstTabs.delete(s.id);return tab;}
    return queue(async()=>{
      if(cancelSearch)throw new Error('Search cancelled');
      const target=windowId??originWindowId;
      const tab=await chrome.tabs.create({url,active:false,...(Number.isInteger(target)&&target>=0?{windowId:target}:{})});
      owned.add(tab.id);
      if(parked!=null){const old=parked;parked=null;await removeTab(old);}
      return tab;
    });
  };
  const retire=tab=>queue(async()=>{
    if(!tab)return;
    if(windowId==null){await removeTab(tab.id);return;}
    const tabs=await chrome.tabs.query({windowId}).catch(()=>[]);
    if(!tabs.some(t=>t.id===tab.id))return;
    const other=tabs.filter(t=>t.id!==tab.id);
    if(!other.length){parked=tab.id;return;} // final window cleanup closes this tab too
    // Give Facebook the active slot once Shopee is done, without OS focus.
    if(tabs.find(t=>t.id===tab.id)?.active){
      const next=other.find(t=>owned.has(t.id)&&/facebook\.com\/marketplace/.test(t.url||t.pendingUrl||''));
      if(next)await chrome.tabs.update(next.id,{active:true}).catch(()=>{});
    }
    await removeTab(tab.id);
  });
  const close=async()=>{
    await tabOperations.catch(()=>{});
    if(windowId==null){await Promise.all([...owned].map(removeTab));return;}
    // The whole temporary window is ours. If the user deliberately added
    // their own tabs, keep those safe and close only extension-owned tabs.
    const tabs=await chrome.tabs.query({windowId}).catch(()=>null);
    if(tabs && tabs.some(t=>!owned.has(t.id)&& !/^(?:about:blank|(?:chrome|brave):\/\/newtab\/?|chrome-search:\/\/local-ntp\/)/.test(t.url||t.pendingUrl||''))){
      await Promise.all([...owned].map(removeTab));return;
    }
    await chrome.windows.remove(windowId).catch(async()=>{
      await Promise.all([...owned].map(removeTab));
    });
  };
  // Open all four first pages before any reader can retire the initial tab.
  // All tabs load concurrently while Shopee remains active in the unfocused window.
  await Promise.allSettled(SITES.filter(s=>!firstTabs.has(s.id)).map(async s=>{
    const tab=await open(s,searchPageUrl(s,q),1);firstTabs.set(s.id,tab);
  }));
  return {open,retire,close,note:windowId==null?'Separate window unavailable; used background tab':'Shared unfocused search window'};
}
async function runSite(s, q, onPage, session) {
  const merged = new Map(), notes = [], total = s.pages || 1;
  let completed = 0, status = 'unreadable';
  for(let page=1;page<=total && !cancelSearch;page++) {
    const url=searchPageUrl(s,q,page);
    let tab, r={items:[],status:'unreadable',note:''};
    const combine = items => {for(const it of items) {
      const key=searchKey(s,it), previous=merged.get(key);
      if(!previous) merged.set(key,it);
      else if(s.id==='lazada' && !previous.image && it.image) merged.set(key,{...previous,image:it.image});
    }};
    const before=merged.size;
    try {
      tab=await session.open(s,url,page);
      await chrome.tabs.update(tab.id,{autoDiscardable:false}).catch(()=>{});
      r=await runOnce(s,url,tab,async items=>{combine(items);if(onPage)await onPage([...merged.values()],page-1,total);});
    } catch(e) {r.note='Failed: '+(e.message||e);}
    finally {if(tab)await session.retire(tab).catch(()=>{});}
    if(s.id==='shopee')r.note=[r.note,session.note].filter(Boolean).join(' · ');
    combine(r.items); completed=page; status=r.status;
    if(total>1) notes.push(`Page ${page}: ${merged.size-before} new listings${r.note?' ('+r.note+')':''}`);
    else if(r.note)notes.push(r.note);
    if(['shopee','marketplace'].includes(s.id) && r.items.length) notes.push(`${r.items.length} readable listings before matching`);
    if(onPage)await onPage([...merged.values()],page,total);
    if(cancelSearch || r.status==='blocked' || (page===1 && (r.status==='empty' || (s.id==='lazada' && r.status==='unreadable' && !merged.size))))break;
  }
  return {items:[...merged.values()],status:merged.size?'done':status,note:notes.join(' · '),pagesDone:completed,pagesTotal:total};
}
let searching = false, cancelSearch = false, searchJob = null, checkJob = null;
// Manual cancellation shares the existing search stop flag, but never touches Vault jobs.
let manualSearchCancel = false, closeActiveSearch = null;
function requestSearchCancel() {
  if (!searchJob && !searching) return false;
  manualSearchCancel = true; cancelSearch = true;
  // Closing only the owned search window also interrupts slow in-flight page reads.
  if (closeActiveSearch) closeActiveSearch();
  return true;
}
async function startSearch(q, mode = 'parallel') {
  if (searching) return;
  searching = true; cancelSearch = false; manualSearchCancel = false;
  const started=Date.now();
  mode='parallel';
  const st = { q, busy: true, t: started, mode, sites: {}, results: [] };
  let writes = Promise.resolve();
  const publish = () => { st.t = Date.now(); const snapshot = JSON.parse(JSON.stringify(st)); writes = writes.catch(() => {}).then(() => set({ state: snapshot })); return writes; };
  const update = (s, items, status, note = '', pagesDone = 0, pagesTotal = 0) => {
    const found = items.map(x => ({ ...x, sid: s.id, plat: s.name, rel: relScore(q, x.title) }));
    const ok = found.filter(x => x.rel === 1 && !x.soldOut && !isAccessory(q,x.title)).length;
    st.results = st.results.filter(x => x.sid !== s.id).concat(found);
    st.sites[s.id] = { name: s.name, state: status === 'cancelled' ? 'cancelled' : status === 'reading' ? 'reading' : status === 'empty' ? 'empty' : ok ? 'done' : status==='filtered' || found.length ? 'filtered' : 'issue', n: ok, note: note || (status !== 'reading' && found.length && !ok ? 'No exact available matches — try partial matches or another search' : ''), pagesDone, pagesTotal };
    return publish();
  };
  let session;
  try {
    SITES.forEach(s => st.sites[s.id] = { name: s.name, state: mode==='serial'?'queued':'reading', n: 0, note: '', pagesDone: 0, pagesTotal: s.pages || 1 });
    await publish();
    let originWindowId;
    try { originWindowId=(await chrome.windows.getLastFocused({windowTypes:['normal']})).id; } catch {}
    session=await createSearchSession(q,originWindowId);
    // The stop button and finally block share one cleanup promise.
    let closePromise;
    closeActiveSearch = () => closePromise ||= Promise.resolve().then(()=>session.close()).catch(e=>console.warn('Price Vault search window cleanup failed',e));
    if (manualSearchCancel) await closeActiveSearch();
    const run = async s => {
      if(cancelSearch) return;
      try {
        await update(s, [], 'reading', '', 0, s.pages||1);
        const r = await runSite(s, q, (items, done, total) => update(s, items, 'reading', '', done, total), session);
        await update(s, r.items, manualSearchCancel ? 'cancelled' : r.status, r.note, r.pagesDone, r.pagesTotal);
      } catch (e) { if (manualSearchCancel) { st.sites[s.id].state='cancelled'; await publish(); } else await update(s, [], 'unreadable', 'Failed: ' + (e.message || e)); }
    };
    // Wait for every reader, including failures, before closing the shared window.
    await Promise.allSettled(SITES.map(run));
  } finally {
    if(closeActiveSearch) await closeActiveSearch();
    else if(session)await session.close().catch(e=>console.warn('Price Vault search window cleanup failed',e));
    closeActiveSearch=null;
    if(cancelSearch) for(const site of Object.values(st.sites)) if(site.state==='reading'||site.state==='queued'){site.state=manualSearchCancel?'cancelled':'issue';site.note=manualSearchCancel?'Search cancelled.':'Search stopped for Vault price check.';}
    if(manualSearchCancel) st.cancelled=true;
    st.busy = false; st.elapsedMs=Date.now()-started; searching = false; await publish();
  }
}
// ---- Open / Check prices, kept dead simple: open link → get amount → record. Done. ----
let recordQueue = Promise.resolve();
function recordPrice(id, out, sum) {
  const job = recordQueue.then(() => writePrice(id, out, sum));
  recordQueue = job.catch(() => {});
  return job;
}
async function writePrice(id, out, sum) {
  const v = (await get('vault')) || [];
  const i = v.find(x => x.id === id);
  if (!i) return;
  const prev = i.hist[i.hist.length - 1][1];
  i.checkedAt = Date.now();
  i.checkReason = out?.reason || '';
  if (out && out.soldOut && !(out.price > 0)) { i.checkStatus = 'soldout'; if (sum) sum.soldout++; }
  else if (out && out.price > 0) {
    i.checkStatus = 'ok';
    if (Math.round(out.price * 100) !== Math.round(prev * 100)) {
      i.hist.push([Date.now(), out.price]); if (sum) sum.updated++;
      if (out.price < prev || (i.target && out.price <= i.target && prev > i.target))
        chrome.notifications.create({ type: 'basic', iconUrl: 'icon128.png', title: 'Price drop on ' + i.plat, message: `${i.title.slice(0, 70)}: ${peso(prev)} → ${peso(out.price)}` }).catch(() => {});
    } else if (sum) sum.same++;
  } else { i.checkStatus = 'failed'; if (sum) sum.failed++; }
  await set({ vault: v });
}
// Step 2+3 for an ALREADY-OPEN tab: poll until the amount shows, then record it. Bounded, never hangs.
async function readAndRecord(tabId, item, sum) {
  let last = { price: null, soldOut: false, reason: 'No result returned from the product page' }, candidate = null;
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    await sleep(1000);
    try {
      const [r] = await withTimeout(chrome.scripting.executeScript({ target: { tabId }, func: extractOne, args: [{ url: item.url, title: item.title, sid: item.sid || '' }] }), 5000);
      const out = (r && r.result) || { price: null, soldOut: false };
      if (out.price > 0 || out.soldOut) {
        if (candidate && candidate.price === out.price && candidate.soldOut === out.soldOut) { last = out; break; }
        candidate = out;
      } else { candidate = null; last = out; }
    } catch (e) { candidate = null; last = { price: null, soldOut: false, reason: 'Page access/read error: ' + String(e.message || e).slice(0, 160) }; }
  }
  if (candidate && !(last.price > 0) && !last.soldOut) last = candidate;
  await recordPrice(item.id, last, sum);
  return last;
}
// Automatic Vault checks use one active tab inside an unfocused worker window.
// Navigate that tab rather than creating active tabs, which can raise Brave's window.
async function createVaultSession(firstUrl) {
  let windowId, workerId, first = true, originWindowId;
  try { originWindowId = (await chrome.windows.getLastFocused({windowTypes:['normal']})).id; } catch {}
  const restoreFocusIfRaised = async () => {
    if (!Number.isInteger(originWindowId) || originWindowId === windowId) return;
    try {
      const focused = await chrome.windows.getLastFocused({windowTypes:['normal']});
      if (focused.id === windowId && focused.focused) {
        await chrome.windows.update(originWindowId, {focused:true});
      }
    } catch {} // Original window may have been closed by the user.
  };
  const removeOwned = async () => {
    if (workerId == null) return;
    const tab = await chrome.tabs.get(workerId).catch(() => null);
    if (tab && tab.windowId === windowId) await chrome.tabs.remove(workerId).catch(() => {});
  };
  try {
    // Match the search worker's bounds so product pages get the same viewport.
    let bounds={width:1280,height:800};
    if(Number.isInteger(originWindowId)&&originWindowId>=0){
      const origin=await chrome.windows.get(originWindowId).catch(()=>null);
      if(origin && origin.state!=='minimized' && origin.width>=800 && origin.height>=500){
        bounds={width:origin.width,height:origin.height};
        if(Number.isInteger(origin.left)&&Number.isInteger(origin.top)){bounds.left=origin.left;bounds.top=origin.top;}
      }
    }
    let w;
    try {
      // Explicitly maximize the worker rather than inheriting a small normal window.
      // Maximized state cannot be combined with explicit bounds.
      w = await chrome.windows.create({url:firstUrl, focused:false, type:'normal', state:'maximized'});
    } catch {
      // Some Chromium builds may reject maximized inactive creation.
      w = await chrome.windows.create({url:firstUrl, focused:false, type:'normal', ...bounds});
    }
    windowId = w.id;
    if(w.state!=='maximized'){
      // Do not combine focused:false with maximized in windows.update.
      try { await chrome.windows.update(windowId,{state:'maximized'}); }
      catch(e) { console.warn('Price Vault: worker window could not be maximized',e); }
    }
    const tab = w.tabs?.[0] || (await chrome.tabs.query({windowId,active:true}))[0];
    if (!tab || tab.id == null) throw new Error('No price-check tab in worker window');
    workerId = tab.id;
    checkTabs.add(workerId);
    await restoreFocusIfRaised();
    await chrome.tabs.update(workerId,{autoDiscardable:false}).catch(() => {});
  } catch (e) {
    if (windowId != null) await chrome.windows.remove(windowId).catch(() => {});
    if (workerId != null) checkTabs.delete(workerId);
    throw e;
  }
  return {
    async open(url) {
      const tab = await chrome.tabs.get(workerId);
      if (tab.windowId !== windowId) throw new Error('Price-check tab moved out of worker window');
      if (first) { first = false; return tab; }
      // No active:true, no window activation and no extra product tabs.
      return await chrome.tabs.update(workerId,{url});
    },
    async retire() {}, // Reuse the worker tab until the batch ends.
    async close() {
      try {
        const tabs = await chrome.tabs.query({windowId}).catch(() => null);
        if (!tabs || tabs.some(t => t.id !== workerId)) { await removeOwned(); return; }
        await chrome.windows.remove(windowId).catch(removeOwned);
      } finally { checkTabs.delete(workerId); }
    }
  };
}
// Read the saved link, record its price, and retire the product tab.
async function openReadRecord(item, sum, session = null) {
  let tabId = null;
  try {
    const tab = session ? await session.open(item.url) : await chrome.tabs.create({ url: item.url, active: true });
    tabId = tab.id;
    checkTabs.add(tabId);
    await waitLoad(tabId, 20000);
    return await readAndRecord(tabId, item, sum);
  } catch (e) {
    console.warn('Price Vault: could not open/read', item.title, e);
    await recordPrice(item.id, { price: null, soldOut: false, reason: 'Could not open/read tab: ' + String(e.message || e).slice(0, 160) }, sum);
    return { price: null, soldOut: false };
  } finally {
    if (tabId != null) {
      try { if (session) await session.retire(tabId); else await chrome.tabs.remove(tabId).catch(() => {}); }
      finally { if (!session) checkTabs.delete(tabId); }
    }
  }
}
async function openOne(id) {
  const v = (await get('vault')) || [];
  const item = v.find(x => x.id === id);
  if (item) await openReadRecord(item, null);
}
// "Check prices" = click Open on every saved item in the folder, one at a time.
const checkTabs = new Set();
let checkingItems = false;
async function checkItems(folder, loose = false) {
  if (checkingItems) return;
  checkingItems = true;
  let session;
  try {
    const v0 = (await get('vault')) || [];
    const folders = loose ? (await get('folders')) || [] : [];
    const items = loose ? v0.filter(i => !folders.includes(i.folder)) : folder == null ? v0 : v0.filter(i => (i.folder || '') === folder);
    const sum = { updated: 0, same: 0, soldout: 0, failed: 0 };
    await set({ progress: { active: true, folder: folder || '__all', done: 0, total: items.length, current: '', t: Date.now() } });
    if (items.length) {
      try { session = await createVaultSession(items[0].url); }
      catch (e) {
        // A failed worker window must not open product tabs in the main browser.
        const reason = 'Could not create the background price-check window: ' + String(e.message || e);
        session = {open: async () => { throw new Error(reason); }, retire: async () => {}, close: async () => {}};
      }
    }
    let done = 0;
    for (const item of items) {
      await set({ progress: { active: true, folder: folder || '__all', done, total: items.length, current: item.title.slice(0, 36), t: Date.now() } });
      await openReadRecord(item, sum, session);
      done++;
      await set({ progress: { active: true, folder: folder || '__all', done, total: items.length, current: '', t: Date.now() } });
    }
    if (session) { await session.close(); session = null; }
    await set({ progress: { active: false, folder: folder || '__all', done, total: items.length, current: '', t: Date.now() }, lastSummary: { folder: folder || '__all', t: Date.now(), ...sum }, lastCheck: Date.now() });
  } catch (e) {
    console.warn('Price Vault checkItems failed', e);
    await set({ progress: { active: false, folder: folder || '__all', done: 0, total: 0, current: '', t: Date.now() } }).catch(() => {});
  } finally {
    if (session) await session.close().catch(e => console.warn('Price Vault check window cleanup failed', e));
    checkingItems = false;
  }
}
// When YOU click Open on a saved card, the link opens normally; once loaded, record its price automatically.
const handledTabs = new Set();
chrome.tabs.onUpdated.addListener(async (tabId, info) => {
  if (info.status !== 'complete' || handledTabs.has(tabId) || checkTabs.has(tabId)) return;
  const p = await get('pendingOpen');
  if (!p || Date.now() - p.t > 3 * 60 * 1000) return;
  const tab = await chrome.tabs.get(tabId).catch(() => null);
  if (!tab || checkTabs.has(tabId) || sane(tab.url || '') !== sane(p.url)) return;
  handledTabs.add(tabId);
  setTimeout(() => handledTabs.delete(tabId), 60000);
  const v = (await get('vault')) || [];
  const item = v.find(x => x.id === p.id);
  if (item) readAndRecord(tabId, item, null); // tab stays open for you to look at
});
// Search and manual price checks are mutually exclusive. The saved progress is display-only.
function requestCheck(folder, loose = false, automatic = false) {
  if(checkJob || checkingItems || (automatic && (searchJob || searching))) return false;
  if(searchJob || searching) cancelSearch = true;
  const previousSearch = searchJob;
  checkJob = (async()=>{
    if(previousSearch) await previousSearch.catch(()=>{});
    await checkItems(folder,loose);
  })().catch(e=>console.warn('Price Vault check failed',e)).finally(()=>{checkJob=null;});
  return true;
}
chrome.runtime.onMessage.addListener((m, _s, send) => {
  if(m.type==='job-status') { send({checking:!!checkJob||checkingItems,searching:!!searchJob||searching,cancelling:manualSearchCancel&&(!!searchJob||searching)}); return; }
  if (m.type === 'cancel-search') { send({ok:1,stopping:requestSearchCancel()}); return; }
  if (m.type === 'search') {
    if(checkJob || checkingItems) {send({ok:0,reason:'Vault price check is running. Try again when it finishes.'});return;}
    if(searchJob || searching){send({ok:0,reason:'A search is already running.'});return;}
    searchJob=startSearch(m.q,m.mode).catch(e=>console.warn('Price Vault search failed',e)).finally(()=>{searchJob=null;});
    send({ok:1}); return;
  }
  if (m.type === 'open-item') { openOne(m.id).then(() => send({ ok: 1 })); return true; }
  if (['check-items', 'check-folder', 'check'].includes(m.type)) {
    const started=requestCheck(m.type==='check'?null:m.folder??null,!!m.loose);
    send({ok:1,started});
  }
});
const ensureAlarm = () => chrome.alarms.get('check').then(a => { if (!a) chrome.alarms.create('check', { periodInMinutes: 360 }); });
chrome.runtime.onInstalled.addListener(ensureAlarm);
chrome.runtime.onStartup.addListener(ensureAlarm);
chrome.alarms.onAlarm.addListener(a => { if (a.name === 'check') requestCheck(null,false,true); });
