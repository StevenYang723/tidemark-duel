/* Shared offscreen WebGL renderer. Linear-light compositing with a virtual room,
   a relief normal field, two grating directions and independent printing masks. */
const TidePrint = (() => {
  const sheet=document.createElement('canvas');
  let gl=sheet.getContext('webgl',{alpha:false,antialias:false,preserveDrawingBuffer:true,powerPreference:'low-power'});
  const textures=new Map(), images=new Map(), pending=new Set();
  const environments = [
    {name:'窗边日光',en:'DAYLIGHT',temp:'5600 K',tint:[.92,.97,1],light:[-.32,.45,.83],size:[.46,.57],fill:.74},
    {name:'暖色台灯',en:'DESK LAMP',temp:'3000 K',tint:[1,.76,.49],light:[.45,.32,.80],size:[.28,.25],fill:.58},
    {name:'展柜射灯',en:'GALLERY SPOT',temp:'4200 K',tint:[1,.88,.72],light:[-.22,.47,.85],size:[.17,.20],fill:.42}
  ];
  const layers=['光刻','镭射','局部 UV','白墨','光油'];
  const layerHelp=['微压纹改变表面法线，刻线转动时明暗交替。','光栅将光分色，彩带随入射角和视角移动。','局部上光区域保留边缘清晰的镜面高光。','白墨衬底遮住金属底材，让浅色油墨保持饱满。','透明罩油在整张卡面形成连续的柔和反射。'];
  const profiles={whale:[1,.76,.58,.82,.78],fox:[.5,.32,1,.76,.8],turtle:[1,.38,.62,.8,.73],ray:[.75,1,.55,.53,.75],heron:[.42,.4,.75,1,.65],serpent:[.78,.52,.76,.65,1],surge:[.72,1,.48,.50,.85],beacon:[.64,.46,.8,.8,1]};
  let env=0, enabled=[1,1,1,1,1],offset=0,prog,loc={};
  const vert='attribute vec2 a;varying vec2 uv;void main(){uv=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}';
  const frag=`precision highp float;
  varying vec2 uv; uniform sampler2D art;uniform vec2 tilt,area,texel,crop;uniform vec3 source,tint;
  uniform float fill,coat,room;uniform vec4 m;
  float lumin(vec3 x){return dot(x,vec3(.2126,.7152,.0722));}
  float rectLight(vec2 p,vec2 sz,float rough){vec2 e=abs(p)-sz;return 1.-smoothstep(-rough,rough,length(max(e,0.))+min(max(e.x,e.y),0.));}
  void main(){
    vec2 p=(vec2(uv.x,1.-uv.y)-.5)*crop+.5;vec3 ink=texture2D(art,p).rgb;float y=lumin(ink);
    float edgeX=lumin(texture2D(art,p+vec2(texel.x,0.)).rgb)-lumin(texture2D(art,p-vec2(texel.x,0.)).rgb);
    float edgeY=lumin(texture2D(art,p+vec2(0.,texel.y)).rgb)-lumin(texture2D(art,p-vec2(0.,texel.y)).rgb);
    float edge=clamp((abs(edgeX)+abs(edgeY))*3.8,0.,1.);
    float white=m.w*smoothstep(.32,.87,y);float metal=(1.-white)*(.24+.76*smoothstep(.06,.68,y));
    float uvMask=clamp(smoothstep(.34,.68,y)*.77+edge*.31,0.,1.)*m.z;
    vec2 c=(uv-.5)*vec2(1.,1.);
    float etched=sin(uv.y*395.+sin(uv.x*26.)*3.+uv.x*65.);
    vec3 N=normalize(vec3(tilt+vec2(edgeX,-edgeY)*m.x*.48+vec2(.009,.014)*etched*m.x*metal,1.));
    vec3 V=normalize(vec3(-c.x*.17,c.y*.17,1.));vec3 R=reflect(-V,N);
    vec2 rp=R.xy/max(.25,R.z);vec2 lp=source.xy/source.z;
    vec2 q=rp-lp;
    float sharp=rectLight(q,area,.048),soft=rectLight(q,area,.32);
    float panes=1.-.72*(1.-smoothstep(.012,.030,min(abs(q.x),abs(q.y))));
    if(room<.5){ sharp*=panes; }else{float d=length(q/area);sharp=1.-smoothstep(.78,1.18,d);soft=1.-smoothstep(.55,2.5,d);}
    float dotL=max(.0,dot(N,normalize(source)));float fres=.045+.955*pow(1.-max(0.,dot(N,V)),5.);
    float phase=dot(normalize(source).xy+V.xy-2.*N.xy,normalize(vec2(.72,.69)))+c.x*.18+c.y*.14+.038*sin(uv.x*20.+uv.y*14.);
    // A grating's diffracted wavelength is its spacing times the angular path difference, divided by order.
    float wavelength=abs(phase+.46)*1140.;vec3 bands=vec3(635.,535.,455.);
    vec3 d1=(wavelength-bands)/vec3(63.,48.,42.);vec3 d2=(wavelength*.5-bands)/vec3(61.,46.,42.);
    vec3 spectrum=.08+exp(-.5*d1*d1)+.48*exp(-.5*d2*d2);
    vec3 linearInk=pow(max(ink,vec3(.001)),vec3(2.2));
    vec3 base=linearInk*(.66+.34*dotL)*mix(vec3(fill),vec3(1.),.5)*mix(vec3(1.),tint,.44);
    base*=1.-(1.-white)*.12;
    base+=tint*linearInk*(white*.15);
    base+=m.y*metal*spectrum*(.045+.32*soft)*(.92+.08*etched*m.x);
    base+=tint*(metal*m.x*(edge*.08+max(etched,0.)*.009)*(.2+soft));
    base+=tint*(uvMask*sharp*.31+coat*(fres*soft*1.8+.028*sharp));
    gl_FragColor=vec4(pow(max(base,vec3(0.)),vec3(1./2.2)),1.);
  }`;
  function init(){
    if(!gl)return;
    try{
      prog=gl.createProgram();
      for(const [kind,src] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]){
        const sh=gl.createShader(kind);gl.shaderSource(sh,src);gl.compileShader(sh);
        if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
        gl.attachShader(prog,sh);
      }
      gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
      gl.useProgram(prog);
      const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
      const a=gl.getAttribLocation(prog,'a');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
      for(const n of ['tilt','area','texel','crop','source','tint','fill','coat','room','m'])loc[n]=gl.getUniformLocation(prog,n);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
    }catch(e){console.warn('Print renderer fallback',e);gl=null;}
  }
  init();
  function url(key){return window.TIDE_ART?.[key]||'assets/'+key+'.webp';}
  function load(key){
    if(images.has(key)||pending.has(key))return;pending.add(key);
    const img=new Image();img.onload=()=>{
      images.set(key,img);
      if(gl){try{
        const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        const plate=document.createElement('canvas');plate.width=512;plate.height=1024;
        const ink=plate.getContext('2d');ink.imageSmoothingQuality='high';ink.drawImage(img,0,0,512,1024);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,plate);gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);textures.set(key,t);
      }catch(e){gl=null;}}
      refresh();
    };img.src=url(key);
  }
  let frame=0, dirty=new Set();
  function queue(canvas){if(!canvas?.isConnected)return;dirty.add(canvas);if(!frame)frame=requestAnimationFrame(flush);}
  function refresh(){document.querySelectorAll('canvas.print').forEach(queue);}
  function flush(){frame=0;for(const cv of dirty)if(cv.isConnected)paint(cv);dirty.clear();}
  function paint(cv){
    const key=cv.dataset.key,img=images.get(key);if(!img){load(key);return;}
    const card=cv.closest('.card'), box=cv.getBoundingClientRect();if(!box.width||!box.height)return;
    const preview=card.classList.contains('large'),res=Math.round(Math.min(preview?640:300,Math.max(96,cv.clientWidth*Math.min(devicePixelRatio||1,1.6))));
    const h=Math.round(res*(cv.clientHeight||res)/(cv.clientWidth||res));
    if(cv.width!==res||cv.height!==h){cv.width=res;cv.height=h;}
    const ctx=cv.getContext('2d'),aspect=res/h,artAspect=img.width/img.height;
    const cropX=Math.min(1,aspect/artAspect),cropY=Math.min(1,artAspect/aspect);
    const E=environments[env],p=profiles[key],tx=Number(card.dataset.tx||0),ty=Number(card.dataset.ty||0);
    if(gl&&textures.has(key)){
      if(sheet.width!==res||sheet.height!==h){sheet.width=res;sheet.height=h;}
      gl.viewport(0,0,res,h);gl.bindTexture(gl.TEXTURE_2D,textures.get(key));
      gl.uniform2f(loc.crop,cropX,cropY);gl.uniform2f(loc.tilt,tx,ty);gl.uniform2fv(loc.area,E.size);gl.uniform2f(loc.texel,1/img.width,1/img.height);
      gl.uniform3f(loc.source,E.light[0]+offset*.52,E.light[1],E.light[2]);gl.uniform3fv(loc.tint,E.tint);gl.uniform1f(loc.fill,E.fill);gl.uniform1f(loc.room,env);
      gl.uniform4f(loc.m,...p.slice(0,4).map((v,i)=>v*enabled[i]));gl.uniform1f(loc.coat,p[4]*enabled[4]);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
      ctx.drawImage(sheet,0,0);
    }else{
      ctx.drawImage(img,img.width*(1-cropX)/2,img.height*(1-cropY)/2,img.width*cropX,img.height*cropY,0,0,res,h);
      const x=res*(.3+tx+.3*offset),y=h*(.38-ty),rad=Math.max(res,h)*(.54-env*.1);
      ctx.save();ctx.globalCompositeOperation='screen';
      const g=ctx.createRadialGradient(x,y,0,x,y,rad);
      g.addColorStop(0,env===1?'rgba(255,181,89,.39)':'rgba(227,246,255,.36)');g.addColorStop(1,'transparent');
      ctx.globalAlpha=.08+.38*p[2]*enabled[2]+.52*p[4]*enabled[4];ctx.fillStyle=g;ctx.fillRect(0,0,res,h);
      ctx.globalAlpha=p[1]*enabled[1]*.17;const f=ctx.createLinearGradient(x-res*.65,0,x+res*.65,h);
      ['#deaa80','#76d8ca','#a994e4','#e6c970'].forEach((v,i)=>f.addColorStop(i/3,v));ctx.fillStyle=f;ctx.fillRect(0,0,res,h);
      ctx.globalAlpha=enabled[0]*.06;ctx.strokeStyle='#b4e2d5';ctx.beginPath();for(let i=-h;i<res;i+=5){ctx.moveTo(i,0);ctx.lineTo(i+h,h);}ctx.stroke();ctx.globalAlpha=enabled[3]*.08;ctx.drawImage(img,img.width*(1-cropX)/2,img.height*(1-cropY)/2,img.width*cropX,img.height*cropY,0,0,res,h);
      ctx.restore();
    }
  }
  function tilt(card,x,y){
    card.dataset.tx=x;card.dataset.ty=y;card.style.setProperty('--rx',(y*-24)+'deg');card.style.setProperty('--ry',(x*24)+'deg');
    const E=environments[env];card.style.setProperty('--shine',((E.light[0]+offset)*45+50+x*90)+'%');
    card.style.setProperty('--shineY',(48-y*90-E.light[1]*24)+'%');queue(card.querySelector('canvas.print'));
  }
  function shadow(){
    const e=environments[env],s=document.querySelector('#lightbox').style;
    s.setProperty('--shadow-x',(-22*(e.light[0]+offset*.52))+'px');s.setProperty('--shadow-y',(11+e.light[1]*8)+'px');
    s.setProperty('--blur',(3+e.size[0]*24)+'px');s.setProperty('--lamp-x',(50+(e.light[0]+offset*.52)*60)+'%');
  }
  function setEnv(i){env=i;document.body.dataset.env=String(i);shadow();refresh();
    document.querySelectorAll('.card').forEach(c=>tilt(c,+c.dataset.tx||0,+c.dataset.ty||0));}
  function toggle(i){enabled[i]=1-enabled[i];document.body.classList.toggle('no-coat',!enabled[4]);refresh();}
  function setOffset(value){offset=value;shadow();refresh();document.querySelectorAll('.card').forEach(c=>tilt(c,+c.dataset.tx||0,+c.dataset.ty||0));}
  return {environments,layers,layerHelp,profiles,url,tilt,refresh,setEnv,toggle,setOffset,enabled,get env(){return env;},get renderer(){return gl?'webgl':'canvas2d';}};
})();
