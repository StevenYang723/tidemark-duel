(() => {
  'use strict';
  const R=TideRules, P=TidePrint, F=TideFX, $=s=>document.querySelector(s);
  let state=R.create(), view='whale', selected=null, attacker=null, busy=false, log=[], page='battle', sound=false;
  const mobile=()=>matchMedia('(max-width:780px)').matches;
  const owner=s=>s==='you'?'你':'对手';
  const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
  function icon(name){const i=el('i');i.dataset.icon=name;return i;}
  function record(str){log.unshift({turn:state.round,txt:str});$('#announcer').textContent=str;}
  function cardNode(key,variant,instance){
    const d=R.cards[key], interactive=['handCard','unit','archive'].includes(variant);
    const node=el(interactive?'button':'div','card '+variant);node.dataset.key=key;node.style.setProperty('--accent',d.color);
    if(instance)node.dataset.id=instance.id;
    if(interactive){node.type='button';node.setAttribute('aria-label',d.name+'，'+d.cost+' 潮能，'+d.rule);}
    const art=el('span','artframe'),img=el('img');img.src=P.url(key);img.alt='';img.draggable=false;
    const cv=el('canvas','print');cv.dataset.key=key;cv.setAttribute('aria-hidden','true');art.append(img,cv);
    const cost=el('span','cost',d.cost),plate=el('span','plate');plate.append(el('b','',d.name),el('small','',d.en));
    const base=el('span','cardBase');base.append(el('span','kind',(d.hp?'随从':'术式')+' · '+d.tag));
    if(d.hp)base.append(el('span','stat atk',instance?.atk??d.atk),el('span','stat hp',instance?.hp??d.hp));
    node.append(art,cost,plate);
    if(variant==='large'){const rule=el('span','printedRule',d.rule);node.append(rule);}
    node.append(base);
    if(variant==='unit'&&instance.ready&&state.you.board.some(u=>u.id===instance.id)){
      const ready=el('span','readyMark');ready.title='可攻击';node.append(ready);
    }
    return node;
  }
  function inspect(key,open=false){
    view=key;const idx=R.keys.indexOf(key);$('#displayStage').replaceChildren(cardNode(key,'large'));
    $('#edition').textContent=String(idx+1).padStart(2,'0')+' / 08';$('#finish').textContent=R.cards[key].finish;
    if(open&&mobile()){$('#studio').classList.add('open');$('#closeStudio').focus();}
    document.querySelectorAll('.archive').forEach(c=>c.classList.toggle('selected',c.dataset.key===view));
    P.refresh();
  }
  function hint(msg){$('#hint').textContent=msg;}
  function render(msg){
    const p=state.you,a=state.ai, yourTurn=state.active==='you'&&!state.winner;
    $('#round').textContent='第 '+String(state.round).padStart(2,'0')+' 回合';$('#aiHp').textContent=Math.max(0,a.hp);$('#youHp').textContent=Math.max(0,p.hp);
    $('#turnLabel').textContent=state.winner?'对局结束':yourTurn?'你的回合':'对手回合';
    $('#endTurn').disabled=busy||(!yourTurn&&!state.winner);$('#endTurn').firstChild.textContent=state.winner?'对战结果':yourTurn?'结束回合':'对手回合';
    const ah=$('#aiHand');ah.replaceChildren();for(let i=0;i<Math.min(6,a.hand.length);i++)ah.append(el('span','back'));ah.append(el('small','','× '+a.hand.length));
    ah.setAttribute('aria-label','对方有 '+a.hand.length+' 张手牌');
    const valid=attacker!==null?R.targets(state,'you',attacker):[];
    for(const side of ['ai','you']){
      const field=$('#'+side+'Field');field.replaceChildren();
      for(const u of state[side].board){
        const n=cardNode(u.key,'unit',u);n.dataset.side=side;n.classList.toggle('selected',side==='you'&&attacker===u.id);
        n.classList.toggle('aim',side==='ai'&&valid.includes(u.id));n.title=R.cards[u.key].name+' · '+u.atk+' 攻击 / '+u.hp+' 生命';n.style.order=(side==='you'?[1,2,0,3]:[2,1,3,0])[state[side].board.indexOf(u)];field.append(n);
      }
      const occupied=new Set(Array.from(field.children,n=>Number(n.style.order)));
      for(let pos=0;pos<R.maxBoard;pos++){if(occupied.has(pos))continue;const slot=el('span','berth');slot.style.order=pos;slot.setAttribute('aria-hidden','true');field.append(slot);}
    }
    $('#aiHero').classList.toggle('aim',valid.includes('hero'));
    $('#hand').replaceChildren(...p.hand.map(c=>{const n=cardNode(c.key,'handCard',c);n.classList.toggle('selected',selected===c.id);
      n.setAttribute('aria-pressed',String(selected===c.id));n.title=R.cards[c.key].rule;return n;}));
    $('#handCount').textContent=String(p.hand.length).padStart(2,'0');$('#deckCount').textContent='牌库 '+p.deck.length;$('#pileCount').textContent='牌库 · '+p.deck.length;
    $('#energy').textContent=p.energy+' / '+p.maxEnergy;$('#pips').replaceChildren(...Array.from({length:p.maxEnergy},(_,i)=>el('span','pip'+(i<p.energy?'':' empty'))));
    const target=p.hand.find(c=>c.id===selected);
    $('#play').hidden=!target||!yourTurn;$('#play').disabled=busy||!!(target&&R.reason(state,'you',target.id));
    if(target)$('#play').textContent=R.reason(state,'you',target.id)||'打出 · '+R.cards[target.key].name;
    if(msg)hint(msg);
    else if(state.winner)hint('对局已结束，查看结果可再次启航。');
    else if(!yourTurn)hint('雾港守望者正在行动…');
    else if(attacker!==null)hint('选择带虚线的敌方随从或领航者作为攻击目标。');
    else if(target)hint(R.cards[target.key].rule);
    else hint('选择手牌出牌，或选择己方随从攻击。');
    TideIcons.render($('#battle'));P.refresh();
  }
  function showModal(en,title,children){
    $('#modalEn').textContent=en;$('#modalTitle').textContent=title;$('#modalBody').replaceChildren(...children);
    if(!$('#modal').open)$('#modal').showModal();
  }
  function button(label,fn){const b=el('button','brassButton dialogAction',label);b.onclick=fn;return b;}
  function rules(){
    const ul=el('ul','ruleList');
    const items=[['胜利','将敌方领航者的生命从 18 降至 0。双方各有 24 张牌，初始各有一名随从在场。'],
      ['出牌','点选手牌，再按「打出」。左上角为潮能费用，蓝色数值是攻击，红色数值是生命。'],
      ['交战','选择带青色标记的己方随从，再点敌方领航者或随从。随从同时互相造成伤害，每名随从每回合可攻击一次。'],
      ['时机','通常随从登场后要等一个回合才能攻击。「疾行」可立即攻击，「守护」会保护领航者及其他随从。场上最多四名随从。'],
      ['补给','每回合开始抽一张牌并补满潮能。初始上限为 3，每轮增加 1，上限 9。空牌库抽牌会受到逐次递增的疲劳伤害。'],
      ['鉴赏','拖动大卡可倾转，用方向键也可微调。在环境光源下调整灯位，展开印刷工艺可逐层比较。']];
    for(const [a,b] of items){const li=el('li');li.append(el('b','',a+'　'),document.createTextNode(b));ul.append(li);}
    const reset=button('重新开局',()=>{showModal('NEW VOYAGE','重新启航？',[el('p','studioInfo','本局进度将结束。'),button('开始新对局',resetGame)]);});
    reset.disabled=busy||state.active==='ai';showModal('FIELD MANUAL','规则手册',[ul,reset]);
  }
  function resetGame(){
    if(busy)return;state=R.create();selected=null;attacker=null;log=[];record('双方领航者进入雾港海峡。');
    $('#modal').close();inspect('whale');setPage('battle');render();
  }
  function result(){
    const text=state.winner==='you'?'雾港告捷':state.winner==='ai'?'航线失守':'平分潮色';
    showModal('VOYAGE COMPLETE',text,[el('p','studioInfo','第 '+state.round+' 回合结束。你的生命 '+Math.max(0,state.you.hp)+'，对手生命 '+Math.max(0,state.ai.hp)+'。'),button('再次启航',resetGame)]);
  }
  function finish(){busy=false;render();if(state.winner){F.sound('victory');result();}}
  async function cast(side,id){
    const p=state[side],c=p.hand.find(i=>i.id===id);if(!c||R.reason(state,side,id))return;
    const hpBefore=p.hp,key=c.key,from=F.xy(side==='you'?$('#hand [data-id="'+id+'"]'):$('#aiHand'));
    R.play(state,side,id);selected=null;attacker=null;record(owner(side)+'打出「'+R.cards[key].name+'」。');render();
    const unit=$('#'+side+'Field [data-id="'+id+'"]'),dest=unit||$('#'+(key==='surge'?R.other(side):side)+'Field');
    if(unit)unit.style.visibility='hidden';
    try{await F.cast(key,from,F.xy(dest),cardNode);}finally{if(unit){unit.style.visibility='';unit.animate([{filter:'brightness(1.65)'},{filter:'none'}],{duration:360});}}
    if(key==='surge'){const field=$('#'+R.other(side)+'Field');field.querySelectorAll('.unit').forEach(n=>F.flash(n,'−2'));}
    if(key==='beacon'||key==='heron'||key==='whale'){const amount=state[side].hp-hpBefore;if(amount>0)F.flash($(side==='you'?'.player .hero':'#aiHero'),'+'+amount);}

  }
  async function attack(side,id,target){
    const a=state[side].board.find(u=>u.id===id);if(!a||!R.targets(state,side,id).includes(target))return;
    const foe=R.other(side),targetObj=state[foe].board.find(u=>u.id===target),src=$('#'+side+'Field [data-id="'+id+'"]');
    const dest=target==='hero'?$(foe==='ai'?'#aiHero':'.player .hero'):$('#'+foe+'Field [data-id="'+target+'"]');
    await F.strike(F.xy(src),F.xy(dest),src);F.flash(dest,'−'+a.atk);if(targetObj)F.flash(src,'−'+targetObj.atk);
    R.attack(state,side,id,target);record(owner(side)+'的「'+R.cards[a.key].name+'」攻击'+(target==='hero'?'敌方领航者':'「'+R.cards[targetObj.key].name+'」')+'，造成 '+a.atk+' 点伤害。');
    attacker=null;selected=null;render();
  }
  async function userAction(op){
    if(busy||state.active!=='you'||state.winner)return;busy=true;render();
    try{await op();}finally{finish();}
  }
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  async function end(){
    if(state.winner){result();return;}if(busy||state.active!=='you')return;
    busy=true;selected=null;attacker=null;R.pass(state);record('对手接管航线。');render();
    try{
      await wait(350);
      while(!state.winner){
        const act=R.decide(state,'ai');if(act.kind==='pass')break;
        if(act.kind==='play')await cast('ai',act.id);else await attack('ai',act.id,act.target);
        await wait(matchMedia('(prefers-reduced-motion: reduce)').matches?40:210);
      }
      if(!state.winner){R.pass(state);record('你的回合开始，潮能已补满。');}
    }finally{finish();}
  }
  function setPage(value){
    page=value;$('#battle').hidden=page!=='battle';$('#gallery').hidden=page!=='gallery';
    $('#tabBattle').classList.toggle('active',page==='battle');$('#tabGallery').classList.toggle('active',page==='gallery');
    $('#tabBattle').setAttribute('aria-pressed',String(page==='battle'));$('#tabGallery').setAttribute('aria-pressed',String(page==='gallery'));P.refresh();
  }
  $('#hand').onclick=e=>{const n=e.target.closest('.card');if(!n)return;inspect(n.dataset.key);if(busy||state.active!=='you'||state.winner)return;
    const id=Number(n.dataset.id);selected=selected===id?null:id;attacker=null;render();};
  $('#play').onclick=()=>{const id=selected;if(id!==null)userAction(()=>cast('you',id));};
  $('#youField').onclick=e=>{
    const n=e.target.closest('.unit');if(!n)return;inspect(n.dataset.key);if(busy||state.active!=='you'||state.winner)return;
    const id=Number(n.dataset.id);selected=null;
    if(R.targets(state,'you',id).length){attacker=attacker===id?null:id;render();}
    else{attacker=null;render('这名随从需要等到你的下个回合才能攻击。');}
  };
  function pickTarget(target,n){
    if(attacker!==null&&!busy){
      if(R.targets(state,'you',attacker).includes(target)){const id=attacker;userAction(()=>attack('you',id,target));}
      else hint('敌方有守护随从，请选择带虚线的目标。');
    }else if(n)inspect(n.dataset.key);else hint('先选择可攻击的己方随从，再攻击领航者。');
  }
  $('#aiField').onclick=e=>{const n=e.target.closest('.unit');if(n)pickTarget(Number(n.dataset.id),n);};
  $('#aiHero').onclick=()=>pickTarget('hero');$('#endTurn').onclick=end;
  $('#deckPile').onclick=()=>{const counts=Object.fromEntries(R.keys.map(k=>[k,0]));state.you.deck.forEach(k=>counts[k]++);
    showModal('DRAW PILE','剩余牌库',R.keys.map(k=>{const line=el('div','logLine');line.append(el('small','','× '+counts[k]),el('span','',R.cards[k].name));return line;}));};
  $('#rules').onclick=rules;$('#logButton').onclick=()=>showModal('SHIP’S LOG','航海日志',log.map(l=>{const row=el('div','logLine');row.append(el('small','','回合 '+l.turn),el('span','',l.txt));return row;}));
  $('#closeModal').onclick=()=>$('#modal').close();$('#modal').onclick=e=>{if(e.target===$('#modal')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close();}};
  $('#tabBattle').onclick=()=>setPage('battle');$('#tabGallery').onclick=()=>setPage('gallery');
  $('#sound').onclick=()=>{sound=!sound;F.setSound(sound);const b=$('#sound');b.setAttribute('aria-label',sound?'关闭音效':'开启音效');b.setAttribute('aria-pressed',String(sound));b.title=b.getAttribute('aria-label');b.replaceChildren(icon(sound?'sound':'mute'));TideIcons.render(b);};
  for(const key of R.keys){const g=el('div','galleryItem'),n=cardNode(key,'archive');n.onclick=()=>inspect(key,true);g.append(n,el('p','',R.cards[key].finish));$('#galleryGrid').append(g);}
  function cycle(d){inspect(R.keys[(R.keys.indexOf(view)+d+R.keys.length)%R.keys.length]);}
  $('#prev').onclick=()=>cycle(-1);$('#next').onclick=()=>cycle(1);
  $('#mobileInspect').onclick=()=>inspect(view,true);$('#closeStudio').onclick=()=>{$('#studio').classList.remove('open');(page==='gallery'?$('#galleryGrid .selected'):$('#mobileInspect'))?.focus();};
  const stage=$('#displayStage');stage.setAttribute('tabindex','0');stage.setAttribute('aria-label','卡面倾转，方向键微调，Home 复位');
  stage.onkeydown=e=>{const c=stage.firstChild,x=+c.dataset.tx||0,y=+c.dataset.ty||0;const delta={ArrowLeft:[-.09,0],ArrowRight:[.09,0],ArrowUp:[0,.09],ArrowDown:[0,-.09],Home:[-x,-y]}[e.key];if(delta){e.preventDefault();P.tilt(c,Math.max(-.58,Math.min(.58,x+delta[0])),Math.max(-.58,Math.min(.58,y+delta[1])));}};
  function lean(e){
    const c=e.target.closest('.card');if(!c||(!c.classList.contains('large')&&e.pointerType==='touch'))return;
    const b=c.getBoundingClientRect(),k=c.classList.contains('large')?1:.34;
    P.tilt(c,Math.max(-.6,Math.min(.6,(e.clientX-b.left)/b.width-.5))*k,Math.max(-.6,Math.min(.6,.5-(e.clientY-b.top)/b.height))*k);
  }
  document.addEventListener('pointermove',lean);document.addEventListener('pointerdown',e=>{const c=e.target.closest('.large');if(c){c.setPointerCapture(e.pointerId);lean(e);}});
  document.addEventListener('pointerout',e=>{const c=e.target.closest('.card');if(c&&!c.contains(e.relatedTarget)&&!c.classList.contains('large'))P.tilt(c,0,0);});
  for(const [i,E] of P.environments.entries()){const b=el('button','',E.name);b.onclick=()=>{P.setEnv(i);lightButtons();};$('#lights').append(b);}
  function lightButtons(){$('#kelvin').textContent=P.environments[P.env].temp;Array.from($('#lights').children).forEach((b,i)=>{b.classList.toggle('on',i===P.env);b.setAttribute('aria-pressed',String(i===P.env));});}
  $('#angle').oninput=e=>P.setOffset(+e.target.value/100);
  for(const [i,title] of P.layers.entries()){
    const b=el('button','on',title);b.title=P.layerHelp[i];b.setAttribute('aria-pressed','true');b.onclick=()=>{P.toggle(i);b.classList.toggle('on',!!P.enabled[i]);b.setAttribute('aria-pressed',String(!!P.enabled[i]));$('#layerExplain').textContent=title+(P.enabled[i]?'已开启。':'已关闭。')+P.layerHelp[i];};$('#layers').append(b);
  }
  $('#layerExplain').textContent='点击工艺名称，可关闭或开启对应的印刷层。';
  window.addEventListener('resize',P.refresh);record('双方领航者进入雾港海峡。');inspect(view);lightButtons();render();TideIcons.render();
})();
