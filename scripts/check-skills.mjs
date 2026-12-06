// Repo-wide structural lint for skills/** and README.md.
// Enforces invariants that prose alone cannot keep honest:
// 1. Every skills/<dir>/SKILL.md has valid frontmatter (name === dir, non-empty description).
// 2. README.md --skill <name> list matches the exact directories under skills/.
// 3. Every relative markdown link and #anchor in README.md and skills/**/*.md resolves.
// 4. Every skills/<name>/references/*.md file is linked from skills/<name>/SKILL.md.
// 5. Every bolded **primitive-<name>** skill reference resolves to an existing skill.
// 6. Fenced code blocks in skills/**/*.md obey secret-hygiene and known-bad-flag rules.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const slug = (heading) =>
  heading
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-')

export function extractAnchors(text) {
  const seen = new Map()
  const result = new Set()
  let fenced = false
  for (const line of text.split('\n')) {
    if (/^(```|~~~)/.test(line)) fenced = !fenced
    if (fenced) continue
    const heading = /^#{1,6}\s+(.*)$/.exec(line)
    if (!heading) continue
    const base = slug(heading[1])
    const count = seen.get(base) ?? 0
    seen.set(base, count + 1)
    result.add(count ? `${base}-${count}` : base)
  }
  return result
}

function parseFrontmatter(text) {
  if (!text.startsWith('---\n')) return null
  const end = text.indexOf('\n---', 4)
  if (end === -1) return null
  const raw = text.slice(4, end)
  const nameMatch = /^name:\s*(.+)$/m.exec(raw)
  const descMatch = /^description:\s*(.*)$/m.exec(raw)
  return {
    name: nameMatch ? nameMatch[1].trim().replace(/^["']|["']$/g, '') : '',
    hasDescription: Boolean(descMatch && (descMatch[1].trim().length > 0 || /^description:\s*[|>]-?\n\s+\S/m.test(raw))),
  }
}

function walkMarkdown(dir) {
  const files = []
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry.startsWith('.')) continue
    const full = join(dir, entry)
    const st = statSync(full)
    if (st.isDirectory()) files.push(...walkMarkdown(full))
    else if (entry.endsWith('.md')) files.push(full)
  }
  return files.sort()
}

function extractFencedBlocks(text) {
  const blocks = []
  const re = /^(```|~~~)([^\n]*)\n([\s\S]*?)^\1[ \t]*$/gm
  for (const m of text.matchAll(re)) {
    blocks.push({ lang: m[2].trim(), body: m[3] })
  }
  return blocks
}

export function checkRepo(rootDir) {
  const problems = []
  const skillsDir = join(rootDir, 'skills')
  if (!existsSync(skillsDir)) {
    return ['Missing skills/ directory']
  }

  const skillDirs = readdirSync(skillsDir)
    .filter((entry) => !entry.startsWith('.') && statSync(join(skillsDir, entry)).isDirectory())
    .sort()
  const skillSet = new Set(skillDirs)

  // 1. Frontmatter + orphan references check per skill
  for (const dir of skillDirs) {
    const skillFile = join(skillsDir, dir, 'SKILL.md')
    if (!existsSync(skillFile)) {
      problems.push(`skills/${dir} is missing SKILL.md`)
      continue
    }
    const text = readFileSync(skillFile, 'utf8')
    const fm = parseFrontmatter(text)
    if (!fm) {
      problems.push(`skills/${dir}/SKILL.md is missing YAML frontmatter`)
    } else {
      if (fm.name !== dir) {
        problems.push(`skills/${dir}/SKILL.md frontmatter name "${fm.name}" does not match directory "${dir}"`)
      }
      if (!fm.hasDescription) {
        problems.push(`skills/${dir}/SKILL.md frontmatter is missing a non-empty description`)
      }
    }

    const refsDir = join(skillsDir, dir, 'references')
    if (existsSync(refsDir)) {
      const refFiles = readdirSync(refsDir).filter((f) => f.endsWith('.md')).sort()
      for (const ref of refFiles) {
        const needle = `references/${ref}`
        if (!text.includes(needle)) {
          problems.push(`skills/${dir}/SKILL.md does not link orphan reference ${needle}`)
        }
      }
    }
  }

  // 2. README.md --skill <name> parity
  const readmePath = join(rootDir, 'README.md')
  if (existsSync(readmePath)) {
    const readme = readFileSync(readmePath, 'utf8')
    const listed = new Set([...readme.matchAll(/--skill\s+(primitive-[a-z0-9-]+)/g)].map((m) => m[1]))
    for (const dir of skillDirs) {
      if (!listed.has(dir)) {
        problems.push(`README.md install list is missing --skill ${dir}`)
      }
    }
    for (const name of listed) {
      if (!skillSet.has(name)) {
        problems.push(`README.md install list references unknown skill "${name}"`)
      }
    }
  }

  // 3, 4, 5, 6. Markdown links, cross-skill names, and fenced-block hygiene across README + skills/**
  const markdownFiles = [
    ...(existsSync(readmePath) ? [readmePath] : []),
    ...walkMarkdown(skillsDir),
  ]
  const anchorCache = new Map()
  const getAnchors = (filePath) => {
    if (!anchorCache.has(filePath)) {
      anchorCache.set(filePath, extractAnchors(readFileSync(filePath, 'utf8')))
    }
    return anchorCache.get(filePath)
  }

  for (const file of markdownFiles) {
    const rel = relative(rootDir, file)
    const text = readFileSync(file, 'utf8')
    const withoutCode = text.replace(/^(```|~~~)[\s\S]*?^\1[ \t]*$/gm, '')

    // Relative links and anchors
    for (const [, target] of withoutCode.matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^(?:[a-z]+:|\/\/)/i.test(target)) continue
      const [pathPart, anchor] = target.split('#')
      const resolved = pathPart ? resolve(dirname(file), pathPart) : file
      if (!existsSync(resolved)) {
        problems.push(`${rel}: broken relative link "${target}"`)
        continue
      }
      if (anchor !== undefined && !getAnchors(resolved).has(anchor)) {
        problems.push(`${rel}: broken heading anchor "${target}"`)
      }
    }

    if (!file.startsWith(skillsDir)) continue

    // Cross-skill bolded references (**primitive-<name>**)
    for (const [, refSkill] of withoutCode.matchAll(/\*\*(primitive-[a-z0-9-]+)\*\*/g)) {
      if (!skillSet.has(refSkill)) {
        problems.push(`${rel}: references unknown skill "**${refSkill}**"`)
      }
    }

    // Fenced code-block secret hygiene and known bad CLI flags
    for (const block of extractFencedBlocks(text)) {
      if (/agent working set\s+"/.test(block.body)) {
        problems.push(`${rel}: fenced block passes work claim as CLI arg; use --stdin or --value-file`)
      }
      if (/emails wait --timeout 300 --json/.test(block.body)) {
        problems.push(`${rel}: fenced block uses invalid flag "emails wait --timeout 300 --json"`)
      }
      if (/agent connect --status/.test(block.body)) {
        problems.push(`${rel}: fenced block uses "agent connect --status" without --profile`)
      }
      if (/primitive\s+[^\n]*--api-key\b/.test(block.body)) {
        problems.push(`${rel}: fenced block passes --api-key on CLI argv; use PRIMITIVE_API_KEY env var`)
      }
      if (/^\s*(?:npx\s+-y\s+primitive|primitive|curl)\b[^\n]*#token=/m.test(block.body)) {
        problems.push(`${rel}: fenced block passes #token= as a CLI argument; pass invitation on stdin`)
      }
    }
  }

  return problems
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..')
  const problems = checkRepo(rootDir)
  if (problems.length > 0) {
    for (const p of problems) console.error(p)
    process.exit(1)
  }
  console.log('Skill checks passed.')
}
