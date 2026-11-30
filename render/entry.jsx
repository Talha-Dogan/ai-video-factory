import {outputFrames, OUTPUT_FPS} from './cut.mjs';
import React from 'react';
import {Composition,registerRoot} from 'remotion';
import {Film} from './composition';
registerRoot(()=> <Composition id="Video" component={Film} fps={OUTPUT_FPS} width={1080} height={1920} durationInFrames={outputFrames()} calculateMetadata={({props})=>({durationInFrames:outputFrames(props.duration)})}
  defaultProps={{duration:30,frames:1,scenes:[],captions:[],audio:''}}/>);
