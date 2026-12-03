import React,{useLayoutEffect,useRef,useState} from 'react';
import {AbsoluteFill,Audio,useCurrentFrame,delayRender,continueRender,cancelRender} from 'remotion';
import * as THREE from 'three';
import {playback, sourceFrame, OUTPUT_FPS} from './cut.mjs';
import {pose,cameraAt} from './motion.mjs';
import {buildAnatomy,animateAnatomy,buildMolecule,buildObject} from './models.mjs';

const lerp=(a,b,t)=>a+(b-a)*t;
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const easeOutCubic=(t)=>1-(1-t)**3;

const shapes={
  sphere:()=>new THREE.SphereGeometry(.66,36,28),
  ring:()=>new THREE.TorusGeometry(.56,.17,20,48),
  cube:()=>new THREE.BoxGeometry(.96,.96,.96),
  cone:()=>new THREE.ConeGeometry(.6,1.25,32),
  cylinder:()=>new THREE.CylinderGeometry(.58,.58,1.1,28),
  pyramid:()=>new THREE.ConeGeometry(.68,1.15,4),
  diamond:()=>new THREE.OctahedronGeometry(.62,0),
};
function buildAbstract(spec){
  const group=new THREE.Group();
  spec.objects.forEach((shape,i)=>{
    const geo=shapes[shape]();const mat=new THREE.MeshStandardMaterial({color:[0x68daf0,0xf2bb73,0xb7e6ec][i%3],roughness:spec.material==='metal'?.16:.36,metalness:spec.material==='metal'?.8:.2,transparent:spec.material==='glass',opacity:spec.material==='glass'?.58:1});
    const obj=new THREE.Mesh(geo,mat);
    obj.position.set(...pose(spec.layout,i,spec.objects.length));
    if(i)obj.scale.setScalar(.64);group.add(obj);
  });
  return group;
}
function disposeTree(object){
  object.traverse(o=>{o.geometry?.dispose();if(o.material){(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>{m.map?.dispose();m.dispose();});}});
}
function Diagram({shot,progress}){
  const ref=useRef(null),runtime=useRef(null);
  const [handle]=useState(()=>delayRender('3D scene'));
  const spec=shot.spec;
  useLayoutEffect(()=>{
    let cancelled=false;
    (async()=>{
      try {
        // anatomy/object may load a real mesh asynchronously (render/models.mjs); the render
        // must wait for it, not capture a half-built scene.
        const subject=await (spec.kind==='anatomy'?buildAnatomy(spec.part,spec.mood):spec.kind==='molecule'?buildMolecule(spec.name):spec.kind==='object'?buildObject(spec.item):buildAbstract(spec));
        if(cancelled){disposeTree(subject);return;}
        const renderer=new THREE.WebGLRenderer({canvas:ref.current,antialias:true,alpha:true,preserveDrawingBuffer:true});
        renderer.setSize(780,820,false);
        const world=new THREE.Scene(), camera=new THREE.PerspectiveCamera(39,780/820,.1,50);
        camera.position.z=5.4;
        world.add(new THREE.HemisphereLight(spec.lighting==='warm'?0xffe3ba:spec.lighting==='neutral'?0xffffff:0xe8fbff,0x13395d,2));
        const light=new THREE.DirectionalLight(0xffffff,3);light.position.set(3,5,4);world.add(light);
        const group=new THREE.Group();group.add(subject);world.add(group);
        runtime.current={renderer,world,camera,group,subject};
        renderer.render(world,camera);
        continueRender(handle);
      }catch(error){cancelRender(error);}
    })();
    return ()=>{cancelled=true;if(runtime.current){disposeTree(runtime.current.group);runtime.current.renderer.dispose();runtime.current=null;}};
  },[shot]);
  useLayoutEffect(()=>{
    const r=runtime.current;if(!r)return;
    if(spec.kind!=='abstract')animateAnatomy(r.subject,spec.kind==='anatomy'?spec.part:null,progress,spec.kind==='anatomy'?spec.mood:null);
    r.group.rotation.set(.12*Math.sin(progress*3),progress*.4,-.12);
    r.camera.position.set(...cameraAt(spec.movement,progress));r.camera.lookAt(0,0,0);
    r.renderer.render(r.world,r.camera);
  },[shot,progress]);
  return <canvas ref={ref} style={{width:'100%',height:'100%'}}/>;
}
export function Film({scenes,captions,audio,frames,duration}){
  const frame=sourceFrame(useCurrentFrame(),frames,duration),shot=scenes.find(s=>frame>=s.start&&frame<s.end)??scenes[scenes.length-1];
  if (!shot) return null;
  const caption=captions.find(c=>frame>=c.start&&frame<c.end);
  // Kinetic-caption pop-in/fade-out, timed off the same source-frame clock as the scene cut.
  const elapsed=caption?(frame-caption.start)/OUTPUT_FPS:0, dur=caption?Math.max(.15,(caption.end-caption.start)/OUTPUT_FPS):1;
  const enterP=clamp(elapsed/0.11,0,1), exitP=clamp((dur-elapsed)/0.06,0,1);
  const popScale=enterP<0.7?lerp(0.88,1.05,enterP/0.7):lerp(1.05,1,(enterP-0.7)/0.3);
  const alpha=Math.min(easeOutCubic(enterP),exitP);
  return <AbsoluteFill style={{background:'linear-gradient(#102c41,#135168 54%,#081b29)',color:'white',fontFamily:'Arial'}}>
    <div style={{margin:'150px 78px 0',fontSize:55,fontWeight:700}}>{shot.title}</div>
    <svg aria-hidden="true" viewBox="0 0 1080 1920" style={{position:'absolute',inset:0,width:'100%',height:'100%',pointerEvents:'none'}}>
      <path d="M 72 1250 C 190 1250 220 1020 372 1020 S 602 1220 710 1020 S 860 770 1008 770" fill="none" stroke="#0a2535" strokeWidth="24"/>
      <path d="M 72 1250 C 190 1250 220 1020 372 1020 S 602 1220 710 1020 S 860 770 1008 770" fill="none" stroke="#77aab5" strokeWidth="6"/>
    </svg>
    <div style={{position:'absolute',top:420,width:'100%',height:1050}}><Diagram shot={shot} progress={Math.min(1,(frame-shot.start)/Math.max(1,shot.end-shot.start))}/></div>
    <div style={{position:'absolute',left:40,right:40,top:'77.5%',transform:`translateY(-50%) scale(${popScale})`,opacity:alpha,textAlign:'center',textTransform:'uppercase',fontFamily:"'Montserrat','Arial Black',Impact,sans-serif",fontWeight:900,fontSize:78,lineHeight:1.14,color:'#fff',WebkitTextStroke:'6px #000',textShadow:'0 6px 19px rgba(0,0,0,0.72)',display:caption?'block':'none'}}>{caption?.text}</div>
    <Audio src={audio} playbackRate={playback(frames,duration)}/>
  </AbsoluteFill>;
}
