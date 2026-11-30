// Soft, rounded "3D" academic objects in inline SVG: gradients for form,
// a highlight edge, and a blurred contact shadow. Decorative only.
import { useId } from 'react';

const BOOK = {
  green: ['#3E6656', '#203C34', '#132A22'],
  sage: ['#D3DFCF', '#A8BBA5', '#869E84'],
  gold: ['#E6D2AB', '#C5A572', '#9E7F4C'],
};

function Defs({ id }) {
  return (
    <defs>
      <filter id={`${id}-blur`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5" /></filter>
      <filter id={`${id}-soft`} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.6" /></filter>
      {Object.entries(BOOK).map(([k, [hi, mid, lo]]) => (
        <linearGradient key={k} id={`${id}-${k}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={hi} />
          <stop offset="0.55" stopColor={mid} />
          <stop offset="1" stopColor={lo} />
        </linearGradient>
      ))}
      <linearGradient id={`${id}-paper`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#FFFFFF" />
        <stop offset="1" stopColor="#E9E6DA" />
      </linearGradient>
      <linearGradient id={`${id}-tile`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#FFFFFF" />
        <stop offset="1" stopColor="#ECEAE0" />
      </linearGradient>
      <radialGradient id={`${id}-sheen`} cx="0.3" cy="0.2" r="0.8">
        <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
        <stop offset="1" stopColor="#fff" stopOpacity="0" />
      </radialGradient>
    </defs>
  );
}

function Shadow({ id, cx, cy, rx, ry = 6, o = 0.22 }) {
  return <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="#0B1712" opacity={o} filter={`url(#${id}-blur)`} />;
}

// A closed book seen from the front-side: rounded cover + visible page block.
function Book({ id, x, y, w, h = 16, tone }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={5} fill={`url(#${id}-${tone})`} />
      <rect x={x + 7} y={y + 3} width={w - 9} height={h - 6} rx={2.5} fill={`url(#${id}-paper)`} />
      <path d={`M${x + 10} ${y + h / 2 - 1.5} H${x + w - 4} M${x + 10} ${y + h / 2 + 1.5} H${x + w - 4}`} stroke="#D6D1C2" strokeWidth="0.7" />
      <rect x={x + 2} y={y + 1.2} width={w * 0.5} height={1.6} rx={0.8} fill="#fff" opacity="0.3" />
    </g>
  );
}

function Tile({ id, x, y, label, rotate = 0 }) {
  return (
    <g transform={`rotate(${rotate} ${x + 22} ${y + 15})`}>
      <rect x={x + 2} y={y + 6} width={44} height={30} rx={9} fill="#0B1712" opacity="0.18" filter={`url(#${id}-soft)`} />
      <rect x={x} y={y} width={44} height={30} rx={9} fill={`url(#${id}-tile)`} stroke="#fff" strokeOpacity="0.9" />
      <rect x={x} y={y} width={44} height={30} rx={9} fill={`url(#${id}-sheen)`} />
      <text x={x + 22} y={y + 19.5} textAnchor="middle" fontSize="12" fontWeight="650" fill="#203C34" style={{ fontFamily: 'inherit', fontVariantNumeric: 'tabular-nums' }}>
        {label}
      </text>
    </g>
  );
}

function Cap({ id, x, y, s = 1 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M13 17 v9 c0 4.5 8 7.5 17 7.5 s17 -3 17 -7.5 v-9 z" fill={`url(#${id}-green)`} />
      <path d="M30 2 L59 13 Q60 13.5 59 14 L30 25 L1 14 Q0 13.5 1 13 Z" fill={`url(#${id}-green)`} />
      <path d="M30 2 L59 13 L30 10 L1 13 Z" fill="#fff" opacity="0.16" />
      <path d="M30 13.5 L49 18 V28" stroke="#C5A572" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <circle cx="49" cy="29.5" r="2.4" fill="#D8BC8A" />
    </g>
  );
}

function Bar({ id, x, y, h, tone }) {
  return (
    <g>
      <rect x={x} y={y} width={16} height={h} rx={5} fill={`url(#${id}-${tone})`} />
      <rect x={x + 2} y={y + 2} width={4} height={h - 6} rx={2} fill="#fff" opacity="0.18" />
    </g>
  );
}

export function HeroArt({ className }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 230 150" className={className} aria-hidden="true" focusable="false">
      <Defs id={id} />
      <Shadow id={id} cx={100} cy={136} rx={80} />
      <Book id={id} x={26} y={112} w={100} h={18} tone="green" />
      <Book id={id} x={36} y={95} w={84} h={17} tone="sage" />
      <Book id={id} x={30} y={79} w={90} h={16} tone="gold" />
      <Cap id={id} x={46} y={44} s={0.95} />
      <Shadow id={id} cx={182} cy={134} rx={34} ry={5} o={0.18} />
      <Bar id={id} x={150} y={106} h={26} tone="sage" />
      <Bar id={id} x={172} y={86} h={46} tone="gold" />
      <Bar id={id} x={194} y={62} h={70} tone="green" />
      <Tile id={id} x={128} y={22} label="1.25" rotate={-8} />
      <Tile id={id} x={176} y={8} label="1.50" rotate={7} />
    </svg>
  );
}

export function SuccessArt({ className }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 130 110" className={className} aria-hidden="true" focusable="false">
      <Defs id={id} />
      <Shadow id={id} cx={64} cy={98} rx={44} />
      <Book id={id} x={18} y={76} w={88} h={17} tone="green" />
      <Book id={id} x={26} y={60} w={74} h={16} tone="gold" />
      <g transform="translate(64 32)">
        <circle r="22" fill="#0B1712" opacity="0.18" filter={`url(#${id}-soft)`} cy="3" />
        <circle r="22" fill={`url(#${id}-tile)`} />
        <circle r="15" fill="#367A56" />
        <circle r="15" fill={`url(#${id}-sheen)`} />
        <path d="M-6.5 0 l4.5 4.5 l9 -10" stroke="#fff" strokeWidth="2.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

// Academic record folder with a grade sheet peeking out.
export function FolderArt({ className }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 120 96" className={className} aria-hidden="true" focusable="false">
      <Defs id={id} />
      <Shadow id={id} cx={60} cy={86} rx={42} ry={5} />
      <path d="M14 22 a6 6 0 0 1 6 -6 h22 l8 7 h50 a6 6 0 0 1 6 6 v48 a6 6 0 0 1 -6 6 H20 a6 6 0 0 1 -6 -6 Z" fill={`url(#${id}-green)`} />
      <rect x="24" y="10" width="62" height="50" rx="5" fill={`url(#${id}-paper)`} transform="rotate(-4 55 35)" />
      <g transform="rotate(-4 55 35)" stroke="#CFC9B8" strokeWidth="1.4" strokeLinecap="round">
        <path d="M32 22 H62 M32 30 H70 M32 38 H56" />
      </g>
      <path d="M12 36 a6 6 0 0 1 6 -6 h84 a6 6 0 0 1 6 6 l-4 40 a6 6 0 0 1 -6 6 H20 a6 6 0 0 1 -6 -6 Z" fill={`url(#${id}-sage)`} />
      <path d="M14 36 a4 4 0 0 1 4 -4 h84" stroke="#fff" strokeOpacity="0.5" strokeWidth="1.4" fill="none" />
      <Tile id={id} x={70} y={44} label="1.25" rotate={6} />
    </svg>
  );
}

// Calculator with a GWA readout.
export function CalcArt({ className }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 110 110" className={className} aria-hidden="true" focusable="false">
      <Defs id={id} />
      <Shadow id={id} cx={55} cy={100} rx={36} ry={5} />
      <rect x="22" y="8" width="66" height="88" rx="14" fill={`url(#${id}-green)`} />
      <rect x="24" y="10" width="62" height="3" rx="1.5" fill="#fff" opacity="0.18" />
      <rect x="31" y="18" width="48" height="20" rx="6" fill={`url(#${id}-tile)`} />
      <text x="73" y="32.5" textAnchor="end" fontSize="11" fontWeight="650" fill="#203C34" style={{ fontFamily: 'inherit' }}>1.50</text>
      {[0, 1, 2].map((r) => [0, 1, 2].map((c) => (
        <rect key={`${r}${c}`} x={31 + c * 17} y={46 + r * 15} width="13" height="10" rx="3.5"
          fill={r === 2 && c === 2 ? `url(#${id}-gold)` : `url(#${id}-sage)`} />
      )))}
    </svg>
  );
}
