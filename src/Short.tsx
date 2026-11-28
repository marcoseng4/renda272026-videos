import React from 'react';
import {AbsoluteFill, Audio, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {C, FONT, MONO} from './theme';
import {Icon} from './Icons';

export type Block =
  | {t: 'chip'; text: string; v?: 'mint' | 'dark' | 'orange' | 'white'}
  | {t: 'big'; text: string; color?: 'white' | 'mint' | 'orange' | 'gray'; size?: number}
  | {t: 'icon'; name: string; size?: number}
  | {t: 'icons'; name: string; count: number; perRow?: number; size?: number}
  | {t: 'stat'; op?: string; value: string; label?: string; color?: 'white' | 'mint' | 'orange'}
  | {t: 'row'; items: Block[]}
  | {t: 'line'}
  | {t: 'strike'; text: string}
  | {t: 'gap'; h?: number};

export type Scene = {fala: string; dur: number; blocks: Block[]};
export type ShortProps = {audio: string; handle: string; scenes: Scene[]};

const colorOf = (c?: string) => (c === 'mint' ? C.mint : c === 'orange' ? C.orange : c === 'gray' ? C.gray : C.white);

const useEnter = (delay: number) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = spring({frame: frame - delay, fps, config: {damping: 16, stiffness: 140}});
  return {p, style: {opacity: interpolate(p, [0, 1], [0, 1]), transform: `translateY(${interpolate(p, [0, 1], [34, 0])}px) scale(${interpolate(p, [0, 1], [0.94, 1])})`}};
};

const BlockView: React.FC<{b: Block; delay: number}> = ({b, delay}) => {
  const {p, style} = useEnter(delay);
  switch (b.t) {
    case 'chip': {
      const v = b.v ?? 'dark';
      const bg = v === 'mint' ? C.mint : v === 'orange' ? C.orange : v === 'white' ? C.white : C.chip;
      const fg = v === 'dark' ? '#d6d8de' : '#0a0b10';
      return (
        <div style={{...style, alignSelf: 'center', background: bg, color: fg, fontFamily: MONO, fontWeight: 700, fontSize: 34, letterSpacing: 3, padding: '8px 22px', borderRadius: 6, textTransform: 'uppercase'}}>
          {b.text}
        </div>
      );
    }
    case 'big':
      return (
        <div style={{...style, alignSelf: 'center', fontFamily: FONT, fontWeight: 900, fontSize: b.size ?? 150, lineHeight: 1.02, color: colorOf(b.color), letterSpacing: -4, textAlign: 'center'}}>
          {b.text}
        </div>
      );
    case 'icon':
      return <div style={{...style, alignSelf: 'center'}}><Icon name={b.name} size={b.size} /></div>;
    case 'icons': {
      const per = b.perRow ?? 5;
      const size = b.size ?? 120;
      return (
        <div style={{display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 18, width: per * (size + 18)}}>
          {Array.from({length: b.count}).map((_, i) => (
            <PopIcon key={i} name={b.name} size={size} delay={delay + i * 3} />
          ))}
        </div>
      );
    }
    case 'stat':
      return (
        <div style={{...style, alignSelf: 'center', display: 'flex', alignItems: 'baseline', gap: 18, fontFamily: FONT, fontWeight: 900, color: colorOf(b.color)}}>
          {b.op ? <span style={{fontSize: 100, color: C.gray}}>{b.op}</span> : null}
          <span style={{fontSize: 150, letterSpacing: -4}}>{b.value}</span>
          {b.label ? (
            <span style={{fontFamily: MONO, fontSize: 32, letterSpacing: 3, background: C.chip, color: '#d6d8de', padding: '6px 16px', borderRadius: 6, alignSelf: 'center', textTransform: 'uppercase'}}>{b.label}</span>
          ) : null}
        </div>
      );
    case 'row':
      return (
        <div style={{display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 50}}>
          {b.items.map((it, i) => (
            <BlockView key={i} b={it} delay={delay + i * 4} />
          ))}
        </div>
      );
    case 'line':
      return <div style={{alignSelf: 'center', height: 6, width: 720 * p, background: C.white, borderRadius: 3, opacity: 0.9}} />;
    case 'strike':
      return (
        <div style={{...style, alignSelf: 'center', fontFamily: MONO, fontWeight: 700, fontSize: 38, letterSpacing: 3, textTransform: 'uppercase', background: C.chip, color: '#d6d8de', padding: '8px 22px', borderRadius: 6, textDecoration: 'line-through', textDecorationColor: C.orange, textDecorationThickness: 5}}>
          {b.text}
        </div>
      );
    case 'gap':
      return <div style={{height: b.h ?? 30}} />;
  }
};

