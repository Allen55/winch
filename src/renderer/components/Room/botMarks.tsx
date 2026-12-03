// ─── Bot marks: the bots' default avatars ────────────────────────────────────
//
// Original geometric marks, MIT-licensed with the rest of this repository.
// One mark per bot identity colour: BOT_MARKS[i] wears BOT_IDENTITY_HUES[i]
// (BotAvatar.tsx) as its body colour. Each art takes the instance's own
// gradient id, so two of the same mark on one page never share an id. The
// motion lives in botMark.css, keyed on the `winch-mark-*` classes.

interface ArtProps {
  /** This instance's gradient id. */
  gid: string;
}

export interface BotMark {
  name: string;
  /** The body colour: the identity hue of this slot. */
  body: string;
  Art: (props: ArtProps) => React.ReactElement;
}

/** Lighten / darken a #rrggbb colour toward white / black by `amount` (0–1). */
function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const target = amount >= 0 ? 255 : 0;
  const t = Math.abs(amount);
  const ch = (v: number) => Math.round(v + (target - v) * t);
  const r = ch((n >> 16) & 255);
  const g = ch((n >> 8) & 255);
  const b = ch(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/** The shared frame: a gradient from the body colour, a shape, a small bright
 *  core that carries the "alive" motion. */
function frame(body: string, shape: (fill: string) => React.ReactElement) {
  return function Art({ gid }: ArtProps): React.ReactElement {
    const fill = `url(#${gid})`;
    return (
      <>
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0.8" y2="1">
            <stop offset="0%" stopColor={shade(body, 0.28)} />
            <stop offset="55%" stopColor={body} />
            <stop offset="100%" stopColor={shade(body, -0.28)} />
          </linearGradient>
        </defs>
        <g className="winch-mark-body">
          {shape(fill)}
          <circle className="winch-mark-sig" cx="12" cy="12" r="2.1" fill="#fff" opacity=".88" />
        </g>
      </>
    );
  };
}

const DiscArt = frame('#3d6ff5', (f) => <circle cx="12" cy="12" r="9.4" fill={f} />);
const TileArt = frame('#5b5bd6', (f) => <rect x="3" y="3" width="18" height="18" rx="5" fill={f} />);
const DiamondArt = frame('#7c4ddb', (f) => <path d="M12 2.2 21.8 12 12 21.8 2.2 12Z" fill={f} />);
const HexArt = frame('#9d3fd1', (f) => <path d="M12 2.4 20.3 7.2v9.6L12 21.6 3.7 16.8V7.2Z" fill={f} />);
const PillArt = frame('#c0359f', (f) => <rect x="2.2" y="6.2" width="19.6" height="11.6" rx="5.8" fill={f} />);
const ShieldArt = frame('#0b8fb0', (f) => <path d="M12 2.6 20 5.6v6.2c0 4.4-3.2 7.8-8 9.6-4.8-1.8-8-5.2-8-9.6V5.6Z" fill={f} />);
const CrossArt = frame('#2a8fd8', (f) => <path d="M9 2.8h6v6.2h6.2v6H15v6.2H9V15H2.8V9H9Z" fill={f} />);
const WedgeArt = frame('#5a6b8c', (f) => <path d="M12 3 21.2 19.6H2.8Z" fill={f} strokeLinejoin="round" stroke={f} strokeWidth="2.4" />);

/** The marks, in BOT_IDENTITY_HUES order. */
export const BOT_MARKS: readonly BotMark[] = [
  { name: 'Disc', body: '#3d6ff5', Art: DiscArt },
  { name: 'Tile', body: '#5b5bd6', Art: TileArt },
  { name: 'Diamond', body: '#7c4ddb', Art: DiamondArt },
  { name: 'Hex', body: '#9d3fd1', Art: HexArt },
  { name: 'Pill', body: '#c0359f', Art: PillArt },
  { name: 'Shield', body: '#0b8fb0', Art: ShieldArt },
  { name: 'Cross', body: '#2a8fd8', Art: CrossArt },
  { name: 'Wedge', body: '#5a6b8c', Art: WedgeArt },
];
