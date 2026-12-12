const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const peso = n => '₱' + Math.round(n).toLocaleString('en-PH');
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
const isAcc = x => isAccessory(S?.q,x.title);
const DEFAULT_FILTERS = { sort: 'asc', stars: 0, sold: 0, platform: 'all', condition: 'all' };
let flt = {...DEFAULT_FILTERS}, seq = 0;
let stoppingSearch = false;
const FOPT = { condition: [['all','Any condition'],['new','Brand new'],['used','Secondhand']], platform: [['all','All platforms'],['shopee','Shopee'],['lazada','Lazada'],['carousell','Carousell'],['marketplace','FB Marketplace']], sort: [['asc', 'Price: low → high'], ['desc', 'Price: high → low'], ['sold', 'Most sold'], ['rating', 'Top rated']],
  stars: [[0, 'Any rating'], [3, '3★ & up'], [4, '4★ & up'], [4.5, '4.5★ & up']], sold: [[0, 'Any sold'], [10, '10+ sold'], [100, '100+ sold'], [1000, '1K+ sold']] };
const fdd = k => { const cur = FOPT[k].find(o => o[0] === flt[k]) || FOPT[k][0];
  return `<div class="dd"><button class="ddb" data-ddt="f:${k}"><span>${cur[1]}</span><i></i></button>${ddOpen === 'f:' + k ? `<div class="ddm down">${FOPT[k].map(o => `<button class="${o[0] === flt[k] ? 'sel' : ''}" data-fk="${k}" data-fv="${o[0]}">${o[1]}</button>`).join('')}</div>` : ''}</div>`; };
const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1000 ? (n / 1000).toFixed(n >= 1e4 ? 0 : 1) + 'K' : String(n);
const metaHTML = x => { const a = []; if (x.rating != null) a.push('★ ' + x.rating.toFixed(1)); if (x.sold != null && x.sold > 0) a.push(fmt(x.sold) + ' sold'); return a.length ? `<div class="mut" style="margin-bottom:6px">${a.join(' · ')}</div>` : ''; };
const readUI = () => { try { return JSON.parse(localStorage.getItem('pv.popupUI') || '{}') || {}; } catch { return {}; } };
const ui = readUI();
let compareKeys = Array.isArray(ui.compareKeys) ? ui.compareKeys.filter(k=>typeof k==='string').slice(0,3) : [];
let compareQuery = typeof ui.compareQuery==='string' ? ui.compareQuery : '';
const savedScroll = { search: 0, vault: 0, ...(ui.scroll || {}) };
let tab = ui.tab === 'vault' ? 'vault' : 'search', S = null, V = [], LC = 0, hideAcc = true, partial = false, first = true, F = [], openF = new Set(Array.isArray(ui.folders) ? ui.folders : []), ren = null, ddOpen = null, checking = null, prog = null, LS = null;

// Restore only recognized filter values from the existing popup preferences.
let rememberedPlatform = false;
for (const key of Object.keys(FOPT)) {
  const value = ui.filters?.[key];
  if (FOPT[key].some(o => o[0] === value)) {
    flt[key] = value;
    if (key === 'platform') rememberedPlatform = true;
  }
}
if (typeof ui.hideAcc === 'boolean') hideAcc = ui.hideAcc;
if (typeof ui.partial === 'boolean') partial = ui.partial;

