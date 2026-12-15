import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { ArrowRight, Building2, CircleCheck, Eye, EyeOff, Headset, LockKeyhole, Mail, Network, Phone, UserRound, Save } from 'lucide-react'
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import api, { authorization } from './services/api'
import { useAction } from './services/useApi'
import { unregisterPush } from './services/notificationChannels'
import './Dashboard.css'
import './Tickets.css'
import './App.css'
import './Theme.css'
import brandImage from './assets/supportdesk-brand.png'

const Dashboard = lazy(() => import('./Dashboard'))
const sessionKey = 'supportdesk.token'

function errorMessage(error) {
  return error.response?.data?.message || 'Le serveur est momentanément inaccessible. Réessayez dans un instant.'
}

function Layout({ children }) {
  return (
    <div className="auth-page">
      <header className="auth-header">
        <Link className="wordmark" to="/" aria-label="Accueil SupportDesk">
          <span className="brand-icon"><Headset size={18} aria-hidden="true" /></span>
          SupportDesk
        </Link>
      </header>
      <main className="auth-shell">
        <div className="main-panel">{children}</div>
        <aside className="brand-panel">
          <div className="brand-copy">
            <h2>Votre espace d’assistance</h2>
            <p>Créez une demande, échangez avec le support et suivez sa résolution.</p>
          </div>
          <div className="brand-art" aria-hidden="true"><img src={brandImage} alt="" decoding="async" /></div>
        </aside>
      </main>
    </div>
  )
}

function Field({ name, label, icon: Icon, type = 'text', error, hint, ...props }) {
  const [show, setShow] = useState(false)
  const password = type === 'password'
  const description = [hint && `${name}-hint`, error && `${name}-error`].filter(Boolean).join(' ')

  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <div className="field-control">
        <Icon size={17} aria-hidden="true" />
        <input id={name} name={name} type={show ? 'text' : type}
          aria-invalid={Boolean(error)} aria-describedby={description || undefined} {...props} />
        {password && (
          <button type="button" className="password-toggle" onClick={() => setShow(!show)}
            aria-label={show ? `Masquer : ${label}` : `Afficher : ${label}`}>
            {show ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
          </button>
        )}
      </div>
      {hint && <p className="field-note" id={`${name}-hint`}>{hint}</p>}
      {error && <p className="field-error" id={`${name}-error`} role="alert">{error[0]}</p>}
    </div>
  )
}

