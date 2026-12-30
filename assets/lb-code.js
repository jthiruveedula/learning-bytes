(function(){'use strict';
var esc=function(s){return s.replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})};
var still=matchMedia('(prefers-reduced-motion:reduce)');
var W=function(s){return s.split(' ')};
var KW={
 py:W('and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield True False None match case'),
 sql:W('select from where group by order having join left right inner outer full cross on as and or not in is null insert into values update set delete merge using when matched then create replace table view materialized index unique primary key foreign references partition cluster options with recursive union all distinct limit offset case end alter add drop column if exists between like over rows range preceding following current row begin commit rollback transaction explain analyze language function returns return grant revoke to call declare default interval asc desc qualify unnest tablesample lateral copy policy for enable level security true false'),
 js:W('const let var function return if else for while of in new class extends import export from await async try catch finally throw typeof null true false undefined this switch case break default interface type'),
 java:W('public private protected static final class interface extends implements new return if else for while try catch finally throw throws import package void int long boolean double float String var val def object trait override case match null true false this super enum with yield lazy func let guard struct fn impl mut pub use use mod crate template typename const auto'),
 hcl:W('resource data variable output module provider terraform locals true false null for_each dynamic'),
 docker:W('FROM RUN COPY ADD CMD ENTRYPOINT ENV ARG WORKDIR USER EXPOSE LABEL HEALTHCHECK AS'),yaml:W('true false null yes no'),json:W('true false null'),http:W('GET POST PUT PATCH DELETE'),xml:[],ini:W('true false TRUE'),txt:[]};
