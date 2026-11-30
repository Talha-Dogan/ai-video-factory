import {outputFrames, OUTPUT_FPS} from './cut.mjs';
import React from 'react';
import {createRoot} from 'react-dom/client';
import {Player} from '@remotion/player';
import {Film} from './composition';
const root=document.getElementById('player');
const props=JSON.parse(document.getElementById('timeline').textContent);
createRoot(root).render(<Player component={Film} inputProps={props} durationInFrames={outputFrames(props.duration)} fps={OUTPUT_FPS} compositionWidth={1080} compositionHeight={1920} controls style={{height:'100vh',maxWidth:'100%',margin:'auto'}}/>);
