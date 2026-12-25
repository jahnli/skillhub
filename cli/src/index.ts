#!/usr/bin/env node
import { setLanguageOverride, translate, translateDiagnostic } from './shared/i18n'
import { cac } from 'cac'
import { doctorCommand } from './commands/doctor'
import { healthCommand, type HealthCommandOptions } from './commands/health'
import { commands, formatCommandList, helpCommand } from './commands/help'
import { installCommand, type InstallCommandOptions } from './commands/install'
import { listCommand, type ListCommandOptions } from './commands/list'
import { loginCommand } from './commands/login'
import { logoutCommand } from './commands/logout'
import { outdatedCommand, type OutdatedCommandOptions } from './commands/outdated'
import { publishCommand, type PublishCommandOptions } from './commands/publish'
import { removeCommand, type RemoveCommandOptions } from './commands/remove'
import { discoverCommand, searchCommand, type DiscoveryCommandOptions } from './commands/search'
import { repositoryCommand, type RepositoryCommandOptions } from './commands/repository'
import { suiteCommand, type SuiteCommandOptions } from './commands/suite'
import { syncDiffCommand, syncPullCommand, syncPushCommand, syncStatusCommand, type SyncCommonOptions, type SyncPullOptions, type SyncPushOptions } from './commands/sync'
import { updateCommand } from './commands/update'
import { upgradeCommand, type UpgradeCommandOptions } from './commands/upgrade'
import { verifyCommand, type VerifyCommandOptions } from './commands/verify'
import { versionCommand } from './commands/version'
import { whoamiCommand } from './commands/whoami'
import { EXIT } from './shared/constants'
import { CliError } from './shared/errors'
import { renderError } from './shared/output'

const cli = cac('ai-asset')

/** Normalize cac's repeatable option: string | string[] | undefined -> string[] | undefined */
function toArray(val: string | string[] | undefined): string[] | undefined {
  if (val === undefined) return undefined
  return Array.isArray(val) ? val : [val]
}

/** Read a string option before cac/mri coerces numeric-looking values to numbers. */
function rawStringOption(argv: string[], name: string, ...aliases: string[]): string | undefined {
  const names = [name, ...aliases]
  const end = argv.indexOf('--')
  const args = end === -1 ? argv : argv.slice(0, end)
  let value: string | undefined
  let occurrences = 0

  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index]!
    if (names.includes(argument)) {
      occurrences += 1
      const candidate = args[index + 1]
      if (candidate === undefined || candidate.startsWith('-')) {
        throw new CliError(`option "${name}" value is missing`, EXIT.usage)
      }
      value = candidate
      index += 1
    } else if (names.some(key => argument.startsWith(`${key}=`))) {
      occurrences += 1
      value = argument.slice(argument.indexOf('=') + 1)
      if (!value) {
        throw new CliError(`option "${name}" value is missing`, EXIT.usage)
      }
    }
  }

  if (occurrences > 1) {
    throw new CliError(`option "${name}" cannot be repeated`, EXIT.usage)
  }
  return value
}

async function runCommand(action: () => Promise<string>, json = false): Promise<void> {
  try {
    const output = await action()
    if (output) {
      process.stdout.write(`${output}\n`)
    }
  } catch (error) {
    const exitCode = error instanceof CliError ? error.exitCode : 1
    process.stderr.write(`${renderError(error, json)}\n`)
    process.exit(exitCode)
  }
}

const KNOWN_COMMANDS = Object.keys(commands)

function levenshteinDistance(left: string, right: string): number {
  const rows = left.length + 1
  const cols = right.length + 1
  const matrix = Array.from({ length: rows }, () => Array<number>(cols).fill(0))

  for (let row = 0; row < rows; row += 1) matrix[row]![0] = row
  for (let col = 0; col < cols; col += 1) matrix[0]![col] = col

  for (let row = 1; row < rows; row += 1) {
    for (let col = 1; col < cols; col += 1) {
      const cost = left[row - 1] === right[col - 1] ? 0 : 1
      matrix[row]![col] = Math.min(
        matrix[row - 1]![col]! + 1,
        matrix[row]![col - 1]! + 1,
        matrix[row - 1]![col - 1]! + cost
      )
    }
  }

  return matrix[left.length]![right.length]!
}

