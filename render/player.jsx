import {outputFrames} from './cut.mjs';
import React from 'react';
import {createRoot} from 'react-dom/client';
import {Player} from '@remotion/player';
import {Film} from './composition';
const root=document.getElementById('player');
const props=JSON.parse(document.getElementById('timeline').textContent);
createRoot(root).render(<Player initialFrame={Math.max(0,Math.min(outputFrames(props.duration)-1,Math.floor(props.frame)||0))} component={Film} inputProps={props} durationInFrames={outputFrames(props.duration)} fps={30} compositionWidth={1080} compositionHeight={1920} controls style={{height:'100vh',maxWidth:'100%',margin:'auto'}}/>);
