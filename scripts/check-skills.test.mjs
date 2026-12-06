import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { checkRepo } from './check-skills.mjs'

function makeFixture(mutate) {
  const dir = mkdtempSync(join(tmpdir(), 'skills-lint-test-'))
  mkdirSync(join(dir, 'skills/primitive-demo/references'), { recursive: true })
  writeFileSync(
    join(dir, 'README.md'),
    '# Demo\n```bash\nnpx skills add primitivedotdev/skills --skill primitive-demo\n```\n',
  )
  writeFileSync(
    join(dir, 'skills/primitive-demo/SKILL.md'),
    '---\nname: primitive-demo\ndescription: Demo skill.\n---\n\n# Demo\n\nSee [guide](references/guide.md#usage).\n',
  )
  writeFileSync(
    join(dir, 'skills/primitive-demo/references/guide.md'),
    '# Guide\n\n## Usage\n\n```bash\nprimitive whoami\n```\n',
  )
  mutate?.(dir)
  try {
    return checkRepo(dir)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

test('passes on a valid minimal skills repo', () => {
  assert.deepEqual(makeFixture(), [])
})

test('catches frontmatter name mismatch and missing description', () => {
  const problems = makeFixture((dir) => {
    writeFileSync(join(dir, 'skills/primitive-demo/SKILL.md'), '---\nname: wrong-name\n---\n# Demo\n')
  })
  assert.ok(problems.some((p) => p.includes('does not match directory')))
  assert.ok(problems.some((p) => p.includes('missing a non-empty description')))
})

test('catches orphan reference files', () => {
  const problems = makeFixture((dir) => {
    writeFileSync(join(dir, 'skills/primitive-demo/references/orphan.md'), '# Orphan\n')
  })
  assert.ok(problems.some((p) => p.includes('orphan reference references/orphan.md')))
})

test('catches README --skill drift', () => {
  const problems = makeFixture((dir) => {
    writeFileSync(join(dir, 'README.md'), 'npx skills add primitivedotdev/skills --skill primitive-ghost\n')
  })
  assert.ok(problems.some((p) => p.includes('missing --skill primitive-demo')))
  assert.ok(problems.some((p) => p.includes('unknown skill "primitive-ghost"')))
})

test('catches broken relative links and anchors', () => {
  const problems = makeFixture((dir) => {
    writeFileSync(
      join(dir, 'skills/primitive-demo/SKILL.md'),
      '---\nname: primitive-demo\ndescription: Demo.\n---\n[a](references/guide.md#missing) [b](references/nope.md)\n',
    )
  })
  assert.ok(problems.some((p) => p.includes('broken heading anchor')))
  assert.ok(problems.some((p) => p.includes('broken relative link')))
})

test('catches unknown bolded cross-skill references', () => {
  const problems = makeFixture((dir) => {
    writeFileSync(
      join(dir, 'skills/primitive-demo/references/guide.md'),
      '# Guide\n\n## Usage\n\nUse **primitive-nonexistent**.\n',
    )
  })
  assert.ok(problems.some((p) => p.includes('unknown skill "**primitive-nonexistent**"')))
})

test('catches secret-hygiene and bad-flag violations in fenced blocks', () => {
  const problems = makeFixture((dir) => {
    writeFileSync(
      join(dir, 'skills/primitive-demo/references/guide.md'),
      [
        '# Guide',
        '## Usage',
        '```bash',
        'primitive agent working set "doing work"',
        'primitive emails wait --timeout 300 --json',
        'primitive agent connect --status',
        'primitive send --api-key sk_live_123',
        'npx -y primitive@latest agent connect https://app.primitive.dev/connect#token=abc',
        '```',
      ].join('\n'),
    )
  })
  assert.ok(problems.some((p) => p.includes('work claim as CLI arg')))
  assert.ok(problems.some((p) => p.includes('emails wait --timeout 300 --json')))
  assert.ok(problems.some((p) => p.includes('agent connect --status')))
  assert.ok(problems.some((p) => p.includes('--api-key')))
  assert.ok(problems.some((p) => p.includes('#token=')))
})
