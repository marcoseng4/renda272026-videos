import React from 'react';
import {Composition} from 'remotion';
import {Short, ShortProps} from './Short';
import {ShortRenda, Avatar} from './ShortRenda';
import piloto from '../roteiros/piloto.render.json';

const FPS = 30;
const meta = ({props}: {props: ShortProps}) => {
  const total = props.scenes.reduce((s, c) => s + c.dur, 0);
  return {durationInFrames: Math.max(30, Math.round(total * FPS))};
};

export const Root: React.FC = () => {
  return (
    <>
      {/* @renda272026: identidade "caderno de contas" (papel creme, adesivos, marca-texto) */}
      <Composition id="Renda" component={ShortRenda} width={1080} height={1920} fps={FPS} durationInFrames={900} defaultProps={piloto as ShortProps} calculateMetadata={meta} />
      {/* Foto de perfil 1080x1080 (renderize com `remotion still`) */}
      <Composition id="Avatar" component={Avatar} width={1080} height={1080} fps={FPS} durationInFrames={1} />
      {/* Estilo antigo (escuro + menta), mantido só como referência */}
      <Composition id="Short" component={Short} width={1080} height={1920} fps={FPS} durationInFrames={900} defaultProps={piloto as ShortProps} calculateMetadata={meta} />
    </>
  );
};
