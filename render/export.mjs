import path from 'node:path';
async function render({props,file}) {
  const {bundle}=await import('@remotion/bundler');
  const {renderMedia,selectComposition}=await import('@remotion/renderer');
  const serveUrl=await bundle({entryPoint:path.resolve('render/entry.jsx')});
  const chromiumOptions={gl:'angle'};
  const browserExecutable=process.env.REMOTION_BROWSER_EXECUTABLE;
  const composition=await selectComposition({serveUrl,id:'Video',inputProps:props,browserExecutable,chromiumOptions});
  let last=-1;
  await renderMedia({composition,serveUrl,codec:'h264',audioCodec:'aac',inputProps:props,outputLocation:file,browserExecutable,chromiumOptions,concurrency:2,
    onProgress:({progress})=>{const n=Math.floor(progress*95);if(n>last){last=n;process.send?.({progress:n});}}});
}
process.once('message',async job=>{
  try{await render(job);process.exit(0);}
  catch(e){console.error(e.message);process.exit(1);}
});