const PopIcon: React.FC<{name: string; size: number; delay: number}> = ({name, size, delay}) => {
  const {style} = useEnter(delay);
  return <div style={style}><Icon name={name} size={size} /></div>;
};

const Caption: React.FC<{fala: string; dur: number}> = ({fala, dur}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const words = fala.split(/\s+/).filter(Boolean);
  const lens = words.map((w) => w.length + 1);
  const total = lens.reduce((a, b) => a + b, 0);
  const speakFrames = Math.max(1, (dur - 0.25) * fps);
  let acc = 0;
  const starts = lens.map((l) => {
    const s = (acc / total) * speakFrames;
    acc += l;
    return s;
  });
  return (
    <div style={{position: 'absolute', left: 90, right: 90, bottom: 250, display: 'flex', gap: 22, alignItems: 'stretch'}}>
      <div style={{width: 10, background: C.mint, borderRadius: 4}} />
      <div style={{fontFamily: FONT, fontWeight: 800, fontSize: 62, lineHeight: 1.18, letterSpacing: -1}}>
        {words.map((w, i) => (
          <span key={i} style={{color: frame >= starts[i] ? C.white : C.gray}}>
            {w}{' '}
          </span>
        ))}
      </div>
    </div>
  );
};

const SceneView: React.FC<{scene: Scene}> = ({scene}) => (
  <AbsoluteFill>
    <div style={{position: 'absolute', top: 330, left: 0, right: 0, display: 'flex', flexDirection: 'column', gap: 34}}>
      {scene.blocks.map((b, i) => (
        <BlockView key={i} b={b} delay={4 + i * 7} />
      ))}
    </div>
    <Caption fala={scene.fala} dur={scene.dur} />
  </AbsoluteFill>
);

export const Short: React.FC<ShortProps> = ({audio, handle, scenes}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames, width, height} = useVideoConfig();
  let start = 0;
  const seqs = scenes.map((s) => {
    const from = Math.round(start * fps);
    start += s.dur;
    return {s, from, len: Math.round(s.dur * fps)};
  });
  return (
    <AbsoluteFill style={{background: C.bg}}>
      <svg width={width} height={height} style={{position: 'absolute'}}>
        {Array.from({length: Math.ceil(width / 90) + 1}).map((_, i) => (
          <line key={`v${i}`} x1={i * 90} y1={0} x2={i * 90} y2={height} stroke={C.grid} strokeWidth={2} />
        ))}
        {Array.from({length: Math.ceil(height / 90) + 1}).map((_, i) => (
          <line key={`h${i}`} x1={0} y1={i * 90} x2={width} y2={i * 90} stroke={C.grid} strokeWidth={2} />
        ))}
      </svg>
      <div style={{position: 'absolute', top: 150, left: 90, right: 90, height: 6, background: 'rgba(255,255,255,0.12)', borderRadius: 3}}>
        <div style={{height: 6, width: `${(frame / durationInFrames) * 100}%`, background: C.mint, borderRadius: 3}} />
      </div>
      <div style={{position: 'absolute', top: 185, width: '100%', textAlign: 'center', fontFamily: FONT, fontWeight: 800, fontSize: 36, color: C.white}}>
        <span style={{color: C.mint}}>●</span> {handle}
      </div>
      {seqs.map(({s, from, len}, i) => (
        <Sequence key={i} from={from} durationInFrames={len}>
          <SceneView scene={s} />
        </Sequence>
      ))}
      {audio ? <Audio src={staticFile(audio)} /> : null}
    </AbsoluteFill>
  );
};
