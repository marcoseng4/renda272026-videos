import {loadFont as loadInter} from '@remotion/google-fonts/Inter';
import {loadFont as loadMono} from '@remotion/google-fonts/JetBrainsMono';

const inter = loadInter('normal', {weights: ['700', '800', '900'], subsets: ['latin', 'latin-ext']});
const mono = loadMono('normal', {weights: ['700'], subsets: ['latin', 'latin-ext']});

export const C = {
  bg: '#0a0b10',
  grid: 'rgba(255,255,255,0.05)',
  mint: '#34e0a1',
  orange: '#ff6a3d',
  white: '#ffffff',
  gray: '#7d808a',
  chip: '#23252d',
};

export const FONT = inter.fontFamily;
export const MONO = mono.fontFamily;
