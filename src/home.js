'use strict';
(() => {
  const A = Atlas;
  const {D, G, fmt, crop} = A;
  const findingsRoutes = {
    geography:'#research/geography?grain=all&threshold=10',
    information:'#research/information?grain=all&period=all&model=tcn&benchmark=MNUM&score=wis',
    allocation:'#research/allocation?grain=all&allocModel=tcn&allocationWeight=tv'
  };
  const editions = {
    field: ['Which markets are behind the total?', 'A national export total can look steady while the buyers change. Can knowing each buyer’s outstanding sales help us anticipate the next four weeks of U.S. grain inspections?'],
    reader: ['When the total stays the same, what changes?', 'Two periods can tell the same story in tons and a different story in destinations. This study follows grain from the public sales book to the next four weeks of U.S. export inspections.'],
    desk: ['What can a national total tell us about its buyers?', 'An outlook may get the total right and still miss which markets will receive the grain. We ask what reported sales by destination add to the next four weeks of U.S. grain inspection forecasts.']
  };
  const questions = [
    ['geography','Can stable export volumes conceal changing markets?','Figure 1'],
    ['predictability','How predictable are grain inspections?','Tables 2 and 6 · Figure 3'],
    ['information','What do reported sales reveal beyond past trade?','Tables 2 and 3'],
    ['allocation','Can we better predict where grain will go?','Tables 4 and 5 · Figure 4'],
    ['validation','How reliable are the results in later releases?','Table 7']
  ];

  function illustration(edition) {
    const alt='Both periods total 100 units. Market A falls from 50 to 20, B holds at 30, and C rises from 20 to 50. The letters denote fictional markets.';
    let graphic;
    if (edition==='field') {
      const bar=(period,values)=>'<div class="mix-period"><div class="mix-heading"><span>'+period+'</span><b>100 units</b></div><div class="mix-stack" aria-hidden="true">'+values.map((v,i)=>'<span class="mk-'+i+'" style="flex:'+v+'">'+String.fromCharCode(65+i)+'<b>'+v+'</b></span>').join('')+'</div></div>';
      graphic='<div class="mix-field">'+bar('Earlier period',[50,30,20])+bar('Later period',[20,30,50])+'</div>';
    } else if (edition==='reader') {
      graphic='<div class="ribbons"><div class="ribbon-head"><b>Earlier period</b><b>Later period</b></div><svg role="img" aria-label="'+alt+'" viewBox="0 0 440 180">'+
        '<path d="M4 6H45C155 6 270 6 395 6H436V38H395C270 38 155 86 45 86H4Z" fill="#275e68"/><path d="M4 90H45C155 90 270 42 395 42H436V90H395C270 90 155 138 45 138H4Z" fill="#ca9b60"/><path d="M4 142H45C155 142 270 94 395 94H436V174H395C270 174 155 174 45 174H4Z" fill="#a8c0bd"/>'+
        '<g font-family="system-ui,sans-serif" font-size="16" font-weight="650"><text x="13" y="38" fill="white">A 50</text><text x="427" y="29" text-anchor="end" fill="white">A 20</text><text x="13" y="120">B 30</text><text x="427" y="72" text-anchor="end">B 30</text><text x="13" y="164">C 20</text><text x="427" y="147" text-anchor="end">C 50</text></g></svg><div class="ribbon-head"><span>100 units</span><span>100 units</span></div></div>';
    } else {
      const row=(label,v1,v2,cl)=>'<tr><th scope="row">'+label+'</th><td>'+v1+'</td><td>'+v2+'</td><td><span class="delta '+cl+'">'+(v2>v1?'+':'')+(v2-v1)+'</span></td></tr>';
      graphic='<table class="example-table"><caption class="visually-hidden">Illustrative quantities by market, in units</caption><thead><tr><th scope="col">Buyer</th><th scope="col">Earlier</th><th scope="col">Later</th><th scope="col">Change</th></tr></thead><tbody>'+row('Market A',50,20,'loss')+row('Market B',30,30,'')+row('Market C',20,50,'add')+'</tbody><tfoot><tr><th scope="row">Total</th><td>100</td><td>100</td><td>0</td></tr></tfoot></table>';
    }
    return '<figure class="home-figure"><div class="plate-head"><span class="figure-mark" aria-hidden="true"></span>Destination mix</div><h2>Same total. Different buyers.</h2>'+graphic+(edition==='field'?'<span class="visually-hidden">'+alt+'</span>':'')+'<figcaption>Illustrative example — not observed data. A, B and C are fictional markets.</figcaption></figure>';
  }
  function hero(edition) {
    return '<section class="home-hero"><div class="hero-text"><p class="supra">Historical research</p><h1>'+editions[edition][0]+'</h1><p class="hero-dek">'+editions[edition][1]+'</p><p class="hero-grains">Corn, soybeans and wheat</p><p class="research-credit">Research by Sunghun Lim, Iowa State University</p><div class="hero-actions"><a class="primary-action" href="#research/geography">Explore the research</a><a class="secondary-action" href="#markets">Find a market</a></div></div>'+illustration(edition)+'</section>';
  }
  function problem() {
    const items=[
      ['#research/geography','A steady total can hide changing buyers.','Adding all markets together hides shifts in each destination’s share. Compare consecutive four-week periods to see how large these shifts can be.'],
      ['#research/information?section=substitutes','Past trade can miss a new buyer.','Historical inspections show where grain usually went. An outstanding sale can reveal a buyer before grain moves.'],
      ['#trade?section=reading-records','A sale comes before an inspection.','Sales can be canceled, reassigned or fulfilled later. Grain inspected for export provides a physical measure at a different stage of trade.']
    ];
    return '<section class="home-block problem"><div class="block-heading"><p class="supra">The problem</p><h2>Why is grain trade difficult to forecast?</h2></div><div class="problem-items">'+items.map(([href,title,desc])=>'<article><h3><a href="'+href+'">'+title+'</a></h3><p>'+desc+'</p></article>').join('')+'</div></section>';
  }
  function method() {
    return '<section class="home-block method"><div class="block-heading"><p class="supra">The approach</p><h2>Follow the information available before grain moves.</h2></div><ol class="method-steps"><li><b>Read the record</b><span>Start with 52 weeks of past inspections and reported export flows.</span></li><li><b>Change the sales detail</b><span>Give the model the national sales balance, then add the buyers’ reported balances.</span></li><li><b>Look four weeks ahead</b><span>Forecast a range for inspections in the next four complete weeks.</span></li><li><b>Check the outcome</b><span>Score each forecast against observed inspections for the same destination.</span></li></ol><div class="two-questions"><p><a href="#research/information">Does better information help?</a> Keep the forecasting procedure fixed and change the sales information.</p><p><a href="#research/predictability">Does the forecasting method matter?</a> Give the methods the same information and compare how they perform.</p></div><details class="home-details"><summary>Why test deep learning alongside simpler methods?</summary><p>A temporal convolutional network can learn relationships that vary across markets, seasons and time. We compare it with additive quantile regression and boosted trees. The network performs well in the pooled comparison. Simpler procedures can also gain from destination information. <a href="#about?section=research-design">Read the research design</a>.</p></details></section>';
  }
  function findings() {
    const stability=G.stable(10,'all');
    const comparison=(rows,col)=>{const by=arm=>rows.find(r=>r.model==='tcn'&&r.arm===arm&&r.grain==='all'&&(!r.period||r.period==='all'))[col];return 100*(by('MNUM')-by('STOCK'))/by('MNUM');};
    const items=[
      ['geography',fmt(stability.tv,1)+'%','change in the destination mix','Across '+stability.n+' four-week comparisons with totals within ±10%, the median absolute change in total volume was '+fmt(stability.change,1)+'%.','Figure 1'],
      ['information',fmt(comparison(D.research,'wis'),2)+'%','lower forecast loss','The same temporal network received reported balances by destination in addition to the national book. Weighted interval score across 33,499 cases, 2021–2025.','Table 2'],
      ['allocation',fmt(comparison(D.allocation,'offset'),1)+'%','lower offsetting errors','Both procedures allocated the same total. The reduction in overall destination absolute error was '+fmt(comparison(D.allocation,'mae'),2)+'%, using a different denominator.','Table 4 · Figure 4']
    ];
    return '<section class="home-block find-block"><div class="block-heading"><p class="supra">Empirical evidence</p><h2>What did the historical comparisons show?</h2></div><div class="finding-items">'+items.map(([key,value,title,copy,source])=>'<article><h3><strong>'+value+'</strong> '+title+'</h3><p>'+copy+'</p><a href="'+findingsRoutes[key]+'">Examine the comparison<span>'+source+'</span></a></article>').join('')+'</div></section>';
  }
  function questionList() {
    return '<section class="home-block question-block"><div class="block-heading"><p class="supra">Research questions</p><h2>Follow a question into the evidence.</h2></div><ul>'+questions.map(([tab,label,source])=>'<li><a href="#research/'+tab+'"><span>'+label+'</span><small>'+source+'</small></a></li>').join('')+'</ul></section>';
  }
  function marketStart() {
    return '<section class="home-block market-start"><div class="block-heading"><p class="supra">Market Explorer</p><h2>Start with your market.</h2><p>Choose a grain and look up a destination by name or code. Compare what the country buys with what the model can anticipate.</p></div><div class="start-tools">'+A.select('grain','Commodity',A.opts(D.grains,crop))+A.searchBox()+'</div></section>';
  }
  function policyStart() {
    return '<section class="home-brief"><div><p class="supra">Using the evidence</p><h2>Preparing a policy or market briefing?</h2></div><p>Open a question to find an application, a citation and the limits of the comparison.</p><a class="secondary-action" href="#policy">Explore policy questions</a></section>';
  }
  function scope() {
    return '<section class="home-scope"><div><p class="supra">About the study</p><h2>What do these records cover?</h2></div><div><p>The historical series span 2000–2025. The main forecast evaluation covers 2021–2025, with 241 weekly forecast dates and 33,499 cases. There are 70 named destinations across three grains, forming 136 named grain–destination pairs and three residual “Other” series. A short autumn 2026 check uses separately archived releases.</p><p>Public release of the GESI research database and replication materials is planned in conjunction with publication of the accompanying research article.</p><a href="#about">Study design, data and availability</a></div></section>';
  }
  A.home = () => {
    const edition=document.body.dataset.edition;
    // Each path retains the complete research journey; the first practical entry differs.
    const middle=edition==='desk'?findings()+policyStart()+marketStart()+questionList():edition==='reader'?findings()+questionList()+marketStart()+policyStart():findings()+marketStart()+questionList()+policyStart();
    return '<div class="home-content">'+hero(edition)+problem()+method()+middle+scope()+'</div>';
  };
})();
