(function(){
  var nav=document.getElementById('edunav'); if(!nav) return;
  var cur=nav.getAttribute('data-cur');
  try{var seen=JSON.parse(localStorage.getItem('edu-seen')||'{}');seen[cur]=1;localStorage.setItem('edu-seen',JSON.stringify(seen));if(cur!=='index.html')localStorage.setItem('edu-last',cur);
    nav.querySelectorAll('[data-file]').forEach(function(a){if(seen[a.getAttribute('data-file')]&&a.getAttribute('data-file')!==cur){var s=document.createElement('span');s.className='en-seen';s.textContent='read';a.appendChild(s);}});}catch(e){}
  // dropdowns
  var dds=nav.querySelectorAll('.en-dd');
  function closeAll(except){dds.forEach(function(d){if(d!==except){d.classList.remove('open');d.querySelector('.en-btn').setAttribute('aria-expanded','false');}});}
  dds.forEach(function(d){var b=d.querySelector('.en-btn');b.addEventListener('click',function(e){e.stopPropagation();var o=!d.classList.contains('open');closeAll(d);d.classList.toggle('open',o);b.setAttribute('aria-expanded',String(o));if(o){var c=d.querySelector('.en-cur')||d.querySelector('.en-panel a');if(c&&c.scrollIntoView)c.scrollIntoView({block:'nearest'});}});});
  document.addEventListener('click',function(e){if(!nav.contains(e.target))closeAll();});
  document.addEventListener('keydown',function(e){
    if(e.key==='Escape'){var o=nav.querySelector('.en-dd.open .en-btn');closeAll();if(o&&nav.contains(document.activeElement))o.focus();return;}
    // the real target, also inside a shadow root (the chat box), so typing or using arrows there never changes page
    var t=(e.composedPath&&e.composedPath()[0])||e.target,tag=(t&&t.tagName||'').toLowerCase();
    if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||tag==='input'||tag==='textarea'||tag==='select'||(t&&t.isContentEditable)||(t&&t.closest&&t.closest('[role=slider],[role=tablist],[role=radiogroup],[role=listbox],[role=textbox]')))return;
    var go=function(sel){var a=nav.querySelector(sel);if(a&&a.getAttribute('href')){location.href=a.getAttribute('href');}};
    // inside a story scene the arrows step the scene, not the course
    var pl=/^Arrow(Left|Right)$/.test(e.key)&&e.target.closest&&e.target.closest('.player');
    if(pl){
      if(e.shiftKey)return;
      e.preventDefault();
      var ds=[].slice.call(pl.querySelectorAll('.dots button')),i=ds.findIndex(function(d){return d.hasAttribute('aria-current')});
      if(e.key==='ArrowLeft'){if(i>0)ds[i-1].click()}
      else if(i<ds.length-1){var st=pl.querySelector('.stp');if(st)st.click()}
      return;
    }
    // arrows change lesson only when nothing is focused (the page body), never from a button, link, slider or field
    if(t!==document.body&&t!==document.documentElement)return;
    if(e.key==='ArrowRight'&&!e.shiftKey)go('.en-next');
    else if(e.key==='ArrowLeft'&&!e.shiftKey)go('.en-prev');
  });
  // on-this-page menu from h2 headings
  var toc=nav.querySelector('.en-toc-list');
  if(toc){
    var hs=[].slice.call(document.querySelectorAll('main h2, body > section h2, section h2, h2')).filter(function(h,i,a){return a.indexOf(h)===i&&!nav.contains(h)&&!h.closest('#edufoot')&&!h.closest('[class*=hk-]')&&h.offsetParent!==null;});
    if(!hs.length){nav.querySelector('.en-toc').style.display='none';}
    hs.forEach(function(h,i){if(!h.id){h.id='s-'+(i+1)+'-'+h.textContent.trim().toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40);}
      var a=document.createElement('a');a.href='#'+h.id;a.textContent=h.textContent.trim().replace(/\s+/g,' ').slice(0,70);a.addEventListener('click',function(){closeAll();});toc.appendChild(a);});
  }
  // scroll progress
  var bar=nav.querySelector('.en-prog i');
  function prog(){var d=document.documentElement,m=d.scrollHeight-d.clientHeight;bar.style.width=(m>0?Math.min(100,d.scrollTop/m*100):0)+'%';}
  window.addEventListener('scroll',prog,{passive:true});prog();
})();
