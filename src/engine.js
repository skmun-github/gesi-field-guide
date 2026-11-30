/* Shared summaries and Equal Earth map for the three historical GESI editions. */
(() => {
  'use strict';
  const D = window.GESI_DATA;
  const W = window.GESI_WORLD;
  const sets = new Map();
  for (const row of D.markets) {
    const k = row.grain + '/' + row.period;
    if (!sets.has(k)) sets.set(k, []);
    sets.get(k).push(row);
  }
  function markets(grain='CORN',period='all') {
    return sets.get(grain + '/' + period) || [];
  }
  function market(grain,period,iso) { return markets(grain,period).find(r=>r.iso===iso) || null; }
  function median(values) {
    if (!values.length) return null;
    const v=[...values].sort((a,b)=>a-b), mid=Math.floor(v.length/2);
    return v.length%2?v[mid]:(v[mid-1]+v[mid])/2;
  }
  function stable(cutoff=10,grain='all') {
    const set=D.stability.filter(r=>grain==='all'||r.grain===grain);
    const rows=set.filter(r=>Math.abs(r.change)<=Number(cutoff));
    return {n:rows.length,total:set.length,change:median(rows.map(r=>Math.abs(r.change))),tv:median(rows.map(r=>r.tv))};
  }
  const format=(n,digits=0)=>Number.isFinite(n)?n.toLocaleString('en-US',{minimumFractionDigits:digits,maximumFractionDigits:digits}):'—';
  const grainName=k=>({CORN:'Corn',SOYBEANS:'Soybeans',WHEAT:'Wheat',all:'All grains'}[k]||k);
  const modelName=k=>({tcn:'Temporal network',linear_quantile:'Additive quantiles',catboost:'Boosted trees',shallow:'Shallow allocation'}[k]||k);
  const ns='http://www.w3.org/2000/svg';
  function svgNode(tag,attrs={}) {
    const el=document.createElementNS(ns,tag);
    for(const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
    return el;
  }
  const div=(cls,txt)=>{const el=document.createElement('div');el.className=cls;if(txt!==undefined)el.textContent=txt;return el};
  const style=document.createElement('style');
  style.textContent=[
    '.gesi-map-surface{position:relative;isolation:isolate;min-width:0;overflow:hidden;border-radius:inherit;color:var(--gm-ink);background:var(--gm-ocean)}',
    '.gesi-map-graphic{width:100%;height:auto;display:block;touch-action:pan-y;overflow:visible}',
    '.gesi-country{stroke:var(--gm-border);stroke-width:.48;vector-effect:non-scaling-stroke;fill-rule:evenodd}.gesi-country[data-market]{cursor:pointer}',
    '.gesi-country[data-market]:hover,.gesi-country[data-market]:focus-visible{stroke:var(--gm-focus);stroke-width:1.8;outline:none}.gesi-selected{stroke:var(--gm-focus);stroke-width:1.65;vector-effect:non-scaling-stroke;fill:none;pointer-events:none}',
    '.gesi-pin{vector-effect:non-scaling-stroke;stroke:var(--gm-border);stroke-width:.7;pointer-events:none}.gesi-pin-hit{fill:transparent;cursor:pointer}',
    '.gesi-map-tip{position:absolute;z-index:3;pointer-events:none;max-width:min(300px,91%);white-space:pre-line;padding:8px 11px;background:var(--gm-box);color:var(--gm-ink);border:1px solid var(--gm-border);box-shadow:0 2px 10px #0002;border-radius:3px;font:500 13px/1.4 system-ui,sans-serif}.gesi-map-tip[hidden]{display:none}',
    '.gesi-map-key{display:flex;flex-wrap:wrap;align-items:center;gap:4px 13px;padding:7px 10px 10px;font:500 12px/1.4 system-ui,sans-serif;color:var(--gm-ink)}.gesi-map-key strong{font-size:12px}.gesi-key-item{display:inline-flex;align-items:center;gap:5px;white-space:nowrap}.gesi-chip{display:inline-block;width:12px;height:8px;border:1px solid var(--gm-border);border-radius:1px}'
  ].join('\n');
  document.head.append(style);
  function viewportControls(svg,focusPoint) {
    const bar=div('gesi-map-tools');bar.setAttribute('role','group');bar.setAttribute('aria-label','Map zoom');
    Object.assign(bar.style,{position:'absolute',top:'7px',right:'7px',display:'flex',gap:'2px',zIndex:2});
    const button=(text,label)=>{
      const b=document.createElement('button');b.type='button';b.textContent=text;b.title=label;b.setAttribute('aria-label',label);
      Object.assign(b.style,{width:'37px',height:'37px',minHeight:'0',padding:'0',display:'grid',placeItems:'center',lineHeight:'1',border:'1px solid var(--gm-border)',borderRadius:'3px',background:'var(--gm-box)',color:'var(--gm-ink)',cursor:'pointer',fontSize:'18px',fontWeight:'500'});
      bar.append(b);return b;
    };
    const plus=button('+','Zoom in on map'),minus=button('−','Zoom out on map'),reset=button('⌂','Reset world view');
    const w=960,h=416;let z=1,cx=w/2,cy=h/2,drag=null,moved=false;
    function update() {
      const vw=w/z,vh=h/z;
      cx=Math.min(w-vw/2,Math.max(vw/2,cx));cy=Math.min(h-vh/2,Math.max(vh/2,cy));
      svg.setAttribute('viewBox',[cx-vw/2,cy-vh/2,vw,vh].join(' '));
      minus.disabled=reset.disabled=z===1;plus.disabled=z>=4;
      for (const b of [plus,minus,reset]) b.style.opacity=b.disabled?'.44':'1';
      svg.style.touchAction=z>1?'none':'pan-y';svg.style.cursor=z>1?'grab':'default';
    }
    plus.onclick=()=>{if(z===1&&focusPoint)[cx,cy]=focusPoint;z=Math.min(4,z*1.65);update();};
    minus.onclick=()=>{z=Math.max(1,z/1.65);if(z<1.01)z=1;update();};
    reset.onclick=()=>{z=1;update();};
    svg.addEventListener('pointerdown',e=>{if(z>1&&e.button===0){drag={x:e.clientX,y:e.clientY,cx,cy,id:e.pointerId};moved=false;}});
    svg.addEventListener('pointermove',e=>{
      if(!drag||drag.id!==e.pointerId)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!moved&&Math.abs(dx)+Math.abs(dy)<5)return;
      if(!moved)svg.setPointerCapture(e.pointerId);
      moved=true;const rect=svg.getBoundingClientRect();cx=drag.cx-dx*w/(rect.width*z);cy=drag.cy-dy*h/(rect.height*z);update();
    });
    const end=e=>{if(!drag)return;if(svg.hasPointerCapture(e.pointerId))svg.releasePointerCapture(e.pointerId);drag=null;if(moved)setTimeout(()=>{moved=false},30);};
    svg.addEventListener('pointerup',end);svg.addEventListener('pointercancel',end);
    svg.addEventListener('click',e=>{if(moved){e.stopImmediatePropagation();e.preventDefault();}},true);
    update();return bar;
  }
  const mapMeasures = {
    value: {field:'gain', title:'Change in forecast loss', units:'%', digits:1, basis:'Reported destination balances compared with national balances.'},
    valueMt: {field:'gainMt', title:'Change in forecast loss', units:' MT', digits:0, basis:'Reported destination balances compared with national balances.'},
    trade: {field:'share', title:'Share of inspected volume', units:'%', digits:2, basis:'Share of this grain’s U.S. inspections, including Other in the total.'},
    predictability: {field:'wis', title:'Weighted interval score', units:' MT', digits:0, basis:'Scores the forecast and its uncertainty. Lower loss is better.'},
    mae: {field:'mae', title:'Mean absolute forecast error', units:' MT', digits:0, basis:'Average distance between the median forecast and observed inspections.'},
    scaled: {field:'scaled', title:'Size-adjusted forecast loss', units:'', digits:3, basis:'Each case is scaled to its market’s training history. Lower is better.'},
    uncertainty: {field:'intervalWidth', title:'Mean 80% forecast interval width', units:' MT', digits:0, basis:'Distance from the 10th to the 90th forecast percentile. Wider means a broader range.'},
    allocation: {field:'bias', title:'Mean signed allocation error', units:' MT', digits:0, basis:'Predicted minus observed inspections when the model allocates a common total.'}
  };
  function magnitude(value, digits, units='') {
    if (!Number.isFinite(value)) return 'Not available';
    const amount = Math.abs(value);
    const step = 10 ** -digits;
    if (amount > 0 && amount < step) return 'less than '+format(step,digits)+units;
    return format(amount,digits)+units;
  }
  function mapMeasure(row, model, metric) {
    const meta = mapMeasures[metric];
    if (!row) return {status:'outside', value:null, headline:'Not evaluated for this commodity.'};
    const source = metric==='trade'||metric==='allocation' ? row : row.models?.[model];
    if (metric==='value' && source?.aggregateWis===0 && Number.isFinite(source.wis) && source.wis>=0) {
      return {status:'zero-baseline', value:null, headline:'Relative gain is undefined.', reason:'The national-balance forecast loss is zero.'};
    }
    const value = source?.[meta.field];
    if (!Number.isFinite(value)) return {status:'unavailable', value:null, headline:'Not available for this measure.'};
    const amount = magnitude(value,meta.digits,meta.units);
    let headline;
    if (metric==='value'||metric==='valueMt') {
      headline = value===0 ? 'No change in forecast loss' : amount+(value>0?' lower':' higher')+' forecast loss';
    } else if (metric==='allocation') {
      headline = value===0 ? 'Zero mean signed error' : amount+(value>0?' overprediction':' underprediction');
    } else if (metric==='trade') {
      headline = amount+' of inspected volume';
    } else {
      headline = amount+' '+({predictability:'forecast loss (WIS)',mae:'mean absolute error',scaled:'size-adjusted WIS',uncertainty:'mean interval width'}[metric]);
    }
    return {status:'available', value, headline};
  }
  function legendScale(metric, dark, pos, neg) {
    const tint = (color, strength) => 'color-mix(in srgb, '+color+' '+strength+'%, '+(dark?'#294553':'#fff')+')';
    const zero = dark ? '#f2efd8' : '#fff8dc';
    if (['value','valueMt','allocation'].includes(metric)) {
      const relative = metric==='value';
      const gain = metric!=='allocation';
      const threshold = relative ? 10 : gain ? 1500 : 10000;
      const band = relative ? '10' : gain ? '1.5k' : '10k';
      const labels = ['≤ −'+band,'−'+band+' < x < 0','0','0 < x < '+band,'≥ +'+band];
      const title = gain?'WIS reduction ('+(relative?'%':'MT')+') · negative = higher loss · positive = lower loss':'Allocation error (MT) · negative = underprediction · positive = overprediction';
      return {
        title, labels, colors:[neg,tint(neg,50),zero,tint(pos,50),pos],
        bin:value=>value<=-threshold ? 0 : value<0 ? 1 : value===0 ? 2 : value<threshold ? 3 : 4
      };
    }
    const cuts = metric==='trade' ? [.1,1,5,15] : metric==='scaled' ? [.25,.5,1,2] : [1000,5000,20000,50000];
    const short = n=>n>=1000 ? n/1000+'k' : String(n);
    const labels = ['0','0 < x < '+short(cuts[0]), ...cuts.slice(1).map((n,i)=>short(cuts[i])+'–<'+short(n)), '≥ '+short(cuts[3])];
    const meta = mapMeasures[metric];
    const direction = metric==='uncertainty' ? ' · higher = wider range' : metric==='trade' ? '' : ' · lower = less loss';
    return {
      title:meta.title+(meta.units?' ('+meta.units.trim()+')':'')+direction,
      labels, colors:[zero,tint(pos,16),tint(pos,30),tint(pos,49),tint(pos,72),pos],
      bin:value=>{
        if(value===0)return 0;
        const index=cuts.findIndex(t=>value<t);
        return index===-1 ? 5 : index+1;
      }
    };
  }
  let serial=0;
  function drawMap(host,options={}) {
    if(typeof host==='string') host=document.querySelector(host);
    if(!host) return;
    const {grain='CORN',period='all',model='tcn',metric='value',selected,onSelect,theme='light'}=options;
    if(!Object.hasOwn(mapMeasures,metric))return;
    const rows=new Map(markets(grain,period).map(r=>[r.iso,r]));
    const dark=theme==='dark';
    const surface=div('gesi-map-surface');
    const css=(prop,fallback)=>getComputedStyle(host).getPropertyValue(prop).trim()||fallback;
    const land=css('--gesi-land',dark?'#42535f':'#d5d9d4');
    const ocean=css('--gesi-ocean',dark?'#132a36':'#f8f8f0');
    const pos=css('--gesi-positive',dark?'#32caab':'#147365');
    const neg=css('--gesi-negative',dark?'#f28b54':'#b26732');
    for (const [key,value] of Object.entries({ocean,ink:dark?'#f0f6f5':'#203530',border:dark?'#1e3742':'#90a29a',focus:dark?'#fffad7':'#172d2a',box:dark?'#213b48':'#fffffc'})) surface.style.setProperty('--gm-'+key,value);
    const scale=legendScale(metric,dark,pos,neg);
    const svg=svgNode('svg',{viewBox:'0 0 960 416',class:'gesi-map-graphic',role:'group','aria-label':grainName(grain)+' destinations. '+scale.title+'. Use arrow keys to move, then Enter or Space to select.'});
    svg.append(svgNode('path',{d:W.grid,fill:'none',stroke:dark?'#44606b':'#c5d0c7','stroke-width':'.65','stroke-dasharray':'2.6 3.8'}));
    const tip=div('gesi-map-tip');
    tip.hidden=true;tip.setAttribute('aria-hidden','true');
    const periodLabel=period==='all'?'2021–2025':String(period);
    const modelLabel={tcn:'TCN',catboost:'Original CatBoost',linear_quantile:'Additive quantiles'}[model]||modelName(model);
    const condition=periodLabel+(metric==='trade'?'':metric==='allocation'?' · TCN · common total':' · '+modelLabel);
    function tooltip(geo,result) {
      const lines=[(D.names[geo.iso]||geo.name)+' · '+grainName(grain),result.headline];
      if(result.reason)lines.push(result.reason);
      else if(result.status==='available')lines.push(mapMeasures[metric].basis);
      lines.push(condition);
      return lines.join('\n');
    }
    let dismissed=null;
    function showTip(geo,text,event) {
      if(dismissed===geo.iso)return;
      tip.textContent=text;tip.hidden=false;
      const box=surface.getBoundingClientRect();
      const x=event ? event.clientX-box.left+12 : 8;
      const y=event ? event.clientY-box.top-tip.offsetHeight-10 : 8;
      tip.style.left=Math.max(4,Math.min(x,box.width-tip.offsetWidth-4))+'px';
      tip.style.top=Math.max(4,Math.min(y,box.height-tip.offsetHeight-4))+'px';
      tip.dataset.iso=geo.iso;
    }
    function leaveTip(){ tip.hidden=true;dismissed=null; }
    function dismissTip(event) {
      if(event.key!=='Escape'||tip.hidden)return;
      tip.hidden=true;dismissed=tip.dataset.iso;
    }
    // Also dismiss pointer-triggered tooltips when keyboard focus is outside the map.
    const previousDismiss=drawMap.dismiss;
    if(previousDismiss)document.removeEventListener('keydown',previousDismiss);
    document.addEventListener('keydown',dismissTip);drawMap.dismiss=dismissTip;
    const id='gesi-map-'+(++serial);
    const defs=svgNode('defs');
    const patterns={};
    for(const [key,stroke,direction] of [['zero-baseline','#74623e','M-1 1L1 -1M0 5L5 0M4 6L6 4'],['unavailable','#626b69','M-1 4L1 6M0 0L5 5M4 -1L6 1']]){
      const pattern=svgNode('pattern',{id:id+'-'+key,width:5,height:5,patternUnits:'userSpaceOnUse'});
      pattern.append(svgNode('rect',{width:5,height:5,fill:land}),svgNode('path',{d:direction,stroke,'stroke-width':1.3}));
      defs.append(pattern);patterns[key]='url(#'+pattern.id+')';
    }
    svg.prepend(defs);
    const keys=W.features.filter(g=>g.d&&rows.has(g.iso)&&g.iso!=='OTHER').map(g=>g.iso).sort((a,b)=>D.names[a].localeCompare(D.names[b]));
    const tab=keys.includes(selected)?selected:keys[0];
    const paths=new Map(),overlays=[],states=new Set();
    for (const geo of W.features) {
      if(!geo.d)continue;
      const row=rows.get(geo.iso);
      const result=mapMeasure(row,model,metric);
      const label=tooltip(geo,result);
      states.add(result.status);
      const fill=result.status==='available'?scale.colors[scale.bin(result.value)]:patterns[result.status]||land;
      const path=svgNode('path',{d:geo.d,class:'gesi-country',fill,'data-iso':geo.iso,'data-status':result.status});
      const hover=e=>showTip(geo,label,e);
      path.addEventListener('pointermove',hover);path.addEventListener('pointerleave',leaveTip);
      svg.append(path);
      if(!row){path.setAttribute('aria-hidden','true');continue;}
      paths.set(geo.iso,path);
      path.setAttribute('role','button');path.setAttribute('aria-label',label);path.setAttribute('aria-pressed',String(geo.iso===selected));
      path.setAttribute('tabindex',geo.iso===tab?'0':'-1');path.setAttribute('data-market',geo.iso);
      const pick=()=>onSelect?.(geo.iso);
      path.addEventListener('click',pick);
      path.addEventListener('keydown',e=>{
        if(e.key==='Enter'||e.key===' '){e.preventDefault();pick();return;}
        const move={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];
        if(!move)return;
        e.preventDefault();
        const next=keys[(keys.indexOf(geo.iso)+move+keys.length)%keys.length];
        path.setAttribute('tabindex','-1');paths.get(next).setAttribute('tabindex','0');paths.get(next).focus();
      });
      path.addEventListener('focus',()=>showTip(geo,label));path.addEventListener('blur',leaveTip);
      if(geo.iso===selected)overlays.push(svgNode('path',{d:geo.d,class:'gesi-selected'}));
      if(geo.small) {
        const [cx,cy]=geo.point;
        const mark=svgNode('circle',{cx,cy,r:geo.iso===selected?3.6:2.4,fill,class:'gesi-pin'});
        if(geo.iso===selected)mark.style.stroke='var(--gm-focus)';
        const hit=svgNode('circle',{cx,cy,r:4.3,class:'gesi-pin-hit','aria-hidden':'true','data-hit':geo.iso});
        hit.addEventListener('click',pick);hit.addEventListener('pointermove',hover);hit.addEventListener('pointerleave',leaveTip);
        overlays.push(mark,hit);
      }
    }
    svg.append(...overlays);
    const key=div('gesi-map-key');key.id=id+'-legend';
    const title=document.createElement('strong');title.textContent=scale.title;key.append(title);
    function addKey(label,color){
      const item=document.createElement('span');item.className='gesi-key-item';
      const chip=document.createElement('i');chip.className='gesi-chip';chip.style.background=color;
      item.append(chip,document.createTextNode(label));key.append(item);
    }
    scale.labels.forEach((label,i)=>addKey(label,scale.colors[i]));addKey('Not evaluated',land);
    if(states.has('zero-baseline'))addKey('Undefined · zero benchmark','repeating-linear-gradient(135deg,'+land+' 0 3px,#74623e 3px 4px)');
    if(states.has('unavailable'))addKey('Measure unavailable','repeating-linear-gradient(45deg,'+land+' 0 3px,#626b69 3px 4px)');
    svg.setAttribute('aria-describedby',key.id);
    surface.append(svg,viewportControls(svg,W.features.find(f=>f.iso===selected)?.point),tip,key);
    host.replaceChildren(surface);
  }
  window.GESI=Object.freeze({markets,market,stable,format,grainName,modelName,drawMap,mapMeasure,mapMeasures,magnitude});
})();
