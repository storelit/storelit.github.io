/**
 * Colours of the set for each style: those of the style's own theme in the app, as pigments in plaster, and
 * which words can be read on it.
 */
export const STYLES = [
  { id: 'dunes', name: 'Dunes', ground: '#a8481f', word: '#f3ddc3', frame: '#34190f', ink: 'light' },
  { id: 'loops', name: 'Loops', ground: '#5a3cb0', word: '#e9deff', frame: '#231243', ink: 'light' },
  { id: 'after-dark', name: 'After Dark', ground: '#241a4a', word: '#e0607f', frame: '#17112e', ink: 'light' },
  { id: 'cutout', name: 'Cutout', ground: '#2f5c47', word: '#efe3cf', frame: '#25362b', ink: 'light' },
] as const
