function installSeries(root) {
  const matrix = root.querySelector('.scale-matrix');
  const legend = [...root.querySelectorAll('[data-all-model]')];
  const cols = [...matrix.querySelectorAll('.fidelity-column')];
  const shapes = [
    'M10 2a8 8 0 1 0 .01 0z','M3 3h14v14H3z','M10 1l9 16H1z',
    'M10 1l9 9-9 9-9-9z','M1 4h18l-9 15z','M7 1h6v6h6v6h-6v6H7v-6H1V7h6z',
    'M5 2h10l5 8-5 8H5l-5-8z','M10 0l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z',
    'M2 1l17 9-17 9z','M3 1l7 6 7-6 2 3-6 6 6 6-2 3-7-6-7 6-2-3 6-6-6-6z'
  ];
  const palette=['#663eb0','#15756a','#2866ad','#b54559','#ab620a','#406c32','#98518c','#276e90','#814f37','#495596'];
  const svgNS='http://www.w3.org/2000/svg';
  const svg=(n)=>document.createElementNS(svgNS,n);
  const overlay=svg('svg');overlay.classList.add('series-overlay');overlay.setAttribute('aria-hidden','true');matrix.prepend(overlay);
  const points=[];const curves=[];
  legend.forEach((button,i)=>{
    const nodes=[button,...cols.map(c=>c.querySelector('[data-model="'+i+'"]'))];
    for(const node of nodes){
      node.style.setProperty('--series',palette[i]);
      const icon=svg('svg'),path=svg('path');icon.classList.add('series-symbol');icon.setAttribute('viewBox','0 0 20 20');icon.setAttribute('aria-hidden','true');
      path.setAttribute('d',shapes[i]);icon.append(path);node.querySelector('.symbol-slot').replaceWith(icon);
    }
    const curve=svg('polyline');curve.style.stroke=palette[i];overlay.append(curve);curves.push(curve);
  });
  let active=-1;
  function highlight(i){
    if(i!==active){if(active>=0)curves[active].classList.remove('is-active');active=i;curves[i].classList.add('is-active');overlay.append(curves[i]);}
    for(const col of cols)col.querySelector('.case-connector path').style.stroke=palette[i];
  }
  function choose(i){
    if(legend[i].getAttribute('aria-pressed')!=='true')legend[i].click();
    highlight(i);
  }
  legend.forEach((b,i)=>b.addEventListener('click',()=>highlight(i)));
  function draw(){
    const bounds=matrix.getBoundingClientRect();
    curves.forEach((curve,i)=>{
      points[i]=cols.map(col=>{const r=col.querySelector('[data-model="'+i+'"]').getBoundingClientRect();return [r.left+r.width/2-bounds.left,r.top+r.height/2-bounds.top];});
      curve.setAttribute('points',points[i].map(p=>p.join(',')).join(' '));
    });
  }
  function pick(e){
    const marker=e.target.closest('[data-model]');
    if(marker){choose(Number(marker.dataset.model));return;}
    const b=matrix.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top;
    let nearest=-1,best=8;
    points.forEach((series,i)=>series.slice(1).forEach(([x2,y2],s)=>{
      const [x1,y1]=series[s],dx=x2-x1,dy=y2-y1;
      const t=Math.max(0,Math.min(1,((x-x1)*dx+(y-y1)*dy)/(dx*dx+dy*dy)));
      const distance=Math.hypot(x-x1-t*dx,y-y1-t*dy);
      if(distance<best){best=distance;nearest=i;}
    }));
    matrix.style.cursor=nearest<0?'':'pointer';if(nearest>=0)choose(nearest);
  }
  matrix.addEventListener('pointermove',pick);matrix.addEventListener('click',pick);
  matrix.addEventListener('focusin',e=>{const b=e.target.closest('[data-model]');if(b)choose(Number(b.dataset.model));});
  const observer=new ResizeObserver(draw);observer.observe(matrix);cols.forEach(col=>observer.observe(col.querySelector('.score-column')));document.fonts.ready.then(draw);draw();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('.fidelity-explorer').forEach(installSeries));else document.querySelectorAll('.fidelity-explorer').forEach(installSeries);
