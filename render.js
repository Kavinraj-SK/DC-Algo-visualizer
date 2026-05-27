// ═══════════════════════════════════════════════════════════
//  DATA COMPRESSION LAB — Animated Rendering & UI
//  render.js
// ═══════════════════════════════════════════════════════════
'use strict';

// ── Helpers ─────────────────────────────────────────────────
function esc(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
function ratio(c,o){ return o>0?((1-c/o)*100).toFixed(1):'0.0'; }
function statsHTML(c,o){
  const r=ratio(c,o), rv=(c/o).toFixed(3);
  return `<div class="stats-row">
    <div class="stat-card"><div class="stat-val">${o}</div><div class="stat-lbl">Input bits</div></div>
    <div class="stat-card"><div class="stat-val">${c}</div><div class="stat-lbl">Output bits</div></div>
    <div class="stat-card"><div class="stat-val" style="color:var(--accent)">${r}%</div><div class="stat-lbl">Space saved</div></div>
    <div class="stat-card"><div class="stat-val">${rv}</div><div class="stat-lbl">Comp. ratio</div></div>
  </div>`;
}

// ── Animation Controller ─────────────────────────────────────
class Stepper {
  constructor(){ this.steps=[];this.idx=-1;this.timer=null;this.speed=700;this.render=null; }
  load(steps, renderFn){ this.stop();this.steps=steps;this.idx=-1;this.render=renderFn;this.refresh(); }
  get len(){ return this.steps.length; }
  goto(i){
    if(!this.steps.length)return;
    i=Math.max(0,Math.min(i,this.len-1));
    this.idx=i;
    if(this.render)this.render(this.steps[i],i,this.len);
    this.refresh();
  }
  next(){ if(this.idx<this.len-1){this.goto(this.idx+1);return true;}this.stop();return false; }
  prev(){ this.goto(this.idx-1); }
  first(){ this.goto(0); }
  last(){ this.goto(this.len-1); }
  play(){
    if(this.idx>=this.len-1)this.goto(-1+1)||this.first();
    this._setPlay(true);
    const tick=()=>{ if(this.next()){this.timer=setTimeout(tick,this.speed);}else{this._setPlay(false);} };
    this.timer=setTimeout(tick,0);
  }
  stop(){ clearTimeout(this.timer);this.timer=null;this._setPlay(false); }
  toggle(){ this.timer?this.stop():this.play(); }
  _setPlay(on){
    const b=document.getElementById('btnPlay');
    if(!b)return;
    b.textContent=on?'⏸ Pause':'▶ Play';
    b.classList.toggle('on',on);
  }
  setSpeed(v){ this.speed=[1200,800,500,280,120][v-1]||500; }
  refresh(){
    const sl=document.getElementById('stepLbl');
    const pf=document.getElementById('progFill');
    if(sl)sl.textContent=this.len>0?`Step ${Math.max(0,this.idx+1)} / ${this.len}`:'—';
    if(pf)pf.style.width=this.len>0?`${((this.idx+1)/this.len)*100}%`:'0%';
    const setDis=(id,v)=>{const e=document.getElementById(id);if(e)e.disabled=v;};
    setDis('btnFirst',this.idx<=0);
    setDis('btnPrev',this.idx<=0);
    setDis('btnNext',this.idx>=this.len-1);
    setDis('btnLast',this.idx>=this.len-1);
  }
}
const stepper=new Stepper();

// ── Controls HTML ────────────────────────────────────────────
function animBarHTML(){
  return `<div class="anim-bar">
    <div style="display:flex;gap:4px">
      <button class="cbt" id="btnFirst" onclick="stepper.first()" title="Skip to start">⏮</button>
      <button class="cbt" id="btnPrev" onclick="stepper.prev()" title="Step back">⏴</button>
      <button class="cbt play" id="btnPlay" onclick="stepper.toggle()">▶ Play</button>
      <button class="cbt" id="btnNext" onclick="stepper.next()" title="Step forward">⏵</button>
      <button class="cbt" id="btnLast" onclick="stepper.last()" title="Skip to end">⏭</button>
    </div>
    <div class="prog-wrap">
      <div class="prog-track"><div class="prog-fill" id="progFill" style="width:0%"></div></div>
    </div>
    <span class="step-lbl" id="stepLbl">—</span>
    <div class="spd-wrap">
      <span class="spd-lbl">Speed</span>
      <input class="spd-range" id="spdRange" type="range" min="1" max="5" value="3"
        oninput="stepper.setSpeed(+this.value)">
    </div>
  </div>`;
}

// ── Tab Switching ─────────────────────────────────────────────
function showTab(name){
  currentTab=name;
  const names=['huffman','lz77','lz78','lzss','lzw','lzmw','compare'];
  document.querySelectorAll('.tab').forEach((el,i)=>el.classList.toggle('active',names[i]===name));
  const panel=document.getElementById('mainPanel');
  if(!results.input){
    panel.innerHTML=`<div class="empty"><div class="empty-icon">⚙</div><p>Enter text and click <strong>Compress →</strong></p></div>`;
    return;
  }
  stepper.stop();
  const map={huffman:renderHuffman,lz77:renderLZ77,lz78:renderLZ78,lzss:renderLZSS,lzw:renderLZW,lzmw:renderLZMW,compare:renderCompare};
  if(map[name])map[name]();
}

// ═══════════════════════════════════════════════════════════
//  HUFFMAN — Animated Priority Queue Tree Building
// ═══════════════════════════════════════════════════════════
const NR=22, LH=72, LW=52; // node radius, level height, leaf width

function treeW(n){ if(!n||(!n.l&&!n.r))return LW; return treeW(n.l)+treeW(n.r); }
function treeD(n){ if(!n||(!n.l&&!n.r))return 0; return 1+Math.max(treeD(n.l),treeD(n.r)); }

function huffSteps(text){
  if(!text)return[];
  const freq={};
  for(const c of text)freq[c]=(freq[c]||0)+1;

  class N{ constructor(ch,f,l,r){this.ch=ch;this.f=f;this.l=l||null;this.r=r||null;} }
  function clone(n){ return n?new N(n.ch,n.f,clone(n.l),clone(n.r)):null; }
  function cloneQ(q){ return q.map(n=>clone(n)); }

  let queue=Object.entries(freq).sort((a,b)=>a[1]-b[1]||a[0].localeCompare(b[0]))
    .map(([c,f])=>new N(c,f,null,null));

  const steps=[];
  steps.push({type:'init',msg:`<strong>Frequency analysis</strong> — built priority queue with ${queue.length} leaf nodes, sorted by frequency.`,queue:cloneQ(queue),sel:[]});

  while(queue.length>1){
    steps.push({type:'select',msg:`<strong>Select two minimum</strong> frequency nodes to merge: <strong>${queue[0].ch||queue[0].f}(${queue[0].f})</strong> and <strong>${queue[1].ch||queue[1].f}(${queue[1].f})</strong>.`,queue:cloneQ(queue),sel:[0,1]});
    const l=queue.shift(),r=queue.shift();
    const par=new N(null,l.f+r.f,l,r);
    queue.push(par);
    queue.sort((a,b)=>a.f-b.f);
    steps.push({type:'merge',msg:`<strong>Merged</strong> into new internal node with frequency <strong>${par.f}</strong>. Reinserting into priority queue.`,queue:cloneQ(queue),sel:[],newF:par.f});
  }

  // assign codes
  const codes={};
  function assign(n,code){
    if(!n)return;
    if(n.ch!==null){codes[n.ch]=code||'0';return;}
    assign(n.l,code+'0');assign(n.r,code+'1');
  }
  assign(queue[0],'');
  const root=clone(queue[0]);
  steps.push({type:'done',msg:`<strong>Huffman tree complete!</strong> Traversing to assign binary codes (left=0, right=1).`,queue:[root],sel:[],codes});
  steps.push({type:'codes',msg:`<strong>Code table ready.</strong> Characters encoded: ${Object.keys(codes).join(', ')} — encoding bitstream now.`,queue:[root],sel:[],codes});
  return steps;
}

function drawHuffSVG(queue, sel=[]){
  const GAP=28, TOP=70;
  const parts={e:[],n:[]};

  // Calculate positions
  const widths=queue.map(n=>Math.max(treeW(n),LW));
  let totalW=GAP;
  const cx_list=[];
  widths.forEach(w=>{ cx_list.push(totalW+w/2); totalW+=w+GAP; });
  totalW=Math.max(totalW,560);

  const maxDepth=queue.reduce((m,n)=>Math.max(m,treeD(n)),0);
  const svgH=TOP+maxDepth*LH+NR*2+24;

  function drawNode(node, cx, cy, isRoot, highlight, depth){
    if(!node)return;
    const isLeaf=!node.l&&!node.r;
    // draw edges to children
    if(node.l){
      const lw=treeW(node.l), rw=treeW(node.r||{l:null,r:null});
      const lcx=cx-rw/2, rcx=cx+lw/2;
      const cy2=cy+LH;
      parts.e.push(`<line x1="${cx}" y1="${cy+NR}" x2="${lcx}" y2="${cy2-NR}" stroke="rgba(255,255,255,0.12)" stroke-width="1.5"/>`);
      parts.e.push(`<text x="${(cx+lcx)/2-9}" y="${(cy+cy2)/2}" font-size="10" font-weight="700" font-family="JetBrains Mono,monospace" fill="rgba(0,229,160,0.7)">0</text>`);
      parts.e.push(`<line x1="${cx}" y1="${cy+NR}" x2="${rcx}" y2="${cy2-NR}" stroke="rgba(255,255,255,0.12)" stroke-width="1.5"/>`);
      parts.e.push(`<text x="${(cx+rcx)/2+5}" y="${(cy+cy2)/2}" font-size="10" font-weight="700" font-family="JetBrains Mono,monospace" fill="rgba(124,95,255,0.9)">1</text>`);
      drawNode(node.l,lcx,cy2,false,false,depth+1);
      drawNode(node.r,rcx,cy2,false,false,depth+1);
    }
    // node circle
    const hl=highlight;
    const fill=hl?'rgba(255,94,125,0.22)':isLeaf?'rgba(0,229,160,0.12)':'rgba(124,95,255,0.1)';
    const stroke=hl?'#ff5e7d':isLeaf?'#00e5a0':'#7c5fff';
    const sw=hl?2.5:1.5;
    const glow=hl?`filter:drop-shadow(0 0 6px #ff5e7d)`:isLeaf?`filter:drop-shadow(0 0 5px rgba(0,229,160,0.4))`:isRoot?`filter:drop-shadow(0 0 5px rgba(124,95,255,0.4))`:'';
    parts.n.push(`<g style="${glow}"><circle cx="${cx}" cy="${cy}" r="${NR}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`);
    if(isLeaf){
      const d=node.ch===' '?'·':node.ch==='\n'?'↵':esc(node.ch);
      parts.n.push(`<text x="${cx}" y="${cy-3}" text-anchor="middle" dominant-baseline="auto" font-size="12" font-weight="700" font-family="JetBrains Mono,monospace" fill="${stroke}">${d}</text>`);
      parts.n.push(`<text x="${cx}" y="${cy+12}" text-anchor="middle" font-size="9" font-family="JetBrains Mono,monospace" fill="#44445a">${node.f}</text>`);
    } else {
      parts.n.push(`<text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-size="12" font-weight="700" font-family="JetBrains Mono,monospace" fill="${stroke}">${node.f}</text>`);
    }
    parts.n.push('</g>');
  }

  queue.forEach((node,i)=>{ drawNode(node,cx_list[i],TOP,queue.length===1,sel.includes(i),0); });

  return `<svg viewBox="0 0 ${totalW} ${svgH}" xmlns="http://www.w3.org/2000/svg" style="width:100%;min-width:${totalW}px;overflow:visible">
    ${parts.e.join('')}${parts.n.join('')}
  </svg>`;
}

function renderHuffman(){
  const r=results.huffman;
  const steps=huffSteps(results.input);
  const panel=document.getElementById('mainPanel');

  panel.innerHTML=`
    <div class="panel-header">
      <span class="panel-title">Adaptive Huffman Coding</span>
      <div class="badges">
        <span class="badge badge-green">Lossless</span>
        <span class="badge badge-purple">${r.steps.length} symbols</span>
        <span class="badge badge-amber">${(r.compressed/(r.steps.reduce((s,x)=>s+x.freq,0))).toFixed(2)} bits/char</span>
      </div>
    </div>
    ${statsHTML(r.compressed,r.original)}
    ${animBarHTML()}
    <div class="msg-box" id="huffMsg">Press <strong>▶ Play</strong> to animate the tree-building process step by step.</div>
    <div class="sec-lbl">Priority Queue → Tree Construction</div>
    <div class="viz-box"><div class="viz-scroll"><div class="viz-inner" id="huffViz"></div></div></div>
    <div id="huffExtra"></div>`;

  function applyStep(step,idx,total){
    const msg=document.getElementById('huffMsg');
    const viz=document.getElementById('huffViz');
    const extra=document.getElementById('huffExtra');
    if(msg)msg.innerHTML=step.msg;
    if(viz)viz.innerHTML=drawHuffSVG(step.queue,step.sel||[]);

    if(step.type==='codes'||step.type==='done'){
      // Show code table
      const maxFreq=Math.max(...r.steps.map(s=>s.freq));
      const rows=r.steps.map((s,i)=>{
        const bw=Math.round((s.freq/maxFreq)*80);
        const d=s.char===' '?'SPACE':s.char==='\n'?'\\n':esc(s.char);
        const bits=s.code.split('').map(b=>`<span class="${b==='1'?'b1':'b0'}">${b}</span>`).join('');
        return `<tr style="animation-delay:${i*40}ms"><td>${d}</td><td>${s.freq}</td>
          <td><div style="height:5px;width:${bw}px;background:var(--accent);border-radius:3px;opacity:.7"></div></td>
          <td>${bits}</td><td style="color:var(--acc3)">${s.code.length}b</td></tr>`;
      }).join('');
      const stream=r.encoded.slice(0,200).split('').map(b=>`<span class="${b==='1'?'b1':'b0'}">${b}</span>`).join('')
        +(r.encoded.length>200?`<span style="color:var(--t3)"> +${r.encoded.length-200}…</span>`:'');
      if(extra)extra.innerHTML=`
        <div class="sec-lbl">Code Table</div>
        <table class="code-table">
          <thead><tr><th>Char</th><th>Freq</th><th>Distribution</th><th>Binary Code</th><th>Width</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <div class="sec-lbl" style="margin-top:1rem">Encoded Bitstream</div>
        <div class="bitstream">${stream}</div>
        <div class="insight"><strong>How it works:</strong> Huffman assigns shorter codes to more frequent characters and longer codes to rare ones. The priority queue always merges the two lowest-frequency nodes, guaranteeing an optimal prefix-free code tree.</div>`;
    } else {
      if(extra)extra.innerHTML='';
    }
  }

  stepper.load(steps,applyStep);
  stepper.first();
}

// ═══════════════════════════════════════════════════════════
//  LZ77 — Animated Sliding Window
// ═══════════════════════════════════════════════════════════
function lz77Steps(text,r){
  return r.tokens.map((tok,i)=>{
    const pos=tok.pos;
    const winStart=Math.max(0,pos-r.winSize);
    const winEnd=pos;
    const lahEnd=tok.isMatch?pos+tok.length:pos+1;
    return {
      tok,pos,winStart,winEnd,lahEnd,
      tokensEmitted:r.tokens.slice(0,i+1),
      msg:tok.isMatch
        ?`<strong>Match found!</strong> Scanning window [${winStart}…${winEnd-1}] — found "<strong>${esc(text.slice(pos,pos+tok.length))}</strong>" at offset <strong>${tok.offset}</strong>, length <strong>${tok.length}</strong>. Token: (${tok.offset}, ${tok.length}, '${esc(tok.next||'∅')}')`
        :`<strong>No match</strong> — emitting literal character <strong>'${esc(tok.next||'∅')}'</strong> at position ${pos}. Token: (0, 0, '${esc(tok.next||'∅')}')`
    };
  });
}

function renderLZ77(){
  const r=results.lz77;
  const text=results.input;
  const steps=lz77Steps(text,r);
  const panel=document.getElementById('mainPanel');
  const matches=r.tokens.filter(t=>t.isMatch).length;
  const lits=r.tokens.filter(t=>!t.isMatch).length;

  // Build char grid HTML (positions)
  const cells=text.split('').map((c,i)=>`<div class="cc" id="lz77c${i}" title="pos ${i}">${esc(c)}</div>`).join('');

  panel.innerHTML=`
    <div class="panel-header">
      <span class="panel-title">LZ77 — Sliding Window Compression</span>
      <div class="badges">
        <span class="badge badge-purple">Window: ${r.winSize}</span>
        <span class="badge badge-amber">Lookahead: ${r.laSize}</span>
        <span class="badge badge-green">Tokens: ${r.tokens.length}</span>
      </div>
    </div>
    ${statsHTML(r.compressed,r.original)}
    ${animBarHTML()}
    <div class="msg-box amber" id="lz77Msg">Press <strong>▶ Play</strong> to animate the sliding window step by step.</div>
    <div class="sec-lbl">Input Characters — <span style="color:#c4b5fd">■ search window</span> · <span style="color:var(--acc3)">■ lookahead</span> · <span style="color:var(--accent)">■ match</span></div>
    <div class="viz-box"><div class="viz-scroll"><div class="viz-inner">
      <div class="char-grid" id="lz77grid">${cells}</div>
      <div style="font-size:10px;color:var(--t3);font-family:'JetBrains Mono',monospace;margin-top:6px">
        ${text.split('').map((c,i)=>`<span style="display:inline-flex;width:34px;justify-content:center;font-size:9px">${i}</span>`).join('')}
      </div>
    </div></div></div>
    <div class="sec-lbl">Token Output Stream</div>
    <div class="tok-stream" id="lz77toks"></div>
    <div class="sec-lbl" style="margin-top:.75rem">Token Table</div>
    <div class="viz-box"><div class="viz-scroll"><table class="lz-table" id="lz77table">
      <thead><tr><th>Pos</th><th>Type</th><th>Token (off, len, next)</th><th>Decoded</th></tr></thead>
      <tbody id="lz77tbody"></tbody>
    </table></div></div>
    <div class="insight"><strong>How LZ77 works:</strong> Maintains a sliding search window. For each position, finds the longest match in the window and emits (offset, length, next_char). <strong>${matches}</strong> back-references + <strong>${lits}</strong> literals.</div>`;

  function applyStep(step,idx,total){
    const msg=document.getElementById('lz77Msg');
    if(msg){msg.innerHTML=step.msg;msg.className=step.tok.isMatch?'msg-box':'msg-box amber';}

    // Update char cells
    for(let i=0;i<text.length;i++){
      const el=document.getElementById('lz77c'+i);
      if(!el)continue;
      el.className='cc';
      if(i<step.winStart)el.classList.add('done');
      else if(i>=step.winStart&&i<step.winEnd)el.classList.add('win');
      else if(i>=step.winEnd&&i<step.lahEnd){
        if(step.tok.isMatch&&i<step.winEnd+step.tok.length)el.classList.add('mch');
        else el.classList.add('lah');
      }
      else if(i===step.pos)el.classList.add('cur');
    }

    // Token stream
    const ts=document.getElementById('lz77toks');
    if(ts){
      ts.innerHTML=step.tokensEmitted.map(t=>{
        if(t.isMatch)return `<span class="tok tok-r">(${t.offset},${t.length},'${esc(t.next||'∅')}')</span>`;
        return `<span class="tok tok-l">'${esc(t.next||'∅')}'</span>`;
      }).join('');
    }

    // Token table rows
    const tb=document.getElementById('lz77tbody');
    if(tb){
      tb.innerHTML=step.tokensEmitted.map((t,i)=>{
        const isLast=i===step.tokensEmitted.length-1;
        const typeBadge=t.isMatch
          ?`<span style="background:var(--acc3-dim);color:var(--acc3);padding:1px 6px;border-radius:4px;font-size:10px">MATCH</span>`
          :`<span style="background:var(--bg3);color:var(--t3);padding:1px 6px;border-radius:4px;font-size:10px">LIT</span>`;
        return `<tr class="${isLast?'hi':''}">
          <td>${t.pos}</td><td>${typeBadge}</td>
          <td style="color:${t.isMatch?'var(--acc3)':'var(--t2)'}">(${t.offset}, ${t.length}, '${esc(t.next||'∅')}')</td>
          <td style="color:var(--t1)">${t.isMatch?esc(text.slice(t.pos,t.pos+t.length)):esc(t.next||'')}</td>
        </tr>`;
      }).join('');
    }
  }

  stepper.load(steps,applyStep);
  stepper.first();
}

// ═══════════════════════════════════════════════════════════
//  LZ78 — Animated Trie Dictionary Building
// ═══════════════════════════════════════════════════════════
function lz78Steps(r){
  return r.tokens.map((t,i)=>({
    tok:t, idx:i,
    dictSoFar:Object.fromEntries(Object.entries(r.dict).filter(([k,v])=>v<=i+1)),
    newEntry:t.phrase,
    newCode:i+1,
    toksSoFar:r.tokens.slice(0,i+1),
    msg:`Step ${i+1}: Lookup <strong>"${esc(t.phrase.slice(0,-1)||'∅')}"</strong> in dict → found (code ${t.idx}). Append '<strong>${esc(t.char)||'∅'}</strong>' → emit token <strong>(${t.idx}, '${esc(t.char)||'∅'}')${i+1>0?`&nbsp;→ add "${esc(t.phrase)}"=${i+1}`:''}</strong>.`
  }));
}

function renderLZ78(){
  const r=results.lz78;
  const steps=lz78Steps(r);
  const panel=document.getElementById('mainPanel');

  panel.innerHTML=`
    <div class="panel-header">
      <span class="panel-title">LZ78 — Trie Dictionary Compression</span>
      <div class="badges">
        <span class="badge badge-purple">Dict: ${Object.keys(r.dict).length} entries</span>
        <span class="badge badge-green">Tokens: ${r.tokens.length}</span>
      </div>
    </div>
    ${statsHTML(r.compressed,r.original)}
    ${animBarHTML()}
    <div class="msg-box" id="lz78Msg">Press <strong>▶ Play</strong> to watch the dictionary grow step by step.</div>
    <div class="sec-lbl">Token Output</div>
    <div class="tok-stream" id="lz78toks"></div>
    <div class="sec-lbl" style="margin-top:.75rem">Dictionary — entries added as new phrases are discovered</div>
    <div class="viz-box"><div class="viz-scroll"><div class="viz-inner" id="lz78dict"><div class="dict-grid"></div></div></div></div>
    <div class="sec-lbl">Encoding Steps</div>
    <div class="viz-box"><div class="viz-scroll"><table class="lz-table">
      <thead><tr><th>#</th><th>Dict ref</th><th>New char</th><th>New phrase</th><th>Code assigned</th></tr></thead>
      <tbody id="lz78tbody"></tbody>
    </table></div></div>
    <div class="insight"><strong>How LZ78 works:</strong> Builds a trie dictionary from scratch. Each token is (dict_index, new_char) — index points to a known phrase, new_char extends it. Unlike LZ77, there is <strong>no sliding window limit</strong> — the dictionary grows indefinitely.</div>`;

  function applyStep(step,idx,total){
    const msg=document.getElementById('lz78Msg');
    if(msg)msg.innerHTML=step.msg;

    // Token stream
    const ts=document.getElementById('lz78toks');
    if(ts)ts.innerHTML=step.toksSoFar.map((t,i)=>{
      const isLast=i===step.toksSoFar.length-1;
      return `<span class="tok ${isLast?'tok-c':'tok-l'}">(${t.idx},'${esc(t.char)||'∅'}')→${i+1}</span>`;
    }).join('');

    // Dictionary
    const dv=document.getElementById('lz78dict');
    if(dv){
      const entries=Object.entries(step.dictSoFar);
      const grid=entries.map(([k,v],i)=>{
        const isNew=k===step.newEntry;
        return `<div class="de${isNew?' new':''}" title="code ${v}"><span>${v}</span>: ${esc(k)}</div>`;
      }).join('');
      dv.innerHTML=`<div class="dict-grid">${grid}</div>`;
    }

    // Table rows
    const tb=document.getElementById('lz78tbody');
    if(tb)tb.innerHTML=step.toksSoFar.map((t,i)=>{
      const isLast=i===step.toksSoFar.length-1;
      return `<tr class="${isLast?'hi':''}">
        <td style="color:var(--t3)">${i+1}</td>
        <td style="color:var(--acc2)">${t.idx}</td>
        <td style="color:var(--t1)">${esc(t.char)||'<span style="color:var(--t3)">∅</span>'}</td>
        <td style="color:var(--acc3)">${esc(t.phrase)}</td>
        <td style="color:var(--accent)">${i+1}</td>
      </tr>`;
    }).join('');
  }

  stepper.load(steps,applyStep);
  stepper.first();
}

// ═══════════════════════════════════════════════════════════
//  LZSS — Animated Sliding Window (improved)
// ═══════════════════════════════════════════════════════════
function lzssSteps(text,r){
  return r.tokens.map((tok,i)=>{
    const pos=tok.pos;
    const winStart=Math.max(0,pos-16);
    const winEnd=pos;
    const lahEnd=tok.type==='ref'?pos+tok.length:pos+1;
    return {
      tok,pos,winStart,winEnd,lahEnd,
      toksSoFar:r.tokens.slice(0,i+1),
      msg:tok.type==='ref'
        ?`<strong>Reference token!</strong> Match of length <strong>${tok.length}</strong> ≥ min(${r.minMatch}). Back-reference: offset=<strong>${tok.offset}</strong>. Saves ${tok.length-1} char${tok.length>2?'s':''} vs literal.`
        :`<strong>Literal token</strong> — match length < min(${r.minMatch}), cheaper to emit raw char <strong>'${esc(tok.char)}'</strong>.`
    };
  });
}

function renderLZSS(){
  const r=results.lzss;
  const text=results.input;
  const steps=lzssSteps(text,r);
  const panel=document.getElementById('mainPanel');
  const refs=r.tokens.filter(t=>t.type==='ref').length;
  const lits=r.tokens.filter(t=>t.type==='lit').length;

  const cells=text.split('').map((c,i)=>`<div class="cc" id="lzssc${i}">${esc(c)}</div>`).join('');

  panel.innerHTML=`
    <div class="panel-header">
      <span class="panel-title">LZSS — Improved Sliding Window</span>
      <div class="badges">
        <span class="badge badge-amber">Refs: ${refs}</span>
        <span class="badge badge-purple">Literals: ${lits}</span>
        <span class="badge badge-green">Min match: ${r.minMatch}</span>
      </div>
    </div>
    ${statsHTML(r.compressed,r.original)}
    ${animBarHTML()}
    <div class="msg-box amber" id="lzssMsg">Press <strong>▶ Play</strong> to see LZSS skip short matches and emit references only when beneficial.</div>
    <div class="sec-lbl">Input — <span style="color:#c4b5fd">■ window</span> · <span style="color:var(--acc3)">■ lookahead</span> · <span style="color:var(--accent)">■ reference match</span></div>
    <div class="viz-box"><div class="viz-scroll"><div class="viz-inner">
      <div class="char-grid" id="lzssGrid">${cells}</div>
      <div style="font-size:10px;color:var(--t3);font-family:'JetBrains Mono',monospace;margin-top:6px">
        ${text.split('').map((c,i)=>`<span style="display:inline-flex;width:34px;justify-content:center;font-size:9px">${i}</span>`).join('')}
      </div>
    </div></div></div>
    <div class="sec-lbl">Output Stream — <span style="color:var(--acc3)">[off,len]</span>=reference · char=literal</div>
    <div class="tok-stream" id="lzssToks"></div>
    <div class="insight"><strong>LZSS vs LZ77:</strong> Uses a 1-bit type flag — references only emitted when match ≥ ${r.minMatch} chars (saving space vs the token overhead). Short matches are emitted as raw literals. This gives better compression on sparse inputs.</div>`;

  function applyStep(step){
    const msg=document.getElementById('lzssMsg');
    if(msg){msg.innerHTML=step.msg;msg.className=step.tok.type==='ref'?'msg-box':'msg-box amber';}

    for(let i=0;i<text.length;i++){
      const el=document.getElementById('lzssc'+i);
      if(!el)continue;
      el.className='cc';
      if(i<step.winStart)el.classList.add('done');
      else if(i>=step.winStart&&i<step.winEnd)el.classList.add('win');
      else if(i>=step.winEnd&&i<step.lahEnd){
        if(step.tok.type==='ref'&&i<step.winEnd+step.tok.length)el.classList.add('mch');
        else el.classList.add('lah');
      }
    }

    const ts=document.getElementById('lzssToks');
    if(ts)ts.innerHTML=step.toksSoFar.map((t,i)=>{
      const isLast=i===step.toksSoFar.length-1;
      if(t.type==='ref')return `<span class="tok ${isLast?'tok-r':''}" style="${!isLast?'background:rgba(245,166,35,.08);color:var(--acc3)':''}">[${t.offset},${t.length}]</span>`;
      return `<span class="tok ${isLast?'tok-l':''}" style="${!isLast?'background:rgba(255,255,255,.05);color:var(--t2)':''}">${esc(t.char)}</span>`;
    }).join('');
  }

  stepper.load(steps,applyStep);
  stepper.first();
}

// ═══════════════════════════════════════════════════════════
//  LZW — Animated Dictionary Growth
// ═══════════════════════════════════════════════════════════
function lzwSteps(r){
  return r.codes.map((c,i)=>({
    c, i,
    codesSoFar:r.codes.slice(0,i+1),
    newEntry:c.new_entry,
    msg:c.new_entry
      ?`Output code <strong>${c.code}</strong> for string <strong>"${esc(c.string)}"</strong>. Add new entry: <strong>"${esc(c.new_entry)}"</strong> → code <strong>${c.new_code}</strong> to dictionary.`
      :`Output code <strong>${c.code}</strong> for string <strong>"${esc(c.string)}"</strong>. No new dictionary entry (end of input).`
  }));
}

function renderLZW(){
  const r=results.lzw;
  const steps=lzwSteps(r);
  const panel=document.getElementById('mainPanel');

  panel.innerHTML=`
    <div class="panel-header">
      <span class="panel-title">LZW — Lempel-Ziv-Welch</span>
      <div class="badges">
        <span class="badge badge-purple">Final dict: ${r.finalDictSize} entries</span>
        <span class="badge badge-green">Codes: ${r.codes.length}</span>
        <span class="badge badge-amber">Code width: ${Math.ceil(Math.log2(r.finalDictSize))}b</span>
      </div>
    </div>
    ${statsHTML(r.compressed,r.original)}
    ${animBarHTML()}
    <div class="msg-box" id="lzwMsg">Press <strong>▶ Play</strong> to watch LZW's dictionary grow as it encodes.</div>
    <div class="sec-lbl">Code Stream (hover for decoded string)</div>
    <div class="tok-stream" id="lzwStream"></div>
    <div class="sec-lbl" style="margin-top:.75rem">New Dictionary Entries (beyond initial 256 ASCII)</div>
    <div class="viz-box"><div class="viz-scroll"><div class="viz-inner" id="lzwDict"><div class="dict-grid"></div></div></div></div>
    <div class="sec-lbl">Encoding Steps</div>
    <div class="viz-box"><div class="viz-scroll"><table class="lz-table">
      <thead><tr><th>#</th><th>String</th><th>Output code</th><th>New entry</th><th>New code</th></tr></thead>
      <tbody id="lzwBody"></tbody>
    </table></div></div>
    <div class="insight"><strong>LZW advantage:</strong> Starts with all 256 ASCII chars. The decoder can reconstruct the dictionary on-the-fly — no need to transmit it. Unlike LZ78, uses current+first_char_of_next as the new entry.</div>`;

  function applyStep(step){
    const msg=document.getElementById('lzwMsg');
    if(msg)msg.innerHTML=step.msg;

    const stream=document.getElementById('lzwStream');
    if(stream)stream.innerHTML=step.codesSoFar.map((c,i)=>{
      const isLast=i===step.codesSoFar.length-1;
      return `<span class="tok ${isLast?'tok-c':'tok-l'}" title="${esc(c.string)}">${c.code}</span>`;
    }).join('');

    // Dict (only show added entries)
    const dv=document.getElementById('lzwDict');
    if(dv){
      const addedEntries=step.codesSoFar.filter(c=>c.new_entry).map(c=>({k:c.new_entry,v:c.new_code}));
      if(!addedEntries.length){dv.innerHTML='<div class="dict-grid"><span style="color:var(--t3);font-size:11px;font-family:\'JetBrains Mono\',monospace">No new entries yet…</span></div>';return;}
      const lastEntry=addedEntries[addedEntries.length-1];
      dv.innerHTML='<div class="dict-grid">'+addedEntries.map(e=>`<div class="de${e.k===lastEntry.k&&e.v===step.c.new_code?' new':''}" title="code ${e.v}"><span>${e.v}</span>: ${esc(e.k)}</div>`).join('')+'</div>';
    }

    const tb=document.getElementById('lzwBody');
    if(tb)tb.innerHTML=step.codesSoFar.map((c,i)=>{
      const isLast=i===step.codesSoFar.length-1;
      return `<tr class="${isLast?'hi':''}">
        <td style="color:var(--t3)">${i+1}</td>
        <td style="color:var(--t1)">${esc(c.string)}</td>
        <td style="color:var(--acc5)">${c.code}</td>
        <td style="color:var(--acc3)">${c.new_entry?esc(c.new_entry):'<span style="color:var(--t3)">—</span>'}</td>
        <td style="color:var(--t3)">${c.new_code||'—'}</td>
      </tr>`;
    }).join('');
  }

  stepper.load(steps,applyStep);
  stepper.first();
}

// ═══════════════════════════════════════════════════════════
//  LZMW — Animated Merge Dictionary
// ═══════════════════════════════════════════════════════════
function lzmwSteps(r){
  return r.tokens.map((t,i)=>({
    t, i,
    toksSoFar:r.tokens.slice(0,i+1),
    msg:t.prev
      ?`Match: <strong>"${esc(t.string)}"</strong> (code ${t.code}). Previous: <strong>"${esc(t.prev)}"</strong>. Merge → new entry: <strong>"${esc(t.new_entry)}"</strong> = code ${t.new_code}.`
      :`Match: <strong>"${esc(t.string)}"</strong> (code ${t.code}). No previous phrase yet — first token.`
  }));
}

function renderLZMW(){
  const r=results.lzmw;
  const steps=lzmwSteps(r);
  const panel=document.getElementById('mainPanel');

  panel.innerHTML=`
    <div class="panel-header">
      <span class="panel-title">LZMW — Variable Match with Merge</span>
      <div class="badges">
        <span class="badge badge-amber">Tokens: ${r.tokens.length}</span>
        <span class="badge badge-purple">Dict: ${r.finalDictSize} entries</span>
        <span class="badge badge-red">Merge-based</span>
      </div>
    </div>
    ${statsHTML(r.compressed,r.original)}
    ${animBarHTML()}
    <div class="msg-box" id="lzmwMsg">Press <strong>▶ Play</strong> to watch LZMW's merge-based phrase building.</div>
    <div class="sec-lbl">Merge Visualization — <span style="color:var(--t2)">prev phrase</span> + <span style="color:var(--accent)">current match</span> = <span style="color:var(--acc3)">new entry</span></div>
    <div class="viz-box" id="lzmwMergeViz" style="padding:1rem"></div>
    <div class="sec-lbl">Code Stream</div>
    <div class="tok-stream" id="lzmwStream"></div>
    <div class="sec-lbl" style="margin-top:.75rem">New Merged Dictionary Entries</div>
    <div class="viz-box"><div class="viz-scroll"><div class="viz-inner" id="lzmwDict"><div class="dict-grid"></div></div></div></div>
    <div class="insight"><strong>LZMW vs LZW:</strong> While LZW adds (prev + first_char_of_current), LZMW merges the full previous and current match. This creates longer phrases faster, achieving better compression on inputs with recurring multi-symbol patterns.</div>`;

  function applyStep(step){
    const msg=document.getElementById('lzmwMsg');
    if(msg)msg.innerHTML=step.msg;

    // Merge visualization
    const mv=document.getElementById('lzmwMergeViz');
    if(mv&&step.t.prev){
      mv.innerHTML=`<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;font-family:'JetBrains Mono',monospace;font-size:13px;font-weight:700">
        <span style="padding:6px 14px;background:var(--bg3);border:1px solid var(--border2);border-radius:7px;color:var(--t2)">"${esc(step.t.prev)}"</span>
        <span style="color:var(--t3)">prev</span>
        <span style="color:var(--t3);font-size:18px">+</span>
        <span style="padding:6px 14px;background:var(--acc-dim);border:1px solid rgba(0,229,160,.3);border-radius:7px;color:var(--accent)">"${esc(step.t.string)}"</span>
        <span style="color:var(--t3)">current</span>
        <span style="color:var(--t3);font-size:18px">=</span>
        <span style="padding:6px 14px;background:var(--acc3-dim);border:1px solid rgba(245,166,35,.35);border-radius:7px;color:var(--acc3)">"${esc(step.t.new_entry)}"</span>
        <span style="color:var(--t3)">→ code ${step.t.new_code}</span>
      </div>`;
    } else if(mv){
      mv.innerHTML=`<span style="color:var(--t3);font-size:12px;font-family:'JetBrains Mono',monospace">First token — no previous phrase to merge.</span>`;
    }

    const stream=document.getElementById('lzmwStream');
    if(stream)stream.innerHTML=step.toksSoFar.map((t,i)=>{
      const isLast=i===step.toksSoFar.length-1;
      return `<span class="tok ${isLast?'tok-c':'tok-l'}" title="${esc(t.string)}">${t.code}</span>`;
    }).join('');

    // Dict
    const dv=document.getElementById('lzmwDict');
    if(dv){
      const addedEntries=step.toksSoFar.filter(t=>t.prev).map(t=>({k:t.new_entry,v:t.new_code}));
      if(!addedEntries.length){dv.innerHTML='<div class="dict-grid"><span style="color:var(--t3);font-size:11px;font-family:\'JetBrains Mono\',monospace">No merged entries yet…</span></div>';return;}
      const lastEntry=addedEntries[addedEntries.length-1];
      dv.innerHTML='<div class="dict-grid">'+addedEntries.map(e=>`<div class="de${e.k===lastEntry.k?' new':''}" title="code ${e.v}"><span>${e.v}</span>: ${esc(e.k)}</div>`).join('')+'</div>';
    }
  }

  stepper.load(steps,applyStep);
  stepper.first();
}

// ═══════════════════════════════════════════════════════════
//  COMPARE — Animated Bar Chart
// ═══════════════════════════════════════════════════════════
function renderCompare(){
  const algos=[
    {key:'huffman',label:'Huffman',color:'#00e5a0',desc:'Entropy coding'},
    {key:'lz77',label:'LZ77',color:'#7c5fff',desc:'Sliding window'},
    {key:'lz78',label:'LZ78',color:'#f5a623',desc:'Trie dictionary'},
    {key:'lzss',label:'LZSS',color:'#ff5e7d',desc:'Improved window'},
    {key:'lzw',label:'LZW',color:'#38bdf8',desc:'Dict growth'},
    {key:'lzmw',label:'LZMW',color:'#ec4899',desc:'Merge phrases'},
  ];
  const orig=results.input.length*8;
  const allC=algos.map(a=>results[a.key]?.compressed||0);
  const maxV=Math.max(...allC,orig);
  const best=algos.reduce((b,a)=>(results[a.key]?.compressed||Infinity)<(results[b.key]?.compressed||Infinity)?a:b);

  const origPct=(orig/maxV*100).toFixed(1);
  const origBar=`<div class="cmp-row">
    <div class="cmp-lbl" style="color:var(--t3)">Original</div>
    <div class="cmp-track"><div class="cmp-bar" id="cmpbar-orig" style="width:0%;background:var(--border2)">
      <span class="cmp-val" style="color:var(--t3)">${orig}b</span>
    </div></div>
    <div class="cmp-pct" style="color:var(--t3)">baseline</div>
  </div>`;

  const bars=algos.map(a=>{
    const c=results[a.key]?.compressed||0;
    const w=(c/maxV*100).toFixed(1);
    const saved=ratio(c,orig);
    const isBest=a.key===best.key;
    return `<div class="cmp-row">
      <div class="cmp-lbl" style="color:${a.color}">${a.label}${isBest?' ★':''}</div>
      <div class="cmp-track" style="${isBest?`border:1px solid ${a.color}40`:''}">
        <div class="cmp-bar" id="cmpbar-${a.key}" style="width:0%;background:${a.color}${isBest?'':'cc'}">
          <span class="cmp-val">${c}b</span>
        </div>
      </div>
      <div class="cmp-pct" style="color:${a.color}">${saved}% ↓</div>
    </div>`;
  }).join('');

  const tRows=algos.map(a=>{
    const r2=results[a.key];
    const c=r2?.compressed||0;
    const isBest=a.key===best.key;
    return `<tr style="${isBest?'background:rgba(0,229,160,0.05)':''}">
      <td style="color:${a.color};font-weight:700">${a.label}${isBest?' ★':''}</td>
      <td style="color:var(--t3);font-size:11px">${a.desc}</td>
      <td>${orig}</td><td>${c}</td>
      <td style="color:${isBest?'var(--accent)':'var(--t2)'};font-weight:${isBest?'700':'400'}">${ratio(c,orig)}%</td>
      <td style="font-family:'JetBrains Mono',monospace">${(c/orig).toFixed(3)}</td>
    </tr>`;
  }).join('');

  document.getElementById('mainPanel').innerHTML=`
    <div class="panel-header">
      <span class="panel-title">Algorithm Comparison</span>
      <div class="badges">
        <span class="badge badge-green">Best: ${best.label}</span>
        <span class="badge badge-purple">${results.input.length} chars input</span>
      </div>
    </div>
    <div class="stats-row">
      <div class="stat-card"><div class="stat-val">${orig}</div><div class="stat-lbl">Original bits</div></div>
      <div class="stat-card"><div class="stat-val" style="color:var(--accent)">${best.label}</div><div class="stat-lbl">Best algorithm</div></div>
      <div class="stat-card"><div class="stat-val" style="color:var(--accent)">${ratio(results[best.key].compressed,orig)}%</div><div class="stat-lbl">Best savings</div></div>
      <div class="stat-card"><div class="stat-val">${results.input.length}</div><div class="stat-lbl">Input chars</div></div>
    </div>
    <div class="sec-lbl">Compressed Size (bits) — bars animate in</div>
    ${origBar}${bars}
    <div class="sec-lbl" style="margin-top:.75rem">Full Results Table</div>
    <div class="viz-box"><div class="viz-scroll"><table class="lz-table">
      <thead><tr><th>Algorithm</th><th>Type</th><th>Input bits</th><th>Output bits</th><th>Savings</th><th>Ratio</th></tr></thead>
      <tbody>${tRows}</tbody>
    </table></div></div>
    <div class="insight">
      <strong>${best.label}</strong> achieves the best compression on this input, saving <strong>${ratio(results[best.key].compressed,orig)}%</strong>.<br><br>
      <strong>Guidance:</strong> Huffman excels when character frequencies are highly skewed. LZ-family algorithms excel on repeated substrings. Real-world compressors (gzip, zstd) combine both.
    </div>`;

  // Animate bars after paint
  setTimeout(()=>{
    const origEl=document.getElementById('cmpbar-orig');
    if(origEl)origEl.style.width=origPct+'%';
    algos.forEach((a,i)=>{
      const el=document.getElementById('cmpbar-'+a.key);
      if(!el)return;
      const c=results[a.key]?.compressed||0;
      const w=(c/maxV*100).toFixed(1);
      setTimeout(()=>{ el.style.width=w+'%'; },50+i*100);
    });
  },60);
}
