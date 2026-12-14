// Thin API client. All calls return parsed JSON or throw Error(message).
async function req(method, url, body) {
  const headers = {}
  if (body) headers['Content-Type'] = 'application/json'
  const tok = getToken()
  if (tok) headers['Authorization'] = 'Bearer ' + tok
  const r = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined })
  let data = null
  try { data = await r.json() } catch { /* ignore */ }
  if (!r.ok) {
    const msg = (data && (data.detail?.toString() || data.error)) || `Request failed (${r.status})`
    if (r.status === 401 && tok && !url.startsWith('/api/auth/login')) { setToken(null); throw new Error('Your session expired. Please sign in again.') }
    if (r.status === 401) throw new Error(url.startsWith('/api/auth/login') ? msg : 'Please sign in to do this.')
    if (r.status === 403) throw new Error(/permission|read-only|Admin/i.test(msg) ? msg : 'You do not have permission to do that.')
    throw new Error(msg)
  }
  return data
}
export const getToken = () => localStorage.getItem('sts_token')
export const setToken = (t) => { if (t) localStorage.setItem('sts_token', t); else localStorage.removeItem('sts_token'); window.dispatchEvent(new CustomEvent('auth:change')) }
export const api = {
  // auth: signup/login -> {token,user:{id,name,email,role}}; me -> {user}|401
  signup: (p) => req('POST', '/api/auth/signup', p),            // {name,email,password}
  login: (p) => req('POST', '/api/auth/login', p),              // {email,password}
  me: () => req('GET', '/api/auth/me'),
  logout: () => req('POST', '/api/auth/logout'),
  // chatbot: {message,history:[{role,content}],branch?} -> {reply,sources:[{id,name,score}],no_match,suggestions:[str]}
  chat: (p) => req('POST', '/api/chat', p),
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
  updateApp: (id, b) => req('PUT', `/api/applications/${encodeURIComponent(id)}`, b),
  deleteApp: (id) => req('DELETE', `/api/applications/${encodeURIComponent(id)}`),
  adminUsers: () => req('GET', '/api/admin/users'),
  adminSetRole: (id, role) => req('PATCH', `/api/admin/users/${encodeURIComponent(id)}`, { role }),
  adminDeleteUser: (id) => req('DELETE', `/api/admin/users/${encodeURIComponent(id)}`),
  audit: (limit = 100) => req('GET', `/api/audit?limit=${limit}`),
  roles: () => req('GET', '/api/auth/roles'),
  saveThreshold: (v) => req('POST', '/api/threshold', { no_match: v }),
}
export const BRANCH_COLORS = { Mechanical: '#ff6b2c', Civil: '#ffc233', Electrical: '#19d3c5', Electronics: '#4da3ff', Chemical: '#7ddc4f', Computer: '#ff4d6d' }


