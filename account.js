// Desktop calls account/getState and watches local state before showing its
// window. Keep those methods intact while denying new outbound operations.
function blocked() {
  throw Object.assign(new Error('DeepSeek 官方账号连接已禁用。'), { code: 'DSH_OFFICIAL_BLOCKED' })
}

const restrictions = {
  startSignIn: blocked,
  signOut: blocked,
  getProfile: blocked,
  getBalance: blocked,
  getNotifications: blocked,
  getNotificationContent: blocked,
  reportNotificationEvent: blocked,
  openChatHistoryExport: blocked,
  getPlatformSession: async () => null,
  resolveRequestCredential: async () => undefined,
}

const scopes = new WeakMap()

export function protectAccount(account) {
  let scope = scopes.get(account)
  if (!scope) {
    const undo = []
    const restore = () => { while (undo.length) undo.pop()() }
    try {
      for (const [key, deny] of Object.entries(restrictions)) {
        const own = Object.getOwnPropertyDescriptor(account, key)
        if (typeof account[key] !== 'function' || (own && !own.writable)) {
          throw new Error('dsh-official-guard 不支持该账号接口 ' + key)
        }
        Object.defineProperty(account, key, {
          ...(own ?? { configurable: true, writable: true }), value: deny,
        })
        undo.push(() => {
          if (Object.getOwnPropertyDescriptor(account, key)?.value !== deny) return
          if (own) Object.defineProperty(account, key, own)
          else delete account[key]
        })
      }
    } catch (error) {
      restore()
      throw error
    }
    scope = { users: 0, restore }
    scopes.set(account, scope)
  }
  scope.users++
  let released = false
  return () => {
    if (released) return
    released = true
    if (--scope.users) return
    scopes.delete(account)
    scope.restore()
  }
}