function findCommandSuggestions(input: string): string[] {
  return KNOWN_COMMANDS
    .map(command => ({
      command,
      score: command.startsWith(input)
        ? 0
        : command.includes(input)
          ? 1
          : levenshteinDistance(input, command)
    }))
    .filter(({ command, score }) =>
      command.startsWith(input) ||
      (input.length > 2 && command.includes(input)) ||
      score <= Math.max(2, Math.floor(command.length / 3))
    )
    .sort((left, right) => left.score - right.score || left.command.localeCompare(right.command))
    .map(({ command }) => command)
    .slice(0, 3)
}

function renderCommandDirectory(): string {
  return [translate('Available commands:'), formatCommandList()].join('\n')
}

function exitWithOutput(output: string, exitCode: number): never {
  process.stderr.write(`${output}\n`)
  process.exit(exitCode)
}

function exitWithCliError(error: CliError, json: boolean, humanOutput?: string): never {
  return exitWithOutput(json ? renderError(error, true) : (humanOutput ?? renderError(error, false)), error.exitCode)
}

function exitUnknownCommand(command: string, json: boolean): never {
  const suggestions = findCommandSuggestions(command)
  const lines = [translate('unknown command "{0}" for "ai-asset"', command), '']

  if (suggestions.length > 0) {
    lines.push(translate(suggestions.length === 1 ? 'Did you mean this?' : 'Did you mean one of these?'))
    lines.push(...suggestions.map(suggestion => `    ${suggestion}`))
    lines.push('')
  }

  lines.push(translate('Usage:  ai-asset <command> [flags]'), '')
  lines.push(renderCommandDirectory(), '')
  lines.push(translate('Run "ai-asset help" for more information.'))
  return exitWithCliError(new CliError(`unknown command "${command}" for "ai-asset"`, 5), json, lines.join('\n'))
}

function exitUnknownFlag(flag: string, json: boolean): never {
  return exitWithCliError(new CliError(`unknown flag: ${flag}`, 5), json, [
    translate('unknown flag: {0}', flag),
    '',
    translate('Usage:  ai-asset <command> [flags]'),
    '',
    renderCommandDirectory(),
    '',
    translate('Run "ai-asset help" for more information.')
  ].join('\n'))
}

function handleCliParseError(error: unknown, json: boolean): never {
  if (!(error instanceof Error)) {
    return exitWithCliError(new CliError('unexpected failure', 1), json, translate('Unexpected error'))
  }

  if (error.name === 'CACError') {
    const message = error.message

    if (/unknown option/i.test(message)) {
      const match = message.match(/unknown option ["`]?([^"`]+)["`]?/i)
      return exitUnknownFlag(match?.[1] ?? 'unknown', json)
    }

    if (message.includes('missing required args')) {
      const match = message.match(/command `([^`]+)`/)
      const cmdName = match?.[1] ?? 'command'
      const firstWord = cmdName.split(' ')[0] ?? 'command'

      return exitWithCliError(new CliError('missing required argument', 5), json, [
        translate('Error: missing required argument'),
        '',
        translate('Usage:  ai-asset {0}', cmdName),
        '',
        translate('Run "ai-asset help {0}" for more information.', firstWord)
      ].join('\n'))
    }

    const cleanMessage = message.replace(/`/g, '"')
    return exitWithCliError(new CliError(cleanMessage, 5), json)
  }

  return exitWithCliError(new CliError('unexpected failure', 1), json, translate('Unexpected error: {0}', translateDiagnostic(error.message)))
}

function isJsonRequested(argv: string[]): boolean {
  return argv.includes('--json')
}