var NAME={py:'Python',sql:'SQL',sh:'Terminal',yaml:'YAML',json:'JSON',js:'JavaScript',java:'Java',hcl:'Terraform',docker:'Dockerfile',http:'HTTP',xml:'XML',ini:'Settings',txt:'Reference'};
var BADGE={py:'PY',sql:'SQL',sh:'$_',yaml:'YML',json:'{ }',js:'JS',java:'</>',hcl:'TF',docker:'DKR',http:'HTTP',xml:'</>',ini:'CFG',txt:'TXT'};
var EXT={py:'py',sql:'sql',sh:'sh',bash:'sh',yaml:'yaml',yml:'yaml',json:'json',jsonl:'json',js:'js',mjs:'js',ts:'js',tsx:'js',java:'java',scala:'java',go:'java',rs:'java',cc:'java',cpp:'java',tf:'hcl',hcl:'hcl',toml:'yaml',ini:'yaml',rego:'txt',python:'py',shell:'sh',javascript:'js',properties:'yaml'};
var CMD=/^(?:[A-Z_]+=\S* +)*(?:sudo |time )?(?:python[\d.]*|pip3?|uv|uvx|docker|docker-compose|kubectl|helm|gcloud|gsutil|bq|aws|az|curl|git|npm|npx|node|cd|mkdir|export|source|cat|echo|ls|rm|cp|mv|brew|terraform|tofu|dbt|airflow|duckdb|psql|sqlite3|spark-submit|spark-shell|spark-sql|pyspark|kafka-[\w-]+|\.?\.?\/[\w./-]+|uvicorn|openssl|dig|nc|ssh|jq|grep|sed|awk|for|while|if|sleep|touch|chmod|pytest|ollama|vllm|java|mvn|sbt|make|databricks|snow|trino|pbtxt|cbt|parquet-[\w-]+|head|tail|find|wc|diff|printf|set|trivy|syft|cosign|gitleaks|nslookup|traceroute|ab|hey|k6|tar|unzip|wget|opa|redis-cli|sqlcmd|perl|kill|azcopy|k|awsl|kinesis|\$\(.*|pgbench|flink|PROJECT|[A-Z_]+=)(?:\s|$|=|"|\$)/;
function guess(t){
 var L=t.split('\n').filter(function(l){return l.trim()&&!/^\s*(#|--|\/\/)/.test(l)}),a=(L[0]||'').trim();
 if(!a)return 'txt';
 if(/^(GET|POST|PUT|PATCH|DELETE) |^https?:\/\/|^[A-Z][\w-]+: \S/.test(a))return 'http';
 if(/^<[!?\w]/.test(a)&&/>/.test(a))return 'xml';
 if(L.every(function(l){return /^\s*[\w.-]+(\s*=\s*|\s{2,})\S/.test(l)})&&/^[\w-]+(\.[\w-]+)+|^[a-z][\w-]*=/.test(a))return 'ini';
 if(/^FROM [\w.\/:-]+( AS \w+)?$/.test(a))return 'docker';
 if(/^[\[{]/.test(a)&&/["\]}]/.test(t)&&!/^\{\{/.test(a))return 'json';
 if(/^(select|with|create|insert|update|delete|merge|alter|explain|drop|copy|grant|revoke|begin|set|call|vacuum|optimize|analyze|describe|show|declare|from|use|truncate|refresh|attach|install|pragma|load)\b/i.test(a)&&!/^(from|with|import)\s[\w.()]+.*(import|:$)/.test(a)&&!/^set -/.test(a))return 'sql';
 if(/^\$ /.test(a)||CMD.test(a)&&!/^(for|while|if) .*:$/.test(a)&&!/^[A-Z_]+ = /.test(a))return 'sh';
 if(/^(resource|variable|module|provider|terraform|data|locals|output)\b.*\{/.test(a))return 'hcl';
 if(/^(import|from|def|class|async def|@\w|with |for |print\()/.test(a)&&!/;\s*$/.test(a)||/^\s*(def |class \w+.*:|import \w+$|from \S+ import )/m.test(t))return 'py';
 if(/^(const|let|function|import .* from|export)\b/.test(a))return 'js';
 if(/;\s*$/.test(a)||/^(public|package|val|object|func|static)\b/.test(a))return 'java';
 if(L.every(function(l){return /^\s*(- |[\w."\/*-]+:(\s|$)|[\w\]"')}|>-]+$)/.test(l)}))return 'yaml';
 if(/^[\w., ]+ = \S/.test(a)||/^\w[\w.]*\(.*/.test(a))return 'py';
 return 'txt'}
/* one scanner for the whole text, so multi-line strings stay coloured */
function scan(t,k){
 var str=k==='py'?'(?:[rbfu]{0,2}(?:"""[\\s\\S]*?(?:"""|(?![\\s\\S]))|\'\'\'[\\s\\S]*?(?:\'\'\'|(?![\\s\\S]))))|[rbfu]{0,2}"(?:\\\\.|[^"\\\\\\n])*"|[rbfu]{0,2}\'(?:\\\\.|[^\'\\\\\\n])*\'':k==='txt'?'(?!)':'"(?:\\\\.|[^"\\\\])*"|'+(k==='sh'?"'[^']*'":"'(?:\\\\.|[^'\\\\\\n])*'")+(k==='js'?'|`[^`]*`':'');
 var com={docker:'(?<=^)#[^\\n]*',py:'#[^\\n]*',sh:'(?<=^|[\\s;])#[^\\n]*',yaml:'(?<=^|\\s)#[^\\n]*',hcl:'#[^\\n]*|//[^\\n]*',sql:'--[^\\n]*|/\\*[\\s\\S]*?\\*/',js:'(?<!:)//[^\\n]*|/\\*[\\s\\S]*?\\*/',java:'(?<!:)//[^\\n]*|/\\*[\\s\\S]*?\\*/',json:'(?<=^|\\s)(?:#|//)[^\\n]*',txt:'(?<=^|\\s)#[^\\n]*',http:'^#[^\\n]*',ini:'^\\s*#[^\\n]*',xml:'<!--[\\s\\S]*?-->'}[k];
 var ph='<[A-Za-z][\\w -]*>|\\bYOUR[_-][A-Za-z0-9_-]+';
 if(k!=='sh'&&k!=='yaml'&&k!=='txt')ph='\\bYOUR[_-][A-Za-z0-9_-]+';
 var re=new RegExp('('+com+')|('+str+')|('+ph+')|('+(k==='sh'?'(?<=\\s)--?[A-Za-z][\\w-]*':'(?!)')+')|('+(k==='sh'?'&&|\\|\\||\\||<<|>>?(?!\\w)|\\\\(?=\\n)':'(?!)')+')|(\\b\\d[\\d_]*(?:\\.\\d+)?(?:e-?\\d+)?\\b)|([A-Za-z_][\\w]*)','gm');
 var out=[],last=0,m,set=KW[k]||[],first=true;
 function put(s,c){if(s)out.push([s,c||''])}
 while((m=re.exec(t))){if(!m[0]){re.lastIndex++;continue}
  put(t.slice(last,m.index));last=m.index+m[0].length;
  var s=m[0];
  if(m[1])put(s,'cbt-c');
  else if(m[2]){ /* keep placeholders visible inside strings */
   var key=(k==='json'||k==='yaml')&&/^\s*:/.test(t.slice(last));
   s.split(/(\bYOUR[_-][A-Za-z0-9_-]+)/).forEach(function(p,i){put(p,i%2?'cbt-p':key?'cbt-g':'cbt-s')})}
  else if(m[3])put(s,'cbt-p');else if(m[4])put(s,'cbt-g');else if(m[5])put(s,'cbt-o');else if(m[6])put(s,'cbt-n');
  else{var w=k==='sql'?s.toLowerCase():s,bol=/(^|\n|&& |\|\s|; )\s*$/.test(t.slice(Math.max(0,m.index-40),m.index));
   if(set.indexOf(w)>=0)put(s,'cbt-k');
   else if(k==='sh'&&bol&&!/\\\n\s*$/.test(t.slice(0,m.index)))put(s,'cbt-f');
   else if(k==='yaml'&&/^\s*:(\s|$)/.test(t.slice(last,last+3)))put(s,'cbt-g');
   else if(k!=='sh'&&k!=='txt'&&k!=='http'&&t[last]==='(')put(s,'cbt-f');
   else put(s)}}
 put(t.slice(last));
 var L=[[]];out.forEach(function(x){x[0].split('\n').forEach(function(p,i){if(i)L.push([]);if(p)L[L.length-1].push([p,x[1]])})});
 return L}
var html=function(tk){return tk.map(function(x){return x[1]?'<i class="'+x[1]+'">'+esc(x[0])+'</i>':esc(x[0])}).join('')};
function line(tk,n,k,o){
 var raw=tk.map(function(x){return x[0]}).join(''),i=(raw.match(/^ */)||[''])[0].length,note='',cls='cb-l '+(o||''),z=tk[tk.length-1];
 if(z&&z[1]==='cbt-c'&&raw.trim()!==z[0].trim()&&!/^\/\*|noqa|type:/.test(z[0])){
  note=z[0].replace(/^(#|--|\/\/)+\s*/,'');tk=tk.slice(0,-1);
  if(tk.length){var y=tk[tk.length-1];tk[tk.length-1]=[y[0].replace(/\s+$/,''),y[1]]}}
 if(note)cls+=' cbq-hn';
 return '<div class="'+cls+'" style="--i:'+Math.min(i,16)+'"><span class="cbq-g" aria-hidden="true">'+n+'</span><code>'+(html(tk)||'')+'</code>'+(note?'<span class="cbq-note">'+esc(note)+'</span>':'')+'</div>'}
function shell(t,after){var cont=false;
 return scan(t,'sh').map(function(tk,i){var raw=tk.map(function(x){return x[0]}).join(''),com=/^\s*#/.test(raw),mark='';
  if(after&&!i)return line([[raw,'cbt-c']],'','sh','cbq-w');
  if(raw.trim()&&!cont&&!com&&!/^\s/.test(raw)&&!/^(done|fi|esac|\}|\)|do|then|else)\b/.test(raw))mark='$';
  cont=/\\$/.test(raw)||(cont&&!raw.trim());
  if(/^\$ /.test(raw)&&tk[0])tk[0]=[tk[0][0].replace(/^\$ /,''),tk[0][1]];
  return line(tk,mark,'sh',com?'cbq-c':/^\w*EOF|<<-?\s*['"]?\w+['"]?/.test(raw)&&!mark||/<</.test(raw)?'cbq-w':mark?'cbq-p':'')})}
/* split a long file into chapters: at top-level code after a blank line, or where an author put a note */
/* put each label on the part it describes: the file, or the commands before and after it. One miss drops them all */
function place(segs,key){
 var A=segs.map(function(){return []});
 function walk(N,from,to){var p=0,si,R=[];for(si=from;si<to;si++)segs[si][1].split('\n').forEach(function(l,i){if(p<N.length&&l.indexOf(N[p].at)===0){R.push([si,{a:i,t:N[p].t,say:N[p].say}]);p++}});
  if(p===N.length&&p>2)R.forEach(function(x){A[x[0]].push(x[1])})}
 if(NOTES[key])walk(NOTES[key],0,segs.length);
 else segs.forEach(function(s,si){var N=s[3]&&(NOTES[key+'/'+s[3]]||NOTES[s[3]]);if(N)walk(N,si,si+1)});
 return A}
function part(R,L,C,isFile,from){
 if(!C.length)return '<div class="cb-v">'+R.join('')+'</div>';
 if(isFile)C[0].a=0;
 return (C[0].a?'<div class="cb-v">'+R.slice(0,C[0].a).join('')+'</div>':'')+'<div class="cb-cs">'+C.map(function(c,j){var b=j+1<C.length?C[j+1].a:L.length,e=b;while(e>c.a+1&&!L[e-1].trim())e--;
  return '<div class="cb-ch cbq-on"><button type="button" aria-expanded="true"><span class="cbq-no">'+(from+j+1)+'</span><span class="cbq-t">'+esc(c.t)+'</span>'+(isFile?'<span class="cbq-ln">'+(c.a+1)+(e>c.a+1?'–'+e:'')+'</span>':'')+'</button>'+(c.say?'<p class="cbq-say">'+esc(c.say)+'</p>':'')+'<div>'+R.slice(c.a,e).join('')+'</div></div>'}).join('')+'</div>'}
var NOTES={};try{NOTES=JSON.parse(document.getElementById('cb-notes').textContent)}catch(e){}
var VAL={};try{VAL=JSON.parse(localStorage.getItem('lb-values')||'{}')||{}}catch(e){}
var ALL=[];
/* one page wraps every line in its own block, with no line breaks in the text */
function text(p){var k=p.children;return k.length>1&&p.textContent.indexOf('\n')<0&&k[0].className==='ln'?Array.from(k).map(function(x){return x.textContent.replace(/^ $/,'')}).join('\n'):p.textContent}
function fillin(t){return t.replace(/\bYOUR[_-][A-Za-z0-9_-]+/g,function(p){return VAL[p]||p})}
function render(b){
 var t=text(b.pre).replace(/\s+$/,'');
 if(t===b.last)return;b.last=t;
 var k=(NOTES.lang||{})[b.key]||EXT[b.pre.dataset.lang]||guess(t),segs=[],L=t.split('\n'),i=0,buf=[],files=[];
 if(k==='sh'){for(;i<L.length;i++){var m=L[i].match(/<<-?\s*(['"]?)(\w+)\1/),e=m?L.indexOf(m[2],i+1):-1;
   if(m&&e>0){var body=L.slice(i+1,e),fn=(L[i].match(/>\s*([\w.\/~-]+)/)||[])[1],fk=fn?EXT[fn.split('.').pop()]||guess(body.join('\n')):/python/.test(L[i])?'py':/psql|duckdb|sqlite|bq |sql/.test(L[i])?'sql':guess(body.join('\n'));
    buf.push(L[i]);segs.push(['sh',buf.join('\n')]);files.push(fn||'');segs.push(['file',body.join('\n'),fk,fn]);buf=[L[e]];b.eof=1;i=e}
   else buf.push(L[i])}
  if(buf.length)segs.push(['sh',buf.join('\n')])}
 else segs=[['file',t,k,'']];
 var only=files.length===1&&files[0],mainf=segs.filter(function(s){return s[0]==='file'})[0],inl=files.length===1&&!only,show=files.length===1&&mainf?mainf[2]:k,n=0,h='';
 var A=place(segs,b.key);
 segs.forEach(function(s,si){var Q=s[1].split('\n'),isF=s[0]==='file',R=isF?scan(s[1],s[2]).map(function(x,i){return line(x,i+1,s[2],/^\s*(#|--|\/\/)/.test(Q[i])?'cbq-c':'')}):shell(s[1],si>0);
  if(isF&&files.length>1&&s[3])h+='<div class="cb-f">File: <b>'+esc(s[3])+'</b></div>';
  h+=part(R,Q,A[si],isF,n);n+=A[si].length});
 b.el.dataset.k=show;var hint=(NOTES.file||{})[b.key];
 var cl=mainf&&k==='sh'?mainf[1].split('\n').length:L.length;
 b.badge.textContent=BADGE[show];b.name.textContent=only||hint||b.label||NAME[show]+(inl?', run from the terminal':'');
 b.meta.textContent=hint&&!only?cl+' lines. Save as '+hint:only?cl+(cl===1?' line':' lines')+(/>>\s*[\w.\/~-]+/.test(segs[0][1])?'. Copy adds to the file':'. Copy saves the file')+(segs.length>2&&segs[2][1].split('\n').slice(1).join('').trim()?' and runs it':''):L.length>5&&k!=='sh'?cl+' lines':'';
 b.all.hidden=b.plain.hidden=!n;b.all.textContent='Outline';
 b.view.innerHTML=h;
 var ps=Array.from(new Set((b.orig.match(/\bYOUR[_-][A-Za-z0-9_-]+/g)||[]))).filter(function(p){return !/KEY|SECRET|TOKEN|PASS|CRED/i.test(p)});
 if(ps.length&&!b.inp){b.inp=document.createElement('div');b.inp.className='cb-in';
  b.inp.innerHTML='<span>Your values, kept on this computer:</span>'+ps.map(function(p){return '<label>'+esc(p.replace(/^YOUR[_-]/,'').replace(/[_-]/g,' ').toLowerCase())+'<input data-p="'+esc(p)+'" placeholder="'+esc(p)+'" value="'+esc(VAL[p]||'')+'" autocomplete="off" spellcheck="false"></label>'}).join('');
  b.el.insertBefore(b.inp,b.view)}}
function setup(el,i){
 var pre=el.querySelector('pre'),btn=el.querySelector('.cpy,.cp');if(!pre||el.classList.contains('cb'))return;
 var lbl=el.querySelector('.chd .lbl'),b={el:el,pre:pre,i:i,key:'#'+(i<0?pre.id:i),orig:text(pre),label:lbl?lbl.textContent:''};
 el.classList.add('cb');pre.classList.add('cb-src');
 var h=document.createElement('div');h.className='cb-h';h.innerHTML='<span class="cb-b" aria-hidden="true"></span><span class="cb-n"></span><span class="cb-m"></span><span class="cb-x"></span>';
 b.badge=h.children[0];b.name=h.children[1];b.meta=h.children[2];
 var x=h.children[3];b.all=document.createElement('button');b.all.type='button';b.plain=document.createElement('button');b.plain.type='button';b.plain.className='cb-pl';x.appendChild(b.plain);x.appendChild(b.all);
 b.plain.addEventListener('click',function(){var y=h.getBoundingClientRect().top;mode(!PLAIN);scrollBy(0,h.getBoundingClientRect().top-y)});
 b.view=document.createElement('div');
 el.insertBefore(h,el.firstChild);pre.parentNode.insertBefore(b.view,pre);
 if(/\bYOUR[_-]/.test(b.orig)&&fillin(b.orig)!==b.orig)pre.textContent=fillin(b.orig);
 render(b);
 var o=el.nextElementSibling;if(!o&&el.parentNode.tagName==='DETAILS')o=el.parentNode.nextElementSibling;if(o&&!o.classList.contains('xout')&&o.tagName==='P')o=o.nextElementSibling;
 if(o&&!o.classList.contains('xout'))o=null;
 if(o&&NOTES.predict&&NOTES.predict['#'+i])ask(o,NOTES.predict['#'+i]);
 if(o&&o.cbk==='r'&&o.querySelector('pre')&&el.querySelector('.cb-l.cbq-p')){
  var r=document.createElement('button');r.type='button';r.textContent='Replay';r.title='Replays the output printed below. Nothing runs on your computer.';r.setAttribute('aria-label','Replay the output shown below');x.appendChild(r);
  r.addEventListener('click',function(){replay(b,o)})}
 if(btn)x.appendChild(btn);if(lbl)el.querySelector('.chd').style.display='none';
 b.all.addEventListener('click',function(){var open=b.all.textContent!=='Outline';el.querySelectorAll('.cb-ch').forEach(function(c){tog(c,open)});b.all.textContent=open?'Outline':'Show code'});
 b.view.addEventListener('click',function(e){var q=e.target.closest('.cb-ch>button');if(q)tog(q.parentNode,!q.parentNode.classList.contains('cbq-on'))});
 el.addEventListener('input',function(e){var p=e.target.dataset&&e.target.dataset.p;if(!p)return;var v=e.target.value.trim();if(v)VAL[p]=v;else delete VAL[p];
  try{localStorage.setItem('lb-values',JSON.stringify(VAL))}catch(_){}
  ALL.forEach(function(a){if(a.orig.indexOf(p)>=0){a.pre.textContent=fillin(a.orig);render(a);if(a.inp)a.inp.querySelectorAll('input').forEach(function(q){if(q.dataset.p===p&&q!==e.target)q.value=VAL[p]||''})}})});
 /* pages that swap the snippet text themselves keep working */
 new MutationObserver(function(){var t=text(b.pre);if(t!==fillin(b.orig))b.orig=t;render(b)}).observe(pre,{childList:true,characterData:true,subtree:true});
 ALL.push(b)}
function tog(c,on){c.classList.toggle('cbq-on',on);c.firstChild.setAttribute('aria-expanded',on)}
function kind(s){return /illustrat|not run/i.test(s)?'i':/\breal\b|\bran\b|captured|^actual output|from (?:the|our|a) (?:test )?run|run for this page/i.test(s)||NOTES.outputs==='recorded'?'r':''}
function out(o){var lb=o.querySelector('b');o.cbk=kind(lb?lb.textContent:'');if(lb&&o.cbk){var t=lb.textContent,ch=document.createElement('span');ch.className='cb-pv'+(o.cbk==='i'?' cbq-il':'');ch.textContent=o.cbk==='r'?'Recorded':'Example only';ch.title=o.cbk==='r'?'Copied from a real run. Your numbers may differ.':'Written from the documentation, not from a run.';o.insertBefore(ch,o.firstChild);
  if(/^(Expected|Real output|Output|Illustrative|Expected output|Actual output)\s*(\(?(illustrative|real run|real output|captured|captured run|from a real run|from the run|from the test run|from our run|ran)\)?|from a real run|from our run)?$/i.test(t.trim()))lb.textContent=o.cbk==='r'?'Output':'Expected output'}
 var p=o.querySelector('pre');if(!p||p.id||p.children.length)return;o.classList.add('cb-o');
 p.innerHTML=p.textContent.replace(/\s+$/,'').split('\n').map(function(l){return '<span class="cbq-ol">'+esc(l).replace(/(^|[\s(=:])(\d[\d,]*(?:\.\d+)?(?: ?(?:ms|s|MB|GB|KB|%|x))?)(?=$|[\s,;.)])/g,'$1<i>$2</i>')+'\n</span>'}).join('')}
/* guess first, then the printed output */
function lbMix(n){var p=[],i,j,t;for(i=0;i<n;i++)p.push(i);for(i=n-1;i>0;i--){j=Math.floor(Math.random()*(i+1));t=p[i];p[i]=p[j];p[j]=t}return p}
function ask(o,q){var d=document.createElement('div');d.className='cb-q';d.setAttribute('role','group');d.setAttribute('aria-label','Guess before you look');
 d.innerHTML='<p><b>Before you look:</b> '+esc(q.q)+'</p><div>'+lbMix(q.options.length).map(function(i){var t=q.options[i];return '<button type="button" data-i="'+i+'">'+esc(t)+'</button>'}).join('')+'<button type="button" class="cbq-skip">Just show me</button></div><p class="cbq-why" aria-live="polite"></p>';
 o.parentNode.insertBefore(d,o);o.classList.add('cbq-hid');
 d.addEventListener('click',function(e){var b=e.target.closest('button');if(!b||d.done)return;d.done=1;o.cbshow();
  var i=b.dataset.i;d.querySelectorAll('button').forEach(function(x){if(x.dataset.i===String(q.answer))x.classList.add('cbq-ok');else if(x===b&&i!==undefined)x.classList.add('cbq-no2');if(x.classList.contains('cbq-skip'))x.hidden=true;else x.setAttribute('aria-disabled','true')});
  d.querySelector('.cbq-why').textContent=(i===undefined?'':+i===q.answer?'Yes. ':'Not this time. ')+q.why});
 o.cbshow=function(){o.classList.remove('cbq-hid');d.done=1}}
var PLAIN=false;try{PLAIN=localStorage.getItem('lb-plain')==='1'}catch(e){}
function mode(p){PLAIN=p;try{localStorage.setItem('lb-plain',p?'1':'0')}catch(e){}paint()}
function paint(){document.documentElement.classList.toggle('cb-plain',PLAIN);document.querySelectorAll('.cb-pl').forEach(function(b){b.textContent=PLAIN?'Guided':'Plain';b.title=PLAIN?'Show the labels and notes again':'Hide the labels, show the original code as one block'})}
function replay(b,o){if(o.cbshow)o.cbshow();
 if(b.tm)b.tm.forEach(clearTimeout);b.tm=[];
 var P=b.el.querySelectorAll('.cb-v:last-child .cb-l.cbq-p'),O=o.querySelectorAll('.cbq-ol');if(still.matches||!O.length)return o.scrollIntoView({block:'nearest'});
 o.scrollIntoView({block:'nearest',behavior:'smooth'});
 O.forEach(function(x){x.classList.remove('cbq-go')});o.classList.add('cbq-run');
 P.forEach(function(p,i){p.classList.remove('cbq-ty');void p.offsetWidth;if(!i||P.length<5)p.classList.add('cbq-ty')});
 b.tm.push(setTimeout(function(){P.forEach(function(p){p.classList.remove('cbq-ty')})},800));
 var gap=Math.min(260,2200/O.length);
 O.forEach(function(x,i){b.tm.push(setTimeout(function(){x.classList.add('cbq-go')},850+i*gap))});
 b.tm.push(setTimeout(function(){o.classList.remove('cbq-run')},1200+O.length*gap))}
function safe(el,i){try{setup(el,i)}catch(e){el.classList.remove('cb');var p=el.querySelector('pre');if(p)p.classList.remove('cb-src');el.querySelectorAll('.cb-h').forEach(function(h){var c=h.querySelector('.cpy,.cp');if(c)el.insertBefore(c,p);h.remove()});console.error('code block '+i+': '+e.message)}}
/* some pages add snippets after a click */
document.addEventListener('click',function(){setTimeout(function(){var n=document.querySelectorAll('.snip:not(.cb)');n.forEach(function(e){safe(e,9999)});if(n.length)paint()},30)});
function go(){document.querySelectorAll('.xout').forEach(out);document.querySelectorAll('.snip').forEach(safe);document.querySelectorAll('.code>pre.cd').forEach(function(p){if(p.id!=='kcode'&&p.parentNode.querySelector('.chd'))safe(p.parentNode,-1)});paint()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();
})();
