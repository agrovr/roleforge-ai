"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

type Point = [number, number, number];
const palette = ["#92abff", "#e3eeff", "#ff9856", "#ffd59c", "#6572fb"];

// Sample the edges and faces of the folded swift in a 300-unit square.
function cloud(stage: number) {
  let seed = 472;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const points: Point[] = [];
  function face(color: number, count: number, ax: number, ay: number, bx: number, by: number, cx: number, cy: number) {
    for (let i = 0; i < count; i++) {
      let u = random(), v = random();
      if (u + v > 1) { u = 1 - u; v = 1 - v; }
      if (i % 5 === 0) v = 0;
      points.push([ax + u*(bx-ax) + v*(cx-ax), ay + u*(by-ay) + v*(cy-ay), color]);
    }
  }
  function rect(x: number,y: number,w: number,h: number,c: number,n: number) {
    for (let i = 0; i < n; i++) points.push([x + random()*w, y + random()*h, c]);
  }
  if (stage === 0) {
    for (let i=0; i<3; i++) {
      const x = 44+i*15, y = 64-i*14, c = i===2 ? 1 : 4;
      rect(x,y,1,202,c,240); rect(x,y+202,153,1,c,175);
      rect(x,y, i===2 ? 113 : 15,1,c,120);
    }
    rect(226,76,1,162,1,220);
    face(2,560,187,36,226,76,187,76);
    rect(94,67,70,9,3,280);
    rect(94,85,47,3,2,110);
    for (let j=0;j<3;j++) for(let k=0;k<3;k++)
      rect(94,109+j*40+k*9,k===2 ? 72 : 110,2.6,k===0 ? 1 : 0,150);
  } else if (stage === 1) {
    for (let i=0;i<4100;i++) {
      const a=random()*Math.PI*2, r=32*(1+i%3)+random()*5;
      points.push([145+Math.sin(a)*r,155+Math.cos(a)*r,i%3===0?3:i%2?0:1]);
    }
    face(2,600,140,160,243,44,258,57);
    face(3,400,209,84,217,39,258,10);
    face(2,400,217,86,260,43,286,48);
  } else if (stage === 2) {
    for(let j=0;j<2;j++){
      const x=20+142*j;
      rect(x,68,116,1,0,180); rect(x,232,116,1,0,180);
      rect(x,68,1,164,0,210); rect(x+116,68,1,164,0,210);
      rect(x+14,87,56,6,1,160);
      for(let k=0;k<9;k++) rect(x+14,115+k*12,k%3===2?48:87,k===3?6:2,k===3?2:0,105);
    }
    face(3,490,176,156,201,182,205,170);
    face(2,720,201,182,279,108,205,168);
  } else {
    face(2,900,70,24,180,121,139,148);
    face(3,440,70,24,176,119,150,126);
    face(0,320,48,145,148,132,118,160);
    face(4,260,50,200,149,141,166,152);
    face(3,760,105,165,139,128,230,90);
    face(2,720,105,165,230,90,181,158);
    face(3,200,230,90,280,96,214,108);
    face(1,780,16,276,113,161,199,135);
    face(0,790,16,276,71,215,199,135);
  }
  // Shuffle so each part assembles at the same time.
  for(let i=points.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [points[i],points[j]]=[points[j],points[i]];
  }
  return points;
}

