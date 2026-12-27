import { execFileSync } from 'node:child_process'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ESLint } from 'eslint'
import { parseNameStatus } from '../../ops/ci/classify-changes.mjs'
import preferObservableUiTest from './eslint/prefer-observable-ui-test.mjs'

const client = dirname(fileURLToPath(new URL('../package.json', import.meta.url)))
const rule = 'nodia/prefer-observable-ui-test'
const testPath = /^nodia-client\/src\/test\/.+\.test\.tsx?$/

export const testQualityConfig = {
  files: ['src/test/**/*.test.{ts,tsx}'],
  plugins: { nodia: { rules: { 'prefer-observable-ui-test': preferObservableUiTest } } },
  rules: { [rule]: 'warn' },
}

export function changedTestPaths(diff, untracked = []) {
  const changed = parseNameStatus(diff).flatMap(({ status, paths }) => {
    const target = paths.at(-1)
    if (status === 'D' || (status === 'R100' && testPath.test(paths[0]))) return []
    return [target]
  })
  return [...new Set([...changed, ...untracked].filter(path => testPath.test(path)))]
    .map(path => path.slice('nodia-client/'.length))
    .sort()
}

async function main() {
  const git = (...args) => execFileSync('git', ['-C', client, ...args], { windowsHide: true })
  const base = process.argv[2]
  const baseSha = (base
    ? git('rev-parse', '--verify', '--end-of-options', `${base}^{commit}`)
    : git('merge-base', 'HEAD', 'origin/development')).toString().trim()
  const diff = git('diff', '--no-ext-diff', '--no-textconv', '--name-status', '-z', '--find-renames', baseSha, '--')
  const untracked = git('ls-files', '--full-name', '--others', '--exclude-standard', '-z', '--', 'src/test')
    .toString().split('\0')
  const tests = changedTestPaths(diff, untracked)
  if (!tests.length) {
    console.log('No hay archivos de pruebas de Client nuevos o modificados.')
    return
  }

  const eslint = new ESLint({ cwd: client, overrideConfig: [testQualityConfig] })
  const results = await eslint.lintFiles(tests)
  // The regular lint step remains responsible for all other diagnostics.
  const warnings = results.flatMap(result => result.messages
    .filter(message => message.ruleId === rule)
    .map(message => `${result.filePath}:${message.line}:${message.column} warning ${message.message} [${rule}]`))
  for (const warning of warnings) console.warn(warning)
  console.log(`ESLint revisó ${tests.length} archivo(s) de pruebas de Client. Avisos de calidad: ${warnings.length}.`)
}

if (import.meta.main) await main()
