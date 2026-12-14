// Export helpers: CSV, text/markdown download, project blueprint (Markdown + printable HTML).
function triggerDownload(filename, blob) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

const csvCell = (v) => {
  if (v === null || v === undefined) return ''
  const s = typeof v === 'object' ? JSON.stringify(v) : String(v)
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
}

export function downloadCsv(filename, rows) {
  rows = rows || []
  const keys = []
  rows.forEach((r) => Object.keys(r || {}).forEach((k) => { if (!keys.includes(k)) keys.push(k) }))
  const lines = [keys.map(csvCell).join(',')]
  rows.forEach((r) => lines.push(keys.map((k) => csvCell(r?.[k])).join(',')))
  // BOM so Excel reads UTF-8 correctly
  triggerDownload(filename, new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }))
}

export function downloadText(filename, text, mime = 'text/markdown') {
  triggerDownload(filename, new Blob([text], { type: mime + ';charset=utf-8' }))
}

const slug = (s) => String(s || 'blueprint').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'blueprint'

export function buildBlueprintMd({ query, result, project, roadmap } = {}) {
  const q = query || {}
  const r = result || {}
  const p = project || {}
  const title = p.title || r.name || 'Project Blueprint'
  const id = r.id ? ` [${r.id}]` : ''
  const L = []
  L.push(`# ${title}`, '')
  L.push(`**Topic:** ${q.topic || '-'}  `)
  L.push(`**Branch:** ${q.branch || '-'}  `)
  L.push(`**Level:** ${q.level || '-'}  `)
  L.push(`**Time available:** ${q.weeks ? q.weeks + ' weeks' : '-'}`, '')
  L.push('## Linked application', '')
  L.push(`**${r.name || '-'}**${id}`)
  if (r.branches?.length) L.push(`Branches: ${r.branches.join(', ')}`)
  if (r.what_it_does) L.push('', r.what_it_does)
  if (r.score != null) L.push('', `Match score: ${Number(r.score).toFixed(2)}${r.confidence ? ` (${r.confidence} confidence)` : ''}`)
  L.push('', '## Why it matters', '')
  L.push(r.explanation || r.what_it_does || 'Connects the chosen topic to a real engineering application.')
  if (r.evidence) L.push('', `> Evidence: ${typeof r.evidence === 'string' ? r.evidence : JSON.stringify(r.evidence)}${id}`)
  if (r.concepts?.length) L.push('', `Key concepts: ${r.concepts.join(', ')}`)
  L.push('', '## What to build', '', p.what_to_build || '-')
  L.push('', '## Scope', '', `${p.days ? p.days + ' days' : q.weeks ? q.weeks + ' weeks' : '-'}`)
  const tools = p.tools?.length ? p.tools : roadmap?.tech_stack
  L.push('', '## Tools', '')
  if (tools?.length) tools.forEach((t) => L.push(`- ${t}`)); else L.push('-')
  L.push('', '## Data', '', p.dataset || r.data_used || '-')
  if (r.technique) L.push('', `Technique: ${r.technique}`)
  L.push('', '## Milestones', '')
  if (roadmap?.milestones?.length) {
    roadmap.milestones.forEach((m) => {
      L.push(`### Week ${m.week}: ${m.goal || ''}`)
      ;(m.tasks || []).forEach((t) => L.push(`- [ ] ${t}`))
      L.push('')
    })
  } else L.push('_No roadmap generated._', '')
  L.push('## Evaluation idea', '', 'Compare your result against a simple baseline on held-out data (or a hand-checked set of cases) and report one clear metric with its limitations.')
  L.push('', '## Definition of done', '', roadmap?.definition_of_done || 'A working demo, a short report, and a reproducible README.')
  L.push('', '## Citations', '')
  L.push(r.id ? `- [${r.id}] ${r.name || ''}` : '- (no record id)')
  ;(r.related || []).forEach((x) => x?.id && L.push(`- [${x.id}] ${x.name || ''}`))
  L.push('', '---', '_Generated from the local dataset; example uses are illustrative._', '')
  return L.join('\n')
}

export function exportBlueprintMd(args = {}) {
  const md = buildBlueprintMd(args)
  const t = args.project?.title || args.result?.name
  downloadText(`blueprint-${slug(t)}.md`, md, 'text/markdown')
  return md
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function mdToHtml(md) {
  const out = []
  let list = false
  const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/_(.+?)_/g, '<i>$1</i>')
  md.split('\n').forEach((ln) => {
    const li = ln.match(/^- (\[ \] )?(.*)/)
    if (li) { if (!list) { out.push('<ul>'); list = true } out.push(`<li>${li[1] ? '☐ ' : ''}${inline(li[2])}</li>`); return }
    if (list) { out.push('</ul>'); list = false }
    let m
    if ((m = ln.match(/^(#{1,3}) (.*)/))) out.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`)
    else if (ln.startsWith('> ')) out.push(`<blockquote>${inline(ln.slice(2))}</blockquote>`)
    else if (ln.startsWith('---')) out.push('<hr/>')
    else if (ln.trim()) out.push(`<p>${inline(ln)}</p>`)
  })
  if (list) out.push('</ul>')
  return out.join('\n')
}

export function printBlueprint(args = {}) {
  const md = buildBlueprintMd(args)
  const w = window.open('', '_blank')
  if (!w) return false
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(args.project?.title || 'Blueprint')}</title>
<style>body{font:14px/1.55 Segoe UI,Arial,sans-serif;max-width:760px;margin:32px auto;padding:0 20px;color:#111}
h1{font-size:26px;border-bottom:2px solid #333;padding-bottom:6px}h2{font-size:18px;margin-top:22px;color:#234}h3{font-size:15px}
blockquote{border-left:3px solid #999;margin:8px 0;padding-left:10px;color:#444}ul{padding-left:20px}li{margin:2px 0}</style></head>
<body>${mdToHtml(md)}<script>window.onload=function(){setTimeout(function(){window.print()},250)}<\/script></body></html>`)
  w.document.close()
  return true
}
