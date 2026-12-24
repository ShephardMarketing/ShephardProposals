(function(){
  var root=document.documentElement;
  requestAnimationFrame(function(){setTimeout(function(){document.body.classList.add('loaded')},60)});
  var nav=document.querySelector('.nav'),bar=document.querySelector('.progress');
  function onScroll(){
    var y=window.scrollY,h=root.scrollHeight-window.innerHeight;
    if(nav)nav.classList.toggle('scrolled',y>20);
    if(bar)bar.style.width=(h>0?(y/h*100):0)+'%';
  }
  window.addEventListener('scroll',onScroll,{passive:true});onScroll();

  var reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function count(el){
    var target=parseFloat(el.dataset.count),dec=(el.dataset.count.split('.')[1]||'').length;
    var pre=el.dataset.prefix||'',suf=el.dataset.suffix||'';
    if(reduce){el.textContent=pre+target.toLocaleString('en-US',{minimumFractionDigits:dec,maximumFractionDigits:dec})+suf;return}
    var t0=null,dur=1600;
    function step(t){if(!t0)t0=t;var p=Math.min((t-t0)/dur,1),e=1-Math.pow(1-p,3);
      el.textContent=pre+(target*e).toLocaleString('en-US',{minimumFractionDigits:dec,maximumFractionDigits:dec})+suf;
      if(p<1)requestAnimationFrame(step)}
    requestAnimationFrame(step);
  }
  var io=new IntersectionObserver(function(entries){
    entries.forEach(function(en){
      if(!en.isIntersecting)return;
      en.target.classList.add('in');
      en.target.querySelectorAll('[data-count]').forEach(count);
      if(en.target.dataset.count)count(en.target);
      io.unobserve(en.target);
    });
  },{threshold:.18,rootMargin:'0px 0px -6% 0px'});
  document.querySelectorAll('.reveal,.stagger,.path,.phase').forEach(function(el){io.observe(el)});

  // active nav link
  var links=[].slice.call(document.querySelectorAll('.nav-links a'));
  var spy=new IntersectionObserver(function(entries){
    entries.forEach(function(en){if(en.isIntersecting){links.forEach(function(a){a.classList.toggle('active',a.getAttribute('href')==='#'+en.target.id)})}});
  },{rootMargin:'-45% 0px -50% 0px'});
  links.forEach(function(a){var s=document.querySelector(a.getAttribute('href'));if(s)spy.observe(s)});

  // hero parallax blobs
  if(!reduce){var blobs=document.querySelectorAll('.blob');window.addEventListener('scroll',function(){var y=window.scrollY;blobs.forEach(function(b,i){b.style.transform='translateY('+(y*(i?-.12:.18))+'px)'})},{passive:true})}

  // video sound toggle
  document.querySelectorAll('[data-sound]').forEach(function(btn){
    var v=document.getElementById(btn.dataset.sound);
    btn.addEventListener('click',function(){v.muted=!v.muted;if(!v.muted){v.currentTime=0;v.play()}btn.textContent=v.muted?'▶  Watch with sound':'❚❚  Mute'});
  });
})();

// ---- proposal response buttons and forms ----
(function(){
  var body=document.body,slug=body.dataset.slug,client=body.dataset.client,email=body.dataset.email;
  var choices=[].slice.call(document.querySelectorAll('.choice'));
  var panels=[].slice.call(document.querySelectorAll('.respond form.panel'));
  var done=document.getElementById('p-done');
  choices.forEach(function(c){
    c.addEventListener('click',function(){
      choices.forEach(function(x){x.classList.toggle('on',x===c)});
      panels.forEach(function(p){p.hidden=p.id!==c.dataset.panel});
      if(done)done.hidden=true;
      var p=document.getElementById(c.dataset.panel);
      setTimeout(function(){p.scrollIntoView({behavior:'smooth',block:'center'})},60);
    });
  });
  function collect(form){
    var data={};new FormData(form).forEach(function(v,k){if(data[k]){data[k]=[].concat(data[k],v)}else data[k]=v});
    return data;
  }
  function mailto(choice,data){
    var lines=['Proposal: '+client,'Response: '+choice,''];
    Object.keys(data).forEach(function(k){lines.push(k+': '+[].concat(data[k]).join(', '))});
    return 'mailto:'+email+'?subject='+encodeURIComponent(client+' proposal: '+choice)+'&body='+encodeURIComponent(lines.join('\n'));
  }
  panels.forEach(function(form){
    form.addEventListener('submit',function(e){
      e.preventDefault();
      var btn=form.querySelector('button[type=submit]'),choice=form.dataset.choice,data=collect(form);
      btn.disabled=true;btn.textContent='Sending...';
      fetch('/api/respond',{method:'POST',headers:{'content-type':'application/json'},credentials:'same-origin',
        body:JSON.stringify({slug:slug,choice:choice,fields:data,page:location.href})})
      .then(function(r){return r.json().catch(function(){return {}})})
      .then(function(res){
        if(!res.delivered){window.location.href=mailto(choice,data)}
        form.hidden=true;done.hidden=false;
        var t=document.getElementById('done-title'),x=document.getElementById('done-text');
        if(choice==="Let's do this"){t.textContent='Fantastic. Let’s get to work.';x.textContent='Kyle has your choice and will send the agreement and access checklist within one business day.'}
        else if(choice==="Let's review it together"){t.textContent='Perfect. Talk soon.';x.textContent='Kyle will reach out to lock in a time to walk through the proposal together.'}
        else{t.textContent='Thank you for the honest feedback.';x.textContent='Kyle will read every word. If you asked for a revised version, it will be on its way.'}
        if(form.dataset.doneTitle){t.textContent=form.dataset.doneTitle;x.textContent=form.dataset.doneText||''}
        if(!res.delivered)x.textContent+=' (Your email app opened with your response, just press send.)';
        done.scrollIntoView({behavior:'smooth',block:'center'});
      })
      .catch(function(){window.location.href=mailto(choice,data);btn.disabled=false;btn.textContent='Try again'});
    });
  });
})();