function AuthForm({ register = false, onLogin }) {
  const navigate = useNavigate()
  const { state } = useLocation()
  const [query] = useSearchParams()
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [errors, setErrors] = useState({})
  const [accountType, setAccountType] = useState('individual')

  async function submit(event) {
    event.preventDefault()
    if (busy) return

    const data = Object.fromEntries(new FormData(event.currentTarget))
    data.email = data.email.trim()
    if (register) {
      data.name = data.name.trim()
      data.phone = data.phone.trim() || null
      if (data.password !== data.password_confirmation) {
        setNotice('')
        setErrors({ password_confirmation: ['Les mots de passe ne correspondent pas.'] })
        return
      }
    }

    setBusy(true)
    setNotice('')
    setErrors({})
    try {
      if (register) {
        const response = await api.post('/auth/register', data)
        navigate('/login', {
          replace: true,
          state: { email: data.email, message: response.data.message },
        })
      } else {
        const response = await api.post('/auth/login', data)
        onLogin(response.data)
      }
    } catch (error) {
      const fieldErrors = error.response?.data?.errors
      if (fieldErrors) setErrors(fieldErrors)
      else setNotice(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={register ? 'auth-content auth-register' : 'auth-content'}>
      <div className="page-icon">{register ? <UserRound size={21} aria-hidden="true" /> : <LockKeyhole size={21} aria-hidden="true" />}</div>
      <h1>{register ? 'Créer un compte' : 'Connexion'}</h1>
      {query.get('email-verified') === '1' && !register && <p className="notice success" role="status">Votre adresse e-mail a été vérifiée.</p>}
      {state?.message && !register && <p className="notice success" role="status">{state.message}</p>}
      {notice && <p className="notice error" role="alert">{notice}</p>}
      <form onSubmit={submit}>
        {register && <fieldset className="auth-account-type" aria-describedby={errors.account_type ? 'account-type-error' : undefined}>
          <legend>Type de compte</legend>
          <div className="auth-account-options">
            <label><input type="radio" name="account_type" value="individual" checked={accountType === 'individual'}
              onChange={(event) => setAccountType(event.target.value)} /><UserRound size={17} aria-hidden="true" /> Client individuel</label>
            <label><input type="radio" name="account_type" value="company" checked={accountType === 'company'}
              onChange={(event) => setAccountType(event.target.value)} /><Building2 size={17} aria-hidden="true" /> Entreprise</label>
          </div>
          {errors.account_type && <p id="account-type-error" className="field-error" role="alert">{errors.account_type[0]}</p>}
        </fieldset>}
        {register && <div className="auth-field-grid">
          <Field name="name" label="Nom complet" icon={UserRound} autoComplete="name"
            placeholder="Camille Martin" required maxLength={150} error={errors.name} />
          <Field name="phone" label="Téléphone " icon={Phone} type="tel" autoComplete="tel"
            placeholder="+212 6 00 00 00 00" maxLength={30} error={errors.phone} />
        </div>}
        <Field name="email" label="Adresse e-mail" icon={Mail} type="email" autoComplete="username"
          placeholder="vous@exemple.fr" defaultValue={register ? '' : state?.email} required maxLength={255} error={errors.email} />
        {register && accountType === 'company' && <div className="auth-field-grid auth-company-fields">
          <Field name="company_name" label="Nom de l’entreprise" icon={Building2} autoComplete="organization"
            placeholder="Ex. Atlas Industrie" required maxLength={150} error={errors.company_name} />
          <Field name="department_name" label="Département ou service " icon={Network}
            placeholder="Ex. Comptabilité" maxLength={150} error={errors.department_name} />
        </div>}
        <Field name="password" label="Mot de passe" icon={LockKeyhole} type="password"
          autoComplete={register ? 'new-password' : 'current-password'} placeholder="Votre mot de passe"
          hint={register ? '8 caractères minimum, avec majuscule, minuscule, chiffre et symbole.' : undefined}
          required minLength={register ? 8 : undefined} maxLength={register ? 72 : 255} error={errors.password} />
        {register && (
          <Field name="password_confirmation" label="Confirmer le mot de passe" icon={LockKeyhole}
            type="password" autoComplete="new-password" placeholder="Saisissez à nouveau votre mot de passe"
            required maxLength={72} error={errors.password_confirmation} />
        )}
        {!register && <Link className="auth-recovery-link" to="/forgot-password">Mot de passe oublié ?</Link>}
        <button className="primary-button" disabled={busy} type="submit">
          {busy ? 'Veuillez patienter…' : register ? 'Créer mon compte' : 'Se connecter'}
          <ArrowRight size={18} aria-hidden="true" />
        </button>
      </form>
      <p className="form-switch">
        {register ? 'Vous avez déjà un compte ?' : 'Vous n’avez pas encore de compte ?'}{' '}
        <Link to={register ? '/login' : '/register'}>{register ? 'Se connecter' : 'Créer un compte'}</Link>
      </p>
    </div>
  )
}

function RecoveryForm({ reset = false }) {
  const [query] = useSearchParams()
  const navigate = useNavigate()
  const [notice, setNotice] = useState('')
  const action = useAction(null, () => {})
  const token = query.get('token')

  function submit(event) {
    event.preventDefault()
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    action.run({ method: 'post', url: reset ? '/auth/reset-password' : '/auth/forgot-password', data: reset ? { ...fields, token } : fields },
      (response) => {
        if (reset) navigate('/login', { replace: true, state: { message: response.message } })
        else setNotice(response.message)
      })
  }

  return <div className="auth-content">
    <div className="page-icon"><LockKeyhole size={21} aria-hidden="true" /></div>
    <h1>{reset ? 'Nouveau mot de passe' : 'Mot de passe oublié'}</h1>
    <p className="subtitle">{reset ? 'Choisissez un nouveau mot de passe.' : 'Demandez un lien de réinitialisation.'}</p>
    {notice && <p className="notice success" role="status">{notice}</p>}
    {action.error && <p className="notice error" role="alert">{action.error}</p>}
    {reset && !token ? <p className="notice error" role="alert">Le lien de réinitialisation est incomplet.</p> : (
      <form onSubmit={submit}>
        <Field name="email" label="Adresse e-mail" type="email" icon={Mail} required defaultValue={query.get('email') ?? ''} />
        {reset && <>
          <Field name="password" label="Nouveau mot de passe" type="password" icon={LockKeyhole} autoComplete="new-password" required minLength={8} maxLength={72} />
          <Field name="password_confirmation" label="Confirmer le mot de passe" type="password" icon={LockKeyhole} autoComplete="new-password" required minLength={8} maxLength={72} />
        </>}
        <button className="primary-button" disabled={action.busy} type="submit">{reset ? 'Réinitialiser le mot de passe' : 'Envoyer le lien'}</button>
      </form>
    )}
    <p className="form-switch"><Link to="/login">Retour à la connexion</Link></p>
  </div>
}

function Account({ user, token, onChange, onExpired }) {
  const profile = useAction(token, onExpired)
  const password = useAction(token, onExpired)
  const verification = useAction(token, onExpired)
  const [verificationMessage, setVerificationMessage] = useState('')
  const [saved, setSaved] = useState(false)

  function saveProfile(event) {
    event.preventDefault()
    setSaved(false)
    const form = event.currentTarget
    const data = Object.fromEntries(new FormData(form))
    if (data.email.trim() === user.email) delete data.email
    if (!data.current_password) delete data.current_password
    profile.run({ method: 'put', url: '/auth/profile', data }, (response) => {
      form.elements.current_password.value = ''
      onChange(response.user)
      setSaved(true)
    })
  }

  return <div className="account-layout">
    <section className="dash-panel management-directory account-panel">
      <div className="dash-panel-header"><h2><UserRound size={19} aria-hidden="true" /> Profil</h2></div>
      {(user.role || user.company || user.department) && <dl className="account-membership">
        {user.role && <div><dt>Rôle</dt><dd>{user.role.name}</dd></div>}
        {user.company && <div><dt>Entreprise</dt><dd>{user.company.name}</dd></div>}
        {user.department && <div><dt>Département ou service</dt><dd>{user.department.name}</dd></div>}
      </dl>}
      <form className="workspace-form workspace-body" onSubmit={saveProfile}>
        {saved && <p className="notice success" role="status">Profil enregistré.</p>}
        {profile.error && <p className="notice error" role="alert">{profile.error}</p>}
        <label>Nom complet<input name="name" autoComplete="name" maxLength={150} defaultValue={user.name} required /></label>
        <label>Adresse e-mail<input name="email" type="email" autoComplete="email" maxLength={255} defaultValue={user.email} required /></label>
        <label>Téléphone (facultatif)<input name="phone" type="tel" autoComplete="tel" maxLength={30} defaultValue={user.phone ?? ''} /></label>
        <label>Mot de passe actuel (pour modifier l’e-mail)<input name="current_password" type="password" autoComplete="current-password" /></label>
        <button className="ticket-button" type="submit" disabled={profile.busy}><Save size={15} aria-hidden="true" /> Enregistrer le profil</button>
      </form>
      <div className="workspace-body account-verification">
        {verificationMessage && <p role="status">{verificationMessage}</p>}
        {verification.error && <p role="alert" className="notice error">{verification.error}</p>}
        <div className="workspace-actions">
          {user.email_verified_at ? <span className="dash-badge dash-badge-green account-email-status"><CircleCheck size={15} aria-hidden="true" /> Adresse e-mail vérifiée</span>
            : <>
              <span className="dash-badge account-email-status">Adresse e-mail à vérifier</span>
              <button className="ticket-button ticket-link-button" type="button" disabled={verification.busy} onClick={() => verification.run(
                { method: 'post', url: '/auth/email/resend' }, (response) => setVerificationMessage(response.message),
              )}><Mail size={15} aria-hidden="true" /> Vérifier mon adresse e-mail</button>
            </>}
        </div>
      </div>
    </section>
    <section className="dash-panel management-directory account-panel">
      <div className="dash-panel-header"><h2><LockKeyhole size={19} aria-hidden="true" /> Mot de passe</h2></div>
      <form className="workspace-form workspace-body" onSubmit={(event) => {
        event.preventDefault()
        password.run({ method: 'put', url: '/auth/password', data: Object.fromEntries(new FormData(event.currentTarget)) }, onExpired)
      }}>
        {password.error && <p className="notice error" role="alert">{password.error}</p>}
        <label>Mot de passe actuel<input name="current_password" type="password" autoComplete="current-password" required /></label>
        <label>Nouveau mot de passe<input name="password" type="password" autoComplete="new-password" minLength={8} maxLength={72} required /></label>
        <label>Confirmer le nouveau mot de passe<input name="password_confirmation" type="password" autoComplete="new-password" minLength={8} maxLength={72} required /></label>
        <button className="ticket-button" type="submit" disabled={password.busy}><LockKeyhole size={15} aria-hidden="true" /> Changer le mot de passe</button>
      </form>
    </section>
  </div>
}

function SignedInRedirect() {
  const { state } = useLocation()
  const from = typeof state?.from === 'string' ? state.from : ''
  const destination = from.startsWith('/dashboard/') || from.split('?')[0] === '/dashboard' ? from : '/dashboard'

  return <Navigate to={destination} replace />
}

function SignInRedirect() {
  const { pathname, search } = useLocation()

  return <Navigate to="/login" replace state={{ from: pathname + search }} />
}

function App() {
  const [token, setToken] = useState(() => sessionStorage.getItem(sessionKey))
  const [user, setUser] = useState(null)
  const [restoreError, setRestoreError] = useState('')

  const clearSession = useCallback(() => {
    sessionStorage.removeItem(sessionKey)
    setUser(null)
    setToken(null)
    setRestoreError('')
  }, [])

  useEffect(() => {
    if (!token || user) return

    const controller = new AbortController()
    api.get('/auth/me', { ...authorization(token), signal: controller.signal })
      .then(({ data }) => setUser(data.user))
      .catch((error) => {
        if (controller.signal.aborted) return
        if ([401, 403].includes(error.response?.status)) clearSession()
        else setRestoreError(errorMessage(error))
      })
    return () => controller.abort()
  }, [clearSession, token, user])

  function signIn(data) {
    sessionStorage.setItem(sessionKey, data.token)
    setToken(data.token)
    setUser(data.user)
  }

  async function signOut() {
    await unregisterPush(token).catch(() => {})
    try {
      await api.post('/auth/logout', null, authorization(token))
    } catch (error) {
      if (![401, 403].includes(error.response?.status)) throw error
    }
    clearSession()
  }

  return (
    <BrowserRouter>
      {token && !user ? (
        <Layout>
          <div className="auth-content">
            <h1>Tableau de bord</h1>
            {restoreError ? (
              <>
                <p className="notice error" role="alert">{restoreError}</p>
                <button className="primary-button" type="button" onClick={() => window.location.reload()}>
                  Réessayer
                </button>
              </>
            ) : <p className="subtitle" role="status">Chargement de votre session…</p>}
          </div>
        </Layout>
      ) : (
        <Routes>
          <Route path="/login" element={user ? <SignedInRedirect /> : <Layout><AuthForm key="login" onLogin={signIn} /></Layout>} />
          <Route path="/register" element={user ? <Navigate to="/dashboard" replace /> : <Layout><AuthForm key="register" register /></Layout>} />
          <Route path="/forgot-password" element={<Layout><RecoveryForm key="forgot" /></Layout>} />
          <Route path="/reset-password" element={<Layout><RecoveryForm key="reset" reset /></Layout>} />
          <Route path="/compte" element={<Navigate to="/dashboard/compte" replace />} />
          <Route path="/dashboard/:section?/:itemId?" element={user ? (
            <Suspense fallback={<main className="dash-content" role="status">Chargement de votre espace…</main>}>
              <Dashboard user={user} token={token} onExpired={clearSession} onLogout={signOut} account={<Account user={user} token={token} onChange={setUser} onExpired={clearSession} />} />
            </Suspense>
          ) : <SignInRedirect />} />
          <Route path="*" element={<Navigate to={user ? '/dashboard' : '/login'} replace />} />
        </Routes>
      )}
    </BrowserRouter>
  )
}

export default App
