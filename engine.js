/* Tidemark's turn-based rules are independent of the interface. */
const TideRules = (() => {
  const cards = {
    whale:   {name:'月冠巨鲸', en:'CROWN OF THE DEEP', cost:5, atk:5, hp:6, tag:'守护', finish:'光刻银箔', color:'#b6d7d6', rule:'守护。登场时，为己方领航者恢复 2 点生命。'},
    fox:     {name:'潮灯灵狐', en:'LANTERN FOX', cost:2, atk:2, hp:2, tag:'疾行', finish:'局部 UV', color:'#ed9c72', rule:'疾行。登场的回合即可攻击。'},
    turtle:  {name:'礁城玄龟', en:'CITADEL TORTOISE', cost:3, atk:2, hp:5, tag:'守护', finish:'浮纹光刻', color:'#b3c391', rule:'守护。敌方随从必须优先攻击具有守护的随从。'},
    ray:     {name:'星纱鳐', en:'ASTRAL MANTA', cost:2, atk:2, hp:3, tag:'引航', finish:'镭射闪膜', color:'#98c7d7', rule:'引航。登场时，从牌库抽 1 张牌。'},
    heron:   {name:'白羽巡潮使', en:'IVORY TIDE HERON', cost:1, atk:1, hp:3, tag:'回春', finish:'白墨叠印', color:'#e9dbb9', rule:'回春。登场时，为己方领航者恢复 1 点生命。'},
    serpent: {name:'烬鳞海蛇', en:'CINDER SERPENT', cost:4, atk:4, hp:3, tag:'溅射', finish:'局部光油', color:'#dc9d7e', rule:'溅射。攻击敌方随从时，额外对敌方领航者造成 1 点伤害。'},
    surge:   {name:'折光潮汐', en:'PRISMATIC SURGE', cost:3, tag:'群攻', finish:'镭射闪膜', color:'#8cc9cd', rule:'对所有敌方随从造成 2 点伤害，并对敌方领航者造成 1 点伤害。'},
    beacon:  {name:'余烬灯塔', en:'EMBER BEACON', cost:2, tag:'补给', finish:'局部光油', color:'#e7af7c', rule:'为己方领航者恢复 3 点生命，然后抽 1 张牌。'}
  };
  const keys = Object.keys(cards), maxHp = 18, maxBoard = 4;
  const other = side => side === 'you' ? 'ai' : 'you';
  function shuffle(items, random) {
    for (let i=items.length-1;i>0;i--) {
      const j=Math.floor(random()*(i+1)); [items[i],items[j]]=[items[j],items[i]];
    }
    return items;
  }
  function token(s,key) { return {id:s.next++,key}; }
  function unit(card,ready) { const d=cards[card.key]; return {...card,atk:d.atk,hp:d.hp,maxHp:d.hp,ready}; }
  function create(random=Math.random) {
    const s={round:1,active:'you',next:1,winner:null};
    for (const side of ['you','ai']) {
      const opening=side==='you'?['fox','turtle','surge','whale']:['heron','fox','ray','serpent'];
      const starting=side==='you'?'heron':'ray';
      const pool=keys.flatMap(k=>[k,k,k]);
      for (const key of [...opening,starting]) pool.splice(pool.indexOf(key),1);
      s[side]={hp:maxHp,energy:3,maxEnergy:3,fatigue:0,hand:opening.map(k=>token(s,k)),deck:shuffle(pool,random),board:[unit(token(s,starting),side==='you')]};
    }
    return s;
  }
  function cleanup(s) {
    for(const side of ['you','ai']) s[side].board=s[side].board.filter(u=>u.hp>0);
    if(s.you.hp<=0 || s.ai.hp<=0) s.winner=s.you.hp<=0?(s.ai.hp<=0?'draw':'ai'):'you';
  }
  function draw(s,side){
    const p=s[side];
    if(p.deck.length) p.hand.push(token(s,p.deck.pop()));
    else p.hp-=++p.fatigue;
  }
  function reason(s,side,id){
    if(s.winner || s.active!==side) return '等待你的回合';
    const c=s[side].hand.find(h=>h.id===id);
    if(!c) return '手牌已离开';
    if(cards[c.key].cost>s[side].energy) return '潮能不足';
    if(cards[c.key].hp && s[side].board.length>=maxBoard) return '场上随从已满';
    return '';
  }
  function play(s,side,id){
    if(reason(s,side,id)) return false;
    const p=s[side], e=s[other(side)], at=p.hand.findIndex(h=>h.id===id);
    const c=p.hand.splice(at,1)[0], d=cards[c.key];
    p.energy-=d.cost;
    if(d.hp) p.board.push(unit(c,c.key==='fox'));
    if(c.key==='heron'||c.key==='whale'||c.key==='beacon') {
      const heal={heron:1,whale:2,beacon:3}[c.key];p.hp=Math.min(maxHp,p.hp+heal);
    }
    if(c.key==='ray'||c.key==='beacon') draw(s,side);
    if(c.key==='surge') { e.board.forEach(u=>u.hp-=2);e.hp--; }
    cleanup(s); return true;
  }
  function targets(s,side,id){
    const attacker=s[side].board.find(u=>u.id===id);
    if(s.winner||s.active!==side||!attacker?.ready) return [];
    const foes=s[other(side)].board, guards=foes.filter(u=>cards[u.key].tag==='守护');
    return guards.length ? guards.map(u=>u.id) : [...foes.map(u=>u.id),'hero'];
  }
  function attack(s,side,id,target){
    if(!targets(s,side,id).includes(target)) return false;
    const a=s[side].board.find(u=>u.id===id), e=s[other(side)];
    a.ready=false;
    if(target==='hero') e.hp-=a.atk;
    else {const d=e.board.find(u=>u.id===target);d.hp-=a.atk;a.hp-=d.atk;if(a.key==='serpent') e.hp--;}
    cleanup(s);return true;
  }
  function pass(s){
    if(s.winner) return;
    s.active=other(s.active);
    if(s.active==='you') s.round++;
    const p=s[s.active];
    p.maxEnergy=Math.min(9,2+s.round);p.energy=p.maxEnergy;
    p.board.forEach(u=>u.ready=true);draw(s,s.active);cleanup(s);
  }
  function decide(s,side){
    const p=s[side], e=s[other(side)];
    const lethal=p.board.find(u=>u.atk>=e.hp&&targets(s,side,u.id).includes('hero'));
    if(lethal) return {kind:'attack',id:lethal.id,target:'hero'};
    const legal=p.hand.filter(c=>!reason(s,side,c.id));
    function value(c){
      if(c.key==='surge') return e.board.reduce((x,u)=>x+(u.hp<=2?2.8:1.1),0)+(e.hp===1?20:0);
      if(c.key==='beacon') return p.hp<maxHp-2?4.5:0.5;
      return cards[c.key].cost+(c.key==='fox'?0.8:0);
    }
    if(legal.length){legal.sort((a,b)=>value(b)-value(a));return {kind:'play',id:legal[0].id};}
    for(const u of p.board){
      const allowed=targets(s,side,u.id);if(!allowed.length) continue;
      const ranked=e.board.filter(d=>allowed.includes(d.id)).map(d=>({id:d.id,score:(u.atk>=d.hp?d.atk+1:0)+(d.atk<u.hp?1:-2)})).sort((a,b)=>b.score-a.score);
      return {kind:'attack',id:u.id,target:ranked.length&&(ranked[0].score>0||!allowed.includes('hero'))?ranked[0].id:'hero'};
    }
    return {kind:'pass'};
  }
  return {cards,keys,create,other,reason,play,targets,attack,pass,decide,maxHp,maxBoard};
})();
if(typeof module!=='undefined'&&module.exports) module.exports=TideRules;
