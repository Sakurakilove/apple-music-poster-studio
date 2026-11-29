import type { AspectRatioMeta, SongPreset, TemplateMeta } from '../types';

export const TEMPLATES: TemplateMeta[] = [
  {
    id: 'apple-glass',
    name: '流体玻璃',
    subtitle: 'Apple Music 正在播放与歌词',
    accentPreview: 'linear-gradient(135deg, #FA2D48 0%, #7C3AED 55%, #1D4ED8 100%)',
  },
  {
    id: 'swiss-editorial',
    name: '瑞士网格',
    subtitle: '国际主义网格与色卡排版',
    accentPreview: 'linear-gradient(135deg, #F3F2EE 0%, #D6D3CB 50%, #18181B 100%)',
  },
  {
    id: 'vinyl-sleeve',
    name: '黑胶封套',
    subtitle: '实体唱片滑出与中心唱标',
    accentPreview: 'linear-gradient(135deg, #1E1B18 0%, #3F2E22 50%, #D97706 100%)',
  },
  {
    id: 'lyric-kinetic',
    name: '大字歌词',
    subtitle: '超大排版歌词与底部音乐胶囊',
    accentPreview: 'linear-gradient(135deg, #0F172A 0%, #E11D48 60%, #FB7185 100%)',
  },
  {
    id: 'gallery-print',
    name: '美术馆画框',
    subtitle: '极简留白展签与五色色卡',
    accentPreview: 'linear-gradient(135deg, #FAFAF9 0%, #E7E5E4 65%, #44403C 100%)',
  },
  {
    id: 'soundwave-ticket',
    name: '音轨票根',
    subtitle: '齿孔纪念票券与音波波形',
    accentPreview: 'linear-gradient(135deg, #111827 0%, #0EA5E9 55%, #38BDF8 100%)',
  },
];

export const ASPECT_RATIOS: AspectRatioMeta[] = [
  { id: '3:4', label: '3:4', width: 1200, height: 1600, usage: '平面海报' },
  { id: '9:16', label: '9:16', width: 1080, height: 1920, usage: '手机壁纸' },
  { id: '1:1', label: '1:1', width: 1440, height: 1440, usage: '方形卡片' },
  { id: '4:3', label: '4:3', width: 1600, height: 1200, usage: '横版展陈' },
];