function readUnknownCommand(argv: string[]): string | undefined {
  let index = 0
  while (argv[index] === '--lang' || argv[index]?.startsWith('--lang=')) {
    index += argv[index] === '--lang' ? 2 : 1
  }
  const firstArg = argv[index]
  if (!firstArg || firstArg.startsWith('-') || KNOWN_COMMANDS.includes(firstArg)) {
    return undefined
  }
  return firstArg
}

// Help descriptions are constructed eagerly, so select the language before registration.
if (import.meta.main) {
  try {
    const language = rawStringOption(process.argv.slice(2), '--lang')
    if (language !== undefined && !['auto', 'zh', 'en'].includes(language)) {
      throw new CliError('--lang must be auto, zh, or en', EXIT.usage)
    }
    setLanguageOverride(language)
  } catch (error) {
    exitWithCliError(error as CliError, isJsonRequested(process.argv.slice(2)))
  }
}

cli.option('--lang <language>', translate('Output language: auto, zh, or en (default: system language)'))

cli
  .command('', translate('Show help'))
  .action(() => runCommand(() => helpCommand([])))

cli
  .command('help [command]', translate('Show help'))
  .option('--json', translate('Output JSON'))
  .action((command: string | undefined, options: { json?: boolean }) => {
    const args = [...(command ? [command] : []), ...(options.json ? ['--json'] : [])]
    return runCommand(() => helpCommand(args), Boolean(options.json))
  })

cli
  .command('version', translate('Show CLI version'))
  .option('--json', translate('Output JSON'))
  .action((options: { json?: boolean }) => {
    return runCommand(() => versionCommand(options.json ? ['--json'] : []), Boolean(options.json))
  })

cli
  .command('update', translate('Check or update CLI itself'))
  .option('--check', translate('Check for updates without installing'))
  .option('--json', translate('Output JSON'))
  .action((options: { check?: boolean; json?: boolean }) => {
    return runCommand(() => updateCommand(options), Boolean(options.json))
  })

cli
  .command('login', translate('Log in with OAuth Device Flow or an API token'))
  .option('--registry <url>', translate('Registry URL'))
  .option('--token <token>', translate('API token'))
  .option('--no-open', translate('Do not open the verification URL in a browser'))
  .option('--json', translate('Output JSON'))
  .action((options: { registry?: string; token?: string; open?: boolean; json?: boolean }) => {
    return runCommand(
      () => loginCommand({ ...options, noOpen: options.open === false }),
      Boolean(options.json)
    )
  })

cli
  .command('logout', translate('Remove local token'))
  .option('--registry <url>', translate('Registry URL'))
  .option('--json', translate('Output JSON'))
  .action((options: { registry?: string; json?: boolean }) => {
    return runCommand(() => logoutCommand(options), Boolean(options.json))
  })

cli
  .command('whoami', translate('Verify current token'))
  .option('--registry <url>', translate('Registry URL'))
  .option('--token <token>', translate('API token'))
  .option('--json', translate('Output JSON'))
  .action((options: { registry?: string; token?: string; json?: boolean }) => {
    return runCommand(() => whoamiCommand(options), Boolean(options.json))
  })

cli
  .command('search [query]', translate('Search published skills'))
  .option('--registry <url>', translate('Registry URL'))
  .option('--token <token>', translate('API token'))
  .option('--limit <n>', translate('Max results'), { default: 20 })
  .option('--json', translate('Output JSON'))
  .action((query: string | undefined, options: { registry?: string; token?: string; limit?: number; json?: boolean }) => {
    return runCommand(() => searchCommand(query ?? '', options), Boolean(options.json))
  })

cli
  .command('discover <task>', translate('Find installable skills for a task'))
  .option('--registry <url>', translate('Registry URL'))
  .option('--token <token>', translate('API token'))
  .option('--limit <n>', translate('Results per page (1–20)'), { default: 8 })
  .option('--top-k <n>', translate('Candidate window (10–500, default 100)'))
  .option('--cursor <cursor>', translate('Continue a previous search with the same options'))
  .option('--locale <tag>', translate('Language for match explanations'))
  .option('--namespace <slug>', translate('Restrict to a namespace'))
  .option('--source <source>', translate('Skill origin (all, platform, github)'))
  .option('--json', translate('Output JSON'))
  .action((task: string, options: DiscoveryCommandOptions) => runCommand(() => discoverCommand(task, options), Boolean(options.json)))

