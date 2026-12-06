import {styles,videoStyle} from '../lib/production/styles';
import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {AbsoluteFill,Audio,useCurrentFrame,delayRender,continueRender,cancelRender} from 'remotion';
import * as THREE from 'three';
import {playback, sourceFrame} from './cut.mjs';
import {pose,cameraAt} from './motion.mjs';

const shapes={
  sphere:()=>new THREE.SphereGeometry(.66,36,28),
  ring:()=>new THREE.TorusGeometry(.56,.17,20,48),
  cube:()=>new THREE.BoxGeometry(.96,.96,.96),
  cone:()=>new THREE.ConeGeometry(.6,1.25,32),
};
function Diagram({shot,progress,palette}){
  const ref=useRef(null),runtime=useRef(null);
  const [handle]=useState(()=>delayRender('3D scene'));
  useLayoutEffect(()=>{
    try {
      const renderer=new THREE.WebGLRenderer({canvas:ref.current,antialias:true,alpha:true,preserveDrawingBuffer:true});
      renderer.setSize(780,820,false);
      const world=new THREE.Scene(), camera=new THREE.PerspectiveCamera(39,780/820,.1,50);
      camera.position.z=5.4;
      world.add(new THREE.HemisphereLight(shot.lighting==='warm'?0xffe3ba:shot.lighting==='neutral'?0xffffff:0xe8fbff,0x13395d,2));
      const light=new THREE.DirectionalLight(0xffffff,3);light.position.set(3,5,4);world.add(light);
      const group=new THREE.Group();world.add(group);
      shot.objects.forEach((shape,i)=>{
        const geo=shapes[shape]();const mat=new THREE.MeshStandardMaterial({color:palette[i%3],roughness:shot.material==='metal'?.16:.36,metalness:shot.material==='metal'?.8:.2,transparent:shot.material==='glass',opacity:shot.material==='glass'?.58:1});
        const obj=new THREE.Mesh(geo,mat);
        obj.position.set(...pose(shot.layout,i,shot.objects.length));
        if(i)obj.scale.setScalar(.64);group.add(obj);
      });
      runtime.current={renderer,world,camera,group};
      renderer.render(world,camera);
      return ()=>{group.children.forEach(o=>{o.geometry.dispose();o.material.dispose()});renderer.dispose();runtime.current=null;};
    }catch(error){cancelRender(error);}
  },[shot,palette]);
  useLayoutEffect(()=>{const r=runtime.current;if(!r)return;r.group.rotation.set(.12*Math.sin(progress*3),progress*.4,-.12);r.camera.position.set(...cameraAt(shot.movement,progress));r.camera.lookAt(0,0,0);r.renderer.render(r.world,r.camera);},[shot,progress,palette]);
  useEffect(()=>{continueRender(handle)},[handle]);
  return <canvas ref={ref} style={{width:'100%',height:'100%'}}/>;
}
export function Film({scenes,captions,audio,frames,duration,style}){
  const frame=sourceFrame(useCurrentFrame(),frames,duration),shot=scenes.find(s=>frame>=s.start&&frame<s.end)??scenes[scenes.length-1];
  if (!shot) return null;
  const caption=captions.find(c=>frame>=c.start&&frame<c.end);
  const theme=styles[videoStyle(style)];
  const elapsed=(frame-shot.start)/playback(frames,duration);
  const enter=shot.start===0?0:Math.pow(1-Math.min(1,elapsed/10),3);
  const transform=theme.transition==='zoom'?'scale('+(1+enter*.14)+')':
    theme.transition==='slide'?'translateX('+(enter*110)+'px)':'none';
  return <AbsoluteFill style={{background:theme.background,color:'white',fontFamily:theme.font}}> 
    <div style={{margin:'150px 78px 0',fontSize:55,fontWeight:700,textAlign:theme.align,opacity:1-enter*.6,overflowWrap:"anywhere"}}>{shot.title}</div>
    <svg aria-hidden="true" viewBox="0 0 1080 1920" style={{position:'absolute',inset:0,width:'100%',height:'100%',pointerEvents:'none'}}>
      <path d="M 72 1250 C 190 1250 220 1020 372 1020 S 602 1220 710 1020 S 860 770 1008 770" fill="none" stroke="#0a2535" strokeWidth="24"/>
      <path d="M 72 1250 C 190 1250 220 1020 372 1020 S 602 1220 710 1020 S 860 770 1008 770" fill="none" stroke={theme.line} strokeWidth="6"/>
    </svg>
    <div style={{position:'absolute',top:420,width:'100%',height:1050,transform,opacity:1-enter*.8}}><Diagram palette={theme.palette} shot={shot} progress={Math.min(1,(frame-shot.start)/Math.max(1,shot.end-shot.start))}/></div>
    <div style={{position:'absolute',left:78,right:78,bottom:220,textAlign:'center',fontSize:54,lineHeight:1.2,fontWeight:700,color:'#fff',backgroundColor:theme.caption,fontFamily:'Arial',overflowWrap:'anywhere',padding:'14px 20px',display:caption?'block':'none'}}>{caption?.text}</div>
    <Audio src={audio} playbackRate={playback(frames,duration)}/>
  </AbsoluteFill>;
}
