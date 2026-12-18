import { register } from 'node:module'

register('./extension-hook.mjs', import.meta.url)
