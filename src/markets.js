'use strict';
(() => {
  const {D,G,s,icon,escape,valid,fmt,compact,crop,yname,name,opts,select,controls,group,lead,section,note,card,table,line}=Atlas;
  const lenses = {
    value: {label:'Information value', question:'Does knowing the destination help?', tab:'information', source:'How information value is measured · Table 2', topic:'disclosure'},
    trade: {label:'Trade geography', question:'Where does U.S. grain go?', tab:'geography', source:'How destination shares change · Figure 1', topic:'geography'},
    predictability: {label:'Predictability', question:'How accurate are the forecasts?', tab:'predictability', source:'How the forecasting methods compare · Table 2', topic:'procedure'},
    allocation: {label:'Allocation error', question:'Where is the forecast too high or too low?', tab:'allocation', source:'How geographic allocation is tested · Figure 4', topic:'allocation'}
  };
  const modelLabel = id=>({tcn:'TCN',linear_quantile:'Additive quantiles',catboost:'Original CatBoost'})[id];
  const measure = ()=>s.metric==='value'?s.valueMode:s.metric==='predictability'?s.predictMode:s.metric;
  const score = row=>G.mapMeasure(row,s.model,measure());
  const grainFilter = ()=>select('grain','Commodity',opts(D.grains,crop));
  const periodFilter = (title='Evaluation period')=>select('period',title,opts(D.periods,yname));
  const modelFilter = (title='Forecasting method')=>select('model',title,opts(D.models,modelLabel));
  const shortPeriod = ()=>yname(s.period);
  const condition = ()=>shortPeriod()+(s.metric==='trade'?'':s.metric==='allocation'?' · TCN · common total':' · '+modelLabel(s.model));
  const qty = (x,digits,units='',signed=false)=>{
    if(!valid(x))return 'Not available';
    const amount=G.magnitude(x,digits,units);
    if(amount.startsWith('less than'))return (x<0?'Negative, ':signed?'Positive, ':'')+'<'+amount.slice(10);
    return (x<0?'−':signed&&x>0?'+':'')+amount;
  };
  const volume = x=>!valid(x)?'Not available':Math.abs(x)>=1e6?fmt(x/1e6,2)+' million MT':qty(x,0,' MT');
  const grainText = ()=>crop(s.grain).toLowerCase();
  const query = (route,values)=>'#'+route+'?'+new URLSearchParams(values).toString();
  const link = (href,label,attributes='')=>'<a href="'+escape(href)+'"'+attributes+'>'+escape(label)+'</a>';
  function marketHref(iso,metric=s.metric) {
    return query('markets',{grain:s.grain,period:s.period,model:s.model,iso,metric,valueMode:s.valueMode,predictMode:s.predictMode});
  }
  const marketOpts = current=>{
    const choices=G.markets(s.grain,s.period).map(r=>[r.iso,name(r.iso)]).sort((a,b)=>a[1].localeCompare(b[1]));
    if(current&&!choices.some(([key])=>key===current))choices.push([current,name(current)+' · Not evaluated']);
    return choices;
  };
  function searchBox(){
    return '<form class="market-search" id="market-search"><label for="search-market">'+icon('pin',17)+' Find a destination</label><div><input id="search-market" type="search" list="market-list" autocomplete="off" placeholder="Name or ISO code" required><button class="button" type="submit">Find market</button></div><datalist id="market-list">'+marketOpts().map(([iso,label])=>'<option value="'+escape(label)+'">'+escape(iso)+'</option>').join('')+'</datalist><span id="search-result" role="status"></span></form>';
  }
  function measurePick(){
    if(s.metric==='value')return select('valueMode','Measure',[['value','Loss reduction (%)'],['valueMt','Loss reduction (MT)']]);
    if(s.metric==='predictability')return select('predictMode','Measure',[['predictability','Loss (WIS, MT)'],['mae','Error (MAE, MT)'],['scaled','Size-adjusted WIS'],['uncertainty','80% range (MT)']]);
    return '';
  }
  const reading = (summary,body,id='')=>'<details class="market-reading"'+(id?' id="'+id+'"':'')+'><summary>'+escape(summary)+'</summary>'+body+'</details>';
  function mapTechnical(){
    const glossaryKeys={value:['gain','wis'],valueMt:['gain','wis'],trade:['inspections','other'],predictability:['wis'],mae:['mae'],scaled:['scaled'],uncertainty:['intervalWidth','coverage'],allocation:['bias']};
    const method=s.metric==='trade'?'':s.metric==='allocation'||s.model==='tcn'?' The temporal convolutional network (TCN) learns patterns across weeks of trade history.':s.model==='linear_quantile'?' The additive model fits separate quantiles of future inspections.':' The original CatBoost model uses boosted regression trees.';
    return '<div class="map-technical">'+reading('About this measure','<p>MT means metric tons.'+method+'</p>'+Atlas.glossaryList(glossaryKeys[measure()]))+'</div>';
  }
  function marketMap(){
    const other=score(G.market(s.grain,s.period,'OTHER'));
    return '<div class="map-board"><div class="map-canvas"><div id="world-map"></div></div><div class="map-bottom"><span>'+icon('pin',18)+' Tap a market, or use the arrow keys and Enter.</span><button type="button" data-set="iso" data-value="OTHER" aria-pressed="'+(s.iso==='OTHER')+'">Other destinations <b>'+escape(other.status==='available'?qty(other.value,G.mapMeasures[measure()].digits,G.mapMeasures[measure()].units,['value','valueMt','allocation'].includes(measure())):other.headline)+'</b></button></div>'+mapTechnical()+'</div>';
  }
  function profileTrend(){
    const points=D.periods.filter(p=>p!=='all').map(year=>[year,score(G.market(s.grain,year,s.iso))]);
    const observed=points.filter(([,result])=>valid(result.value));
    if(!observed.length)return '';
    const title=G.mapMeasures[measure()].title;
    const precision=G.mapMeasures[measure()].digits,units=G.mapMeasures[measure()].units;
    const format=v=>qty(v,precision,units,['value','valueMt','allocation'].includes(measure()));
    const items=points.map(([year,item])=>[year,item.status==='available'?escape(format(item.value)):escape(item.headline)]);
    const series=points.map(([year,item])=>[year,item.value]);
    return reading('See the five annual estimates',line(series,format,title+' by year for '+name(s.iso)+' '+grainText())+
      table(['Year',title+(units?' ('+units.trim()+')':'')],items,name(s.iso)+' · '+crop(s.grain)+' · 2021–2025'+(s.metric==='trade'?'':' · '+modelLabel(s.metric==='allocation'?'tcn':s.model))));
  }
  function evidenceLink(){
    const lens=lenses[s.metric];
    const params={grain:s.grain};
    if(s.metric==='allocation'){params.allocModel='tcn';params.allocationWeight='tv';}
    if(['value','predictability'].includes(s.metric)){params.period=s.period;params.model=s.model;if(s.metric==='value'){params.benchmark='MNUM';params.score='wis';}else params.score=({mae:'mae',scaled:'scaled'})[measure()]||'wis';}
    return link(query('research/'+lens.tab,params),lens.source);
  }
  function profileExplanation(row,result){
    if(!row)return 'The study has no '+grainText()+' evaluation for this destination. Select a named market or the residual group to inspect a result.';
    if(result.status==='zero-baseline')return 'National balances yielded zero forecast loss, so a percentage comparison has no denominator. The loss levels and their absolute difference are shown below.';
    if(result.status!=='available')return 'The selected aggregate has no reported value for this measure.';
    const quantity=grainText()+' inspections for '+name(s.iso);
    switch(measure()){
      case 'value':
      case 'valueMt': {
        if(!result.value)return 'The national-balance and destination-balance procedures had identical mean forecast loss for '+quantity+'.';
        return 'Using reported destination balances '+(result.value>0?'reduced':'increased')+' forecast loss for '+quantity+' compared with using national balances on the same historical cases.';
      }
      case 'trade':return 'Of all '+grainText()+' inspected in the five reporting regions during '+shortPeriod()+', '+qty(row.share,2,'%')+' was assigned to '+name(s.iso)+'. The total includes Other destinations.';
      case 'predictability':return 'This score measures the accuracy of the median and prediction ranges for '+quantity+'. A lower weighted interval score means less forecast loss.';
      case 'mae':return 'The median forecast missed observed four-week inspections by '+qty(result.value,0,' MT')+' on average, counting errors in either direction.';
      case 'scaled':return 'The forecast loss for each case is divided by its training-period market scale before averaging. This unitless score helps compare differently sized markets.';
      case 'uncertainty':return 'The 10th and 90th predicted percentiles were '+qty(result.value,0,' MT')+' apart on average. Observed inspections fell inside that range in '+qty(row.models[s.model]?.coverage,1,'%')+' of cases.';
      case 'allocation':return 'With a common national forecast total, the average absolute error for this destination was '+qty(row.allocMae,0,' MT')+'. Overestimates and underestimates can cancel in the signed average.';
    }
  }
  function pairedLevels(row){
    if(s.metric!=='value'||!row)return '';
    const m=row.models?.[s.model];
    if(!m||!valid(m.aggregateWis)||!valid(m.wis))return '';
    const delta=Atlas.pairedGain(m.aggregateWis,m.wis).absolute;
    const difference=delta===0?'No absolute change':G.magnitude(delta,0,' MT')+(delta>0?' decrease':' increase')+' in WIS';
    return '<dl class="paired-levels"><div><dt>National balances (MNUM)</dt><dd>'+qty(m.aggregateWis,0,' MT')+'</dd></div><div><dt>Reported balances (STOCK)</dt><dd>'+qty(m.wis,0,' MT')+'</dd></div></dl><p class="pair-difference">'+escape(difference)+' · mean loss per case. Differences use unrounded scores.</p>';
  }
  function snapshot(){
    const row=G.market(s.grain,s.period,s.iso),result=score(row),lens=lenses[s.metric];
    const why=s.metric==='value'?'The change measures forecast loss. Export growth is a different quantity.':'';
    const residual=s.iso==='OTHER'?'Other groups inspections outside the named country list. It has no reported sales balance of its own.':'';
    const support=s.metric==='allocation'?'Across evaluated destinations · 2021–2025':s.metric==='trade'?'Adjacent four-week windows · 2021–2025':'Across evaluated destinations · '+shortPeriod();
    return '<aside class="market-profile" id="market-profile" tabindex="-1" aria-labelledby="profile-title"><p class="micro">Selected destination</p><h3 id="profile-title">'+escape(name(s.iso))+' — '+escape(crop(s.grain))+'</h3><p class="profile-scope">'+escape(condition())+'</p><p class="profile-result" aria-live="polite">'+escape(result.headline)+'</p><p>'+escape(profileExplanation(row,result))+'</p>'+pairedLevels(row)+
      (row?'<dl class="profile-facts"><div><dt>Period inspections</dt><dd>'+volume(row.volume)+'</dd></div><div><dt>Share of inspections</dt><dd>'+qty(row.share,2,'%')+'</dd></div><div><dt>Forecast origins</dt><dd>'+fmt(row.cases)+'</dd></div></dl>':'')+
      (residual?'<p>'+residual+'</p>':'')+
      '<p class="profile-limit">'+why+(why?' ':'')+'Destination estimates are descriptive. Each weekly forecast covers the next four complete weeks.</p>'+
      '<div class="market-links">'+link(marketHref(s.iso),'Compare markets',' data-jump="comparison"')+evidenceLink()+link(query('policy',{topic:lens.topic}),'Explore the policy evidence')+'</div><p class="linked-scope">Research link · '+escape(support)+'. Policy evidence is pooled.</p>'+profileTrend()+'</aside>';
  }
  const mapGuide = ()=>({
    value:'Compare forecasts made with the same method and historical cases. Positive values mean lower loss with reported destination sales. Negative values mean higher loss.',
    trade:'Each share uses all inspected tonnage for the selected grain and period, including Other destinations in the denominator.',
    predictability:measure()==='uncertainty'?'The width of the middle 80% range describes uncertainty. Read it alongside observed coverage to assess performance.':'All forecasts here use reported destination sales. Lower scores indicate less loss. Market size affects scores measured in metric tons.',
    allocation:'The TCN uses reported destination balances to allocate a common total. Positive mean errors indicate overprediction and negative mean errors indicate underprediction.'
  })[s.metric];
  function explore(){
    const lens=lenses[s.metric];
    const buttonSet=Object.entries(lenses).map(([key,item])=>'<button type="button" data-set="metric" data-value="'+key+'" class="'+(s.metric===key?'on':'')+'" aria-pressed="'+(s.metric===key)+'">'+icon(key)+'<span>'+item.label+'</span></button>').join('');
    return '<section class="explorer" aria-label="Market map and selected destination"><div class="lens-bar" role="group" aria-label="Map lens">'+buttonSet+'</div><div class="explorer-head"><div><h2>'+lens.question+'</h2><p class="lens-basis">'+mapGuide()+'</p></div><div class="filters">'+grainFilter()+periodFilter()+measurePick()+(s.metric==='trade'?'':s.metric==='allocation'?'<p class="field fixed"><span>Forecasting method</span><strong>TCN · reported destination balances · common total</strong></p>':modelFilter())+'</div></div>'+
      '<div class="market-destination">'+select('iso','Selected destination',marketOpts(s.iso))+searchBox()+'</div><div class="atlas-stage">'+marketMap()+snapshot()+'</div></section>';
  }
  const detailGroups=[
    {title:'Market structure',text:'Volume sums weekly inspections. Shares use all inspected tonnage for the commodity, including Other. Volatility averages the rolling 13-week standard deviation of a market’s inspection share.',fields:[
      ['Inspected volume','volume','MT',0],['Share of inspected volume','share','%',2],['Weeks with positive inspections','frequency','%',1],['Inspection-share volatility (13 weeks)','volatility','pp',2]
    ]},
    {title:'Export sales signals',text:'Balances average weeks with valid observations. The sales–flow gap compares the observed book share with the trailing 52-week inspection share at eligible origins. The difference is measured in percentage points (pp). Other has no sales balance of its own. Zero coverage means no valid observations.',fields:[
      ['Mean reported outstanding sales balance','meanStock','MT',0],['Weeks with a valid balance','stockCoverage','%',1],['Mean share of outstanding sales','contractShare','%',2],['Sales share minus 52-week inspection share','gap','pp',2]
    ]},
    {title:'Forecast performance & uncertainty',text:'The selected forecasting method uses reported destination balances (STOCK). WIS scores the median and prediction ranges. MAE scores the median’s absolute error. The middle 80% range runs from the 10th to the 90th percentile. Coverage counts outcomes inside or on the endpoints. Read width together with coverage.',fields:[
      ['Weighted interval score','wis','MT',0],['Median forecast mean absolute error','mae','MT',0],['Size-adjusted WIS','scaled','unitless',3],['Size-adjusted MAE','scaledMae','unitless',3],['Mean 80% forecast interval width','intervalWidth','MT',0],['Observed coverage of the 80% interval','coverage','%',1]
    ]},
    {title:'Value of information & allocation',text:'A positive WIS reduction means less loss when reported destination balances replace the benchmark. Allocation measures always use the TCN with reported balances and a common forecast total. Predicted and realized shares are mean four-week shares. Origins have overlapping four-week targets.',fields:[
      ['WIS reduction versus national sales balances','gain','%',2],['Absolute WIS reduction versus national balances','gainMt','MT',0],['WIS reduction versus 52-week historical shares','gain52','%',2],['Mean predicted inspection share','predictedShare','%',2],['Mean realized inspection share','actualShare','%',2],['Mean signed allocation error','bias','MT',0],['Mean absolute allocation error','allocMae','MT',0],['Evaluated forecast origins','cases','count',0]
    ]}
  ];
  function comparisonValue(row,field,units,digits){
    if(!row)return 'Not evaluated';
    const m=row.models?.[s.model];
    let value=Object.hasOwn(row,field)?row[field]:m?.[field];
    if(field==='gain52'||field==='gain'){
      const pair=Atlas.pairedGain(field==='gain'?m?.aggregateWis:m?.share52Wis,m?.wis);
      if(pair.status==='zero-baseline')return 'Undefined · zero benchmark';
      if(field==='gain52')value=pair.relative;
    }
    if(!valid(value))return row.iso==='OTHER'&&['meanStock','contractShare','gap'].includes(field)?'No reported balance for Other':'Not available for this selection';
    const signed=['gain','gainMt','gain52','bias','gap'].includes(field);
    return escape(qty(value,digits,units==='%'?'%':['count','unitless'].includes(units)?'':' '+units,signed));
  }
  function comparePanel(){
    const a=G.market(s.grain,s.period,s.iso),b=G.market(s.grain,s.period,s.compare);
    const cols=['Measure',name(s.iso),name(s.compare)];
    const choices=marketOpts(s.compare).filter(([key])=>key!==s.iso);
    const filter=select('iso','First destination',marketOpts(s.iso)).replace('id="f-iso"','id="comparison-iso"');
    const modelControl=modelFilter('Method for forecast scores').replace('id="f-model"','id="comparison-model"');
    const detail=detailGroups.map((g,i)=>reading(g.title,'<p>'+escape(g.text)+'</p>'+table(cols,g.fields.map(([label,field,units,digits])=>[escape(label)+' <small>('+units+')</small>',comparisonValue(a,field,units,digits),comparisonValue(b,field,units,digits)]),g.title+' · '+crop(s.grain)+' · '+shortPeriod()),'market-statistics-'+i)).join('');
    const summary=[['Period inspections',volume(a?.volume),volume(b?.volume)],['Share of inspections',comparisonValue(a,'share','%',2),comparisonValue(b,'share','%',2)],[escape(G.mapMeasures[measure()].title),escape(score(a).headline),escape(score(b).headline)],['Evaluated forecast origins',comparisonValue(a,'cases','count',0),comparisonValue(b,'cases','count',0)]];
    const comparison=a&&b?'For '+grainText()+' in '+shortPeriod()+', '+name(s.iso)+' accounted for '+qty(a.share,2,'%')+' of inspections and '+name(s.compare)+' accounted for '+qty(b.share,2,'%')+'.':'A comparison requires observations for both destinations.';
    return '<section id="comparison" class="market-comparison" tabindex="-1">'+section('Compare two markets')+controls(filter,select('compare','Second destination',choices),modelControl)+
      '<p class="comparison-takeaway">'+escape(comparison)+'</p>'+table(cols,summary,'At a glance · '+crop(s.grain)+' · '+condition())+
      '<p class="comparison-note">Larger markets can have larger tonnage errors simply because more grain is traded. Compare size-adjusted scores when assessing how difficult two markets are to forecast.</p><h3>Detailed statistics</h3>'+detail+'</section>';
  }
  function markets(){
    return '<div class="market-page">'+lead('Market Explorer','Explore a grain market','Choose a destination to examine its trade, the accuracy of historical forecasts and what reported sales added.')+explore()+comparePanel()+'</div>';
  }
  function tradeChart(points,format,title){
    const values=points.map(p=>p[1]).filter(valid);
    if(!values.length)return note('Not available for this selection.');
    const vmax=Math.max(...values,0);
    const ticks=[vmax,vmax/2,0];
    const x=i=>1000*i/Math.max(1,points.length-1);
    const y=v=>146-(vmax===0?0:140*v/vmax);
    let path='',connected=false;
    points.forEach(([,value],i)=>{
      if(!valid(value)){connected=false;return;}
      path+=(connected?'L':'M')+x(i)+' '+y(value)+' ';
      connected=true;
    });
    const labels=points.map(([label],i)=>(i===0||i===points.length-1||i%Math.ceil((points.length-1)/4)===0&&i<points.length-2)?'<span style="left:'+(x(i)/10)+'%">'+escape(label)+'</span>':'').join('');
    let grid='';
    for(const t of ticks)grid+='<path d="M0 '+y(t)+'H1000" class="trade-gridline"/>';
    return '<div class="trade-graph" role="img" aria-label="'+escape(title)+'"><div class="trade-yaxis" aria-hidden="true">'+ticks.map(t=>'<span>'+escape(format(t))+'</span>').join('')+'</div><div class="trade-plot"><svg viewBox="0 0 1000 150" preserveAspectRatio="none" aria-hidden="true">'+grid+'<path class="trade-line" d="'+path+'"/>'+points.map(([label,value],i)=>valid(value)?'<circle cx="'+x(i)+'" cy="'+y(value)+'" r="2.8"><title>'+escape(label)+' · '+escape(format(value))+'</title></circle>':'').join('')+'</svg><div class="trade-xaxis" aria-hidden="true">'+labels+'</div></div></div>';
  }
  const plotScope = text=>'<p class="trade-plot-scope">'+escape(text)+'</p>';
  const explains = (insight,method,data='')=>'<p class="trade-interpret"><strong>What this shows</strong> '+escape(insight)+'</p>'+reading('How to read it','<p>'+escape(method)+'</p>'+data);
  const seriesTable = (points,cols,display,caption)=>table(cols,points.map(([label,value])=>[escape(label),escape(valid(value)?display(value):'Not available')]),caption);
  function trade(){
    const rows=G.markets(s.grain,s.period);
    const top=rows.filter(r=>r.iso!=='OTHER'&&valid(r.share)).sort((a,b)=>b.share-a.share).slice(0,8);
    const total=rows.length&&rows.every(r=>valid(r.volume))?rows.reduce((sum,r)=>sum+r.volume,0):null;
    const hist=D.annual.filter(r=>r.grain===s.grain).sort((a,b)=>a.year-b.year);
    const seasons=D.seasons.filter(r=>r.grain===s.grain).sort((a,b)=>a.month-b.month);
    const month=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const hv=s.tradeMode==='hhi',book=s.tradeMode==='meanNationalStock';
    const trendPoints=hist.map(r=>[String(r.year),r[s.tradeMode]]);
    const historyChoices=marketOpts().filter(([iso])=>iso!=='OTHER');
    const historyIso=historyChoices.some(([iso])=>iso===s.historyIso)?s.historyIso:historyChoices[0]?.[0];
    const shareHistory=D.annualMarkets.filter(r=>r.grain===s.grain&&r.iso===historyIso).sort((a,b)=>a.year-b.year);
    const trendLabel=hv?'Mean weekly concentration (HHI)':book?'Mean national outstanding sales balance (MT)':'Annual inspected volume (MT)';
    const trendFormat=hv?v=>fmt(v,3):compact;
    const trendFull=hv?v=>fmt(v,4):v=>qty(v,0,' MT');
    const trendMethod=hv?'For each week, square each destination’s share of inspections and sum those squares, including Other. The chart averages the weekly index within each year. Years with higher values had more concentrated weekly trade.':book?'Average the national sales balance once per valid week in each calendar year. An outstanding balance is a stock of unfulfilled sales, so adding balances across weeks would count continuing commitments repeatedly.':'Each calendar-year point sums the observed weekly tonnage inspected or weighed in the five reporting regions. The same grain and reporting scope apply across the series.';
    const trendDescription=hv?'The annual points show how concentrated this grain’s weekly trade was across destinations.':book?'The annual points show the average stock of unfulfilled national commitments, in metric tons.':'The annual points track total physical inspections of U.S. '+grainText()+' over 26 calendar years.';
    const seasonPoints=seasons.map(r=>[month[r.month-1],r.volume]);
    const maxMonth=seasons.filter(r=>valid(r.volume)).reduce((prev,row)=>!prev||row.volume>prev.volume?row:prev,null);
    const seasonalTake=maxMonth?'The highest monthly average for '+grainText()+' occurred in '+['January','February','March','April','May','June','July','August','September','October','November','December'][maxMonth.month-1]+' ('+volume(maxMonth.volume)+').':'Not available for this selection.';
    const historyPoints=shareHistory.map(r=>[String(r.year),r.share]);
    const ownTradeLink=link(marketHref(historyIso,'trade'),'Open '+name(historyIso)+'’s market profile',' data-market="'+escape(historyIso)+'"');
    const destinationList='<div class="ranking">'+top.map((r,i)=>'<a href="'+escape(marketHref(r.iso,'trade'))+'" data-market="'+escape(r.iso)+'"><span class="rank">'+(i+1)+'</span><span>'+escape(name(r.iso))+'</span><i aria-hidden="true"><b style="width:'+(top[0].share>0?100*r.share/top[0].share:0)+'%"></b></i><strong>'+qty(r.share,1,'%')+'</strong></a>').join('')+'</div>';
    const other=rows.find(r=>r.iso==='OTHER');
    return '<div class="trade-page">'+lead('Trade Overview','Understanding U.S. grain exports','These records describe grain inspected or weighed for export across five U.S. reporting regions. They show historical export-market structure. Customs clearances and arrivals abroad measure different stages.')+
      controls(grainFilter(),periodFilter('Market summary period'))+'<div class="stats trade-stats">'+card('Inspected volume',volume(total),crop(s.grain)+' · '+shortPeriod())+card('Named destinations',fmt(rows.filter(r=>r.iso!=='OTHER').length),'Fixed list for '+grainText()+' · '+shortPeriod())+card('Largest named market',top[0]?escape(name(top[0].iso)):'Not available',top[0]?qty(top[0].share,1,'%')+' of this period’s inspections':'')+'</div>'+
      '<div class="charts trade-charts"><section class="panel">'+section('How have volumes changed over time?')+plotScope(crop(s.grain)+' · 2000–2025 · '+trendLabel)+group('tradeMode',[['volume','Volume'],['hhi','Concentration'],['meanNationalStock','Sales balance']],'Historical measure')+tradeChart(trendPoints,trendFormat,trendLabel+' by calendar year, 2000–2025. Exact values follow in How to read it.')+explains(trendDescription,trendMethod,seriesTable(trendPoints,['Calendar year',trendLabel],trendFull,crop(s.grain)+' · 2000–2025'))+'</section>'+
      '<section class="panel">'+section('Where does this grain go?')+plotScope(crop(s.grain)+' · '+shortPeriod()+' · share of period inspection volume')+destinationList+'<p class="rank-other">'+link(marketHref('OTHER','trade'),'Other destinations',' data-market="OTHER"')+'<strong>'+qty(other?.share,1,'%')+'</strong></p>'+explains(top[0]?name(top[0].iso)+' accounted for the largest share among named destinations in this period.':'No named destination is available for this selection.','These bars show the eight largest named destinations. Shares use all period inspections as their denominator. Other groups inspections outside this grain’s fixed named list. Select a destination to open its profile.')+'</section>'+
      '<section class="panel">'+section('When does grain usually move?')+plotScope(crop(s.grain)+' · 2021–2025 · mean monthly inspections (MT)')+tradeChart(seasonPoints,compact,'Mean monthly inspections, January–December, 2021–2025. '+seasonalTake)+explains(seasonalTake,'Each point averages the observed tonnage for that calendar month across 2021–2025. This five-year seasonal summary stays fixed when you change the market summary period.',seriesTable(seasonPoints,['Month','Mean inspections (MT)'],x=>qty(x,0,' MT'),crop(s.grain)+' · monthly means, 2021–2025'))+'</section>'+
      '<section class="panel">'+section('How has a destination’s share changed?')+plotScope(crop(s.grain)+' · 2000–2025 · share of annual inspections')+select('historyIso','Historical destination',historyChoices,historyIso)+tradeChart(historyPoints,x=>qty(x,1,'%'),name(historyIso)+' share of annual inspections, 2000–2025. Exact values follow in How to read it.')+explains(name(historyIso)+'’s share tracks the proportion of all inspected '+grainText()+' assigned to that market each year.','For each calendar year, divide destination inspections by total inspections of this grain, including Other. Changes describe the records. The chart does not establish what caused them.',seriesTable(historyPoints,['Calendar year','Share of annual inspections'],x=>qty(x,2,'%'),name(historyIso)+' · '+crop(s.grain)))+'<p class="market-links">'+ownTradeLink+'</p></section></div>'+
      '<section class="panel reading-records" id="reading-records">'+section('Reading the records')+'<p>A reported sale is a commitment. An inspection records physical grain at a later stage. The records cannot match an individual contract to a particular shipment.</p>'+Atlas.glossaryList(['inspections','stock','netSales','other'])+'<dl class="gloss"><dt>Total commitments</dt><dd>Accumulated reported exports plus outstanding sales in the applicable marketing year.</dd></dl><p class="market-links">'+link('#about?section=data-definitions','Read the data definitions and reporting coverage')+'</p></section></div>';
  }
  function mountMap(){
    const host=document.getElementById('world-map');
    if(!host)return;
    G.drawMap(host,{grain:s.grain,period:s.period,model:s.metric==='allocation'?'tcn':s.model,metric:measure(),selected:s.iso,onSelect:iso=>{
      const keyboard=document.activeElement?.classList.contains('gesi-country');
      Atlas.set('iso',iso);
      if(keyboard)document.querySelector('.gesi-country[data-iso="'+iso+'"]')?.focus({preventScroll:true});
    },theme:'light'});
    const current=window.GESI_WORLD?.features.find(f=>f.iso===s.iso);
    const svg=host.querySelector('svg.gesi-map-graphic');
    if(!svg||!current?.point||!G.market(s.grain,s.period,s.iso))return;
    const [x,y]=current.point;
    const text=name(s.iso);
    const width=Math.max(49,Math.min(190,12+text.length*7));
    const dir=x>735?-1:1,end=x+dir*21,tagY=y>72?y-19:y+21,tagX=dir>0?end:end-width;
    const el=(tag,attributes)=>{
      const n=document.createElementNS('http://www.w3.org/2000/svg',tag);
      for(const [key,value] of Object.entries(attributes))n.setAttribute(key,value);
      return n;
    };
    const label=el('g',{class:'dest-marker','aria-hidden':'true','pointer-events':'none'});
    label.append(el('circle',{cx:x,cy:y,r:4.1,fill:'#ffffed',stroke:'#193830','stroke-width':1.5}),el('path',{d:'M'+x+' '+y+' L'+end+' '+tagY,stroke:'#193830',fill:'none','stroke-width':1.25}),el('rect',{x:tagX,y:tagY-9,width,height:19,rx:2,fill:'#22483e',stroke:'#ffffec','stroke-width':1}));
    const txt=el('text',{x:tagX+width/2,y:tagY+4.2,'text-anchor':'middle',fill:'#fffdf1','font-family':'Arial, sans-serif','font-size':12});
    txt.textContent=text;label.append(txt);svg.append(label);
  }
  Object.assign(Atlas,{markets,trade,mountMap,marketOpts,searchBox});
})();
