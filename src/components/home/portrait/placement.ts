export type Point = {x:number;y:number};
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));

// Four 44px hit targets. Keep the first choice at the organ and draw a leader if displaced.
export function placeTarget(anchor:Point, occupied:Point[], width:number, height:number) {
  const margin=24, x=clamp(anchor.x,margin,width-margin), y=clamp(anchor.y,margin,height-margin);
  for (let radius=0; radius<=144; radius+=12) {
    for(let n=0;n<(radius?16:1);n++){
      const angle=n*Math.PI/8-Math.PI/2;
      const candidate={x:clamp(x+radius*Math.cos(angle),margin,width-margin),y:clamp(y+radius*Math.sin(angle),margin,height-margin)};
      if(occupied.every(p=>Math.abs(p.x-candidate.x)>=45 || Math.abs(p.y-candidate.y)>=45))return candidate;
    }
  }
  return {x,y};
}

