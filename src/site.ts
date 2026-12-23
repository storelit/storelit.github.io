/** The name also stands in index.html, public/icon.svg, public/share.jpg and src/stage/terminal.ts. */
export const NAME = 'Storelit'
export const REPOSITORY = 'https://github.com/HarshalKudale/storelit'
const folder = REPOSITORY.split('/').pop()
export const COMMANDS = [`git clone ${REPOSITORY}`, `cd ${folder}`, 'pnpm install', 'pnpm start']