cli
  .command('install <coordinate>', translate('Install a skill locally'))
  .option('--namespace <slug>', translate('Namespace for a bare skill slug'))
  .option('--version <v>', translate('Version'))
  .option('--skill-id <id>', translate('Select an exact Skill record when the slug is ambiguous'))
  .option('--scope <scope>', translate('Install scope: user or project'))
  .option('--agent <profile>', translate('Agent profile (repeatable)'))
  .option('--dir <path>', translate('Install directory'))
  .option('--force', translate('Overwrite existing'))
  .option('--registry <url>', translate('Registry URL'))
  .option('--token <token>', translate('API token'))
  .option('--json', translate('Output JSON'))
  .action((slug: string, options: InstallCommandOptions & { agent?: string | string[] }) => {
    return runCommand(() => installCommand(slug, {
      ...options,
      version: rawStringOption(process.argv.slice(2), '--version'),
      skillId: rawStringOption(process.argv.slice(2), '--skill-id', '--skillId'),
      agent: toArray(options.agent)
    }), Boolean(options.json))
  })

cli
  .command('repository <action> <repository-id>', translate('Install, check or upgrade GitHub repository skills on compatible registries'))
  .option('--scope <scope>', translate('Install scope: user or project'))
  .option('--agent <profile>', translate('Agent profile (repeatable)'))
  .option('--dir <path>', translate('Install directory'))
  .option('--registry <url>', translate('Registry URL'))
  .option('--token <token>', translate('API token'))
  .option('--check', translate('Show the repository upgrade plan without writing'))
  .option('--json', translate('Output JSON'))
  .action((action: string, repositoryId: string, options: RepositoryCommandOptions & { agent?: string | string[] }) =>
    runCommand(() => repositoryCommand(action, repositoryId, { ...options, agent: toArray(options.agent) }), Boolean(options.json)))

cli
  .command('suite <action> <coordinate>', translate('Manage Skill Suites on compatible registries'))
  .option('--version <v>', translate('Exact Suite version for install'))
  .option('--scope <scope>', translate('Install scope: user or project'))
  .option('--agent <profile>', translate('Agent profile (repeatable)'))
  .option('--dir <path>', translate('Install directory'))
  .option('--force', translate('Replace local changes during install or upgrade'))
  .option('--check', translate('Show an upgrade plan without writing'))
  .option('--registry <url>', translate('Registry URL'))
  .option('--token <token>', translate('API token'))
  .option('--json', translate('Output JSON'))
  .action((action: string, coordinate: string, options: SuiteCommandOptions & { agent?: string | string[] }) => {
    return runCommand(
      () => suiteCommand(action, coordinate, {
        ...options,
        version: rawStringOption(process.argv.slice(2), '--version'),
        agent: toArray(options.agent)
      }),
      Boolean(options.json)
    )
  })

cli
  .command('upgrade [...coordinates]', translate('Upgrade explicitly selected installed skills'))
  .option('--namespace <slug>', translate('Filter a bare slug by namespace'))
  .option('--agent <profile>', translate('Filter installed targets by Agent (repeatable)'))
  .option('--dir <path>', translate('Filter installed targets by directory'))
  .option('--registry <url>', translate('Filter by installation source registry'))
  .option('--token <token>', translate('API token override'))
  .option('--check', translate('Show the exact plan without writing'))
  .option('--force', translate('Replace local changes from the same source'))
  .option('--json', translate('Output JSON'))
  .action((coordinates: string[], options: UpgradeCommandOptions & { agent?: string | string[] }) => {
    return runCommand(
      () => upgradeCommand(coordinates, { ...options, agent: toArray(options.agent) }),
      Boolean(options.json)
    )
  })

