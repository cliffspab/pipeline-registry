// ==UserScript==
// @name         DC-X Desk Hub: Grab + Tools 0-5 + Shift Pack
// @namespace    bkp-desk
// @version      3.1.1
// @updateURL    https://cliffspab.github.io/pipeline-registry/DC-X%20Desk%20Hub.user.js
// @downloadURL  https://cliffspab.github.io/pipeline-registry/DC-X%20Desk%20Hub.user.js
// @description  Contextual DC-X tools only: story grab, DCX 0-6 pulls, Grok handoff. Outputs live on the Desk Editor page, which also shows every grab and pull and can start pulls in an open DC-X tab.
// @match        https://dcx.bangkokpost.co.th/*
// @match        http://dcx.bangkokpost.co.th/*
// @match        https://grok.com/*
// @match        https://cliffspab.github.io/pipeline-registry/*
// @inject-into  page
// @noframes
// @grant        GM_setClipboard
// @grant        GM_xmlhttpRequest
// @connect      docs.google.com
// @connect      googleusercontent.com
// @connect      *.googleusercontent.com
// @grant        GM_registerMenuCommand
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_deleteValue
// @grant        GM_openInTab
// @grant        GM_addValueChangeListener
// ==/UserScript==

/*
  3.1.1 (18 Dec 2026): the full Desk Hub page is back at desk/; the DC-X live
  section shows there as well as on the Desk Editor page.

  3.1.0 (14 Dec 2026): GitHub Pages is the only update source. Built on 3.0.4;
  restores the 2.0.8 TOOLS line on every grab (after SLUG, before COUNTS).
  The pCloud 2.0.x line (shift pack in the panel) is retired; do not install it.

  3.0.2: the desk page is now the Desk Editor page at the site root
  (cliffspab.github.io/pipeline-registry/); desk/ redirects there.

  3.0.1: the News/Oped/Inter tick box is gone; no other desk uses lotto slugs.

  3.0.0 (30 Nov 2026): slimmed to what needs a DC-X page. The @name is kept so
  ScriptCat installs this over 2.3.2.

  - Outputs, packs, sources and links are gone from the script: the desk page
    (cliffspab.github.io/pipeline-registry/desk/) is their only home. The panel
    links to it. assemble.js and the Google/GitHub fetches are no longer loaded.
  - BYLINE is out of the grab and of COUNTS again (the 25 Nov change, lost when
    2.3.3 never reached this machine).
  - DCX 6 Lotto: stories with "lotto" in the slug, publishing today to today+7,
    any status; full pull, since last pull, list.
    Replaces the separate DC-X Lotto Pull script (disable that one).
  - DCX 3 and 4 still take only Ready for output and Published, as before.
  - Every grab and pull is also posted to the desk page, which keeps the last
    three. The desk page can start any pull in an open DC-X tab (one with a story
    list for DCX 1-6); the tab runs it without pop-ups and posts the result back.
  - History reading waits on DOM changes rather than timers, so a pull still runs
    at speed in a background tab.
  - For a browser agent in a DC-X tab: window.bkpDesk.run(tool, args) returns
    the text, eg run(6, {mode:'since'}) or run(4, {day:'02'}).
*/

