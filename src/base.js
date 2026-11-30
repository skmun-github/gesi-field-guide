'use strict';
const Atlas = (() => {
  const D = window.GESI_DATA;
  const G = window.GESI;
  const routes = {home:'Home',trade:'Trade Overview',markets:'Market Explorer',research:'Research Explorer',policy:'Policy Insights',about:'About'};
  const state = {route:'home',grain:'CORN',period:'all',model:'tcn',metric:'value',valueMode:'value',predictMode:'predictability',historyIso:'JPN',iso:'KOR',compare:'JPN',tab:'geography',threshold:'10',researchGrain:'all',researchYear:'all',researchModel:'tcn',score:'wis',benchmark:'MNUM',allocModel:'tcn',allocationWeight:'tv',subScore:'wis',vintage:'first',vScore:'wis',vBenchmark:'SHARE52',proxy:'LEARN',ratio:'1:1',policy:'disclosure',tradeMode:'volume'};
  const defaults = Object.freeze({...state});
  const glyphs = {
    globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4.1" ry="9"/><path d="M3.2 12h17.6M5 7.5h14M5 16.5h14"/>',
    value:'<path d="M3 17.5l5.5-6 4.1 3.4L21 5.7M15.2 5.7H21v5.7"/>',
    trade:'<path d="M4 18.5v-5M9.3 18.5v-9M14.7 18.5V5.2M20 18.5v-6.8"/>',
    predictability:'<path d="M2 13h4l3-7 5 13 3-9 2.2 3H22"/>',
    allocation:'<path d="M4 12h4c3.2 0 5-6 8-6h4m-4 12h4c-3 0-4.1 0-5.9-2.4M17.7 3.8 20 6l-2.3 2.3M17.7 15.8 20 18l-2.3 2.3"/>',
    cross:'<circle cx="12" cy="12" r="6"/><path d="M12 1v6m11 5h-6m-5 11v-6M1 12h6"/>',
    pin:'<path d="M19 10c0 5.3-7 11-7 11S5 15.3 5 10a7 7 0 1114 0Z"/><circle cx="12" cy="10" r="2.3"/>',
    book:'<path d="M3 5.5c3-.8 6-.4 9 1.5 3-1.9 6-2.3 9-1.5v13c-3-.8-6-.4-9 1.5-3-1.9-6-2.3-9-1.5zM12 7v13"/>',
    copy:'<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V4H4v13h4"/>',
    grid:'<rect x="3.5" y="3.5" width="17" height="17" rx="1"/><path d="M3.5 9h17M10 3.5v17"/>',
    stack:'<path d="m3 7 9-4.5L21 7l-9 4.5ZM3 12l9 4.5 9-4.5M3 17l9 4.5 9-4.5"/>'
  };
  const icon = (key,size=18) => '<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(glyphs[key]||'')+'</svg>';
  const escape = v => String(v??'').replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const valid = n => typeof n === 'number' && Number.isFinite(n);
  const fmt = (n,d=0) => valid(n)?n.toLocaleString('en-US',{maximumFractionDigits:d,minimumFractionDigits:d}):'—';
  const sign = (n,d=1,suffix='') => valid(n)?(n>0?'+':'')+fmt(n,d)+suffix:'—';
  const unit = (n,s,d=0) => valid(n)?fmt(n,d)+s:'—';
  const compact = n => !valid(n)?'—':Math.abs(n)>=1e6?fmt(n/1e6,2)+'m':Math.abs(n)>=1e3?fmt(n/1e3,1)+'k':fmt(n);
  const crop = id => ({CORN:'Corn',SOYBEANS:'Soybeans',WHEAT:'Wheat',all:'All grains'})[id]||id;
  const model = id => ({tcn:'Temporal network (TCN)',linear_quantile:'Additive quantiles',catboost:'CatBoost (original)',shallow:'Shallow network'})[id]||id;
  const yname = value => value==='all'?'2021–2025':String(value);
  const name = iso => D.names[iso] || iso;
  // The same glossary appears beside interactive results and in the methods reference.
  // Each entry supplies a display label, a plain-language definition and a technical reference.
  const glossary = {
    wis:['Weighted interval score (WIS)','Scores the forecast median and its prediction ranges. Wide ranges and misses outside them increase the loss. A lower score is better.','Metric tons per forecast case. The weighted interval score combines the median error with interval scores at three levels. Table 2.'],
    mae:['Mean absolute error (MAE)','The average absolute difference between the forecast median and observed inspections. A smaller error places the median closer to the observed volume.','Metric tons per case. For a common-total allocation, MAE scores the allocated point forecast. Tables 4 and 6.'],
    scaled:['Market-scale adjusted loss','Each forecast loss is divided by its training-period scale before losses are averaged. This lets analysts compare markets of different sizes. Lower is better.','Dimensionless score using the training-period target scale for each case. Table 7.'],
    gain:['Forecast-loss reduction','Subtract the loss with reported destination balances from the benchmark loss. A positive difference favors the reported balances. A negative difference favors the benchmark.','Absolute WIS gains use metric tons. Relative gain divides the difference by the benchmark. A zero benchmark leaves the percentage undefined. Table 2.'],
    stock:['Outstanding sales','The reported volume of grain sold for the applicable marketing year and still awaiting shipment. Some commitments may be canceled, reassigned, or fulfilled later.','Stock in metric tons. Period summaries average observed weekly balances. An unreported balance is missing. Table 1.'],
    netSales:['Net sales','New sales after cancellations and other report adjustments. Net sales can be negative when downward adjustments exceed new sales.','Flow in metric tons. USDA Foreign Agricultural Service export sales reports.'],
    inspections:['Export inspections','Grain inspected or weighed for export across the five U.S. reporting regions in this study. Customs exports and arrivals abroad measure other stages of trade.','Physical flow in metric tons. The forecast target sums four complete weeks of inspections. Figure 2.'],
    substitute:['Historical-share substitute','A portion of the national sales balance is assigned to a destination using its earlier inspection shares. This supplies an estimated balance for the forecast.','The tests include fixed, updating, seasonal and learned shares. Table 3.'],
    tv:['Destination-share distance (TV)','Measures how far apart two distributions of grain across destinations are. Zero means that all corresponding shares match.','Half the sum of absolute share differences, including Other. Expressed as a percentage. Figure 1 compares two observed periods. Table 5 compares forecasts with observations.'],
    offset:['Offsetting destination errors','Some destination forecasts are too high while others are too low. Their errors cancel in the national total.','Twice the smaller of summed overprediction and summed underprediction for a common total. Expressed in metric tons per destination and origin. Figure 4.'],
    bias:['Signed allocation error','Predicted volume minus inspected volume. A positive mean indicates overprediction and a negative mean indicates underprediction. Opposite errors can cancel over time.','Metric tons per destination and forecast origin, under the common-total TCN. Table 4 and Figure 4 describe the allocation design.'],
    intervalWidth:['80% prediction interval width','The distance between the 10th and 90th predicted percentiles. Width describes uncertainty. To judge performance, also check how often inspections fell inside the interval.','Average width in metric tons across the selected market’s evaluated cases.'],
    coverage:['Observed coverage','How often the observed outcome falls within the stated prediction interval, including both endpoints. A concentration of zero outcomes affects this comparison.','The market profile uses the 10th and 90th percentiles, with a nominal coverage of 80%. Expressed as a percentage of evaluated cases.'],
    gap:['Sales–flow gap','The current share of reported sales balances minus the share of inspections over the preceding 52 weeks. A positive gap means that a destination accounts for more of the sales book than of recent inspections.','Percentage points. Averaged over eligible forecast origins with both shares observed. Table 1.'],
    hhi:['Trade concentration (HHI)','Add the squared shares of inspected volume across all destinations, including Other. A larger index means that inspections are more concentrated in a few markets.','Unitless index. The annual series averages weekly indices.'],
    volatility:['Inspection-share volatility','The variability of a destination’s inspection share over rolling 13-week windows. A higher value denotes greater fluctuations in its share.','Average rolling standard deviation, in percentage points.'],
    vintage:['Data vintage','The version of the records available at a specified date. Later revisions can change sales or inspection figures from those first printed.','The short October 2026 check compares dated and first-printed records. Table 7.'],
    origin:['Forecast origin','The date at which a forecast is formed. Each origin covers the next four complete weeks under the study calendar. Adjacent weekly forecasts have overlapping targets.','241 weekly origins in the historical evaluation. Figure 2.'],
    other:['Other and Unknown','Other groups inspected grain going outside the fixed named markets for a commodity. Unknown is a separate category in sales reports.','Other has physical inspection and forecast outcomes. Its sales balance is unavailable. Table 1.']
  };
  function term(key){
    const entry=glossary[key];
    if(!entry)return '';
    return '<details class="term-help"><summary>'+escape(entry[0])+'</summary><p>'+escape(entry[1])+'</p></details>';
  }
  function glossaryList(keys=Object.keys(glossary)){
    return '<dl class="gloss">'+keys.filter(key=>Object.hasOwn(glossary,key)).map(key=>{
      const [title,plain,detail]=glossary[key];
      return '<dt>'+escape(title)+'</dt><dd>'+escape(plain)+' '+escape(detail)+'</dd>';
    }).join('')+'</dl>';
  }
  function pairedGain(baseline,full){
    if(!valid(baseline)||!valid(full))return {status:'unavailable',absolute:null,relative:null};
    if(baseline<0||full<0)return {status:'invalid-score',absolute:null,relative:null};
    const absolute=baseline-full;
    if(baseline===0)return {status:'zero-baseline',absolute,relative:null};
    const status=absolute>0?'improved':absolute<0?'worsened':'unchanged';
    return {status,absolute,relative:absolute/baseline*100};
  }
  const opts = (values,label) => values.map(v=>[v,label(v)]);
  const select = (key,title,options,value=state[key]) => '<label class="field"><span>'+escape(title)+'</span><select id="f-'+key+'" data-field="'+key+'">'+options.map(([v,t])=>'<option value="'+escape(v)+'"'+(String(value)===String(v)?' selected':'')+'>'+escape(t)+'</option>').join('')+'</select></label>';
  const controls = (...items) => '<div class="controls">'+items.join('')+'</div>';
  const group = (key,items,aria) => '<div class="seg" role="group" aria-label="'+escape(aria)+'">'+items.map(([v,t])=>'<button type="button" class="'+(String(state[key])===String(v)?'chosen':'')+'" data-set="'+key+'" data-value="'+escape(v)+'" aria-pressed="'+(String(state[key])===String(v))+'">'+escape(t)+'</button>').join('')+'</div>';
  const lead = (kicker,title,summary) => '<div class="lead"><div><div class="kicker"><i></i>'+escape(kicker)+'</div><h1>'+title+'</h1></div><p>'+summary+'</p></div>';
  const section = (title,aside='') => '<div class="sect-heading"><h2>'+title+'</h2>'+aside+'</div>';
  const note = (t) => '<p class="note">'+t+'</p>';
  const card = (label,value,sub='') => '<div class="stat"><div class="micro">'+label+'</div><strong>'+value+'</strong><p>'+sub+'</p></div>';
  const table = (cols,rows,caption='') => '<div class="table-wrap" tabindex="0" role="region" aria-label="'+escape(caption||cols.join(', '))+'"><table>'+(caption?'<caption>'+escape(caption)+'</caption>':'')+'<thead><tr>'+cols.map(c=>'<th scope="col">'+escape(c)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map((c,i)=>i?'<td>'+c+'</td>':'<th scope="row">'+c+'</th>').join('')+'</tr>').join('')+'</tbody></table></div>';
  function bars(rows,format=(v)=>fmt(v),caption=''){
    const max=Math.max(0,...rows.map(r=>valid(r[1])?Math.abs(r[1]):0))||1;
    return '<div class="bars" aria-label="'+escape(caption)+'">'+rows.map(([label,n,cls])=>'<div class="bar-row"><span>'+escape(label)+'</span><div class="bar-track"><i class="'+(cls||'')+'" style="width:'+(valid(n)?100*Math.abs(n)/max:0)+'%"></i></div><b>'+format(n)+'</b></div>').join('')+'</div>';
  }
  function line(points,format,caption){
    const values=points.filter(p=>valid(p[1]));
    if(!values.length)return note('No valid observations in this series.');
    const width=630,height=175,x0=60,x1=603,y0=16,y1=130;
    let max=Math.max(...values.map(p=>p[1]),0),min=Math.min(...values.map(p=>p[1]),0);
    if(max===min)max=min+1;
    const X=i=>x0+(x1-x0)*i/Math.max(1,points.length-1);
    const Y=v=>y1-(y1-y0)*(v-min)/(max-min);
    const grid=[0,.5,1].map(t=>{const y=y1-t*(y1-y0);return '<path d="M'+x0+' '+y+'H'+x1+'" stroke="var(--line)"/><text x="'+(x0-7)+'" y="'+(y+4)+'" text-anchor="end">'+escape(format(min+t*(max-min)))+'</text>';}).join('');
    let path='',pen=false;
    for(const [i,p] of points.entries()){if(!valid(p[1])){pen=false;continue;}path+=(pen?'L':'M')+X(i)+' '+Y(p[1])+' ';pen=true;}
    const dots=points.map(([x,y],i)=>valid(y)?'<circle cx="'+X(i)+'" cy="'+Y(y)+'" r="'+(points.length>15?2.4:4)+'" fill="var(--teal)"><title>'+escape(x)+': '+escape(format(y))+'</title></circle>':'').join('');
    const labels=points.map(([l],i)=>i===0||i===points.length-1||(points.length<=6)||(points.length>6&&i%Math.ceil(points.length/5)===0)?'<text x="'+X(i)+'" y="155" text-anchor="middle">'+escape(l)+'</text>':'').join('');
    return '<svg class="line-plot" viewBox="0 0 '+width+' '+height+'" role="img" aria-label="'+escape(caption)+'"><title>'+escape(caption)+'</title>'+grid+labels+'<path d="'+path+'" fill="none" stroke="var(--teal)" stroke-width="3"/>'+dots+'</svg>';
  }
  return {D,G,s:state,defaults,routes,glossary,term,glossaryList,pairedGain,icon,escape,valid,fmt,sign,unit,compact,crop,model,yname,name,opts,select,controls,group,lead,section,note,card,table,bars,line};
})();