cli
  .command('outdated', translate('List installed skills with newer registry versions (read-only)'))
  .option('--namespace <slug>', translate('Filter by namespace'))
  .option('--agent <profile>', translate('Filter installed targets by Agent (repeatable)'))
  .option('--dir <path>', translate('Filter installed targets by directory'))
  .option('--registry <url>', translate('Registry URL'))
  .option('--token <token>', translate('API token override'))
  .option('--json', translate('Output JSON'))
  .action((options: OutdatedCommandOptions & { agent?: string | string[] }) => {
    return runCommand(
      () => outdatedCommand({ ...options, agent: toArray(options.agent) }),
      Boolean(options.json)
    )
  })

cli
  .command('sync <action> [path]', translate('Synchronize and maintain a namespace workspace'))
  .option('--namespace <slug>', translate('Namespace (required; semi is not supported)'))
  .option('--skill <slug>', translate('Skill to pull (repeatable)'))
  .option('--dir <path>', translate('Skill workspace directory'))
  .option('--check', translate('Show changes without downloading'))
  .option('--prune', translate('Remove managed local skills missing remotely'))
  .option('--force', translate('Overwrite local changes'))
  .option('--all', translate('Push every skill directory in the workspace'))
  .option('--visibility <v>', translate('Visibility (public|namespace-only|private)'), { default: 'namespace-only' })
  .option('--dry-run', translate('Validate without uploading'))
  .option('--submit-review', translate('Submit an uploaded version for review when required'))
  .option('--registry <url>', translate('Registry URL'))
  .option('--token <token>', translate('API token'))
  .option('--json', translate('Output JSON'))
  .action((action: string, path: string | undefined, options: SyncPullOptions & SyncPushOptions & { skill?: string | string[] }) => {
    if (action !== 'pull' && options.skill !== undefined) {
      return runCommand(
        () => Promise.reject(new CliError('--skill is only valid with sync pull', EXIT.usage)),
        Boolean(options.json)
      )
    }
    const command = action === 'pull'
      ? () => syncPullCommand({
          ...options,
          ...(options.skill === undefined ? {} : { skill: toArray(options.skill)! })
        })
      : action === 'status'
        ? () => syncStatusCommand(options as SyncCommonOptions)
        : action === 'diff'
          ? () => syncDiffCommand(options as SyncCommonOptions)
          : action === 'push'
            ? () => syncPushCommand(path, options)
            : () => Promise.reject(new CliError(
                `unknown sync action: ${action}`,
                EXIT.usage,
                { next: 'use pull, status, diff, or push' }
              ))
    return runCommand(command, Boolean(options.json))
  })

cli
  .command('list', translate('List local installs'))
  .option('--agent <profile>', translate('Filter by agent (repeatable)'))
  .option('--dir <path>', translate('Filter by directory'))
  .option('--registry <url>', translate('Registry URL'))
  .option('--json', translate('Output JSON'))
  .action((options: ListCommandOptions & { agent?: string | string[] }) => {
    return runCommand(() => listCommand({ ...options, agent: toArray(options.agent) }), Boolean(options.json))
  })

cli
  .command('verify', translate('Verify installed skills against recorded content hashes (read-only)'))
  .option('--agent <profile>', translate('Filter by agent (repeatable)'))
  .option('--dir <path>', translate('Filter by directory'))
  .option('--registry <url>', translate('Registry URL'))
  .option('--json', translate('Output JSON'))
  .action((options: VerifyCommandOptions & { agent?: string | string[] }) => {
    return runCommand(async () => {
      const result = await verifyCommand({ ...options, agent: toArray(options.agent) })
      process.exitCode = result.exitCode
      return result.output
    }, Boolean(options.json))
  })

