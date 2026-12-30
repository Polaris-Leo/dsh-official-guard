import { protectAccount } from './account.js'
import { assertAllowed, guardDispatchers, hostDispatchers } from './transport.js'

export const name = 'polaris-official-guard'

export function apply(ctx) {
  ctx.effect(() => guardDispatchers(hostDispatchers()), 'DeepSeek official endpoints')
  ctx.inject(['deepseekAccount'], scope => {
    scope.effect(() => protectAccount(scope.deepseekAccount), 'DeepSeek local account only')
  })
  ctx.on('llm-pi-ai/request-headers', (request, _headers, next) => {
    assertAllowed(request.baseURL)
    return next()
  })
}
