import { netlifyHandler } from '../../server/netlify'

export default netlifyHandler('analyze')

export const config = {
  path: '/api/analyze',
}
