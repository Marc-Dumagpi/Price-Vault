// Only runs on Price Vault's temporary search pages. Observe the website's own
// successful keyword search responses, without generating requests or touching login data.
(() => {
  'use strict';
  if (location.hash !== '#price-vault-search' || location.pathname.replace(/\/$/,'') !== '/search') return;
  const norm = s => String(s || '').trim().replace(/\s+/g,' ').toLowerCase();
  const query = new URL(location.href).searchParams.get('keyword');
  if (!query) return;
  const rows = new Map(); let complete = false;
  const relevant = value => {
    try {
      const u = new URL(value, location.href);
      return u.origin===location.origin && /^\/api\/v4\/search\/(?:search_items|search_page_common)\/?$/.test(u.pathname) && norm(u.searchParams.get('keyword'))===norm(query);
    } catch { return false; }
  };
  const publish = () => {
    if (document.documentElement) document.documentElement.setAttribute('data-price-vault-feed', JSON.stringify({query, items:[...rows.values()], complete}));
  };
  const ingest = (data,url) => {
    try {
      if (!relevant(url) || !data || (data.error != null && data.error !== 0 && data.error !== '0') || (data.error_code != null && data.error_code !== 0 && data.error_code !== '0')) return;
      const root = data.data || data;
      const page = root.items_response || root;
      const items = page.items;
      if (!Array.isArray(items) || !items.length || items.length>100) return;
      let parsed=0;
      for (const entry of items) {
        const x = entry?.item_basic;
        if (!x || typeof x.name!=='string' || x.name.trim().length<3) continue;
        const shop=String(x.shopid ?? entry.shopid ?? ''), id=String(x.itemid ?? entry.itemid ?? '');
        if (!/^\d+$/.test(shop)||!/^\d+$/.test(id)|| (x.currency && x.currency!=='PHP') || (x.price_currency && x.price_currency!=='PHP')) continue;
        const amount=x.price_min>0?x.price_min:x.price;
        if (!Number.isSafeInteger(amount) || amount<=0 || amount>100000000*100000) continue;
        const rating=x.item_rating?.rating_star, sold=x.historical_sold;
        const row={title:x.name.trim().slice(0,140),url:`https://shopee.ph/product/${shop}/${id}`,price:amount/100000,
          rating:typeof rating==='number'&&rating>=0&&rating<=5?rating:null,
          sold:Number.isSafeInteger(sold)&&sold>=0?sold:null,
          image:typeof x.image==='string' && /^[a-z0-9_-]{8,160}$/i.test(x.image) ? 'https://down-ph.img.susercontent.com/file/'+x.image : '',
          cond:x.condition===2?'used':'new',soldOut:x.stock===0 && x.has_lowest_price===false};
        if(rows.has(shop+':'+id)||rows.size<100)rows.set(shop+':'+id,row);
        parsed++;
      }
      // Do not treat a 40-row intermediate batch as a complete 60-row search.
      // A full ordinary search batch or explicit last page is sufficient for a
      // one-page search. Small/incomplete batches still use the DOM fallback.
      const limit=Number(new URL(url,location.href).searchParams.get('limit')) || 60;
      if (parsed===items.length && (rows.size>=Math.max(60,limit) || page.nomore===true || page.no_more===true)) complete=true;
      if(rows.size)publish();
    } catch { /* observation must never break the page */ }
  };
  const originalFetch=window.fetch;
  if(typeof originalFetch==='function') window.fetch=function(...args){
    const promise=Reflect.apply(originalFetch,this,args);
    try {
      const input=args[0], url=typeof input==='string'||input instanceof URL?String(input):input?.url;
      if(relevant(url)) promise.then(response=>{if(response.ok && relevant(response.url || url)) response.clone().json().then(data=>ingest(data,response.url || url)).catch(()=>{});}).catch(()=>{});
    } catch {}
    return promise;
  };
  const open=XMLHttpRequest.prototype.open, send=XMLHttpRequest.prototype.send, requests=new WeakMap();
  XMLHttpRequest.prototype.open=function(...args){
    const result=Reflect.apply(open,this,args);
    try {requests.set(this,String(args[1]));}catch{}
    return result;
  };
  XMLHttpRequest.prototype.send=function(...args){
    try {
      const url=requests.get(this);
      if(relevant(url)) this.addEventListener('load',()=>{
        try {if(this.status>=200&&this.status<300&&relevant(this.responseURL||url)) ingest(this.responseType==='json'?this.response:JSON.parse(this.responseText),this.responseURL||url);}catch{}
      },{once:true});
    } catch {}
    return Reflect.apply(send,this,args);
  };
})();
