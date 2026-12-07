const TideIcons=(()=>{
  const paths={
    table:'M3 5h18v14H3z M3 12h18 M9 8h3 M12 16h3',
    stack:'M7 3h12v15H7z M4 7v14h12 M10 8l3-2 3 2-3 4z',
    book:'M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1z M12 6v14',
    log:'M6 3h13v18H6z M3 7h5 M3 12h5 M3 17h5 M10 8h6 M10 12h6 M10 16h4',
    heart:'M12 20C9 17 3 13 3 8.8 3 3.8 9 3 12 7c3-4 9-3.2 9 1.8C21 13 15 17 12 20Z',
    mute:'M3 9h4l5-4v14l-5-4H3z M16 9l6 6 M22 9l-6 6',
    sound:'M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
    layers:'M2 9l10-6 10 6-10 6z M3 13l9 5 9-5 M3 17l9 5 9-5',
    light:'M3 19h18 M8 15l4-9 4 9z M11 4h2 M6 6l2 2 M18 6l-2 2',
    left:'M14.5 5l-7 7 7 7',right:'M9.5 5l7 7-7 7',close:'M5 5l14 14 M19 5L5 19',
    move:'M3 12h18 M3 12l4-4 M3 12l4 4 M21 12l-4-4 M21 12l-4 4 M12 3v4 M12 17v4',
    moon:'M17 4C8 1 2 10 7 17c4 6 12 5 15-1-8 3-14-6-5-12z M18 6v5 M15.5 8.5h5',
    helm:'M12 1.5v21 M1.5 12h21 M4.5 4.5l15 15 M19.5 4.5l-15 15',
    sun:'M12 1v3 M12 20v3 M1 12h3 M20 12h3 M4 4l2 2 M18 18l2 2 M4 20l2-2 M18 6l2-2',
    crest:'M12 1 15 8.5 22 12 15 15.5 12 23 9 15.5 2 12 9 8.5z M12 4l0 8 6.5 0 M12 20v-8H5 M12 4l3 5 M3 12l5 3'
  };
  function draw(canvas,name,color){
    const ctx=canvas.getContext('2d'),size=canvas.width;ctx.clearRect(0,0,size,size);ctx.save();ctx.scale(size/24,size/24);
    ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=name==='crest'?.85:1.5;
    if(name==='crest'||name==='helm'||name==='sun'){ctx.beginPath();ctx.arc(12,12,name==='crest'?8.3:name==='helm'?7:4,0,Math.PI*2);ctx.stroke();}
    if(name==='crest'){ctx.beginPath();ctx.arc(12,12,10.3,0,Math.PI*2);ctx.stroke();}
    if(name==='helm'){ctx.beginPath();ctx.arc(12,12,2.5,0,Math.PI*2);ctx.stroke();}
    if(paths[name]){const p=new Path2D(paths[name]);if(name==='heart')ctx.fill(p);else ctx.stroke(p);}
    ctx.restore();
  }
  function render(root=document){
    for(const e of root.querySelectorAll('[data-icon]')){
      const c=e.tagName==='CANVAS'?e:e.querySelector('canvas')||e.appendChild(document.createElement('canvas'));
      if(e!==c){c.width=64;c.height=64;}draw(c,e.dataset.icon,getComputedStyle(e).color);
    }
  }
  return {render};
})();
