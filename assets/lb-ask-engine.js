/* LBAsk: answers questions from the course pages. No model, no network.
   Everything it shows is cut straight out of the page's knowledge file (kb/<slug>.json).
   LBAsk.create({page, course}) -> { ask(text, state), suggest(), setCourse(list) }

   How an answer is made
   1. words     the question becomes stems; fillers go, typos are mended, acronyms and synonyms are added
   2. intent    what is / why / how / compare / numbers / code / trouble / clouds / quiz / summary ...
   3. search    BM25F over headings, questions, names and body, then boosts for phrases and intent
   4. honesty   the important words must be in the passage, or we say the page doesn't cover it
   5. trim      the sentences or rows that answer the question, never the whole section */
(function (root) {
'use strict';

// ---------------------------------------------------------------- words
const list = s => s.split(/\s+/).filter(Boolean);
const STOP = new Set(list(`a an the this that these those there here it its itself they them their he she his her we us our you your yours i me my mine is are was were be been being am
 do does did doing done have has had having will would shall should can could may might must of in on at to from by for with without into onto over under about as and or but if then than so
 because what whats which who whom whose when where why how hows not no nor too very just also only even ever any some such each every both either neither all own same other another
 im ive id dont doesnt didnt isnt arent wasnt werent cant couldnt wont wouldnt shouldnt lets please pls plz hey ok okay um uh well like really actually basically simply kinda sorta bit gonna wanna
 u ur r tell explain describe define meaning mean means meant show give want know understand understanding say says said talk talks talking answer teaches teach taught covers cover wants wanted
 thing things stuff something anything everything someone anyone page lesson section course module topic chapter get gets got getting go goes going went gone let see look help up down out off again once now still yet etc eg ie vs versus
 wat wot wats whts abt bout thx cuz coz tho teach learn exactly concept term word words term's quick quickly short briefly brief detail details much many long often maybe possible`));
// Words that carry little on their own: they count, but missing one isn't fatal.
const SOFT = new Set(list(`use using used work works working happen happens happened happening need needs needed make makes made take takes took come comes difference differ different compare comparison
 better best good bad right wrong way ways example examples instance case cases kind kinds type types part parts piece number numbers value values set sets setting settings put keep real world real-world
 help helps start starts stop stops run runs running run time times problem problems issue issues reason reasons purpose point important importance matter matters care useful actually pros cons
 advantage advantages disadvantage disadvantages benefit benefits drawback drawbacks tradeoff tradeoffs tradeoff's choose pick decide prefer recommended recommend simple simply terms big small new old first second third last
 people person user users system systems inside internally hood does behind basic basics overview step steps process handle handles handled common main typical typically usually default defaults limit limits change changes
 sometimes sometime never always often told wants seems seem seemed really just also already ever mostly suddenly lately later earlier whole entire bunch lot lots every each anymore somehow somewhere leaves leave gone found finds wonder wondering sure expect expected supposed should must cannot try keeps possible avoid prevent fix solve solution happens cost costs high low more less one two three between while during after before per percent ms sec seconds minutes actual instead side line list live lives last lasts ask asks asking question questions enable enables enabled write turn turned configure configured install`));
// Everyday words that aren't typos of anything we teach.
const PLAIN = new Set(list(`capital france paris london poem poet song joke story stock stocks buy sell weather today tomorrow yesterday football cricket movie film music game games recipe cook food dinner lunch
 president minister country city river mountain love life dog cat car house money salary job resume cover letter holiday birthday wedding doctor health medicine bitcoin crypto invest dating girlfriend boyfriend
 planet moon mars sun star water tree flower color colour blue green yellow pink happy sad angry sleep hungry tired friend mother father brother sister child school college exam homework hotel flight train
 draw sing dance play watch eat drink walk swim translate french german spanish hindi chinese world war history king queen god religion bible politics election vote
 cake bread milk coffee tea pizza horse bird fish elephant snake actor singer band guitar piano olympics soccer tennis basketball`));

// Course words that look like a typo of another course word. Made by: node ask.mjs --taught
const TAUGHT = new Set(list(`about ack act add adl after agre alik aliv alon along alter among analyst analytic analyz apis app applicat aren argv ask attach auth auto automatic autoscal autoscaler back backend balancer bank bas beam beat becam becom begin behaviour being best beta bit black blind blob block blog book break bring broker browser burst bursti busi buy byt cach calculator call caller cam capacitor card careful cas cast catch caus cell chanc chang charg chart chat choos class claus clean clear click clock clos cod cold collect com commit compact compar compatibl compil complet composit comput concurrenci concurrent condit conf conn connect connector consistenci consistent constraint consumer container content context continuous contract copi cor cost could couldn count counter cours crash curl cut dat data day dead decid decod deliveri depend depth desc desk detect dict die died differenc different direct directori disk div doc doe doesn doing dot down drag draw drawn drift driv driven driver dual easi east edit emit engineer entra entri evaluat even event ever everi except execut exist exit experimental expir expiri extra fact factor fail fak fall fast feed fell field fil fill fin find fir fiv fix flag flat flight flip floor flush folder forc forget form fre from full fulli gain gat generat giv good grant grep grey grow guess half hand handl hard hash hasn hav head health healthi heap help hid hit hiv hold hom idea idempotent info ingest inject integrat internal interval into intro issu item json kill knob know known lack lak lan land larg larger last lat later layer leak lean learn leas least leav left less let level librari lif lift lik lin link list lit liv load lock log logic login longer look loop los loss loud lower luck mad main mak manag manager map march mark marker mask master match math matter mean meant mechanism mod model mor most mov multip must nam nativ never newer next nin nod nois noisi non not older one open operat operator optimiz optimizer order outlin overwrit overwritten own owner pack pag paid pair parameter pars parser part parti partit pass past patch path paus pay percentag photon pick pil pin pink plac plain plan planner play plus point pointer poll pool port posit possibl post postgresql preset prevent print prob process prod produc producer product project protect prov publish pull pur put quiet quiz quot quota rac rais rank rar rat rather reach read reader readi real rebuild rebuilt receiv record recoveri reduc refus reli remot remov rent replac replay repli replicat repo reset rest retir retri retrieval return reus rewrit rewritten ris risk rol roll room root rout router rul saf safeti sal sam sampl sav say scal scan schedul scheduler schema scop scor see seed seen self send seri serv server set seven shap shar shard shelf shell ship shop short should show shown sid simpl simulator sit siz skip sleep slic slider slip slot slow slower small som someth sort spac span spanner spar spark spars speed spend spik spiki spill split spot spread stabl stack stag stal stall stand start stat status stay step stick still stop stor stori str stream strict strong stronger struct styl successfulli suit swap tab tabl tag tail tak taken talk task teal team tell temporari term test text than that them then ther thes they thin thing think this thos though thre thread through throw tick tie tied tier tim timer tini titl token told took tool trac track trad trail train transact transactional transform transformer trap tray tre treat tri trial trick trip tru tun turn typ typic unit uniti use used user valu vari vcpu veri wait walk wall want warm warn wasn week weight well went wer weren west wher wherever whil whol whos wid width will wir with word work worker world wors worst would writ writer`));

const PAST = { kept: 'keep', ran: 'run', wrote: 'write', written: 'write', sent: 'send', built: 'build', lost: 'lose', chose: 'choose', chosen: 'choose', broke: 'break', broken: 'break', held: 'hold', found: 'find', guaranteed: 'guarantee', care: 'careful', cares: 'careful', grew: 'grow', saw: 'see', gave: 'give', given: 'give', stuck: 'stick', froze: 'freeze', frozen: 'freeze', hung: 'hang' };
const stems = new Map();
function stem(w) {
  let s = stems.get(w); if (s !== undefined) return s;
  s = PAST[w] || w;
  if (!/[\d_.]/.test(s) && s.length > 3) {
    if (/ies$/.test(s) && s.length > 4) s = s.slice(0, -3) + 'y';
    else if (/(sses|shes|ches|xes|zes)$/.test(s)) s = s.slice(0, -2);
    else if (/s$/.test(s) && !/(ss|us|is|ous)$/.test(s)) s = s.slice(0, -1);
    const cut = (re, n, min) => { if (re.test(s) && s.length - n >= min) { s = s.slice(0, -n); return true; } return false; };
    if (cut(/[a-z]{3}ing$/, 3, 3) || cut(/[a-z]{2}[^e]ed$/, 2, 3)) { if (/([bdgmnprt])\1$/.test(s)) s = s.slice(0, -1); }
    cut(/ically$/, 4, 4) || cut(/ally$/, 4, 4) || cut(/[^l]ly$/, 2, 4);
    cut(/isation$|ization$/, 5, 3) || cut(/ation$/, 3, 4) || cut(/[ts]ion$/, 3, 4) || cut(/ement$/, 4, 5) || cut(/ment$/, 4, 5);
    cut(/ise$|ize$/, 1, 4); if (/is$/.test(s) && s.length > 5) s = s.slice(0, -1) + 'z';
    cut(/e$/, 1, 3); if (/[^aeiou]y$/.test(s)) s = s.slice(0, -1) + 'i';
  }
  stems.set(w, s); return s;
}
// "state.backend.type", "maxPollRecords", "copy-on-write": keep the whole and the parts.
const WORD = /[A-Za-z0-9_][A-Za-z0-9_.$\/-]*[A-Za-z0-9_]|[A-Za-z0-9_]/g;
const split = new Map();
function pieces(raw) {
  let r = split.get(raw); if (r) return r;
  const low = raw.toLowerCase(); r = [];
  const parts = raw.split(/[^A-Za-z0-9]+/).flatMap(x => /[a-z][A-Z]/.test(x) && x.length > 5 ? x.replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(' ') : [x]).filter(Boolean);
  parts.forEach(x => r.push(stem(x.toLowerCase())));
  if (parts.length > 1 && parts.length < 7) r.push(/[^a-z0-9]/.test(low) ? low.replace(/[^a-z0-9]/g, '') : stem(low));
  if (split.size < 60000) split.set(raw, r); return r;
}
const clean = s => s.replace(/\b(exactly|at least|at most)[ -]once\b/gi, (m, x) => x.replace(' ', '') + 'once').replace(/[‘’]/g, "'").replace(/'(s|re|ll|ve|d|m|t)\b/gi, (m, x) => x.toLowerCase() === 't' ? 't' : ' ');
function toks(s) { const out = []; const m = clean(s || '').match(WORD); if (m) for (const w of m) { const p = pieces(w); for (let i = 0; i < p.length; i++) out.push(p[i]); } return out; }
const key = s => { const t = toks((s || '').replace(/\([^)]*\)/g, ' ')); return t.filter((x, i) => !(i && t.length > 2 && x.length > 6 && t.slice(0, i).join('') === x)).filter(x => !/^(the|a|an)$/.test(x)).join(' '); };

// One shared table. Words in a row mean about the same thing here; "a b" is a phrase.
const SYN = {}; const syn = (a, b, w) => { const k = a.includes(' ') ? a : stem(a); (SYN[k] = SYN[k] || []).push([b.split(' ').map(stem), w]); };
`cost price pricing expensive cheap money bill billing charge fee pay
fast speed quick performance faster
slow slower latency lag delay sluggish
fail failure crash error outage die dies died broken down
error exception
limit maximum max cap quota ceiling
delete remove erase purge
duplicate duplicates dup dupe dedup deduplicate twice
login signin sign-in authentication
permission permissions access authorization privilege role
secret credential password token key
parallel concurrent concurrency simultaneous
replica replicas copy copies
restore recover recovery resume
shrink reduce decrease lower
grow increase raise scale
schedule scheduler cron
monitor monitoring observe alert detect
throttle throttling 429
timeout expire expires
stuck hang hangs hung frozen freeze freezes block blocks blocked
late lateness delayed
cache cached caching
test testing tests
wrong mistake pitfall trap gotcha
deploy deployment ship release rollout
rollback revert undo
store save persist keep
folder directory
skip prune pruning
small tiny
predicate filter filters where
halt stop
pushdown prune pruning
hallucinate hallucination invent
accuracy quality
message record event
vm machine instance`.split('\n').forEach(l => { const g = l.trim().split(' '); g.forEach(a => g.forEach(b => { if (stem(a) !== stem(b.replace(/-/g, ''))) syn(a, b.replace(/-/g, ' '), .6); })); });
`k8s=kubernetes|nacl=network acl|nacl=acl|sg=security group|igw=internet gateway|pg=postgres|pg=postgresql|postgres=postgresql|postgresql=postgres|bq=bigquery|gcs=cloud storage|adls=azure data lake|mor=merge on read|cow=copy on write|dv=deletion vector|isr=in sync replica|llm=language model|llm=model
rag=retrieval augmented generation|ttl=time to live|cdc=change data capture|etl=pipeline|oom=out of memory|oom=memory|qps=requests per second|rps=requests per second|tf=terraform|iac=infrastructure as code|iac=terraform|sa=service account
wif=workload identity federation|lb=load balancer|psc=private service connect|pit=point in time|eos=exactly once|dlq=dead letter queue|dlq=dead letter|dl=dead letter|aqe=adaptive query execution|dag=directed acyclic graph|wal=write ahead log|occ=optimistic concurrency
mtls=mutual tls|jwt=token|sse=server sent events|ann=approximate nearest neighbor|cas=compare and swap|gil=global interpreter lock|sd=streaming|db=database|dbs=database|repo=repository|auth=authentication|auth=sign in|authn=authentication|authz=authorization|env=environment|config=configuration|config=setting
perf=performance|prod=production|msg=message|msgs=message|ts=timestamp|param=parameter|infra=infrastructure|ci=pipeline|obs=observability|eval=evaluation|embed=embedding|finetune=fine tuning|finetuning=fine tuning|lora=low rank|quant=quantization|ft=fine tuning
aws=amazon|gcp=google cloud|google=gcp|azure=microsoft|s3=object storage|spark=pyspark|lakehouse=iceberg|shuffle=exchange|watermark=event time|grounding=grounded|jailbreak=prompt injection|vpc=network|tb=tib|gb=gib|mb=mib`.replace(/\n/g, '|').split('|').forEach(x => { const [a, b] = x.split('='); syn(a, b, /^(llm|etl|jwt|sse|ci|aws|s3|lakehouse|shuffle|watermark|oom|sd|vpc|spark)$/.test(a) ? .5 : .95); });

const PLAINHEAD = new Set(list('data table file model system process function algorithm technique pattern method feature service mode concept object tool gateway').map(stem));

const CLOUDS = { aws: /\b(aws|amazon|lambda|s3|ec2|ecs|eks|kinesis|redshift|glue|dynamodb|bedrock|msk|mwaa|athena|emr)\b/i, gcp: /\b(gcp|google( cloud)?|bigquery|cloud run|gke|pub\/sub|dataflow|dataproc|vertex|gcs|spanner|composer)\b/i, azure: /\b(azure|microsoft|adls|aks|synapse|fabric|cosmos|event hubs?|adf|entra)\b/i };
const CLOUDQ = { aws: /\b(aws|amazon)\b/i, gcp: /\b(gcp|google cloud|google)\b/i, azure: /\b(azure|microsoft)\b/i };
const CLOUDNAME = { aws: 'AWS', gcp: 'GCP', azure: 'Azure' };

// ---------------------------------------------------------------- intent
const INTENTS = [
  ['hello', /^\s*(hi+|hello|hey+|yo|good (morning|afternoon|evening)|hiya|namaste)( there| all| bot)?[\s!.,]*$/i],
  ['thanks', /^\s*(ok(ay)?[ ,]*)?(thanks?|thank you|thx|ty|cheers|great|got it|perfect|awesome|nice|cool|makes sense|that helps?|super|bye|goodbye)( (you|so much|a lot|a ton|very much|thanks|man|mate|bot))*[\s!.]*$/i],
  ['help', /^\s*(help|help me|\?+|what can (you|i) (do|ask)( here)?|how (do|can) i use (this|you)( chat)?|who are you|what are you|are you (an )?(ai|human|bot|chatgpt|claude)|is this (an )?ai)[\s?!.]*$/i],
  ['quiz', /\b(quiz|test) (me|myself|my)\b|\bquiz\b(?! (answer|section))|\b(ask me|give me) (a|some|another|one)? ?(practice )?questions?\b|^\s*(next|another) question\b/i],
  ['summary', /\b(summar(y|ise|ize)|tl;?dr|recap|key (points|takeaways|ideas)|takeaways?|main (points?|ideas?)|in a nutshell|gist|overview of (this|the) (page|lesson)|what('?s| is| does) (this|the) (page|lesson|module|course|site)( all)?( about| cover| teach)?|what (will|do|did) i learn|what should i (remember|take away))\b/i],
  ['next', /\b(what('?s| is| should i (read|do|learn|study))? next|where (do|should) i go (next|from here)|next (page|lesson|module|topic)|read next|after this|what (should|do|can) i (read|learn|study|do) (after|next)\b.*)/i],
  ['prereq', /\b(pre-?req\w*|before (this|reading|starting)|(need|have) to know (first|before)|what (do|should) i (need|know|learn|read) (first|before)|where (do|should) i (start|begin)|(start|begin) (here|with|from)\b.*\?|new to (this|data)|which page (first|to start))/i],
  ['compare', /\b(vs\.?|versus|difference|differences|differ|differs|compare|compared|comparison|better than|instead of|rather than|or should i|which (one )?is (better|faster|cheaper)|same as)\b/i],
  ['proscons', /\b(pros|cons|advantages?|disadvantages?|benefits?|drawbacks?|downsides?|upsides?|trade-?offs?|worth it|when (should|would|do) (i|you|we) (not )?(use|choose|pick|avoid)|when to (use|avoid|choose)|should (i|we) use)\b/i],
  ['trouble', /\b(go(es)? wrong|went wrong|fail(s|ed|ing|ure|ures)?|breaks?|broke|broken|crash(es|ed)?|incidents?|outages?|mistakes?|pitfalls?|gotchas?|debug|troubleshoot|symptoms?|root cause|why (is|are|does|did) (my|our)|not working|stuck|hangs?|error|too slow|bites?)\b/i],
  ['code', /\b(code|snippet|command|commands|script|syntax|cli|yaml|config file|terraform|sql for|query for|how do i (write|run) .*(query|sql|code|script|command|job)|example code|\bexamples?( (of|in|for)\b|\s*$)|show me the (sql|python|code|query|command))\b/i],
  ['where', /\b(does|do|is|are) (this|the) (page|course|lesson)\b.*\b(cover|talk|mention|explain|have|about)|\b(covered|mentioned) (here|on this page|in this course)\b|\bhow (do|can) i learn\b|\bi want to learn\b|\b(page|lesson|module) (on|about|for)\b|\bwhere (is|are|does|do i (learn|read|find|see)|can i (learn|find|read|see)|on (this|the) page|in (this|the))\b|\bwhich (section|page|part|lesson|module)\b/i],
  ['why', /\bwhy\b|\bwhat('?s| is) the (reason|point|purpose)\b|\bhow come\b|\bwhat for\b/i],
  ['howto', /\bhow (do|can|should|would|could) (i|we|you|one)\b(?! (much|many))|\bhow to\b|\bway to\b|\bsteps to\b/i],
  ['number', /\b(how (much|many|long|big|large|often|fast|slow|far|old|small)|what (size|limit|port|number|percentage|version)|default|defaults|limits?|max(imum)?|min(imum)?|quota|timeout|price|pricing|cost|costs|numbers|latency of|size of|rate of)\b/i],
  ['simple', /\b(eli5|like i'?m (a |an )?\w+( years? old)?|simple (terms|words|english)|simply|plain (words|english)|layman|for (a )?(beginners?|dummies)|analogy|metaphor|dumb it down|easy way|real[- ]life)\b/i],
  ['list', /\b(list|what are (the|some|all)|which (are|ones)|types? of|kinds? of|name (the|all|some)|steps? (to|of|for|in)|all the|stages|phases|components|options)\b/i],
  ['how', /\bhow\b|\bwhat happens\b|\bunder the hood\b|\binternally\b|\bwalk me through\b/i],
  ['define', /^\s*(so |ok |and |but )*(what|whats|what's|wat|who|define|explain|describe|meaning|tell me about|what does)\b|\b(meaning of|definition of|stand for|stands for|mean)\b/i]
];
const FOLLOW = {
  more: /^\s*(and |ok |yes |so )*(tell me |say |show me |give me )?(more|go on|continue|keep going|elaborate|expand|details?|more details?|deeper|go deeper|anything else|what else)( about (it|that|this))?( please| pls)?[\s?.!]*$/i,
  example: /^\s*(and |ok |can you )*(show|give|got|have|any|see)?( me)?( an?| some| the)? ?(real )?(example|examples|sample|demo|code|snippet|command)( of (it|that|this))?( please| pls)?[\s?.!]*$/i,
  ordinal: /\b(?:the )?(first|second|third|fourth|fifth|last|1st|2nd|3rd|4th|5th)( one| item| point| option| row| step)?\b/i
};
const OFF = /\b(poem|haiku|joke|song|lyrics|essay|recipe|weather|horoscope|football|cricket|lottery|girlfriend|boyfriend|president of|prime minister|capital of|stock(s)? (tip|price|market|advice)|(buy|sell|invest)\b.*\b(stocks?|shares|bitcoin|crypto)|invest in|who won|translate (this|that|it|to)|my homework|love you|marry me|meaning of life)\b/i;
const intentOf = t => { const ask = /^\s*(so |and |ok )*(what|whats|wat|why|who|when|where)\b/i.test(t) && !/\b(code|snippet|script|commands?|sql|examples?|syntax|show me|write)\b/i.test(t); for (const [k, re] of INTENTS) { if (k === 'code' && ask) continue; if (re.test(t)) return k; } return 'any'; };

// Which passages suit which question: [kinds, section kinds, boost]
const FIT = {
  define: { k: { def: 1.5, term: 1.6, text: 1, row: .5, code: .3, incident: .6, qa: .95, quiz: .7 }, s: { pieces: 1.2, sim: .8, next: .3, lab: .8 } },
  simple: { k: { def: 1.6, term: 1.4, caption: 1.15, code: .2, row: .6 }, s: { pieces: 1.4, recap: 1.2, beat: 1.15, deeper: .7, next: .3 } },
  why: { k: { qa: 1.25, text: 1.15, quiz: 1.15, code: .35, row: .9, incident: 1, def: .7, term: .5 }, s: { beat: 1.15, interview: 1.1, next: .3 } },
  how: { k: { caption: 1.2, text: 1.15, def: 1.1, qa: 1.1, code: .5, row: .65 }, s: { beat: 1.25, next: .3, sim: .85, options: .7 } },
  howto: { k: { code: .9, text: 1.1, list: 1.15, qa: 1.1, def: 1.05 }, s: { lab: 1.1, options: 1.15, beat: 1.1, next: .3 } },
  code: { k: { code: 1.9, text: .7, row: .7, def: .7, caption: .5 }, s: { lab: 1.15, next: .2 } },
  number: { k: { row: 1.3, code: .4, quiz: .9 }, s: { numbers: 1.35, options: 1.1, clouds: 1.05, next: .3 } },
  trouble: { k: { incident: 1.6, qa: 1.1, code: .5, list: 1.1 }, s: { incidents: 1.35, next: .2 } },
  proscons: { k: { qa: 1.3, row: 1.1, code: .3 }, s: { interview: 1.2, deeper: 1.1, options: 1.15, next: .3 } },
  compare: { k: { row: 1.2, qa: 1.2, code: .3 }, s: { clouds: 1.05, interview: 1.1, next: .3 } },
  list: { k: { list: 1.4, row: 1.1, caption: 1.15, code: .4 }, s: { next: .3 } },
  where: { k: { code: .4 }, s: { next: .2 } }, any: { k: { def: 1.2, term: 1.25, code: .55 }, s: { next: .25, sim: .85 } }
};

// ---------------------------------------------------------------- index
const measureFor = t => /how (long|old|often)|timeout|retention|ttl/i.test(t) ? /\d ?(ms|s|sec|seconds?|min|minutes?|h|hours?|d|days?|weeks?|months?)\b/i : /cost|price|pricing|how much/i.test(t) ? /[$€]/ : /how (big|large)|size/i.test(t) ? /\d ?(B|KB|MB|GB|TB|KiB|MiB|GiB|TiB|bytes|rows)\b/ : null;
const gist = s => [...new Set((clean(s).match(WORD) || []).filter(w => !STOP.has(w.toLowerCase())).flatMap(pieces))];
const plainWords = s => s.replace(/^In plain words:\s*/i, '');
function build(kb, home) { // one page -> its searchable pieces
  const docs = [], byId = {}, names = new Map();
  const push = (p, o) => { const d = Object.assign({ kb, p, k: p.k, sec: kb.secs[p.s] || kb.secs[0], name: '', q: p.q || '', h: p.h || '', body: '' }, o); docs.push(d); return d; };
  const name = (n, d) => { const k = key(n); if (!k || k.length < 2) return; if (!names.has(k)) names.set(k, []); names.get(k).push(d); };
  for (const p of kb.p) {
    let d; if (/^sources\b/i.test(p.h || '')) continue; // links, not lessons
    if (p.k === 'row') { d = push(p, { name: p.rows[0][1], body: p.rows.map(r => r[1]).join(' · '), cols: p.rows.map(r => r[0]).join(' ') }); d.rowName = true; name(p.rows[0][1], d); }
    else if (p.items) {
      const long = p.items.join('').length > 340 && p.k !== 'caption';
      if (long) p.items.forEach((t, n) => { const m = /^([^:.]{2,44}): /.exec(t) || /^([A-Z][^:.]{2,30})\. /.exec(t); d = push(p, { body: t, item: n, name: m ? m[1] : '' }); if (m) { d.label = true; name(m[1], d); } });
      else d = push(p, { body: p.items.join(' ') });
    } else if (p.k === 'code') d = push(p, { body: [plainWords(p.note || ''), (p.say || []).join(' '), p.code.slice(0, 900)].join(' ') });
    else if (p.k === 'def') { if (/^\d{2}[A-Z][a-z]/.test(p.h || '')) p.h = p.h.slice(2); d = push(p, { name: p.h || '', body: [p.t, p.like, ...(p.rows || []).map(r => r.join(' '))].filter(Boolean).join(' ') }); name(p.h, d); }
    else d = push(p, { body: p.t || (p.rows || []).map(r => r.join(' ')).join(' ') });
    if (d && !byId[p.i]) byId[p.i] = d;
  }
  docs.slice().forEach(d => { if (d.k === 'def' && /\s(and|or|\+|&|\/)\s|, /.test(d.name) && d.name.length < 50) d.name.split(/\s(?:and|or|\+|&|\/)\s|, /).forEach(x => { if (!names.has(key(x))) name(x, d); }); });
  for (const k in kb.terms || {}) {
    const t = kb.terms[k], card = (names.get(key(t.n)) || []).find(d => d.k === 'def');
    const d = push({ i: 'term:' + k, s: t.s === undefined ? (card ? card.p.s : 0) : t.s, k: 'term', h: t.n, t: t.d, a: card ? card.p.a : t.a || kb.secs[0].a, like: t.like || (card && card.p.like) || '' }, { name: t.n, body: t.d, card }); if (card) d.sec = card.sec;
    name(t.n, d); (t.alias || []).forEach(a => name(a, d));
    const par = /\(([A-Z][^)]{1,29})\)/.exec(t.n); if (par) name(par[1], d);
    const ws = t.n.split(/[\s-]+/).filter(x => /^[A-Za-z]/.test(x)); if (ws.length > 2 && ws.length < 6) name(ws.map(x => x[0]).join(''), d);
  }
  (kb.quiz || []).forEach((q, n) => { if (q.why) push({ i: 'quiz-' + n, s: q.s, k: 'quiz', h: kb.secs[q.s].h, q: q.q, t: q.why, a: q.at }, { body: q.why + ' ' + (q.o[q.a] || ''), quiz: n }); });
  if (kb.desc) { const d = push({ i: 'about', s: 0, k: 'about', h: kb.title, t: kb.desc, a: kb.secs[0].a }, { name: kb.title, body: kb.desc }); byId.about = d; name(kb.title, d); kb.title.split(/[:,]| and /).forEach((x, i) => i === 0 && name(x, d)); }
  (kb.curated && kb.curated.asks || []).forEach(c => c.p.forEach(id => { const d = byId[id]; if (d) (d.alsoQ = d.alsoQ || []).push(...c.q); }));
  const asks = (kb.curated && kb.curated.asks || []).flatMap(c => { const ds = c.p.map(id => byId[id]).filter(Boolean); return ds.length ? c.q.map(q => ({ w: gist(q), ds })) : []; });
  return { kb, docs, names, byId, asks };
}
const W = { name: 3.2, q: 2.4, h: 1.7, sec: .5, cols: .5, title: .35 };
function makeIndex(books, course) { // course: part of the whole course, so titles count
  const docs = books.flatMap(b => b.docs), post = new Map(), names = new Map(), heads = new Set();
  docs.forEach((d, i) => {
    const tf = new Map(); const put = (s, w) => { for (const t of toks(s)) heads.add(t), tf.set(t, (tf.get(t) || 0) + w); };
    const body = toks(d.body);
    for (const t of body) tf.set(t, (tf.get(t) || 0) + 1);
    const norm = 1 / (.55 + .45 * Math.min(4, body.length / 34)); tf.forEach((v, t) => tf.set(t, v * norm));
    put(d.name, d.label ? 2 : W.name); put(d.q, W.q); (d.alsoQ || []).forEach(q => put(q, W.q)); if (d.h !== d.name) put(d.h, W.h); if (d.sec.h !== d.h) put(d.sec.h, W.sec); if (d.cols) put(d.cols, W.cols);
    if (course || books.length > 1) put(d.kb.title, W.title);
    tf.forEach((v, t) => { let a = post.get(t); if (!a) post.set(t, a = []); a.push(i, v); });
  });
  books.forEach(b => b.names.forEach((v, k) => { if (!names.has(k)) names.set(k, []); names.get(k).push(...v); }));
  return { books, docs, post, names, heads, N: docs.length, seen: new Map() };
}
// how many passages use a word: counted over the whole course, even when only some pages are loaded
const df = (ix, t) => ix.df ? ix.df.get(t) || 0 : (ix.post.get(t) || []).length / 2;
const idf = (ix, t) => { const n = df(ix, t); return Math.log(1 + (ix.N - n + .5) / (n + .5)); };

// Damerau distance with an early stop.
function dist(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return 9;
  let p2 = [], p1 = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const c = [i]; let low = i;
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(p1[j] + 1, c[j - 1] + 1, p1[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
      c[j] = v; if (v < low) low = v;
    }
    if (low > max) return 9; p2 = p1; p1 = c;
  }
  return p1[b.length];
}

// ---------------------------------------------------------------- the engine
function create(opts) {
  const page = opts.page; const mine = build(page); const here = makeIndex([mine]);
  const homes = new Map();
  // The course is an index of every page (course statistics and what each page holds) plus the pages
  // fetched so far. A step that wants a page not fetched yet puts it in `need`, and ask() returns that list.
  const READ = 16; // pages a course-wide search reads
  let courseList = [], everywhere = null, idx = null; const got = new Map(), need = new Set();
  const want = slug => { if (slug !== page.slug && !got.has(slug)) need.add(slug); };
  function setCourse(c) {
    courseList = []; everywhere = null; idx = null; got.clear(); homes.clear(); if (!c || !c.words) return;
    const words = new Map(), sum = new Map(), heads = [];
    c.words.split('\n').forEach(l => { const [t, n, at] = l.split(' '); sum.set(t, parseInt(n, 10)); if (n.endsWith('!')) heads.push(t); words.set(t, at); });
    c.raw.split(' ').forEach(pieces); // typo mending searches every word of the course
    idx = { n: c.n, pages: c.pages, df: sum, heads, words, names: new Map(c.names.split('\n').map(l => l.split('\t'))) };
    courseList = c.pages.filter(k => k.slug !== page.slug);
  }
  function addPage(kb) { if (kb && kb.slug !== page.slug) { got.set(kb.slug, build(kb)); everywhere = null; homes.clear(); } }
  const all = () => {
    if (!courseList.length) return here;
    if (!everywhere) { everywhere = makeIndex([mine, ...courseList.map(k => got.get(k.slug)).filter(Boolean)], true); Object.assign(everywhere, { df: idx.df, N: idx.n, route }); idx.heads.forEach(t => everywhere.heads.add(t)); }
    return everywhere;
  };
  const postings = t => (idx.words.get(t) || '').split(',').filter(Boolean).map(x => x.split('.').map(n => parseInt(n, 36)));
  // which pages can hold the best passages: score each page by its best passage for every word
  function route(q) {
    const sum = new Map();
    for (const term of q.terms) {
      const best = new Map();
      for (const [seq, w] of term.alts) {
        let hits = null;
        for (const t of seq) { const m = new Map(postings(t).map(([i, v]) => [i, v / 10])); if (hits) m.forEach((v, i) => hits.has(i) ? m.set(i, Math.min(v, hits.get(i))) : m.delete(i)); hits = m; }
        if (hits) hits.forEach((v, i) => { const x = w * v / (1.1 + v); if (x > (best.get(i) || [0])[0]) best.set(i, [x, w]); });
      }
      best.forEach(([x, w], i) => { let e = sum.get(i); if (!e) sum.set(i, e = { s: 0, c: 0 }); e.s += x * term.w; e.c += term.w * Math.min(1, w + .25); });
    }
    const hard = q.hard.map(x => x.t);
    const rank = [...sum].map(([i, e]) => { const k = idx.pages[i], ti = ' ' + toks(k.title).join(' ') + ' ', n = hard.filter(t => ti.includes(' ' + t + ' ')).length; return [k.slug, e.s * (.35 + .65 * (q.total ? e.c / q.total : 0)) * (k.slug === 'index' ? .6 : n ? 1.3 + .3 * n / hard.length : 1)]; });
    rank.sort((a, b) => b[1] - a[1]).slice(0, READ).forEach(x => want(x[0]));
  }
  setCourse(opts.course);

  // ---- question -> weighted terms
  function known(ix, t) { return (ix.df || ix.post).has(t); }
  function mend(w, ixs) { // typo -> nearest word we teach
    if (w.length < 4 || PLAIN.has(w) || TAUGHT.has(stem(w)) || /\d/.test(w)) return null;
    const max = w.length < 9 ? 1 : 2;
    for (const ix of ixs) {
      if (ix.seen.has(w)) { if (ix.seen.get(w)) return ix.seen.get(w); continue; }
      let best = null;
      split.forEach((st, raw) => {
        const t = raw.toLowerCase(); if (st.length > 1 || t.length < 4 || Math.abs(t.length - w.length) > max || t[0] !== w[0] && t[1] !== w[0] && t.slice(1) !== w.slice(1) || !known(ix, st[0])) return;
        const d = dist(w, t, max); if (d > max) return;
        const sc = d - Math.min(.6, Math.log(1 + df(ix, st[0])) / 9); if (!best || sc < best.sc) best = { t: st[0], sc };
      });
      ix.seen.set(w, best && best.t); if (best) return best.t;
    }
    return null;
  }
  function parse(text, ix, keep) {
    const ixs = ix === here ? [here] : [here, ix]; const terms = [], fixed = [];
    let words = (clean(text).match(WORD) || []);
    // "big query" -> bigquery, "time out" -> timeout; a passage that writes it as two words still counts
    const split = new Map(), typed = new Map(); // typed: the joined word as the reader wrote it, for labels
    for (let i = 0; i + 1 < words.length; i++) { const j = (words[i] + words[i + 1]).toLowerCase(); if (j.length > 5 && !STOP.has(words[i].toLowerCase()) && known(ix, stem(j)) && (STOP.has(words[i + 1].toLowerCase()) || !(known(here, stem(words[i].toLowerCase())) && known(here, stem(words[i + 1].toLowerCase()))))) { split.set(stem(j), [words[i], words[i + 1]].map(x => stem(x.toLowerCase()))); typed.set(j, words[i] + ' ' + words[i + 1]); words.splice(i, 2, j); } }
    const add = (raw, t, how) => {
      if (terms.some(x => x.t === t)) return; const low = raw.toLowerCase();
      const soft = SOFT.has(low) || STOP.has(low) && !keep; const alts = PLAIN.has(low) && !ix.heads.has(t) ? [] : [[[t], 1]].concat((SYN[t] || []).filter(a => a[0].every(x => known(ix, x))), split.has(t) && split.get(t).every(x => known(ix, x) && idf(ix, x) > 1.5) ? [[split.get(t), .9]] : []);
      const has = alts.filter(a => a[0].every(x => known(ix, x)));
      let w = has.length && known(ix, t) ? Math.min(6, .6 + idf(ix, t)) : has.length ? 4 : 8;
      if (soft) w *= .22; terms.push({ t, raw, as: typed.get(raw) || raw, w, soft, alts: has, gone: !has.length, how });
    };
    words.forEach(raw => {
      const low = raw.toLowerCase(); if (STOP.has(low) && !keep && !(raw.length < 4 && raw === raw.toUpperCase() && raw.length > 1 && words.length < 4 && known(ix, low))) return;
      if (/[^A-Za-z0-9]/.test(raw) || /[a-z][A-Z]/.test(raw)) { // identifiers and hyphens
        const ps = pieces(raw), whole = ps[ps.length - 1];
        if (/[._\/]|[a-z][A-Z]/.test(raw) && known(ix, whole)) return add(raw, whole, 'id');
        raw.split(/[^A-Za-z0-9]+/).filter(Boolean).forEach(x => { if (!STOP.has(x.toLowerCase())) add(x, stem(x.toLowerCase())); }); return;
      }
      let t = stem(low);
      if (!known(ix, t) && !(SYN[t] || []).some(a => a[0].every(x => known(ix, x))) && !SOFT.has(low)) {
        for (let c = 3; c <= low.length - 3; c++) { const a = stem(low.slice(0, c)), b = stem(low.slice(c)); if (known(ix, a) && known(ix, b) && idf(ix, a) > 1.5 && idf(ix, b) > 1.5 && here.names.has(a + ' ' + b)) { add(low.slice(0, c), a); add(low.slice(c), b); return; } }
        const m = mend(low, ixs); if (m) { fixed.push([raw, m]); return add(raw, m, 'fix'); }
      }
      add(raw, t);
    });
    const max = 14; if (terms.length > max) { terms.sort((a, b) => (a.gone - b.gone) || b.w - a.w); terms.length = max; }
    if (!terms.some(x => !x.soft)) { const v = terms.filter(x => !STOP.has(x.raw.toLowerCase()) && !x.gone && !/^(one|two|three|first|second|third|last|time|new|old|good|bad|best|better)$/i.test(x.raw)); if (v.length > 1) v.forEach(x => { x.soft = false; x.w /= .22; }); }
    return { text, terms, fixed, total: terms.reduce((s, x) => s + x.w, 0), hard: terms.filter(x => !x.soft) };
  }
  const mineWords = new Set(toks(page.title.split(/[\s:]/)[0]));
  function onTopic(q) { // "how does kafka guarantee order" on the Kafka page
    const own = q.hard.filter(x => mineWords.has(x.t)); if (own.length && own.length < q.hard.length) { own.forEach(x => { x.soft = true; x.w *= .3; }); q.hard = q.hard.filter(x => !x.soft); q.total = q.terms.reduce((s, x) => s + x.w, 0); } return q;
  }

  // Does the passage say what it is? "The GIL is ...", "(CSRF): ...", "_delta_log: ..." ; not "how drift is watched".
  function says(q, d) {
    const b = d.plain || (d.plain = clean(d.body)), t = q.hard.map(x => x.raw.toLowerCase()).join(' '), i = t ? b.toLowerCase().indexOf(t) : -1; if (i < 0 || d.k === 'row') return false;
    const pre = b.slice(0, i), post = b.slice(i + t.length);
    return /(^|[.\n:;,(] ?|\b(a|an|the) )["“]?$/i.test(pre) && /^\S{0,3} (is|are|means|lets|holds|keeps|stores)\b/.test(post) || /^\S{0,3}: /.test(post) && !/\b(in|on|with|for|of|to|from|and|or|by|via|needs?) $/i.test(pre) && (!i || /[A-Z_]/.test(b.substr(i, t.length)) || /[.\n] $/.test(pre));
  }
  // ---- search
  const stemsOf = d => d.st || (d.st = ' ' + toks([d.name, d.q, d.h, d.body].join(' . ')).join(' ') + ' ');
  function search(q, intent, ix, o) {
    o = o || {}; const sc = new Map(); const fit = FIT[intent] || FIT.any;
    if (ix.route) ix.route(q);
    for (const term of q.terms) {
      const got = new Map();
      for (const [seq, w] of term.alts) {
        let hits = null;
        for (const t of seq) { const a = ix.post.get(t) || [], m = new Map(); for (let i = 0; i < a.length; i += 2) if (!hits || hits.has(a[i])) m.set(a[i], Math.min(a[i + 1], hits ? hits.get(a[i]) : 99)); hits = m; }
        if (hits) hits.forEach((v, i) => { const s = w * v / (1.1 + v); if (s > (got.get(i) || [0])[0]) got.set(i, [s, w]); });
      }
      got.forEach(([s, w], i) => { let e = sc.get(i); if (!e) sc.set(i, e = { s: 0, c: 0, hit: 0 }); e.s += s * term.w; e.c += term.w * Math.min(1, w + .25); if (!term.soft) e.hit++; });
    }
    const hard = q.hard.map(x => x.t), out = []; const defining = /^(define|simple|any)$/.test(intent);
    const measure = intent === 'number' ? measureFor(q.text) : null;
    sc.forEach((e, i) => {
      const d = ix.docs[i]; let s = e.s; const cov = q.total ? e.c / q.total : 0;
      s *= .35 + .65 * cov; out.push({ d, s, cov, hit: e.hit });
    });
    out.sort((a, b) => b.s - a.s); const top = out.slice(0, 200);
    for (const r of top) {
      const d = r.d; let b = (fit.k[d.k] || 1) * (fit.s[d.sec.kind] || 1);
      if (hard.length > 1) { const st = stemsOf(d); let n = 0; for (let i = 0; i + 1 < hard.length; i++) if (st.includes(' ' + hard[i] + ' ' + hard[i + 1] + ' ')) n++; b *= 1 + .22 * n / (hard.length - 1); }
      if (d.name && hard.length) { const nk = key(d.name); if (nk === hard.join(' ')) b *= 1.5; }
      if (defining && hard.length && d.k !== 'code') { const inName = d.name && hard.some(t => (' ' + toks(d.name).join(' ') + ' ').includes(' ' + t + ' ')); if (d.name && !inName && /^(def|term|row)$/.test(d.k)) b *= .55; if (says(q, d)) b *= 1.5; }
      if (measure && measure.test(d.body)) b *= 1.3;
      if (intent === 'number' && !/\d/.test(d.body)) b *= .55;
      if (o.seen && o.seen.includes(d.p.i)) b *= .45;
      if (intent === 'why' && /\b(because|since|so that|otherwise|that's why|which is why|without)\b|: /i.test(d.body)) b *= 1.12;
      if (/^(why|trouble|howto)$/.test(intent) && d.k !== 'code' && d.k !== 'row') { const cues = (d.body.match(/\b(because|so that|cause[sd]?|root cause|fix(es|ed)?|instead|must|only if|only when|never|set |use |turn |raise |lower |check )/gi) || []).length; b *= 1 + Math.min(.25, .06 * cues); }
      if (o.cloud) b *= d.p.cl ? (d.p.cl === o.cloud ? 1.5 : .3) : CLOUDS[o.cloud].test(d.body + ' ' + (d.cols || '')) || d.p.rows && d.p.rows.some(x => CLOUDQ[o.cloud].test(x[0])) ? 1.35 : .6;
      if (d.p.lang === 'out') b *= .5; if (d.p.go || d.kb.slug === 'index' && page.slug !== 'index') b *= intent === 'where' && d.p.go ? 3 : .45; else if (intent === 'where' && page.slug === 'index' && d.kb !== page) b *= .5;
      if (ix !== here && d.kb.slug !== 'index') { const ti = d.kb.tk || (d.kb.tk = ' ' + toks(d.kb.title).join(' ') + ' '); const n = hard.filter(t => ti.includes(' ' + t + ' ')).length; if (n) b *= 1.3 + .3 * n / hard.length; }
      if (/^(See it for real|Clean up|Copy this|Save (it|this)|Start |Open )/.test(d.body) && !/^(howto|code)$/.test(intent)) b *= .45; if (/^(sources|read next)/i.test(d.h)) b *= .15;
      if (o.skip && o.skip.includes(d.p.i)) b *= .05;
      if (d.k === 'about' && intent !== 'summary') b *= intent === 'where' ? 2.5 : ix === here ? .7 : d.name && hard.some(t => (' ' + key(d.name) + ' ').includes(' ' + t + ' ')) ? 1 : .6;
      if (ix !== here && d.kb === page) b *= o.wide ? 1 : 1.15;
      r.s *= b;
    }
    return top.sort((a, b) => b.s - a.s);
  }
  let tt = null; const titles = () => tt || (tt = new Set([page, ...courseList].flatMap(k => toks(k.title))));
  // "what is X": X is the name of something we define.
  function named(str, ix) {
    const k = key(str); if (!k) return null;
    const get = x => { if (ix.route) (idx.names.get(x) || '').split(',').filter(Boolean).forEach(i => want(idx.pages[i].slug)); return ix.names.get(x); };
    let cut = '', v = get(k) || get(k.replace(/ /g, ''));
    if (!v) { const ks = k.split(' '); for (const a of SYN[ks.join(' ')] || []) { v = get(a[0].filter(x => x).join(' ')); if (v && a[1] > .9) break; v = null; } }
    if (!v && k.includes(' ')) { const ks = k.split(' '); if (ks.length < 4) for (let i = 0; i < ks.length && !v; i++) { const w = ks[i]; if ((PLAINHEAD.has(w) || known(ix, w) && (idf(ix, w) < 2 || titles().has(w))) && !/^(un|non|no)$/.test(w)) if (v = get(ks.filter((_, j) => j !== i).join(' '))) cut = w; } }
    if (!v || v.every(d => d.k === 'row' || d.k === 'list')) { const titled = b => k.length > 2 && (' ' + key(b.title) + ' ').startsWith(' ' + k + ' '); if (ix.route) { const t = [page, ...courseList].find(titled); if (t) want(t.slug); }
      const bk = [mine, ...ix.books].find(b => b.byId.about && titled(b.kb)); if (bk && ix.docs.includes(bk.byId.about)) return bk.byId.about; }
    if (!v) return null;
    const fits = d => !cut || PLAINHEAD.has(cut) || (ix === here ? toks(d.body + ' ' + d.kb.title) : toks(d.name + ' ' + d.kb.title)).includes(cut); v = v.filter(fits); if (!v.length) return null;
    const score = d => (d.p.go ? -6 : 0) + ({ term: 6.5, def: 4, about: 3, text: 2, list: 2, row: 1 }[d.k] || 1) + (d.k === 'def' && d.sec.kind === 'pieces' ? 1.5 : 0) + (d.kb === page ? 3 : 0) + (key(d.kb.title).includes(k) ? 4 : 0) + (key(d.name) === k ? 2 : 0) + (cut && !PLAINHEAD.has(cut) ? (key(d.kb.title).split(' ').includes(cut) ? 6 : toks(d.body).includes(cut) ? 2 : -4) : 0) - (d.k === 'def' && d.sec.kind === 'options' ? .5 : 0);
    return v.slice().sort((a, b) => score(b) - score(a))[0];
  }

  // ---- cutting text
  const src = d => d.p.go ? { slug: d.p.go, title: d.name, sec: 'top', h: d.name, a: 'body', p: d.p.i } : ({ slug: d.kb.slug, title: d.kb.title, sec: d.sec.id, h: d.sec.h, a: d.p.a, p: d.p.i });
  function sentences(t) { // [start, end] pairs; verbatim slices
    const out = []; let s = 0; const re = /[.!?]["”')]?(?=\s+["“(]?[A-Z0-9`_])|\n/g; let m;
    while ((m = re.exec(t))) { const end = m.index + m[0].length; const tail = t.slice(Math.max(0, m.index - 5), m.index); if (m[0][0] === '.' && /(\b(e\.g|i\.e|vs|etc|no|St|Dr|approx)|\b[A-Z])$/.test(tail)) continue; if (end - s < 4) continue; out.push([s, end]); s = end; while (/\s/.test(t[s] || '')) s++; }
    if (s < t.length) out.push([s, t.length]); return out;
  }
  const worth = (str, q) => { const st = ' ' + toks(str).join(' ') + ' '; let s = 0; for (const x of q.terms) { let b = 0; for (const [seq, w] of x.alts) if (w > b && seq.every(y => st.includes(' ' + y + ' '))) b = w; s += b * x.w; } return s; };
  function trim(t, q, max, lead) { // the run of whole sentences that answers best
    if (t.length <= max + 60) return t;
    const ln = t.split('\n'); if (ln.length >= 3 && ln.filter(x => /^[A-Z][^:.\n]{1,28}: /.test(x)).length >= 3 && q.terms && q.terms.length) { // a block of labelled lines: keep the ones that match
      const v = ln.map(x => worth(x, q)), top = Math.max(...v); if (top > 0) { const keep = ln.filter((_, i) => v[i] >= top * .6); if (keep.length < ln.length) t = keep.join('\n'); if (t.length <= max + 60) return t; } } const se = sentences(t); if (se.length < 2) return t;
    const v = se.map(([a, b], i) => worth(t.slice(a, b), q) + (lead && i === 0 ? lead : 0) + (i === 0 ? .4 : 0)); if (q.cue) { const top = Math.max(...v); se.forEach(([a, b], i) => { if (v[i] > 0 && /\b(because|so that|root cause|caus(e|es|ed)|that's why|which is why|fix(es)?|instead|must|otherwise)\b/i.test(t.slice(a, b))) v[i] += top * .3; }); } let best = 0; v.forEach((x, i) => { if (x > v[best] + .01) best = i; });
    let a = best, b = best; const size = () => se[b][1] - se[a][0];
    while (a > 0 && /^["“(]?(it|its|this|that|these|those|they|so|but|and|then|either|both|the same|here|there|each|one|also|which|otherwise)\b/i.test(t.slice(se[a][0])) && size() < max) a--;
    for (;;) { const f = b + 1 < se.length ? v[b + 1] + .3 : -1, g = a > 0 ? v[a - 1] : -1; if (f < 0 && g < 0) break; const fwd = f >= g; const n = fwd ? se[b + 1][1] - se[a][0] : se[b][1] - se[a - 1][0]; if (n > max) break; if (fwd) b++; else a--; }
    return t.slice(se[a][0], se[b][1]).trim();
  }

  // ---- passage -> answer part
  function rowTable(ds, q, o) { // rows of one table, cut to the columns that matter
    const ref = ds[0].p.rows.map(r => r[0]), heads = ref.slice(); ds.forEach(d => d.p.rows.forEach(r => { if (!heads.includes(r[0])) heads.push(r[0]); }));
    let keep = heads.map((_, i) => i);
    const anon = heads.filter(h => !h).length > 1; // a list drawn as columns: no headings
    if (!anon && o && o.cols) keep = keep.filter(i => i === 0 || o.cols(heads[i]));
    if (!anon && keep.length > 3) keep = keep.filter(i => i === 0 || !/^source$/i.test(heads[i]));
    if (!anon && keep.length > 4) { const cut = ds.slice(0, 2), cs = keep.slice(1).filter(i => cut.some(d => (d.p.rows.find(r => r[0] === heads[i]) || ['', ''])[1])); const v = cs.map(i => cut.reduce((s, d) => s + worth(heads[i] + ' ' + (d.p.rows.find(r => r[0] === heads[i]) || ['', ''])[1], q), 0)); const pick = cs.length > 7 ? cs.map((c, j) => [v[j], j]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, 7).map(x => x[1]).sort((a, b) => a - b) : cs.map((_, j) => j);
      return { type: 'table', head: [heads[0], ...cut.map(d => d.p.rows[0][1])], rows: pick.map(j => [heads[cs[j]], ...cut.map(d => (d.p.rows.find(r => r[0] === heads[cs[j]]) || ['', ''])[1])]), more: cs.length - pick.length, h: ds[0].h, src: src(ds[0]) }; }
    if (anon) { const n = Math.max(...ds.map(d => d.p.rows.length)); return { type: 'table', head: Array(n).fill(''), rows: ds.map(d => Array.from({ length: n }, (_, i) => (d.p.rows[i] || ['', ''])[1])), more: 0, src: src(ds[0]) }; }
    return { type: 'table', head: keep.map(i => heads[i]), rows: ds.map(d => keep.map(i => (d.p.rows.find(r => r[0] === heads[i]) || ['', ''])[1])), more: 0, h: ds[0].h, src: src(ds[0]) };
  }
  function part(d, q, intent, o) {
    o = o || {}; const p = d.p, max = o.max || 330;
    if (p.k === 'row') return rowTable([d], q, { cols: o.cloud ? h => CLOUDQ[o.cloud].test(h) || CLOUDS[o.cloud].test(h) : null });
    if (p.k === 'code') { const L = p.code.split('\n'); const cut = L.length > 26 && intent !== 'code' || L.length > 40; return { type: 'code', code: cut ? L.slice(0, intent === 'code' ? 30 : 16).join('\n') + '\n…' : p.code, lang: p.lang, note: plainWords(p.note || ''), h: d.h, src: src(d) }; }
    if (d.k === 'term' || d.k === 'about' || p.k === 'def') {
      let t = p.t || ''; if (!t && p.rows) return { type: 'table', head: ['', ''], rows: p.rows, more: 0, h: d.h, src: src(d) };
      const ask = p.rows && p.rows.map(r => [r, worth(r.join(' '), q) + (intent === 'trouble' && /bite/i.test(r[0]) ? 5 : 0) + (intent === 'number' && /default/i.test(r[0]) ? 6 : 0) + (/^(proscons|howto)$/.test(intent) && /turn|raise|lower|when/i.test(r[0]) && !/bite/i.test(r[0]) ? 4 : 0)]).sort((a, b) => b[1] - a[1])[0];
      const out = [{ type: 'def', name: d.name, text: trim(facts(t, q), q, max, 2), like: p.like || '', src: src(d) }];
      if (ask && ask[1] > 3.5) out.push({ type: 'table', head: ['', ''], rows: p.rows.filter(r => r === ask[0] || /default/i.test(r[0])).slice(0, 3), more: 0, h: d.name, src: src(d) });
      out[0].ids = [p.i, d.card && d.card.p.i];
      return out.length > 1 ? intent === 'number' && o.later ? out[1] : out : out[0];
    }
    if (p.items && d.item !== undefined) return { type: 'text', text: trim(d.body, q, max), h: p.h !== d.sec.h ? p.h : '', src: src(d) };
    if (p.items) return listPart(d, q, intent);
    if (p.k === 'incident') {
      if (p.rows) { const want = intent === 'why' && !/\b(fix|do|check|stop|prevent|settings?|change|avoid|solve|safe)\b/i.test(q.text || '') ? /cause|symptom/i : /symptom|cause|fix/i; const r = p.rows.filter(x => want.test(x[0])); return { type: 'table', head: ['', ''], rows: (r.length ? r : p.rows).map(x => [x[0], trim(x[1], q, 260)]), more: p.rows.length - (r.length || p.rows.length), h: p.h, src: src(d) }; }
      return { type: 'text', text: trim(p.t, q, max), h: p.h, src: src(d) };
    }
    if (p.k === 'qa' || p.k === 'quiz') return { type: 'text', text: trim(p.t, q, max + 60, 3), h: p.q, src: src(d) };
    return { type: 'text', text: trim(plainWords(p.t), q, max), h: p.h && p.h !== d.sec.h ? p.h : '', src: src(d) };
  }
  // A card's small print (config names, sizes) sits on its own lines after the sentences; keep it only if it was asked for.
  const facts = (t, q) => { const L = t.split('\n'); let n = L.length; while (n > 1 && !/[.!?…”")]$/.test(L[n - 1].trim()) && !(q.hard || []).some(x => !x.gone && x.how === 'id' && L[n - 1].toLowerCase().includes(x.raw.toLowerCase()))) n--; return L.slice(0, n).join('\n'); };
  function listPart(d, q, intent) {
    const p = d.p, n = p.items.length, cap = /^(list|summary|how)$/.test(intent) ? 8 : 6; let idx = p.items.map((_, i) => i);
    if (n > cap) { const v = p.items.map(t => worth(t, q)); if (intent !== 'list' && Math.max(...v) > 0) idx = idx.slice().sort((a, b) => v[b] - v[a]).slice(0, cap - 1).sort((a, b) => a - b); else idx = idx.slice(0, cap); }
    return { type: 'list', h: p.h, items: idx.map(i => p.items[i]), more: n - idx.length, ordered: p.k === 'caption', src: src(d) };
  }
  // Several hits -> at most three parts; rows of one table join up.
  function compose(hits, q, intent, o) {
    const parts = [], used = []; let chars = 0; const want = o.want || (intent === 'code' ? 2 : 3);
    for (const r of hits) {
      if (parts.length >= want) break; const d = r.d; if (used.includes(d)) continue;
      if (d.k === 'term' && d.card && used.includes(d.card) || used.some(u => u.card === d || u.k === 'term' && d.k === 'def' && u.name === d.name)) continue;
      if (d.p.k === 'row') {
        if (used.some(u => u.p.tb === d.p.tb && u.kb === d.kb)) continue;
        const mates = hits.filter(x => x.d.p.k === 'row' && x.d.p.tb === d.p.tb && x.d.kb === d.kb && x.s > r.s * (intent === 'number' ? .75 : .62) && x.cov >= r.cov - .1).slice(0, intent === 'list' || intent === 'number' ? 5 : 4).map(x => x.d);
        const order = d.kb.p; mates.sort((a, b) => order.indexOf(a.p) - order.indexOf(b.p)); mates.forEach(m => used.push(m));
        const t = rowTable(mates, q, { cols: o.cloud ? h => CLOUDQ[o.cloud].test(h) || CLOUDS[o.cloud].test(h) : null }); if (t.head.length < 2) continue;
        t.ids = mates.map(m => m.p.i); parts.push(t); chars += 200; continue;
      }
      if (d.item !== undefined) { // neighbours from the same list
        const mates = hits.filter(x => x.d.p === d.p && x.s > r.s * .6).slice(0, 3).map(x => x.d).sort((a, b) => a.item - b.item); mates.forEach(m => used.push(m));
        if (mates.length > 1) { parts.push({ type: 'list', h: d.p.h, items: mates.map(m => trim(m.body, q, 260)), more: d.p.items.length - mates.length, ordered: false, src: src(d) }); chars += 300; continue; }
      }
      used.push(d); const x = part(d, q, intent, { ...o, later: parts.length > 0 }); (Array.isArray(x) ? x : [x]).forEach(y => { parts.push(y); chars += (y.text || '').length; });
      if (chars > 620) break;
    }
    return parts;
  }

  // ---- following on
  const pageText = page.p.map(p => [p.t, ...(p.items || []), ...(p.rows || []).flat()].join(' ')).join(' ') + Object.values(page.terms || {}).map(t => t.d).join(' ');
  const common = n => { const w = n.split(/[\s(]/)[0]; return /^[A-Z][a-z]+$/.test(w) && new RegExp('[a-z,] ' + w.toLowerCase() + '\\b').test(pageText); };
  const askAbout = d => d.k === 'term' || d.p.k === 'def' && d.sec.kind !== 'incidents' || d.k === 'about' ? (common(d.name) ? 'What does ' + d.name[0].toLowerCase() + d.name.slice(1) + ' mean?' : 'What is ' + d.name + '?') : d.q && d.q.length < 110 ? d.q : d.p.k === 'incident' ? 'What went wrong in ' + d.h.replace(/["“”]/g, '') + '?' : 'Tell me about ' + (d.name || d.h) + '';
  const TOPIC = page.slug === 'index' ? [] : [['trouble', 'What can go wrong?'], ['number', 'Which numbers should I remember?'], ['code', 'Show me the code'], ['summary', 'Summarise this page'], ['quiz', 'Quiz me']];
  const hasKind = { trouble: page.p.some(p => p.k === 'incident'), number: page.secs.some(s => s.kind === 'numbers'), code: page.p.some(p => p.k === 'code' && p.lang !== 'out'), summary: true, quiz: (page.quiz || []).length > 0 };
  function follow(res, q, intent, st) {
    const out = [], said = (q ? q.text : '').toLowerCase(); const txt = ' ' + toks(res.parts.map(p => [p.text, (p.items || []).join(' '), (p.rows || []).flat().join(' ')].join(' ')).join(' ')).join(' ') + ' ';
    const named = new Set(res.parts.map(p => key(p.name || ''))); const inPage = res.sources[0] ? res.sources[0].slug === page.slug : true;
    const seen = new Set([...(st.asked || []), said]); const push = s => { if (out.length < 3 && s && !seen.has(s.toLowerCase()) && !out.includes(s)) out.push(s); };
    if (inPage) {
      const c = mine.docs.filter(d => d.k === 'term' || d.p.k === 'def' && d.sec.kind === 'pieces').filter(d => { const k = key(d.name); return k && !named.has(k) && !said.includes(d.name.toLowerCase()) && txt.includes(' ' + k + ' '); }).sort((a, b) => b.name.length - a.name.length);
      c.slice(0, 2).forEach(d => push(askAbout(d)));
      const nm = res.about && here.names.has(key(res.about)) ? ' ' + key(res.about) + ' ' : null;
      if (nm) { const d = mine.docs.find(d => d.p.k === 'qa' && d.q.length < 100 && /\?$/.test(d.q) && !res.parts.some(p => p.src.p === d.p.i) && (' ' + toks(d.q).join(' ') + ' ').includes(nm)); if (d) push(d.q); }
      TOPIC.forEach(([k, s]) => { if (hasKind[k] && k !== intent) push(s); });
    } else { const b = book(res.sources[0].slug); if (b) b.docs.filter(d => d.k === 'term' && txt.includes(' ' + key(d.name) + ' ') && !named.has(key(d.name))).slice(0, 2).forEach(d => push(askAbout(d))); push('Summarise this page'); }
    return out.slice(0, 3);
  }
  const quick = s => { const whole = courseList; courseList = []; const r = answer(s, {}, { dry: true }); courseList = whole; return r.level; }; // starter chips never fetch

  // ---- fixed pages of the conversation
  const book = slug => { if (slug === page.slug) return mine; const ix = all(); if (ix !== here) want(slug); return ix.books.find(b => b.kb.slug === slug); };
  const firstOf = (b, f) => b.docs.find(f);
  function summary(b) {
    const parts = []; const about = b.byId.about; const intro = firstOf(b, d => d.sec.kind === 'intro' && d.k === 'text' && d.body.length > 90);
    if (about) parts.push({ type: 'text', text: about.p.t, h: '', src: src(about) }); else if (intro) parts.push(part(intro, { terms: [] }, 'summary'));
    const rec = firstOf(b, d => d.sec.kind === 'recap' && d.p.items && d.p.items.length > 1);
    if (rec) parts.push({ type: 'list', h: rec.sec.h, items: rec.p.items.slice(0, 6), more: Math.max(0, rec.p.items.length - 6), ordered: true, src: src(rec) });
    else { const hs = b.kb.secs.filter(s => /beat|compare/.test(s.kind) && s.h).slice(0, 6); if (hs.length > 1) parts.push({ type: 'list', h: 'Sections', items: hs.map(s => s.h), more: 0, ordered: true, src: { slug: b.kb.slug, title: b.kb.title, sec: hs[0].id, h: hs[0].h, a: hs[0].a, p: '' } }); }
    return parts;
  }
  function quizPart(n, b) { const q = b.kb.quiz[n]; const s = b.kb.secs[q.s]; return { type: 'quiz', q: q.q, o: q.o, a: q.a, why: q.why, n: n + 1, of: b.kb.quiz.length, src: { slug: b.kb.slug, title: b.kb.title, sec: s.id, h: s.h, a: q.at, p: 'quiz-' + n } }; }
  const result = (kind, lead, parts, level, extra) => { const seen = new Set(); return Object.assign({ kind, lead, parts, level, sources: parts.map(p => p.src).filter(s => s && !seen.has(s.slug + s.sec + s.a) && seen.add(s.slug + s.sec + s.a)), follow: [] }, extra); };

  function none(q, why) {
    const ix = here; const near = []; const seen = new Set();
    if (q && q.hard.length && !why) for (const r of search(q, 'any', ix, {}).slice(0, 25)) {
      if (near.length > 2 || r.hit < 1 || !/^(term|def|qa|incident)$/.test(r.d.k)) continue; const l = r.d.q || r.d.name || r.d.h; if (!l || l.length > 120 || seen.has(l)) continue; seen.add(l);
      near.push({ label: l, ask: askAbout(r.d), src: src(r.d) });
    }
    const gone = q ? q.hard.filter(x => x.gone && !x.alts.length && !known(all(), x.t)).map(x => x.raw.replace(/^(exactly|atleast|atmost)once$/i, '$1 once')) : [];
    const scope = courseList.length ? 'The course doesn’t' : 'This page doesn’t';
    const lead = why === 'off' ? 'I can only answer from this course, and it doesn’t cover that.' : scope + ' cover that.' + (gone.length && gone.length < 4 && gone.join('').length < 60 ? ' I couldn’t find ' + gone.map(g => '“' + g + '”').join(' or ') + '.' : '') + (near.length ? ' The nearest topics here:' : '');
    return result('none', lead, [], 'none', { near, follow: near.length ? [] : suggest().slice(0, 3), needCourse: !courseList.length && why !== 'off', tryCourse: !courseList.length && why !== 'off' });
  }

  // ---- X vs Y
  const CMP = [/\b(?:difference|differences|diff)\s+(?:between|b\/w|in|of)\s+(.+?)\s+(?:and|vs\.?|versus|&|or|to)\s+(.+)/i, /\bcompar(?:e|ed|ing|ison)(?: of| between)?\s+(.+?)\s+(?:and|vs\.?|versus|with|to|against|&)\s+(.+)/i, /(.+?)\s+(?:vs\.?|versus)\s+(.+)/i,
    /\bhow (?:is|are|does|do) (.+?) (?:different from|differ from|compare (?:to|with)|different to|different than)\s+(.+)/i, /\b(?:is|are|use|choose|pick|want|need)\s+(.+?)\s+(?:better than|faster than|cheaper than|the same as|same as|instead of|rather than|over|or)\s+(.+)/i, /^(?:when|why|should i|should we|which is better[,:]?|which is faster[,:]?|what is better[,:]?)?\s*(.+?)\s+(?:instead of|rather than|better than|or)\s+(.+)/i];
  // a comparative ("which is cheaper on demand or editions") is the question, not a side
  const CMPW = /^((more|less|most|least) \w+|cheap(er|est)|better|best|fast(er|est)|slow(er|est)|saf(er|est)|eas(ier|iest)|simpl(er|est)|quick(er|est)|bigg?(er|est)|small(er|est)|costlier|pricier|preferred|recommended)( one| option| choice)?( than)?[,:]?(\s+|$)/i;
  const tidy = s => { let x = s.trim(), y; do { y = x; x = x.replace(/^(what('?s| is| are)|which( one)?|is|are|the|a|an|when (should|would|do) (i|we|you) (use|choose|pick)|should i (use|choose|pick)|use|using)\s+/i, '').replace(CMPW, ''); } while (x !== y); return x; };
  const tidy0 = s => tidy(s).replace(/([?.!,;]|:\s).*$/, '').replace(/\s+(in|on|for|here|please|and when|which|when|with)\b.*$/i, '').trim();
  function compare(text, ix, st) {
    let a, b; for (const re of CMP) { const m = re.exec(text.replace(/\?+\s*$/, '')); if (m) { a = tidy0(m[1]); b = tidy0(m[2]); if (a && b && !/^(it|that|this)$/i.test(b)) break; } }
    if (a && b && /^(it|that|this)$/i.test(a) && st.about) a = st.about; if (a && b && /^(it|that|this)$/i.test(b) && st.about) b = st.about;
    if (!a || !b || a.split(' ').length > 6 || b.split(' ').length > 6) return null;
    const side = s => { const q = parse(s, ix); return q.terms.length ? q : parse(s, ix, true); };
    const qa = side(a), qb = side(b); if (!qa.terms.length || !qb.terms.length) return null;
    // "celery vs kubernetes executor", "nat gateway vs internet gateway": the shared noun needn't be repeated
    const last = qb.terms[qb.terms.length - 1]; [qa, qb].forEach((q, i) => { const own = q.hard.filter(x => !(i ? qa : qb).terms.some(y => y.t === x.t) && !(i && x === last && qb.hard.length > qa.hard.length)); if (own.length) q.hard = own; });
    const both = parse(a + ' ' + b, ix); const A = key(a), B = key(b);
    const inIt = (s, q) => { const t = ' ' + toks(s).join(' ') + ' '; const h = q.hard.length ? q.hard : q.terms; return h.length && h.every(x => x.alts.some(([seq]) => seq.every(y => t.includes(' ' + y + ' ')))); };
    if (ix.route) courseList.forEach(k => { if (inIt(k.title, qa) || inIt(k.title, qb)) want(k.slug); });
    const books = ix === here ? [mine] : [mine, ...ix.books.filter(x => x !== mine && (inIt(x.kb.title, qa) || inIt(x.kb.title, qb)))];
    let bestT = null;
    for (const bk of books) { const tbs = new Map(); bk.docs.forEach(d => { if (d.p.k === 'row') { if (!tbs.has(d.p.tb)) tbs.set(d.p.tb, []); tbs.get(d.p.tb).push(d); } });
      tbs.forEach(ds => { const heads = [...new Set(ds.flatMap(d => d.p.rows.slice(1).map(r => r[0])))]; const ha = heads.find(h => h && inIt(h, qa) && !inIt(h, qb)), hb = heads.find(h => h && inIt(h, qb) && !inIt(h, qa));
        let r = null; if (ha && hb && ha !== hb) { const rows = ds.filter(d => d.p.rows.some(x => x[0] === ha) && d.p.rows.some(x => x[0] === hb)); if (rows.length) r = { s: 5 + Math.min(4, rows.length), ds: rows.slice(0, 6), cols: h => h === ha || h === hb, more: Math.max(0, rows.length - 6) }; }
        else { const ra = ds.find(d => inIt(d.name, qa) && !inIt(d.name, qb)), rb = ds.find(d => inIt(d.name, qb) && !inIt(d.name, qa)); if (ra && rb && ra.sec.kind !== 'numbers') r = { s: 4, ds: [ra, rb], cols: null, more: 0 }; }
        if (r && bk === mine) r.s += 2; if (r && (!bestT || r.s > bestT.s)) bestT = r; }); }
    const real = d => d && !/^(row|list|text)$/.test(d.k) ? d : null, da = real(named(a, ix)), db = real(named(b, ix)); const parts = [];
    const twoIn = d => [d.q, d.name].concat(sentences(d.body).map(([a, b]) => d.body.slice(a, b))).some(s => s && inIt(s, qa) && inIt(s, qb));
    const qaHit = search(both, 'compare', ix, {}).find(r => /^(qa|text|quiz|list|def)$/.test(r.d.p.k) && twoIn(r.d));
    const sides = [[a, da, qa], [b, db, qb]].map(([n, d, q]) => { if (d && d.k !== 'row') return { n, d, q }; const r = search(q, 'define', ix, {}).filter(r => r.d.p.k !== 'row')[0]; return { n, q, d: r && r.cov > .8 && r.d.p.k !== 'code' && inIt([r.d.q, r.d.name, r.d.h].join(' '), q) ? r.d : null }; });
    if (bestT) { const t = rowTable(bestT.ds, both, { cols: bestT.cols }); t.more = bestT.more; parts.push(t); }
    if (sides[0].d && sides[1].d && (da && db || !parts.length && !qaHit)) { if (parts.length) parts.unshift(); sides.forEach(s => { if (parts.length < 3) { const x = part(s.d, s.q, 'define', { max: 220 }); parts.push(Array.isArray(x) ? x[0] : x); } }); if (bestT && parts.length === 3) parts.push(parts.shift()); }
    if (qaHit && parts.length < 3 && (!bestT || parts.length < 2)) { const x = part(qaHit.d, both, 'compare', {}); const y = Array.isArray(x) ? x[0] : x; if (!parts.some(p => p.src.p === y.src.p)) parts.push(y); }
    if (!bestT && !da && !db && qaHit && ![qa, qb].every(q => inIt([qaHit.d.q, qaHit.d.name, qaHit.d.h, qaHit.d.kb.title].join(' '), q))) return { miss: true, n: 2, parts: [], a, b };
    const miss = bestT || qaHit ? [] : sides.filter(s => !s.d);
    if (miss.length === 2 || !parts.length && !miss.length) return { miss: true, n: 2, parts: [], a, b };
    if (miss.length) { const s = sides.find(x => x.d); const x = part(s.d, s.q, 'define', {}); return { miss: true, n: 1, lost: miss[0].n, has: s.n, parts: parts.length ? parts : [Array.isArray(x) ? x[0] : x], a, b }; }
    // "which is faster X or Y": a passage that merely names both doesn't settle the comparative
    const judged = new RegExp('\\b' + CMPW.source.slice(1), 'i').test(text) && !bestT && !(da && db);
    return { parts, a, b, level: !judged && (bestT || da && db || qaHit) ? 'high' : 'medium' };
  }

  // two or three questions at once: each part answered, then pulled toward the lesson the others share
  const homeIx = slugs => { const k = [...slugs].sort().join(' '); if (!homes.has(k)) homes.set(k, makeIndex([...slugs].map(book).filter(Boolean))); return homes.get(k); };
  const textOf = p => [p.text, p.name, p.code, (p.items || []).join(' '), (p.rows || []).map(r => r.join(' ')).join(' '), p.src && p.src.title].join(' ');
  const covers = (s, ps) => { const q = parse(s, all()), h = q.hard.length ? q.hard : q.terms, w = h.reduce((a, x) => a + x.w, 0); if (!w) return 1; const t = ' ' + toks(ps.map(textOf).join(' ')).join(' ') + ' '; return h.reduce((a, x) => a + (x.alts.some(([seq]) => seq.every(y => t.includes(' ' + y + ' '))) ? x.w : 0), 0) / w; };
  function multi(qs, text, st) {
    const run = (x, prev, ix) => answer(x, prev, { sub: true, dry: true, ix }); const slugOf = r => r && r.level !== 'none' && r.parts[0] && r.parts[0].src ? r.parts[0].src.slug : null;
    let prev = {}; const rs = qs.map(x => { const r = run(x, prev); if (r.about) prev = { about: r.about, shown: r.parts.map(p => p.src.p) }; return r; });
    const lesson = page.slug !== 'index' ? page.slug : null, rank = { high: 2, medium: 1, none: 0 };
    const pull = (i, home, ok) => { const own = slugOf(rs[i]); if (!home.size || own && home.has(own)) return; const r2 = run(qs[i], i && rs[0].about ? { about: rs[0].about } : {}, homeIx(home));
      if (r2.level !== 'none' && r2.parts.length && ok(rs[i], r2)) rs[i] = r2; };
    if (courseList.length) {
      // the first question sets the topic; on a lesson page it is pulled toward this page or the lessons the other parts landed in
      if (lesson) pull(0, new Set([lesson, ...rs.slice(1).map(slugOf).filter(Boolean)]), (r, r2) => rank[r2.level] >= rank[r.level]);
      const home = new Set([lesson, slugOf(rs[0])].filter(Boolean)); for (let i = 1; i < rs.length; i++) pull(i, home, (r, r2) => !(r2.kind === 'compare' && r2.soft));
    }
    // one passage that answers every part beats a stitched answer
    const whole = answer(text, st, { sub: true, dry: true }), ws = slugOf(whole), cv = qs.map(x => covers(x, whole.parts.slice(0, 2)));
    if (whole.level === 'high' && ws && (ws === lesson || rs.some(r => slugOf(r) === ws)) && cv.every(x => x >= .7)) {
      // only when the stitched answer is weaker: a soft part, a part that misses its own terms, or two parts on one passage
      const firsts = rs.map(r => r.parts[0] && r.parts[0].src ? r.parts[0].src.slug + r.parts[0].src.p : '');
      if (rs.some((r, i) => r.level !== 'high' || covers(qs[i], r.parts.slice(0, 2)) < cv[i] - .1 || firsts.indexOf(firsts[i]) !== i)) return whole;
    }
    const ok = rs.filter(r => r.level !== 'none' && r.parts.length); if (!(ok.length > 1 || ok.length && rs.length > ok.length)) return null;
    const parts = [], seen = new Set(); rs.forEach((r, i) => { let n = 0; r.parts.forEach(p => { const k = p.src && p.src.p ? p.src.slug + p.src.p + p.type : JSON.stringify(p).slice(0, 200); if (n >= 2 || seen.has(k)) return; seen.add(k); parts.push(n ? p : Object.assign({ for: qs[i] }, p)); n++; }); });
    const bad = qs.filter((_, i) => rs[i].level === 'none' || !rs[i].parts.length);
    return result('multi', bad.length ? 'I found part of that. Nothing here on: “' + bad.join('”, “') + '”' : 'One at a time:', parts.slice(0, 5), bad.length ? 'medium' : 'high', { about: ok[0].about });
  }


  // ---------------------------------------------------------------- navigation: lessons and tracks as links
  const NAVQ = /\b(which|what|any|all|list|show|find|give)\b.{0,24}\b(lessons|pages|modules|chapters|tracks?)\b|\b(lessons|pages|modules|chapters) (on|about|for|that (cover|teach|explain)|covering|teaching)\b|\b(the|a) [\w&+ -]{2,30} track\b|\btracks?\b\s*\??$|\b(take me to|go to|link to|links? (for|to)|open) (the )?(lesson|page|track)\b/i;
  const NAVW = new Set(toks('which what any all list show find give me lesson lessons page pages module modules chapter chapters track tracks course on about for that cover covers covering teach teaches teaching explain explains is are there do does you have the a an of in this to go take link links open where can i learn see'));
  const TRACKA = { 12: 'fde forward deployed engineer engineering delivery customer', 11: 'genai gen ai llm llms rag agent agents', 10: 'ml machine learning model models', 9: 'security cloud networking network iam', 8: 'backend api service services', 7: 'governance quality lineage', 6: 'ingestion orchestration airflow pipeline pipelines', 5: 'database databases oltp postgres', 4: 'streaming stream cdc kafka', 3: 'query warehouse warehouses sql', 2: 'processing engine engines spark', 1: 'storage file format formats parquet iceberg' };
  function navigate(text) {
    if (!NAVQ.test(text) || CMP.some(r => r.test(text))) return null;
    if (!courseList.length) return page.slug === 'index' ? null : result('none', 'Let me open the course list for that.', [], 'none', { needCourse: true, tryCourse: true });
    const books = courseList.slice(); if (page.slug !== 'index') { const pv = page.nav && page.nav.prev; books.splice(pv ? books.findIndex(k => k.slug === pv.slug) + 1 : 0, 0, page); }
    const ord = new Map(books.map((k, i) => [k.slug, i])); for (let i = books.length - 1; i >= 0; i--) if (books[i].slug === 'index' || !books[i].track) books.splice(i, 1);
    books.sort((a, b) => (a.track.id - b.track.id) || (ord.get(a.slug) - ord.get(b.slug)));
    const tracks = []; books.forEach(k => { let t = tracks.find(x => x.id === k.track.id); if (!t) tracks.push(t = { id: k.track.id, name: k.track.name, ls: [] }); t.ls.push(k); });
    const want = [...new Set(toks(text).filter(t => !NAVW.has(t) && !STOP.has(t) && t.length > 1))];
    const link = (k, note) => ({ slug: k.slug, title: k.title, note: note || '' });
    const blurb = k => { const d = String(k.desc || k.h1 || ''); const m = /^[^.!?]{12,140}[.!?]/.exec(d); return m ? m[0] : d.slice(0, 120); };
    if (!want.length) {
      if (!/\btracks?\b|\b(all|list|every)\b/i.test(text)) return null;
      const items = tracks.map(t => link(t.ls[0], 'Track ' + t.id + ': ' + t.name + ' · ' + t.ls.length + ' lesson' + (t.ls.length > 1 ? 's' : '')));
      return result('nav', 'The course has ' + tracks.length + ' tracks. Each link opens the first lesson of its track:', [{ type: 'links', h: 'Tracks', items }], 'high', { follow: ['Show me the FDE track', 'Which lessons cover streaming?', 'Where should I start?'] });
    }
    const tw = t => new Set(toks(t.name + ' ' + (TRACKA[t.id] || '')));
    const tscore = tracks.map(t => { const w = tw(t); return { t, n: want.filter(x => w.has(x)).length }; }).filter(x => x.n).sort((a, b) => b.n - a.n);
    const hitTrack = tscore.length && tscore[0].n >= Math.max(1, Math.ceil(want.length * .6)) && (tscore.length < 2 || tscore[1].n < tscore[0].n) ? tscore[0].t : null;
    const field = k => [new Set(toks(k.title + ' ' + (k.h1 || ''))), new Set(toks((k.desc || '') + ' ' + (k.secs || []).map(x => x.h).join(' ') + ' ' + Object.values(k.terms || {}).map(x => x.n).join(' ')))];
    const scored = books.map(k => { const [a, b] = field(k); const s = want.reduce((m, x) => m + (a.has(x) ? 3 : b.has(x) ? 1 : 0), 0), all1 = want.every(x => a.has(x) || b.has(x)); return { k, s: s + (all1 ? 2 : 0), all1 }; }).filter(x => x.s >= 3 || x.all1).sort((a, b) => b.s - a.s);
    let items = [], lead;
    if (hitTrack) {
      const own = new Set(toks(hitTrack.name)), sc = new Map(scored.map(x => [x.k.slug, x.s])), ls = want.some(x => own.has(x)) ? hitTrack.ls : hitTrack.ls.slice().sort((a, b) => (sc.get(b.slug) || 0) - (sc.get(a.slug) || 0));
      items = ls.map(k => link(k, blurb(k)));
      const extra = scored.filter(x => x.k.track.id !== hitTrack.id && x.s >= 3).slice(0, 3).map(x => link(x.k, 'Also: track ' + x.k.track.id + ', ' + x.k.track.name));
      items = items.concat(extra); lead = 'Track ' + hitTrack.id + ', *' + hitTrack.name + '*, has ' + hitTrack.ls.length + ' lesson' + (hitTrack.ls.length > 1 ? 's' : '') + (extra.length ? ', plus related lessons elsewhere' : '') + ':';
    } else {
      if (!scored.length) return null;
      const top = scored.filter(x => x.s >= scored[0].s * .5).slice(0, 6);
      items = top.map(x => link(x.k, 'Track ' + x.k.track.id + ', ' + x.k.track.name + ' · ' + blurb(x.k)));
      lead = (top.length === 1 ? 'One lesson covers' : top.length + ' lessons cover') + ' that:';
    }
    const k0 = books.find(k => k.slug === items[0].slug);
    return result('nav', lead, [{ type: 'links', h: hitTrack ? hitTrack.name : 'Lessons', items }], 'high', { about: hitTrack ? hitTrack.name : undefined, follow: k0 && k0.slug !== page.slug ? ['What is ' + k0.title.split(/[:,]/)[0].replace(/^(how|why|what) /i, '') + '?'].filter(x => x.length < 60) : [] });
  }

  // ---------------------------------------------------------------- the section being read
  // "What is this section about?", "explain this": only when the question names no topic of its own.
  // "it" and "that" mean the last answer, when there is one.
  const HERE = /^\s*(?:(?:ok|so|and|please|pls|can you|could you)[, ]+)*(?:what(?:'?s| is| does)? (this|that|the current) (?:section|part)(?: (?:all )?(?:about|mean|say|cover))?|(?:explain|summari[sz]e|recap) (this|that|it|the current (?=section|part))(?: ?(?:section|part))?(?: (?:to me|simply|again|in (?:simple|plain) (?:terms|english)))?|what(?:'?s| is) this(?: about)?|what am i (?:reading|looking at))(?: here)?(?: please)?\s*[?.!]*$/i;
  function section(text, st) {
    const i = page.secs.findIndex(x => x.id === st.here); if (i < 0) return null;
    const more = st.intent === 'section' && FOLLOW.more.test(text), m = HERE.exec(text);
    if (!more && (!m || st.about && /^(that|it)$/i.test(m[2] || ''))) return null;
    const sec = page.secs[i], seen = more && st.shown || [];
    const own = mine.docs.filter(d => d.sec === sec && !/^(quiz|about)$/.test(d.k) && !seen.includes(d.p.i)), prose = own.filter(d => !/^(code|term)$/.test(d.k));
    const ds = prose.length || more ? prose : own;
    const parts = compose(ds.map(d => ({ d, s: 1, cov: 1 })), parse('', here), 'summary', { want: 3 });
    const n = (page.quiz || []).findIndex(q => q.s === i); if (!parts.length && !more && n >= 0) parts.push(quizPart(n, mine));
    const h = sec.h || page.title;
    return result('section', parts.length ? 'From the section you are reading, *' + h + '*:' : (more ? 'That is all of the section *' : 'You are reading *') + h + (more ? '*.' : '*. It has no text to quote.'), parts, 'high', { about: h });
  }

  // ---------------------------------------------------------------- ask
  function answer(text, st, o) {
    o = o || {}; text = (text || '').replace(/\s+/g, ' ').trim(); if (!text) return result('help', 'Ask me anything this page teaches.', [], 'none', { follow: o.dry ? [] : suggest() });
    if (text === text.toUpperCase() && /[A-Z]{4}.*\s/.test(text)) text = text.toLowerCase();
    let long = false, full = text;
    if (text.length > 420) { const qs = text.match(/[^.?!]*\?/g); long = true; if (qs && qs[qs.length - 1].trim().length < 260 && qs[qs.length - 1].trim().length > 12) text = qs[qs.length - 1].trim(); }
    text = text.replace(/\b\d{2}(?=[A-Z][a-z])/g, ''); // a pasted card number: "09Lineage backend"
    const read = st.here && section(text, st); if (read) return read;
    let intent = intentOf(text); const wide = st.scope === 'course' || page.slug === 'index';

    // small talk and fixed pages
    if (intent === 'hello') return result('hello', 'Hello. Ask me about *' + page.title + '*.', [], 'high', { follow: o.dry ? [] : suggest() });
    if (intent === 'thanks') return result('thanks', 'Good. Want to check it stuck?', [], 'high', { follow: ['Quiz me', 'What can go wrong?', 'What should I read next?'].filter(s => s !== 'Quiz me' || hasKind.quiz).filter(s => s !== 'What can go wrong?' || hasKind.trouble) });
    if (intent === 'help') return result('help', 'I look things up in this course and show you the exact passage. I’m not an AI, so I can’t chat or guess. Try one of these:', [], 'high', { follow: o.dry ? [] : suggest() });
    if (OFF.test(text)) return none(null, 'off');
    if (intent === 'simple') { const t = text.replace(INTENTS.find(x => x[0] === 'simple')[1], ' ').replace(/\s+/g, ' ').trim(); if (t.length > 3) text = t; }
    const cloud = Object.keys(CLOUDQ).find(c => CLOUDQ[c].test(text)); const clouds = Object.keys(CLOUDQ).filter(c => CLOUDQ[c].test(text));

    // the thread: "why?", "and on AWS?", "the second one"
    let used = text, linked = false; const tail = parse(text.replace(CLOUDQ.aws, ' ').replace(CLOUDQ.gcp, ' ').replace(CLOUDQ.azure, ' '), here); const content = tail.hard.filter(x => !x.how || x.how);
    const ord = FOLLOW.ordinal.exec(text); let skip = null;
    if (ord && st.items && st.items.length && text.split(' ').length < 9 && content.filter(x => !/^(on|one|item|row|step|option|point)$/.test(x.t)).length === 0) {
      const n = { first: 0, '1st': 0, second: 1, '2nd': 1, third: 2, '3rd': 2, fourth: 3, '4th': 3, fifth: 4, '5th': 4, last: st.items.length - 1 }[ord[1].toLowerCase()]; const it = st.items[n];
      if (it) { used = it; linked = true; if (intent === 'define' || intent === 'list') intent = 'any'; }
    } else if (FOLLOW.more.test(text) && st.q) { used = st.q; linked = true; skip = st.shown || []; intent = 'any'; }
    else if (FOLLOW.example.test(text) && st.about) { used = st.about; linked = true; intent = 'code'; skip = st.shown || []; const r = look(used, 'code', here, st, { clouds: [], skip, linked }); if (!r.parts.some(p => p.type === 'code')) { used = 'show me the code'; linked = false; skip = null; } }
    else if (st.about && !/^(quiz|summary|next|prereq)$/.test(intent) && pointsBack(text, content, intent)) { used = text + ' ' + st.about; linked = true; if (intent === 'compare' && !CMP[0].test(text) && !/\b(it|this|that)\b/i.test(text)) intent = 'proscons'; if (intent === 'why') skip = st.shown; if (intent === 'any' && cloud) intent = st.intent && st.intent !== 'define' ? st.intent : 'any'; }

    if (intent === 'quiz') {
      if (!hasKind.quiz) return result('quiz', 'This page has no quiz.', [], 'none', { follow: o.dry ? [] : suggest().slice(0, 3) });
      const rest = parse(text.replace(/\b(quiz|test|ask|give|me|my|myself|questions?|another|next|practice|on|about|a|some|knowledge)\b/gi, ' '), here); let n = st.quiz === undefined ? 0 : (st.quiz + 1) % page.quiz.length;
      if (rest.hard.length && !rest.hard.every(x => x.gone)) { const h = search(rest, 'any', here, {}).find(r => r.d.k === 'quiz'); if (h) n = h.d.quiz; }
      return result('quiz', 'From the page’s own quiz:', [quizPart(n, mine)], 'high', { quiz: n, follow: page.quiz.length > 1 ? ['Next question'] : [] });
    }
    if (intent === 'summary' && !tail.hard.filter(x => !/^(summar|recap|takeaway|gist|nutshel|overview|idea|cours|site|kei|tldr|tl|dr|about|cover|rememb)/.test(x.t)).length) return result('summary', 'This page in short:', summary(mine), 'high');
    if (intent === 'next') { const r = nextUp(text); if (r) return r; }
    if (intent === 'prereq') { const r = before(tail); if (r) return r; }

    if (!o.sub && !linked) { const r = navigate(text); if (r) return r; }

    // two or three questions at once
    if (!o.sub && !linked && !long) { const qs = splitQ(text); if (qs.length > 1) { const r = multi(qs, text, st); if (r) return r; } }

    let res = look(used, intent, o.ix || here, st, { cloud, clouds, skip, long, full, linked, seen: linked ? st.shown : null, wide: !!o.ix });
    if (!o.ix && (wide || res.level === 'none' || res.level === 'medium' && res.soft && !linked) && courseList.length && !(linked && st.at === page.slug)) {
      const far = look(used, intent, all(), st, { cloud, clouds, skip, long, full, linked, wide });
      const rank = { high: 2, medium: 1, none: 0 }; if (rank[far.level] > rank[res.level] || wide && rank[far.level] === rank[res.level] && far.level !== 'none') res = far;
    }
    if (linked && skip && res.level === 'none') return result('none', st.about ? 'That’s all this page says about *' + st.about + '*.' : 'That’s all I have on that.', [], 'none', { near: [], follow: o.dry ? [] : suggest().filter(s => s.toLowerCase() !== st.q).slice(0, 3), about: st.about });
    res.linked = linked; return res;
  }
  // "why?", "and on AWS?", "is it safe?": the topic is the one we were on. "What can go wrong?" alone is about the page.
  function pointsBack(text, content, intent) {
    const pro = /\b(it|its|that|this|this one|they|them|these|those|one)\b/i.exec(text);
    if (!content.length) return !!pro || /^\s*(and|but|so|ok|what about|how about)\b/i.test(text) || !/^(trouble|code|number|list)$/.test(intent);
    if (content.length === 1 && text.split(' ').length < 6 && /^(cheap|fast|slow|safe|eas|simpl|quick|relia)/.test(content[0].t)) return true; // "which is cheaper?"
    if (!pro || content.length > 2) return false;
    return text.toLowerCase().indexOf(content[0].raw.toLowerCase()) > pro.index; // the pronoun comes first, so it isn't answered in the sentence
  }
  function splitQ(t) { // ?, ;, "and also", numbered asks; a bare "and" only before a new question word
    const mk = /(?:^|\s)\(?([1-5])[.)]\s+/g, ns = [...t.matchAll(mk)].map(m => +m[1]);
    let v = ns.length > 1 && ns.every((n, i) => n === i + 1) ? t.split(mk).filter((s, i) => i && i % 2 === 0) : t.split(/\?+\s*|;\s+|,?\s+and also\s+|,\s+also\s+/i);
    v = v.map(s => s.trim().replace(/[?.!,;:]+$/, '')).filter(s => s.length > 5);
    if (v.length < 2) { const m = /^(.{8,}?)[,;]? (?:and|also|then) ((?:what|why|how|when|where|which|who|can|does|is)\b.{6,})$/i.exec(t.replace(/\?+$/, '')); v = m && !CMP.some(r => r.test(t)) && /^(what|why|how|when|where|which|who|explain|define|tell|show)/i.test(m[1]) ? [m[1], m[2]] : v; }
    return v.slice(0, 3).map(s => s.replace(/^(and|also|then)\s+/i, '')); }

  function pageFor(s) { const q = toks(s).filter(t => !STOP.has(t)); const all1 = [page, ...courseList].filter(k => k.slug !== 'index'); let best = null; all1.forEach(k => { const t = toks(k.title); const n = q.filter(x => t.includes(x)).length / (q.length || 1) - t.length / 400; if (n > .6 && (!best || n > best.n)) best = { n, k }; }); return best && best.k; }
  function nextUp(text) {
    const aft = /\bafter (?:the |reading |finishing )?(?!this)(.+?)(?: page| lesson)?[?.!]*$/i.exec(text || ''); const ab = aft && pageFor(aft[1]); const nx = (ab || page).nav && (ab || page).nav.next; const parts = [];
    if (nx) parts.push({ type: 'text', text: nx.title, h: 'Next page', src: { slug: nx.slug, title: nx.title, sec: 'top', h: nx.title, a: 'body', p: '' } });
    if (!parts.length) return page.slug === 'index' ? before() : null;
    return result('next', 'After ' + (ab ? '*' + ab.title + '*' : 'this page') + ' comes *' + nx.title + '*.', parts, 'high');
  }
  function before(q) {
    const pre = page.nav && page.nav.pre; const parts = []; if (page.slug === 'index') { const it = mine.docs.filter(d => /start with|start here|^1 /i.test(d.body) && d.p.items)[0]; const st = mine.docs.filter(d => d.p.k !== 'row' && /Six stages|Storage comes first/i.test(d.body))[0]; [it, st].forEach(d => d && parts.push(part(d, q || { terms: [] }, 'list'))); return parts.length ? result('prereq', 'Where to start:', parts.slice(0, 2), 'high') : null; }
    if (pre) parts.push({ type: 'text', text: pre.t, h: pre.h, src: { slug: 'index', title: 'Course home', sec: '', h: pre.h, a: pre.a, p: '' } });
    const pv = page.nav && page.nav.prev; if (pv && pv.slug !== 'index') parts.push({ type: 'text', text: pv.title, h: 'The page before this one', src: { slug: pv.slug, title: pv.title, sec: 'top', h: pv.title, a: 'body', p: '' } });
    return parts.length ? result('prereq', 'Before this page:', parts, 'high') : null;
  }

  // one question against one index
  function look(text, intent, ix, st, o) {
    const q0 = parse(text, ix), q = ix === here && intent !== 'define' && page.slug !== 'index' ? onTopic(q0) : q0; const fix = q.fixed.filter(([a, b]) => stem(a.toLowerCase()) !== b && nice(b, ix) !== a.toLowerCase());
    const note = fix.length ? ' (I read ' + fix.map(([a, b]) => '“' + a + '” as *' + nice(b, ix) + '*').join(', ') + '.)' : '';
    const done = (parts, level, lead, extra) => { const b0 = parts[0] && parts[0].src; const far = b0 && b0.slug !== page.slug && !/^The page for that/.test(lead); lead = (far ? level === 'high' ? 'This page doesn’t cover that, but *' + b0.title + '* does:' : 'This page doesn’t cover that. The closest the course gets is *' + b0.title + '*:' : lead) + note; if (o.wide && b0 && !/^The page for that|side by side/.test(lead)) lead = (level === 'high' ? 'From *' : 'The closest I found is in *') + b0.title + '*:' + note; return result(intent, lead, parts, level, fix.length ? Object.assign({ fixed: { from: fix[0][0], to: nice(fix[0][1], ix) } }, extra) : extra); };
    const cmpOk = o.clouds.length < 2 || /\bvs\b|versus|differ|compar/i.test(text);
    if (intent === 'compare' && cmpOk || / or /i.test(text) && /\b(should|which|better|use|choose|pick)\b/i.test(text)) {
      const c = compare(text, ix, st);
      if (c && !c.miss) return done(c.parts, c.level, '*' + c.a + '* and *' + c.b + '*, side by side:', { about: c.a + ' ' + c.b, kind: 'compare' });
      if (c && c.n === 1) { if (courseList.length && ix === here) return Object.assign(none(q), { soft: true }); return done(c.parts, 'medium', 'I found *' + c.has + '*, but nothing here on *' + c.lost + '*:', { about: c.has, soft: true, kind: 'compare' }); }
      if (c && c.n === 2 && c.a && c.b) return none(q);
    }
    if (o.cloud && !q.hard.filter(x => !/^(aws|amazon|gcp|googl|azur|microsoft|cloud)$/.test(x.t)).length) { // "on AWS?" with no topic
      const rows = ix.docs.filter(d => d.p.k === 'row' && d.sec.kind === 'clouds' && d.kb === page && d.p.rows.slice(1).some(r => CLOUDQ[o.cloud].test(r[0]) || CLOUDS[o.cloud].test(r[0])));
      if (rows.length) { const t = rowTable(rows.filter(d => d.p.tb === rows[0].p.tb).slice(0, 6), q, { cols: h => CLOUDQ[o.cloud].test(h) || CLOUDS[o.cloud].test(h) }); return done([t], 'high', 'On ' + CLOUDNAME[o.cloud] + ', from *' + t.src.h + '*:', { about: st.about }); }
    }
    const g = gist(text); let cur = null; // a phrasing someone wrote down for this passage
    const said = a => { const n = a.filter(x => g.includes(x)).length; return n / (a.length + g.length - n); };
    if (g.length && ix.route) courseList.forEach(k => { if ((k.asks || []).some(a => said(a) > .74)) want(k.slug); });
    if (g.length && !o.skip) for (const b of ix.books) for (const a of b.asks) { const s = said(a.w); if (s > .74 && (!cur || s > cur.s)) cur = { s, ds: a.ds }; }
    if (cur) return done(compose(cur.ds.map(d => ({ d, s: 99, cov: 1, hit: 9 })), q, intent, { want: 3, cloud: o.cloud }), 'high', 'From *' + (cur.ds[0].sec.h || cur.ds[0].kb.title) + '*:', { about: q.hard.map(x => x.as).join(' ') || cur.ds[0].name });
    const subj0 = subject(text); const head = subj0.replace(/\s+(do|does|did|in|on|for|within|inside|with|using|work|works|actually)\b.*$/i, '').trim();
    let subj = subj0, ent = subj && !(o.skip && intent !== 'code') ? named(subj, ix) : null;
    if (!ent && head && head !== subj0 && head.length > 2 && !(o.skip && intent !== 'code')) { ent = named(head, ix); if (ent) subj = head; }
    // whole-topic questions: "what can go wrong?", "show me the code", "which numbers"
    if (!q.hard.filter(x => !/^(incid|wrong|fail|crash|break|broken|mistak|pitfal|gotcha|cod|snippet|command|script|quer|sql|python|number|latenc|price|pric|rememb|outag|error|piec|compon|troubl|bug|debug|yaml|syntax|lab|option|knob|tun|advantag|disadvantag|bite)/.test(x.t)).length) {
      const pick = { trouble: d => d.p.k === 'incident', code: d => d.p.k === 'code' && d.p.lang !== 'out' && d.p.lang !== 'txt', number: d => d.sec.kind === 'numbers', list: d => d.p.k === 'def' && d.sec.kind === 'pieces', any: null }[intent];
      if (pick && ix === here) { const ds = mine.docs.filter(pick); if (ds.length) return done(wholeTopic(intent, ds, q), 'high', { trouble: 'What goes wrong, from *' + ds[0].sec.h + '*:', code: 'Code from *' + ds[0].sec.h + '*:', number: 'From *' + ds[0].sec.h + '*:', list: 'From *' + ds[0].sec.h + '*:' }[intent], { about: page.title }); }
      if (!q.hard.length && !ent) return none(q);
    }
    if (ent && /^(define|simple|any|list|where)$/.test(intent) && ent.k !== 'row') {
      const topic = key(ent.name).includes(key(subj)) ? subj : ent.name;
      const hits = [{ d: ent, s: 99, cov: 1, hit: 9 }]; const open = ent.k === 'about' && book(ent.kb.slug).docs.find(d => d.sec.kind === 'intro' && d.k === 'text' && d.body.length > 90); const rest = open ? [{ d: open, s: 98, cov: 1, hit: 1 }] : search(q, intent === 'simple' ? 'simple' : 'how', ix, o).filter(r => r.d.kb === ent.kb && r.d !== ent && r.d !== ent.card && r.cov > .75 && /^(text|qa)$/.test(r.d.p.k) && r.d.k !== 'about' && r.d.item === undefined && !/^(next|lab|numbers|clouds|incidents|sim)$/.test(r.d.sec.kind) && !/^(how to read|sources|read next)/i.test(r.d.h || '') && key(r.d.name) !== key(ent.name) && worth(r.d.body, q) > q.total * .7);
      if (rest[0] && (open || ent.k === 'about')) hits.push(rest[0]);
      const parts = compose(hits, q, intent === 'where' ? 'where' : 'define', { want: 2, max: 260 });
      return done(parts, 'high', ent.p.go ? 'The page for that is *' + ent.name + '*:' : intent === 'where' ? 'Look in *' + ent.sec.h + '*:' : 'From *' + ent.sec.h + '*:', { about: topic });
    }
    const hits = search(q, intent, ix, o).filter(r => r.d.k !== 'code' || !o.linked || !/^(why|define|simple|where)$/.test(intent)); if (!hits.length) return none(q);
    const best = hits[0]; const gone = q.hard.filter(x => x.gone).length;
    // honesty: how much of what was asked is really in the passage?
    let cov = best.cov; const hardW = q.hard.reduce((s, x) => s + x.w, 0); const near = hits.slice(0, 4).filter(r => r.s > best.s * .6);
    const inPass = d => { const st2 = stemsOf(d) + toks(d.sec.h + ' ' + (d.cols || '') + ' ' + (ix === here ? '' : d.kb.title)).join(' ') + ' '; return q.hard.reduce((s, x) => s + x.w * Math.max(0, ...x.alts.map(([seq, w]) => seq.every(y => st2.includes(' ' + y + ' ')) ? Math.min(1, w + .1) : 0)), 0); };
    if (hardW) cov = Math.max(...near.map(r => inPass(r.d))) / hardW; const lead1 = near.find(r => hardW && inPass(r.d) / hardW >= cov - .01) || best;
    if (cov > best.cov && lead1 !== best && inPass(best.d) / (hardW || 1) < cov - .15) { hits.splice(hits.indexOf(lead1), 1); hits.unshift(lead1); }
    if (intent === 'define' && !says(q, hits[0].d)) { const i = hits.slice(0, 8).findIndex(r => r.s > best.s * .4 && says(q, r.d)); if (i > 0) hits.unshift(hits.splice(i, 1)[0]); }
    const inHeads = (d, x) => x.alts.some(([seq, w]) => w > .9 && seq.every(y => toks(d.name + ' ' + d.q + ' ' + d.h).includes(y)));
    if (intent === 'define' && !says(q, hits[0].d) && !q.hard.some(x => inHeads(hits[0].d, x))) { const i = hits.slice(0, 8).findIndex(r => r.s > best.s * .4 && inPass(r.d) / hardW > cov - .15 && q.hard.some(x => inHeads(r.d, x))); if (i > 0) hits.unshift(hits.splice(i, 1)[0]); }
    const strong = hits[0].d; const inHead = q.hard.some(x => (' ' + toks([strong.name, strong.q, strong.h, ix === here ? '' : strong.kb.title].join(' ')).join(' ') + ' ').includes(' ' + x.t + ' '));
    let level = cov >= .78 ? 'high' : cov >= (o.linked ? .4 : q.hard.length > 3 && ix === here ? .48 : .58) && q.hard.length > 1 ? 'medium' : 'none';
    if (level === 'high' && q.hard.length === 1 && !ent && !inHead && near.length < 2) level = 'medium';
    if (level === 'high' && q.hard.length > 2 && !inHead && cov < .9) level = 'medium';
    if (level === 'high' && q.hard.length > 1 && !q.hard.every(x => x.alts.some(([seq]) => seq.every(y => (' ' + toks([strong.name, strong.q, strong.h].join(' ')).join(' ') + ' ').includes(' ' + y + ' ')))) && strong.k !== 'row' && strong.k !== 'code') { const ws = q.hard.reduce((a, x) => a + x.w, 0); if (!inHead && Math.max(0, ...sentences(strong.body).map(([a, b]) => worth(strong.body.slice(a, b), { terms: q.hard }))) < ws * .7) level = 'medium'; }
    if (level === 'high' && intent === 'define' && !says(q, strong) && !(/^(def|term|qa|incident)$/.test(strong.k) && q.hard.every(x => inHeads(strong, x)))) level = 'medium';
    const together = Math.max(0, ...sentences(strong.body).map(([a, b]) => worth(strong.body.slice(a, b), { terms: q.hard }))) > hardW * .8;
    if (level === 'medium' && !inHead && (ix !== here || q.hard.length < 3 && !together)) level = 'none';
    if (level === 'high' && !ent && q.hard.length < 3 && Math.max(0, ...q.hard.map(x => x.w)) < 2.1 && !inHead && !o.linked && !/^(number|code|trouble)$/.test(intent)) level = 'none'; // only words that are everywhere
    if (level === 'high' && strong.k === 'row' && !inHead && intent !== 'number') level = 'medium';
    const amount = intent === 'number' && !/how (big|large)|size/i.test(text) && measureFor(text); if (amount && level === 'high' && !hits.slice(0, 3).some(r => amount.test(r.d.body))) level = 'medium';
    if (gone && level === 'high') level = 'medium'; if (gone >= q.hard.length) level = 'none'; if (gone && q.hard.length < 3) level = 'none';
    if (level === 'none' && !ent && !o.skip && gone < q.hard.length) { // a scenario: many words, and one passage carries most of them
      const hw = q.hard.filter(x => !x.gone); let pick = null, pn = 0, pv = 0;
      if (hw.length >= 4) for (const r of hits.slice(0, 12)) { const st2 = stemsOf(r.d) + toks(r.d.sec.h + ' ' + (r.d.cols || '') + ' ' + (ix === here ? '' : r.d.kb.title)).join(' ') + ' '; const n = hw.filter(x => x.alts.some(([seq, w]) => w > .5 && seq.every(y => st2.includes(' ' + y + ' ')))).length; const v = n - (r.d.k === 'code' && intent !== 'code' ? .6 : 0); if (v > pv) { pv = v; pn = n; pick = r; } }
      if (pick && pn >= 4 && pn / hw.length >= .45) { hits.splice(hits.indexOf(pick), 1); hits.unshift(pick); level = 'medium'; }
    }
    if (!q.hard.length) level = q.terms.length && linkedOnly(st) ? 'medium' : 'none';
    if (o.long && level === 'none' && hits[0].hit >= 3) level = 'medium';
    if (o.skip && o.skip.length) { const left = hits.filter(r => !o.skip.includes(r.d.p.i) && r.cov > .6); if (!left.length) return none(q); hits.splice(0, hits.length, ...left); }
    if (level === 'none') return none(q);
    const qOf = d => { const t = ' ' + toks(d.q || '').join(' ') + ' '; return q.hard.reduce((a, x) => a + (x.alts.some(([seq, w]) => w > .5 && seq.every(y => t.includes(' ' + y + ' '))) ? x.w : 0), 0) / (hardW || 1); };
    const board = d => /^(interview|quiz)$/.test(d.sec.kind) && qOf(d) < .6 && !/\b(interview|whiteboard|quiz|test me)\b/i.test(text);
    if (board(hits[0].d) && /^(why|howto|trouble)$/.test(intent)) { const b0 = hits[0], i = hits.slice(1, 10).findIndex(r => !board(r.d) && r.d.k !== 'about' && !/^(intro|lab|sim|next|deeper)$/.test(r.d.sec.kind) && r.d.kb === b0.d.kb && r.s >= b0.s * .5 && r.d.k !== 'code' && (!hardW || inPass(r.d) >= hardW * (cov - .2))); if (i >= 0) { const r = hits.splice(i + 1, 1)[0]; r.s = Math.max(r.s, b0.s); hits.unshift(r); } }
    const floor = hits[0].s * (level === 'high' ? .58 : .75); const enough = hits.filter(r => r.s >= floor && r.d.kb === hits[0].d.kb && inPass(r.d) >= hardW * (cov - .3));
    let want = level === 'medium' ? (intent === 'compare' ? 2 : 1) : intent === 'code' ? 2 : /^(list|proscons|trouble|any)$/.test(intent) ? 3 : 2;
    if (level === 'medium' && /^(why|howto|trouble|any)$/.test(intent) && hits[0].d.sec.kind === 'intro' && hits[0].d.p.k === 'text' && !o.skip) { // the story names the case; add the passage that explains it
      const b0 = hits[0], cue = d => Math.min(4, (d.body.match(/\b(cause[sd]?|root cause|fix(es|ed)?|because|so that|instead|look for|check|set |use )/gi) || []).length);
      let pk = null, pv = 0; for (const r of hits.slice(1, 12)) { const d = r.d; if (d.kb !== b0.d.kb || d.k === 'about' || /^(intro|quiz)$/.test(d.sec.kind) || d.k === 'code' || d.k === 'caption' || r.s < b0.s * .15) continue; const v = r.s * (1 + .25 * cue(d)); if (cue(d) && v > pv) { pv = v; pk = r; } }
      if (pk) { if (enough.includes(pk)) enough.splice(enough.indexOf(pk), 1); enough.splice(1, 0, pk); want = Math.max(want, 2); }
    }
    q.cue = /^(why|trouble|howto)$/.test(intent); const parts = compose(enough, q, intent, { want, cloud: o.cloud });
    if (!parts.length) return none(q);
    const s = hits[0].d; const about = ent ? ent.name : q.hard.filter(x => !x.gone).slice(0, 4).map(x => x.how === 'fix' ? nice(x.t, ix) : x.as).join(' ') || s.name;
    const at = s.sec.h || s.kb.title; const lead = o.long ? 'That’s a long one, so I looked for ' + q.hard.filter(x => !x.gone).slice(0, 4).map(x => '*' + x.as + '*').join(', ') + ':' : level === 'medium' ? 'The closest this page gets, from *' + at + '*:' : s.p.go ? 'The page for that is *' + s.name + '*:' : intent === 'where' ? 'Look in *' + at + '*:' : 'From *' + at + '*:';
    return done(parts, level, lead, { about, soft: level === 'medium' });
  }
  const linkedOnly = st => !!st.about;
  function wholeTopic(intent, ds, q) {
    if (intent === 'trouble') return [{ type: 'list', h: ds[0].sec.h, items: ds.slice(0, 6).map(d => d.p.h), more: Math.max(0, ds.length - 6), ordered: false, src: { ...src(ds[0]), a: ds[0].sec.a } }, part(ds[0], q, 'trouble')].flat();
    if (intent === 'number') { const txt = ds.find(d => d.p.k !== 'row' && /\d/.test(d.body)); const rows = ds.filter(d => d.p.k === 'row' && d.p.tb === (ds.find(x => x.p.k === 'row') || { p: {} }).p.tb); const t = rows.length ? rowTable(rows.slice(0, 6), q) : null; if (t) t.more = Math.max(0, rows.length - 6); return [txt && part(txt, q, 'number'), t].flat().filter(Boolean); }
    if (intent === 'list') return [{ type: 'list', h: ds[0].sec.h, items: ds.slice(0, 12).map(d => d.name), more: Math.max(0, ds.length - 12), ordered: false, src: { ...src(ds[0]), a: ds[0].sec.a } }];
    return ds.slice(0, 2).map(d => part(d, q, intent)).flat();
  }
  const words = new Map(); // stem -> a word as written on the page, for "I read X as Y"
  function nice(t, ix) { if (!words.size) here.docs.forEach(d => (clean([d.name, d.h, d.body].join(' ')).match(WORD) || []).forEach(w => { const s = stem(w.toLowerCase()); if (!words.has(s) || words.get(s).length > w.length) words.set(s, w); })); if (words.has(t)) return words.get(t).toLowerCase(); const a = ix.post.get(t); if (ix.route) { const p = postings(t)[0]; if (p) want(idx.pages[p[0]].slug); } if (!a) return t; const m = (clean(ix.docs[a[0]].body + ' ' + ix.docs[a[0]].name).match(WORD) || []).find(w => stem(w.toLowerCase()) === t); return (m || t).toLowerCase(); }
  function subject(t) { // what the question is about, with the question taken off
    let s = t.replace(/[?!.]+\s*$/, '').replace(/\([^)]*\)/g, ' ').trim(); for (let i = 0; i < 4; i++) s = s.replace(/^(so|and|but|ok(ay)?|hey|hi|um+|please|pls|can|could|would|you|do|does|i|just|quickly|me|to|what'?s?|wat|whats|who|is|are|was|an?|the|define|explain|describe|meaning|definition|of|tell|show|give|about|mean(ing)? of|need|want|know|understand|where|which|how|why|when|in simple (terms|words)|simply|eli5)\b[\s,:]*/i, '');
    s = s.replace(/\b(in (simple|plain|easy|layman'?s?)\s?(terms|words|english)?|simply|please|pls|exactly|actually|to me|for (beginners?|dummies)|like i'?m (a |an )?\w+( years? old)?|mean(s|ing)?|stands? for|do(es)?|work(s|ing)?|used for|here|on this page|in this (page|context)|on (aws|gcp|azure)|again|and why.*|matter)\s*$/i, '').trim(); return s.replace(/\b(mean(s)?|stands? for|do(es)?|works?|matter)$/i, '').trim();
  }

  // nearest lessons in the whole course, for answers that are weak or missing
  function closest(text, about) {
    if (!courseList.length) return [];
    const ix = all(), q = parse(text + (about ? ' ' + about : ''), ix); if (!q.hard.length) return [];
    const seen = new Set(), out = [];
    for (const r of search(q, 'any', ix, { wide: true }).slice(0, 60)) {
      const k = r.d.kb; if (k.slug === 'index' || seen.has(k.slug) || r.hit < 1) continue;
      if (out.length && r.s < .35 * out[0].s) break; seen.add(k.slug);
      const label = r.d.q || r.d.name || r.d.h || k.title;
      out.push({ s: r.s, slug: k.slug, title: k.title, label: label.length > 90 ? label.slice(0, 87) + '…' : label, ask: askAbout(r.d) });
      if (out.length >= 3) break;
    }
    return out.map(x => ({ slug: x.slug, title: x.title, label: x.label, ask: x.ask }));
  }

  function suggest() {
    if (suggest.c) return suggest.c; const out = [], add = s => { if (s && out.length < 4 && !out.includes(s) && quick(s) === 'high') out.push(s); };
    if (page.slug === 'index') { ['Where should I start?', 'What is Iceberg?', 'What is a vector index?', 'What is this page about?', 'Where do I learn Kafka?', 'What is RAG?'].forEach(add); return suggest.c = out; }
    const body = page.p.map(p => p.t || (p.items || []).join(' ')).join(' ').toLowerCase(); const count = n => body.split(n.toLowerCase()).length;
    const key1 = mine.docs.filter(d => (d.k === 'term' || d.p.k === 'def' && d.sec.kind === 'pieces') && d.name.length < 34).sort((a, b) => count(b.name) * (b.card || b.k === 'def' ? 1.5 : 1) - count(a.name) * (a.card || a.k === 'def' ? 1.5 : 1));
    key1.slice(0, 3).some(d => { add(askAbout(d)); return out.length; });
    const iv = mine.docs.filter(d => d.p.k === 'qa' && d.q.length < 80 && /\?$/.test(d.q)).sort((a, b) => a.q.length - b.q.length); iv.slice(0, 3).some(d => { const n = out.length; add(d.q); return out.length > n; });
    if (hasKind.trouble) add('What can go wrong?'); if (hasKind.number) add('Which numbers should I remember?'); add('Summarise this page'); add('Show me the code'); key1.slice(1, 5).forEach(d => add(askAbout(d)));
    return suggest.c = out;
  }

  function ask(text, state, opt) {
    const whole = courseList; if (opt && opt.local) courseList = []; need.clear();
    try { const r = reply(text, state); return need.size ? { need: [...need] } : r; } finally { courseList = whole; }
  }
  function reply(text, state) {
    const st = Object.assign({}, state || {}); const r = answer(text, st, {}); const keepTopic = /^(hello|thanks|help|quiz)$/.test(r.kind) || r.level === 'none';
    const shown = r.parts.flatMap(p => [...(p.ids || []), p.src && p.src.p]).filter(Boolean); r.parts.forEach(p => { delete p.ids; });
    const items = r.parts.flatMap(p => p.type === 'list' ? p.items : p.type === 'table' ? p.rows.map(x => x[0]) : []);
    r.state = { about: keepTopic ? st.about : r.about || st.about, q: keepTopic ? st.q : r.linked ? st.q || text : text, intent: r.kind, shown: (r.linked ? st.shown || [] : []).concat(shown).slice(-24), items: items.length ? items : keepTopic || r.linked ? st.items : r.parts.map(p => p.name).filter(Boolean), at: r.sources[0] ? r.sources[0].slug : st.at, quiz: r.quiz === undefined ? st.quiz : r.quiz, asked: [...(st.asked || []), String(text || '').toLowerCase()].slice(-12), scope: st.scope };
    if (!r.follow.length && r.parts.length) r.follow = follow(r, { text: text || '', hard: r.about ? [1] : [] }, r.kind, r.state);
    if (r.soft && !courseList.length) r.needCourse = true;
    if ((r.level === 'none' || r.level === 'medium') && !r.closest && !/^(hello|thanks|help|quiz)$/.test(r.kind) && !(r.linked && r.level === 'none')) { const c = closest(text || '', r.linked ? st.about : ''); if (c.length) r.closest = c; }
    r.about = r.state.about || undefined; delete r.linked; delete r.soft; delete r.quiz; if (r.about === undefined) delete r.about; return r;
  }
  return { ask, suggest: () => suggest().slice(), setCourse, addPage };
}

const api = { create, _: { stem, dist, build, makeIndex, split } };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LBAsk = api;
})(typeof self !== 'undefined' ? self : this);
