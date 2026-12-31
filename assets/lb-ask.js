/* "Ask about this page": the widget. Answers come from engine.js (LBAsk) and this page's own notes.
   Every word from the page or the learner goes in through textContent. Nothing here makes a network request. */
(function(){'use strict';
var D=document,W=window,E=D.documentElement,byId=function(i){return D.getElementById(i)};
var tpl=byId('lbq-css'),KB,CFG;
try{KB=JSON.parse(byId('lbq-kb').textContent);CFG=JSON.parse(byId('lbq-cfg').textContent)}catch(e){return}
if(!tpl||!KB||!W.LBAsk||byId('lbq-host'))return;
var HOME=KB.slug==='index',KEY='lbq:'+KB.slug,KEEP=30,SLUG=/^[a-z0-9][a-z0-9-]*$/i;
var calm=matchMedia('(prefers-reduced-motion:reduce)'),phone=matchMedia('(max-width:640px)');

/* ---------- small helpers ---------- */
function el(t,c,txt){var n=D.createElement(t);if(c)n.className=c;if(txt!=null)n.textContent=txt;return n}
function add(p){for(var i=1;i<arguments.length;i++)if(arguments[i])p.appendChild(arguments[i]);return p}
function btn(c,txt,fn){var b=el('button',c,txt);b.type='button';if(fn)b.addEventListener('click',fn);return b}
var IC={ask:'M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v10a1.5 1.5 0 0 1-1.5 1.5H11l-4.5 3.6V17h-1A1.5 1.5 0 0 1 4 15.5zM8 8.4h8',x:'M6 6l12 12M18 6L6 18',up:'M12 19V5.5M6 11l6-6 6 6',go:'M9 5.5l6.5 6.5L9 18.5',out:'M5 12h13.5M13 6l6 6-6 6',back:'M19 12H5.5M11 6l-6 6 6 6',
 page:'M7 3.8h7l4 4v12.4H7zM10 11.5h5M10 15h5',link:'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1'};
function icon(k,s,w){var N='http://www.w3.org/2000/svg',v=D.createElementNS(N,'svg');[['viewBox','0 0 24 24'],['width',s],['height',s],['fill','none'],['stroke','currentColor'],['stroke-width',w||2.2],['stroke-linecap','round'],['stroke-linejoin','round'],['aria-hidden','true']].forEach(function(a){v.setAttribute(a[0],a[1])});
 var p=D.createElementNS(N,'path');p.setAttribute('d',IC[k]);v.appendChild(p);
 if(k==='ask'){var q=D.createElementNS(N,'path');q.setAttribute('d','M8 12.4h5.5');q.setAttribute('stroke','#fbbf24');q.setAttribute('stroke-width','3');v.appendChild(q)}
 return v}
function stars(p,s){String(s||'').split('*').forEach(function(x,i,a){if(x)p.appendChild(i%2&&i<a.length-1?el('b','',x):D.createTextNode(x))});return p}
function list(x){return Array.isArray(x)?x:[]}
function plain(s){return String(s||'').replace(/\*/g,'')}

/* ---------- what we remember (per page; works without storage too) ---------- */
var mem={turns:[],state:null,mode:'page'};
try{var o=JSON.parse(W.localStorage.getItem(KEY)||'null');if(o&&o.v===2&&Array.isArray(o.turns)){mem.turns=o.turns.filter(function(t){return t&&typeof t.q==='string'&&t.a&&typeof t.a==='object'}).slice(-KEEP);mem.state=o.state||null;mem.mode=o.mode==='course'?'course':'page'}}catch(e){}
if(HOME)mem.mode='course';
function save(){mem.turns=mem.turns.slice(-KEEP);
 for(var n=mem.turns.length;;n=n>>1){try{
   if(!mem.turns.length&&mem.mode==='page')W.localStorage.removeItem(KEY);
   else W.localStorage.setItem(KEY,JSON.stringify({v:2,turns:n?mem.turns.slice(-n):[],state:mem.state,mode:mem.mode}));return}catch(e){if(!n)return}}}

/* ---------- engine, and the rest of the course when it's needed ---------- */
var engine=null,course=null,loading=null;
function eng(){if(!engine){engine=W.LBAsk.create({page:KB});if(course)engine.setCourse(course)}return engine}
function script(src){return new Promise(function(ok,no){
 var s=D.createElement('script');s.src=src;
 function fail(){clearTimeout(t);s.remove();no(new Error('missing'))}
 var t=setTimeout(fail,30000); /* a request that never answers must not leave the chat waiting */
 s.onload=function(){clearTimeout(t);s.remove();ok()};
 s.onerror=fail;
 D.head.appendChild(s)})}
/* the course index, then only the lessons a question needs */
function getCourse(){
 if(course)return Promise.resolve(course);
 return loading||(loading=script(CFG.course).then(function(){var c=W.LBAskCourse;if(!c||!c.pages)throw new Error('empty');course=c;eng().setCourse(c);return c}).catch(function(e){loading=null;throw e}))}
var pages={};
function getPage(slug){
 return pages[slug]||(pages[slug]=Promise.resolve().then(function(){
  var p=course.pages.filter(function(x){return x.slug===slug})[0];
  return script(CFG.course.replace(/[^\/]*$/,'ask-kb-'+slug+'.js?v='+p.h))}).then(function(){var k=(W.LBAskShards||{})[slug];if(!k||k.slug!==slug)throw new Error('empty');eng().addPage(k)}).catch(function(e){delete pages[slug];throw e}))}
function kbOf(slug){if(slug===KB.slug||!slug)return KB;return(W.LBAskShards||{})[slug]||null}

/* the section being read: the lowest one on the page that starts above the upper part of the window, else the first below it.
   Compares positions, because stories are filed last but sit near the top. Read when asked, never kept. */
function reading(){var at=null,best=0,line=W.innerHeight*.4;list(KB.secs).forEach(function(s){var n=s.id&&s.h&&D.getElementById(s.id);if(!n||!n.getClientRects().length)return;var t=n.getBoundingClientRect().top;if(!at||(t>line?t<best:best>line||(t<0?best<0&&t>=best:best<0||t<=best))){at=s;best=t}});return at}

/* ---------- frame ---------- */
var host=el('div');host.id='lbq-host';
var R=host.attachShadow({mode:'open'});R.appendChild(tpl.content.cloneNode(true));
var launch=btn('launch');launch.setAttribute('aria-haspopup','dialog');launch.setAttribute('aria-expanded','false');
var name=HOME?'Ask about the course':'Ask about this page';launch.setAttribute('aria-label',name);add(launch,icon('ask',30,2),el('i','',name));launch.lastChild.setAttribute('aria-hidden','true');
var back=btn('back');add(back,icon('back',18,2.4),el('span','','Back to the answer'));back.hidden=true;
var scrim=el('div','scrim');scrim.hidden=true;
var panel=el('section','panel');panel.hidden=true;panel.setAttribute('role','dialog');panel.setAttribute('aria-labelledby','t');panel.setAttribute('aria-describedby','v');
var hd=el('header','hd'),tt=el('div'),h2=el('h2','',name);h2.id='t';h2.tabIndex=-1;add(tt,h2,HOME?null:el('p','pt',KB.title||D.title));
var hb=el('div','hb'),clear=btn('ib','Clear'),shut=btn('ib');clear.setAttribute('aria-label','Clear this conversation');shut.setAttribute('aria-label','Close');add(shut,icon('x',20));add(hb,clear,shut);
var vow=el('p','vow','Answers come only from this course. No AI, nothing leaves this page.');vow.id='v';if(HOME)add(tt,vow);add(hd,tt,hb,HOME?null:vow);
var log=el('div','log');log.setAttribute('role','log');log.setAttribute('aria-label','Questions and answers');log.setAttribute('aria-live','off');log.tabIndex=0;
var ft=el('form','ft'),aboutEl=el('div','about'),mode=el('div','mode');mode.setAttribute('role','group');mode.setAttribute('aria-label','Where to look');
var mP=btn('','This page',function(){setMode('page')}),mC=btn('','Whole course',function(){setMode('course')});add(mode,mP,mC);if(HOME)mode.hidden=true;
var bx=el('div','bx'),box=el('textarea'),send=el('button','send off');box.rows=1;box.setAttribute('enterkeyhint','send');box.setAttribute('autocomplete','off');send.type='submit';send.setAttribute('aria-label','Ask');add(send,icon('up',20,2.6));add(bx,box,send);aboutEl.hidden=true;add(ft,aboutEl,mode,bx);
var skip=btn('skip','Skip to the question box',function(){box.focus()});
add(panel,hd,skip,log,ft);
var say=el('div','sr');say.setAttribute('role','status');
add(R,launch,back,scrim,panel,say);
function tell(s){say.textContent='';setTimeout(function(){say.textContent=s},40)}
/* the topic the engine is following, shown so "and its cost?" is predictable */
function aboutNow(){var s=mem.state&&typeof mem.state==='object'?mem.state.about:'';return typeof s==='string'&&s.trim()?s.trim().slice(0,80):''}
function showAbout(){var a=aboutNow();aboutEl.textContent='';aboutEl.hidden=!a;if(!a)return;
 var x=btn('ax','',function(){if(mem.state)delete mem.state.about;save();showAbout();tell('Forgot the topic');box.focus({preventScroll:true})});x.setAttribute('aria-label','Stop talking about '+a);add(x,icon('x',14,2.6));
 add(aboutEl,el('span','ab','Talking about: '),el('b','',a),x)}
function setMode(m){mem.mode=HOME?'course':m;mP.setAttribute('aria-pressed',String(mem.mode==='page'));mC.setAttribute('aria-pressed',String(mem.mode==='course'));
 var s=mem.mode==='page'?'Ask about this page':'Ask about the whole course';box.placeholder=s;box.setAttribute('aria-label',s);if(built)save()}

/* ---------- answers ---------- */
function refs(s){return s&&typeof s==='object'&&SLUG.test(s.slug||'')?s:null}
function idOf(s){return s.p||(s.sec?'sec.'+s.sec:'')}
function same(a,b){return a&&b&&a.slug===b.slug&&idOf(a)===idOf(b)}
function srcChip(s,texts,label){
 var here=s.slug===KB.slug,n,t=el('span');
 if(here){n=btn('src','',function(){jump(s,texts,n)});add(t,D.createTextNode(label||'Show on page: '),el('b','',s.h||s.title))}
 else{n=el('a','src');n.href=s.slug+'.html'+(idOf(s)?'#ask='+encodeURIComponent(idOf(s)):'');add(t,D.createTextNode(label||'Open lesson: '),el('b','',s.title||s.slug));if(s.h&&s.h!==s.title)t.appendChild(D.createTextNode(' · '+s.h))}
 if(here)add(n,icon('page',18,2),t);else add(n,icon('out',18,2),t);
 return n}

var KW={py:'and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield True False None',
 sql:'select from where group by order having join left right inner outer full cross on as and or not in is null insert into values update set delete merge using when matched then create replace table view materialized index unique primary key foreign references partition cluster options with recursive union all distinct limit offset case end alter add drop column if exists between like over rows range asc desc explain analyze true false interval begin commit rollback grant to vacuum optimize call',
 js:'const let var function return if else for while of in new class extends import export from await async try catch finally throw typeof null true false undefined this switch case break default',
 java:'public private protected static final class interface extends implements new return if else for while try catch finally throw throws import package void int long boolean double float val def object match case null true false this func let struct fn impl use',
 hcl:'resource data variable output module provider terraform locals true false null',yaml:'true false null',json:'true false null'};
var NAME={py:'Python',sql:'SQL',sh:'Terminal',yaml:'YAML',json:'JSON',js:'JavaScript',java:'Java',hcl:'Terraform',out:'Output',txt:'Reference'},BADGE={py:'PY',sql:'SQL',sh:'$_',yaml:'YML',json:'{ }',js:'JS',java:'</>',hcl:'TF',out:'OUT',txt:'TXT'},
 ALIAS={bash:'sh',shell:'sh',python:'py',yml:'yaml',javascript:'js',ts:'js',tf:'hcl',go:'java',scala:'java',output:'out'};
function paint(t,k){
 var com=k==='sql'?'--[^\\n]*|/\\*[\\s\\S]*?\\*/':k==='js'||k==='java'?'(?<!:)//[^\\n]*|/\\*[\\s\\S]*?\\*/':k==='json'||k==='out'?'(?!)':'(?<=^|\\s)#[^\\n]*';
 var str=k==='out'||k==='txt'?'(?!)':(k==='py'?'[rbfu]{0,2}"""[\\s\\S]*?"""|':'')+'"(?:\\\\.|[^"\\\\])*"|\'(?:\\\\.|[^\'\\\\\\n])*\'';
 var re=new RegExp('('+com+')|('+str+')|(\\bYOUR[_-][\\w-]+)|('+(k==='out'||k==='txt'?'(?!)':'\\b\\d[\\d_]*(?:\\.\\d+)?\\b')+')|([A-Za-z_]\\w*)','gm'),set=(KW[k]||'').split(' '),L=[[]],last=0,m;
 function put(s,c){s.split('\n').forEach(function(p,i){if(i)L.push([]);if(p)L[L.length-1].push([p,c])})}
 while((m=re.exec(t))){if(!m[0]){re.lastIndex++;continue}put(t.slice(last,m.index),'');last=m.index+m[0].length;
  put(m[0],m[1]?'c':m[2]?'s':m[3]?'p':m[4]?'n':set.indexOf(k==='sql'?m[5].toLowerCase():m[5])>=0?'k':k!=='out'&&k!=='txt'&&k!=='sh'&&t[last]==='('?'f':'')}
 put(t.slice(last),'');return L}
function codeBox(p){
 var t=String(p.code||'').replace(/\s+$/,''),k=ALIAS[p.lang]||p.lang;if(!NAME[k])k='txt';
 var c=el('div','cd'),h=el('div'),note=p.note||'',file=note&&note.length<44&&!/[.!?]$/.test(note);c.dataset.k=k;
 var cp=btn('cp','Copy',function(){copy(t,cp)});cp.setAttribute('aria-label','Copy this code');
 add(h,el('span','bd',BADGE[k]),el('span','nm',file?note:p.h&&!p.lab?p.h:NAME[k]),cp);h.firstChild.setAttribute('aria-hidden','true');
 var pre=el('pre'),L=paint(t,k),cut=L.length>16?12:L.length,n=0;
 function draw(to){for(;n<to;n++){var ln=el('div','ln'),co=el('code'),ind=((L[n][0]||[''])[0].match(/^ */)||[''])[0].length;ln.dataset.n=n+1;ln.style.setProperty('--i',Math.min(ind,16));
   L[n].forEach(function(x,i){var nx=L[n][i+1];if(i&&nx&&nx[1]==='c'&&!L[n][i+2])x=[x[0].replace(/ {3,}$/,'  '),x[1]];co.appendChild(x[1]?el('span',x[1],x[0]):D.createTextNode(x[0]))});add(ln,co);pre.appendChild(ln)}}
 draw(cut);add(c,h,pre);
 if(cut<L.length){var all=btn('all','Show all '+L.length+' lines',function(){draw(L.length);all.remove();cp.focus({preventScroll:true})});c.appendChild(all)}
 if(note&&!file)c.appendChild(el('p','nt',note));
 return c}
function copy(t,b){var was=b.dataset.l||'Copy';
 function done(ok){b.textContent=ok?'Copied':'Select it';b.classList.toggle('ok',ok);tell(ok?'Copied':'Copying is blocked here. Select the text instead.');clearTimeout(b._t);b._t=setTimeout(function(){b.textContent=was;b.classList.remove('ok')},1800)}
 function old(){var a=el('textarea');a.value=t;a.style.cssText='position:fixed;opacity:0;top:0';panel.appendChild(a);a.select();var ok=false;try{ok=D.execCommand('copy')}catch(e){}a.remove();b.focus({preventScroll:true});done(ok)}
 try{navigator.clipboard.writeText(t).then(function(){done(true)},old)}catch(e){old()}}
function linkTo(s){try{return new URL(s.slug+'.html'+(idOf(s)?'#ask='+encodeURIComponent(idOf(s)):''),W.location.href).href}catch(e){return ''}}
function srcRow(s,words){var r=el('div','srow'),far=s.slug!==KB.slug;
 if(far)r.appendChild(el('p','tag','From another lesson: '+(s.title||s.slug)));
 r.appendChild(srcChip(s,words,far?'Open lesson: ':'Show on page: '));
 var u=linkTo(s);if(u&&idOf(s)){var c=btn('cp lcp','Copy link',function(){copy(u,c)});c.dataset.l='Copy link';c.setAttribute('aria-label','Copy a link to this passage');r.appendChild(c)}
 return r}
function tableBox(p){
 var head=list(p.head),rows=list(p.rows).filter(Array.isArray),has=head.some(function(x){return x}),cols=Math.max.apply(0,[head.length].concat(rows.map(function(r){return r.length}))),long=0;
 rows.forEach(function(r){r.forEach(function(c){long=Math.max(long,String(c).length)})});
 var t=el('table','tb'+(has?'':' nohd')+(cols>3||cols>2&&long>34?' st':''));t.setAttribute('role','table');
 if(has){var th=el('thead'),tr=el('tr');for(var i=0;i<cols;i++){var h=el('th','',head[i]||'');h.scope='col';tr.appendChild(h)}t.appendChild(add(th,tr))}
 var tb=el('tbody');rows.forEach(function(r){var tr=el('tr');tr.setAttribute('role','row');r.forEach(function(c,i){if(i&&!c)return;var d=el(i?'td':'th','',c);d.setAttribute('role',i?'cell':'rowheader');if(i&&head[i])d.dataset.h=head[i];tr.appendChild(d)});tb.appendChild(tr)});
 return add(t,tb)}
/* returns what to draw, and the exact words to light up on the page */
function part(p){
 var out=[],w=[],like='',t=p.text||p.t||'',n=p.name||p.n;
 if(p.lab&&p.type!=='def')out.push(el('h4','lb',p.h));
 if(p.type==='def'){var d=el('div','def');add(d,el('h4','',n));String(t).split('\n').forEach(function(x){if(x)d.appendChild(el('p','',x))});if(p.like)d.appendChild(el('p','like',p.like));out.push(d);w.push(n+'\n'+t);like=p.like}
 else if(p.type==='list'){var l=el(p.ordered?'ol':'ul','li');list(p.items).forEach(function(x){l.appendChild(el('li','',x));w.push(x)});out.push(l)}
 else if(p.type==='table'){out.push(tableBox(p));list(p.rows).forEach(function(r){list(r).forEach(function(c){if(String(c).length>11)w.push(c)})})}
 else if(p.type==='code')out.push(codeBox(p));
 else if(p.type==='links'){var nl=el('ul','nav');list(p.items).forEach(function(x){if(!x||!SLUG.test(x.slug||''))return;var li=el('li'),a=el('a');a.href=x.slug+'.html';add(a,el('b','',x.title||x.slug),icon('out',16,2));li.appendChild(a);if(x.note)li.appendChild(el('p','',x.note));nl.appendChild(li)});out.push(nl)}
 else String(t).split('\n').forEach(function(x){if(x){out.push(el('p','tx',x));w.push(x)}});
 if(p.more>0)out.push(el('p','more',p.more+' more on the page'));
 w=w.filter(Boolean).join('\n').split('\n');if(like)w.unshift(like);return{n:out,w:w}}
function answer(T,fresh){
 var a=T.a,box=el('div','a'),none=a.level==='none',med=a.level==='medium',L=plain(a.lead),hasQuiz=list(a.parts).some(function(p){return p&&p.type==='quiz'});
 var fx=a.fixed&&typeof a.fixed==='object'&&a.fixed.to?a.fixed:null;
 if(fx){var fp=el('p','fix');add(fp,D.createTextNode('Showing results for '),el('b','',String(fx.to)));if(fx.from)fp.appendChild(D.createTextNode(' (you typed "'+String(fx.from)+'")'));box.appendChild(fp)}
 if(med)box.appendChild(el('p','badge','Closest match, may not be exactly what you meant'));
 if(a.lead)box.appendChild(stars(el('p','lead'+(none||!list(a.parts).length?' big':'')),a.lead));
 if(T.miss)box.appendChild(el('p','lead',"The rest of the course couldn't be opened, so this is from this page only."));
 var g=null,gs=null,words=[],seen=[],blocks=[],grps=[];
 function shutG(){if(g&&gs){g.insertBefore(srcRow(gs,words),g.firstChild);seen.push(gs)}g=null;words=[]}
 list(a.parts).forEach(function(p){
  if(!p||typeof p!=='object')return;
  if(p.type==='quiz'){shutG();gs=null;box.appendChild(quiz(p,T,fresh));return}
  var s=refs(p.src);if(!g||!same(s,gs)){shutG();g=el('div','grp');gs=s;box.appendChild(g);grps.push(g)}
  p.lab=!!p.h&&L.indexOf(p.h)<0&&(!s||p.h!==s.h)&&p.h!==p.name;
  var r=part(p);r.n.forEach(function(x){g.appendChild(x)});blocks.push({g:g,n:r.n,len:r.n.reduce(function(m,x){return m+(x.textContent||'').length},0)});words=words.concat(r.w)});
 shutG();
 /* long answers: the first few blocks, the rest behind Show more */
 if(!hasQuiz&&blocks.length>3){var sum=0,cut=-1;blocks.forEach(function(b,k){if(cut<0&&k>0&&(k>=3||sum+b.len>600))cut=k;sum+=b.len});
  if(cut>0&&blocks.length-cut>=2){var hid=[],lastG=blocks[cut-1].g;
   blocks.slice(cut).forEach(function(b){b.n.forEach(function(x){x.hidden=true;hid.push(x)})});
   grps.forEach(function(x){if(x!==lastG&&grps.indexOf(x)>grps.indexOf(lastG)){x.hidden=true;hid.push(x)}});
   var mb=btn('lk more-btn','Show more ('+(blocks.length-cut)+' more parts)',function(){hid.forEach(function(x){x.hidden=false});mb.remove();var f=hid.filter(function(x){return x.tagName!=='DIV'||x.className!=='grp'})[0];if(f&&f.focus){f.tabIndex=-1;f.focus({preventScroll:true})}});
   mb.setAttribute('aria-expanded','false');box.insertBefore(mb,lastG.nextSibling)}}
 var extra=list(a.sources).map(refs).filter(function(s){return s&&!seen.some(function(x){return same(x,s)})&&!hasQuiz}).slice(0,4);
 if(extra.length){var al=el('div','also');extra.forEach(function(s){al.appendChild(srcChip(s,[]))});box.appendChild(al)}
 var near=list(a.near).filter(function(x){return x&&x.label}),close=list(a.closest).filter(function(x){return x&&(x.label||x.title)&&refs(x)}),other=null;
 function closeChips(){return chips(close.slice(0,4).map(function(x){var ti=x.title&&x.title!==x.label&&x.slug!==KB.slug?x.title:'';return[x.label||x.title,x.ask||x.label||x.title,ti,x.slug!==KB.slug]}))}
 if(none){
  var nb=el('div','fol nc');
  add(nb,el('p','','This page may not cover that. You could:'),el('ul','tips'));
  [ 'use a keyword from the lesson, in a few words','ask about one thing at a time',HOME?'':'search the whole course instead'].forEach(function(x){if(x)nb.lastChild.appendChild(el('li','',x))});
  if(close.length){nb.appendChild(el('p','sub','Closest lessons'));nb.appendChild(closeChips())}
  var act=el('div','acts next');
  if(!HOME&&mem.mode==='page')act.appendChild(btn('btn sm','Search whole course',function(){setMode('course');ask(T.q)}));
  if(!HOME){var br=el('a','btn sm ghost','Browse the lessons');br.href='index.html';act.appendChild(br)}
  if(act.children.length)nb.appendChild(act);
  box.appendChild(nb)}
 else if(med){
  other=el('div','fol alt');other.hidden=true;other.tabIndex=-1;
  if(close.length||near.length){other.appendChild(el('p','','Other places it could be'));other.appendChild(close.length?closeChips():chips(near.slice(0,4).map(function(x){return[x.label,x.ask||x.label,x.src&&x.src.slug!==KB.slug?x.src.title:'']})))}
  else other.appendChild(el('p','','Try again with a keyword from the lesson, or search the whole course.'));
  var nm=el('div','acts next'),nw=btn('btn sm ghost','Not what I meant',function(){
   if(!HOME&&mem.mode==='page'){setMode('course');ask(T.q);return}
   other.hidden=false;nw.setAttribute('aria-expanded','true');nw.hidden=true;other.focus({preventScroll:true});into(other)});
  nw.setAttribute('aria-expanded','false');nm.appendChild(nw);box.appendChild(nm);box.appendChild(other)}
 if(!none&&close.length&&!med&&a.level!=='high'){var cb=el('div','fol');add(cb,el('p','','Closest lessons'),closeChips());box.appendChild(cb)}
 if(near.length){var f=el('div','fol near');add(f,el('p','','Nearest topics'),chips(near.slice(0,4).map(function(x){return[x.label,x.ask||x.label,x.src&&x.src.slug!==KB.slug?x.src.title:'']})));box.appendChild(f)}
 else if(!close.length&&list(a.follow).length&&!hasQuiz){var f2=el('div','fol next');add(f2,el('p','',none?'You can ask':'Ask next'),chips(a.follow.slice(0,3).map(function(x){return[x,x]})));box.appendChild(f2)}
 return box}
function chips(L){var u=el('div','chips');L.forEach(function(x){var b=btn('chip','',function(){if(x[3]&&mem.mode==='page'&&!HOME)setMode('course');ask(x[1],x[4]);if(!phone.matches)box.focus({preventScroll:true})});add(b,el('span','',x[0]+(x[2]?' ('+x[2]+')':'')),icon('go',16,2.4));u.appendChild(b)});return u}

/* ---------- quiz round ---------- */
function quiz(p,T,fresh){
 var s=refs(p.src)||{slug:KB.slug},kb=kbOf(s.slug),all=kb&&list(kb.quiz).filter(function(q){return q&&list(q.o).length&&q.a>=0}),at=0,Q;
 if(all&&all.length){all.forEach(function(q,i){if(q.q===p.q)at=i});Q=all.slice(at).concat(all.slice(0,at))}else Q=[p];
 var n=Q.length,pick=T.pick=list(T.pick).slice(0,n),c=el('div','qz');
 if(!T.of)T.of=n;
 function bar(i){var ct=el('div','ct'),d=el('span');d.setAttribute('aria-hidden','true');add(ct,el('span','',i<n?'Question '+(i+1)+' of '+n:'Your score'),d);for(var j=0;j<n;j++)d.appendChild(el('i',j<pick.length?(pick[j]===Q[j].a?'y':'x'):j===i?'o':''));return ct}
 function from(q){var sec=kb&&kb.secs&&kb.secs[q.s]||{};return{slug:s.slug,title:kb&&kb.title||s.title,sec:sec.id||s.sec,h:sec.h||s.h,a:q.at||s.a}}
 function show(i,foc){
  c.textContent='';c.appendChild(bar(i));
  if(i>=n){var ok=pick.filter(function(x,j){return x===Q[j].a}).length;
   var sc=el('h4','score','You got '+ok+' of '+n);sc.tabIndex=-1;c.appendChild(sc);
   if(ok<n){var m=el('div','miss');m.appendChild(el('p','','Worth another look:'));Q.forEach(function(q,j){if(pick[j]!==q.a)m.appendChild(add(el('div'),el('p','',q.q),el('b','',q.o[q.a])))});c.appendChild(m)}
   c.appendChild(btn('btn','Try again',function(){pick.length=0;save();show(0,1)}));
   if(foc){sc.focus({preventScroll:true});tell(sc.textContent)}return}
  var q=Q[i],h=el('h4','',q.q),u=el('ul'),done=pick.length>i;h.tabIndex=-1;c.appendChild(h);
  var bs=[];lbMix(q.o.length).forEach(function(j,k){var o=q.o[j],b=btn('op','',function(){if(pick.length>i)return;pick.push(j);save();mark(true);c.replaceChild(bar(i),c.firstChild)});add(b,el('b','','ABCDEFGH'[k]),el('span','',o));b.firstChild.setAttribute('aria-hidden','true');u.appendChild(add(el('li'),b));bs[j]=b});
  c.appendChild(u);
  function mark(live){var x=pick[i],ok=x===q.a;bs.forEach(function(b,j){b.setAttribute('aria-disabled','true');if(j===q.a){b.classList.add('y');b.appendChild(el('em','',j===x?'Right':'Answer'))}else if(j===x){b.classList.add('x');b.appendChild(el('em','','Your pick'))}});
   var w=el('div','why');add(w,el('b','',ok?'Right.':'Not quite.'));if(q.why)w.appendChild(el('p','',q.why));
   c.appendChild(w);var nx=btn('btn',i+1<n?'Next question':'See my score',function(){show(i+1,1)});c.appendChild(nx);
   if(live){tell((ok?'Right. ':'Not quite. The answer is '+q.o[q.a]+'. ')+(q.why||''));nx.focus({preventScroll:true});into(c)}}
  if(done)mark(false);
  if(foc){h.focus({preventScroll:true});into(c)}}
 show(pick.length,0);return c}
function lbMix(n){var p=[],i,j,t;for(i=0;i<n;i++)p.push(i);for(i=n-1;i>0;i--){j=Math.floor(Math.random()*(i+1));t=p[i];p[i]=p[j];p[j]=t}return p}
function into(n){var a=n.getBoundingClientRect(),b=log.getBoundingClientRect(),dy=a.height>b.height-24||a.top<b.top?a.top-b.top-12:a.bottom>b.bottom?a.bottom-b.bottom+14:0;if(dy)log.scrollTop+=dy}

/* ---------- asking ---------- */
var built=false,turnsEl=el('div'),busy=false;
function turnBox(T,fresh){
 var t=el('article','turn'+(fresh?' new':'')),q=el('h3','q',T.q);t.appendChild(q);
 if(T.q.length>110||T.q.split('\n').length>3){q.classList.add('cut');var m=btn('lk','Show the whole question',function(){var c=q.classList.toggle('cut');m.textContent=c?'Show the whole question':'Show less'});t.appendChild(m);requestAnimationFrame(function(){if(q.clientHeight&&q.scrollHeight<=q.clientHeight+2){m.remove();q.classList.remove('cut')}})}
 if(T.a)t.appendChild(answer(T,fresh));return t}
function build(){
 log.textContent='';turnsEl=el('div');log.appendChild(turnsEl);
 if(!mem.turns.length){hello()}
 else mem.turns.forEach(function(T){try{turnsEl.appendChild(turnBox(T))}catch(e){}});
 tidy();showAbout();clear.hidden=!mem.turns.length;built=true}
function tidy(){var f=turnsEl.querySelectorAll('.next'),last=turnsEl.lastElementChild;f.forEach(function(x){x.hidden=!last||!last.contains(x)})}
function hello(old){
 var h=el('div','hello');add(h,el('h3','',HOME?'What do you want to learn?':'What would you like to know?'),el('p','',HOME?"You'll get the exact words from the lessons, and a link to the place they come from.":"You'll get the exact words from this page, and a link to the place they come from."));
 if(old){var u=el('div','undo');add(u,el('span','','Conversation cleared.'),btn('lk','Undo',function(){mem.turns=old.turns;mem.state=old.state;save();build();toLast();box.focus()}));h.appendChild(u)}
 var s=[];try{s=list(eng().suggest()).map(function(x){return typeof x==='string'?[x,x]:[x&&(x.label||x.ask),x&&(x.ask||x.label)]}).filter(function(x){return x[0]})}catch(e){}
 var G={Learn:[],Check:[],Fix:[]};s.forEach(function(x){var t=x[1];G[/quiz|test me|check my|self.?test/i.test(t)?'Check':/wrong|fail|error|mistake|fix|debug|pitfall|trouble|break/i.test(t)?'Fix':'Learn'].push(x)});
 var here=!HOME&&reading();if(here)G.Learn.unshift(['Explain \u201c'+(here.h.length>40?here.h.slice(0,38).trim()+'\u2026':here.h)+'\u201d','Explain this section',null,false,here.id]);
 var cap=phone.matches?3:6,left=cap;
 if(!HOME){if(!G.Check.length)G.Check.push(['Quiz me','Quiz me']);if(!G.Fix.length)G.Fix.push(['What can go wrong?','What can go wrong?']);if(!G.Learn.length)G.Learn.push(['What is this page about?','What is this page about?'])}
 ['Learn','Check','Fix'].forEach(function(k){var m=G[k].slice(0,Math.max(1,Math.min(2,left)));if(!m.length||left<1)return;left-=m.length;var w=el('div','sg');add(w,el('p','gh',k),chips(m));h.appendChild(w)});
 var hw=el('div','sg');add(hw,el('p','gh','Not sure?'),chips([['What can you do?','What can you do?']]));h.appendChild(hw);
 log.appendChild(h)}
function toLast(){var t=turnsEl.lastElementChild;if(t)log.scrollTop=t===turnsEl.firstElementChild?0:t.offsetTop+1}
function askEngine(text,at){
 var prev=mem.state&&typeof mem.state==='object'?mem.state:{},st={};for(var k in prev)st[k]=prev[k];st.scope=mem.mode;var sec=at||(reading()||{}).id;if(sec)st.here=sec;
 function fresh(){return JSON.parse(JSON.stringify(st))}
 function bad(e){if(W.console)console.warn('Ask: the answer failed',e);return{kind:'none',level:'none',lead:'That question tripped the search. Try it in other words.',parts:[]}}
 function run(local){try{return eng().ask(text,fresh(),{local:local})}catch(e){return bad(e)}}
 /* the engine lists the lessons it still needs until it has enough to answer */
 function whole(){var a=run();return a.need?Promise.all(a.need.map(getPage)).then(whole):a}
 var r=null;
 if(mem.mode==='page'){r=run();
  if(!r.need&&(course||!(r.level==='none'&&r.tryCourse!==false||r.needCourse)))return Promise.resolve([r]);
  if(r.need)r=run(true)}
 var slow=setTimeout(function(){waitBtn.hidden=!r;wait.hidden=false;toLast()},250);
 var load=getCourse().then(whole).then(function(a){clearTimeout(slow);return[a]},function(){clearTimeout(slow);return[r||run(true),true]});
 if(!r)return load;
 return Promise.race([load,new Promise(function(ok){stopWait=function(){clearTimeout(slow);ok([r])}})])}
var wait=el('p','lead'),stopWait=null,waitBtn=btn('lk','Use this page only',function(){if(stopWait)stopWait()});
wait.setAttribute('role','status');add(wait,el('span','','Opening the rest of the course… '),waitBtn);
function ask(text,at){
 text=String(text).replace(/\r/g,'').trim();if(!text||busy)return;busy=true;
 var T={q:text.length>1500?text.slice(0,1500)+'…':text},h=log.querySelector('.hello');if(h)h.remove();
 var t=turnBox(T,true);turnsEl.appendChild(t);wait.hidden=true;t.appendChild(wait);toLast();clear.hidden=false;
 return askEngine(text.slice(0,8000),at).then(function(r){
  stopWait=null;wait.remove();var a=r[0]||{level:'none',lead:"This page doesn't cover that.",parts:[]};
  T.a={kind:a.kind,level:a.level,lead:a.lead,parts:a.parts,sources:a.sources,near:a.near,follow:a.follow,about:a.about,fixed:a.fixed,closest:list(a.closest).slice(0,4)};if(r[1]&&(a.level==='none'||mem.mode==='course'))T.miss=1;
  var n;try{n=answer(T,true)}catch(e){T.a={level:'none',lead:'That answer could not be shown.',parts:[]};n=answer(T,true)}
  t.appendChild(n);mem.turns.push(T);if(a.state)mem.state=a.state;if(typeof a.about==='string'&&a.about){if(!mem.state||typeof mem.state!=='object')mem.state={};mem.state.about=a.about}save();showAbout();
  while(turnsEl.children.length>KEEP)turnsEl.firstElementChild.remove();
  tidy();toLast();busy=false;
  var x=n.querySelector('.tx:not([hidden]),.def p,.li li,.qz h4,.tb,.cd .nm'),ns=list(a.sources).length,nf=n.querySelectorAll('.chip').length,m=[plain(a.lead)];
  if(a.level==='none')m.push('Nothing found for that.');else if(a.level==='medium')m.push('Closest match, may not be exactly what you meant.');
  if(a.fixed&&a.fixed.to)m.push('Showing results for '+a.fixed.to+'.');
  if(x)m.push(x.textContent.slice(0,400));
  if(ns)m.push(ns+(ns>1?' sources.':' source.'));if(nf)m.push(nf+(nf>1?' suggestions follow.':' suggestion follows.'));
  tell(m.join(' '))})}

/* ---------- open, close, peek ---------- */
var openNow=false,from=null;
function open(){
 if(!built)build();else{var h=log.querySelector('.hello');if(h&&!h.querySelector('.undo')){h.remove();hello()}}openNow=true;panel.hidden=false;scrim.hidden=false;launch.hidden=true;back.hidden=true;launch.setAttribute('aria-expanded','true');
 panel.setAttribute('aria-modal',String(phone.matches));toLast();
 if(phone.matches)h2.focus({preventScroll:true});else box.focus({preventScroll:true})}
function close(){openNow=false;panel.hidden=true;scrim.hidden=true;back.hidden=true;launch.hidden=false;launch.setAttribute('aria-expanded','false');launch.focus({preventScroll:true})}
var keepY=0;
function peek(){keepY=log.scrollTop;panel.hidden=true;scrim.hidden=true;back.hidden=false}
function unpeek(){back.hidden=true;panel.hidden=false;scrim.hidden=false;log.scrollTop=keepY;if(from&&from.isConnected)from.focus({preventScroll:true});else h2.focus({preventScroll:true});wipe()}
launch.addEventListener('click',open);shut.addEventListener('click',close);scrim.addEventListener('click',close);back.addEventListener('click',unpeek);
clear.addEventListener('click',function(){var old={turns:mem.turns,state:mem.state};mem.turns=[];mem.state=null;save();showAbout();log.textContent='';turnsEl=el('div');log.appendChild(turnsEl);hello(old);clear.hidden=true;log.scrollTop=0;tell('Conversation cleared');if(phone.matches)h2.focus();else box.focus()});

/* ---------- typing ---------- */
var recall=-1;
function size(){box.style.height='44px';box.style.height=Math.min(132,box.scrollHeight)+'px';box.style.overflowY=box.scrollHeight>132?'auto':'hidden';send.classList.toggle('off',!box.value.trim())}
box.addEventListener('input',function(){recall=-1;size()});
ft.addEventListener('submit',function(e){e.preventDefault();var v=box.value;if(!v.trim()){box.focus();return}if(busy)return;box.value='';recall=-1;size();ask(v)});
box.addEventListener('keydown',function(e){
 if(e.isComposing||e.keyCode===229)return;
 if(e.key==='Enter'&&!e.shiftKey&&!e.altKey){e.preventDefault();ft.requestSubmit?ft.requestSubmit():send.click();return}
 var n=mem.turns.length;
 if((e.key==='ArrowUp'&&(!box.value||recall>=0)&&n)||(e.key==='ArrowDown'&&recall>=0)){e.preventDefault();recall+=e.key==='ArrowUp'?1:-1;recall=Math.min(recall,n-1);box.value=recall<0?'':mem.turns[n-1-recall].q;size();box.setSelectionRange(box.value.length,box.value.length)}});
/* keys pressed in the chat stay in the chat: the page uses arrows and / as shortcuts */
['keydown','keyup','keypress'].forEach(function(t){R.addEventListener(t,function(e){
 if(t==='keydown'&&!panel.hidden&&!e.isComposing){
  if(e.key==='Escape'){e.preventDefault();close()}
  else if(e.key==='Tab'&&phone.matches){var f=[].filter.call(panel.querySelectorAll('button,a[href],textarea,[tabindex="0"]'),function(x){return x.offsetParent}),a=R.activeElement;
   if(e.shiftKey&&(a===f[0]||a===h2)){e.preventDefault();f[f.length-1].focus()}else if(!e.shiftKey&&a===f[f.length-1]){e.preventDefault();f[0].focus()}}}
 else if(t==='keydown'&&!back.hidden&&e.key==='Escape'){e.preventDefault();unpeek()}
 e.stopPropagation()})});
/* Esc with the focus on the page: the page's own popovers and menus go first */
W.addEventListener('keydown',function(e){
 if(e.key!=='Escape'||e.defaultPrevented||panel.hidden&&back.hidden||e.composedPath().indexOf(host)>=0)return;
 if(!back.hidden){unpeek();return}
 var tip=byId('tip');if(D.querySelector('#edunav .en-dd.open')||tip&&seen(tip)&&tip.textContent.trim())return;close()},true);
phone.addEventListener('change',function(){panel.setAttribute('aria-modal',String(phone.matches))});
if(W.visualViewport){var vv=W.visualViewport,kb=function(){host.style.setProperty('--kb',Math.max(0,Math.round(W.innerHeight-vv.height-vv.offsetTop))+'px')};vv.addEventListener('resize',kb);vv.addEventListener('scroll',kb)}

/* ---------- show it on the page ---------- */
function q1(s){try{return s?D.querySelector(s):null}catch(e){return null}}
function seen(n){return n.getClientRects().length>0}
function wordsOf(id){ /* for a link from another page: the passage's own words */
 var t=/^term[:-](.+)/.exec(id||''),T=t&&KB.terms&&KB.terms[t[1]];
 if(T){var c=list(KB.p).filter(function(x){return x.k==='def'&&String(x.h).toLowerCase()===String(T.n).toLowerCase()})[0]||{};return{a:c.a,sec:(KB.secs[c.s]||{}).id,w:[T.d]}}
 var p=list(KB.p).filter(function(x){return x.i===id})[0];if(!p)return null;
 return{a:p.a,sec:(KB.secs[p.s]||{}).id,w:(p.items||(p.code||p.rows?[]:[p.q].concat((p.t||'').split('\n'),p.like||''))).filter(Boolean),cl:p.cl}}
function find(s,words){
 var t=/^term[:-](.+)/.exec(s.p||''),n;
 /* a glossary word: the card that says it if there is one, else the word itself with its popover open */
 if(t&&!(s.a&&(n=q1(s.a))&&list(words).length&&textOf(n).indexOf(tight(words[words.length-1]).slice(0,60))>=0)){n=[].filter.call(D.querySelectorAll('.term[data-t]'),function(x){return x.dataset.t===t[1]});n=n.filter(function(x){return seen(x)&&x.closest('#'+(CSS.escape(s.sec||'x')))})[0]||n.filter(seen)[0]||n[0];if(n)return{n:n,term:1}}
 n=q1(s.a)||(s.sec?byId(s.sec):null);if(!n){var h=s.h&&[].filter.call(D.querySelectorAll('main h1,main h2,main h3,header h1'),function(x){return x.textContent.replace(/\s+/g,' ').trim()===s.h})[0];n=h||null}
 return n?{n:n}:null}
function tight(w){return String(w).replace(/[\s​…]+/g,'')}
function textOf(n){return tight(n.textContent)}
function uncover(n,cl){
 for(var d=n;d&&d!==D.body;d=d.parentElement)if(d.tagName==='DETAILS'&&!d.open)d.open=true;
 if(!seen(n)&&cl){var b=[].filter.call(D.querySelectorAll('button[data-cl],.opt[data-cl]'),function(x){return x.dataset.cl===cl&&seen(x)})[0];if(b)b.click()}
 if(!seen(n))for(d=n;d&&d!==D.body;d=d.parentElement){if(d.getAttribute('role')==='tabpanel'&&!seen(d)){var id=d.id&&q1('[aria-controls~="'+CSS.escape(d.id)+'"]')||byId(d.getAttribute('aria-labelledby')||'-');if(id)id.click()}}
 while(n&&!seen(n)&&n.parentElement&&n!==D.body)n=n.parentElement;return n}
/* the words we showed, found again in the page's text with all spacing ignored */
function ranges(n,words){
 var chars='',map=[],tw=D.createTreeWalker(n,NodeFilter.SHOW_TEXT),x;
 while((x=tw.nextNode())){var pe=x.parentElement;if(!pe||/^(SCRIPT|STYLE)$/.test(pe.tagName)||!seen(pe)||pe.closest('svg'))continue;var v=x.nodeValue;for(var i=0;i<v.length;i++)if(!/[\s​]/.test(v[i])){chars+=v[i];map.push([x,i])}}
 var out=[];words.forEach(function(w){
  var bits=[String(w)];if(chars.indexOf(String(w).replace(/[\s​…]+/g,''))<0)bits=String(w).split(/(?<=[.!?:;])\s+/);
  bits.forEach(function(b){b=b.replace(/[\s​…]+/g,'');if(b.length<3)return;var at=chars.indexOf(b);if(at<0)return;
   var r=D.createRange();r.setStart(map[at][0],map[at][1]);r.setEnd(map[at+b.length-1][0],map[at+b.length-1][1]+1);out.push(r)})});
 return out}
/* a question and its answer, or the rows of a table, can be neighbours: look a few levels up for the rest of the words */
function hunt(n,words){var best=ranges(n,words),big=words.filter(function(w){return String(w).length>11}),up=n.parentElement;
 for(var i=0;i<4&&up&&best.length<words.length&&big.length&&!/^(SECTION|MAIN|BODY|HTML)$/.test(up.tagName);i++,up=up.parentElement){var r=ranges(up,big);if(r.length>best.length)best=r}
 return best}
function lines(rs){var L=[];rs.forEach(function(r){[].forEach.call(r.getClientRects(),function(c){if(c.width<2||c.height<4)return;
  var m=L.filter(function(l){return Math.abs((l.t+l.b)/2-(c.top+c.bottom)/2)<Math.min(l.b-l.t,c.height)*.5&&c.left<l.r+14&&c.right>l.l-14})[0];
  if(m){m.l=Math.min(m.l,c.left);m.r=Math.max(m.r,c.right);m.t=Math.min(m.t,c.top);m.b=Math.max(m.b,c.bottom)}else L.push({l:c.left,r:c.right,t:c.top,b:c.bottom})})});
 return L}
function hull(L){var h={l:1e9,t:1e9,r:-1e9,b:-1e9};L.forEach(function(c){h.l=Math.min(h.l,c.l);h.t=Math.min(h.t,c.t);h.r=Math.max(h.r,c.r);h.b=Math.max(h.b,c.b)});return h}
var run=0,wipeT;
function wipe(){run++;clearTimeout(wipeT);R.querySelectorAll('.mk,.rg,.bar').forEach(function(x){x.remove()})}
function still(me){return new Promise(function(ok){var y=W.scrollY,t0=Date.now(),t1=t0;(function f(){if(me!==run)return;var now=Date.now();if(Math.abs(W.scrollY-y)>=1)t1=now;y=W.scrollY;if(now-t1>110||now-t0>1600)ok();else requestAnimationFrame(f)})()})}
function light(s,words,cl,opts){
 var f=find(s,words);wipe();if(!f)return false;
 var me=run,n=uncover(f.n,cl),rs=f.term?ranges(n,[n.textContent]):hunt(n,words||[]);
 function box(){var r=n.getBoundingClientRect();return{l:r.left,t:r.top,r:r.right,b:r.bottom}}
 function area(){var L=rs.length?lines(rs):[];return L.length?hull(L):box()}
 var a=area(),nav=byId('edunav'),top=(nav?nav.getBoundingClientRect().height:0)+20,vh=W.innerHeight,h=a.b-a.t,want=h<vh-top-40?Math.max(top,Math.min(vh*.32,(vh-h)/2)):top;
 if(opts.overlap){var pr=panel.getBoundingClientRect();if(phone.matches||a.r+10>pr.left&&want+Math.min(h,vh)>pr.top)peek()}
 var dy=a.t-want,far=vh*1.2; /* far away: hop most of the way, then glide in */
 if(!calm.matches&&Math.abs(dy)>far){W.scrollTo({top:W.scrollY+dy-(dy>0?far:-far)*.5,behavior:'instant'});dy=area().t-want}
 W.scrollTo({top:Math.max(0,W.scrollY+dy),behavior:calm.matches?'instant':'smooth'});
 if(opts.focus){var fx=n,had=fx.hasAttribute('tabindex');if(!had)fx.setAttribute('tabindex','-1');fx.style.outline='none';fx.focus({preventScroll:true});fx.addEventListener('blur',function(){fx.style.outline='';if(!had)fx.removeAttribute('tabindex')},{once:true})}
 still(me).then(function(){
  if(me!==run)return;if(f.term)try{n.click()}catch(e){}
  var L=rs.length?lines(rs):[],H=L.length?hull(L):box(),hr=host.getBoundingClientRect(),X=-hr.left,Y=-hr.top,d=Math.min(.07,.5/Math.max(1,L.length));
  function put(c,q,pad,dl){var m=el('div',c);m.style.cssText='left:'+(q.l-pad+X)+'px;top:'+(q.t-pad+Y)+'px;width:'+(q.r-q.l+pad*2)+'px;height:'+(q.b-q.t+pad*2)+'px;--d:'+dl+'s';R.appendChild(m)}
  L.forEach(function(q,i){put('mk',q,1,i*d)});
  if(!L.length)put('mk box',H,4,0);
  if(f.term)put('rg',H,4,.15);else if(L.length)put('bar',{l:H.l-11,r:H.l-7,t:H.t,b:H.b},0,0);else put('rg',H,4,.15);
  wipeT=setTimeout(wipe,2700)});
 return true}
function jump(s,words,b){from=b;
 var p=wordsOf(s.p),ok=light(p&&!q1(s.a)?{p:s.p,a:p.a,sec:p.sec||s.sec,h:s.h}:s,words,p&&p.cl,{overlap:true,focus:true});
 tell(ok?'Shown on the page. Press Escape to come back to the answer.':'That part of the page could not be found.')}
function arrive(){
 var m=/^#ask=(.+)$/.exec(location.hash);if(!m)return;var id;try{id=decodeURIComponent(m[1])}catch(e){return}
 var x=/^sec\.(.+)/.exec(id),p=x?{sec:x[1],w:[]}:wordsOf(id);
 if(!p&&!/^term[:-]/.test(id))return;light({p:id,h:'',a:p&&p.a,sec:p&&p.sec},p?p.w:[],p&&p.cl,{focus:true})}
W.addEventListener('hashchange',function(){if(!back.hidden){back.hidden=true;launch.hidden=false;openNow=false}arrive()});

setMode(mem.mode);D.body.appendChild(host);
if(/^#ask=/.test(location.hash)){if(D.readyState==='complete')setTimeout(arrive,60);else W.addEventListener('load',function(){setTimeout(arrive,60)})}
})();
