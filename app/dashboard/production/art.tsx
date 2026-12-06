import {useId} from "react";
const colors=[["#142253","#16aee0","#f6e4a7"],["#34473b","#dda65c","#fff6bd"],["#43103b","#ee5078","#ffce83"],["#231742","#bb5276","#ffb765"],["#5323aa","#fb6298","#55eef1"],["#073950","#13a696","#e9ffad"]];
export function Art({index}:{index:number}){
 const id=useId(),[a,b,c]=colors[index%6];
 return <svg className="art" viewBox="0 0 360 186" preserveAspectRatio="xMidYMid slice" aria-hidden>
 <defs><linearGradient id={id} x2="0.85" y2="1"><stop stopColor={a}/><stop offset="0.7" stopColor={b}/><stop offset="1" stopColor={c}/></linearGradient><radialGradient id={id+"s"} cx=".34" cy=".25" r=".72"><stop stopColor={c}/><stop offset=".42" stopColor={b}/><stop offset="1" stopColor={a}/></radialGradient></defs>
 <rect width="360" height="186" fill={"url(#"+id+")"}/>
 {Array.from({length:65},(_,i)=><circle key={i} cx={(i*97)%360} cy={i*i*17%186} r={i%3*.45+.25} fill="white" opacity=".55"/>)}
 {index===1||index===3?<><circle cx="220" cy="73" r="39" fill={c}/>{[0,1,2,3].map(i=><path key={i} d={index===1?"M0 95L84 27L131 78L158 59L205 109L292 55L360 100V220H0Z":"M0 68Q70 34 135 100T360 56V220H0Z"} transform={"translate(0 "+i*24+") "+(i%2?"translate(360) scale(-1 1)":"")} fill={a} opacity={.38+i*.2}/>)}</>:index===5?<>{Array.from({length:9},(_,i)=><rect key={i} x={24+36*i} y={163-17*i} width="36" height="180" fill={"url(#"+id+"s)"} stroke={c}/>)}</>:index===2?<g transform="rotate(22 180 90)"><rect x="138" y="25" width="84" height="134" rx="22" fill={"url(#"+id+"s)"}/><rect x="154" y="8" width="52" height="25" rx="6" fill={a}/><circle cx="180" cy="92" r="22" stroke={c} strokeWidth="4" fill="none"/></g>:<><circle cx="180" cy="91" r="71" fill={"url(#"+id+"s)"}/>{[0,1,2].map(i=><ellipse key={i} cx="180" cy="91" rx={128+i*12} ry={23+i*6} transform={"rotate("+(-22+i*(index===4?52:0))+" 180 91)"} stroke={c} strokeWidth={i===0?5:1} fill="none"/>)}</>}
 </svg>
}
