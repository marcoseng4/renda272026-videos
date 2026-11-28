import React from 'react';
import {AbsoluteFill, Audio, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {R, DISPLAY, HAND} from './themeRenda';
import {Icon} from './Icons';
import type {Block, ShortProps} from './Short';

const ICO = {main: '#FFFDF7', accent: R.sun, neg: R.tomato, ink: R.ink};
const OUTLINE = `drop-shadow(4px 0 0 ${R.ink}) drop-shadow(-4px 0 0 ${R.ink}) drop-shadow(0 4px 0 ${R.ink}) drop-shadow(0 -4px 0 ${R.ink}) drop-shadow(8px 9px 0 ${R.ink})`;
const tone = (c?: string) => (c === 'mint' ? R.money : c === 'orange' ? R.tomato : c === 'gray' ? R.muted : R.ink);

const useEnter = (delay: number, tilt = 0) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = spring({frame: frame - delay, fps, config: {damping: 11, stiffness: 150}});
  return {
    p,
    style: {
      opacity: interpolate(p, [0, 0.3], [0, 1], {extrapolateRight: 'clamp'}),
      transform: `translateY(${interpolate(p, [0, 1], [60, 0])}px) rotate(${interpolate(p, [0, 1], [tilt * 4, tilt])}deg) scale(${interpolate(p, [0, 1], [0.8, 1])})`,
    } as React.CSSProperties,
  };
};

const sticker = (bg: string, fg = R.ink): React.CSSProperties => ({
  background: bg,
  color: fg,
  border: `5px solid ${R.ink}`,
  borderRadius: 16,
  boxShadow: `7px 8px 0 ${R.ink}`,
  fontFamily: DISPLAY,
  fontWeight: 800,
  letterSpacing: 1,
  textTransform: 'uppercase',
});

const Highlight: React.FC<{on: boolean; p: number; children: React.ReactNode}> = ({on, p, children}) =>
  on ? (
    <span style={{backgroundImage: `linear-gradient(transparent 58%, ${R.sun} 58%, ${R.sun} 92%, transparent 92%)`, backgroundSize: `${p * 100}% 100%`, backgroundRepeat: 'no-repeat', padding: '0 10px'}}>{children}</span>
  ) : (
    <>{children}</>
  );

const BlockView: React.FC<{b: Block; delay: number; idx: number}> = ({b, delay, idx}) => {
  const tilt = idx % 2 === 0 ? -2 : 2;
  const {p, style} = useEnter(delay, tilt);
  switch (b.t) {
    case 'chip': {
      const v = b.v ?? 'dark';
      const bg = v === 'mint' ? R.sun : v === 'orange' ? R.tomato : R.card;
      const fg = v === 'orange' ? '#FFFDF7' : R.ink;
      return <div style={{...style, ...sticker(bg, fg), alignSelf: 'center', fontSize: 38, padding: '10px 26px'}}>{b.text}</div>;
    }
    case 'big':
      return (
        <div style={{...style, alignSelf: 'center', fontFamily: DISPLAY, fontWeight: 800, fontSize: b.size ?? 150, lineHeight: 1.0, color: tone(b.color === 'white' ? undefined : b.color), letterSpacing: -3, textAlign: 'center'}}>
          <Highlight on={b.color === 'mint'} p={interpolate(p, [0.5, 1], [0, 1], {extrapolateLeft: 'clamp'})}>{b.text}</Highlight>
        </div>
      );
    case 'icon':
      return <div style={{...style, alignSelf: 'center', filter: OUTLINE}}><Icon name={b.name} size={b.size} {...ICO} /></div>;
    case 'icons': {
      const per = b.perRow ?? 5;
      const size = b.size ?? 120;
      return (
        <div style={{display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 26, width: per * (size + 26)}}>
          {Array.from({length: b.count}).map((_, i) => (
            <PopIcon key={i} name={b.name} size={size} delay={delay + i * 3} />
          ))}
        </div>
      );
    }
    case 'stat':
      return (
        <div style={{...style, alignSelf: 'center', display: 'flex', alignItems: 'center', gap: 22, fontFamily: DISPLAY, fontWeight: 800, color: tone(b.color)}}>
          {b.op ? <span style={{fontSize: 100, color: R.muted}}>{b.op}</span> : null}
          <span style={{fontSize: 150, letterSpacing: -3}}>{b.value}</span>
          {b.label ? <span style={{...sticker(R.card), fontSize: 32, padding: '6px 16px', transform: 'rotate(2deg)'}}>{b.label}</span> : null}
        </div>
      );
    case 'row':
      return (
        <div style={{display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 56}}>
          {b.items.map((it, i) => (
            <BlockView key={i} b={it} delay={delay + i * 4} idx={idx + i} />
          ))}
        </div>
      );
    case 'line':
      // sublinhado rabiscado à mão, desenhado pelo traço
      return (
        <svg width="760" height="46" viewBox="0 0 760 46" style={{alignSelf: 'center'}}>
          <path d="M8 30 C 120 6, 220 44, 330 22 S 560 8, 752 26" fill="none" stroke={R.ink} strokeWidth="9" strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} />
        </svg>
      );
    case 'strike':
      return <div style={{...style, ...sticker(R.card), alignSelf: 'center', fontSize: 40, padding: '8px 26px', textDecoration: 'line-through', textDecorationColor: R.tomato, textDecorationThickness: 7}}>{b.text}</div>;
    case 'gap':
      return <div style={{height: b.h ?? 30}} />;
  }
};

