// Thin API client. All calls return parsed JSON or throw Error(message).
async function req(method, url, body) {
  const r = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined })
  let data = null
  try { data = await r.json() } catch { /* ignore */ }
  if (!r.ok) throw new Error((data && (data.detail?.toString() || data.error)) || `Request failed (${r.status})`)
  return data
}
export const api = {
  meta: () => req('GET', '/api/meta'),
  search: (p) => req('POST', '/api/search', p),            // {branch,topic,details,level,weeks,explain}
  graph: () => req('GET', '/api/graph'),                   // {nodes:[{id,label,type,branch?,branches?}],edges:[{from,to,kind,w?}]}
  syllabus: (p) => req('POST', '/api/syllabus', p),        // {branch,text}
  compare: (p) => req('POST', '/api/compare', p),          // {a_branch,a_topic,b_branch,b_topic}
  roadmap: (p) => req('POST', '/api/roadmap', p),          // {app_id,project_title,what_to_build,level,weeks}
  addApp: (p) => req('POST', '/api/applications', p),
  draftApp: (text) => req('POST', '/api/applications/draft', { text }),
  listApps: () => req('GET', '/api/applications'),
  gaps: () => req('GET', '/api/unanswered'),
  clearGaps: () => req('DELETE', '/api/unanswered'),
  gapDraft: (p) => req('POST', '/api/gaps/draft', p),      // {branch,topic} -> {draft}
  evalRun: () => req('GET', '/api/eval'),                  // see backend contract
  saveThreshold: (v) => req('POST', '/api/threshold', { no_match: v }),
}
export const BRANCH_COLORS = { Mechanical: '#ff6b2c', Civil: '#ffc233', Electrical: '#19d3c5', Electronics: '#4da3ff', Chemical: '#7ddc4f', Computer: '#ff4d6d' }
