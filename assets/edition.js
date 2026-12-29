import {searchBook,queryPattern} from './search.js?v=47';
const $=q=>document.querySelector(q);
const bookRoot=new URL('../',import.meta.url);
const root=document.documentElement;
const scheme=window.readerScheme;
const header=$('.topbar');
const menu=$('.menu-toggle');
const sidebar=$('.sidebar');
const paths={
  search:'<circle cx="10" cy="10" r="6.8"/><path d="m15 15 6 6"/>',
  moon:'<path d="M20.5 14A9 9 0 1 1 10 3.5a7.7 7.7 0 0 0 10.5 10.5Z"/>',
  sun:'<circle cx="12" cy="12" r="4.3"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/>',
  system:'<rect x="2" y="4" width="20" height="14" rx="2"/><path d="M8 21h8m-4-3v3"/>',
  close:'<path d="M6 6l12 12M6 18 18 6"/>',
  book:'<path d="m3 5 7-1 2 2 2-2 7 1v15l-7-1-2 1-2-1-7 1zM12 6v14"/>',
  side:'<rect x="2.5" y="4" width="19" height="16" rx="2.5"/><path d="M9 4v16"/>'
};
const icon=name=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[name]+'</svg>';
header.insertAdjacentHTML('beforeend',`

  <button class="find" aria-label="Поиск по книге">${icon('search')}<span>Поиск по книге</span><kbd>⌘ K</kbd></button>
  <div class="tones"><button id="theme" aria-label="Цветовая тема" aria-expanded="false"></button>
  <div class="tone-list" hidden>${[['light','Светлая','sun'],['dark','Тёмная','moon'],['system','Системная','system']].map(([value,label,symbol])=>'<button data-tone-choice="'+value+'">'+icon(symbol)+label+'</button>').join('')}</div></div>
  <div class="readline"></div>`);
if(!navigator.platform.includes('Mac'))$('kbd').textContent='Ctrl K';
document.body.insertAdjacentHTML('beforeend',`
  <div class="shade"></div>
  <dialog id="finder"><div class="query">${icon('search')}<input type="text" role="searchbox" inputmode="search" enterkeyhint="go" autocomplete="off" aria-label="Поиск по книге" placeholder="Поиск по книге" autofocus><button aria-label="Закрыть">${icon('close')}</button></div><div class="hits" aria-live="polite"></div></dialog>`);
