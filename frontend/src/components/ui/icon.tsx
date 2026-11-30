import Svg, { Circle, Path, Rect } from 'react-native-svg';

/**
 * Icônes au trait du white paper (annexe A) : viewBox 24, extrémités et jointures arrondies.
 * Jamais d'emoji dans l'interface.
 */
export type IconName =
  | 'map' | 'layers' | 'printer' | 'download' | 'settings' | 'search' | 'locate' | 'close' | 'back'
  | 'plus' | 'check' | 'pin' | 'frame' | 'ruler' | 'trash';

interface Props { name: IconName; size?: number; color: string; strokeWidth?: number }

export function Icon({ name, size = 22, color, strokeWidth = 2 }: Props) {
  const s = { stroke: color, strokeWidth, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  return (
    // Décoratif : le libellé accessible est porté par le bouton parent
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'map' && (<><Path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z" {...s} /><Path d="M9 3v15M15 6v15" {...s} /></>)}
      {name === 'layers' && (<><Path d="M12 3l9 5-9 5-9-5 9-5z" {...s} /><Path d="M3 13l9 5 9-5" {...s} /></>)}
      {name === 'printer' && (<><Path d="M6 9V3h12v6" {...s} /><Rect x={3} y={9} width={18} height={8} rx={1} {...s} /><Path d="M7 14h10v7H7z" {...s} /></>)}
      {name === 'download' && <Path d="M12 4v11M7 10l5 5 5-5M4 20h16" {...s} />}
      {name === 'settings' && (<><Circle cx={12} cy={12} r={3} {...s} /><Path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1" {...s} /></>)}
      {name === 'search' && (<><Circle cx={11} cy={11} r={7} {...s} /><Path d="M20 20l-4-4" {...s} /></>)}
      {name === 'locate' && (<><Circle cx={12} cy={12} r={6} {...s} /><Path d="M12 2v4M12 18v4M2 12h4M18 12h4" {...s} /></>)}
      {name === 'close' && <Path d="M6 6l12 12M18 6L6 18" {...s} />}
      {name === 'back' && <Path d="M15 5l-7 7 7 7" {...s} />}
      {name === 'plus' && <Path d="M12 5v14M5 12h14" {...s} />}
      {name === 'check' && <Path d="M5 12l5 5 9-10" {...s} />}
      {name === 'pin' && (<><Path d="M12 21s-6-5.6-6-10.5a6 6 0 0 1 12 0C18 15.4 12 21 12 21z" {...s} /><Circle cx={12} cy={10.5} r={2.2} {...s} /></>)}
      {name === 'frame' && <Path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" {...s} />}
      {name === 'ruler' && (<><Rect x={2} y={8} width={20} height={8} rx={1} transform="rotate(-35 12 12)" {...s} /><Path d="M8.5 9.5l1.5 2M11.5 7.5l1 1.6M14.5 5.5l1.5 2" {...s} /></>)}
      {name === 'trash' && <Path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" {...s} />}
    </Svg>
  );
}

/** Flèche nord bicolore (viewBox 18 × 24, pleine) : nord ambre, sud atténué. */
export function NorthArrow({ north, south, rotate = 0 }: { north: string; south: string; rotate?: number }) {
  return (
    <Svg width={18} height={22} viewBox="0 0 18 24" style={{ transform: [{ rotate: `${rotate}deg` }] }}>
      <Path d="M9 1l5 11H4z" fill={north} />
      <Path d="M9 23l5-11H4z" fill={south} />
    </Svg>
  );
}
