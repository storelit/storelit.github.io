/** What to type to get exactly one template or film. An agent would otherwise choose one itself and recolour it. */
const ASKS: Record<string, [what: string, thing: string]> = {
  'play-store': ['Play Store images', 'app'],
  'app-store': ['App Store images', 'app'],
  'chrome-web-store': ['Chrome Web Store images', 'extension'],
  'firefox-addons': ['Firefox Add-ons images', 'extension'],
  'edge-addons': ['Edge Add-ons images', 'extension'],
  'mac-app-store': ['Mac App Store images', 'app'],
  'microsoft-store': ['Microsoft Store images', 'app'],
  'snap-store': ['Snap Store images', 'app'],
  'product-hunt': ['a Product Hunt gallery', 'product'],
  gumroad: ['Gumroad covers', 'product'],
  'link-previews': ['link previews', 'product'],
  mockups: ['device mockups', 'app'],
}

/** For a coding agent that has the skill. */
export function promptFor(kit: string, id: string) {
  if (kit === 'cinematics') return `/storelit create a 3D film of our app. Use the film "${id}" and keep the film's colours and look instead of ours.`
  const [what, thing] = ASKS[kit]!
  return `/storelit create ${what} for our ${thing}. Use the ${kit} template "${id}" and keep the template's colours and font instead of ours.`
}
/** For a terminal, once there is a project. */
export const commandFor = (kit: string, id: string) =>
  `storelit export YourProject ${kit} --${kit === 'cinematics' ? 'film' : 'template'} ${id}`