const PopIcon: React.FC<{name: string; size: number; delay: number}> = ({name, size, delay}) => {
  const {style} = useEnter(delay);
  return <div style={{...style, filter: OUTLINE}}><Icon name={name} size={size} {...ICO} /></div>;
};

const Caption: React.FC<{fala: string; dur: number}> = ({fala, dur}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const words = fala.split(/\s+/).filter(Boolean);
  const lens = words.map((w) => w.length + 1);
  const total = lens.reduce((a, b) => a + b, 0);
  const speak = Math.max(1, (dur - 0.25) * fps);
  let acc = 0;
  const starts = lens.map((l) => {
    const s = (acc / total) * speak;
    acc += l;
    return s;
  });
  const cur = starts.reduce((a, s, i) => (frame >= s ? i : a), 0);
  return (
    <div style={{position: 'absolute', left: 70, right: 70, bottom: 215, ...sticker(R.card), textTransform: 'none', letterSpacing: -0.5, borderRadius: 26, padding: '28px 36px', fontSize: 58, lineHeight: 1.22}}>
      {words.map((w, i) => {
        const done = frame >= starts[i];
        return (
          <span key={i} style={{color: done ? R.ink : R.muted, background: i === cur ? R.sun : 'transparent', borderRadius: 8, padding: '0 6px', margin: '0 -2px'}}>
            {w}{' '}
          </span>
        );
      })}
    </div>
  );
};

const SceneView: React.FC<{scene: ShortProps['scenes'][number]}> = ({scene}) => (
  <AbsoluteFill>
    <div style={{position: 'absolute', top: 340, left: 0, right: 0, display: 'flex', flexDirection: 'column', gap: 38}}>
      {scene.blocks.map((b, i) => (
        <BlockView key={i} b={b} delay={4 + i * 7} idx={i} />
      ))}
    </div>
    <Caption fala={scene.fala} dur={scene.dur} />
  </AbsoluteFill>
);

export const Logo: React.FC<{size: number}> = ({size}) => (
  <div style={{position: 'relative', width: size, height: size, borderRadius: '50%', background: R.ink, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `${size * 0.05}px ${size * 0.06}px 0 ${R.sun}`}}>
    <span style={{fontFamily: DISPLAY, fontWeight: 800, fontSize: size * 0.62, color: R.paper, letterSpacing: -size * 0.03, lineHeight: 1, marginTop: -size * 0.03}}>R</span>
    <span style={{position: 'absolute', right: size * 0.2, bottom: size * 0.2, width: size * 0.15, height: size * 0.15, borderRadius: '50%', background: R.sun}} />
  </div>
);

export const ShortRenda: React.FC<ShortProps> = ({audio, handle, scenes}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames, width, height} = useVideoConfig();
  let start = 0;
  const seqs = scenes.map((s) => {
    const from = Math.round(start * fps);
    start += s.dur;
    return {s, from, len: Math.round(s.dur * fps)};
  });
  return (
    <AbsoluteFill style={{background: R.paper}}>
      <svg width={width} height={height} style={{position: 'absolute'}}>
        {Array.from({length: Math.ceil(height / 72) + 1}).map((_, i) => (
          <line key={i} x1={0} y1={i * 72 + 20} x2={width} y2={i * 72 + 20} stroke={R.line} strokeWidth={3} />
        ))}
        <line x1={96} y1={0} x2={96} y2={height} stroke={R.margin} strokeWidth={4} opacity={0.55} />
      </svg>
      <div style={{position: 'absolute', top: 110, left: 70, right: 70, display: 'flex', alignItems: 'center', gap: 24}}>
        <Logo size={92} />
        <div style={{fontFamily: DISPLAY, fontWeight: 800, fontSize: 50, color: R.ink, letterSpacing: -1}}>{handle}</div>
        <div style={{marginLeft: 'auto', fontFamily: HAND, fontWeight: 700, fontSize: 46, color: R.margin, transform: 'rotate(-4deg)'}}>faz a conta ↓</div>
      </div>
      <div style={{position: 'absolute', top: 240, left: 70, right: 70, display: 'flex', gap: 8}}>
        {seqs.map(({from, len}, i) => {
          const fill = Math.max(0, Math.min(1, (frame - from) / len));
          return (
            <div key={i} style={{flex: 1, height: 14, borderRadius: 7, border: `3px solid ${R.ink}`, background: R.card, overflow: 'hidden'}}>
              <div style={{height: '100%', width: `${fill * 100}%`, background: R.ink}} />
            </div>
          );
        })}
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

export const Avatar: React.FC = () => (
  <AbsoluteFill style={{background: R.sun, alignItems: 'center', justifyContent: 'center'}}>
    <Logo size={760} />
  </AbsoluteFill>
);
