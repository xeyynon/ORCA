// The standing rules as checks, so a decided rule cannot quietly stop being true.
// Each check reads source files. A rule test that has never failed has not been shown to test anything:
// when you add one, put the bug back once and watch it fail.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { measureTokens } from './contrast.ts'
import { THEME_COLOR } from './theme.ts'
import { declarations, themesFromCss } from './contrast.ts'

const SRC = fileURLToPath(new URL('..', import.meta.url))
const COMPONENTS = join(SRC, 'components')

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p, out)
    else out.push(p)
  }
  return out
}
const rel = (p: string) => relative(SRC, p).replaceAll('\\', '/')
const read = (p: string) => readFileSync(p, 'utf8')
const inComponents = (ext: RegExp) => walk(COMPONENTS).filter((p) => ext.test(p))

/** Canvas art that draws pixels directly and cannot use CSS variables. Listed so the exception is visible and finite. */
const COLOUR_EXCEPTIONS = new Set(['components/organisms/DebrisBackdrop/DebrisBackdrop.tsx'])

function offenders(files: string[], pattern: RegExp, except: ReadonlySet<string> = new Set()): string[] {
  const bad: string[] = []
  for (const f of files) {
    if (except.has(rel(f))) continue
    read(f).split('\n').forEach((line, i) => { if (pattern.test(line)) bad.push(`${rel(f)}:${i + 1}  ${line.trim().slice(0, 90)}`) })
  }
  return bad
}

test('every colour pair in tokens.css meets its contrast minimum, in both themes', () => {
  const css = read(join(SRC, 'styles/tokens.css'))
  const failing = measureTokens(css).filter((m) => !m.pass).map((m) => `${m.theme} ${m.fg} on ${m.bg}: ${m.ratio.toFixed(2)} < ${m.min}`)
  assert.deepEqual(failing, [])
})

