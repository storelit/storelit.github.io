/** The page's own content first, then the show on top of it where the browser can draw it. */
import { fillFilms, fillRows, fillShelf } from './covers'
import { COMMANDS } from './site'
import { STYLES } from './styles'

const one = <T extends Element>(q: string) => document.querySelector<T>(q)!
for (const s of STYLES) {
  const li = document.createElement('li')
  li.textContent = s.name
  one('#styles').append(li)
}
fillShelf(one<HTMLElement>('#shelf'))
fillRows([...document.querySelectorAll<HTMLElement>('.row')])
fillFilms(one<HTMLElement>('#films'))
one('#copy').addEventListener('click', async (e) => {
  const button = e.currentTarget as HTMLButtonElement
  await navigator.clipboard.writeText(COMMANDS.join('\n'))
  button.textContent = 'Copied'
  setTimeout(() => {
    button.textContent = 'Copy'
  }, 1600)
})

/** Without 3D the page is read like any other: pictures of the sets, and all words under them. */
function plain(why: unknown) {
  console.info('The page is shown without 3D.', why)
  document.documentElement.classList.remove('js')
  const film = one<HTMLVideoElement>('#reel video')
  Object.assign(film, { controls: true, src: './films/hero-wide.mp4', poster: './films/hero-traced-wide.webp' })
}
const able = (() => {
  try {
    return Boolean(document.createElement('canvas').getContext('webgl2'))
  } catch {
    return false
  }
})()
if (able) import('./show').catch(plain)
else plain('no WebGL 2')
