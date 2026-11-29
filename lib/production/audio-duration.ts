// ElevenLabs mp3_44100_128 uses MPEG-1 Layer III, 1152 samples per frame.
export function mp3Duration(bytes:Buffer){
  let at=0,frames=0;
  if(bytes.toString("ascii",0,3)==="ID3"){
    if(bytes.length<10)throw new Error("Eksik ID3 başlığı.");
    const size=[6,7,8,9].reduce((n,i)=>n*128+(bytes[i]&127),0);
    at=10+size+(bytes[5]&16?10:0);
  }
  const bitrates=[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320];
  while(at+4<=bytes.length){
    if(bytes.toString("ascii",at,at+3)==="TAG" && bytes.length-at===128)break;
    if(bytes[at]!==255 || (bytes[at+1]&254)!==250 || (bytes[at+2]&12)!==0)throw new Error("Beklenen 44,1 kHz MP3 alınamadı.");
    const bitrate=bitrates[bytes[at+2]>>>4];
    if(!bitrate)throw new Error("MP3 bit hızı geçersiz.");
    const size=Math.floor(144000*bitrate/44100)+((bytes[at+2]>>1)&1);
    if(at+size>bytes.length)throw new Error("Ses dosyası yarım.");
    at+=size;frames++;
  }
  if(!frames)throw new Error("Ses dosyasında kare bulunamadı.");
  return frames*1152/44100;
}
