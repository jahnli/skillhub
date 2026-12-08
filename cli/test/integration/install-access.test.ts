import { access, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, test } from 'bun:test'
import { createTempHome } from '../helpers/temp-env'
import { startFakeRegistry } from '../helpers/fake-registry'
import { runCli } from '../helpers/run-cli'

describe('install access guidance', () => {
  for (const stage of ['resolve', 'download']) {
    for (const authenticated of [false, true]) {
      for (const json of [false, true]) {
        test(`${stage} denial, authenticated=${authenticated}, json=${json}`, async () => {
          const env = await createTempHome()
          const requests: Array<{ path: string; authorization: string | null }> = []
          const server = Bun.serve({
            hostname: '127.0.0.1',
            port: 0,
            fetch(request) {
              const path = new URL(request.url).pathname
              requests.push({ path, authorization: request.headers.get('authorization') })
              if (stage === 'download' && path.endsWith('/resolve')) {
                return Response.json({ data: {
                  namespace: 'eed', slug: 'git-commit-push', version: '1.0.1+20261207',
                  versionId: 1, fingerprint: 'sha256:fixture',
                  downloadUrl: '/api/v1/skills/eed/git-commit-push/versions/1.0.1%2B20261207/download'
                } })
              }
              return Response.json({
                msg: 'Access denied to skill: git-commit-push',
                requestId: 'req-install-access',
                errorCode: 'error.skill.access.denied',
                errorArgs: ['git-commit-push']
              }, { status: 403 })
            }
          })
          try {
            const registry = server.url.origin
            const target = join(env.cwd, 'skills')
            const result = await runCli([
              'install', '@semi/eed/git-commit-push', '--version', '1.0.1+20261207',
              '--registry', registry, '--dir', target,
              ...(authenticated ? ['--token', 'fixture-token'] : []),
              ...(json ? ['--json'] : [])
            ], { HOME: env.home, USERPROFILE: env.home })

            expect(result.exitCode).toBe(2)
            expect(result.stdout).toBe('')
            if (json) {
              const error = JSON.parse(result.stderr)
              expect(error).toMatchObject({
                ok: false, message: 'Access denied to skill: git-commit-push', exitCode: 2,
                details: { registry, requestId: 'req-install-access', errorCode: 'error.skill.access.denied', errorArgs: ['git-commit-push'] }
              })
              if (authenticated) expect(error.details.next).toBeUndefined()
              else expect(error.details.next).toBe(`尚未配置此注册中心的登录凭证。请运行 \`npx @semi-ai/asset@latest login --registry ${registry}\` 登录后重试。若仍提示无权访问，请检查当前账号对此技能或命名空间的访问权限。`)
            } else {
              expect(result.stderr).toContain('Error: Access denied to skill: git-commit-push')
              expect(result.stderr).toContain(`Registry: ${registry}`)
              expect(result.stderr).toContain('Request ID: req-install-access')
              if (authenticated) expect(result.stderr).not.toContain('login --registry')
              else expect(result.stderr).toContain(`\nNo login credential is configured for this registry. Run \`npx @semi-ai/asset@latest login --registry ${registry}\` to sign in and retry. If access is still denied, check your account permissions for this skill or namespace.`)
              expect(result.stderr).not.toContain('处理建议：')
            }
            expect(requests).toHaveLength(stage === 'resolve' ? 1 : 2)
            expect(requests.every(request => request.authorization === (authenticated ? 'Bearer fixture-token' : null))).toBe(true)
            await expect(access(target)).rejects.toMatchObject({ code: 'ENOENT' })
            await expect(access(join(env.home, '.asset', 'inventory.json'))).rejects.toMatchObject({ code: 'ENOENT' })
          } finally {
            server.stop(true)
            await rm(env.home, { recursive: true, force: true })
            await rm(env.cwd, { recursive: true, force: true })
          }
        })
      }
    }
  }

  test('a public skill still installs without login', async () => {
    const env = await createTempHome()
    const registry = await startFakeRegistry({ skills: [{ namespace: 'semi', slug: 'public-skill' }] })
    try {
      const result = await runCli([
        'install', '@semi/public-skill', '--registry', registry.url, '--dir', join(env.cwd, 'skills')
      ], { HOME: env.home, USERPROFILE: env.home })
      expect(result.exitCode).toBe(0)
      expect(registry.received.resolve?.token).toBeNull()
      await access(join(env.cwd, 'skills', 'public-skill', '.asset', 'metadata.json'))
    } finally {
      registry.stop()
      await rm(env.home, { recursive: true, force: true })
      await rm(env.cwd, { recursive: true, force: true })
    }
  })
})
