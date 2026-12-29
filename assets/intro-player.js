import {World3D} from './world3d.js?v=47';
export class Lesson {
  constructor(host,kind,frames,title,plan){
    this.host=host;this.kind=kind;this.step=0;this.coordinate=0;this.query=1;this.scenario='middle';this.timer=null;this.lastStep=-1;this.expanded=false;
    this.motion=!matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.frames=frames;this.makePlan=plan;
    host.setAttribute('role','group');
    host.setAttribute('aria-label',title);
    host.innerHTML=`<div class="scene-picture webgl-picture"><div class="camera-tools"><button type="button" data-zoom-in aria-label="Приблизить">+</button><button type="button" data-zoom-out aria-label="Отдалить">−</button><button type="button" data-reset-camera aria-label="Сбросить камеру">↺</button><button type="button" data-expand aria-expanded="false">Развернуть</button></div></div><div class="scene-footer"><div class="step-arrows"><button class="step-arrow" type="button" data-back aria-label="Предыдущий шаг">←</button><button class="step-arrow" type="button" data-next aria-label="Следующий шаг">→</button></div><div class="scene-caption" aria-live="polite"><span class="scene-count"></span><h3></h3><p></p></div><button class="button scene-play" data-play type="button">Проиграть</button></div><div class="scene-progress" role="group" aria-label="Шаги сцены">${frames.map((f,i)=>`<button type="button" data-jump="${i}" aria-label="${i+1}. ${f[0]}" aria-pressed="false">${i+1}</button>`).join('')}</div>`;
    const $=q=>host.querySelector(q);
    $('[data-back]').onclick=()=>{this.stop();this.step=Math.max(0,this.step-1);this.render(true);};
    $('[data-next]').onclick=()=>{this.stop();this.step=(this.step+1)%frames.length;this.render(true);};
    host.querySelectorAll('[data-jump]').forEach(b=>b.onclick=()=>{this.stop();this.step=Number(b.dataset.jump);this.render(true);});
    $('[data-play]').onclick=()=>{
      if(this.timer){this.stop();return;}

      if(this.step===frames.length-1)this.step=0;
      this.render(true);$('[data-play]').textContent='Пауза';
      this.timer=setInterval(()=>{this.step++;this.render(true);if(this.step===frames.length-1)this.stop();},4200);
    };
    $('[data-zoom-in]').onclick=()=>{this.ensureWorld();this.world?.zoom(1.18);};
    $('[data-zoom-out]').onclick=()=>{this.ensureWorld();this.world?.zoom(1/1.18);};
    $('[data-reset-camera]').onclick=()=>{this.ensureWorld();this.world?.reset();};
    $('[data-expand]').onclick=()=>this.expand(!this.expanded);
    host.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&this.expanded)this.expand(false);
      if(e.key==='Tab'&&this.expanded){
        const focus=[...host.querySelectorAll('button:not(:disabled),select:not(:disabled)')];
        if(e.shiftKey&&document.activeElement===focus[0]){e.preventDefault();focus.at(-1).focus();}
        if(!e.shiftKey&&document.activeElement===focus.at(-1)){e.preventDefault();focus[0].focus();}
      }
    });
    this.narrow=host.clientWidth<590;
    this.layoutObserver=new ResizeObserver(([entry])=>{
      const narrow=entry.contentRect.width<590;
      if(narrow===this.narrow)return;
      this.narrow=narrow;
      this.render();
    });
    this.layoutObserver.observe(host);
    this.observer=new IntersectionObserver(entries=>{
      this.visible=entries[0].isIntersecting;
      if(this.visible)this.ensureWorld();this.world?.setActive(this.visible);
    },{rootMargin:'150px 0px'});this.observer.observe(host);
    this.render();
  }
  ensureWorld(){
    if(this.world||this.failed)return;
    try{
      this.world=new World3D(this.host.querySelector('.scene-picture'));
      if(this.plan)this.world.set(this.plan,false,true);
    }catch(error){
      this.failed=true;
      const notice=document.createElement('p');notice.className='webgl-error';notice.setAttribute('role','alert');notice.textContent='Браузер не разрешил создать WebGL2-контекст для 3D-сцены.';this.host.querySelector('.scene-picture').append(notice);
      console.error('WebGL scene initialization failed',error);
    }
  }
  stop(){clearInterval(this.timer);this.timer=null;this.host.querySelector('[data-play]').textContent='Проиграть';}
  expand(value){
    this.expanded=value;this.host.classList.toggle('is-expanded',value);
    document.body.classList.toggle('scene-expanded',value);
    const button=this.host.querySelector('[data-expand]');button.setAttribute('aria-expanded',String(value));button.textContent=value?'Свернуть':'Развернуть';button.focus();
    if(value)this.ensureWorld();
  }
  render(animate=false){
    const [title,description]=this.frames[this.step];
    this.host.querySelector('.scene-count').textContent=`Шаг ${this.step+1} из ${this.frames.length}`;
    this.plan=this.makePlan(this.step,this.narrow);
    this.host.querySelector('.scene-caption h3').textContent=title;
    this.host.querySelector('.scene-caption p').textContent=this.plan.caption||description;
    this.host.querySelector('[data-back]').disabled=this.step===0;
    this.host.querySelector('[data-next]').setAttribute('aria-label',this.step===this.frames.length-1?'К первому шагу':'Следующий шаг');
    this.host.querySelectorAll('[data-jump]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.jump)===this.step)));
    this.world?.set(this.plan,animate&&this.motion,this.narrow||!animate||this.lastStep<0);
    this.lastStep=this.step;
  }
}
