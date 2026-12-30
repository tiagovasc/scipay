// Original inline artwork. Every icon uses the current theme and scales without network assets.
const paths = {
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  moon:'<path d="M20.6 14A9 9 0 0 1 10 3.4 9 9 0 1 0 20.6 14Z"/>',
  settings:'<circle cx="12" cy="12" r="3.1"/><path d="M10 2h4l.7 2.45 2.05.93 2.42-1.12 2.13 3.42-1.95 1.97.12 2.34 2.28 1.52-1.37 3.8-2.7-.16-1.65 1.76L15.95 21l-3.95.88-1.18-2.31-2.45-.83-2.2 1.13-2.68-3.05 1.36-2.18L4.4 12 2 10.77l.96-3.93 2.52-.26 1.71-2.02L7.23 3Z" transform="rotate(8 12 12)"/>',
  sliders:'<path d="M3 7h4m4 0h10M3 17h10m4 0h4"/><circle cx="9" cy="7" r="2.3"/><circle cx="15" cy="17" r="2.3"/>',
  qr:'<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3v4m7-7v3m-3 4h3"/><path stroke-width="2.6" d="M6.5 6.5h.02m11 0h.02m-11 11h.02"/>',
  right:'<path d="M4 12h16m-7-7 7 7-7 7"/>', down:'<path d="M12 4v16m-7-7 7 7 7-7"/>',
  back:'<path d="M20 12H4m7-7-7 7 7 7"/>', expand:'<path d="m6 9 6 6 6-6"/>',
  check:'<path d="m4 12 5 5L20 6"/>', close:'<path d="m6 6 12 12M6 18 18 6"/>',
  shield:'<path d="M12 2 4 5v6q0 7 8 11 8-4 8-11V5Z"/><path d="m8.6 11.6 2.3 2.3 4.7-5"/>',
  wallet:'<path d="M20 8V6.8H5a2 2 0 0 1-.2-4L17 2v4.6M3 5v13c0 1.1.9 2 2 2h15v-4"/><rect x="14" y="10" width="8" height="6" rx="2"/><path d="M17 13h.1"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  gas:'<path d="M5 21V5c0-1 .9-2 2-2h5q2 0 2 2v16M3 21h13M5 10h9m0 3h2q2 0 2 2v2q0 3 2 3 1.5 0 1.5-3v-7L18 6m3 4h-2V8"/>',
  edit:'<path d="m4 16-1 5 5-1L21 7l-4-4zM14 6l4 4"/>',
  refresh:'<path d="M20 9a8.6 8.6 0 0 0-15-3L3 9m0-5v5h5m-4 6a8.6 8.6 0 0 0 15 3l2-3m0 5v-5h-5"/>',
  upload:'<path d="M12 16V3M7 8l5-5 5 5M3 15v4q0 2 2 2h14q2 0 2-2v-4"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.4"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9 9c0-4 6-4 6 0 0 2-3 2-3 4m0 3v.2"/>',
  history:'<path d="M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l4 2"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v1"/>',
  next:'<path d="m9 6 6 6-6 6"/>'
};
export const icon=(name,size=20)=>'<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+paths[name]+'</svg>';

const coins = {
  USDC:'<circle cx="20" cy="20" r="20" fill="#2878db"/><g stroke="white" fill="none" stroke-width="2.25" stroke-linecap="round"><path d="M15.2 7.8a13 13 0 0 0 0 24.4m9.6 0a13 13 0 0 0 0-24.4M24.7 15.8c-1.1-4.8-9.2-4-9.2.3 0 5.2 9.3 2.1 9.3 7.2 0 4.7-8.8 5-9.8-.1M20 10.8v2m0 14.5v2"/></g>',
  SCI:'<circle cx="20" cy="20" r="20" fill="#f3f5f2"/><path fill="#101315" d="M4 10Q11 19 16 15L23 10Q26 8 29 11l6 2-7 1-3 4q-3 6-9 7l-10 5 6-7-5 1 4-4Q6 18 4 10"/><circle cx="25.8" cy="11.9" r="1" fill="#fff"/><path d="m27 16 5 11 2-.9m-3.4-2.9 2.6-1" fill="none" stroke="#101315" stroke-width="2"/><circle cx="27" cy="15.7" r="2.3" stroke="#101315" stroke-width="1.6" fill="white"/>',
  Polygon:'<circle cx="20" cy="20" r="20" fill="#8650ff"/><path d="m16 23-5 3-6-3.5v-7l6-3.5 6 3.5V19l6 3.5v3L29 29l6-3.5v-7L29 15l-5 3" fill="none" stroke="white" stroke-width="3.3" stroke-linecap="round" stroke-linejoin="round" transform="rotate(-32 20 20)"/>',
  Solana:'<circle cx="20" cy="20" r="20" fill="#06080d"/><path fill="#22efae" d="M11 9h23l-5 5H6z"/><path fill="#59b5ed" d="M6 17.5h23l5 5H11z"/><path fill="#aa69fa" d="M11 26h23l-5 5H6z"/>'
};
export const coin=(name,size=36)=>'<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 40 40">'+coins[name]+'</svg>';
export function token(name) {
  const net=name==='SCI'?'Solana':'Polygon';
  return '<span class="token"><span class="coin">'+coin(name,38)+coin(net,18)+'</span><span>'+name+'<small>'+net+'</small></span></span>';
}

// A single, continuous surface sampled along receding sinusoidal ridges.
export function landscape(){
  const c=document.querySelector('#wave'), ctx=c.getContext('2d');
  function paint(){
    const w=innerWidth,h=innerHeight,scale=Math.min(devicePixelRatio,2);
    c.width=w*scale;c.height=h*scale;ctx.scale(scale,scale);
    const light=document.documentElement.dataset.theme==='light';
    const cols=Math.ceil(w/5),rows=100;
    const gradient=ctx.createLinearGradient(0,0,w,h*.15);
    gradient.addColorStop(0,light?'#609f34':'#bdff65');
    gradient.addColorStop(.38,light?'#228c71':'#64dc96');
    gradient.addColorStop(1,light?'#158167':'#62f6ba');
    ctx.fillStyle=gradient;ctx.strokeStyle=gradient;
    for(let i=0;i<rows;i++){
      const t=i/(rows-1), points=[];
      for(let j=0;j<=cols;j++){
        const u=j/cols;
        const x=u*w;
        const y=h*(.57+.56*t+.124*Math.sin(u*8.15-1.39+t*4)+.065*Math.sin(u*14-1.6-t*5)
          +.043*Math.cos(u*11+1+t*10)-.09*Math.cos(6*u-5.8+t*4));
        points.push([x,y]);
      }
      const strength=(light?.63:1)*(.75-.52*t)*Math.min(1,(i+2)/12);
      ctx.beginPath();
      for(const [x,y] of points)ctx.lineTo(x,y);
      ctx.globalAlpha=strength*.16;ctx.lineWidth=.65;ctx.stroke();
      ctx.beginPath();
      for(const [x,y] of points){ctx.moveTo(x+1,y);ctx.arc(x,y,.88+.31*t,0,Math.PI*2)}
      ctx.globalAlpha=strength;ctx.fill();
    }
  }
  let frame;
  window.addEventListener('resize',()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(paint)});
  paint();return paint;
}
