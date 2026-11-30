'use strict';
(() => {
  const A=Atlas;
  const {D,G,s,defaults,routes}=A;
  const root=document.getElementById('content');
  const nav=document.getElementById('nav');
  const toggle=document.getElementById('nav-toggle');
  const edition=document.body.dataset.editionTitle||document.body.dataset.title||document.title;
  nav.innerHTML=Object.entries(routes).map(([id,label])=>'<a href="#'+id+'" data-route="'+id+'">'+label+'</a>').join('');
  if(!D||!G){root.innerHTML='<h1>Research data unavailable</h1><p>Open this edition with its local research files.</p>';return;}

  const researchFields={
    geography:['researchGrain','threshold'],
    predictability:['researchGrain','researchYear','researchModel','score'],
    information:['researchGrain','researchYear','researchModel','benchmark','score','subScore'],
    allocation:['researchGrain','allocModel','allocationWeight'],
    validation:['vintage','vScore','researchGrain','researchModel']
  };
  const policyFields={
    disclosure:['researchGrain','researchYear','researchModel','benchmark'],
    geography:['researchGrain','threshold'],substitutes:['researchGrain','researchYear','proxy'],
    allocation:['researchGrain','allocModel','allocationWeight'],validation:['vintage','vScore','vBenchmark'],
    scenarios:['ratio'],procedure:['benchmark'],cropmix:['allocationWeight']
  };
  const aliases={researchGrain:'grain',researchYear:'period',researchModel:'model',policy:'topic'};
  const sections={trade:['reading-records'],markets:['market-profile','comparison','market-search'],information:['substitutes'],about:['research-design','data-definitions','data-revisions','glossary','database','citation']};
  const sectionFor=(v,id)=>(sections[v.route==='research'?v.tab:v.route]||[]).includes(id)?id:'';
  const dests=Object.keys(D.names);
  const allowed={
    grain:D.grains,period:D.periods,model:D.models,iso:dests,compare:dests,historyIso:dests.filter(x=>x!=='OTHER'),
    metric:['value','trade','predictability','allocation'],valueMode:['value','valueMt'],
    predictMode:['predictability','mae','scaled','uncertainty'],tradeMode:['volume','hhi','meanNationalStock'],
    researchGrain:['all',...D.grains],researchYear:D.periods,researchModel:D.models,
    score:['wis','mae','scaled'],benchmark:['MNUM','SHARE52'],threshold:['5','10','15'],
    allocModel:['tcn','shallow'],allocationWeight:['tv','tvWeighted'],subScore:['wis','mae'],
    proxy:['MNUM','SHARE13','SHARE52','ROW52','SEASON','LEARN'],vintage:['first','dated'],
    vScore:['wis','scaled'],vBenchmark:['MNUM','SHARE52'],ratio:D.scenarios.map(r=>r.ratio),
    policy:Object.keys(policyFields)
  };
  const validField=(key,value)=>allowed[key]?.includes(value);
  function fields(v){
    switch(v.route){
      case 'home':return ['grain','period'];
      case 'trade':return ['grain','period','historyIso','tradeMode'];
      case 'markets':return ['grain','period','iso','compare','model','metric',...(v.metric==='value'?['valueMode']:v.metric==='predictability'?['predictMode']:[])];
      case 'research':return researchFields[v.tab];
      case 'policy':return ['policy',...policyFields[v.policy]];
      default:return [];
    }
  }
  function syncDestinations(v){
    const rows=G.markets(v.grain,v.period);
    if(v.iso===v.compare)v.compare=rows.find(r=>r.iso!==v.iso&&r.iso!=='OTHER')?.iso||defaults.compare;
    if(!rows.some(r=>r.iso===v.historyIso))v.historyIso=rows.find(r=>r.iso!=='OTHER')?.iso||defaults.historyIso;
  }
  function parse(hash){
    const [path,query='']=hash.slice(1).split('?');
    const [view,tab]=path.split('/');
    const route=Object.hasOwn(routes,view)?view:'home';
    return {route,tab:Object.hasOwn(researchFields,tab)?tab:'geography',params:new URLSearchParams(query)};
  }
  function applyParams(v,params){
    // Resolve the active topic or lens first so inapplicable controls are ignored.
    const selector=v.route==='policy'?'policy':v.route==='markets'?'metric':null;
    if(selector){
      const value=params.get(aliases[selector]||selector);
      if(validField(selector,value))v[selector]=value;
    }
    for(const k of fields(v)){
      const val=params.get(aliases[k]||k);
      if(validField(k,val))v[k]=val;
    }
    syncDestinations(v);
  }
  function hashFor(v,section){
    const params=new URLSearchParams();
    for(const k of fields(v))params.set(aliases[k]||k,v[k]);
    if(sectionFor(v,section))params.set('section',section);
    const query=params.toString();
    return '#'+v.route+(v.route==='research'?'/'+v.tab:'')+(query?'?'+query:'');
  }
  function inHistoricalView(v){return v.route==='research'||v.route==='policy';}
  function destination(raw,link){
    const p=parse(raw);
    const v={...s,route:p.route,tab:p.route==='research'?(raw.split('?')[0]==='#research'?s.tab:p.tab):s.tab};
    if(s.route==='markets'&&v.route==='trade'&&s.iso!=='OTHER')v.historyIso=s.iso;
    if(s.route==='trade'&&v.route==='markets')v.iso=s.historyIso;
    if(!inHistoricalView(s)&&inHistoricalView(v)&&s.route!=='home'&&s.route!=='about'){
      v.researchGrain=s.grain;v.researchYear=s.period;
      v.researchModel=s.route==='markets'&&s.metric==='allocation'?'tcn':s.model;
    }
    if(inHistoricalView(s)&&['markets','trade'].includes(v.route)){
      if(D.grains.includes(s.researchGrain))v.grain=s.researchGrain;
      if(fields(s).includes('researchYear'))v.period=s.researchYear;
      else if(s.tab==='allocation'&&s.route==='research'||s.policy==='allocation'&&s.route==='policy')v.period='all';
      if(fields(s).includes('researchModel'))v.model=s.researchModel;
      if(fields(s).includes('allocModel')&&s.allocModel==='tcn')v.model='tcn';
    }
    if(link?.dataset.market&&validField('iso',link.dataset.market))v.iso=link.dataset.market;
    if(link?.dataset.lensLink&&validField('metric',link.dataset.lensLink))v.metric=link.dataset.lensLink;
    applyParams(v,p.params);
    return {state:v,section:sectionFor(v,p.params.get('section'))};
  }

  function showMenu(open){
    toggle.setAttribute('aria-expanded',String(open));nav.classList.toggle('expanded',open);
  }
  toggle.addEventListener('click',()=>showMenu(toggle.getAttribute('aria-expanded')==='false'));
  nav.addEventListener('click',()=>showMenu(false));
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&toggle.getAttribute('aria-expanded')==='true'){showMenu(false);toggle.focus();}
    else if(e.key==='Escape'&&document.activeElement?.closest('details.term-help[open]')){
      const detail=document.activeElement.closest('details');detail.open=false;detail.querySelector('summary').focus();
    }
  });

  // Keep live controls, expanded disclosures, search input and scroll containers in
  // place when only a filter changes. Map contents have their own DOM renderer.
  function reconcile(oldNode,newNode){
    if(oldNode.nodeType!==newNode.nodeType||oldNode.nodeName!==newNode.nodeName||
        oldNode.nodeType===1&&oldNode.id!==newNode.id){
      oldNode.replaceWith(newNode);return;
    }
    if(oldNode.nodeType!==1){
      if(oldNode.nodeValue!==newNode.nodeValue)oldNode.nodeValue=newNode.nodeValue;
      return;
    }
    const liveDetails=oldNode.localName==='details';
    for(const attr of Array.from(oldNode.attributes)){
      if(!newNode.hasAttribute(attr.name)&&!(liveDetails&&attr.name==='open'))oldNode.removeAttribute(attr.name);
    }
    for(const attr of Array.from(newNode.attributes)){
      if(oldNode.getAttribute(attr.name)!==attr.value)oldNode.setAttribute(attr.name,attr.value);
    }
    if(oldNode.id!=='world-map')reconcileChildren(oldNode,newNode);
    if(oldNode.localName==='select'){
      const option=oldNode.querySelector('option[selected]')||oldNode.options[0];
      if(option)oldNode.value=option.value;
    }
  }
  function reconcileChildren(target,template){
    const next=Array.from(template.childNodes);
    const prior=Array.from(target.childNodes);
    next.forEach((node,i)=>{if(prior[i])reconcile(prior[i],node);else target.append(node);});
    prior.slice(next.length).forEach(node=>node.remove());
  }
  let lastView='',lastMapState='',currentSection='';
  function toolsPanel(){
    if(!['trade','markets','research','policy','home'].includes(s.route))return '';
    let scope='';
    if(s.route==='research'){
      scope={
        geography:'Inspection windows across destinations, 2021–2025.',
        predictability:'Forecast scores pool the evaluated destinations in the selected sample.',
        information:'The comparisons pool the evaluated destinations in the selected sample.',
        allocation:'Common-total allocation pools evaluated destinations across 2021–2025.',
        validation:'The later check pools all grains and destinations in three October 2026 releases.'
      }[s.tab];
    }else if(s.route==='policy'){
      scope=s.policy==='validation'?'The release comparison pools all destinations across three October 2026 releases.':'Briefs summarize evidence across evaluated destinations. Each finding gives its commodity and time period.';
    }else if(s.route==='markets')scope='This view shows one commodity and destination at a time.';
    return '<div class="route-tools">'+(scope?'<p class="route-scope">'+scope+'</p>':'')+
      '<div class="selection-actions"><button type="button" id="reset-filters">Reset filters</button> <button type="button" id="copy-selection">Copy selection</button> <span role="status" id="selection-status"></span></div></div>';
  }
  function rewriteLinks(){
    for(const a of document.querySelectorAll('a[href^="#"]')){
      if(a.classList.contains('skip')||a.hasAttribute('data-jump'))continue;
      const raw=a.dataset.routeSource||a.getAttribute('href');
      const path=raw.slice(1).split(/[/?]/)[0];
      if(!Object.hasOwn(routes,path))continue;
      a.dataset.routeSource=raw;
      const dest=destination(raw,a);
      a.setAttribute('href',hashFor(dest.state,dest.section));
    }
  }
  function render(){
    const view=s.route+(s.route==='research'?'/'+s.tab:'');
    const fragment=document.createElement('template');
    fragment.innerHTML=A[s.route]();
    if(s.route!=='home'){
      const first=fragment.content.querySelector('.research-tabs,.lead')||fragment.content.firstElementChild;
      if(first)first.insertAdjacentHTML('afterend',toolsPanel());
    }else{
      const search=fragment.content.querySelector('#market-search');
      if(search)search.insertAdjacentHTML('afterend',toolsPanel());
    }
    const changed=view!==lastView;
    if(changed)root.replaceChildren(fragment.content);
    else reconcileChildren(root,fragment.content);
    for(const a of nav.querySelectorAll('a')){
      if(a.dataset.route===s.route)a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    }
    document.body.dataset.route=s.route;
    document.title=(s.route==='home'?'':routes[s.route]+' · ')+edition;
    const mapKey=[s.grain,s.period,s.model,s.metric,s.valueMode,s.predictMode,s.iso].join('/');
    if(changed||mapKey!==lastMapState||!root.querySelector('#world-map svg'))A.mountMap();
    lastView=view;lastMapState=mapKey;
    rewriteLinks();
  }
  function restore(saved){
    Object.assign(s,defaults);
    for(const [k,value] of Object.entries(saved||{})){
      if(validField(k,value)||k==='tab'&&Object.hasOwn(researchFields,value))s[k]=value;
    }
    const p=parse(location.hash);
    s.route=p.route;
    if(s.route==='research')s.tab=p.tab;
    applyParams(s,p.params);
    currentSection=sectionFor(s,p.params.get('section'));
  }
  let displayedHash='';
  function storeHistory(push){
    const hash=hashFor(s,currentSection);
    const method=push&&location.hash!==hash?'pushState':'replaceState';
    history[method]({gesi:{...s},gesiHash:hash},'',hash);
    displayedHash=hash;
  }
  function focusSection(id){
    const el=id&&document.getElementById(id);
    if(!el||!root.contains(el))return false;
    const details=el.closest('details');if(details)details.open=true;
    if(!el.matches('a,button,select,input,summary,textarea,[tabindex]'))el.tabIndex=-1;
    el.focus({preventScroll:true});el.scrollIntoView({block:'start'});return true;
  }
  function showLocation(navigation){
    const previous=lastView;
    restore(history.state?.gesiHash===location.hash?history.state.gesi:undefined);
    render();storeHistory(false);
    if(currentSection&&focusSection(currentSection))return;
    if(navigation&&previous!==lastView){window.scrollTo(0,0);root.focus({preventScroll:true});}
  }
  function update(key,value,trigger=null){
    if(!validField(key,value))return;
    s[key]=value;syncDestinations(s);currentSection='';
    storeHistory(true);render();
    if(trigger&&!trigger.isConnected){
      const el=trigger.id?document.getElementById(trigger.id):Array.from(root.querySelectorAll('[data-set]')).find(x=>x.dataset.set===key&&x.dataset.value===value);
      el?.focus({preventScroll:true});
    }
  }
  A.set=update;
  root.addEventListener('change',e=>{if(e.target.dataset.field)update(e.target.dataset.field,e.target.value,e.target);});
  async function copySelection(){
    const section=hashFor(s,currentSection);
    const copied=location.protocol==='file:'?(edition+' · '+routes[s.route]+'\n'+section):location.href;
    const out=document.getElementById('selection-status');
    try{
      if(!navigator.clipboard?.writeText)throw Error();
      await navigator.clipboard.writeText(copied);out.textContent='Selection copied.';
    }catch{
      const area=document.createElement('textarea');area.readOnly=true;area.value=copied;area.setAttribute('aria-label','Selection to copy');
      out.replaceChildren(area);area.focus();area.select();
      let ok=false;try{ok=document.execCommand('copy');}catch{}
      if(ok){out.textContent='Selection copied.';document.getElementById('copy-selection').focus({preventScroll:true});}
    }
  }
  root.addEventListener('click',e=>{
    const button=e.target.closest('[data-set]');
    if(button){update(button.dataset.set,button.dataset.value,button);return;}
    const jump=e.target.closest('[data-jump]');
    if(jump){e.preventDefault();focusSection(jump.dataset.jump);return;}
    if(e.target.closest('#reset-filters')){
      const keys=fields(s).filter(k=>k!=='policy');
      for(const key of keys)s[key]=defaults[key];
      if(s.route==='markets'){s.valueMode=defaults.valueMode;s.predictMode=defaults.predictMode;}
      currentSection='';syncDestinations(s);storeHistory(true);render();
      document.getElementById('selection-status').textContent='Filters reset.';
    }
    if(e.target.closest('#copy-selection'))copySelection();
    if(e.target.closest('#copy-brief'))A.copyBrief();
    if(e.target.closest('#copy-citation'))A.copyCitation?.();
  });
  document.addEventListener('click',e=>{
    const a=e.target.closest('a[data-route-source]');
    if(!a||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||a.target==='_blank')return;
    e.preventDefault();
    const dest=destination(a.dataset.routeSource,a);
    const before=lastView;
    Object.assign(s,dest.state);currentSection=dest.section;
    storeHistory(true);render();showMenu(false);
    if(!focusSection(currentSection)&&lastView!==before){window.scrollTo(0,0);root.focus({preventScroll:true});}
  });
  root.addEventListener('submit',e=>{
    if(e.target.id!=='market-search')return;e.preventDefault();
    const norm=t=>t.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').trim();
    const input=document.getElementById('search-market');
    const q=norm(input.value);
    if(!q)return;
    const choices=A.marketOpts();
    const exact=choices.find(([id,n])=>norm(id)===q||norm(n)===q);
    const matches=exact?[exact]:choices.filter(([id,n])=>norm(n).includes(q)||norm(id).includes(q));
    if(matches.length!==1){
      document.getElementById('search-result').textContent=matches.length?'Several destinations match. Enter a full name or ISO code: '+matches.slice(0,6).map(([id,n])=>n+' ('+id+')').join(', ')+'.':'No evaluated destination matches this search for '+A.crop(s.grain)+'.';
      return;
    }
    s.iso=matches[0][0];s.route='markets';currentSection='market-profile';
    syncDestinations(s);storeHistory(true);render();focusSection(currentSection);
  });
  document.querySelector('.skip')?.addEventListener('click',e=>{e.preventDefault();root.focus();root.scrollIntoView();});
  window.addEventListener('popstate',()=>showLocation(true));
  window.addEventListener('hashchange',()=>{if(location.hash!==displayedHash)showLocation(true);});
  showLocation(false);
})();
