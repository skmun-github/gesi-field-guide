'use strict';
(() => {
  const A = Atlas;
  const {D,G,s,escape,valid,fmt,sign,unit,compact,crop,model,yname,opts,select,controls,group,card,table,bars,line} = A;
  const tabs = {geography:'Trade geography',predictability:'Predictability',information:'Information value',allocation:'Geographic allocation',validation:'Validation'};
  const arms = {I1:'Recent flows',CMASK:'Balance availability',MNUM:'National sales balances',DNUM:'Destination balances only',SHARE13:'Fixed 13-week share',SHARE52:'Fixed 52-week share',ROW52:'Updating 52-week share',SEASON:'Seasonal share',LEARN:'Learned share',STOCK:'Reported destination balances'};
  const substitutes = ['MNUM','SHARE13','SHARE52','ROW52','SEASON','LEARN','STOCK'];
  const scores = {wis:'Forecast loss including uncertainty (WIS)',mae:'Average absolute error (MAE)',scaled:'Market-scale-adjusted WIS'};
  const scoreShort = {wis:'WIS',mae:'MAE',scaled:'Scaled WIS'};
  const intervals = {tcn:{MNUM:[9.52,17.14],SHARE52:[6.92,14.65]},linear_quantile:{MNUM:[4.50,9.01],SHARE52:[4.39,8.63]},catboost:{MNUM:[-3.58,5.41],SHARE52:[-.18,10.76]}};
  const vintages = {first:'First-printed sales and inspections',dated:'Dated releases with revised records'};
  const weights = {tv:'Equal grain–origin weights',tvWeighted:'Realized tonnage weights'};
  const row = (arm,method=s.researchModel,grain=s.researchGrain,year=s.researchYear) => D.research.find(r=>r.model===method && r.grain===grain && r.period===year && r.arm===arm);
  const pairAllocation = (grain=s.researchGrain,method=s.allocModel) => ['MNUM','STOCK'].map(arm=>D.allocation.find(r=>r.model===method && r.grain===grain && r.arm===arm));
  const cropPick = () => select('researchGrain','Commodity',opts(['all',...D.grains],crop));
  const yearPick = () => select('researchYear','Evaluation period',opts(D.periods,yname));
  const modelPick = () => select('researchModel','Forecast procedure',opts(D.models,model));
  const scorePick = () => select('score','Measure',[['wis','WIS · forecast loss'],['mae','MAE · median error'],['scaled','Scale-adjusted WIS']]);
  const benchmarkPick = (id='benchmark') => select(id,'Compare reported balances with',opts(['MNUM','SHARE52'],k=>arms[k]));
  const weightPick = () => select('allocationWeight','Share-distance weighting',Object.entries(weights));
  const allocPick = () => select('allocModel','Allocation procedure',opts(['tcn','shallow'],model));
  const thresholdPick = () => select('threshold','Maximum change in total',opts(['5','10','15'],x=>'±'+x+'%'));
  const vintagePick = () => select('vintage','Publication vintage',Object.entries(vintages));
  const vScorePick = () => select('vScore','Replay measure',[['wis','Raw WIS (MT)'],['scaled','Scale-adjusted WIS']]);
  const fscore = (n,id) => id==='scaled'?fmt(n,3):unit(n,' MT');
  const scope = (...parts) => '<p class="research-scope">'+parts.map(escape).join(' · ')+'</p>';
  const panel = (title,html) => '<section class="panel"><h3>'+title+'</h3>'+html+'</section>';
  const details = (title,html) => '<details class="research-detail"><summary>'+title+'</summary><div>'+html+'</div></details>';
  const takeaway = (t) => '<div class="research-takeaway"><h3>Key takeaway</h3><p>'+t+'</p></div>';
  const terms = (...keys) => '<div class="research-terms">'+keys.map(k=>A.term(k)).join('')+'</div>';
  const question = (title,why) => '<header class="research-question"><h2 class="question">'+title+'</h2><p>'+why+'</p></header>';
  const href = (path,params={}) => {const q=new URLSearchParams(params).toString();return '#'+path+(q?'?'+q:'');};
  const link = (path,params,label) => '<a class="text-link" href="'+escape(href(path,params))+'">'+escape(label)+'</a>';
  const related = (...links) => '<nav class="research-related" aria-label="Related evidence and policy"><h3>Related evidence</h3>'+links.join('')+'</nav>';
  const studyParams = () => ({grain:s.researchGrain,period:s.researchYear,model:s.researchModel});
  const selParams = (tab) => {
    switch(tab){
      case 'geography': return {grain:s.researchGrain,threshold:s.threshold};
      case 'allocation': return {grain:s.researchGrain,allocModel:s.allocModel,allocationWeight:s.allocationWeight};
      case 'validation': return {grain:s.researchGrain,model:s.researchModel,vintage:s.vintage,vScore:s.vScore};
      case 'information': return {...studyParams(),benchmark:s.benchmark,score:s.score,subScore:s.subScore};
      default: return {...studyParams(),score:s.score};
    }
  };
  // A market map requires one grain. Make the change of scope visible in the link.
  function marketLink(metric,period=s.researchYear){
    const grain=s.researchGrain==='all'?s.grain:s.researchGrain;
    return link('markets',{grain,period,model:s.researchModel,metric,iso:s.iso},crop(grain)+' markets · '+({value:'national vs reported WIS',predictability:'forecast uncertainty',allocation:'signed allocation errors'})[metric]);
  }
  function gainText(p,d=2,noun='forecast loss'){
    if(p.status==='zero-baseline')return 'Relative change is undefined because the benchmark loss is zero';
    if(p.status==='unavailable'||p.status==='invalid-score')return 'The comparison is unavailable for this selection';
    if(p.status==='unchanged')return 'no change in '+noun;
    const v=Math.abs(p.relative),pct=v>0 && v<.5*10**-d?'less than '+fmt(10**-d,d)+'%':fmt(v,d)+'%';
    return pct+(p.status==='improved'?' lower ':' higher ')+noun;
  }
  function intervalNote(method,arm,grain,year,score){
    const ci=grain==='all'&&year==='all'&&score==='wis'?intervals[method]?.[arm]:null;
    if(!ci)return 'Descriptive comparison. No separate confidence interval is reported here for this selection.';
    return 'The simultaneous 95% interval for the relative WIS reduction is '+fmt(ci[0],2)+'% to '+fmt(ci[1],2)+'%.'+(ci[0]<=0&&ci[1]>=0?' The interval includes zero, so the direction of the difference is statistically inconclusive.':'');
  }
  function scatter(){
    const cutoff=Number(s.threshold),rows=D.stability.filter(r=>s.researchGrain==='all'||r.grain===s.researchGrain);
    const min=Math.min(-100,...rows.map(r=>r.change)),max=Math.max(100,...rows.map(r=>r.change));
    const X=x=>62+(x-min)*442/(max-min),Y=y=>171-y*1.54;
    return '<svg class="scatter" viewBox="0 0 524 235" role="img" aria-label="Signed change in total inspections against distance between destination shares. The shaded band marks ±'+cutoff+' percent."><title>Inspected volume and buyer mix</title><rect x="'+X(-cutoff)+'" y="17" width="'+(X(cutoff)-X(-cutoff))+'" height="154" fill="var(--research-tint)"/>'+
      [0,25,50,75,100].map(n=>'<path d="M62 '+Y(n)+'H504" stroke="var(--line)"/><text x="56" y="'+(Y(n)+4)+'" text-anchor="end">'+n+'%</text>').join('')+
      [-100,-50,0,50,100].map(n=>'<text x="'+X(n)+'" y="197" text-anchor="middle">'+n+'%</text>').join('')+
      rows.map(r=>{const inside=Math.abs(r.change)<=cutoff;return '<circle cx="'+X(r.change)+'" cy="'+Y(r.tv)+'" r="'+(inside?3.7:2.4)+'" fill="'+(inside?'var(--teal)':'var(--muted)')+'" opacity="'+(inside ? .95 : .58)+'"/>';}).join('')+
      '<text x="279" y="228" text-anchor="middle">Change in total inspections (midpoint basis)</text></svg>';
  }
  function geography(){
    const g=G.stable(+s.threshold,s.researchGrain),rows=D.grains.map(k=>[crop(k),G.stable(+s.threshold,k).tv]);
    return question('How much can the mix of export destinations change while the total stays stable?','Two four-week periods can have similar total inspections and very different buyers. Compare the size of those changes.')+
      controls(cropPick(),thresholdPick())+scope('Descriptive analysis',crop(s.researchGrain),'2021–2025','Total change within ±'+s.threshold+'%')+
      '<div class="stats">'+card('Change in destination mix',unit(g.tv,'%',1),'Median distance between the two sets of shares')+card('Change in total inspections',unit(g.change,'%',1),'Median absolute change in tonnage')+card('Qualifying comparisons',fmt(g.n)+' <small>/ '+fmt(g.total)+'</small>','Adjacent pairs of four-week windows')+'</div>'+
      '<div class="charts">'+panel('Can the mix change when totals are close?','<p>Vertical axis · Distance between destination shares</p>'+scatter()+A.note('Each point is a pair of adjacent, nonoverlapping four-week windows for one grain. The shaded band contains the pairs meeting your threshold.'))+panel('How do the grains compare at ±'+s.threshold+'%?',bars(rows,v=>unit(v,'%',1),'Median destination-share distance by grain')+A.note('Each bar uses its own grain’s qualifying comparisons at the selected threshold. The scatterplot follows your commodity selection.'))+'</div>'+
      takeaway(g.n?'Among '+fmt(g.n)+' comparisons where total inspections changed by at most '+s.threshold+'%, the median distance between buyer mixes was '+unit(g.tv,'%',1)+'. It describes a change in shares. The records do not follow individual cargoes.':'No pair of windows met this condition. The two medians are unavailable.')+
      terms('tv')+details('Technical details','<p>Figure 1 compares the fixed list of destinations for each grain, including Other. The horizontal coordinate is 100 × (later total − earlier total) / mean of the two totals. The vertical coordinate is 100 × half the sum of absolute changes in destination shares. A distance of zero means identical shares. The study advances four weeks at a time and keeps only contiguous pairs.</p>')+
      related(link('trade',{grain:s.researchGrain==='all'?s.grain:s.researchGrain},'Trade Overview'),link('research/allocation',selParams('allocation'),'Forecasting the buyer mix'),link('policy',{topic:'geography',...selParams('geography')},'Brief · Trade diversification'));
  }
  function predictability(){
    const ordered=D.models.map(m=>row('STOCK',m)).filter(r=>valid(r?.[s.score])).sort((a,b)=>a[s.score]-b[s.score]);
    const selected=row('STOCK'),best=ordered[0];
    const annual=D.periods.filter(p=>p!=='all').map(p=>[p,row('STOCK',s.researchModel,s.researchGrain,p)?.[s.score]]);
    return question('How accurately can we anticipate future grain inspections?','All three procedures see the same reported sales balances. Their scores tell us how well each forecast the next four weeks of inspections. Lower scores indicate better forecasts.')+
      controls(cropPick(),yearPick(),modelPick(),scorePick())+scope('Historical forecast evaluation',crop(s.researchGrain),yname(s.researchYear),model(s.researchModel),fmt(selected?.cases)+' matched cases')+
      '<div class="charts">'+panel('Which procedure had the lowest loss?',bars(ordered.map(r=>[model(r.model),r[s.score],r.model===s.researchModel?'highlight':'']),v=>fscore(v,s.score),scores[s.score]+' for original models with reported balances')+A.note(scoreShort[s.score]+' · '+yname(s.researchYear)+' · '+crop(s.researchGrain)+'. The selected procedure is highlighted.'))+panel('How did the selected procedure perform over time?',line(annual,s.score==='scaled'?x=>fmt(x,2):compact,scoreShort[s.score]+' by evaluation year')+A.note(model(s.researchModel)+' · '+crop(s.researchGrain)+' · '+scoreShort[s.score]+(s.score==='scaled'?' (unitless).':' (MT per case).')+' This series shows all five years for context.')+details('Read annual values',table(['Target year',scoreShort[s.score]],annual.map(([p,v])=>[p,fscore(v,s.score)]))))+'</div>'+
      takeaway(best?model(best.model)+' had the lowest '+scoreShort[s.score]+' of the three procedures for '+crop(s.researchGrain).toLowerCase()+' in '+yname(s.researchYear)+' ('+fscore(best[s.score],s.score)+'). '+(selected?.model!==best.model?'The selected '+model(s.researchModel)+' scored '+fscore(selected?.[s.score],s.score)+'.':'All three received the same destination information.'):'Scores are unavailable for this selection.')+
      terms('wis','mae','scaled','intervalWidth','coverage')+details('Technical details and companion model checks','<p>Raw WIS reflects the level of tonnage at stake. Scaled WIS divides each case’s loss by its training-period target scale before averaging, so errors at smaller markets can carry more weight. MAE evaluates the forecast median. Interval width describes uncertainty, while coverage counts outcomes inside the interval. A narrow interval can miss many outcomes.</p><h4>Separate benchmark specifications</h4>'+table(['Reported-book specification','Pooled WIS (MT per case)'],[['Original additive quantiles','23,479'],['Smoothed additive quantiles','22,449'],['Boosted trees with revised stopping','21,075'],['Summary network (MLP)','17,503'],['Temporal network','16,581']],'Fixed all-grain sample, 2021–2025. Tables 2–3, Figure 3 and model diagnostics.')+'<h4>Where did the forecast median miss?</h4>'+table(['Mean shortfall across all cases','Fixed 52-week share','Reported book'],[['Corn','32,872 MT','27,688 MT'],['Soybeans','26,882 MT','26,845 MT'],['Wheat','10,402 MT','9,294 MT']],'Fixed TCN example from Table 6, 2021–2025.')+'<p>For soybeans, mean overprediction fell from 13,096 to 12,059 MT. The 1,074 MT net reduction in soybean MAE has a simultaneous 95% interval from −1,435 to 3,583 MT. Improvements vary by grain and procedure.</p>')+
      related(marketLink('predictability'),link('research/information',selParams('information'),'What reported balances add'),link('research/validation',selParams('validation'),'Check later releases'));
  }
  function information(){
    const a=row(s.benchmark),b=row('STOCK'),key=s.score,p=A.pairedGain(a?.[key],b?.[key]);
    const comparison=[s.researchModel,s.researchModel==='tcn'?'linear_quantile':'tcn'];
    const sample=D.substitutes.filter(r=>r.grain===s.researchGrain && r.period===s.researchYear);
    const score=scoreShort[key],ci=intervalNote(s.researchModel,s.benchmark,s.researchGrain,s.researchYear,key);
    const phrase=gainText(p,2,score);
    return question('What does knowing the destination add to a national sales report?','A national balance tells us how much grain has been sold and is still outstanding. Past inspection shares can estimate which buyers might hold those orders. Reported destination balances tell us how much was actually booked for each buyer.')+
      controls(cropPick(),yearPick(),modelPick(),benchmarkPick(),scorePick())+scope('Matched forecast comparison',crop(s.researchGrain),yname(s.researchYear),model(s.researchModel),fmt(b?.cases)+' cases')+
      '<div class="stats">'+card('Benchmark '+score,fscore(a?.[key],key),arms[s.benchmark])+card('Reported '+score,fscore(b?.[key],key),'Actual destination and national balances')+card('Relative loss reduction',sign(p.relative,2,'%'),valid(p.absolute)?'Benchmark minus reported · '+sign(p.absolute,key==='scaled'?3:0,key==='scaled'?'':' MT'):'Paired loss unavailable')+'</div>'+
      takeaway('For '+crop(s.researchGrain).toLowerCase()+' in '+yname(s.researchYear)+', the '+model(s.researchModel)+' with reported balances had '+phrase+' compared with '+arms[s.benchmark].toLowerCase()+'. '+ci)+
      panel('What changes with the information? What changes with the model?',table(['Forecast procedure',arms[s.benchmark],'Reported destination balances'],comparison.map(m=>[model(m),fscore(row(s.benchmark,m)?.[key],key),fscore(row('STOCK',m)?.[key],key)]),score+' · '+crop(s.researchGrain)+' · '+yname(s.researchYear))+A.note('Read across a row to change the information given to one model. Read down a column to change the model while holding its information fixed. Lower scores are better.'))+
      '<section id="substitutes" class="panel separate-spec"><h3>Can inspection history stand in for reported sales?</h3><p><strong>Separate smooth additive quantile specification.</strong> Each input below was fitted with the same additive procedure. The chart uses your grain and period.</p>'+group('subScore',[['wis','WIS'],['mae','MAE']],'Measure for the separate substitute comparison')+bars(substitutes.map(arm=>[arms[arm],sample.find(r=>r.arm===arm)?.[s.subScore],arm==='STOCK'?'highlight':'']),v=>fscore(v,s.subScore),'Table 3 substitute comparisons')+A.note('Table 3 · '+crop(s.researchGrain)+' · '+yname(s.researchYear)+' · '+scoreShort[s.subScore]+' in MT per case. The learned substitute combines 13-week, 52-week and seasonal inspection shares with fitted weights. Other ways of reconstructing balances remain possible.')+'</section>'+
      terms('gain','substitute',key)+details('Technical details','<p>Table 2 and Appendix H compare the original procedures. MNUM supplies the nationwide balance. SHARE52 applies a destination’s trailing 52-week inspection share at the forecast origin to each week’s national book. STOCK adds the actual destination balance. All three retain inspection history, export flows from the sales system, report-availability indicators, calendar and identifiers. Procedures are fitted separately on matched cases.</p><p>Relative loss reduction equals 100 × (benchmark − reported) / benchmark. The original WIS intervals use a simultaneous family of 27 comparisons with eight-week calendar blocks. Figure 3 compares information gains in median MAE across models. The sequence-minus-additive difference of 669 MT has an interval from −564 to 1,903 MT. The study does not establish that one procedure gains more from disclosure.</p>')+
      related(marketLink('value'),link('policy',{topic:'disclosure',...studyParams(),benchmark:s.benchmark},'Brief · Public reporting'),link('policy',{topic:'substitutes',grain:s.researchGrain,period:s.researchYear},'Brief · Historical substitutes'));
  }
  function stacked(rows){
    const max=Math.max(...rows.filter(Boolean).map(r=>r.mae),1);
    return rows.filter(Boolean).map(r=>'<div class="research-stack"><p><span>'+arms[r.arm]+'</span><strong>'+unit(r.mae,' MT')+'</strong></p><div aria-hidden="true"><i style="width:'+100*r.floor/max+'%"></i><b style="width:'+100*r.offset/max+'%"></b></div></div>').join('')+'<div class="stack-key"><span>Common total error</span><span>Offsetting destination error</span></div>';
  }
  function allocation(){
    const [a,b]=pairAllocation(),key=s.allocationWeight,m=A.pairedGain(a?.mae,b?.mae),o=A.pairedGain(a?.offset,b?.offset),diff=valid(a?.[key])&&valid(b?.[key])?a[key]-b[key]:null;
    const w=weights[key];
    return question('Can we better predict where grain will go, even with the same forecast total?','Both forecasts distribute exactly the same predicted grain total across buyers. Any difference in average tonnage error comes from how the forecast is divided among destinations.')+
      controls(cropPick(),allocPick(),weightPick())+scope('Common-total experiment',crop(s.researchGrain),model(s.allocModel),'Pooled across evaluated destinations, 2021–2025')+
      '<div class="stats">'+card('Destination MAE reduction',unit(m.relative,'%',2),'Average absolute error of allocated tonnage')+card('Offsetting error reduction',unit(o.relative,'%',1),'Opposing errors across buyers')+card('Common total error',unit(b?.floor,' MT'),'Per destination and forecast origin')+'</div><div class="charts">'+panel('How much error comes from the buyer mix?',stacked([a,b])+A.note('Table 4 and Figure 4 · Both bars contain the same error from forecasting the grain total. Their full lengths show mean absolute allocation error.'))+panel('How close are the predicted buyer shares?',bars([['National balances',a?.[key]],['Reported destinations',b?.[key],'highlight']],v=>unit(v,'%',2),'Distance between allocated and observed destination shares')+A.note(w+' · '+(key==='tv'?'Each grain and forecast date counts once.':'Busier grain–dates carry more weight.')+' Smaller distances represent closer shares.'))+'</div>'+
      takeaway('Reported balances gave the '+model(s.allocModel)+' '+gainText(m,2,'destination MAE')+' and '+gainText(o,1,'offsetting error')+' for '+crop(s.researchGrain).toLowerCase()+'. Under '+w.toLowerCase()+', share distance changed from '+unit(a?.[key],'%',2)+' to '+unit(b?.[key],'%',2)+', '+(valid(diff)?'a '+fmt(Math.abs(diff),2)+' percentage point '+(diff<0?'increase':'reduction'):'an unavailable difference')+'.')+
      terms('offset','tv')+details('Technical details and exact components',table(['Error per destination and origin','National balances','Reported balances'],[['Common total error',unit(a?.floor,' MT'),unit(b?.floor,' MT')],['Offsetting destination errors',unit(a?.offset,' MT'),unit(b?.offset,' MT')],['Destination MAE',unit(a?.mae,' MT'),unit(b?.mae,' MT')],['Share distance, equal weights',unit(a?.tv,'%',2),unit(b?.tv,'%',2)],['Share distance, tonnage weights',unit(a?.tvWeighted,'%',2),unit(b?.tvWeighted,'%',2)]])+'<p>Figure 4 divides the absolute error in the common ridge total and the offsetting errors by the number of destinations. The second component is twice the smaller of summed shortfalls and surpluses. Table 5’s total variation uses all destination shares. Its weighting choice applies only to this share comparison. Grain differences are descriptive. The calculations measure forecast errors and do not identify cargo movements or cost savings.</p>')+
      related(marketLink('allocation','all'),link('policy',{topic:'allocation',...selParams('allocation')},'Brief · Geographic allocation'))+A.note('The map shows the temporal network’s average signed error in individual markets. Positive and negative errors can cancel there.');
  }
  function validation(){
    const rows=D.vintages.filter(r=>r.vintage===s.vintage),v=(arm,key)=>rows.find(r=>r.arm===arm)?.[key],k=s.vScore;
    const raw=A.pairedGain(v('SHARE52','wis'),v('STOCK','wis'));
    const annual=D.periods.filter(p=>p!=='all').map(p=>{const a=row('SHARE52',s.researchModel,s.researchGrain,p),b=row('STOCK',s.researchModel,s.researchGrain,p);return [p,fscore(a?.wis,'wis'),fscore(b?.wis,'wis'),sign(A.pairedGain(a?.wis,b?.wis).relative,2,'%')];});
    return question('How well do the findings hold up under different evaluation conditions?','The main study evaluates 2021–2025. Three later October 2026 releases allow a short retrospective replay with models frozen before those outcomes occurred.')+
      '<p class="research-callout"><strong>Later retrospective check</strong> — October 2026, 3 releases, 2 overlapping target windows</p>'+
      controls(vintagePick(),vScorePick())+scope('Frozen temporal network',vintages[s.vintage],'139 grain–destination series per release','417 forecast cases')+
      panel('Which input had the lowest loss in the replay?',bars(['MNUM','SHARE52','ROW52','STOCK'].map(arm=>[arms[arm],v(arm,k),arm==='STOCK'?'highlight':'']),n=>fscore(n,k),'Forecast losses in the selected vintage')+A.note('Table 7 · '+scoreShort[k]+(k==='wis'?' in MT per case.':' in training-scale units.')+' Lower is better.'))+
      takeaway(k==='wis'?'With '+vintages[s.vintage].toLowerCase()+', reported balances gave '+gainText(raw,2,'raw WIS')+' than the fixed 52-week share ('+fscore(v('STOCK',k),k)+' versus '+fscore(v('SHARE52',k),k)+'). These three dates share much of the same outcome period.':'With '+vintages[s.vintage].toLowerCase()+', reported balances had higher scaled forecast loss ('+fscore(v('STOCK',k),k)+') than national balances ('+fscore(v('MNUM',k),k)+'). Adjusting for market scale changes the ranking seen with raw WIS.')+
      terms('vintage','scaled')+details('Technical details and target dates','<p>The September 29 manuscript freeze preceded the outcomes. The later evaluation protocol was locked November 26, when the October issues were already public. October 8 forecasts October 9–November 5. A holiday moved the next release to Friday, October 16. It shares the October 23–November 19 target with the October 22 release. The two distinct four-week windows share two weeks. The 417 cases supply only three time observations, too few for a time-series confidence interval.</p><p>Table 7 and Appendix B use the actual issue dates for both replays. First prints restore extension-period sales inputs, available records and inspection outcomes. Historical model training and parts of the lagged input history still use revised records.</p>')+
      details('Historical checks, forecast horizons and calibration','<h4>Does a gain persist in each historical year?</h4><p>The table compares the fixed 52-week share with reported balances on the five earlier test years. Its filters apply only to this comparison.</p>'+controls(cropPick(),modelPick())+table(['Year','Fixed-share WIS','Reported WIS','WIS reduction'],annual,crop(s.researchGrain)+' · '+model(s.researchModel)+' · positive reductions favor reported balances.')+'<p>Pooled TCN WIS improved in every historical year, although soybean WIS and MAE worsened in 2021 and 2022 against this proxy. Both pooled WIS intervals for the original boosted trees include zero.</p><h4>What happens further ahead?</h4><p>In a separate experiment covering 258 regional grain–destination series and 221 shared dates, a broader comparison adding both national and destination balances reduced WIS by 11.62% for weeks 1–4 and 9.50% for weeks 5–8. Figure 5 reports a different outcome and information comparison from the 139-series study.</p><h4>What can change with the version or model?</h4><p>In 19 archived inspection bulletins sampled quarterly in 2021–2025, 183 of 4,221 printed inspection cells differed from the revised extract. Revised stopping also changed the original boosted trees’ forecast coverage in 2024. The archived calibration diagnostic records a change from 64.2% to 86.2% for the 90% interval. Appendix H labels that example 80%. The market coverage indicator uses its own 10th and 90th percentile endpoints.</p>')+
      related(link('about',{section:'data-revisions'},'About · Data revisions'),link('policy',{topic:'validation',vintage:s.vintage,vScore:s.vScore},'Brief · Publication timing'));
  }
  function research(){
    const content={geography,predictability,information,allocation,validation};
    return A.lead('Evidence from the working paper','Research <em>Explorer</em>','Choose a question to examine the historical forecasts, their benchmarks and the limits of each comparison.')+
      '<nav class="research-tabs" aria-label="Research topics">'+Object.entries(tabs).map(([id,label])=>'<a href="'+escape(href('research/'+id,selParams(id)))+'"'+(s.tab===id?' aria-current="page"':'')+'>'+label+'</a>').join('')+'</nav><article class="research-body">'+content[s.tab]()+'</article>';
  }
  Object.assign(A,{research,tabs,researchTools:{arms,substitutes,vintages,weights,row,pairAllocation,cropPick,yearPick,modelPick,benchmarkPick,weightPick,allocPick,thresholdPick,vintagePick,vScorePick,scope,panel,details,href,link,stacked,gainText,intervalNote,fscore}});
})();