function makeArtCoverSvg(
  c1: string,
  c2: string,
  c3: string,
  accent: string,
  monogram: string,
  motif: 'eclipse' | 'waves' | 'prism' | 'horizon'
): string {
  let shapes = '';
  if (motif === 'eclipse') {
    shapes = `
      <circle cx="520" cy="440" r="280" fill="${c3}" opacity="0.88"/>
      <circle cx="460" cy="420" r="245" fill="${c1}"/>
      <circle cx="720" cy="760" r="210" fill="${accent}" opacity="0.42" filter="url(#blur)"/>
    `;
  } else if (motif === 'waves') {
    shapes = `
      <path d="M0 540 C260 400, 520 680, 1000 480 L1000 1000 L0 1000 Z" fill="${c3}" opacity="0.72"/>
      <path d="M0 680 C300 580, 620 820, 1000 640 L1000 1000 L0 1000 Z" fill="${accent}" opacity="0.58"/>
      <circle cx="740" cy="270" r="140" fill="#FFFFFF" opacity="0.16"/>
    `;
  } else if (motif === 'prism') {
    shapes = `
      <polygon points="500,150 860,820 140,820" fill="${c3}" opacity="0.78"/>
      <polygon points="500,150 860,820 500,660" fill="${accent}" opacity="0.65"/>
      <circle cx="500" cy="540" r="150" fill="#FFFFFF" opacity="0.12" filter="url(#blur)"/>
    `;
  } else {
    shapes = `
      <rect x="0" y="560" width="1000" height="440" fill="${c3}" opacity="0.85"/>
      <circle cx="500" cy="560" r="220" fill="${accent}" opacity="0.92"/>
      <rect x="0" y="560" width="1000" height="440" fill="url(#reflect)" opacity="0.68"/>
    `;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000" viewBox="0 0 1000 1000">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${c1}"/>
        <stop offset="55%" stop-color="${c2}"/>
        <stop offset="100%" stop-color="${c3}"/>
      </linearGradient>
      <linearGradient id="reflect" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${accent}" stop-opacity="0.5"/>
        <stop offset="100%" stop-color="${c1}" stop-opacity="0.95"/>
      </linearGradient>
      <filter id="blur"><feGaussianBlur stdDeviation="60"/></filter>
    </defs>
    <rect width="1000" height="1000" fill="url(#bg)"/>
    ${shapes}
    <text x="68" y="930" fill="#FFFFFF" fill-opacity="0.32" font-family="Inter, sans-serif" font-size="42" font-weight="700" letter-spacing="6">${monogram}</text>
  </svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const SONG_PRESETS: SongPreset[] = [
  {
    id: 'midnight-city',
    song: {
      title: '晴天',
      artist: '周杰伦',
      album: '叶惠美',
      year: '2003',
      genre: 'Mandopop',
      durationSec: 269,
      progressRatio: 0.44,
      coverUrl: makeArtCoverSvg('#1A233A', '#3B5998', '#E09F5A', '#F4C078', 'YEH HUI-MEI', 'horizon'),
      trackNumber: '03',
    },
    lyrics: [
      '故事的小黄花',
      '从出生那年就飘着',
      '童年的荡秋千',
      '随记忆一直晃到现在',
      '刮风这天 我试过握着你手',
      '但偏偏 雨渐渐 大到我看你不见',
      '还要多久 我才能在你身边',
      '等到放晴的那天 也许我会比较好一点',
    ],
    focusedLines: [4, 5, 6],
    palette: ['#E09F5A', '#3B5998', '#1A233A', '#F4C078', '#0E1525'],
    recommendedTemplate: 'apple-glass',
  },
  {
    id: 'blinding-lights',
    song: {
      title: 'Blinding Lights',
      artist: 'The Weeknd',
      album: 'After Hours',
      year: '2020',
      genre: 'Synth-Pop',
      durationSec: 200,
      progressRatio: 0.58,
      coverUrl: makeArtCoverSvg('#14080C', '#6E0D25', '#D91E36', '#FF6B4A', 'AFTER HOURS', 'eclipse'),
      trackNumber: '09',
    },
    lyrics: [
      'I been tryna call',
      'I been on my own for long enough',
      'Maybe you can show me how to love, maybe',
      'I said, ooh, I am blinded by the lights',
      'No, I cannot sleep until I feel your touch',
      'I said, ooh, I am drowning in the night',
      'Oh, when I am like this, you are the one I trust',
    ],
    focusedLines: [3, 4, 5],
    palette: ['#D91E36', '#6E0D25', '#FF6B4A', '#14080C', '#FDE2E4'],
    recommendedTemplate: 'lyric-kinetic',
  },
  {
    id: 'first-love',
    song: {
      title: 'First Love',
      artist: '宇多田ヒカル',
      album: 'First Love',
      year: '1999',
      genre: 'J-Pop',
      durationSec: 258,
      progressRatio: 0.36,
      coverUrl: makeArtCoverSvg('#1B2228', '#3F5463', '#8CA6B8', '#D8E4EC', 'FIRST LOVE', 'waves'),
      trackNumber: '05',
    },
    lyrics: [
      '最後のキスは タバコのflavorがした',
      'ニガくてせつない香り',
      '明日の今頃には あなたはどこにいるんだろう',
      '誰を想ってるんだろう',
      'You are always gonna be my love',
      'いつか誰かとまた恋に落ちても',
      'I will remember to love, you taught me how',
    ],
    focusedLines: [4, 5, 6],
    palette: ['#8CA6B8', '#3F5463', '#D8E4EC', '#1B2228', '#0D1318'],
    recommendedTemplate: 'gallery-print',
  },
  {
    id: 'night-train',
    song: {
      title: '山海',
      artist: '草东没有派对',
      album: '丑奴儿',
      year: '2016',
      genre: 'Indie Rock',
      durationSec: 251,
      progressRatio: 0.62,
      coverUrl: makeArtCoverSvg('#121316', '#2D3436', '#636E72', '#C4A484', 'THE SERVILE', 'prism'),
      trackNumber: '04',
    },
    lyrics: [
      '我看着天真的我自己',
      '出现在没有我的故事里',
      '等待着我的回应',
      '他明白 他明白 我给不起',
      '于是转身向山里走去',
      '他明白 他明白 我给不起',
      '于是转身向大海走去',
    ],
    focusedLines: [3, 4, 5, 6],
    palette: ['#C4A484', '#636E72', '#2D3436', '#121316', '#E5DDD3'],
    recommendedTemplate: 'swiss-editorial',
  },
];
