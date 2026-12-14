import React from 'react'
import './a-auth.css'

export default function RequireLogin({ children, message }) {
  const [authed, setAuthed] = React.useState(() => !!localStorage.getItem('sts_token'))
  React.useEffect(() => {
    const f = () => setAuthed(!!localStorage.getItem('sts_token'))
    window.addEventListener('auth:change', f)
    return () => window.removeEventListener('auth:change', f)
  }, [])
  if (authed) return children
  return (
    <div className="glass a-lock">
      <div className="a-lock-ic" aria-hidden="true">🔒</div>
      <div className="a-lock-t">
        <strong>Sign in to continue</strong>
        <p className="muted">{message || 'This action needs an account. Browsing and search stay open to everyone.'}</p>
      </div>
      <button className="btn btn-primary" onClick={() => window.dispatchEvent(new CustomEvent('auth:open'))}>Sign in</button>
    </div>
  )
}
