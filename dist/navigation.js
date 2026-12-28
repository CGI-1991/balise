// The mobile shell changes views without recreating the map or the route list.
export function sheetGesture(dx,dy,expanded){
  if(Math.abs(dy)<48||Math.abs(dy)<Math.abs(dx)*1.4)return null;
  return dy<0?'expand':expanded?'reduce':'close';
}
export function navigationSnapshot(value={}){
  if(!value||typeof value!=='object')value={};
  return {view:['map','list','compose'].includes(value.view)?value.view:'map',detail:typeof value.detail==='string'?value.detail:null,filters:value.filters===true};
}
export function createMobileNavigation({compact,onView,onDetail,onFilters,onExpand,isExpanded}){
  const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
  let current=navigationSnapshot(),applying=false,listScroll=0,filterFocus=null,gesture=null,suppressClick=false;
  const initialKey='balise-mobile',filterHome=$('#filters').parentElement;
  history.replaceState({...history.state,[initialKey]:current},'');
  const remember=()=>history.replaceState({...history.state,[initialKey]:{...current}},'');
  function paint(){
    const filterNode=$('#filters'),home=compact.matches?document.body:filterHome;if(filterNode.parentElement!==home)home.append(filterNode);
    document.body.dataset.mobileView=current.view;
    document.body.dataset.mobileFilters=String(compact.matches&&current.filters);
    all('.mobile-nav [data-mobile-view]').forEach(button=>{const active=button.dataset.mobileView===current.view;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});
    $('#mobile-scrim').hidden=!(compact.matches&&current.filters);
    $('#mobile-results-count').textContent=$('#result-subtitle').textContent.match(/^\d+/)?.[0]||'0';
    $('#mobile-basket-count').textContent=$('#basket-count').textContent;
    $('#mobile-filter-count').textContent=$('#filter-count').hidden?'':$('#filter-count').textContent;
    const filter=$('#filters');
    if(compact.matches&&current.filters){
      filter.setAttribute('role','dialog');filter.setAttribute('aria-modal','true');filter.setAttribute('aria-labelledby','mobile-filter-title');
    }else{filter.removeAttribute('role');filter.removeAttribute('aria-modal');filter.removeAttribute('aria-labelledby');}
    const modal=compact.matches&&current.filters;
    all('.topbar,.mobile-nav,.map-section,.results-toolbar,#status,.route-search,#route-list,#load-more,.explorer-bottom,#compose-panel,.place-form,.place-results,.activities,.filter-primary,.location-line,.context-note').forEach(el=>{el.inert=modal||(document.body.classList.contains('detail-open')&&!el.matches('.mobile-nav,.map-section'));});
    requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')));
  }
  function change(next,{replace=false,apply=true}={}){
    const previous=current;next=navigationSnapshot(next);
    if(JSON.stringify(previous)===JSON.stringify(next))return;
    if(previous.view==='list')listScroll=$('.explorer').scrollTop;
    current=next;
    if(compact.matches){if(replace)remember();else history.pushState({...history.state,[initialKey]:{...current}},'');}
    if(apply){applying=true;try{
      if(previous.view!==current.view)onView(current.view);
      if(previous.filters!==current.filters)onFilters(current.filters);
      if(previous.detail!==current.detail)onDetail(current.detail);
    }finally{applying=false;}}
    paint();
    if(compact.matches&&previous.view!==current.view&&current.view==='list')requestAnimationFrame(()=>$('.explorer').scrollTop=listScroll);
  }
  function navigate(view){
    if(!compact.matches)return;
    change({view,detail:null,filters:false});
  }
  function filterChanged(open){
    if(applying||!compact.matches)return;
    if(open)filterFocus=document.activeElement;
    change({...current,filters:open},{apply:false,replace:!open});
    if(open){$('#close-mobile-filters').focus({preventScroll:true});}
    else if(filterFocus?.isConnected&&!filterFocus.inert)filterFocus.focus({preventScroll:true});
  }
  window.addEventListener('popstate',event=>{
    if(!compact.matches)return;
    const snapshot=navigationSnapshot(event.state?.[initialKey]),previous=current;
    // The browser has already moved; applying the snapshot must not push another entry.
    current=snapshot;applying=true;try{
      if(previous.view!==current.view)onView(current.view);
      if(previous.filters!==current.filters)onFilters(current.filters);
      if(previous.detail!==current.detail)onDetail(current.detail);
    }finally{applying=false;}
    paint();if(current.view==='list')requestAnimationFrame(()=>$('.explorer').scrollTop=listScroll);
  });
  all('.mobile-nav [data-mobile-view]').forEach(button=>button.onclick=()=>navigate(button.dataset.mobileView));
  $('#mobile-open-filters').onclick=()=>onFilters(true);
  $('#close-mobile-filters').onclick=$('#mobile-scrim').onclick=()=>onFilters(false);
  document.addEventListener('keydown',event=>{
    if(!compact.matches||!current.filters)return;
    if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();onFilters(false);return;}
    if(event.key==='Tab'){
      const buttons=all('#filters button:not(:disabled),#filters input:not([type=hidden]),#filters select').filter(el=>el.getClientRects().length),first=buttons[0],last=buttons.at(-1);
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
    }
  },true);
  const detail=$('#detail');
  detail.addEventListener('pointerdown',event=>{
    if(!compact.matches||!event.isPrimary||event.button!==0||!event.target.closest('.detail-controls')||event.target.closest('#close-detail,#toggle-favorite'))return;
    gesture={id:event.pointerId,x:event.clientX,y:event.clientY};suppressClick=false;
    event.target.setPointerCapture?.(event.pointerId);
  });
  detail.addEventListener('pointerup',event=>{
    if(!gesture||gesture.id!==event.pointerId)return;
    const action=sheetGesture(event.clientX-gesture.x,event.clientY-gesture.y,isExpanded());gesture=null;
    if(!action)return;suppressClick=true;
    if(action==='close')onDetail(null);else onExpand(action==='expand');
  });
  detail.addEventListener('pointercancel',()=>gesture=null);
  detail.addEventListener('click',event=>{if(suppressClick){suppressClick=false;event.preventDefault();event.stopImmediatePropagation();}},true);
  const refresh=()=>{if(!compact.matches&&current.filters){onFilters(false);current.filters=false;}paint();};
  compact.addEventListener('change',refresh);
  if('ResizeObserver' in window)new ResizeObserver(()=>{
    const height=Math.ceil($('.explorer-top').getBoundingClientRect().height);
    document.body.style.setProperty('--mobile-search-height',height+'px');
  }).observe($('.explorer-top'));
  $('#mobile-nav-map').classList.add('active');paint();
  return {
    navigate,refresh:paint,
    get view(){return current.view;},
    detailOpened(id){if(applying||!compact.matches)return;change({...current,detail:String(id),filters:false},{replace:!!current.detail,apply:false});},
    detailClosed(){if(applying||!current.detail)return;change({...current,detail:null},{replace:true,apply:false});},
    filterChanged,
    closeDetail(){if(compact.matches&&current.detail){history.back();return;}onDetail(null);}
  };
}