(function () {
  'use strict';

  const VERSION = '3.1.1';
  const ADDENDUM_URL = 'https://docs.google.com/document/d/1KukKHnoSOAuZiyg_u1k1NiRAQDx4QbuePCVxz4ehXsk/export?format=txt';
  const DESK_PAGE = 'https://cliffspab.github.io/pipeline-registry/';
  const GROK_URL = 'https://grok.com/project/be3fb1fa-1ecc-4f20-b883-80ed54504adf';
  const AUTO_SUBMIT = true;
  const SEND_ON_GRAB = false;
  const GROK_KEY = 'dcxGrokPending';
  const PANEL_ID = 'dcx-desk-hub-panel';
  const BUTTON_ID = 'dcx-desk-hub-button';
  const REVIEW_ID = 'dcx-grab-review';
  const PREFIX = 'formengine[documents-story][tab_text][';
  const WHO = 'Rob Vass';
  const STATUS_RE = /^(Planning|Subeditor|Clean|Ready for Layout|Ready for output|Typeset|Published)$/i;
  const FINAL_RE = /^(Ready for output|Published)$/i;
  const LOTTO_DAYS = 7;
  const MONTHS = 'JanFebMarAprMayJunJulAugSepOctNovDec';

  // shared storage keys (DC-X tabs <-> desk page)
  const K_RESULTS = 'deskResults';   // last 3 results
  const K_REQUEST = 'deskRequest';   // pull asked for by the desk page
  const K_PROGRESS = 'deskProgress'; // running pull's progress line
  const K_BEAT = 'deskBeats';        // DC-X tabs alive
  const K_MARKS = 'lottoMarks';
  const KEEP_RESULTS = 3;

  const FIELD_MAP = {
    tag_Title:'SLUG', tag_ng_CustomLabel:'LABEL', tag_Headline:'HEAD',
    tag_ng_CustomDeck:'DECK', tag_ng_CustomDateline:'DATELINE',
    bodies:'BODY', tag_ng_CustomPullQuote:'PULL QUOTE', tag_ng_CustomPointer:'POINTER',
    tag_ng_CustomSidebarTitle:'SIDEBAR HEAD', tag_ng_CustomSidebarText:'SIDEBAR'
  };
  const TOOLS_LINE = 'web search for corroboration, offices and FX rates; Google Drive for addendum and Story_tracker; code execution for COUNTS';
  const FIELD_ORDER = ['SLUG','LABEL','HEAD','DECK','DATELINE','BODY','PULL QUOTE','POINTER','SIDEBAR HEAD','SIDEBAR'];
  const TOOL_NAMES = ['One story','My list','My sweep','Team list','Team sweep','Edition','Lotto'];
  const W = (typeof unsafeWindow !== 'undefined') ? unsafeWindow : window;
  let fieldEls = {};

  if (location.hostname === 'grok.com') { grokSide(); return; }
  if (location.hostname === 'cliffspab.github.io') { if (/^\/pipeline-registry\/(desk\/?)?(index\.html)?$/.test(location.pathname)) deskPage(); return; }

  // ---------- small helpers ----------
  function safeName(s) { return s.replace(/[^A-Za-z0-9._-]+/g,'_'); }
  function stamp() { return new Date().toLocaleString('en-GB', { timeZone:'Asia/Bangkok', hour12:false }); }
  function copy(data, done) {
    let ok = false;
    try { if (typeof GM_setClipboard === 'function') { GM_setClipboard(data, 'text'); ok = true; } } catch (_) {}
    if (!ok) {
      const ta=document.createElement('textarea'); ta.value=data; ta.style.position='fixed'; ta.style.opacity='0'; document.body.appendChild(ta); ta.select();
      try { ok=document.execCommand('copy'); } catch (_) {} ta.remove();
    }
    if (done) done(ok);
  }
  function notify(msg, ms=4500) {
    const n=document.createElement('div'); n.textContent=msg;
    n.style.cssText='position:fixed;z-index:2147483647;top:12px;left:50%;transform:translateX(-50%);background:#0b5a7a;color:#fff;padding:8px 14px;border-radius:6px;font:13px sans-serif;box-shadow:0 3px 12px rgba(0,0,0,.3);white-space:pre-line;max-width:80vw';
    document.body.appendChild(n); setTimeout(()=>n.remove(),ms);
  }
  function getJSON(k, d) { try { const v = GM_getValue(k, ''); return v ? JSON.parse(v) : d; } catch (_) { return d; } }
  function setJSON(k, v) { GM_setValue(k, JSON.stringify(v)); }
  function postResult(tool, title, text) {
    const list = getJSON(K_RESULTS, []);
    list.unshift({ tool, title, text, at: Date.now(), when: stamp(), chars: text.length });
    setJSON(K_RESULTS, list.slice(0, KEEP_RESULTS));
  }

  // ---------- Shift start: fresh addendum, clipboard only ----------
  async function shiftStart(report=notify) {
    report('Fetching fresh desk addendum...');
    try {
      if(typeof GM_xmlhttpRequest !== 'function') throw new Error('Cross-origin request permission unavailable');
      const raw = await new Promise((resolve,reject)=>{
        GM_xmlhttpRequest({
          method:'GET',url:ADDENDUM_URL+'&_='+Date.now(),anonymous:true,timeout:15000,
          headers:{'Cache-Control':'no-cache'},
          onload:r=>{
            if(r.status!==200) return reject(new Error('HTTP '+r.status));
            resolve(String(r.responseText||''));
          },
          onerror:()=>reject(new Error('Network request failed')),
          ontimeout:()=>reject(new Error('Request timed out')),
          onabort:()=>reject(new Error('Request aborted'))
        });
      });
      const body=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trim();
      if(/^\s*</.test(body)||!body.includes('DESK ADDENDUM')||!body.includes('Cabinet positions')||!body.includes('Story tracker')) throw new Error('Unexpected or incomplete addendum response');
      const text='SHIFT START\nRetrieved (Bangkok): '+stamp()+'\nPublication date: use the story slug or supplied edition date.\n\n'+body;
      copy(text,ok=>report(ok?'Shift addendum copied ('+text.length+' characters). Paste into your AI chat.':'Clipboard failed; no success assumed.'));
    } catch(e) { report('Shift start failed: '+e.message+'. No cached copy used.'); }
  }

  // ---------- Grok handoff ----------
  function sendToGrok(data) {
    try { GM_setValue(GROK_KEY,JSON.stringify({text:data,ts:Date.now()})); GM_openInTab(GROK_URL,{active:true,insert:true}); }
    catch(e) { alert('Could not open Grok: '+e.message+'\nThe story remains on your clipboard.'); }
  }
  function grokSide() {
    const raw=GM_getValue(GROK_KEY,''); if(!raw)return; let job;
    try{job=JSON.parse(raw);}catch(_){GM_deleteValue(GROK_KEY);return;} GM_deleteValue(GROK_KEY);
    if(!job||!job.text || Date.now()-job.ts>120000)return;
    const start=Date.now();
    (function wait(){
      const boxes=document.querySelectorAll('textarea[aria-label],div[contenteditable="true"],.ProseMirror');
      const el=[...boxes].find(x=>x.getClientRects().length);
      if(!el){if(Date.now()-start>30000)return notify('Grok did not load in time. The story is on your clipboard.');return setTimeout(wait,400);}
      setTimeout(()=>{
        el.focus();
        if(el.tagName==='TEXTAREA') { const set=Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set; set.call(el,job.text); el.dispatchEvent(new Event('input',{bubbles:true})); }
        else { document.execCommand('selectAll',false,null); if(!document.execCommand('insertText',false,job.text)){const dt=new DataTransfer();dt.setData('text/plain',job.text);el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}));} }
        if(!AUTO_SUBMIT)return notify('Story pasted. Check it and press Send.');
        let tries=0;(function send(){const b=document.querySelector('button[data-testid="chat-submit"],button[type="submit"][aria-label="Submit"],button[aria-label="Submit"]');if(b&&!b.disabled){b.click();return notify('Story sent to Grok.');}if(++tries>40)return notify('Story pasted, but Send was not pressed.');setTimeout(send,250);})();
      },600);
    })();
  }

  // ---------- Story grabber ----------
  function txt(el){return el?el.textContent.replace(/\s+/g,' ').trim():'';}
  function clean(h){
    if(!h)return''; h=h.replace(/\r?\n/g,' ').replace(/<br\s*\/?\s*>/gi,'\n').replace(/<\/(p|div|h[1-6]|li|blockquote)>/gi,'\n\n').replace(/<[^>]+>/g,'');
    const t=document.createElement('textarea');t.innerHTML=h;
    return t.value.replace(/ /g,' ').split('\n').map(l=>l.replace(/[ \t]+/g,' ').trim()).join('\n').replace(/\n{3,}/g,'\n\n').trim();
  }
  function readFields(){
    const out={};fieldEls={};
    for(const el of document.querySelectorAll('[name^="'+PREFIX+'"]')){
      if(!/\[value\]$/.test(el.name)||el.tagName==='SELECT')continue;
      const raw=el.name.slice(PREFIX.length).split(']')[0],key=FIELD_MAP[raw];if(!key||out[key])continue;
      let val='';try{const ed=el.id&&W.tinymce&&W.tinymce.get(el.id);if(ed)val=ed.getContent();}catch(_){}if(!val)val=el.value||'';
      val=/<[a-z!\/]/i.test(val)?clean(val):val.trim();if(val){out[key]=val;fieldEls[key]=el;}
    }return out;
  }
  function readCounts(){
    const parts=[];let words='';
    ['BODY','HEAD','DECK'].concat(FIELD_ORDER.filter(k=>!['BODY','HEAD','DECK','SLUG'].includes(k))).forEach(k=>{
      const el=fieldEls[k];if(!el)return;const row=el.closest('tr')||el.parentNode;if(!row)return;
      const c=txt(row.querySelector('.dcx_mce-textlen'))||txt(row.querySelector('.charcount_container')).replace(/^Char count:\s*/i,'');if(c)parts.push(k[0]+k.slice(1).toLowerCase()+': '+c+'.');if(k==='BODY')words=txt(row.querySelector('.mce-wordcount'));
    });if(words)parts.unshift(words+'.');return parts.join(' ');
  }
  function storyPackage(){const f=readFields();if(!Object.keys(f).length)return null;const lines=[];FIELD_ORDER.forEach(k=>{if(f[k])lines.push(k==='BODY'?'BODY:\n'+f[k]:k+': '+f[k]);});const c=readCounts();if(c)lines.splice(f.SLUG?1:0,0,'COUNTS: '+c);lines.splice(f.SLUG?1:0,0,'TOOLS: '+TOOLS_LINE);return {text:lines.join('\n\n'),slug:f.SLUG||'story'};}
  function showGrab(data){
    const old=document.getElementById(REVIEW_ID);if(old)old.remove();const box=document.createElement('div');box.id=REVIEW_ID;box.style.cssText='position:fixed;z-index:2147483647;top:20px;right:20px;width:480px;background:#fff;color:#000;border:2px solid #333;padding:10px;font:13px sans-serif;box-shadow:0 4px 20px rgba(0,0,0,.4)';
    const head=document.createElement('div');head.textContent='Review, then copy or send:';head.style.marginBottom='6px';box.appendChild(head);const ta=document.createElement('textarea');ta.value=data;ta.style.cssText='width:100%;height:300px;font:12px monospace';box.appendChild(ta);const bar=document.createElement('div');bar.style.cssText='margin-top:6px;display:flex;gap:8px';
    function add(label,fn,primary=false){const b=document.createElement('button');b.textContent=label;b.style.cssText='padding:4px 10px;cursor:pointer;'+(primary?'background:#0b5a7a;color:#fff;border:0;border-radius:4px':'');b.onclick=fn;bar.appendChild(b);}
    add('Copy',()=>copy(ta.value,ok=>{head.textContent=ok?'Copied to clipboard.':'Copy failed.';}),true);add('Copy + send to Grok',()=>copy(ta.value,()=>{box.remove();sendToGrok(ta.value);}),true);add('Close',()=>box.remove());box.appendChild(bar);document.body.appendChild(box);
  }
  function grab(){const p=storyPackage();if(!p)return alert('No open story found. Open it in Story Editor first.');postResult('Grab',p.slug,p.text);if(SEND_ON_GRAB){copy(p.text);sendToGrok(p.text);}else showGrab(p.text);}

  // ---------- list rows ----------
  function viewName(){return (document.title.match(/"([^"]+)"/)||[,document.title])[1];}
  function scanRows(){
    const rows=[],seen=new Set(),noStatus=[];
    document.querySelectorAll('li.document_data[data-doc_id]').forEach(r=>{
      const id=r.dataset.doc_id;if(seen.has(id))return;seen.add(id);
      const L=r.innerText.split('\n').map(s=>s.trim()).filter(Boolean),si=L.findIndex(s=>STATUS_RE.test(s));
      if(si<0){noStatus.push(L.slice(0,3).join(' / ')||'empty row '+id);return;}
      let i=si+1,sec='',date='',page='';
      if(/^\d\d \w{3} \d\d$/.test(L[i+1]||'')){sec=L[i];date=L[i+1];page=/^Page /.test(L[i+2]||'')?L[i+2]:'';i+=page?3:2;}
      rows.push({id,status:L[si],sec,date,page,slug:L[i]||'?',view:viewName(),mine:L.includes(WHO)});
    });
    return {rows,noStatus,rendered:seen.size};
  }
  function slugDay(slug){return ((slug.replace(/^\/\/\s*MERGED\s*\/\/\s*/i,'').match(/^\d+/)||[''])[0].slice(0,2));}
  function listRows(day,mine){
    const dd=day.padStart(2,'0'),map=new Map();
    scanRows().rows.forEach(x=>{if(!FINAL_RE.test(x.status)||(mine&&!x.mine))return;const dg=x.date?x.date.slice(0,2):slugDay(x.slug).padStart(2,'0');if(day!=='all'&&dg!==dd)return;map.set(x.id,x);});
    return map;
  }
  function rowLine(x){return[x.id,x.status,x.sec,x.date,x.page,x.slug,x.view].join('\t');}

  // ---------- history ----------
  function waitForTable(ms){
    return new Promise(res=>{
      const find=()=>{const d=document.querySelector('#action-dialog .bd');return d&&d.querySelector('table')?d:null;};
      const hit=find();if(hit)return res(hit);
      const obs=new MutationObserver(()=>{const d=find();if(d){obs.disconnect();clearTimeout(t);res(d);}});
      obs.observe(document.body,{childList:true,subtree:true});
      const t=setTimeout(()=>{obs.disconnect();res(find());},ms);
    });
  }
  async function historyDialog(id){
    const old=document.querySelector('#action-dialog .bd');if(old)old.innerHTML='';
    W.app.executeAction(null,'documentchangelog','',[id],true);
    return waitForTable(15000);
  }
  function closeHistory(){const c=document.querySelector('#action-dialog .container-close');if(c)c.click();}
  function parseHistory(d){const E=[];let k=0;const time=s=>{const x=s.match(/(\d+) (\w{3}) (\d\d) (\d+):(\d\d) (AM|PM)/);if(!x)return 0;const hr=(+x[4]===12?0:+x[4])+(x[6]==='PM'?12:0);return new Date(2000+ +x[3],MONTHS.indexOf(x[2])/3,+x[1],hr,+x[5]).getTime();};d.querySelectorAll('table').forEach(t=>{let h=t.previousElementSibling;while(h&&!h.innerText.trim())h=h.previousElementSibling;const head=h?h.innerText.trim():'',rows=[];t.querySelectorAll('tr').forEach(r=>{const c=[...r.children].map(x=>x.innerText.trim());if(c.length>=3&&!/^(Last edited by|dcx\.dbobject|Word count|Char count)/.test(c[0]))rows.push([c[0].replace(/:$/,''),c[1]||'—',c[2]||'—']);});E.push({head,time:time(head),k:k++,rows});});return E;}
  // Document saves in order; same minute: DC-X lists newest first, so reverse list position
  function docSaves(E){return E.filter(e=>/Document/.test(e.head)&&e.rows.length).sort((a,b)=>a.time-b.time||b.k-a.k);}
  function historyLines(saves,from=0){
    const out=[],last={},shown={};
    saves.forEach((e,n)=>{if(n>=from)out.push('=== '+e.head);e.rows.forEach(([f,a,b])=>{if(n>=from){out.push(f+'\n  '+(a===last[f]&&shown[f]?'NOW: '+b:'WAS: '+a+'\n  NOW: '+b));shown[f]=true;}last[f]=b;});});
    return out;
  }
  const FINAL_FIELDS=['Label','Headline','Deck','Byline','Body ()','Pull quote','Caption'];
  function finalCopy(saves){const fin={};saves.forEach(e=>e.rows.forEach(([f,,b])=>{fin[f]=b==='—'?'':b;}));const out=[];FINAL_FIELDS.forEach(f=>{const v=(fin[f]||'').trim();if(v)out.push('['+f.replace(' ()','')+'] '+v);});return out;}

  // ---------- tools: each returns text ----------
  async function tool0(q){
    let id=(location.hash.match(/doc\w{15,}/)||[])[0];
    if(q){id=/^doc\w{15,}$/.test(q)?q:null;if(!id){const r=[...document.querySelectorAll('[data-doc_id]')].find(e=>e.textContent.replace(/\s+/g,' ').toLowerCase().includes(q.toLowerCase()));id=r&&r.dataset.doc_id;}}
    if(!id)return 'Not found: '+(q||'no open story');
    const d=await historyDialog(id);if(!d)return 'History did not load for '+id;
    const out=['DOC '+id];parseHistory(d).forEach(e=>{out.push('=== '+e.head);e.rows.forEach(([f,a,b])=>out.push(f+'\n  WAS: '+a+'\n  NOW: '+b));});closeHistory();return out.join('\n');
  }
  function listText(day,mine){const rows=listRows(day,mine);return '# '+(mine?'MY ':'TEAM ')+rows.size+' found, day '+day+'\n'+[...rows.values()].map(rowLine).join('\n');}
  async function sweepText(day,mine,progress){
    const rows=listRows(day,mine),ids=[...rows.keys()],out=[];if(!ids.length)return '0 stories for day '+day+' in this view';
    for(let n=0;n<ids.length;n++){const id=ids[n],meta=rows.get(id);progress('Reading '+(n+1)+' of '+ids.length+'...');const d=await historyDialog(id);if(!d){out.push('### '+rowLine(meta)+'\nHISTORY DID NOT LOAD');continue;}const saves=docSaves(parseHistory(d)),block=['### '+rowLine(meta)];
      if(mine){const mineT=saves.filter(e=>/Document updated \(Rob Vass\)/.test(e.head)).map(e=>e.time);if(!mineT.length)block.push('No Rob Vass save in history');else{const t0=Math.min(...mineT);saves.filter(e=>e.time>=t0).forEach(e=>{block.push('=== '+e.head);e.rows.forEach(([f,a,b])=>block.push(f+'\n  WAS: '+a+'\n  NOW: '+b));});}}
      else block.push(...historyLines(saves));
      out.push(block.join('\n'));closeHistory();}
    return '# '+(mine?'MY ':'TEAM ')+ids.length+' stories, day '+day+'\n\n'+out.join('\n\n');
  }
  async function editionText(day,progress){
    const rows=listRows(day,false),ids=[...rows.keys()],out=[];
    for(let n=0;n<ids.length;n++){const id=ids[n],meta=rows.get(id);progress('Reading '+(n+1)+' of '+ids.length+'...');const d=await historyDialog(id);if(!d){out.push('### '+meta.page+'  '+meta.slug+'\nHISTORY DID NOT LOAD');continue;}out.push(['### '+[meta.page,meta.slug].filter(Boolean).join('  '),...finalCopy(docSaves(parseHistory(d)))].join('\n'));closeHistory();}
    return '# EDITION '+ids.length+' stories, day '+day+'\n\n'+out.join('\n\n');
  }

  // ---------- DCX 6 Lotto ----------
  function bkkToday(){const p=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).reduce((o,x)=>(o[x.type]=x.value,o),{});return new Date(+p.year,+p.month-1,+p.day);}
  function lottoWindow(){const t=bkkToday(),out=[];for(let i=0;i<=LOTTO_DAYS;i++)out.push(new Date(t.getFullYear(),t.getMonth(),t.getDate()+i));return out;}
  function rowDate(s){const m=String(s||'').match(/^(\d\d) (\w{3}) (\d\d)$/);if(!m)return null;const mo=MONTHS.indexOf(m[2])/3;return mo<0?null:new Date(2000+ +m[3],mo,+m[1]);}
  function inLottoWindow(row){const days=lottoWindow(),d=rowDate(row.date);if(d)return days.some(x=>x.getTime()===d.getTime());const n=slugDay(row.slug);return !!n&&days.some(x=>x.getDate()===+n);}
  function lottoRowLine(x){return [x.page,x.slug,x.status,x.sec,x.date,x.id].filter(Boolean).join('  |  ');}
  async function lottoText(mode,progress){
    const scan=scanRows(),sections={};let notLotto=0,outside=0;const rows=[];
    scan.rows.forEach(x=>{if(!/lotto/i.test(x.slug)){notLotto++;return;}if(!inLottoWindow(x)){outside++;return;}const s=x.sec||'(none)';sections[s]=(sections[s]||0)+1;rows.push(x);});
    const head=['# LOTTO '+mode.toUpperCase()+' | '+stamp()+' | view: '+viewName(),
      '# matched '+rows.length+' | rows on screen '+scan.rendered+' | no "lotto" '+notLotto+' | outside 7 days '+outside,
      '# sections seen: '+Object.entries(sections).map(([s,n])=>s+' '+n).join(', ')];
    if(scan.noStatus.length)head.push('# rows with no recognised status (skipped, usually pictures) '+scan.noStatus.length+': '+scan.noStatus.join(' || '));
    if(mode==='list')return head.concat('',rows.map(lottoRowLine)).join('\n');
    const marks=getJSON(K_MARKS,{}),next=Object.assign({},marks),out=[];let changed=0,failed=0;
    for(let n=0;n<rows.length;n++){const row=rows[n];progress('Reading '+(n+1)+' of '+rows.length+': '+row.slug);const d=await historyDialog(row.id);if(!d){failed++;out.push('### '+lottoRowLine(row)+'\nHISTORY DID NOT LOAD');continue;}
      const saves=docSaves(parseHistory(d));closeHistory();const seen=marks[row.id]?marks[row.id].n:0;next[row.id]={n:saves.length,slug:row.slug};
      if(mode==='since'&&saves.length<=seen)continue;changed++;const from=mode==='since'?seen:0;
      const tag=mode==='since'?(seen?'CHANGED: '+(saves.length-seen)+' new save(s)':'NEW TO PULL'):'';
      out.push(['### '+lottoRowLine(row)+(tag?'\n'+tag:''),'--- FINAL',...finalCopy(saves),'--- HISTORY'+(from?' (new saves only)':' (from import)'),...historyLines(saves,from)].join('\n'));}
    setJSON(K_MARKS,next);
    head.push('# '+(mode==='since'?changed+' new or changed since last pull':changed+' pulled')+(failed?' | '+failed+' failed to load':''));
    return head.concat('',out.length?out.join('\n\n'):'(nothing new)').join('\n');
  }

  // ---------- run (shared by panel, desk page and agent) ----------
  function tomorrow(){return String(new Date(Date.now()+864e5).getDate()).padStart(2,'0');}
  function toolTitle(tool,args){const a=tool===6?args.mode:tool===0?(args.q||'open story'):'day '+args.day;return 'DCX '+tool+' '+TOOL_NAMES[tool]+' ('+a+')';}
  async function run(tool,args={},progress=()=>{}){
    if(typeof W.app==='undefined')throw new Error('Run this in DC-X with a story list showing');
    const day=String(args.day||tomorrow()).toLowerCase();let text;
    if(tool===0)text=await tool0(args.q);
    else if(tool===1)text=listText(day,true);
    else if(tool===2)text=await sweepText(day,true,progress);
    else if(tool===3)text=listText(day,false);
    else if(tool===4)text=await sweepText(day,false,progress);
    else if(tool===5)text=await editionText(day,progress);
    else if(tool===6)text=await lottoText(args.mode||'since',progress);
    else throw new Error('No tool '+tool);
    postResult(tool,toolTitle(tool,Object.assign({day},args)),text);
    return text;
  }

  // ---------- local runs (from the DC-X panel) ----------
  function outputWindow(name){
    const w=window.open('',safeName(name),'width=900,height=760');if(!w){alert('Pop-up blocked: allow pop-ups for DC-X, then click again');return null;}
    w.document.title=name;w.document.body.style.margin='0';
    w.document.body.innerHTML='<div style="padding:6px;font:12px sans-serif;background:#eee"><button id="dl">Download .txt</button> <span id="st">Working...</span></div><textarea style="width:100%;height:calc(100vh - 34px);box-sizing:border-box;font:12px monospace"></textarea>';
    const ta=w.document.querySelector('textarea'),st=w.document.getElementById('st');
    w.document.getElementById('dl').onclick=()=>{const a=w.document.createElement('a');a.href=URL.createObjectURL(new Blob([ta.value],{type:'text/plain;charset=utf-8'}));a.download=safeName(name)+'_'+new Date().toISOString().slice(0,16).replace(/[-:T]/g,'')+'.txt';w.document.body.appendChild(a);a.click();a.remove();};
    return {status:t=>{st.textContent=t;},show:t=>{ta.value=t;st.textContent='Done, copied. Also on the desk page.';ta.focus();ta.select();try{w.document.execCommand('copy');}catch(_){}w.focus();}};
  }
  function askDay(prefix){const x=prompt(prefix+' - publication day (e.g. 14), or all',tomorrow());return x===null?null:x.trim().toLowerCase();}
  async function runLocal(tool,args={}){
    if(tool===0&&!(location.hash.match(/doc\w{15,}/))){const q=prompt('Doc ID or slug','');if(!q)return;args.q=q;}
    if(tool>=1&&tool<=5){const d=askDay('DCX '+tool+' '+TOOL_NAMES[tool]);if(d===null)return;args.day=d;}
    const o=outputWindow(toolTitle(tool,Object.assign({day:args.day||tomorrow()},args)));if(!o)return;
    try{o.show(await run(tool,args,o.status));}catch(e){o.status('Failed: '+e.message);console.error(e);}
  }

  // ---------- desk page requests ----------
  const TAB_ID=Math.random().toString(36).slice(2,10);
  function beat(){const b=getJSON(K_BEAT,{}),now=Date.now();Object.keys(b).forEach(k=>{if(now-b[k].at>5*60e3)delete b[k];});b[TAB_ID]={at:now,view:viewName(),rows:document.querySelectorAll('li.document_data[data-doc_id]').length,app:typeof W.app!=='undefined'};setJSON(K_BEAT,b);}
  function dropBeat(){const b=getJSON(K_BEAT,{});delete b[TAB_ID];setJSON(K_BEAT,b);}
  let busy=false;
  async function onRequest(req){
    if(!req||req.tab!==TAB_ID||busy)return;busy=true;
    const prog=t=>setJSON(K_PROGRESS,{rid:req.rid,text:t,at:Date.now()});
    prog('Started in DC-X tab ('+viewName()+')');
    try{await run(req.tool,req.args||{},prog);prog('Done');}
    catch(e){prog('Failed: '+e.message);}
    finally{busy=false;GM_deleteValue(K_REQUEST);beat();}
  }

  // ---------- DC-X panel ----------
  function closePanel(){const p=document.getElementById(PANEL_ID);if(p)p.remove();}
  function button(label,fn,color='#2563eb'){const b=document.createElement('button');b.type='button';b.textContent=label;b.style.cssText='padding:6px;border:0;border-radius:5px;background:'+color+';color:#fff;cursor:pointer;font:11px sans-serif';b.onclick=fn;return b;}
  function openPanel(){
    closePanel();const p=document.createElement('div');p.id=PANEL_ID;p.style.cssText='position:fixed;left:12px;bottom:48px;z-index:2147483647;width:330px;max-height:86vh;overflow:auto;background:#fff;color:#222;border:1px solid #64748b;border-radius:8px;box-shadow:0 5px 20px rgba(0,0,0,.28);padding:10px;font:13px -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif';
    const title=document.createElement('div');title.innerHTML='<b>DC-X Desk Hub v'+VERSION+'</b><button style="float:right" id="dcxhub-close">×</button>';p.appendChild(title);
    const grabBtn=button('Grab open story',()=>{closePanel();grab();},'#0b5a7a');grabBtn.style.cssText+=';width:100%;padding:8px;font-weight:700;margin:8px 0';p.appendChild(grabBtn);
    const shiftBtn=button('Shift start — copy addendum',()=>{closePanel();shiftStart();},'#0b5a7a');shiftBtn.style.cssText+=';width:100%;padding:8px;font-weight:700;margin:0 0 8px';p.appendChild(shiftBtn);
    const det=document.createElement('details');const sm=document.createElement('summary');sm.textContent='DCX tools 0-6';sm.style.cssText='cursor:pointer;font-weight:600;font-size:12px;user-select:none';det.appendChild(sm);
    const grid=document.createElement('div');grid.style.cssText='display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:6px';
    for(let i=0;i<=5;i++)grid.appendChild(button('DCX '+i+' '+TOOL_NAMES[i],()=>{closePanel();runLocal(i);},i===4?'#b45309':i===5?'#7c3aed':'#2563eb'));
    det.appendChild(grid);
    const lh=document.createElement('div');lh.style.cssText='margin-top:10px;font-weight:600;font-size:12px';lh.textContent='DCX 6 Lotto';det.appendChild(lh);
    const lg=document.createElement('div');lg.style.cssText='margin-top:4px;display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px';
    [['Since last','since','#7c2d12'],['Full pull','full','#7c2d12'],['List','list','#7c2d12']].forEach(([l,m,c])=>lg.appendChild(button(l,()=>{closePanel();runLocal(6,{mode:m});},c)));
    det.appendChild(lg);
    const rs=document.createElement('button');rs.textContent='Reset lotto marks (new shift)';rs.style.cssText='margin-top:6px;width:100%;font-size:11px;cursor:pointer';rs.onclick=()=>{if(confirm('Forget every story seen by earlier lotto pulls?')){setJSON(K_MARKS,{});closePanel();}};det.appendChild(rs);
    p.appendChild(det);
    const link=document.createElement('a');link.href=DESK_PAGE;link.target='_blank';link.rel='noopener';link.textContent='Desk Editor: downloads, links, results';link.style.cssText='display:block;margin-top:10px;font-size:12px;color:#0b5a7a';p.appendChild(link);
    document.body.appendChild(p);document.getElementById('dcxhub-close').onclick=closePanel;
  }
  function addLauncher(){if(!document.body||document.getElementById(BUTTON_ID))return;const style=document.createElement('style');style.textContent='#dcx-grab-btn,#dcx-desk-tools-button,#dcx-lotto-button{display:none!important}';document.head.appendChild(style);const b=document.createElement('button');b.id=BUTTON_ID;b.type='button';b.textContent='DCX';b.title='Open DC-X Desk Hub (Alt+Shift+X)';b.style.cssText='position:fixed;left:8px;bottom:8px;z-index:2147483646;padding:5px 10px;font:12px sans-serif;background:#0f3d56;color:#fff;border:0;border-radius:5px;cursor:pointer;opacity:.9';b.onclick=()=>document.getElementById(PANEL_ID)?closePanel():openPanel();document.body.appendChild(b);}

  W.bkpDesk={version:VERSION,run:(tool,args)=>run(tool,args||{}),grab:()=>{const p=storyPackage();return p?p.text:null;}};
  if(typeof GM_registerMenuCommand==='function'){
    GM_registerMenuCommand('Grab open story (Alt+B)',grab);
    GM_registerMenuCommand('Shift start — copy addendum',()=>shiftStart());
    for(let i=0;i<=5;i++)GM_registerMenuCommand('DCX '+i+' '+TOOL_NAMES[i],()=>runLocal(i));
    GM_registerMenuCommand('DCX 6 Lotto: since last pull',()=>runLocal(6,{mode:'since'}));
    GM_registerMenuCommand('Desk Editor',()=>GM_openInTab(DESK_PAGE,{active:true}));
  }
  document.addEventListener('keydown',e=>{if(e.altKey&&!e.shiftKey&&!e.ctrlKey&&e.code==='KeyB'){e.preventDefault();grab();}if(e.altKey&&e.shiftKey&&!e.ctrlKey&&e.code==='KeyX'){e.preventDefault();document.getElementById(PANEL_ID)?closePanel():openPanel();}},true);
  setInterval(()=>{if(!W.tinymce||!W.tinymce.editors)return;for(const ed of W.tinymce.editors){if(ed._deskHubHooked)continue;ed._deskHubHooked=true;ed.on('keydown',e=>{if(e.altKey&&!e.shiftKey&&!e.ctrlKey&&e.code==='KeyB'){e.preventDefault();grab();}});}},1500);
  if(typeof GM_addValueChangeListener==='function')GM_addValueChangeListener(K_REQUEST,(n,o,v)=>{try{onRequest(v?JSON.parse(v):null);}catch(_){}});
  window.addEventListener('pagehide',dropBeat);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)beat();});
  addLauncher();setInterval(addLauncher,3000);beat();setInterval(beat,20000);
  console.log('[DC-X Desk Hub] loaded v'+VERSION);

  // ======================================================================
  // Desk page side: results from DC-X, and pulls started from here
  // ======================================================================
  function deskPage(){
    const run=()=>{
      if(document.getElementById('dcx-live'))return;
      const main=document.querySelector('main');if(!main)return;
      const s=document.createElement('section');s.id='dcx-live';s.setAttribute('aria-label','DC-X live');
      s.innerHTML='<h2>DC-X live</h2><div class="sub" id="dl-tabs"></div>'+
        '<div class="bar" style="margin-top:8px;align-items:center">'+
          '<label class="choice">Day <input id="dl-day" size="3" style="width:3.5em"></label>'+
          '<label class="choice">DCX 0 <input id="dl-q" placeholder="slug or doc ID" style="width:11em"></label></div>'+
        '<div class="bar" id="dl-shift" style="margin-top:8px"></div>'+
        '<h3>DCX 6 Lotto</h3><div class="bar" id="dl-lotto"></div>'+
        '<h3>DCX 0-5</h3><div class="bar" id="dl-tools"></div>'+
        '<div class="sub" id="dl-prog" style="margin-top:8px"></div>'+
        '<h3>Results</h3><div id="dl-results" class="tool-list"></div>'+
        '<textarea id="dl-text" readonly style="width:100%;height:320px;margin-top:8px;font:12px var(--mono);background:var(--bg);color:var(--fg);border:1px solid var(--line)" hidden></textarea>';
      const header=main.querySelector('header');header?header.after(s):main.prepend(s);
      const $=id=>document.getElementById(id);
      $('dl-day').value=tomorrow();
      const btn=(host,label,fn,primary)=>{const b=document.createElement('button');b.textContent=label;if(primary)b.className='primary';b.onclick=fn;$(host).appendChild(b);return b;};
      btn('dl-shift','Shift start — copy addendum',()=>shiftStart(prog),true);
      btn('dl-lotto','Since last pull',()=>ask(6,{mode:'since'}),true);
      btn('dl-lotto','Full pull',()=>ask(6,{mode:'full'}));
      btn('dl-lotto','List',()=>ask(6,{mode:'list'}));
      btn('dl-tools','DCX 0 One story',()=>{const q=$('dl-q').value.trim();if(!q)return prog('Enter a slug or doc ID for DCX 0.');ask(0,{q});});
      for(let i=1;i<=5;i++)btn('dl-tools','DCX '+i+' '+TOOL_NAMES[i],()=>ask(i,{day:($('dl-day').value||tomorrow()).trim().toLowerCase()}));
      function prog(t){$('dl-prog').textContent=t;}
      function liveTabs(){const b=getJSON(K_BEAT,{}),now=Date.now();return Object.entries(b).filter(([,v])=>now-v.at<3*60e3&&v.app).sort((a,b)=>(b[1].rows>0)-(a[1].rows>0)||b[1].at-a[1].at);}
      function renderTabs(){const t=liveTabs();$('dl-tabs').textContent=t.length?'DC-X tab: '+t.map(([,v])=>'"'+v.view+'" ('+v.rows+' rows)').join(', ')+(t.length>1?'. Pulls go to the first.':''):'No DC-X tab open. Open DC-X with the story list you want, then use the buttons.';}
      function ask(tool,args){
        const t=liveTabs();if(!t.length)return prog('No DC-X tab open.');
        if(tool!==0&&!t[0][1].rows)return prog('The DC-X tab shows no story list. Open the view first.');
        const rid=Math.random().toString(36).slice(2,10);
        setJSON(K_REQUEST,{rid,tab:t[0][0],tool,args,at:Date.now()});
        prog('Sent to DC-X tab "'+t[0][1].view+'": '+toolTitle(tool,Object.assign({day:args.day||tomorrow()},args)));
      }
      let current=0;
      function renderResults(){
        const list=getJSON(K_RESULTS,[]),host=$('dl-results');host.innerHTML='';
        if(!list.length){host.innerHTML='<div class="sub">No grabs or pulls yet.</div>';$('dl-text').hidden=true;return;}
        list.forEach((r,i)=>{
          const row=document.createElement('div');row.className='tool-row';row.style.gridTemplateColumns='1fr auto';
          const d=document.createElement('div');d.innerHTML='<span class="name"></span><div class="meta"></div>';d.querySelector('.name').textContent=(r.tool==='Grab'?'Grab: ':'')+r.title;d.querySelector('.meta').textContent=r.when+' · '+r.chars.toLocaleString()+' chars';
          const bar=document.createElement('div');bar.className='bar';
          const mk=(l,f,p)=>{const b=document.createElement('button');b.className='small'+(p?' primary':'');b.textContent=l;b.onclick=f;bar.appendChild(b);};
          mk('Show',()=>{current=i;show();},i===current);
          mk('Copy',()=>copy(r.text,ok=>prog(ok?'Copied: '+r.title:'Copy failed.')));
          mk('Download',()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([r.text],{type:'text/plain;charset=utf-8'}));a.download=safeName((r.tool==='Grab'?'grab_':'')+r.title)+'_'+new Date(r.at).toISOString().slice(0,16).replace(/[-:T]/g,'')+'.txt';document.body.appendChild(a);a.click();a.remove();});
          row.appendChild(d);row.appendChild(bar);host.appendChild(row);
        });
        show();
      }
      function show(){const list=getJSON(K_RESULTS,[]);const r=list[current]||list[0];if(!r)return;$('dl-text').hidden=false;$('dl-text').value=r.text;}
      if(typeof GM_addValueChangeListener==='function'){
        GM_addValueChangeListener(K_RESULTS,()=>{current=0;renderResults();});
        GM_addValueChangeListener(K_PROGRESS,(n,o,v)=>{try{prog(JSON.parse(v).text);}catch(_){}});
        GM_addValueChangeListener(K_BEAT,renderTabs);
      }
      renderTabs();renderResults();setInterval(renderTabs,15000);
    };
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run);else run();
  }
})();