// ---- plan builder: choices -> total, commission example and response form ----
(function(){
  var root=document.querySelector('.builder');if(!root)return;
  var $=function(s){return root.querySelector(s)},money=function(n){return (n<0?'−':'')+'$'+Math.abs(n).toLocaleString('en-US',{maximumFractionDigits:2})};
  var setup=+root.dataset.setup,calc=$('.bcalc');
  function update(){
    var social=$('[name=b-social]'),ad=$('[name=b-ads]:checked'),term=$('[name=b-term]:checked'),lines=[];
    var fee=term?+term.dataset.setup:setup;
    // Social has a lower bundle price while a Meta ads option is selected.
    var cost=function(i){return i.dataset.bundle&& +ad.dataset.price?+i.dataset.bundle:+i.dataset.price};
    if(social.dataset.bundle){var bp=social.parentNode.querySelector('.bp');bp.querySelector('del').hidden=!+ad.dataset.price;bp.querySelector('.bpn').textContent=money(cost(social))}
    if(social.checked)lines.push(social);
    if(+ad.dataset.price)lines.push(ad);
    var total=lines.reduce(function(t,i){return t+cost(i)},0),rate=+ad.dataset.rate||0,any=lines.length>0;
    var label=function(i){return i.name==='b-ads'?'Meta ads, '+i.dataset.title:i.dataset.title};
    var price=function(i){return money(cost(i))+'/month'+(i.dataset.rate?' + '+i.dataset.rate+'% commission':'')};
    $('[data-b=total]').textContent=any?money(total):'Nothing yet';
    $('[data-b=per]').textContent=any?'per month'+(rate?' + '+rate+'% of commissionable revenue':''):'Pick at least one service to build a plan.';
    var ul=$('[data-b=lines]');ul.textContent='';
    lines.forEach(function(i){var li=document.createElement('li'),a=document.createElement('span'),b=document.createElement('b');a.textContent=label(i);b.textContent=price(i);li.append(a,b);ul.append(li)});
    $('[data-b=setup]').textContent=fee?money(fee):'Waived';
    calc.hidden=!rate;
    if(rate){
      var rev=Math.max(0,+$('[data-calc=rev]').value||0),spend=Math.max(0,+$('[data-calc=spend]').value||0),base=Math.max(0,rev-spend),com=base*rate/100;
      $('[data-calc=out]').textContent=money(rev)+' revenue − '+money(spend)+' ad spend = '+money(base)+' commissionable'+(rev<spend?' (never below zero)':'')+'. '+rate+'% is '+money(com)+', plus the '+money(+ad.dataset.price)+' retainer: '+money(com+ +ad.dataset.price)+' for the month.';
    }
    var text=any?lines.map(function(i){return label(i)+' ('+price(i)+')'}).join(' + ')+'. '+(term?term.value.replace(' months','-month')+' term. ':'')+(fee?money(fee)+' one-time setup.':'Setup fee waived.'):'No services selected yet';
    document.querySelectorAll('[data-b=summary]').forEach(function(e){e.textContent=text});
    document.querySelectorAll('[data-b=field]').forEach(function(e){e.value=text});
  }
  root.addEventListener('input',update);update();
})();
