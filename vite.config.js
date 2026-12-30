import path from 'node:path'
import { fileURLToPath } from 'node:url'
import clientConfig from './client/vite.config.js'

const here = path.dirname(fileURLToPath(import.meta.url))

export default {
  ...clientConfig,
  root: path.join(here, 'client'),
  publicDir: path.join(here, 'client/public'),
  build: {
    ...(clientConfig.build || {}),
    outDir: path.join(here, 'client/dist'),
    emptyOutDir: true,
  },
}