test('no literal colours in component files: every colour is a token (rules.md §4)', () => {
  const files = inComponents(/\.(css|tsx|ts)$/)
  assert.deepEqual(offenders(files, /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(|\boklch\(|\boklab\(/, COLOUR_EXCEPTIONS), [])
})

test('the colour exception list only names files that still exist', () => {
  for (const f of COLOUR_EXCEPTIONS) assert.doesNotThrow(() => statSync(join(SRC, f)), f)
})

test('no !important in component styles (rules.md §1.6)', () => {
  assert.deepEqual(offenders(inComponents(/\.css$/), /!important/), [])
})

/** A thick coloured bar down one side of a box (border or inset shadow): banned by the owner (rules.md §11.21). */
const SIDE_STRIPE = /border-(left|right|inline-start|inline-end)\s*:\s*([2-9]|\d{2,})px|box-shadow\s*:[^;]*inset\s+-?([2-9]|\d{2,})px\s+0/

test('no coloured side stripes on boxes (rules.md §11.21)', () => {
  assert.deepEqual(offenders(inComponents(/\.css$/), SIDE_STRIPE), [])
})

/**
 * A background TINTED with a status hue (a colour-mix of ok/warn/bad/risk, or an *-bg tint) behind words: status goes
 * on the word and its SignalMark, never a fill (UI-13/UI-22). Solid marks (chart segments, track markers) are graphics, allowed.
 */
const STATUS_FILL = /(background|-bg\s*:)[^;]*color-mix\([^;]*var\(--(ok|warn|bad|risk-[a-z]+)\)|background[^;]*--(ok|warn|bad)-bg/

test('no status colour used as a fill (audit 2026-11-15 #3)', () => {
  assert.deepEqual(offenders(inComponents(/\.css$/), STATUS_FILL), [])
})

/** Typed arrows and carets used as UI (→ ← › ▲ ▼, or their CSS escapes): use an SVG icon from Icon (UI-17, UI-49). */
const TYPED_ARROW = /[→←›▲▼]|\\2192|\\2190|\\203A|\\25B2|\\25BC/

test('no typed arrow or caret glyphs in components (audit 2026-11-15 #7)', () => {
  assert.deepEqual(offenders(inComponents(/\.(tsx|css)$/), TYPED_ARROW), [])
})

/** px sizes set by font-size or the font shorthand ("font: 600 10px/15px"). */
const FONT_PX = /font(?:-size)?\s*:[^;]*?(\d+(?:\.\d+)?)px/g

test('no text smaller than 11 px in component styles (audit 2026-11-15 #8)', () => {
  const bad: string[] = []
  for (const f of inComponents(/\.css$/)) {
    read(f).split('\n').forEach((line, i) => {
      for (const m of line.matchAll(FONT_PX)) if (Number(m[1]) < 11) bad.push(`${rel(f)}:${i + 1}  ${m[0]}`)
    })
  }
  assert.deepEqual(bad, [])
})

test('one component per file (rules.md §1)', () => {
  const bad = inComponents(/\.tsx$/).filter((f) => (read(f).match(/^export (default )?(function|class) [A-Z]/gm) ?? []).length > 1).map(rel)
  assert.deepEqual(bad, [])
})

test('each component lives in a folder of its own name, with styles named after it', () => {
  const bad: string[] = []
  for (const f of inComponents(/\.(tsx|css)$/)) {
    const parts = rel(f).split('/')
    const file = parts[parts.length - 1].replace(/\.(tsx|css)$/, '')
    const folder = parts[parts.length - 2]
    if (file !== folder) bad.push(rel(f))
  }
  assert.deepEqual(bad, [])
})

test('components never fetch or touch storage; data comes in as props (rules.md §1.2)', () => {
  assert.deepEqual(offenders(inComponents(/\.tsx$/), /\bfetch\(|apiFetch|localStorage|sessionStorage/), [])
})

test('text from outside is shown as text, never as HTML', () => {
  const files = walk(SRC).filter((p) => /\.(ts|tsx)$/.test(p) && !/\.test\.ts$/.test(p))
  assert.deepEqual(offenders(files, /innerHTML|outerHTML|insertAdjacentHTML|dangerouslySetInnerHTML|document\.write\(|\beval\(|new Function\(/), [])
})

test('a lower level never imports a higher one: atoms < molecules < organisms < views', () => {
  const bad: string[] = []
  const rule: Record<string, RegExp> = {
    atoms: /from '(\.\.\/\.\.\/|@\/components\/)(molecules|organisms|views)\//,
    molecules: /from '(\.\.\/\.\.\/|@\/components\/)(organisms|views)\//,
    organisms: /from '(\.\.\/\.\.\/|@\/components\/)views\//,
  }
  for (const f of inComponents(/\.tsx$/)) {
    const level = rel(f).split('/')[1]
    const re = rule[level]
    if (re) read(f).split('\n').forEach((line, i) => { if (re.test(line)) bad.push(`${rel(f)}:${i + 1}`) })
  }
  assert.deepEqual(bad, [])
})

test('the browser theme-color matches the page background token, in both themes', () => {
  const t = themesFromCss(read(join(SRC, 'styles/tokens.css')))
  assert.equal(THEME_COLOR.dark.toLowerCase(), t.dark['--bg-canvas'].toLowerCase())
  assert.equal(THEME_COLOR.light.toLowerCase(), t.light['--bg-canvas'].toLowerCase())
})

test('index.html repeats the theme-color values: they must equal THEME_COLOR', () => {
  const html = read(join(SRC, '../index.html'))
  assert.ok(html.includes(`content="${THEME_COLOR.dark}"`), 'the meta tag holds the dark colour')
  assert.ok(html.includes(`'${THEME_COLOR.light}'`) && html.includes(`'${THEME_COLOR.dark}'`), 'the inline script holds both colours')
})

test('base styles keep a visible focus ring and honour reduced motion (rules.md §7)', () => {
  const base = read(join(SRC, 'styles/base.css'))
  assert.match(base, /^:focus-visible\s*\{[^}]*outline:\s*\d+px solid/m)
  assert.match(base, /prefers-reduced-motion:\s*reduce/)
})

test('declarations helper still reads the real tokens file', () => {
  assert.ok(Object.keys(declarations(read(join(SRC, 'styles/tokens.css')))).length > 50)
})

test('both logo files exist at both sizes, and the stylesheet shows one per theme with no backdrop chip', () => {
  for (const f of ['logo-320.png', 'logo-320-light.png', 'logo-640.png', 'logo-640-light.png']) assert.doesNotThrow(() => statSync(join(SRC, '../public', f)), f)
  const t = themesFromCss(read(join(SRC, 'styles/tokens.css')))
  assert.deepEqual([t.dark['--logo-on-dark-display'], t.dark['--logo-on-light-display']], ['block', 'none'])
  assert.deepEqual([t.light['--logo-on-dark-display'], t.light['--logo-on-light-display']], ['none', 'block'])
  assert.equal(t.light['--logo-backdrop'], undefined)
})

test('no "word(s)" plurals in components: count with plural() (audit 2026-11-15)', () => {
  // A whole lowercase word before "(s)": "object(s)", not code such as String(s) or map((s) => …).
  assert.deepEqual(offenders(inComponents(/\.tsx$/), /\b[a-z]+\(s\)/), [])
})

test('one spelling for the catalog and for CelesTrak in app code (audit 2026-11-18, P3)', () => {
  // Ask ORCA still ACCEPTS "catalogue" as typed input: those alias lines name it in quotes on purpose.
  const files = walk(SRC).filter((p) => /\.(ts|tsx)$/.test(p) && !/\.test\.ts$/.test(p))
  const bad = offenders(files, /\bcatalogue\b|\bCatalogue\b|Celestrak/).filter((o) => !/lib\/askOrca\.ts:\d+\s+('NORAD ID'|overview):/.test(o))
  assert.deepEqual(bad, [])
})

/*
 * No status dots (owner's choice 2026-12-03: Caution and warning). A round dot in a status colour said "something" on
 * every row whatever the state, and told states apart by colour alone. Now a normal state is a plain word with no mark
 * (UI-155), and a state that needs attention gets its own shape from lib/signal.ts beside its word (UI-152, UI-153).
 * These checks stop the dot coming back under another name.
 */

/** CSS with its comments blanked out, line breaks kept so line numbers still match. */
const stripCssComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '))

/** A class name that is a dot: "dot" or "dots" on its own or as one part of a BEM name (status-dot, badge__dot, dot--ok). */
const DOT_CLASS = /(^|[-_])dots?($|[-_])/i

/** Class names in a CSS file, with their line numbers (comments skipped). */
function cssClasses(css: string): { name: string; line: number }[] {
  const out: { name: string; line: number }[] = []
  stripCssComments(css).split('\n').forEach((text, i) => {
    for (const m of text.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)) out.push({ name: m[1], line: i + 1 })
  })
  return out
}

/** Words inside the string literals of the lines that set a class (className=… or cx(…)) in a TSX file. */
function tsxClasses(src: string): { name: string; line: number }[] {
  const out: { name: string; line: number }[] = []
  src.split('\n').forEach((text, i) => {
    if (!/className|\bcx\(/.test(text)) return
    for (const m of text.matchAll(/(['"`])(.*?)\1/g)) {
      for (const name of m[2].split(/[\s{}$()]+/)) if (name) out.push({ name, line: i + 1 })
    }
  })
  return out
}

// UI-152, UI-153 (owner's choice 2026-12-03: Caution and warning). Catches: a Dot or StepDots component folder, any
// import of one, and any class named like a dot (.dot, .status-dot, .badge__dot, .dot--ok) in component CSS or TSX.
test('no dot component or dot class name in components (UI-152, UI-153)', () => {
  const files = walk(COMPONENTS)
  const bad: string[] = []
  for (const f of files) {
    const r = rel(f)
    if (r.split('/').slice(0, -1).some((seg) => /^Dot|Dots?$/.test(seg))) bad.push(`${r}  (a dot component folder)`)
    if (/\.css$/.test(f)) for (const c of cssClasses(read(f))) { if (DOT_CLASS.test(c.name)) bad.push(`${r}:${c.line}  .${c.name}`) }
    if (/\.tsx$/.test(f)) {
      for (const c of tsxClasses(read(f))) if (DOT_CLASS.test(c.name)) bad.push(`${r}:${c.line}  class ${c.name}`)
      read(f).split('\n').forEach((line, i) => { if (/from '[^']*\/(Dot|StepDots)\/|\bimport\s*\{[^}]*\b(Dot|StepDots)\b/.test(line)) bad.push(`${r}:${i + 1}  imports a dot`) })
    }
  }
  assert.deepEqual(bad, [])
})

/** A radius that makes a small box round: 50%, 100%, the pill token or a huge px value, on its own (not per corner). */
const ROUND = /border-radius\s*:\s*(50%|100%|var\(--radius-pill\)|9{3,}px)\s*(;|$)/
/** A background in a status or risk colour (ok, warn, bad, risk-*, and their -ink / -bg variants). */
const STATUS_BG = /background(-color)?\s*:[^;]*var\(--(ok|warn|bad|risk-[a-z]+)(-[a-z]+)?\)/

/** The classes of the element a selector styles: the last compound of each comma-separated part. */
const subjectClasses = (selector: string) =>
  selector.split(',').flatMap((part) => [...(part.trim().split(/\s*[\s>+~]\s*/).pop() ?? '').matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]))

// UI-153, UI-155 (owner's choice 2026-12-03: Caution and warning). Reads whole rule blocks, not lines, and catches both
// forms of a round status mark: one rule that is round AND has a status background, and the way the old Dot atom did it,
// a round base class (.dot { border-radius: 50% }) whose modifier rules set the status colour (.dot--bad { background:
// var(--bad) }). A round mark in a neutral or accent colour (spinner, switch thumb, count bubble) is not a status mark.
test('no round mark in a status or risk colour in component CSS (UI-153, UI-155)', () => {
  const bad: string[] = []
  for (const f of inComponents(/\.css$/)) {
    const css = stripCssComments(read(f))
    const blocks = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
      selector: m[1].trim(), body: m[2], line: css.slice(0, (m.index ?? 0) + m[0].indexOf('{')).split('\n').length,
    }))
    const round = new Set(blocks.filter((b) => ROUND.test(b.body)).flatMap((b) => subjectClasses(b.selector)))
    for (const b of blocks) {
      if (!STATUS_BG.test(b.body)) continue
      const sameRule = ROUND.test(b.body)
      const modifierOfRound = subjectClasses(b.selector).some((c) => [...round].some((r) => c === r || c.startsWith(`${r}--`)))
      if (sameRule || modifierOfRound) bad.push(`${rel(f)}:${b.line}  ${b.selector}`)
    }
  }
  assert.deepEqual(bad, [])
})

// UI-153 (owner's choice 2026-12-03: Caution and warning). Legend keys are drawn like the mark they name (squares for
// points, line samples for lines); a round key reads as a status dot. Catches the old swatch--circle class, a shape of
// "circle" passed to any component, and 'circle' coming back into the Swatch kinds (then tsc lets kind="circle" through).
test('legend swatches are never circles (UI-153)', () => {
  const CIRCLE_KEY = /swatch--circle|\bshape\s*[=:]\s*\{?\s*['"`]circle['"`]/
  assert.deepEqual(offenders(inComponents(/\.(tsx|css)$/), CIRCLE_KEY), [])
  assert.doesNotMatch(read(join(COMPONENTS, 'atoms/Swatch/Swatch.tsx')), /['"`]circle['"`]/)
})

// UI-152, UI-155 (owner's choice 2026-12-03: Caution and warning). The four components that show a state draw its mark
// with SignalMark, and only the kind that signalFor(tone) gives or that the caller passed as `mark`, so a normal tone
// (ok, accent, neutral, medium, low, negligible) gets no mark. Catches a Dot coming back into any of them, a SignalMark
// with a hard-coded kind, and a kind picked without signalFor.
test('Badge, StatusIndicator, StatusField and Callout mark a state only through signalFor (UI-152, UI-155)', () => {
  for (const f of ['atoms/Badge/Badge.tsx', 'molecules/StatusIndicator/StatusIndicator.tsx', 'molecules/StatusField/StatusField.tsx', 'molecules/Callout/Callout.tsx']) {
    const src = read(join(COMPONENTS, f))
    assert.match(src, /^import \{ SignalMark \} from '[^']*\/SignalMark\/SignalMark'/m, `${f} imports SignalMark`)
    assert.doesNotMatch(src, /\bDot\b|StepDots|\/Dot\//, `${f} has no Dot`)
    assert.match(src, /\bsignalFor\(/, `${f} asks signalFor for the mark`)
    const kinds = [...src.matchAll(/<SignalMark\s+kind=\{([^}]*)\}/g)].map((m) => m[1].trim())
    assert.ok(kinds.length > 0, `${f} renders a SignalMark`)
    for (const k of kinds) {
      const ok = /^signalFor\(/.test(k) || (k === 'kind' && /const kind = mark !== undefined \? mark : signalFor\(tone\)/.test(src))
      assert.ok(ok, `${f}: SignalMark kind={${k}} must come from signalFor(tone) or the caller's mark`)
    }
  }
})
