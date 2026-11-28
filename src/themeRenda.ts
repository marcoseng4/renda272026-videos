import {loadFont as loadBricolage} from '@remotion/google-fonts/BricolageGrotesque';
import {loadFont as loadCaveat} from '@remotion/google-fonts/Caveat';

const bric = loadBricolage('normal', {weights: ['600', '800'], subsets: ['latin', 'latin-ext']});
const caveat = loadCaveat('normal', {weights: ['700'], subsets: ['latin', 'latin-ext']});

// Identidade @renda272026: "caderno de contas" — papel creme, tinta, marca-texto amarelo, adesivos com sombra dura.
export const R = {
  paper: '#FBF1DC',
  line: 'rgba(20,18,26,0.075)',
  margin: '#F0634A',
  ink: '#16131C',
  muted: '#A79F8C',
  sun: '#FFC62E', // marca-texto / destaque
  money: '#12A06B', // ganho
  tomato: '#F0502F', // custo / erro
  card: '#FFFDF7',
};

export const DISPLAY = bric.fontFamily;
export const HAND = caveat.fontFamily;
