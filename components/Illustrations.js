// Niente illustrazioni: icone lineari neutre, come negli stati vuoti di iOS.
import { Ico } from './Icons';

const glyph = (name) => function Glyph(props) {
  const G = Ico[name];
  return <G className="illu" strokeWidth={1.5} {...props} />;
};

export function GiftHero() {
  return <span className="app-icon" aria-hidden="true"><Ico.gift strokeWidth={1.6} /></span>;
}
export const CandyCane = glyph('gift');
export const Stocking = glyph('gift');
export const SnowGlobe = glyph('clock');
export const Gingerbread = glyph('gift');
export const ILLUSTRATIONS = { gift: GiftHero, cane: CandyCane, stocking: Stocking, globe: SnowGlobe, ginger: Gingerbread };