function Constellation({ stage }: { stage: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const previous = useRef<Point[]>([]);
  useEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let target: Point[] | undefined;
    const from = previous.current;
    let pointerX = 999, pointerY = 999, lastMove = -1000;
    let frame = 0, start = 0, visible = false, dx = 0, dy = 0;
    function draw(now: number) {
      frame = 0;
      if (!ctx || !visible || !el.width || !el.height || document.hidden) return;
      target ??= cloud(stage);
      if (!start) start = now;
      const t = reduced.matches ? 1 : Math.min(1,(now-start)/1050);
      const unit = Math.min(el.width, el.height)/300;
      ctx.setTransform(unit,0,0,unit,el.width/2,el.height/2);
      ctx.clearRect(-el.width/unit,-el.height/unit,2*el.width/unit,2*el.height/unit);
      ctx.fillStyle="#adbeff";
      for(let i=0;i<460;i++){
        ctx.globalAlpha=.15+(i%6)*.09;
        ctx.fillRect(260*Math.sin(i*34.71),150*Math.cos(i*57.19),.7,.7);
      }
      const ripple = reduced.matches ? 0 : Math.max(0, 1-(now-lastMove)/660);
      const current: Point[] = t === 1 ? target : [];
      target.forEach(([x,y,c],i)=>{
        const a=from[i%from.length];
        const f=1-Math.pow(1-Math.max(0,t-(1-t)*(i%9)*.06),3);
        const arc=Math.sin(Math.PI*f);
        const px=x+(1-f)*((a?.[0]??150)-x)+arc*80*Math.sin(i);
        const py=y+(1-f)*((a?.[1]??150)-y)+arc*80*Math.cos(i);
        if (t < 1) current.push([px,py,c]);
        const z=1+(i%13)*.05;
        ctx.globalAlpha=.38+(i%7)*.1;
        ctx.fillStyle=palette[c];
        const size=i%19===0?1.65:.86;
        const vx=px-pointerX, vy=py-pointerY;
        const distance=Math.sqrt(vx*vx+vy*vy);
        const push=ripple*ripple*Math.max(0,42-distance)*z/(distance+2);
        ctx.fillRect(px-150+dx*z+vx*push,py-150+dy*z+vy*push,size,size);
      });
      previous.current=current;
      if((t<1 || ripple>0) && visible) frame=requestAnimationFrame(draw);
    }
    function paint(){
      if (!visible || document.hidden) {
        cancelAnimationFrame(frame);
        frame = 0;
      } else if (!frame) frame = requestAnimationFrame(draw);
    }
    function move(e: PointerEvent){
      if(!visible || !el.clientWidth || !el.clientHeight || reduced.matches || e.pointerType!=="mouse") return;
      if(e.type==="pointermove"){
        const scale=300/Math.min(el.clientWidth,el.clientHeight);
        pointerX=150+(e.offsetX-el.clientWidth/2)*scale;
        pointerY=150+(e.offsetY-el.clientHeight/2)*scale;
        lastMove=performance.now();
      }
      dx=e.type==="pointerleave"?0:12*(e.offsetX/el.clientWidth-.5);
      dy=e.type==="pointerleave"?0:12*(e.offsetY/el.clientHeight-.5);
      paint();
    }
    const resize=new ResizeObserver(()=>{
      const ratio=Math.min(devicePixelRatio,2);
      el.width=el.clientWidth*ratio; el.height=el.clientHeight*ratio;
      paint();
    });
    const watch=new IntersectionObserver(([entry])=>{ visible=entry.isIntersecting; paint(); });
    document.addEventListener("visibilitychange",paint);
    watch.observe(el);
    resize.observe(el);
    el.addEventListener("pointermove",move);
    el.addEventListener("pointerleave",move);
    reduced.addEventListener("change",paint);
    return ()=>{
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange",paint);
      watch.disconnect(); resize.disconnect();
      el.removeEventListener("pointermove",move);
      el.removeEventListener("pointerleave",move);
      reduced.removeEventListener("change",paint);
    };
  },[stage]);
  return <canvas ref={canvas} aria-hidden="true" />;
}

export function Flight({ children }: {children: ReactNode}) {
  const [stage,setStage]=useState(0);
  return <div className="flight" data-phase={stage}>
    <div onChange={e=>setStage(Number((e.target as HTMLInputElement).value))}>{children}</div>
    <div className="night-sky"><Constellation stage={stage}/></div>
  </div>;
}

export function Lookbook({ children, labels }: {children: ReactNode; labels: string[]}) {
  const [active,select]=useState(0);
  return <div className="lookbook" data-page={active}>
    {children}
    <div className="pick-format" role="group" aria-label="Preview template">
      {labels.map((label,i)=><button type="button" key={label} aria-pressed={active===i} onClick={()=>select(i)}>{label}</button>)}
    </div>
  </div>;
}