cli
  .command('remove <coordinate>', translate('Remove local or remote skill'))
  .option('--agent <profile>', translate('Filter by agent (repeatable)'))
  .option('--all', translate('Remove all targets'))
  .option('--remote', translate('Delete remote skill'))
  .option('--hard', translate('Skip confirmation for remote delete'))
  .option('--namespace <slug>', translate('Namespace for local or remote delete'))
  .option('--registry <url>', translate('Registry URL'))
  .option('--token <token>', translate('API token'))
  .option('--json', translate('Output JSON'))
  .action((coordinate: string, options: RemoveCommandOptions & { agent?: string | string[] }) => {
    return runCommand(() => removeCommand(coordinate, { ...options, agent: toArray(options.agent) }), Boolean(options.json))
  })

cli
  .command('doctor', translate('Scan project into inventory, or diagnose read-only with --health'))
  .option('--health', translate('Run read-only health diagnosis instead of inventory maintenance'))
  .option('--offline', translate('Skip all network checks (requires --health)'))
  .option('--registry <url>', translate('Registry URL (requires --health)'))
  .option('--token <token>', translate('API token override (requires --health)'))
  .option('--json', translate('Output JSON'))
  .action((options: HealthCommandOptions & { health?: boolean }) => {
    return runCommand(async () => {
      if (options.health !== undefined && options.health !== true) {
        throw new CliError('Use --health to select read-only diagnosis, or omit it for inventory maintenance.', EXIT.usage)
      }
      if (!options.health) {
        if (options.offline !== undefined || options.registry !== undefined || options.token !== undefined) {
          throw new CliError('doctor --offline, --registry and --token require --health', EXIT.usage)
        }
        return doctorCommand(options)
      }
      if (options.offline !== undefined && typeof options.offline !== 'boolean'
        || options.registry !== undefined && typeof options.registry !== 'string'
        || options.token !== undefined && typeof options.token !== 'string') {
        throw new CliError('Invalid doctor health options; use ai-asset help doctor.', EXIT.usage)
      }
      const result = await healthCommand(options)
      process.exitCode = result.exitCode
      return result.output
    }, Boolean(options.json))
  })

cli
  .command('publish <path>', translate('Publish a local skill package'))
  .option('--namespace <slug>', translate('Namespace'))
  .option('--visibility <v>', translate('Visibility (public|namespace-only|private)'))
  .option('--changelog <text>', translate('Release notes for this version (max 4000 characters)'))
  .option('--skill-id <id>', translate('Update this exact Skill record instead of resolving the slug'))
  .option('--version-bump <type>', translate('PATCH: compatible fixes (default); MINOR: compatible features; MAJOR: breaking changes'))
  .option('--dry-run', translate('Validate without publishing'))
  .option('--registry <url>', translate('Registry URL'))
  .option('--token <token>', translate('API token'))
  .option('--json', translate('Output JSON'))
  .action((path: string, options: PublishCommandOptions) => {
    // cac coerces numeric-looking option values (e.g. --changelog 2 -> 2, --changelog 1.10 -> 1.1).
    const changelog = rawStringOption(process.argv.slice(2), '--changelog')
    return runCommand(() => publishCommand(path, {
      ...options,
      changelog,
      skillId: rawStringOption(process.argv.slice(2), '--skill-id', '--skillId')
    }), Boolean(options.json))
  })

cli.help(sections => sections.map(section => ({
  ...section,
  ...(section.title ? { title: translate(section.title) } : {}),
  // These fragments are supplied by cac, rather than command or user content.
  body: section.title === 'Options' ? section.body
    .replace('Display this message', translate('Display this message'))
    .replace(/\(default: ([^)]+)\)/g, (_match, value: string) => translate('(default: {0})', value)) : section.body
})))

if (import.meta.main) {
  const args = process.argv.slice(2)
  if (args.length === 1 && (args[0] === '--version' || args[0] === '-v')) {
    await runCommand(() => versionCommand([]))
  } else {
    const json = isJsonRequested(args)
    const unknownCommand = readUnknownCommand(args)
    if (unknownCommand) {
      exitUnknownCommand(unknownCommand, json)
    }
    try {
      cli.parse(process.argv)
    } catch (error) {
      handleCliParseError(error, json)
    }
  }
}
