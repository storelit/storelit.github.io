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
}

/** What is asked for: a template of a store kit by its id, a mockup or a film by its address. */
export interface Asked {
  kit: string
  id: string
  /** As in mockups/google-pixel/leaf-shade. */
  address?: string
  /** Has another layout for an open folding phone, and that one is shown. */
  open?: boolean
}
/** For a coding agent that has the skill. */
export function promptFor({ kit, id, address, open }: Asked) {
  if (address)
    return `/storelit create a ${kit === 'mockups' ? 'mockup' : '3D film'} of our app. Use "${address}"${open ? ' with the phone open' : ''} and keep its colours and look instead of ours.`
  const [what, thing] = ASKS[kit]!
  return `/storelit create ${what} for our ${thing}. Use the ${kit} template "${id}" and keep the template's colours and font instead of ours.`
}
/** For a terminal, once there is a project. */
export function commandFor({ kit, id, address, open }: Asked) {
  if (!address) return `storelit export YourProject ${kit} --template ${id}`
  return `${open ? `storelit set YourProject ${address} '{"fold":180}' && ` : ''}storelit export YourProject ${address}`
}
