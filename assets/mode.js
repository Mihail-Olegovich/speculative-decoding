(() => {
  const root = document.documentElement;
  const system = matchMedia('(prefers-color-scheme: dark)');

  const read = key => { try {return sessionStorage.getItem('reader:'+key)} catch {return null} };
  const write = (key,value) => {try {sessionStorage.setItem('reader:'+key,value)}catch {}};
  root.classList.toggle('nav-collapsed', read('nav')==='closed');
  const media = [];
  for(const css of document.styleSheets){
    try{
      for (const rule of css.cssRules) if (rule.media?.mediaText==='(prefers-color-scheme: dark)') media.push(rule.media);
    }catch{}
  }
  const scheme = window.readerScheme = new EventTarget();
  function apply(){

    const mode=read('paper') || 'system';
    scheme.matches=mode==='system'?system.matches:mode==='dark';
    root.dataset.tone=scheme.matches?'dark':'light';
    root.dataset.mode=mode;
    for (const list of media) list.mediaText=scheme.matches?'all':'not all';
    scheme.dispatchEvent(new Event('change'));
  }
  scheme.chooseTheme=mode=>{write('paper',mode);apply()};
  system.addEventListener('change',apply);
  apply();
})();
