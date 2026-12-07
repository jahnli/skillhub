import { describe, expect, it } from 'vitest'
import skillGuideTemplate from '../docs/skill.md.template?raw'
import en from './locales/en.json'
import ko from './locales/ko.json'
import ru from './locales/ru.json'
import zh from './locales/zh.json'

describe('landing quick start locales', () => {
  it('uses localized agent setup prompts for chinese, english, and russian', () => {
    expect(zh.landing.quickStart.agent.command).toBe('请根据 https://www.example.com/registry/skill.md 接入 AI Asset')
    expect(en.landing.quickStart.agent.command).toBe('Connect AI Asset using https://www.example.com/registry/skill.md')
    expect(ru.landing.quickStart.agent.command).toBe('Подключите AI Asset по инструкции https://www.example.com/registry/skill.md')
  })

  it('provides command templates with url placeholder for dynamic rendering', () => {
    expect(zh.landing.quickStart.agent.commandTemplate).toBe('请根据 {{url}} 接入 AI Asset')
    expect(en.landing.quickStart.agent.commandTemplate).toBe('Connect AI Asset using {{url}}')
    expect(ru.landing.quickStart.agent.commandTemplate).toBe('Подключите AI Asset по инструкции {{url}}')
    expect(zh.landing.quickStart.human.commandTemplate).toContain('--registry {{url}}')
    expect(en.landing.quickStart.human.commandTemplate).toContain('--registry {{url}}')
    expect(ru.landing.quickStart.human.commandTemplate).toContain('--registry {{url}}')
  })

  it('keeps exact skill installs on the selected registry', () => {
    for (const prompt of [
      zh.skillDetail.installForAgent.prompt,
      en.skillDetail.installForAgent.prompt,
      ru.skillDetail.installForAgent.prompt,
      ko.skillDetail.installForAgent.prompt,
    ]) {
      expect(prompt).toContain('{{guideUrl}}')
      expect(prompt).toContain('{{skill}}')
      expect(prompt).toContain('{{version}}')
      expect(prompt).not.toContain('fallback')
      expect(prompt).not.toContain('备用公共')
      expect(prompt).not.toMatch(/若无法安装|If installation fails|Если установка не удалась/)
      expect(prompt).not.toMatch(/不要改用其他来源|do not use another source|не используйте другой источник/)
    }
  })

  it('keeps the native CLI guide bound to the selected registry', () => {
    expect(skillGuideTemplate).toContain('name: skillhub-cli')
    expect(skillGuideTemplate).toContain('version: 2.0.4')
    expect(skillGuideTemplate).toContain('npm install --global @semi-ai/asset')
    expect(skillGuideTemplate).not.toContain('@semi-ai/asset@0.1.12')
    expect(skillGuideTemplate).toContain('`~/.asset/config.json` 中的 `registry` 字段')
    expect(skillGuideTemplate).toContain('不读取或自动迁移 `.ai-asset/metadata.json`、`.skillhub/metadata.json`')
    expect(skillGuideTemplate).toContain('不回退旧 `.skillhub` 文件')
    expect(skillGuideTemplate).toContain('`https://skill.xfyun.cn`')
    expect(skillGuideTemplate).not.toContain('${SKILLHUB_PUBLIC_BASE_URL}')
    expect(skillGuideTemplate).toContain('另行确认移除这个已准确识别的启动器')
    expect(skillGuideTemplate).toContain('绝不直接删除可执行文件链接')
    expect(skillGuideTemplate).toContain('先不要执行全局安装或更新')
    expect(skillGuideTemplate).toContain('解析后的包元数据证明')
    expect(skillGuideTemplate).toContain('即使输出 `AI Asset CLI <version>`')
    expect(skillGuideTemplate).toContain('不授权移除其他 `skillhub` 启动器')
    expect(skillGuideTemplate).toContain('下文 `<registry>` 是待替换的值')
    expect(skillGuideTemplate.replace(/\r\n/g, '\n')).toContain([
      'ai-asset install @semi/skillhub-cli \\',
      '  --scope user',
    ].join('\n'))
    expect(skillGuideTemplate).toContain('PowerShell 7')
    expect(skillGuideTemplate).toContain('不搜索或替换同名近似包')
    expect(skillGuideTemplate).toContain('查询其他注册中心前先询问')
  })

  it('exposes CLI install command in both locales', () => {
    expect(zh.landing.quickStart.tabs.cli).toBe('CLI')
    expect(zh.landing.quickStart.cli.command).toBe('npm i -g @semi-ai/asset')
    expect(zh.landing.quickStart.cli.description).toBe('安装 AI Asset CLI 到本地，后续可运行 ai-asset install 安装 Skill')
    expect(en.landing.quickStart.tabs.cli).toBe('CLI')
    expect(en.landing.quickStart.cli.command).toBe('npm i -g @semi-ai/asset')
    expect(en.landing.quickStart.cli.description).toBe('Install the AI Asset CLI locally to run ai-asset install for skills.')
  })
})
