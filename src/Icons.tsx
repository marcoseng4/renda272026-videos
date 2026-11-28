import React from 'react';
import {C} from './theme';

// Ícones planos, brancos com acento menta/laranja (estilo do perfil).
export type IconColors = {main?: string; accent?: string; neg?: string; ink?: string};
export const Icon: React.FC<{name: string; size?: number} & IconColors> = ({name, size = 150, main = C.white, accent = C.mint, neg = C.orange, ink = '#0a0b10'}) => {
  const s = size;
  const W = main;
  const props = {width: s, height: s, viewBox: '0 0 100 100'};
  switch (name) {
    case 'marmita':
      return (
        <svg {...props}>
          <rect x="10" y="40" width="80" height="44" rx="8" fill={W} />
          <rect x="6" y="28" width="88" height="16" rx="6" fill={accent} />
          <rect x="20" y="52" width="60" height="6" rx="3" fill={ink} opacity="0.25" />
          <rect x="20" y="64" width="40" height="6" rx="3" fill={ink} opacity="0.25" />
        </svg>
      );
    case 'moeda':
      return (
        <svg {...props}>
          <circle cx="50" cy="50" r="40" fill={accent} />
          <text x="50" y="66" textAnchor="middle" fontSize="48" fontWeight="900" fill={ink} fontFamily="sans-serif">$</text>
        </svg>
      );
    case 'calendario':
      return (
        <svg {...props}>
          <rect x="10" y="18" width="80" height="72" rx="8" fill={W} />
          <rect x="10" y="18" width="80" height="22" rx="8" fill={accent} />
          <rect x="26" y="8" width="8" height="18" rx="4" fill={W} />
          <rect x="66" y="8" width="8" height="18" rx="4" fill={W} />
          {[0, 1, 2].flatMap((r) =>
            [0, 1, 2, 3].map((c) => (
              <rect key={`${r}${c}`} x={20 + c * 17} y={50 + r * 13} width="10" height="8" rx="2" fill={ink} opacity="0.3" />
            ))
          )}
        </svg>
      );
    case 'chat':
      return (
        <svg {...props}>
          <path d="M14 18h72a8 8 0 0 1 8 8v40a8 8 0 0 1-8 8H48L28 92V74H14a8 8 0 0 1-8-8V26a8 8 0 0 1 8-8z" fill={accent} />
          <rect x="22" y="34" width="56" height="7" rx="3.5" fill={ink} opacity="0.35" />
          <rect x="22" y="50" width="36" height="7" rx="3.5" fill={ink} opacity="0.35" />
        </svg>
      );
    case 'casa':
      return (
        <svg {...props}>
          <path d="M50 8L6 46h12v42h64V46h12z" fill={accent} />
          <rect x="40" y="58" width="20" height="30" fill={ink} />
        </svg>
      );
    case 'pessoa':
      return (
        <svg {...props}>
          <circle cx="50" cy="28" r="18" fill={W} />
          <path d="M16 90c0-22 14-36 34-36s34 14 34 36z" fill={W} />
        </svg>
      );
    case 'carro':
      return (
        <svg {...props}>
          <path d="M10 60l10-24a8 8 0 0 1 7-5h46a8 8 0 0 1 7 5l10 24v18H10z" fill={W} />
          <rect x="10" y="62" width="80" height="8" fill={accent} />
          <circle cx="28" cy="80" r="9" fill={ink} stroke={W} strokeWidth="4" />
          <circle cx="72" cy="80" r="9" fill={ink} stroke={W} strokeWidth="4" />
        </svg>
      );
    case 'check':
      return (
        <svg {...props}>
          <path d="M18 52l22 22 42-48" fill="none" stroke={accent} strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'x':
      return (
        <svg {...props}>
          <path d="M22 22l56 56M78 22L22 78" fill="none" stroke={neg} strokeWidth="14" strokeLinecap="round" />
        </svg>
      );
    case 'doce':
      return (
        <svg {...props}>
          <circle cx="50" cy="56" r="32" fill="#7a4a2e" />
          {[[34, 44], [52, 36], [66, 52], [42, 64], [60, 70], [30, 58]].map(([x, y], i) => (
            <rect key={i} x={x} y={y} width="10" height="4" rx="2" fill={i % 2 ? accent : W} transform={`rotate(${i * 40} ${x} ${y})`} />
          ))}
          <path d="M30 28h40l-6 12H36z" fill={accent} />
        </svg>
      );
    case 'caneca':
      return (
        <svg {...props}>
          <rect x="14" y="26" width="52" height="58" rx="8" fill={W} />
          <path d="M66 38h10a12 12 0 0 1 0 28H66" fill="none" stroke={W} strokeWidth="9" />
          <rect x="14" y="44" width="52" height="16" fill={accent} />
        </svg>
      );
    case 'pata':
      return (
        <svg {...props}>
          <ellipse cx="50" cy="66" rx="22" ry="18" fill={W} />
          <ellipse cx="22" cy="44" rx="9" ry="12" fill={accent} />
          <ellipse cx="40" cy="28" rx="9" ry="12" fill={accent} />
          <ellipse cx="60" cy="28" rx="9" ry="12" fill={accent} />
          <ellipse cx="78" cy="44" rx="9" ry="12" fill={accent} />
        </svg>
      );
    case 'camisa':
      return (
        <svg {...props}>
          <path d="M34 12L8 28l12 20 10-6v46h40V42l10 6 12-20-26-16c-2 8-8 12-16 12s-14-4-16-12z" fill={W} />
          <path d="M34 12c2 8 8 12 16 12s14-4 16-12" fill="none" stroke={accent} strokeWidth="6" />
        </svg>
      );
    case 'celular':
      return (
        <svg {...props}>
          <rect x="26" y="6" width="48" height="88" rx="9" fill={W} />
          <rect x="32" y="16" width="36" height="62" rx="3" fill={ink} />
          <path d="M40 40l8 8 14-16" fill="none" stroke={accent} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="42" y="84" width="16" height="4" rx="2" fill={ink} opacity="0.4" />
        </svg>
      );
    case 'livro':
      return (
        <svg {...props}>
          <path d="M8 20h38v66H8z" fill={accent} />
          <path d="M54 20h38v66H54z" fill={W} />
          <path d="M46 20h8v66h-8z" fill={ink} opacity="0.35" />
        </svg>
      );
    case 'pacote':
      return (
        <svg {...props}>
          <path d="M16 20h68l6 64H10z" fill={W} />
          <rect x="16" y="20" width="68" height="14" fill={accent} />
          <circle cx="50" cy="60" r="12" fill={accent} />
        </svg>
      );
    case 'balao':
      return (
        <svg {...props}>
          <ellipse cx="50" cy="40" rx="28" ry="32" fill={accent} />
          <path d="M46 70h8l-4 8z" fill={accent} />
          <path d="M50 78c-6 8 6 10 0 18" fill="none" stroke={W} strokeWidth="4" strokeLinecap="round" />
          <ellipse cx="40" cy="28" rx="6" ry="10" fill={W} opacity="0.35" />
        </svg>
      );
    default:
      return null;
  }
};
