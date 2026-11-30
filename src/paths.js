'use strict';
(() => {
  const A=Atlas;
  const steps=[
    ['trade','Understanding the trade records'],['research/geography','Changes in the mix of buyers'],
    ['research/predictability','How well forecasts perform'],['research/information','What buyer detail adds'],
    ['research/allocation','Dividing a fixed total'],['research/validation','Checking new releases'],
    ['markets','Examining an individual market'],['policy','Applying a finding'],['about','Research design and sources']
  ];
  const topics={geography:'geography',predictability:'procedure',information:'disclosure',allocation:'allocation',validation:'validation',trade:'geography',markets:'disclosure',about:'validation'};
  const topicLabels={geography:'Brief a change in export-market composition',procedure:'Brief a comparison of forecasting methods',disclosure:'Brief the value of destination reporting',allocation:'Brief the distribution of forecast errors',validation:'Brief the evidence from later data releases'};
  function endnote(route) {
    const s=A.s,ed=document.body.dataset.edition;
    if(ed==='reader') {
      const path=route==='research'?'research/'+s.tab:route;
      const index=steps.findIndex(([href])=>href===path);
      const targets=[['Previous',index===0?['home','The study question']:steps[index-1]],['Next',steps[index+1]]].filter(([,item])=>item);
      return '<nav class="path-note reading-nav" aria-label="Reading sequence"><p>Continue reading</p><div>'+targets.map(([label,[href,t]])=>'<a href="#'+href+'"><span>'+label+'</span>'+t+'</a>').join('')+'</div></nav>';
    }
    if(ed==='desk'&&route!=='policy'){
      const topic=topics[route==='research'?s.tab:route];
      return '<aside class="path-note task-note"><div><h2>Use this evidence in a briefing</h2><p>The policy brief identifies the comparison, its sample and the limits to quote alongside the result.</p></div><a href="#policy?topic='+topic+'">'+topicLabels[topic]+'</a></aside>';
    }
    if(ed==='field'&&route==='research'&&['information','predictability','allocation'].includes(s.tab)){
      const metric={information:'value',predictability:'predictability',allocation:'allocation'}[s.tab];
      return '<aside class="path-note field-path"><div><h2>Inspect an individual destination</h2><p>Open the corresponding map measure. Country summaries are descriptive; the research comparison above uses the selected grain or pooled sample.</p></div><a href="#markets?metric='+metric+'">Open the market comparison</a></aside>';
    }
    return '';
  }
  for(const route of ['trade','markets','research','policy','about']){
    const view=A[route];
    A[route]=()=>view()+endnote(route);
  }
})();
