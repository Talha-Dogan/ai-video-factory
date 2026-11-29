// Read ISO BMFF movie metadata; mdat alone does not establish playable tracks.
export function inspectMp4(b:Buffer){
  let width=0,height=0,duration=0,audio=false,video=false,media=false;
  function boxes(start:number,end:number){
    for(let p=start;p+8<=end;){
      let size=b.readUInt32BE(p),header=8;
      const type=b.toString("ascii",p+4,p+8);
      if(size===1){size=Number(b.readBigUInt64BE(p+8));header=16;}
      if(size===0)size=end-p;
      if(size<header || p+size>end)throw new Error("MP4 kutusu bozuk.");
      const at=p+header;
      if(["moov","trak","mdia"].includes(type))boxes(at,p+size);
      if(type==="mvhd"){const v=b[at]===1;duration=(v?Number(b.readBigUInt64BE(at+24)):b.readUInt32BE(at+16))/b.readUInt32BE(at+(v?20:12));}
      if(type==="tkhd"){width=Math.max(width,b.readUInt32BE(p+size-8)/65536);height=Math.max(height,b.readUInt32BE(p+size-4)/65536);}
      if(type==="hdlr"){const handler=b.toString("ascii",at+8,at+12);audio ||=handler==="soun";video ||=handler==="vide";}
      if(type==="mdat" && size>header)media=true;
      p+=size;
    }
  }
  boxes(0,b.length);
  if(!media || !audio || !video || !Number.isFinite(duration) || duration<=0)throw new Error("MP4 ses, görüntü veya süre doğrulaması başarısız.");
  return {width,height,duration};
}
