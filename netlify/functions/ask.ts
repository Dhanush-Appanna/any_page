import { netlifyHandler } from '../../server/netlify'

export default netlifyHandler('ask')

export const config = {
  path: '/api/ask',
}
