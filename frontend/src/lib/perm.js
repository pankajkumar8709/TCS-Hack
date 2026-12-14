import { useCallback, useEffect, useState } from 'react'
import { api, getToken } from '../api.js'

// One shared auth state for every component, so the landing gate, header and pages agree.
let current = { user: null, loading: !!getToken() }
let inflight = null
const subs = new Set()
const publish = (s) => { current = s; subs.forEach((f) => f(s)) }

function refresh() {
  if (!getToken()) { inflight = null; publish({ user: null, loading: false }); return Promise.resolve() }
  const p = api.me().then((r) => r.user, () => null).then((user) => { if (inflight === p) publish({ user, loading: false }) })
  inflight = p
  return p
}

let started = false
function ensureStarted() {
  if (started) return
  started = true
  window.addEventListener('auth:change', refresh)
  refresh()
}

// Permission-aware auth state. UI gates on can('perm'), never on role strings.
export function usePermissions() {
  const [state, setState] = useState(current)
  useEffect(() => {
    ensureStarted()
    subs.add(setState); setState(current)
    return () => { subs.delete(setState) }
  }, [])
  const perms = state.user?.permissions || []
  const can = useCallback((p) => perms.includes(p), [state.user]) // eslint-disable-line react-hooks/exhaustive-deps
  return { user: state.user, role: state.user?.role || 'guest', loading: state.loading, can }
}
