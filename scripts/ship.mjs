
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'


const run = (cmd, args, options = {}) =>
  execFileSync(cmd, args, {
    stdio: 'inherit',
    ...options,
  })

const out = (cmd, args) =>
  execFileSync(cmd, args, {
    encoding: 'utf8',
  }).trim()

const runNpm = (args) => {
  if (process.platform === 'win32') {
    run('cmd.exe', ['/d', '/s', '/c', 'npm.cmd', ...args])
  } else {
    run('npm', args)
  }
}


const fail = (message) => {
  console.error(`\n${message}\n`)
  process.exit(1)
}

const isTagPresent = (tag) =>
  out('git', ['tag', '-l', tag]) === tag

// Make sure this is a Git repository.
if (!existsSync('.git')) {
  fail('This folder is not a Git repository. Check UPDATES.md.')
}

// Make sure GitHub remote exists.
let remote = ''

try {
  remote = out('git', ['remote', 'get-url', 'origin'])
} catch {
  fail('No GitHub remote named origin was found.')
}

// Make sure we are on a branch.
let branch = ''

try {
  branch = out('git', ['branch', '--show-current'])
} catch {
  fail('Could not determine the current Git branch.')
}

if (!branch) {
  fail('You are in detached HEAD mode. Switch to your release branch first.')
}

// Read current package version.
const pkg = JSON.parse(readFileSync('package.json', 'utf8'))

if (!/^\d+\.\d+\.\d+$/.test(pkg.version)) {
  fail(`Invalid package version: ${pkg.version}`)
}

const [major, minor, patch] = pkg.version.split('.').map(Number)
const arg = process.argv[2] ?? 'patch'

let next

if (/^\d+\.\d+\.\d+$/.test(arg)) {
  next = arg
} else if (arg === 'major') {
  next = `${major + 1}.0.0`
} else if (arg === 'minor') {
  next = `${major}.${minor + 1}.0`
} else if (arg === 'patch') {
  next = `${major}.${minor}.${patch + 1}`
} else {
  fail('Usage: npm run ship, npm run ship -- minor, major, or 1.2.3')
}

const tagExists = (t) => {
  if (isTagPresent(t)) return true
  try {
    return out('git', ['ls-remote', '--tags', 'origin', `refs/tags/${t}`, `refs/tags/${t}^{}`]) !== ''
  } catch {
    fail('Could not check GitHub tags. Check your internet connection and remote access.')
  }
}

// An exact version you typed must be free. An automatic bump simply moves on to the next free number,
// so a leftover tag from an earlier attempt never blocks a release.
if (/^\d+\.\d+\.\d+$/.test(arg)) {
  if (tagExists(`v${next}`)) fail(`Tag v${next} already exists. Choose a higher version.`)
} else {
  let [a, b, c] = next.split('.').map(Number)
  while (tagExists(`v${a}.${b}.${c}`)) c += 1
  next = `${a}.${b}.${c}`
}

const tag = `v${next}`

console.log(`\nPreparing release ${tag}…\n`)

// Run checks before changing version files.
try {
  runNpm(['run', 'typecheck'])
  runNpm(['test'])
} catch (error) {
  fail(
    `Checks failed. Nothing was released.\n\n${error.message}`
  )
}

// Update package.json.
pkg.version = next

writeFileSync(
  'package.json',
  JSON.stringify(pkg, null, 2) + '\n'
)

// Update package-lock.json if it exists.
if (existsSync('package-lock.json')) {
  const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'))

  lock.version = next

  if (lock.packages?.['']) {
    lock.packages[''].version = next
  }

  writeFileSync(
    'package-lock.json',
    JSON.stringify(lock, null, 2) + '\n'
  )
}

console.log(`\nCreating Git release ${tag}…\n`)

try {
  // Stage all project changes, including the version update.
  run('git', ['add', '-A'])

  // Check whether there is anything to commit.
  const status = out('git', ['status', '--porcelain'])

  if (status) {
    run('git', ['commit', '-m', `Release ${tag}`])
  } else {
    fail('No changes were found to commit. Release cancelled.')
  }

  // Create an annotated release tag.
  run('git', ['tag', '-a', tag, '-m', `Release ${tag}`])

  // Push the current branch.
  run('git', ['push', 'origin', 'HEAD'])

  // Push the release tag.
  run('git', ['push', 'origin', tag])

} catch (error) {
  fail(
    `Git release failed.\n\n` +
    `Error: ${error.message}\n\n` +
    `Your local files may already be committed or tagged.\n` +
    `Check with:\n` +
    `  git status\n` +
    `  git tag -l "${tag}"\n` +
    `  git log -1 --oneline`
  )
}

// Convert SSH GitHub URL into browser URL.
const repo = remote
  .replace(/\.git$/, '')
  .replace(/^git@github\.com:/, 'https://github.com/')

console.log(`
========================================
       NEXUS RELEASE SUCCESSFUL
========================================

Version: ${next}
Tag:     ${tag}
Branch:  ${branch}

GitHub Actions is building your installer.

Watch the build:
${repo}/actions

When the build finishes, installed copies
of NEXUS can receive the ${next} update.

========================================
`)
