const TideFX=(()=>{
  const canvas=document.querySelector('#fx'),ctx=canvas.getContext('2d');const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let particles=[],frame=0,enabled=false,audio;
  function sound(kind){
    if(!enabled)return;
    try{audio??=new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume().catch(()=>{});
      const pitches=kind==='hit'?[130,82]:kind==='victory'?[330,440,550,660]:kind==='beacon'?[440,550,660]:[220,330,494];
      pitches.forEach((hz,i)=>{const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+i*.057;o.type=kind==='hit'?'triangle':'sine';
        o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(kind==='hit'?hz*.53:hz*1.012,t+.28);g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.046/(1+i*.2),t+.026);g.gain.exponentialRampToValueAtTime(.001,t+.42);o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+.45);});
    }catch{}
  }
  function xy(el){if(!el)return {x:innerWidth/2,y:innerHeight/2};const b=el.getBoundingClientRect();return{x:b.left+b.width/2,y:b.top+b.height/2};}
  function ticks(now){
    if(canvas.width!==Math.round(innerWidth*devicePixelRatio)||canvas.height!==Math.round(innerHeight*devicePixelRatio)){canvas.width=Math.round(innerWidth*devicePixelRatio);canvas.height=Math.round(innerHeight*devicePixelRatio);}
    ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0);ctx.clearRect(0,0,innerWidth,innerHeight);ctx.globalCompositeOperation='lighter';
    particles=particles.filter(f=>(now-f.start)<f.duration);
    for(const f of particles){
      const t=Math.max(0,(now-f.start)/f.duration),e=1-(1-t)**3,alpha=Math.sin(Math.PI*t)**.65;
      ctx.save();ctx.strokeStyle=f.color;ctx.fillStyle=f.color;ctx.lineCap='round';
      if(f.kind==='trail'){
        ctx.globalAlpha=alpha;const dx=f.to.x-f.at.x,dy=f.to.y-f.at.y,q=Math.max(0,e-.32);
        ctx.beginPath();ctx.moveTo(f.at.x+dx*q,f.at.y+dy*q);ctx.lineTo(f.at.x+dx*e,f.at.y+dy*e);ctx.lineWidth=2.5;ctx.shadowBlur=12;ctx.shadowColor=f.color;ctx.stroke();
      }else{
        ctx.translate(f.at.x,f.at.y);const R=f.radius;
        ctx.save();ctx.scale(1,.44);ctx.globalAlpha=alpha*.8;ctx.lineWidth=2.4*(1-t)+.5;
        for(let r=0;r<3;r++){ctx.beginPath();ctx.arc(0,0,Math.max(1,(R-r*12)*e),0,Math.PI*2);ctx.stroke();}
        for(let i=0;i<24;i++){const a=i*Math.PI/12+t*.25;ctx.beginPath();ctx.moveTo(Math.cos(a)*R*e,Math.sin(a)*R*e);ctx.lineTo(Math.cos(a)*(R+(i%3===0?8:3))*e,Math.sin(a)*(R+(i%3===0?8:3))*e);ctx.stroke();}ctx.restore();
        for(const p of f.dots){
          const x=p.dx*e,y=p.dy*e+p.gravity*t*t;ctx.globalAlpha=alpha*p.b;
          ctx.beginPath();ctx.moveTo(x,y-p.size*(1-t));ctx.lineTo(x+p.size*.55,y);ctx.lineTo(x,y+p.size);ctx.lineTo(x-p.size*.55,y);ctx.closePath();ctx.fill();
        }
        if(f.mode==='turtle'){
          ctx.globalAlpha=alpha*.72;ctx.lineWidth=1.4;ctx.beginPath();
          for(let j=0;j<6;j++){const a=j*Math.PI/3-Math.PI/2,x=Math.cos(a)*R*e*.62,y=Math.sin(a)*R*e*.62;j?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.closePath();ctx.stroke();
        }else if(f.mode==='heron'){ctx.globalAlpha=alpha*.7;
          for(let j=0;j<6;j++){ctx.save();ctx.rotate(j*1.047+t*.6);ctx.beginPath();ctx.moveTo(3,-15*e);ctx.quadraticCurveTo(17,-47*e,3,-72*e);ctx.quadraticCurveTo(-5,-47*e,3,-15*e);ctx.fill();ctx.restore();}}
        if(f.mode==='surge'||f.mode==='whale'||f.mode==='ray'){
          ctx.globalAlpha=alpha*.54;ctx.lineWidth=2;
          for(let j=0;j<3;j++){ctx.beginPath();for(let i=0;i<=48;i++){const k=i/48;const x=(k-.5)*2*R*e,y=Math.sin(k*9-t*4+j*.4)*Math.sin(k*Math.PI)*R*.26-j*6-t*9;i?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.stroke();}
        }else if(f.mode==='beacon'||f.mode==='serpent'||f.mode==='fox'){
          const grad=ctx.createRadialGradient(0,0,0,0,-12,R);grad.addColorStop(0,'#ffe6a7');grad.addColorStop(1,'transparent');ctx.fillStyle=grad;ctx.globalAlpha=alpha*.40;ctx.beginPath();ctx.moveTo(0,4);ctx.lineTo(-R*.55,-R*e);ctx.lineTo(R*.35,-R*e);ctx.fill();
        }
      }ctx.restore();
    }
    if(particles.length)frame=requestAnimationFrame(ticks);else frame=0;
  }
  function add(f){particles.push({...f,start:performance.now()});if(!frame)frame=requestAnimationFrame(ticks);}
  function ripple(at,mode,col){
    if(reduced.matches)return;const R=mode==='hit'?55:mode==='whale'||mode==='surge'?128:87;
    const dots=Array.from({length:mode==='hit'?14:42},()=>{const a=Math.random()*Math.PI*2,r=R*(.32+Math.random()*.9);return {dx:Math.cos(a)*r,dy:Math.sin(a)*r*.7-22,gravity:Math.random()*24,size:1.4+Math.random()*3.1,b:.3+Math.random()*.7};});
    add({kind:'ripple',at,mode,color:col,radius:R,dots,duration:mode==='hit'?440:740});
  }
  async function cast(key,start,end,cardFactory){
    sound(key);if(reduced.matches){return;}
    const card=cardFactory(key,'flight'),el=document.createElement('div');el.className='projection';el.append(card);document.querySelector('#fxLayer').append(el);
    const heavy=TideRules.cards[key].cost>=4;const w=heavy?137:106,h=w*1.42;Object.assign(el.style,{left:'0',top:'0',width:w+'px',height:h+'px'});
    const mid={x:(start.x+end.x*2)/3,y:Math.max(83,(start.y+end.y)/2-50)};
    const t=(p,scale,turn)=>'translate('+ (p.x-w/2)+'px,'+(p.y-h/2)+'px) scale('+scale+') rotate('+turn+'deg)';
    const a=el.animate([{transform:t(start,.52,-10),opacity:.05},{transform:t(mid,1.12,-4),opacity:1,offset:.4},{transform:t(mid,1.16,0),opacity:1,offset:.58},{transform:t(end,.6,4),opacity:0}],{duration:heavy?860:660,easing:'cubic-bezier(.2,.72,.29,1)',fill:'both'});
    try{await a.finished;}finally{el.remove();}ripple(end,key,TideRules.cards[key].color);
  }
  async function strike(start,end,element){
    sound('hit');if(reduced.matches)return;
    add({kind:'trail',at:start,to:end,color:'#f3d394',duration:310});
    if(element){const dx=(end.x-start.x)*.27,dy=(end.y-start.y)*.27;const a=element.animate([{translate:'0 0'},{translate:dx+'px '+dy+'px',offset:.52},{translate:'0 0'}],{duration:260,easing:'ease-in-out'});await a.finished;}
    ripple(end,'hit','#f4bc93');
  }
  function flash(node,text){
    if(!node||reduced.matches)return;const p=xy(node),n=document.createElement('span');n.className='impactNumber';n.textContent=text;
    n.style.left=p.x+'px';n.style.top=p.y+'px';if(text[0]==='+')n.style.color='#a5e1bd';
    document.querySelector('#fxLayer').append(n);
    n.animate([{transform:'translate(-50%,-45%) scale(.6)',opacity:0},{transform:'translate(-50%,-82%) scale(1.12)',opacity:1,offset:.23},{transform:'translate(-50%,-150%) scale(1)',opacity:0}],{duration:650}).finished.finally(()=>n.remove());
  }
  return {xy,cast,strike,sound,flash,setSound(v){enabled=v;if(v)sound('bell');}};
})();
