import { afterEach, describe, expect, test } from 'bun:test'
import { rm } from 'node:fs/promises'
import { createTempHome } from '../helpers/temp-env'
import { runCli } from '../helpers/run-cli'
import { startFakeRegistry } from '../helpers/fake-registry'
import { commands } from '../../src/commands/help'

const directories: string[] = []
const registries: Array<Awaited<ReturnType<typeof startFakeRegistry>>> = []
afterEach(async () => {
  for (const registry of registries.splice(0)) registry.stop()
  for (const dir of directories.splice(0)) await rm(dir, { recursive: true, force: true })
})

async function environment(language: string) {
  const { home, cwd } = await createTempHome()
  directories.push(home, cwd)
  return { home, cwd, env: { HOME: home, USERPROFILE: home, AI_ASSET_LANG: language, BUN_RUNTIME_TRANSPILER_CACHE_PATH: '0' } }
}

describe('CLI language selection', () => {
  test('automatic terminal locale, app override and command override have explicit precedence', async () => {
    const f = await environment('')
    const automatic = { ...f.env, LC_ALL: '', LC_MESSAGES: '', LANG: 'zh_CN.UTF-8' }
    expect((await runCli(['help', 'login'], automatic)).stdout).toContain('通过浏览器设备授权或 API 令牌登录')
    expect((await runCli(['help', 'login'], { ...automatic, AI_ASSET_LANG: 'en' })).stdout).toContain('Log in with OAuth Device Flow')
    expect((await runCli(['help', 'login', '--lang=zh'], { ...automatic, AI_ASSET_LANG: 'en' })).stdout).toContain('用法：')
    expect((await runCli(['help', 'login', '--lang', 'auto'], { ...automatic, AI_ASSET_LANG: 'en' })).stdout).toContain('用法：')
    expect((await runCli(['help', 'login'], { ...automatic, LC_ALL: 'C' })).stdout).toContain('Usage:')
    expect((await runCli(['help', 'login'], { ...automatic, LANG: 'fr_FR.UTF-8' })).stdout).toContain('Usage:')
  }, 15000)

  test.each(Object.keys(commands))('%s --help translates descriptions and preserves all option names', async command => {
    const [en, zh] = await Promise.all([
      runCli([command, '--help', '--lang', 'en'], { BUN_RUNTIME_TRANSPILER_CACHE_PATH: '0' }),
      runCli([command, '--help', '--lang', 'zh'], { BUN_RUNTIME_TRANSPILER_CACHE_PATH: '0' })
    ])
    expect(en.exitCode).toBe(0); expect(zh.exitCode).toBe(0)
    expect(en.stderr).toBe(''); expect(zh.stderr).toBe('')
    expect(en.stdout).toContain('Options:')
    expect(zh.stdout).toContain('选项:')
    expect(zh.stdout).toContain('显示此帮助信息')
    expect(zh.stdout).not.toContain('Display this message')
    const options = (output: string) => output.match(/^\s+(?:-\w,\s+)?--[\w-]+(?: <[^>]+>)?/gm)
    expect(options(zh.stdout)).toEqual(options(en.stdout))
  }, 15000)

  test.each([['serch'], ['install'], ['version', '--badflag'], ['help', 'missing']].map(args => ({ args })))('usage error %j localizes on stderr and preserves exit code and JSON', async ({ args }) => {
    const zh = await runCli([...args, '--lang', 'zh'])
    expect(zh.exitCode).toBe(5); expect(zh.stdout).toBe('')
    expect(zh.stderr).toMatch(/[\u4e00-\u9fff]/)
    const [enJson, zhJson] = await Promise.all(['en', 'zh'].map(language => runCli([...args, '--lang', language, '--json'])))
    expect(zhJson!.stderr).toBe(enJson!.stderr)
    expect(JSON.parse(zhJson!.stderr).exitCode).toBe(5)
  })

  test.each([['--lang'], ['--lang='], ['--lang', 'ja'], ['--lang', 'zh', '--lang', 'en']].map(flags => ({ flags })))('invalid language option %j remains a usage error', async ({ flags }) => {
    const result = await runCli(['help', ...flags, '--json'])
    expect(result.exitCode).toBe(5); expect(result.stdout).toBe('')
    expect(JSON.parse(result.stderr)).toMatchObject({ ok: false, exitCode: 5 })
  })

  test('help JSON and command metadata remain identical in both languages', async () => {
    for (const args of [['help', '--json'], ['help', 'install', '--json']]) {
      const en = await runCli([...args, '--lang', 'en'])
      const zh = await runCli([...args, '--lang', 'zh'])
      expect(zh.stdout).toBe(en.stdout)
      expect(zh.stderr).toBe('')
      expect(JSON.parse(zh.stdout).ok).toBe(true)
    }
  })

  test('a global language option before the command preserves unknown-command handling', async () => {
    const result = await runCli(['--lang', 'zh', 'serch'])
    expect(result.exitCode).toBe(5)
    expect(result.stdout).toBe('')
    expect(result.stderr).toContain('ai-asset 不支持命令“serch”')
    expect(result.stderr).toContain('search')
  })

  test('device login translates guidance and saved-credential recovery without exposing secrets', async () => {
    const f = await environment('zh')
    const registry = await startFakeRegistry({ token: 'locale-secret', user: { handle: 'User {0}', displayName: 'Do not translate' }, deviceFlow: { accessToken: 'locale-secret' } })
    registries.push(registry)
    await Bun.write(`${f.home}/.asset/credentials.json`, JSON.stringify({ tokens: { [registry.url]: 'rejected-old-secret' } }))
    const result = await runCli(['login', '--registry', registry.url, '--no-open'], f.env, { cwd: f.cwd })
    expect(result.exitCode).toBe(0)
    expect(result.stdout).toBe(`已登录 ${registry.url}，当前账号：User {0}`)
    expect(result.stderr).toContain('已保存凭证被拒绝')
    expect(result.stderr).toContain(`设备授权：${registry.url}/device`)
    expect(result.stderr).toContain('授权码：ABCD-2345')
    expect(result.stderr).toContain('正在等待授权')
    for (const secret of ['locale-secret', 'rejected-old-secret', 'device-secret']) expect(result.stdout + result.stderr).not.toContain(secret)
    expect(await Bun.file(`${f.home}/.asset/credentials.json`).json()).toMatchObject({ tokens: { [registry.url]: 'locale-secret' } })
  }, 15000)

  test('Chinese device login keeps authorization events and results as compatible JSON', async () => {
    const f = await environment('zh')
    const registry = await startFakeRegistry({ token: 'locale-json-secret', deviceFlow: { accessToken: 'locale-json-secret' } })
    registries.push(registry)
    const result = await runCli(['login', '--registry', registry.url, '--no-open', '--json'], f.env, { cwd: f.cwd })
    expect(result.exitCode).toBe(0)
    expect(JSON.parse(result.stdout)).toMatchObject({ ok: true, registry: registry.url })
    expect(JSON.parse(result.stderr)).toMatchObject({ event: 'device_authorization', userCode: 'ABCD-2345', browserOpened: false })
    expect(result.stdout + result.stderr).not.toContain('locale-json-secret')
  }, 15000)

  test('offline health diagnostics translate narratives and retain canonical JSON', async () => {
    const f = await environment('zh')
    const args = ['doctor', '--health', '--offline', '--registry', 'https://example.test']
    const human = await runCli(args, f.env, { cwd: f.cwd })
    expect(human.exitCode).toBe(0)
    expect(human.stdout).toContain('健康状态：正常（有警告）')
    expect(human.stdout).toContain('可选状态文件不存在')
    expect(human.stdout).toContain('未检查远程连接')
    expect(human.stderr).toBe('')
    const [en, zh] = await Promise.all(['en', 'zh'].map(language => runCli([...args, '--json', '--lang', language], f.env, { cwd: f.cwd })))
    expect(zh!.stdout).toBe(en!.stdout)
    expect(JSON.parse(zh!.stdout).checks).toContainEqual(expect.objectContaining({ code: 'OFFLINE', message: 'Remote connectivity was not checked.' }))
    expect(await Bun.file(`${f.home}/.asset/config.json`).exists()).toBe(false)
  })
})