const modeIcons={light:'sun',dark:'moon',system:'system'};
function sync(){
  document.querySelectorAll('[data-tone-choice]').forEach(btn=>btn.setAttribute('aria-pressed',String(root.dataset.mode===btn.dataset.toneChoice)));
  $('#theme').innerHTML=icon(modeIcons[root.dataset.mode]);
  progress();
}
function progress(){
  const height=root.scrollHeight-innerHeight;
  $('.readline').style.transform='scaleX('+(height>0?Math.min(1,scrollY/height):0)+')';
}
addEventListener('scroll',progress,{passive:true});
addEventListener('resize',progress);
addEventListener('load',progress);
scheme.addEventListener('change',sync);
const tones=$('.tone-list');
function toggleThemes(open){tones.hidden=!open;$('#theme').setAttribute('aria-expanded',String(open))}
$('#theme').onclick=()=>toggleThemes(tones.hidden);
document.addEventListener('click',e=>{
  if(!e.target.closest('.tones'))toggleThemes(false);
  const value=e.target.closest('[data-tone-choice]')?.dataset.toneChoice;
  if(value){scheme.chooseTheme(value);toggleThemes(false);$('#theme').focus({preventScroll:true})}
});
const finder=$('#finder'),input=$('#finder input'),hits=$('.hits');
let index;
function appendMatch(node,text,pattern){
  if(!pattern){node.append(text);return}
  let from=0;
  for(const m of text.matchAll(new RegExp(pattern.source,'giu'))){
    const mark=document.createElement('mark');
    mark.textContent=m[0];
    node.append(text.slice(from,m.index),mark);
    from=m.index+m[0].length;
  }
  node.append(text.slice(from));
}
function results(){
  hits.replaceChildren();
  hits.scrollTop=0;
  for(const {label,url,context,excerpt,highlight} of searchBook(index,input.value)){
    const a=document.createElement('a');
    a.href=new URL(url.slice(1),bookRoot).href;
    const small=document.createElement('small');
    small.textContent=context;
    a.append(small);
    const name=document.createElement('div');
    appendMatch(name,label,highlight);
    a.append(name);
    if(excerpt){
      const snippet=document.createElement('span');
      appendMatch(snippet,excerpt,highlight);
      a.append(snippet);
    }
    a.onclick=e=>{
      finder.close();
      if(!highlight||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
      if(a.pathname===location.pathname) markReading(a.hash,highlight);
      else {
        try{sessionStorage.setItem('reader:match',JSON.stringify([a.pathname+a.hash,input.value]))}catch{}
      }
    };
    hits.append(a);
  }
  if(!hits.childElementCount)hits.textContent='Совпадений нет';
}
// A CSS highlight leaves the original DOM, including MathML and controls, intact.
function markReading(hash,pattern){
  if(!CSS.highlights||!window.Highlight)return;
  const section=hash?document.getElementById(hash.slice(1)):document.querySelector('.chapter-hero');
  if(!section)return;
  const walker=document.createTreeWalker(section,NodeFilter.SHOW_TEXT);
  const matches=new Highlight();
  for(let n=walker.nextNode();n;n=walker.nextNode()){
    if(n.parentElement.closest('math,svg,button,script,style,select'))continue;
    for(const m of n.data.matchAll(new RegExp(pattern.source,'giu'))){
      const range=new Range();
      range.setStart(n,m.index);range.setEnd(n,m.index+m[0].length);
      matches.add(range);
    }
  }
  CSS.highlights.set('book-match',matches);
}
try{
  const match=JSON.parse(sessionStorage.getItem('reader:match'));
  sessionStorage.removeItem('reader:match');
  if(match&&match[0]===location.pathname+location.hash){
    const highlighted=match[0].endsWith('#decision')&&/^окупаемост[ьи]$/iu.test(match[1].trim())
      ? /окупится/iu : queryPattern(match[1]);
    if(match[1].trim())markReading(location.hash,highlighted);
  }
}catch{}
document.addEventListener('keydown',e=>{if(e.key==='Escape')CSS.highlights?.delete('book-match')});
async function search(){
  if(finder.open)return;
  delete finder.dataset.pending;
  toggleThemes(false);
  CSS.highlights?.delete('book-match');
  if(sidebar.classList.contains('is-open'))menu.click();
  finder.showModal();input.select();hits.replaceChildren();
  try{
    index??=await fetch(new URL('./chapters.json?v=4',import.meta.url)).then(r=>r.json());
    results();
    if(finder.open&&finder.dataset.pending===input.value)hits.firstElementChild?.click();
    delete finder.dataset.pending;
  }
  catch{hits.textContent='Не удалось загрузить главы. Откройте поиск ещё раз.'}
}
$('.find').onclick=search;
$('.query button').onclick=()=>finder.close();
finder.onclick=e=>{if(e.target===finder)finder.close()};
input.oninput=()=>{if(index)results()};
finder.onkeydown=e=>{
  if(e.key==='Enter'&&e.target===input&&!e.isComposing){
    e.preventDefault();
    if(index)hits.firstElementChild?.click();
    else finder.dataset.pending=input.value;
  }
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
    e.preventDefault();
    const next=e.key==='ArrowDown'?(e.target===input?hits.firstElementChild:e.target.nextElementSibling):e.target.previousElementSibling;
    if(next?.matches('a'))next.focus();else input.focus();
  }
};
document.addEventListener('keydown',e=>{
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();search()}
  if(e.key==='Escape'&&!tones.hidden){toggleThemes(false);$('#theme').focus({preventScroll:true})}
});
sync();

// A drag handle makes wide diagrams discoverable on devices without scrollbars.
for(const pane of document.querySelectorAll('.pipeline-scroll,.matrix-scroll,.df-pan,.suffix-pan,.d2-scroll:not(:has(.d2-chart))')){
  const slider=document.createElement('input');
  slider.type='range';
  slider.min='0';
  slider.value='0';
  slider.className='pan-position';
  slider.setAttribute('aria-label','Прокрутка по горизонтали · '+(pane.getAttribute('aria-label')||'Матрица внимания'));
  pane.after(slider);
  function refresh(){
    slider.max=String(Math.max(0,pane.scrollWidth-pane.clientWidth));
    slider.hidden=Number(slider.max)<=1;
    slider.value=String(pane.scrollLeft);
  }
  slider.oninput=()=>{pane.scrollLeft=Number(slider.value)};
  pane.addEventListener('scroll',refresh,{passive:true});
  const watch=new ResizeObserver(refresh);
  watch.observe(pane);
  if(pane.firstElementChild)watch.observe(pane.firstElementChild);
  refresh();
}
