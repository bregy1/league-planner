import type { Api } from '../core/types'

declare global {
  interface Window {
    api: Api
  }
}
