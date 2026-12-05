import fontUrl from 'pace:icon-font';
import glyphs from '@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/MaterialIcons.json';

/**
 * Material Icons, from the same font the phone and desktop apps use (so every icon matches). Builds
 * ship a WOFF2 of only the icons Pace uses (see iconFont() in web/vite.config.ts). The font loads
 * once; until it has, icons keep their space but show nothing (no flash of boxes).
 */
const font = new FontFace('PaceIcons', `url(${fontUrl})`, { display: 'block' });
document.fonts.add(font);
void font.load().catch(() => {});

export type IconName = keyof typeof glyphs;

/** An icon. Decorative (hidden from screen readers) unless it has a [label]. */
export function Icon({ name, size = 24, label, className }: { name: IconName; size?: number; label?: string; className?: string }) {
  const code = glyphs[name] ?? glyphs.category;
  return (
    <span
      className={className ? `icon ${className}` : 'icon'}
      style={{ fontSize: size, width: size, height: size }}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      {String.fromCodePoint(code)}
    </span>
  );
}

/**
 * The icon for a model's `iconKey` (models stay UI-free; services send one of these keys). Same
 * table as src/ui/icons.tsx.
 */
const ICONS: Record<string, IconName> = {
  bank: 'account-balance',
  savings: 'savings',
  person: 'person-outline',
  card: 'credit-card',
  wallet: 'account-balance-wallet',
  food: 'restaurant',
  groceries: 'shopping-basket',
  shopping_bag: 'shopping-bag',
  store: 'storefront',
  coffee: 'coffee',
  car: 'directions-car',
  transit: 'directions-bus',
  work: 'work-outline',
  bills: 'receipt-long',
  subscriptions: 'sync',
  utilities: 'hexagon',
  payroll: 'credit-card',
  home: 'home',
  water: 'water-drop',
  internet: 'wifi',
  cloud: 'cloud-queue',
  play: 'play-circle-outline',
  fitness: 'fitness-center',
  shield: 'shield',
  laptop: 'laptop-mac',
  chart: 'bar-chart',
  add: 'add',
};

export const iconFor = (key: string): IconName => ICONS[key] ?? 'category';

/** A model's icon in a round tile (lists, cards). */
export function IconTile({ iconKey, highlight, size = 40 }: { iconKey: string; highlight?: boolean; size?: number }) {
  return (
    <span className={highlight ? 'icon-tile icon-tile--highlight' : 'icon-tile'} style={{ width: size, height: size }}>
      <Icon name={iconFor(iconKey)} size={Math.round(size * 0.5)} />
    </span>
  );
}
