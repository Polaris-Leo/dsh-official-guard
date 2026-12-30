// Isolate the Undici integration here. DSH installs its own proxy dispatcher.
// Keep its identity, proxy policy, connection pools and shutdown ownership.
const roots = ['deepseek.com', 'deepseeksvc.com']

export function isOfficial(origin) {
  let url
  try { url = new URL(origin) } catch { return false }
  const host = url.hostname.toLowerCase().replace(/\.+$/, '')
  return roots.some(root => host === root || host.endsWith('.' + root))
}

export function assertAllowed(origin) {
  if (isOfficial(origin)) {
    throw Object.assign(new Error('DeepSeek 官方连接已被 dsh-official-guard 禁用。'), {
      code: 'DSH_OFFICIAL_BLOCKED',
    })
  }
}

export function hostDispatchers() {
  // Initialize Node's lazy Web APIs without sending a request.
  new Headers()
  return [1, 2].map(version => globalThis[Symbol.for('undici.globalDispatcher.' + version)])
    .filter(value => value != null)
}

const active = new WeakMap()

function acquire(client) {
  const current = active.get(client)
  if (current && client.dispatch === current.wrapper) {
    current.users++
    return current
  }
  const original = client.dispatch
  const own = Object.getOwnPropertyDescriptor(client, 'dispatch')
  if (typeof original !== 'function' || (own ? !own.writable : !Object.isExtensible(client))) {
    throw new Error('dsh-official-guard 无法接入当前网络调度器')
  }

  const state = {
    users: 1,
    wrapper(options, ...rest) {
      if (state.users > 0) assertAllowed(options?.origin)
      return Reflect.apply(original, this, [options, ...rest])
    },
    release() {
      if (--state.users) return
      if (active.get(client) === state) active.delete(client)
      if (client.dispatch !== state.wrapper) return
      if (own) Object.defineProperty(client, 'dispatch', own)
      else delete client.dispatch
    },
  }
  Object.defineProperty(client, 'dispatch', {
    ...(own ?? { configurable: true, writable: true }), value: state.wrapper,
  })
  active.set(client, state)
  return state
}

export function guardDispatchers(clients) {
  if (!clients.length) throw new Error('dsh-official-guard 未找到宿主网络调度器')
  const scopes = []
  const dispose = () => { while (scopes.length) scopes.pop().release() }
  try {
    for (const client of new Set(clients)) scopes.push(acquire(client))
    return dispose
  } catch (error) {
    dispose()
    throw error
  }
}
