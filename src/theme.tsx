import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import type { Art } from './character/art';
import { fieldFor } from './core/palette';
import type { Field, KitId, Scheme, Status, Words } from './core/types';
import { feel } from './parts/feel';

/** Everything you can change. Set it once for the app, for a section, or on a single card. */
export type Styling = {
  /** `auto` follows the phone. */
  scheme?: Scheme | 'auto';
  /** Your loaded fonts. Leave out to use the phone's own. */
  fonts?: { regular: string; bold: string };
  /** Corner radius of a full card. Rows, chips and buttons follow in proportion. */
  radius?: number;
  /** Your own wording, or a translation. */
  words?: Words;
};
export type KitStyling = {
  /** One `field` colour is enough: the rest is worked out from it and stays readable. */
  colors?: Partial<Field>;
  /** Your own character, on a 100 x 100 grid with its feet at y = 92. */
  art?: Art;
};
export type Theme = Styling & { haptics?: boolean; kits?: Partial<Record<KitId, KitStyling>> };

const ThemeContext = createContext<Theme>({});

/** Optional. Themes nest, and the closest one wins. */
export function TracklingsTheme({ children, scheme, fonts, radius, words, haptics, kits }: Theme & { children: ReactNode }) {
  const above = useContext(ThemeContext);
  const value = useMemo<Theme>(() => ({
    scheme: scheme ?? above.scheme, fonts: fonts ?? above.fonts, radius: radius ?? above.radius, words: words ?? above.words,
    haptics: haptics ?? above.haptics, kits: kits ? { ...above.kits, ...kits } : above.kits,
  }), [above, scheme, fonts, radius, words, haptics, kits]);
  // The phone has one motor, so this one is app-wide.
  useEffect(() => {
    if (haptics == null) return;
    feel.on = haptics;
    return () => { feel.on = true; };
  }, [haptics]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** A card's own props, then the theme, then the defaults. */
export function useStyling(kit: KitId, own: Styling & KitStyling) {
  const theme = useContext(ThemeContext);
  const phone = useColorScheme();
  const asked = own.scheme ?? theme.scheme ?? 'light';
  const scheme: Scheme = asked === 'auto' ? (phone === 'dark' ? 'dark' : 'light') : asked;
  return {
    scheme, fonts: own.fonts ?? theme.fonts, radius: own.radius ?? theme.radius ?? 34, words: own.words ?? theme.words,
    colors: own.colors ?? theme.kits?.[kit]?.colors, art: own.art ?? theme.kits?.[kit]?.art,
  };
}
export function useField(kit: KitId, status: Status, colors: Partial<Field> | undefined, scheme: Scheme): Field {
  return useMemo(() => fieldFor(kit, status, { colors, scheme }), [kit, status, colors, scheme]);
}
