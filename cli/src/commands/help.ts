import { translate } from '../shared/i18n'
import { printResult } from '../shared/output'
import { EXIT } from '../shared/constants'
import { CliError } from '../shared/errors'

export const commands = {
  help: {
    summary: 'Show available commands',
    usage: 'ai-asset help [command] [--json]',
    examples: ['ai-asset help', 'ai-asset help install', 'ai-asset help --json']
  },
  version: {
    summary: 'Show installed CLI version',
    usage: 'ai-asset version [--json]',
    examples: ['ai-asset version', 'ai-asset version --json', 'skillhub --version', 'skillhub -v']
  },
  login: {
    summary: 'Log in with OAuth Device Flow or an API token',
    usage: 'ai-asset login [--token <token>] [--no-open] [--registry <url>] [--json]',
    examples: [
      'ai-asset login --registry https://skillhub.example.com',
      'ai-asset login --registry https://skillhub.example.com --no-open',
      'ai-asset login --token sk_xxx'
    ]
  },
  logout: {
    summary: 'Remove local token',
    usage: 'ai-asset logout [--registry <url>] [--json]',
    examples: ['ai-asset logout']
  },
  whoami: {
    summary: 'Verify current token',
    usage: 'ai-asset whoami [--token <token>] [--registry <url>] [--json]',
    examples: ['ai-asset whoami', 'ai-asset whoami --json']
  },
  search: {
    summary: 'Search published skills',
    usage: 'ai-asset search [query] [--limit <n>] [--registry <url>] [--token <token>] [--json]',
    examples: ['ai-asset search', 'ai-asset search pdf', 'ai-asset search pdf --token sk_xxx']
  },
  discover: {
    summary: 'Find installable skill versions for a task',
    usage: 'ai-asset discover <task> [--limit <n>] [--top-k <n>] [--cursor <cursor>] [--locale <tag>] [--namespace <slug>] [--source <source>] [--registry <url>] [--token <token>] [--json]',
    examples: ['ai-asset discover "Review a contract" --limit 5', 'ai-asset discover "整理会议纪要" --locale zh --json']
  },
  install: {
    summary: 'Install a skill locally',
    usage: 'ai-asset install <coordinate> [--scope <user|project>] [--namespace <slug>] [--version <v>] [--skill-id <id>] [--agent <profile>] [--dir <path>] [--force] [--registry <url>] [--token <token>] [--json]',
    examples: [
      'ai-asset install pdf-parser',
      'ai-asset install @semi/team/my-skill',
      'ai-asset install @semi/team/my-skill --skill-id 123',
      'ai-asset install pdf-parser --scope user',
      'ai-asset install pdf-parser --scope project --agent codex'
    ]
  },
  repository: {
    summary: 'Install, check or upgrade GitHub repository skills on compatible registries',
    usage: 'ai-asset repository <install|check|upgrade> <repository-id> [--scope <user|project> (install only)] [--agent <profile>] [--dir <path>] [--registry <url>] [--token <token>] [--check (upgrade only)] [--json]',
    examples: [
      'ai-asset repository install 123456 --scope project --agent codex',
      'ai-asset repository install 123456 --dir ./skills --json',
      'ai-asset repository check 123456 --json',
      'ai-asset repository upgrade 123456 --agent codex --check'
    ]
  },
  suite: {
    summary: 'Manage Skill Suites on compatible registries',
    usage: 'ai-asset suite <install|check|upgrade|remove> <coordinate> [options]',
    examples: [
      'ai-asset suite install @semi/marketing --scope user',
      'ai-asset suite check @semi/marketing',
      'ai-asset suite upgrade @semi/marketing --check',
      'ai-asset suite remove @semi/marketing'
    ]
  },
  upgrade: {
    summary: 'Upgrade explicitly selected installed skills',
    usage: 'ai-asset upgrade <coordinate...> [--namespace <slug>] [--agent <profile>] [--dir <path>] [--registry <url>] [--token <token>] [--check] [--force] [--json]',
    examples: [
      'ai-asset upgrade @semi/skillhub-cli',
      'ai-asset upgrade @semi/team/code-review @semi/team/java-guide --check --json',
      'ai-asset upgrade code-review --namespace team --agent codex'
    ]
  },
  outdated: {
    summary: 'List installed skills with newer registry versions (read-only)',
    usage: 'ai-asset outdated [--namespace <slug>] [--agent <profile>] [--dir <path>] [--registry <url>] [--token <token>] [--json]',
    examples: [
      'ai-asset outdated',
      'ai-asset outdated --namespace team --agent codex',
      'ai-asset outdated --json'
    ]
  },
  sync: {
    summary: 'Synchronize and maintain namespace workspaces',
    usage: 'ai-asset sync pull --namespace <slug> [--skill <slug>] [options] | ai-asset sync <status|diff|push> --namespace <slug> [options]',
    examples: [
      'ai-asset sync pull --namespace team-a --skill code-review',
      'ai-asset sync status --namespace team-a --json',
      'ai-asset sync push --all --namespace team-a --submit-review'
    ]
  },
  list: {
    summary: 'List local installs',
    usage: 'ai-asset list [--agent <profile>] [--dir <path>] [--registry <url>] [--json]',
    examples: ['ai-asset list', 'ai-asset list --agent codex']
  },
  verify: {
    summary: 'Verify installed skills against recorded content hashes (read-only)',
    usage: 'ai-asset verify [--agent <profile>] [--dir <path>] [--registry <url>] [--json]',
    examples: ['ai-asset verify', 'ai-asset verify --json', 'ai-asset verify --agent codex']
  },
  remove: {
    summary: 'Remove local or remote skill',
    usage: 'ai-asset remove <coordinate> [--agent <profile>] [--all] [--remote] [--hard] [--namespace <slug>] [--registry <url>] [--token <token>] [--json]',
    examples: [
      'ai-asset remove pdf-parser',
      'ai-asset remove @semi/team/my-skill',
      'ai-asset remove my-skill --namespace team',
      'ai-asset remove pdf-parser --remote --hard'
    ]
  },
  doctor: {
    summary: 'Maintain inventory, or run explicit read-only health diagnosis',
    usage: 'ai-asset doctor [--json] | ai-asset doctor --health [--offline] [--registry <url>] [--token <token>] [--json]',
    examples: ['ai-asset doctor', 'ai-asset doctor --json', 'ai-asset doctor --health', 'ai-asset doctor --health --offline --json']
  },
  publish: {
    summary: 'Publish a local skill package',
    usage: 'ai-asset publish <path> [--namespace <slug>] [--visibility <public|namespace-only|private>] [--changelog <text>] [--skill-id <id>] [--version-bump <type>] [--dry-run] [--registry <url>] [--token <token>] [--json]',
    examples: ['ai-asset publish ./my-skill', 'ai-asset publish ./my-skill --namespace myspace', 'ai-asset publish ./my-skill --skill-id 123', 'ai-asset publish ./my-skill --changelog "Fixed the parser"']
  },
  update: {
    summary: 'Check or update CLI itself',
    usage: 'ai-asset update [--check] [--json]',
    examples: ['ai-asset update --check', 'ai-asset update']
  }
} as const

export function formatCommandList(): string {
  return Object.entries(commands).map(([name, detail]) => `${name.padEnd(10)} ${translate(detail.summary)}`).join('\n')
}

export async function helpCommand(args: string[]): Promise<string> {
  const json = args.includes('--json')
  const topic = args.find(arg => !arg.startsWith('--'))
  const detail = topic ? commands[topic as keyof typeof commands] : undefined
  if (topic && !detail) {
    throw new CliError(`unknown help topic: ${topic}`, EXIT.usage, {
      topic,
      next: 'run `ai-asset help` to list available commands'
    })
  }
  if (json) {
    if (topic && detail) {
      return printResult({ ok: true, command: topic, ...detail }, true)
    }
    return printResult({
      ok: true,
      commands: Object.entries(commands).map(([name, detail]) => ({ name, description: detail.summary }))
    }, true)
  }
  if (topic && detail) {
    return [
      `${topic} - ${translate(detail.summary)}`,
      translate('Usage: {0}', detail.usage),
      translate('Examples:'),
      ...detail.examples.map(example => `  ${example}`)
    ].join('\n')
  }
  return formatCommandList()
}
