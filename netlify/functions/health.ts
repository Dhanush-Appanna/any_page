import { netlifyHandler } from '../../server/netlify'

export default netlifyHandler('health')

export const config = {
  path: '/api/health',
}
