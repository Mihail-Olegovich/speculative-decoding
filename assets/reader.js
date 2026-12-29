const root=document.documentElement;
const sidebar=document.querySelector('.sidebar');
const menu=document.querySelector('.menu-toggle');
const shell=document.querySelector('.page-shell');
const desktop=matchMedia('(min-width: 1240px)');
const anchors=[...sidebar.querySelectorAll('.toc a')];
const sections=anchors.map(link=>document.getElementById(link.hash.slice(1)));
const isPinned=()=>desktop.matches && !root.classList.contains('nav-collapsed');

function reveal(link){
  // Scrolling only the panel avoids bringing the sticky header back into view.
  const panel=sidebar.getBoundingClientRect(), box=link.getBoundingClientRect();
  if(box.bottom>panel.bottom-16)sidebar.scrollTop+=box.bottom-panel.bottom+16;
  else if(box.top<panel.top+12)sidebar.scrollTop+=box.top-panel.top-12;
}
function setDrawer(open){
  sidebar.classList.toggle('is-open',open);
  root.classList.toggle('show-nav',open);
  menu.setAttribute('aria-expanded',String(open||isPinned()));
  shell.inert=open;
  if(open){
    const current=sidebar.querySelector('[aria-current="page"]');
    current.focus({preventScroll:true});
    reveal(current);
  }
}
function togglePanel(){
  const pin=[...document.querySelectorAll('main section > *')].find(el=>el.getBoundingClientRect().bottom>90);
  const top=pin?.getBoundingClientRect().top;
  const collapsed=root.classList.toggle('nav-collapsed');
  try{sessionStorage.setItem('reader:nav',collapsed?'closed':'open')}catch{}
  menu.setAttribute('aria-expanded',String(!collapsed));
  if(pin&&scrollY>0)scrollBy(0,pin.getBoundingClientRect().top-top);
  updateNavigation();
}
menu.addEventListener('click',()=>desktop.matches?togglePanel():setDrawer(!sidebar.classList.contains('is-open')));
sidebar.addEventListener('click',e=>{if(e.target.closest('a')&&!desktop.matches)setDrawer(false)});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&sidebar.classList.contains('is-open')){
    setDrawer(false);
    menu.focus({preventScroll:true});
  }
});
document.addEventListener('click',e=>{
  if(sidebar.classList.contains('is-open')&&!sidebar.contains(e.target)&&!menu.contains(e.target))setDrawer(false);
});
desktop.addEventListener('change',()=>setDrawer(false));
root.classList.add('reader-ready');
setDrawer(false);

let active=-1;
function updateNavigation(){
  const cutoff=Math.min(175,innerHeight*.3);
  let current=sections.findLastIndex(section=>section.getBoundingClientRect().top<=cutoff);
  const maxScroll=root.scrollHeight-innerHeight;
  if(maxScroll>0&&scrollY>=maxScroll-2)current=sections.length-1;
  if(current!==active){
    anchors[active]?.removeAttribute('aria-current');
    anchors[current]?.setAttribute('aria-current','location');
    active=current;
    if(isPinned()){
      if(current<0) sidebar.scrollTop=0;
      else reveal(anchors[current]);
    }
  }
}
window.addEventListener('scroll',updateNavigation,{passive:true});
window.addEventListener('resize',updateNavigation);
window.addEventListener('load',updateNavigation);
updateNavigation();
