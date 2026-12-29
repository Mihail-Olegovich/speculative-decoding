import {Lesson} from './intro-player.js?v=47';
import {World3D} from './world3d.js?v=47';
const navy='#596778',amber='#cbb487',cyan='#b1c4d2',green='#689982',red='#bd7572',pale='#d0d0d0';
const words=['Учёные','выяснили',',','что','пчёлы','указывают','направление','танцем','громко','.'];
const frames = {
  overview: [
    ['Начало фразы', 'Читаем слева направо. Каждый брусок обозначает один токен, включая запятую. Четыре голубых токена уже известны.'],
    ['Первый проход', 'Основная модель читает «Учёные выяснили, что» и вычисляет вероятность каждого возможного следующего токена.'],
    ['Первый выбор', 'Из этих вероятностей выбрано слово «пчёлы». Оно становится частью ответа.'],
    ['Второй проход', 'Теперь фраза заканчивается словом «пчёлы». Чтобы выбрать «указывают», основная модель обрабатывает добавленный токен.'],
    ['Быстрая модель', 'Вернёмся к исходной фразе. Маленькая модель может предложить несколько слов подряд, поскольку каждый её проход занимает меньше времени.'],
    ['Предложенное продолжение', 'Жёлтым отмечены шесть токенов черновика. Предстоит решить, какие из них войдут в ответ.'],
    ['Проверка', 'Основная модель оценила всю фразу за один проход. Первые четыре предложения приняты. Слово «громко» отклонено. Последующая точка была предложена после «громко», поэтому её уже не проверяем.'],
    ['Убираем хвост', 'Удаляем «громко» и предложенную после него точку. Последним словом остаётся «танцем».'],
    ['Новое начало', 'После «танцем» заново выбираем токен из остаточного распределения. На этот раз выпала точка. Один проход основной модели дал четыре принятых слова и один исправляющий токен. Если генерация продолжается, следующий цикл начинается с полученного текста.']
  ],
  cycle: [
    ['Шесть кандидатов', 'Маленькая модель по очереди выбирает слова и сохраняет вероятности, с которыми она их предложила.'],
    ['Один проход', 'После «что» основная модель оценивает «пчёлы», а после «что пчёлы» — «указывают». Обе части текста уже известны, поэтому оба расчёта можно выполнить одновременно.'],
    ['Вероятность у основной модели', 'Над каждым кандидатом появился синий столбик. Его высота показывает вероятность этого слова с учётом всего текста перед ним.'],
    ['Вероятность у черновой модели', 'Жёлтый столбик показывает, как часто маленькая модель предложила бы это же слово в тех же условиях. Сравниваются два столбика над одним словом.'],
    ['Условие принятия', 'Если синий столбик не ниже жёлтого, слово принимается всегда. Если ниже, принимается только соответствующая доля предложений. Проверим слова по очереди.'],
    ['«Пчёлы»', 'Черновая модель даёт слову 30%, основная — 40%. Все предложения этого слова можно принять.'],
    ['«Указывают»', 'Порог равен 0,80. Выпало 0,42 — это левая, принимаемая часть интервала. Сохраняем «указывают».'],
    ['«Направление»', 'Обе модели дали слову 35%. Принимаем его с вероятностью 1.'],
    ['«Танцем»', 'Черновая модель даёт слову 25%, основная — 40%. Слово проходит проверку.'],
    ['«Громко»', 'Черновая модель даёт 50%, основная — 10%. Принять можно пятую часть предложений. Выпало 0,73 при пороге 0,20, поэтому слово отклонено.'],
    ['Удаление чернового хвоста', 'Убираем «громко» с проверяемой позиции и точку со следующей. Эту точку черновик предложил после «громко». В ответе пока остаётся «…направление танцем».'],
    ['Новая выборка после «танцем»', 'На освободившуюся позицию выбираем токен из остаточного распределения. Выпала новая точка. Теперь фраза заканчивается на «…направление танцем.».'],
    ['Результат прохода', 'Четыре слова и точка вошли в ответ. Если приняты все кандидаты, в последней позиции уже есть вероятности ещё одного, бонусного токена.']
  ],
  mass: [
    ['Следующий токен после «танцем»', 'Каждая пара столбиков относится к одному из четырёх продолжений. Высота показывает, какую вероятность ему даёт каждая модель.'],
    ['Что попадает в ответ сразу', 'Зелёная часть у «громко» занимает лишь пятую часть столбика черновика. У точки, «снова» и «ночью» зелёный цвет заполняет весь левый столбик — эти предложения можно принять сразу.'],
    ['Когда нужна замена', 'Красная часть остаётся только у «громко». Черновик предлагает его с вероятностью 50 %, и в 80 % таких случаев слово отклоняется. Отсюда вероятность замены 40 %.'],
    ['Выбор после отказа', 'Голубые части показывают, сколько недостаёт точке и «снова» — 25 и 15 процентных пунктов. После отказа выбираем между ними в отношении 25 к 15.'],
    ['Итоговые вероятности', 'В правом столбике для точки зелёная часть даёт 20 % напрямую, а голубая добавляет 25 процентных пунктов через замену. Вместе это нужные 45 %.']
  ]
};
// The same tokens, probabilities and acceptance states as the wide scene.
// On a phone the sequence runs down the page. A token and its two scores
// always occupy one row, leaving room for the original word at reading size.
function portrait(spec,kind,step){
 const {objects,labels,lines}=spec;
 const namePlate=(label,x,z,height,maxWidth)=>{
   label.p=[x,.13,z];
   label.height=height;
   label.width=maxWidth;
   label.faceCamera=true;
   label.border=false;
 };
 if(kind==='mass'){
   for(const box of objects){
     const i=Number(box.key.at(-2)),side=Number(box.key.at(-1));
     box.p[0]=(i%2?1:-1)*1.45+(side?1:-1)*.39;
     box.p[2]=(i<2?-2.25:2.25);
     box.size[0]=.66;
   }
   for(const label of labels){
     const i=Number(label.key.at(-1));
     namePlate(label,(i%2?1:-1)*1.45,(i<2?-2.25:2.25)+.91,.54,2.38);
   }
   spec.view={eye:[1,14,13],target:[0,.8,0],portrait:true};
   return spec;
 }
 const scored=kind==='cycle'&&step>=2;
 const center=scored?-.65:0;
 const row=i=>(i-4.5)*1.02;
 const count=objects.filter(o=>o.key.startsWith('token')&&o.opacity>0).length;
 const lastRow=objects.some(o=>o.key==='replacement')?count:count-1;
 const base=row(lastRow)+1.85;
 const modelPos={draft:[-2.15,-.06,base],target:[1.65,-.06,base]};
 const tokenIndex=key=>key.startsWith('replacement')?8:Number(key.match(/\d+$/)[0]);
 const checked=new Map(labels.filter(l=>l.key.startsWith('status')).map(l=>[tokenIndex(l.key),l.text]));
 for(const obj of objects){
   if(modelPos[obj.key]){
     const w=obj.key==='draft'?2.78:4.12;
     obj.p=modelPos[obj.key];
     obj.size=[w,.3,1.04];
   }else if(obj.key.startsWith('bar')){
     const i=Number(obj.key.at(-2)),second=Number(obj.key.at(-1));
     const len=obj.size[1]*2.05;
     obj.p=[1.44+len/2,0,row(i)+(second ? .20 : -.20)];
     obj.size=[len,.21,.31];
   }else{
     obj.p=[center,-.04,row(tokenIndex(obj.key))];
     obj.size=[3.62,.24,.84];
   }
 }
 for(const label of labels){
   if(modelPos[label.key]){
     const [x,,z]=modelPos[label.key];
     namePlate(label,x,z,.67,label.key==='draft'?2.58:3.98);
     label.background='transparent';
     label.color=label.key==='draft'?'#161616':'#ffffff';
   }else if(label.key.startsWith('status')){
     label.opacity=0;
   }else if(label.key==='replacement-status'){
     namePlate(label,center+2.67,row(8),.42,1.47);
   }else{
     const i=tokenIndex(label.key);
     const mark=checked.get(i);
     if(mark)label.text=mark+' '+label.text;
     namePlate(label,center,row(i),.76,3.56);
     label.background='transparent';
     label.color='#101010';
   }
 }
 for(const line of lines){
   const from=line.key.startsWith('draft')?'draft':'target';
   const left=from==='draft'||scored;
   line.a=[left?-3.18:3.18,.06,base-.53];
   line.b=[center+(left?-1:1)*1.89,.04,row(tokenIndex(line.key))];
   // In the probability view, leave the right hand side clear for both bars.
   if(scored&&from==='target')line.a=[-.25,.03,base-.52];
   if(scored&&from==='target')line.via=[-5.7,.1,base-1.75];
 }
 spec.view={eye:[0,18,6],target:[0,0,.7],portrait:true};
 return spec;
}

