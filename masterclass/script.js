(() => {
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const mode=matchMedia('(max-width:650px), (max-height:520px), (prefers-reduced-motion:reduce)');
  const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
  const ease=()=>reduced.matches?'auto':'smooth';
  const journey=document.querySelector('.journey'),pin=journey.querySelector('.pin'),track=journey.querySelector('.track');
  const panels=[...track.children],bar=journey.querySelector('.progress i'),number=journey.querySelector('#story-number'),prev=journey.querySelector('#prev'),next=journey.querySelector('#next');
  const header=document.querySelector('.header'),dots=journey.querySelector('#journey-dots');
  let active=0,pending=false,sceneInitialized=false;
  const storyButtons=panels.map((panel,i)=>{
    const b=document.createElement('button'); b.type='button';
    b.setAttribute('aria-label',panel.querySelector('.panel-copy h2').textContent.replace(/somewhere\./,' somewhere.').replace(/(Confidence|Chops|Strength|Talent|Creativity|Physicality)(start)/,'$1 $2'));
    b.addEventListener('click',()=>move(i));dots.append(b);return b;
  });
  function size(){
    track.classList.toggle('snap-mode',!mode.matches);
    if(mode.matches){
      journey.style.height='';track.style.transform='';
      panels.forEach(p=>{p.removeAttribute('aria-hidden');p.style.removeProperty('--story-photo');p.style.removeProperty('--story-type')});
    }else{
      journey.style.height=(pin.offsetHeight+(panels.length-1)*Math.max(430,innerHeight*.75))+'px';
      track.scrollLeft=0;
    }
    queue();
  }
  function updateControls(p){
    const index=clamp(Math.round(p*(panels.length-1)),0,panels.length-1);
    const changed=!sceneInitialized||index!==active;
    active=index;
    if(changed){
      panels.forEach((panel,i)=>{
        panel.classList.toggle('active',i===active);
        if(!mode.matches)panel.setAttribute('aria-hidden',String(i!==active));else panel.removeAttribute('aria-hidden');
      });
      storyButtons.forEach((button,i)=>button.setAttribute('aria-current',String(i===active)));
      number.textContent=String(active+1).padStart(2,'0');
      prev.disabled=active===0;next.disabled=active===panels.length-1;
      sceneInitialized=true;
    }
    bar.style.width=(p*100)+'%';
    if(!mode.matches){
      /* Same story, two depths: move its image and headline at distinct rates. */
      const phase=clamp(p*(panels.length-1)-active,-.5,.5);
      panels[active].style.setProperty('--story-photo',(phase*62).toFixed(2)+'px');
      panels[active].style.setProperty('--story-type',(-phase*118).toFixed(2)+'px');
    }
  }
  function render(){
    pending=false;
    if(mode.matches){
      const max=track.scrollWidth-track.clientWidth;
      updateControls(max>0?clamp(track.scrollLeft/max,0,1):0);
      return;
    }
    const total=Math.max(1,journey.offsetHeight-pin.offsetHeight);
    updateControls(clamp((header.offsetHeight-journey.getBoundingClientRect().top)/total,0,1));
  }
  function queue(){if(!pending){pending=true;requestAnimationFrame(render)}}
  function move(index){
    index=clamp(index,0,panels.length-1);
    if(mode.matches){track.scrollTo({left:panels[index].offsetLeft-panels[0].offsetLeft,behavior:ease()});}
    else {
      const start=scrollY+journey.getBoundingClientRect().top-header.offsetHeight;
      scrollTo({top:start+index/(panels.length-1)*(journey.offsetHeight-pin.offsetHeight),behavior:ease()});
    }
  }
  prev.addEventListener('click',()=>move(active-1));next.addEventListener('click',()=>move(active+1));
  track.addEventListener('keydown',e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();move(active+(e.key==='ArrowRight'?1:-1));}
    if(e.key==='Home'||e.key==='End'){e.preventDefault();move(e.key==='Home'?0:panels.length-1);}
  });
  track.addEventListener('scroll',queue,{passive:true});addEventListener('scroll',queue,{passive:true});addEventListener('resize',size,{passive:true});
  mode.addEventListener('change',()=>{sceneInitialized=false;size()});size();

  /* Independent scroll layers, without clipping photographs or moving the header. */
  const layers=[...document.querySelectorAll('[data-depth]')];
  let depthPending=false;
  function depthRender(){
    depthPending=false;
    if(mode.matches){layers.forEach(el=>el.style.removeProperty('--depth-y'));return;}
    const vh=innerHeight;
    for(const el of layers){
      const r=el.getBoundingClientRect(),previous=parseFloat(el.style.getPropertyValue('--depth-y'))||0;
      if(r.bottom < -150 || r.top > vh+150) continue;
      const rate=Number(el.dataset.depth);
      const hero=el.closest('[data-parallax-group="hero"]');
      const travel=hero?clamp(header.offsetHeight-hero.getBoundingClientRect().top,0,vh):vh/2-(r.top+r.height/2-previous);
      const shift=clamp(travel*rate,-76,76);
      el.style.setProperty('--depth-y',shift.toFixed(2)+'px');
    }
  }
  const queueDepth=()=>{if(!depthPending){depthPending=true;requestAnimationFrame(depthRender)}};
  addEventListener('scroll',queueDepth,{passive:true});addEventListener('resize',queueDepth,{passive:true});mode.addEventListener('change',queueDepth);queueDepth();

  /* Real carousels: native touch swipe & scroll snap, mouse drag, keyboard, arrows and indexed navigation. */
  document.querySelectorAll('[data-carousel]').forEach(root=>{
    const viewport=root.querySelector('.carousel-scroll'),slides=[...root.querySelectorAll('.carousel-slide')];
    const left=root.querySelector('[data-prev]'),right=root.querySelector('[data-next]'),counter=root.querySelector('[data-count]'),dots=root.querySelector('[data-dots]');
    let current=0,drag=null,suppressClickUntil=0,raf=false,animatingTo=null,settleTimer=0;
    const positions=()=>slides.map(s=>s.offsetLeft-slides[0].offsetLeft);
    const maxScroll=()=>Math.max(0,viewport.scrollWidth-viewport.clientWidth);
    const nearest=()=>positions().reduce((b,x,i,a)=>Math.abs(x-viewport.scrollLeft)<Math.abs(a[b]-viewport.scrollLeft)?i:b,0);
    const buttons=slides.map((s,i)=>{
      const b=document.createElement('button');b.type='button';
      b.setAttribute('aria-label','Show '+s.dataset.label);
      b.addEventListener('click',()=>go(i));dots.append(b);return b;
    });
    function update(index){
      current=clamp(index,0,slides.length-1);
      left.disabled=current===0;right.disabled=current===slides.length-1;
      counter.textContent=String(current+1).padStart(2,'0')+' / '+String(slides.length).padStart(2,'0');
      buttons.forEach((b,i)=>b.setAttribute('aria-current',String(i===current)));
    }
    function go(index,behavior=ease()){
      index=clamp(index,0,slides.length-1);
      clearTimeout(settleTimer);animatingTo=index;update(index);
      viewport.scrollTo({left:Math.min(positions()[index],maxScroll()),behavior});
      settleTimer=setTimeout(()=>{animatingTo=null;update(nearest())},behavior==='auto'?25:500);
    }
    function readScroll(){
      raf=false;
      if(animatingTo!==null && Math.abs(viewport.scrollLeft-positions()[animatingTo])<3){
        clearTimeout(settleTimer);animatingTo=null;
      }
      if(animatingTo===null)update(nearest());
    }
    const queueScroll=()=>{if(!raf){raf=true;requestAnimationFrame(readScroll)}};
    viewport.addEventListener('scroll',queueScroll,{passive:true});
    viewport.addEventListener('scrollend',()=>{if(animatingTo===null)update(nearest())});
    left.addEventListener('click',()=>go(current-1));right.addEventListener('click',()=>go(current+1));
    viewport.addEventListener('keydown',e=>{
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();go(current+(e.key==='ArrowRight'?1:-1));}
      if(e.key==='Home'||e.key==='End'){e.preventDefault();go(e.key==='Home'?0:slides.length-1);}
    });
    viewport.addEventListener('dragstart',e=>e.preventDefault());
    viewport.addEventListener('pointerdown',e=>{
      clearTimeout(settleTimer);animatingTo=null;
      if(e.pointerType!=='mouse'||e.button!==0)return;
      drag={id:e.pointerId,x:e.clientX,start:viewport.scrollLeft,moved:false};
    });
    viewport.addEventListener('pointermove',e=>{
      if(!drag||e.pointerId!==drag.id)return;
      const delta=e.clientX-drag.x;
      if(!drag.moved&&Math.abs(delta)>7){drag.moved=true;viewport.classList.add('dragging');viewport.setPointerCapture(e.pointerId);}
      if(drag.moved){e.preventDefault();viewport.scrollLeft=drag.start-delta;}
    });
    function finish(e){
      if(!drag||e.pointerId!==drag.id)return;
      const moved=drag.moved;drag=null;
      if(moved){
        viewport.classList.remove('dragging');suppressClickUntil=performance.now()+400;
        if(viewport.hasPointerCapture(e.pointerId))viewport.releasePointerCapture(e.pointerId);
        go(nearest());
      }
    }
    viewport.addEventListener('pointerup',finish);viewport.addEventListener('pointercancel',finish);
    viewport.addEventListener('pointerleave',()=>{if(drag&&!drag.moved)drag=null});
    viewport.addEventListener('click',e=>{if(performance.now()<suppressClickUntil){e.preventDefault();e.stopImmediatePropagation()}},true);
    viewport.addEventListener('wheel',()=>{clearTimeout(settleTimer);animatingTo=null},{passive:true});
    if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>{viewport.scrollTo({left:Math.min(positions()[current],maxScroll()),behavior:'auto'});update(current)}).observe(viewport);
    update(0);
  });

  const dialog=document.querySelector('#lightbox'),full=dialog.querySelector('img'),close=document.querySelector('#close-lightbox');
  let opener;
  document.querySelectorAll('[data-lightbox]').forEach(button=>button.addEventListener('click',()=>{
    opener=button;full.src=button.dataset.lightbox;full.alt=button.querySelector('img')?.alt||button.dataset.alt||'Campaign artwork';dialog.showModal();close.focus();
  }));
  close.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
  dialog.addEventListener('close',()=>{full.removeAttribute('src');opener?.focus()});
  const videos=[...document.querySelectorAll('video')];
  videos.forEach(v=>v.addEventListener('play',()=>videos.forEach(other=>{if(other!==v)other.pause()})));
  const film=document.querySelector('#original-film');
  if(film)document.querySelectorAll('[data-seek]').forEach(control=>control.addEventListener('click',()=>{
    const time=Number(control.dataset.seek);if(!Number.isFinite(time))return;
    const seek=()=>{film.currentTime=Math.min(time,Number.isFinite(film.duration)?film.duration:time)};
    if(film.readyState>=1)seek();else film.addEventListener('loadedmetadata',seek,{once:true});
    film.scrollIntoView({behavior:ease(),block:'center'});film.play().catch(()=>{});
  }));
})();
