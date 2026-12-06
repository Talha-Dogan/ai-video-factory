import {outputFrames} from './cut.mjs';
import React from 'react';
import {Composition,registerRoot} from 'remotion';
import {Film} from './composition';
registerRoot(()=> <Composition id="Video" component={Film} fps={30} width={1080} height={1920} durationInFrames={outputFrames()} calculateMetadata={({props})=>({durationInFrames:outputFrames(props.duration)})}
  defaultProps={{duration:30,frames:1,scenes:[],captions:[],audio:''}}/>);