function portraitCaption(kind,step,original){
 if(kind==='mass'&&step===0)return 'Слева в каждой паре показана вероятность токена у черновика, справа — у основной модели.';
 if(kind==='overview'&&step===0)return 'Читаем сверху вниз. Четыре голубых блока — уже известные токены, включая запятую.';
 if(kind==='cycle'&&step===2)return 'Синяя полоска справа показывает вероятность кандидата у основной модели. Чем она длиннее, тем выше вероятность.';
 if(kind==='cycle'&&step===3)return 'Под синей полоской появилась жёлтая. Она показывает вероятность того же кандидата у черновика.';
 if(kind==='cycle'&&step===4)return 'Если синяя полоска не короче жёлтой, принимаем слово всегда. Иначе вероятность принятия равна отношению их длин. Проверяем кандидатов сверху вниз.';
 return original;
}

function plan(kind,s,compact){
 const objects=[],labels=[],lines=[];
 const box=(key,p,size,color,opacity=1)=>objects.push({key,p,size,color,opacity});
 const tag=(key,text,x,z,w,color=navy,y=.07,opacity=1)=>labels.push({key,text,p:[x,y,z],width:w,color,opacity});
 const edge=(key,a,b,opacity=true)=>{if(opacity)lines.push({key,a,b,color:'#8d8d8d',arc:.06})};
 let view={eye:[3.2,9,12],target:[0,0,0]};
 if(kind==='mass'){
 const p=[.10,.45,.35,.10],q=[.50,.20,.20,.10];
 ['громко','.','снова','ночью'].forEach((w,i)=>{
 const x=(i-1.5)*1.8;tag('w'+i,w,x,.85,.84);
 for(const [j,v] of [q[i],p[i]].entries()){
 const both=Math.min(p[i],q[i]),ex=v-both,xx=x+(j?.3:-.3);
 box('base'+i+j,[xx,both*3,0],[.5,both*6,.68],s?green:j?navy:amber,s===4&&!j?.18:1);
 box('cap'+i+j,[xx,both*6+ex*3,0],[.5,Math.max(.001,ex*6),.68],j?(s>=3?cyan:navy):(s>=2?red:amber),ex===0?0:s>=3&&!j?.12:1);
 }});
 view={eye:[2,5,13],target:[0,1,0]};
 }else{
 const ov=kind==='overview';
 const clearTail = s >= (ov ? 7 : 10);
 const done = s >= (ov ? 8 : 11);
 const n=clearTail ? 8 : ov ? [4,4,5,6,4,10,10][s] : 10;
 const checking=ov?s>=6:s>=1,judge=ov?s>=6:s>=5;
 const model=(k,name,x,z,w,col,op)=>{box(k,[x,-.65,z],[w,.55,1],col,op);tag(k,name,x,z,w*.88,'#252525',-.33,op)};
 model('target','Основная модель',ov?-.4:1.75,2.7,2.2,navy,ov&&s===0?0:ov&&(s===4||s===5)?.23:1);
 model('draft','Черновик',ov?-3:-2,2.45,1.5,amber,ov&&s<4?0:1);
 const qp=[.30,.5,.35,.25,.50,.40],pp=[.40,.40,.35,.4,.10,.45];
 words.forEach((word,i)=>{
 const x=(i-4.5)*.95,k=i-4,active=i<n,ok=judge&&k>=0&&k<4&&(ov||s>=5+k),bad=k===4&&judge&&(ov||s>=9);
 const color=k<0?cyan:ok?green:bad?red:judge&&k===5&&(ov||s>=9)?pale:ov&&s<4?cyan:amber;
 const z=active?0:-.48;
 box('token'+i,[x,-.06,z],[.25,.19,1.52],color,active?1:0);
 tag('t'+i,word,x,-1.17,Math.min(.89,.19+.12*word.length),'#303030',.07,active?1:0);
 if(active&&(ok||bad))tag('status'+i,ok?'✓':'×',x,-1.72,.33,bad?red:green);
 if(active&&k<0&&((ov&&s>=1&&s<4)||checking))edge('prefix'+i,[ov?-.4:1.75,-.38,2.25],[x,-.01,.77]);
 if(active&&k>=0&&((ov&&s===5)||(!ov&&s===0)))edge('draft'+i,[ov?-3:-2,-.38,2.05],[x,-.01,.77]);
 if(active&&k>=0&&(checking||ov&&(s===2||s===3)))edge('arrow'+i,[ov?-.4:1.75,-.38,2.25],[x,-.01,.77]);
 if(!ov&&k>=0)for(const [j,v] of [pp[k],qp[k]].entries()){
 const h=v*2;box('bar'+i+j,[x+(j?.12:-.12),.07+h/2,-.1],[.19,h,.27],j?amber:navy,active&&s>=2+j?1:0);
 }
 });
 if(done){
   const x=(8-4.5)*.95;
   box('replacement',[x,-.06,0],[.25,.19,1.52],navy);
   tag('replacement-word','.',x,-1.17,.31);
   tag('replacement-status','замена',x,-1.72,.73);
   edge('replacement-edge',[ov?-.4:1.75,-.38,2.25],[x,-.01,.77]);
 }
 }
 const spec={objects,labels,lines,view};
 if(compact){
   spec.caption=portraitCaption(kind,s,frames[kind][s][1]);
   return portrait(spec,kind,s);
 }
 return spec;
}
for(const [kind,title] of Object.entries({overview:'Обзор',cycle:'Один цикл',mass:'Вероятности продолжения'})){
 const lesson=new Lesson(document.getElementById(kind+'-scene'),kind,frames[kind],title,(s,compact)=>plan(kind,s,compact));document.addEventListener('visibilitychange',()=>{if(document.hidden)lesson.stop()});
}
const speed=document.querySelector('#speed'),$=s=>speed.querySelector(s);
let world,clock=0,timer,visible=false,motion=!matchMedia('(prefers-reduced-motion: reduce)').matches,rng,seq,spec,nextSeq,nextSpec,award;
const sample=()=>((rng=Math.imul(rng,1664525)+1013904223>>>0)/4294967296);
function speedFrame(reset=false){
 const [k,a,t,d]=[...speed.querySelectorAll('input')].map(e=>Number(e.value)); const prob=a/100,cycle=t+k*d,expected=Array.from({length:k+1},(_,i)=>prob**i).reduce((a,b)=>a+b);
 if(reset){clock=0;rng=42;seq=spec=award=0;nextSeq=t;nextSpec=cycle}
 while(clock>=nextSeq){seq++;nextSeq+=t}
 while(clock>=nextSpec){award=1;while(award<=k&&sample()<prob)award++;spec+=award;nextSpec+=cycle}
 const objects=[],labels=[];
 for(const [row,count,col] of [[0,seq,navy],[1,spec,green]]){
 const z=row*1.8;objects.push({key:'belt'+row,p:[0,-.32,z],size:[7.6,.12,.66],color:'#c6c6c6'});
 const progress=row?(clock-nextSpec+cycle)/cycle:(clock-nextSeq+t)/t;
 for(let i=0;i<12;i++)objects.push({key:'block'+row+i,p:[3.25-i*.57-.26*Math.min(1,progress),-.08,z],size:[.41,.34,.46],opacity:i<Math.min(count,12)?1:0,color:col});
 labels.push({key:'caption'+row,text:(row?'С черновиком':'По одному')+' · '+count,p:[-.2,.08,z+.72],width:2.7,color:navy});
 }
 world?.set({objects,labels,lines:[],view:{eye:[2,7,11],target:[0,0,.9]}},false,reset);
 speed.querySelectorAll('output').forEach((o,i)=>o.textContent=[k,a+'%',t+' мс',d+' мс'][i]);
 $('.speed-result').textContent='За цикл: '+cycle+' мс · в среднем '+expected.toFixed(2).replace('.',',')+' токена · ускорение '+(t*expected/cycle).toFixed(2).replace('.',',')+'×';
}
function run(){clearInterval(timer);timer=null;if(visible&&motion&&!document.hidden)timer=setInterval(()=>{clock+=12;speedFrame()},90)}
$('#speed-play').onclick=()=>{motion=!motion;$('#speed-play').textContent=motion?'Пауза':'Продолжить';run()};
$('#speed-play').textContent=motion?'Пауза':'Продолжить';
speed.querySelectorAll('input').forEach(el=>el.oninput=()=>speedFrame(true));
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible&&!world){try{world=new World3D($('.scene-picture'));speedFrame(true)}catch{$('.scene-picture').textContent='Для движущихся дорожек требуется WebGL2. Расчёт ниже работает без него.'}}world?.setActive(visible);run()}).observe(speed);
document.addEventListener('visibilitychange',run);speedFrame(true);
