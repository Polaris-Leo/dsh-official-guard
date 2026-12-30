import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { protectAccount } from '../account.js'
import { apply } from '../index.js'
import { guardDispatchers, isOfficial } from '../transport.js'

test('disable built-in senders before activation, preserve non-DeepSeek services', () => {
  const patch = readFileSync(new URL('../cordis.patch.yml', import.meta.url), 'utf8')
  assert.match(patch, /- id: deepseek-account\n[^]+?disabled: !!js "ctx.get\('profileContext'\)\?\.name !== 'desktop'"/)
  const disabled = [...patch.matchAll(/^- id: ([\w-]+)\n  name: '@deepseek-ai\/dsh-[\w-]+'\n  disabled: true$/gm)].map(m => m[1])
  for (const id of ['deepseek-auth','llm-deepseek-account','llm-deepseek',
    'session-log-deepseek','plugin-package-inventory-deepseek','session-telemetry-otel',
    'desktop-product-telemetry','product-analytics','remote-config','web-search-deepseek','web-deepseek-api']) {
    assert.ok(disabled.includes(id), id)
  }
  for (const id of ['llm-pi-ai','cli-account','credentials','session-log-download','web-fetch-http','session-persistence-jsonl']) {
    assert.ok(!disabled.includes(id), id)
  }
})

test('match normalized destinations, never model labels, credentials or URL substrings', () => {
  for (const url of ['https://deepseek.com','https://API.DeepSeek.com.:8443/v1','https://x@platform.deepseek.com',
    'https://harness.deepseek.com','https://dsh-otel-collector.deepseeksvc.com/v1/logs',
    'https://api%2edeepseek.com','https://download.deepseek.com','https://api.deepseek.com。']) {
    assert.equal(isOfficial(new URL(url)), true, url)
  }
  for (const url of ['http://127.0.0.1/deepseek.com','https://notdeepseek.com','https://deepseek.com.example',
    'https://deepseek.com@third.example','https://third.example/?url=https://api.deepseek.com']) {
    assert.equal(isOfficial(url), false, url)
  }
})

test('block before dispatch, preserve return value, receiver, and concurrent scopes', () => {
  let calls = 0
  class Client {
    dispatch(options, handler) {
      assert.equal(this, client)
      assert.equal(handler, 'handler')
      calls++
      return false
    }
  }
  const client = new Client()
  const first = guardDispatchers([client, client])
  const second = guardDispatchers([client])
  const check = () => assert.throws(() => client.dispatch({origin: 'https://api.deepseek.com'}, 'handler'), {code:'DSH_OFFICIAL_BLOCKED'})
  check()
  assert.equal(client.dispatch({origin:'https://provider.example'}, 'handler'), false)
  first()
  first()
  check()
  assert.equal(calls, 1)
  second()
  assert.equal(Object.hasOwn(client, 'dispatch'), false)
})

test('restore descriptors and respect a later wrapper on unload', () => {
  const target = { dispatch() { return 12 } }
  const original = Object.getOwnPropertyDescriptor(target, 'dispatch')
  const stop = guardDispatchers([target])
  stop()
  assert.deepEqual(Object.getOwnPropertyDescriptor(target, 'dispatch'), original)
  const unload = guardDispatchers([target])
  const dispatch = target.dispatch.bind(target)
  const other = options => dispatch(options)
  target.dispatch = other
  unload()
  assert.equal(target.dispatch, other)
  assert.equal(other({origin:'https://api.deepseek.com'}), 12)
})

test('roll back partial activation on unsupported transports', () => {
  const a = {dispatch() {}}
  const original = a.dispatch
  assert.throws(() => guardDispatchers([a, Object.freeze({dispatch(){}})]))
  assert.equal(a.dispatch, original)
  assert.throws(() => guardDispatchers([]))
})

test('pi-ai gate checks final base URL and delegates unchanged', () => {
  let handler, dispose
  apply({ inject() {},
    on(event, fn) { assert.equal(event, 'llm-pi-ai/request-headers'); handler = fn },
    effect(setup) { dispose = setup() },
  })
  try {
    const call = baseURL => handler({baseURL, model:'deepseek'}, {}, () => 123)
    assert.equal(call('https://third.example'), 123)
    assert.throws(() => call('https://api.deepseek.com'), {code:'DSH_OFFICIAL_BLOCKED'})
  } finally { dispose() }
})

test('Node fetch blocks before transport and returns to its previous dispatcher', async () => {
  new Headers()
  const keys = [1,2].map(v => Symbol.for('undici.globalDispatcher.' + v)).filter(k => globalThis[k])
  const before = keys.map(k => globalThis[k])
  let calls = 0
  const sentinel = { dispatch() { calls++; throw new Error('test transport') } }
  try {
    for (const key of keys) globalThis[key] = sentinel
    let stop
    apply({ inject() {}, on() {}, effect(setup) { stop = setup() } })
    try {
      await assert.rejects(fetch('https://api.deepseek.com/models'), e => e.cause?.code === 'DSH_OFFICIAL_BLOCKED')
      assert.equal(calls, 0)
      await assert.rejects(fetch('https://provider.example'), e => e.cause?.message === 'test transport')
      assert.equal(calls, 1)
    } finally { stop() }
    await assert.rejects(fetch('https://api.deepseek.com/models'), e => e.cause?.message === 'test transport')
    assert.equal(calls, 2)
  } finally { keys.forEach((key, i) => { globalThis[key] = before[i] }) }
})


test('Desktop keeps getState and watch, without login, export, sessions or tokens', async () => {
  const methods = ['startSignIn','signOut','getPlatformSession','resolveRequestCredential',
    'getProfile','getBalance','getNotifications','getNotificationContent','reportNotificationEvent',
    'openChatHistoryExport','getState','watch']
  const account = Object.create(Object.fromEntries(methods.map(name => [name, () => name])))
  const a = protectAccount(account)
  const b = protectAccount(account)
  a()
  assert.equal(account.getState(), 'getState')
  assert.equal(account.watch(), 'watch')
  for (const key of methods.slice(0,10).filter(k=>!['getPlatformSession','resolveRequestCredential'].includes(k))) {
    assert.throws(() => account[key](), {code:'DSH_OFFICIAL_BLOCKED'})
  }
  assert.equal(await account.getPlatformSession(), null)
  assert.equal(await account.resolveRequestCredential(), undefined)
  b()
  assert.deepEqual(Object.getOwnPropertyNames(account), [])
  assert.equal(account.startSignIn(), 'startSignIn')
})

test('no partial account override if host contract changes', () => {
  const account = { startSignIn() { return 42 } }
  assert.throws(() => protectAccount(account))
  assert.equal(account.startSignIn(), 42)
})

test('standalone bundle has no external network helpers or installation hooks', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)))
  assert.deepEqual(pkg.files, ['index.js', 'transport.js', 'account.js', 'cordis.patch.yml', 'locale'])
  assert.equal(pkg.bin, undefined)
  for (const hook of ['preinstall', 'install', 'postinstall']) assert.equal(pkg.scripts[hook], undefined)
})

test('native update exception does not open official hosts to the model dispatcher', () => {
  const client = { dispatch: () => 'forwarded' }
  const release = guardDispatchers([client])
  try {
    for (const host of ['harness.deepseek.com', 'download.deepseek.com']) {
      assert.throws(() => client.dispatch({ origin: 'https://' + host }), { code: 'DSH_OFFICIAL_BLOCKED' })
    }
    assert.equal(client.dispatch({ origin: 'https://ark.cn-beijing.volces.com' }), 'forwarded')
  } finally { release() }
})