// Persist the popup tab, open folders, and scroll positions without altering saved Vault data.
let uiRendered = false, restoringScroll = false;
function saveUI() {
  try { localStorage.setItem('pv.popupUI', JSON.stringify({tab, folders:[...openF], scroll:savedScroll, filters:flt, hideAcc, partial, compareKeys, compareQuery})); } catch {}
}
function rememberScroll() { if (uiRendered && !restoringScroll) { savedScroll[tab] = (document.scrollingElement || document.body).scrollTop; saveUI(); } }
function switchTab(next) {
  if (next === tab) return;
  rememberScroll(); tab = next; ddOpen = null; saveUI();
  uiRendered = false;
}
document.addEventListener('scroll', rememberScroll, {passive:true, capture:true});
window.addEventListener('pagehide', () => { rememberScroll(); saveUI(); });
// ---------- theme (dark/light, remembered) ----------
function applyTheme(th) {
  document.documentElement.setAttribute('data-theme', th);
  document.querySelectorAll('[data-th]').forEach(b => b.classList.toggle('on', b.dataset.th === th));
  chrome.storage.local.set({ theme: th }).catch(() => {});
}
document.querySelectorAll('[data-th]').forEach(b => b.addEventListener('click', () => applyTheme(b.dataset.th)));

async function load() {
  const my = ++seq;
  const d = await chrome.storage.local.get(['state', 'vault', 'lastCheck', 'folders', 'theme', 'progress', 'lastSummary', 'searchPlatform']);
  let jobs = null;
  if(d.progress?.active || d.state?.busy || checking) jobs = await chrome.runtime.sendMessage({type:'job-status'}).catch(()=>null);
  if (my !== seq) return;
  if (!rememberedPlatform && d.searchPlatform && FOPT.platform.some(o=>o[0]===d.searchPlatform)) { flt.platform=d.searchPlatform; rememberedPlatform=true; }
  if (d.theme) { document.documentElement.setAttribute('data-theme', d.theme); document.querySelectorAll('[data-th]').forEach(b => b.classList.toggle('on', b.dataset.th === d.theme)); }
  else { const th = window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'; document.documentElement.setAttribute('data-theme', th); document.querySelectorAll('[data-th]').forEach(b => b.classList.toggle('on', b.dataset.th === th)); }
  S = d.state || null; V = d.vault || []; LC = d.lastCheck || 0; F = d.folders || [];
  const p = d.progress;
  if(S?.busy && jobs && jobs.searching===false) S={...S,busy:false,sites:Object.fromEntries(Object.entries(S.sites).map(([k,v])=>[k,(v.state==='reading'||v.state==='queued')?{...v,state:'issue',note:'Previous search interrupted. Search again.'}:v]))};
  stoppingSearch = !!S?.busy && (stoppingSearch || !!jobs?.cancelling);
  prog = p && p.active && (jobs ? jobs.checking : Date.now()-p.t<120000) ? p : null;
  checking = prog ? prog.folder : jobs?.checking ? (checking || '__all') : null;
  if (prog && prog.folder !== '__all') openF.add(prog.folder);
  LS = d.lastSummary || null;
  let fix = false;
  for (const i of V) if (!i.folder) { i.folder = i.q; fix = true; }
  const names = [...new Set([...F, ...V.map(i => i.folder).filter(Boolean)])];
  if (fix || names.length !== F.length) { F = names; await chrome.storage.local.set({ vault: V, folders: F }); return; }
  if (first && S) $('#q').value = S.q; first = false;
  render();
}
// Identify the same saved listing even when a marketplace changes its slug or tracking URL.
function vaultListingKey(url) {
  try {
    const u = new URL(url), host = u.hostname.toLowerCase().replace(/^www\./, ''), path = u.pathname.replace(/\/+$/, '');
    const on = domain => host === domain || host.endsWith('.' + domain);
    let m;
    if (on('shopee.ph') && (m = path.match(/-i\.(\d+)\.(\d+)$|^\/product\/(\d+)\/(\d+)$/i))) return 'shopee:' + (m[1] || m[3]) + ':' + (m[2] || m[4]);
    if (on('lazada.com.ph') && (m = path.match(/-i(\d+)(?:-s\d+)?(?:\.html)?$/i))) return 'lazada:' + m[1];
    if (on('carousell.ph') && /^\/p\//i.test(path) && (m = path.match(/-(\d+)$/))) return 'carousell:' + m[1];
    if (on('facebook.com') && (m = path.match(/\/marketplace\/item\/(\d+)$/i))) return 'marketplace:' + m[1];
    if (on('tiktok.com') && /\/(?:pdp|product)\//i.test(path) && (m = path.match(/\/(\d+)$/))) return 'tiktok:' + m[1];
    return u.origin + path + u.search;
  } catch { return String(url || ''); }
}
// Images are optional, lazy-loaded, and never part of a search's completion criteria.
function thumbnail(item) {
  let src='';
  try { const u=new URL(item.image || ''); if(u.protocol==='https:' && !u.username && !u.password && u.href.length<=2048)src=u.href; } catch {}
  return `<div class="pv-thumb" aria-hidden="true"><span class="pv-image-placeholder"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m3 17 5-5 4 4 4-5 5 6"/></svg></span>${src?`<img src="${esc(src)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`:''}</div>`;
}
document.addEventListener('load', e=>{ if(e.target.matches?.('.pv-thumb img'))e.target.classList.add('ready'); },true);
document.addEventListener('error', e=>{ if(e.target.matches?.('.pv-thumb img'))e.target.remove(); },true);
function comparisonItems() {
  if (!S || compareQuery!==S.q) return [];
  const byKey=new Map(S.results.map(x=>[vaultListingKey(x.url),x]));
  return compareKeys.map(k=>byKey.get(k)).filter(Boolean);
}
function compareBar() {
  const bar=$('#compare-bar'), n=comparisonItems().length;
  const show=tab==='search' && n>0;
  bar.hidden=!show; document.body.classList.toggle('has-compare',show);
  bar.innerHTML=show?`<div><strong>${n} of 3 selected</strong><small>${n===1?'Choose one more listing':'Ready to compare'}</small></div><button class="sm" id="compare-clear">Clear</button><button class="p sm" id="compare-show" ${n<2?'disabled':''}>Compare</button>`:'';
}
function compareContent() {
  const dialog=$('#compare-dialog'), items=comparisonItems();
  if(items.length<2){if(dialog.open)dialog.close();return;}
  const saved=new Set(V.map(v=>vaultListingKey(v.url)));
  const available=items.filter(x=>!x.soldOut && Number.isFinite(x.price));
  const low=available.length?Math.min(...available.map(x=>x.price)):null;
  const high=available.length?Math.max(...available.map(x=>x.price)):null;
  const row=(label,fn)=>`<tr><th scope="row">${label}</th>${items.map(x=>`<td>${fn(x)}</td>`).join('')}</tr>`;
  dialog.innerHTML=`<div class="row sp"><div><h2>Compare listings</h2><div class="mut">${items.length} products · listed prices</div></div><button class="sm" id="compare-close" aria-label="Close comparison">✕</button></div>
    <div class="compare-table-wrap"><table class="compare-table"><thead><tr><th scope="col">Listing</th>${items.map(x=>`<th scope="col">${thumbnail(x)}<div class="compare-name" title="${esc(x.title)}">${esc(x.title)}</div><div class="mut">${esc(x.plat)}</div></th>`).join('')}</tr></thead><tbody>
    ${row('Price',x=>`<strong class="${!x.soldOut&&x.price===low?'good':''}">${vaultPeso(x.price)}</strong>${!x.soldOut&&x.price===low?'<div class="compare-low">Lowest</div>':''}`)}
    ${row('Condition',x=>x.cond==='used'?'Used':x.cond==='new'?'New':'—')}
    ${row('Rating',x=>Number.isFinite(x.rating)?'★ '+x.rating.toFixed(1):'—')}
    ${row('Sold',x=>Number.isFinite(x.sold)?fmt(x.sold):'—')}
    ${row('Status',x=>x.soldOut?'Sold out':'Listed')}
    ${row('Vault',x=>saved.has(vaultListingKey(x.url))?'<span class="good">✓ Saved</span>':'—')}
    ${row('',x=>`<a class="b compare-open" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">Open</a>`)}</tbody></table></div>
    ${low!==null&&high>low?`<div class="compare-savings"><span class="mut">Price difference</span><strong class="good">${vaultPeso(high-low)}</strong></div>`:''}<p class="mut compare-note">Prices may vary by variant, shipping and vouchers. — means unavailable data.</p>`;
}
function searchHTML() {
  if (!S) return '<p class="mut">Search for a product to compare prices across shops.</p>';
  const shopStatus = s => s.state === 'queued' || s.state === 'reading' ? (s.n ? s.n + ' found…' : 'Searching…') : s.state === 'cancelled' ? (s.n ? s.n + ' found · stopped' : 'Stopped') : s.state === 'done' ? s.n + ' found' : s.state === 'empty' ? 'No results' : s.state === 'filtered' ? 'No exact matches' : 'Couldn’t load';
  const chips = Object.values(S.sites).map(s => `<span class="pl" title="${esc(s.state === 'issue' ? (s.note || 'Try searching again') : shopStatus(s))}">${esc(s.name)}: ${shopStatus(s)}</span>`).join(' ');
  const candidates = S.results.filter(x => (flt.platform==='all'||x.sid===flt.platform) && x.sid!=='tiktok').map(x=>({...x,rel:relScore(S.q,x.title)}));
  const hidden = candidates.filter(x => x.rel < 1).length;
  const rel = candidates.filter(x => x.rel === 1 || (partial && x.rel >= 0.75));
  const accN = rel.filter(isAcc).length;
  const outN = rel.filter(x => x.soldOut).length;
  const L = rel.filter(x => (flt.condition==='all'||x.cond===flt.condition) && !(hideAcc && isAcc(x)) && (!flt.stars || (x.rating != null && x.rating >= flt.stars)) && (!flt.sold || (x.sold != null && x.sold >= flt.sold)))
    .sort((a, b) => flt.sort === 'desc' ? b.price - a.price : flt.sort === 'sold' ? (b.sold ?? -1) - (a.sold ?? -1) || a.price - b.price : flt.sort === 'rating' ? (b.rating ?? -1) - (a.rating ?? -1) || a.price - b.price : a.price - b.price);
  const avail = L.filter(x => !x.soldOut && !(x.sid==='tiktok' && x.regionStatus==='unverified'));
  const minP = avail.length ? Math.min(...avail.map(x => x.price)) : 0;
  const savedListings = new Map(V.map(i => [vaultListingKey(i.url), i]));
  return `<div class="row sp" style="margin:10px 0 6px"><span class="mut" role="status">${S.busy ? (stoppingSearch ? 'Stopping search…' : 'Searching shops…') : S.cancelled ? 'Search cancelled' : 'Search complete'}</span><span class="mut">${L.length} ${L.length === 1 ? 'listing' : 'listings'} shown</span></div><div class="row wrap" style="margin:6px 0 10px">${chips}</div>
  <div class="row wrap" style="margin:6px 0"><label class="mut" title="Hides cases, covers, chargers, straps, stickers and similar add-ons so they don't clutter your results"><input type="checkbox" id="acc" ${hideAcc ? 'checked' : ''}> Hide accessories (${accN})</label>
  <label class="mut"><input type="checkbox" id="par" ${partial ? 'checked' : ''}> Include partial matches (${hidden} hidden)</label>${outN ? `<span class="mut">${outN} sold out</span>` : ''}</div>
  <div class="row sp filter-heading"><span class="mut">Filters</span><button class="sm reset-filters" id="reset-filters" title="Restore default search filters">↺ Reset filters</button></div>
  <div class="row" style="margin:6px 0 0;position:relative;z-index:26">${fdd('platform')}${fdd('condition')}</div>
  <div class="flt">${fdd('sort')}${fdd('stars')}${fdd('sold')}</div>
  ${S.busy && !S.results.length ? '<p class="mut">Finding products…</p>' : ''}
  ${L.map(x => { const saved = savedListings.get(vaultListingKey(x.url)); return `<div class="card ${x.soldOut ? 'soldout' : ''} ${!x.soldOut && x.regionStatus!=='unverified' && x.price === minP ? 'best' : ''}"><div class="row sp"><span class="pl">${esc(x.plat)} · ${x.cond}</span>${x.soldOut ? '<span class="tagout">Sold out</span>' : x.regionStatus!=='unverified' && x.price === minP ? '<span class="tag">Cheapest</span>' : ''}</div>
  <div class="listing-preview">${thumbnail(x)}<div class="listing-text"><div class="t" title="${esc(x.title)}">${esc(x.title)}</div>${metaHTML(x)}<label class="compare-pick"><input type="checkbox" data-compare="${esc(vaultListingKey(x.url))}" ${compareQuery===S.q&&compareKeys.includes(vaultListingKey(x.url))?'checked':''} ${compareQuery===S.q&&compareKeys.length>=3&&!compareKeys.includes(vaultListingKey(x.url))?'disabled title="Maximum 3 listings"':''}> Compare</label></div></div>${x.sid==='tiktok' && x.mobileUrl ? `<div class="mut" style="margin-bottom:6px">${x.regionStatus==='unverified'?'Desktop availability unverified · ':''}<a href="${esc(x.mobileUrl)}" target="_blank" rel="noopener noreferrer" style="color:inherit" title="Copy or send this link to your phone if the desktop site is unavailable">Phone link</a></div>` : ''}<div class="row sp"><span class="price">${peso(x.price)}</span>
  <span class="row">${x.soldOut ? '' : `<a class="b" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">Open</a>`}${saved ? `<button class="sm" disabled style="color:var(--good);opacity:1;cursor:default" title="Saved in ${esc(saved.folder || 'Unsorted')}">✓ Saved</button>` : x.soldOut ? '' : `<button class="p" data-save="${esc(x.url)}">Save</button>`}</span></div></div>`; }).join('')}
  ${S.busy ? '' : L.length ? '' : '<p class="mut">No matching listings with the current filters.</p>'}`;
}
const ddHTML = i => `<div class="dd"><button class="ddb" data-ddt="${i.id}"><span>${esc(i.folder || 'Unsorted')}</span><i></i></button>${ddOpen === i.id ? `<div class="ddm">${['', ...F].map((f, k) => `<button class="${f === (i.folder || '') ? 'sel' : ''}" data-pick="${k}" data-for="${i.id}">${esc(f || 'Unsorted')}</button>`).join('')}</div>` : ''}</div>`;
const whenTxt = ts => { const s = Math.max(0, Math.floor((Date.now() - ts) / 1000)); if (s < 60) return 'just now'; const m = Math.floor(s / 60); if (m < 60) return m + 'm ago'; const h = Math.floor(m / 60); if (h < 24) return h + 'h ago'; return Math.floor(h / 24) + 'd ago'; };
const vaultPeso = n => '₱' + Number(n).toLocaleString('en-PH', { maximumFractionDigits: 2 });
const itemHTML = i => { const h = i.hist, now = h[h.length - 1], d = Math.round((now[1] - h[0][1]) * 100) / 100;
  return `<div class="card${ddOpen === i.id ? ' up' : ''}"><div class="row sp"><span class="pl">${esc(i.plat)}</span><button data-del="${i.id}" style="border:0;background:none;padding:4px 8px" title="Remove">✕</button></div>
  <div class="listing-preview">${thumbnail(i.image?i:(S?.results||[]).find(x=>vaultListingKey(x.url)===vaultListingKey(i.url))||i)}<div class="listing-text"><div class="t" title="${esc(i.title)}">${esc(i.title)}</div></div></div><div class="row sp wrap"><span class="price">${vaultPeso(now[1])}</span>
  <span class="${d < 0 ? 'good' : d > 0 ? 'bad' : 'mut'}">${d ? (d < 0 ? '▼ ' : '▲ ') + vaultPeso(Math.abs(d)) + ' since saved' : 'No change yet'}</span></div>
  <div class="checkrow"><span class="mut">${i.checkStatus === 'failed' ? '⚠ ' + esc(i.checkReason || 'Couldn’t read this page — tap Open, then check again') : i.checkStatus === 'soldout' ? 'Marked sold out on the site' : 'Checked ' + whenTxt(i.checkedAt || now[0])}</span></div>
  <div class="actrow"><input class="n" type="number" min="0" placeholder="Target ₱" data-tg="${i.id}" value="${i.target || ''}">
  ${ddHTML(i)}
  <a class="b" href="${esc(i.url)}" target="_blank" rel="noopener noreferrer" data-openrec="${i.id}" title="Open this item's page — its price is recorded automatically">Open</a></div></div>`; };
// "Check prices" lives OUTSIDE <summary> so clicking it never collapses the folder.
const secHTML = (name, items, real) => `<details data-k="${esc(name)}" ${openF.has(name) ? 'open' : ''}><summary><span><b>${esc(name)}</b> <span class="mut">(${items.length})</span></span></summary><div class="in">
  <div class="row" style="margin:2px 0 8px"><button class="p sm" data-fchk="${esc(name)}" data-loose="${real ? 0 : 1}" ${!items.length || checking ? 'disabled' : ''}>${checking === name ? 'Checking…' : '✓ Check prices'}</button>
  ${ren === name ? `<input id="rn" value="${esc(name)}" style="flex:1"><button class="p sm" data-rok="${esc(name)}">Rename</button>` : real ? `<button class="sm" data-ren="${esc(name)}">Rename</button><button class="sm" data-delf="${esc(name)}">Delete folder</button>` : ''}</div>
  ${prog && prog.folder === name ? `<div class="prog"><i style="width:${prog.total ? Math.round(100 * prog.done / prog.total) : 0}%"></i></div><div class="mut">Checking ${esc(prog.current || 'saved item')}… ${prog.done} of ${prog.total} checked</div>` : ''}
  ${items.map(itemHTML).join('') || '<p class="mut">Empty.</p>'}</div></details>`;
function vaultHTML() {
  const loose = V.filter(i => !F.includes(i.folder));
  return `<div class="row sp" style="margin:10px 0 4px"><span class="mut">${LC ? 'Last check ' + new Date(LC).toLocaleString() : 'Auto-checks every 6 hours'}</span><button class="p" id="chk" ${checking ? 'disabled' : ''}>${checking === '__all' ? 'Checking…' : 'Check all'}</button></div>
  ${prog && prog.folder === '__all' ? `<div class="prog"><i style="width:${prog.total ? Math.round(100 * prog.done / prog.total) : 0}%"></i></div><div class="mut" role="status">${prog.done} of ${prog.total} checked${prog.current ? ' · ' + esc(prog.current) : ''}</div>` : ''}
  ${LS ? `<div class="mut" style="margin-bottom:6px">Last ${LS.folder === '__all' ? 'check-all' : 'check of “' + esc(LS.folder) + '”'}: ${LS.updated} updated · ${LS.same} no change${LS.soldout ? ' · ' + LS.soldout + ' sold out' : ''}${LS.failed ? ' · ' + LS.failed + ' couldn’t be read' : ''} (${whenTxt(LS.t)})</div>` : '<div class="mut" style="margin-bottom:8px">Check prices to refresh your saved items.</div>'}
  <form id="nf" class="row"><input id="nfn" placeholder="New folder name"><button>Add folder</button></form>` +
    F.map(f => secHTML(f, V.filter(i => i.folder === f), true)).join('') + (loose.length ? secHTML('Unsorted', loose, false) : '') +
    (V.length || F.length ? '' : '<p class="mut">Nothing saved yet. Press Save on a listing and it lands in a folder named after your search.</p>');
}
function render() {
  const action = $('#search-action');
  action.type = S?.busy ? 'button' : 'submit';
  action.textContent = S?.busy ? (stoppingSearch ? 'Stopping…' : 'Cancel') : 'Search';
  action.disabled = !!S?.busy && stoppingSearch;
  if (document.activeElement && document.activeElement.matches('#body input:not([type=checkbox])')) return;
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === tab));
  const sy = uiRendered ? (document.scrollingElement || document.body).scrollTop : Math.max(0, Number(savedScroll[tab]) || 0);
  restoringScroll = true; $('#body').innerHTML = tab === 'search' ? searchHTML() : vaultHTML(); (document.scrollingElement || document.body).scrollTop = sy;
  compareBar(); if($('#compare-dialog').open)compareContent();
  uiRendered = true; restoringScroll = false; saveUI();
}
$('#f').addEventListener('submit', e => { e.preventDefault(); const q = $('#q').value.trim(); if (!q || S?.busy || checking) return; switchTab('search'); ddOpen = null; first = false; stoppingSearch = false; compareKeys=[]; compareQuery=q; S = { q, busy: true, t: Date.now(), results: [], sites: {} }; render(); chrome.runtime.sendMessage({ type: 'search', q, mode: 'parallel' }).then(r=>{if(!r?.ok) load();}).catch(()=>load()); });
document.addEventListener('click', async e => {
  const t = e.target;
  if (t.id==='reset-filters') {
    flt={...DEFAULT_FILTERS}; hideAcc=true; partial=false; ddOpen=null; rememberedPlatform=true;
    saveUI(); chrome.storage.local.set({searchPlatform:'all'}).catch(()=>{}); render(); return;
  }
  if(t.id==='compare-clear'){compareKeys=[];saveUI();render();return;}
  if(t.id==='compare-show'){if(comparisonItems().length>=2){compareContent();$('#compare-dialog').showModal();}return;}
  if(t.id==='compare-close'){$('#compare-dialog').close();return;}
  if (t.id === 'search-action' && S?.busy) {
    e.preventDefault();
    if (stoppingSearch) return;
    stoppingSearch = true; render();
    try { const r=await chrome.runtime.sendMessage({type:'cancel-search'}); if(!r?.stopping) {stoppingSearch=false; await load();} }
    catch {stoppingSearch=false; await load();}
    return;
  }
  // Folder "Check prices": don't let the click collapse the folder (it's inside <summary>), then start the check and return.
  const fb = t.closest && t.closest('[data-fchk]');
  if (fb) {
    e.preventDefault();
    if (checking) return;
    checking = fb.dataset.fchk; openF.add(fb.dataset.fchk); render();
    chrome.runtime.sendMessage({ type: 'check-items', folder: fb.dataset.fchk, loose: fb.dataset.loose === '1' }).then(() => load()).catch(() => { checking = null; render(); });
    return;
  }
  if (t.id === 'chk') {
    if (checking) return;
    checking = '__all'; render();
    chrome.runtime.sendMessage({ type: 'check-items' }).then(() => load()).catch(() => { checking = null; render(); });
    return;
  }
  // "Open" on a saved card is a normal link (always opens). Just remember WHICH item it was,
  // so the background records that page's price once it loads.
  const ob = t.closest && t.closest('[data-openrec]');
  if (ob) {
    const it = V.find(v => v.id === ob.dataset.openrec);
    if (it) chrome.storage.local.set({ pendingOpen: { id: it.id, url: it.url, t: Date.now() } }).catch(() => {});
    // no preventDefault — let the link open
  }
  const dt = t.closest('[data-ddt]'), pk = t.closest('[data-pick]'), fk = t.closest('[data-fk]');
  if (fk) { flt[fk.dataset.fk] = ['sort','platform','condition'].includes(fk.dataset.fk) ? fk.dataset.fv : +fk.dataset.fv; ddOpen = null; if(fk.dataset.fk==='platform') { rememberedPlatform=true; chrome.storage.local.set({searchPlatform:flt.platform}).catch(()=>{}); } saveUI(); render(); return; }
  if (dt) { ddOpen = ddOpen === dt.dataset.ddt ? null : dt.dataset.ddt; render(); return; }
  if (pk) { V.find(v => v.id === pk.dataset.for).folder = +pk.dataset.pick ? F[+pk.dataset.pick - 1] : ''; ddOpen = null; await chrome.storage.local.set({ vault: V }); render(); return; }
  if (ddOpen && !t.closest('.dd')) { ddOpen = null; render(); }
  if (t.dataset.t) { switchTab(t.dataset.t); render(); }
  if (t.dataset.save) {
    const x = S.results.find(r => r.url === t.dataset.save), q = S.q.trim();
    const folder = F.find(f => f.toLowerCase() === q.toLowerCase()) || q;
    if (!x || V.some(v => vaultListingKey(v.url) === vaultListingKey(x.url))) { render(); return; }
    V.unshift({ id: Date.now().toString(36), title: x.title, plat: x.plat, sid: x.sid, url: x.url, ...(x.image?{image:x.image}:{}), q: S.q, folder, hist: [[Date.now(), x.price]], target: 0 });
    if (!F.includes(folder)) F.push(folder);
    openF.add(folder);
    await chrome.storage.local.set({ vault: V, folders: F });
    render();
  }
  if (t.dataset.ren) { ren = t.dataset.ren; openF.add(ren); render(); }
  if (t.dataset.rok) {
    const old = t.dataset.rok, nn = $('#rn').value.trim(); ren = null;
    if (nn && nn !== old) { V.forEach(i => { if (i.folder === old) i.folder = nn; }); F = [...new Set(F.map(f => f === old ? nn : f))]; openF.add(nn); await chrome.storage.local.set({ vault: V, folders: F }); } else render();
  }
  if (t.dataset.delf) { const f = t.dataset.delf; V.forEach(i => { if (i.folder === f) i.folder = ''; }); F = F.filter(x => x !== f); await chrome.storage.local.set({ vault: V, folders: F }); }
  if (t.dataset.del) { V = V.filter(v => v.id !== t.dataset.del); await chrome.storage.local.set({ vault: V }); }
  // (Folder / all check buttons are handled at the top of this listener.)
});
document.addEventListener('change', async e => {
  if(e.target.dataset.compare && S){
    const k=e.target.dataset.compare;
    if(compareQuery!==S.q){compareKeys=[];compareQuery=S.q;}
    if(e.target.checked){if(compareKeys.length<3&&!compareKeys.includes(k))compareKeys.push(k);}else compareKeys=compareKeys.filter(x=>x!==k);
    saveUI();render();return;
  }
  if (e.target.id === 'acc') { hideAcc = e.target.checked; saveUI(); render(); }
  if (e.target.id === 'par') { partial = e.target.checked; saveUI(); render(); }
  if (e.target.dataset.mv) { e.target.blur(); V.find(v => v.id === e.target.dataset.mv).folder = e.target.value; await chrome.storage.local.set({ vault: V }); }
  if (e.target.dataset.tg) { V.find(v => v.id === e.target.dataset.tg).target = +e.target.value || 0; await chrome.storage.local.set({ vault: V }); }
});
document.addEventListener('submit', async e => {
  if (e.target.id !== 'nf') return; e.preventDefault();
  const n = $('#nfn').value.trim(); if (!n || F.some(f => f.toLowerCase() === n.toLowerCase())) return;
  F.push(n); openF.add(n); await chrome.storage.local.set({ folders: F });
});
document.addEventListener('toggle', e => { const k = e.target.dataset && e.target.dataset.k; if (k && e.target.isConnected) { e.target.open ? openF.add(k) : openF.delete(k); saveUI(); } }, true);
chrome.storage.onChanged.addListener(load);
setInterval(() => { if (S?.busy || checking) load(); }, 1500);
load();
