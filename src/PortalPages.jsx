import { lazy, Suspense, useEffect, useId, useRef, useState } from 'react'
import { ArrowLeft, BarChart3, Bell, BookOpen, Building2, Download, Settings, UserPlus, Archive, ArrowRight, CalendarDays, Check, Pencil, Plus, Power, RefreshCw, RotateCcw, Save, Search, Trash2, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import AddDepartment, { AddCompany } from './AddDepartment'
import { downloadBlob, useAction, useSection } from './services/useApi'
import { isPushEnabled, registerPush, supportsPush, unregisterPush } from './services/notificationChannels'

const TicketTrend = lazy(() => import('./TicketTrend'))

function Panel({ title, icon: Icon, children }) {
  return <section className="dash-panel workspace-section">
    <div className="dash-panel-header"><h2><Icon size={19} aria-hidden="true" /> {title}</h2></div>
    <div className="workspace-body">{children}</div>
  </section>
}

function State({ request, children }) {
  if (request.error) return <p role="alert">{request.error} <button className="dash-text-button" onClick={request.reload}><RefreshCw size={15} aria-hidden="true" /> Réessayer</button></p>
  if (!request.data) return <p role="status">Chargement…</p>
  return children
}

function Failure({ action }) {
  return action.error && <p className="notice error" role="alert">{action.error}</p>
}

const companiesPath = '/dashboard/entreprises'

export function Companies({ token, onExpired }) {
  const companies = useSection('/companies', token, onExpired)
  const clients = companies.data?.data.filter((company) => company.id !== companies.data.internal_company_id) ?? []

  return <Panel title="Liste des entreprises" icon={Building2}>
    <div className="workspace-actions">
      <AddCompany token={token} onExpired={onExpired} onCreated={companies.reload} />
    </div>
    <State request={companies}>
      {clients.length ? <ul className="portal-list" aria-label="Entreprises clientes">{clients.map((company) => (
        <li key={company.id}>
          <strong>{company.name}</strong>
          <Link className="dash-panel-link" to={companiesPath + '/' + company.id} aria-label={`Voir l’entreprise ${company.name}`}>
            Voir l’entreprise
          </Link>
        </li>
      ))}</ul> : <p className="workspace-muted">Aucune entreprise cliente enregistrée.</p>}
    </State>
  </Panel>
}

export function CompanyDetails({ companyId, token, onExpired, admin }) {
  const validId = /^[1-9]\d*$/.test(companyId)
  const request = useSection(validId ? '/companies/' + companyId : null, token, onExpired, true)
  const company = request.data?.data
  const action = useAction(token, onExpired)
  const [editingId, setEditingId] = useState(null)

  function changeDepartment(method, department, data) {
    action.run({ method, url: '/departments/' + department.id, data }, () => {
      setEditingId(null)
      request.reload()
    })
  }

  return <Panel title={company?.name ?? 'Fiche entreprise'} icon={Building2}>
    {admin && <Link className="dash-panel-link" to={companiesPath}><ArrowLeft size={16} aria-hidden="true" /> Retour aux entreprises</Link>}
    {!validId ? <p>Entreprise introuvable.</p> : <State request={request}>
      {company ? <>
        <h3>Départements et services</h3>
        <Failure action={action} />
        <div className="workspace-actions">
          <AddDepartment company={company} token={token} onExpired={onExpired} onCreated={request.reload} />
        </div>
        {company.departments.length ? <ul className="portal-list" aria-label="Départements et services">{company.departments.map((department) => (
          <li key={department.id}>
            {editingId === department.id ? <form className="workspace-form admin-create-form" onSubmit={(event) => {
              event.preventDefault()
              changeDepartment('put', department, Object.fromEntries(new FormData(event.currentTarget)))
            }}>
              <label>Nom du département ou service<input name="name" defaultValue={department.name} required maxLength={150} /></label>
              <label>Description<textarea name="description" defaultValue={department.description ?? ''} rows={2} /></label>
              <div className="workspace-actions">
                <button className="ticket-button" disabled={action.busy}><Save size={15} aria-hidden="true" /> Enregistrer</button>
                <button type="button" className="dash-text-button" disabled={action.busy} onClick={() => setEditingId(null)}><X size={15} aria-hidden="true" /> Annuler</button>
              </div>
            </form> : <>
              <span><strong>{department.name}</strong>{department.description && <small>{department.description}</small>}
                <small>{department.is_active ? 'Actif' : 'Inactif'}</small>
              </span>
              <div className="workspace-actions">
                <button type="button" className="dash-text-button" disabled={action.busy}
                  aria-label={`Modifier ${department.name}`} onClick={() => setEditingId(department.id)}><Pencil size={15} aria-hidden="true" /> Modifier</button>
                <button type="button" className="dash-text-button" disabled={action.busy}
                  aria-label={`Supprimer ${department.name}`} onClick={() => {
                    if (window.confirm(`Retirer « ${department.name} » de la liste des services ? Les anciens tickets garderont ce service.`)) {
                      changeDepartment('delete', department)
                    }
                  }}><Trash2 size={15} aria-hidden="true" /> Supprimer</button>
              </div>
            </>}
          </li>
        ))}</ul> : <p className="workspace-muted">Aucun département ni service pour cette entreprise.</p>}
      </> : <p>Entreprise introuvable.</p>}
    </State>}
  </Panel>
}

function Pagination({ page, last, onPage }) {
  if (!last || last < 2) return null
  return <nav className="workspace-actions" aria-label="Pagination">
    <button className="dash-text-button" disabled={page === 1} onClick={() => onPage(page - 1)}><ArrowLeft size={15} aria-hidden="true" /> Page précédente</button>
    <span>Page {page} / {last}</span>
    <button className="dash-text-button" disabled={page >= last} onClick={() => onPage(page + 1)}><ArrowRight size={15} aria-hidden="true" /> Page suivante</button>
  </nav>
}

const percent = ({ on_time, completed }) => completed ? `${Math.round(on_time * 100 / completed)} % · ${on_time}/${completed}` : '—'

export function Reports({ token, onExpired, individual }) {
  const [filters, setFilters] = useState('')
  const request = useSection('/dashboard/statistics' + filters, token, onExpired)
  const categories = useSection('/categories?per_page=100', token, onExpired)
  const departments = useSection(individual ? null : '/departments', token, onExpired)
  const [group, setGroup] = useState('by_status')
  const action = useAction(token, onExpired)
  const data = request.data?.data

  return <Panel title="Indicateurs de tickets" icon={BarChart3}>
    <form className="workspace-form" onSubmit={(event) => {
      event.preventDefault()
      const dates = new URLSearchParams(new FormData(event.currentTarget))
      for (const [key, value] of Array.from(dates)) if (!value) dates.delete(key)
      setFilters('?' + dates)
    }}>
      <div className="workspace-scores">
        <label>Du<input name="from" type="date" /></label><label>Au<input name="to" type="date" /></label>
        <label>Catégorie<select name="category_id"><option value="">Toutes</option>
          {categories.data?.data.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
        {!individual && <label>Département<select name="department_id"><option value="">Tous</option>
          {departments.data?.data.map((department) => <option key={department.id} value={department.id}>
            {department.name}{department.company && ' · ' + department.company.name}
          </option>)}</select></label>}
      </div>
      <div className="workspace-actions">
        <button className="ticket-button"><CalendarDays size={15} aria-hidden="true" /> Appliquer la période</button>
        {['CSV', 'XLSX', 'PDF'].map((format) => <button className="ticket-button ticket-link-button" type="button"
          key={format} disabled={action.busy} onClick={() => {
            const extension = format.toLowerCase()
            action.run({ method: 'get', url: '/reports/tickets.' + extension + filters, responseType: 'blob' },
              (blob) => downloadBlob(blob, 'tickets-supportdesk.' + extension))
          }}><Download size={16} /> Exporter {format}</button>)}
      </div>
    </form>
    <Failure action={action} />
    <State request={request}>
      {data && <>
        <dl className="ticket-meta">
          <div><dt>Total</dt><dd>{data.total}</dd></div>
          <div><dt>Ouverts</dt><dd>{data.open}</dd></div>
          <div><dt>En retard</dt><dd>{data.overdue}</dd></div>
          <div><dt>Sans affectation</dt><dd>{data.unassigned}</dd></div>
          <div><dt>Réponses dans les délais</dt><dd>{percent(data.response_sla)}</dd></div>
          <div><dt>Résolutions dans les délais</dt><dd>{percent(data.resolution_sla)}</dd></div>
          <div><dt>Réponse moyenne</dt><dd>{data.average_response_minutes == null ? '—' : `${data.average_response_minutes.toLocaleString('fr-FR')} min`}</dd></div>
          <div><dt>Résolution moyenne</dt><dd>{data.average_resolution_minutes == null ? '—' : `${data.average_resolution_minutes.toLocaleString('fr-FR')} min`}</dd></div>
          <div><dt>Évaluation moyenne</dt><dd>{data.rating_count ? `${Number(data.rating_average).toLocaleString('fr-FR')} / 5 · ${data.rating_count}` : '—'}</dd></div>
        </dl>
        {data.monthly.length > 0 && <Suspense fallback={<p className="workspace-muted" role="status">Chargement du graphique…</p>}>
          <TicketTrend data={data.monthly} />
        </Suspense>}
        <div className="workspace-form"><label>Répartition<select value={group} onChange={(event) => setGroup(event.target.value)}>
          <option value="by_status">Par statut</option><option value="by_priority">Par priorité</option>
          <option value="by_category">Par catégorie</option>{!individual && <option value="by_department">Par département</option>}
        </select></label></div>
        {data[group].length ? <ul className="portal-list">{data[group].map((item) => <li key={item.id ?? 'none'}>
          <strong>{item.name ?? 'Non renseigné'}</strong><span>{item.total}</span></li>)}</ul> : <p className="workspace-muted">Aucun ticket sur cette période.</p>}
      </>}
    </State>
  </Panel>
}

function BrowserNotifications({ token, pushKey }) {
  const [active, setActive] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const supported = supportsPush()

  useEffect(() => {
    if (!pushKey || !supported) return
    let ignore = false
    isPushEnabled(token).then((value) => {
      if (!ignore) setActive(value)
    }).catch(() => {})
    return () => { ignore = true }
  }, [pushKey, supported, token])

  if (!pushKey || !supported) return null

  async function toggle() {
    setBusy(true)
    setMessage('')
    try {
      if (active) await unregisterPush(token)
      else await registerPush(pushKey, token)
      setActive(!active)
    } catch (error) {
      setMessage(error.response?.data?.message || error.message || 'Impossible de modifier les notifications du navigateur.')
    } finally {
      setBusy(false)
    }
  }

  return <div className="workspace-form">
    <button className="ticket-button ticket-link-button" type="button" disabled={busy} onClick={toggle}>
      {active ? 'Désactiver les notifications du navigateur' : 'Activer les notifications du navigateur'}
    </button>
    {message && <p className="notice error" role="alert">{message}</p>}
  </div>
}

export function Notifications({ token, onExpired, onRead, revision, realtime, pushKey }) {
  const [page, setPage] = useState(1)
  const request = useSection('/notifications?page=' + page, token, onExpired, false, realtime === 'online' ? null : 45_000, revision)
  const action = useAction(token, onExpired)
  const reload = () => onRead()

  return <Panel title="Centre de notifications" icon={Bell}>
    <p className="workspace-muted" role="status">{realtime === 'online' ? 'Notifications en temps réel' : 'Actualisation périodique'}</p>
    <BrowserNotifications token={token} pushKey={pushKey} />
    <Failure action={action} />
    <State request={request}>
      {request.data?.unread > 0 && <button className="ticket-button" disabled={action.busy}
        onClick={() => action.run({ method: 'patch', url: '/notifications/read-all' }, reload)}><Check size={15} aria-hidden="true" /> Tout marquer comme lu</button>}
      {request.data?.items.data.length
        ? <ul className="portal-list">{request.data.items.data.map((item) => (
          <li key={item.id}><span>
            <Link className="ticket-title-link" to={'/dashboard/tickets/' + item.data.ticket_id}><strong>{item.data.label}</strong></Link>
            <small>{item.data.reference} · {new Date(item.created_at).toLocaleDateString('fr-FR')}</small>
          </span>{!item.read_at && <button className="dash-text-button" disabled={action.busy} onClick={() => action.run({
            method: 'patch', url: '/notifications/' + item.id + '/read',
          }, reload)}><Check size={15} aria-hidden="true" /> Marquer comme lu</button>}</li>
        ))}</ul>
        : <p className="workspace-muted">Aucune notification.</p>}
      <Pagination page={page} last={request.data?.items.last_page} onPage={setPage} />
    </State>
  </Panel>
}

export function Knowledge({ user, token, onExpired }) {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState(null)
  const [editing, setEditing] = useState(false)
  const list = useSection('/knowledge?' + new URLSearchParams({ search, page }), token, onExpired)
  const selectedArticle = useSection(selected ? '/knowledge/' + selected : null, token, onExpired)
  const action = useAction(token, onExpired)
  const supervisor = ['admin', 'manager'].includes(user.role?.slug)
  const categories = useSection(supervisor && editing ? '/categories?is_active=1&per_page=100' : null, token, onExpired)
  const article = selectedArticle.data?.data

  function save(event) {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget))
    data.is_published = data.is_published === 'on'
    action.run({ method: selected ? 'put' : 'post', url: selected ? '/knowledge/' + selected : '/knowledge', data }, (response) => {
      setSelected(response.data.slug)
      setEditing(false)
      selectedArticle.reload()
      list.reload()
    })
  }

  return <Panel title="Base de connaissances" icon={BookOpen}>
    <Failure action={action} />
    {editing && <State request={categories}>
      <form className="workspace-form" onSubmit={save}>
        <label>Titre<input name="title" required maxLength={255} defaultValue={article?.title} /></label>
        <label>Catégorie<select name="category_id" required defaultValue={article?.category_id ?? ''}>
          <option value="" disabled>Choisir une catégorie</option>
          {categories.data?.data.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
        </select></label>
        <label>Contenu<textarea name="content" required rows={8} maxLength={30000} defaultValue={article?.content} /></label>
        <label className="workspace-check"><input name="is_published" type="checkbox" defaultChecked={article?.is_published} /> Publier</label>
        <div className="workspace-actions">
          <button className="ticket-button" disabled={action.busy}><Save size={15} aria-hidden="true" /> Enregistrer</button>
          <button type="button" className="dash-text-button" onClick={() => setEditing(false)}><X size={15} aria-hidden="true" /> Annuler</button>
        </div>
      </form>
    </State>}
    {!editing && selected && <State request={selectedArticle}>
      <button className="dash-text-button" onClick={() => setSelected(null)}><ArrowLeft size={15} aria-hidden="true" /> Retour aux articles</button>
      {article && <article className="portal-article"><h3>{article.title}</h3><p>{article.content}</p></article>}
      {article && supervisor && <button className="ticket-button" onClick={() => setEditing(true)}><Pencil size={15} aria-hidden="true" /> Modifier l’article</button>}
    </State>}
    {!selected && !editing && <>
      <form className="workspace-form" onSubmit={(event) => { event.preventDefault(); setPage(1); setSearch(new FormData(event.currentTarget).get('search').trim()) }}>
        <label>Rechercher un article<input name="search" type="search" maxLength={150} defaultValue={search} /></label>
        <div className="workspace-actions">
          <button className="ticket-button"><Search size={15} aria-hidden="true" /> Rechercher</button>
          {supervisor && <button type="button" className="ticket-button ticket-link-button" onClick={() => setEditing(true)}><Plus size={15} aria-hidden="true" /> Nouvel article</button>}
        </div>
      </form>
      <State request={list}>
        {list.data?.data.length ? <ul className="portal-list">{list.data.data.map((item) => (
          <li key={item.slug}><button className="dash-text-button" onClick={() => setSelected(item.slug)}>{item.title}</button>
            <small>{item.category?.name}{!item.is_published && ' · Brouillon'}</small></li>
        ))}</ul> : <p className="workspace-muted">Aucun article disponible.</p>}
        <Pagination page={page} last={list.data?.last_page} onPage={setPage} />
      </State>
    </>}
  </Panel>
}

const editableSettings = {
  registration_enabled: 'Inscriptions',
  auto_assignment_enabled: 'Affectation automatique',
  max_attachment_size_mb: 'Taille maximale des pièces jointes (Mo)',
  rating_enabled: 'Évaluations',
  rating_edit_hours: 'Délai de modification des évaluations (heures)',
  low_rating_threshold: 'Seuil d’alerte des notes faibles',
  email_notifications_enabled: 'Notifications par e-mail',
  database_notifications_enabled: 'Notifications internes',
  push_notifications_enabled: 'Notifications navigateur',
  sla_enabled: 'Suivi SLA',
  sla_warning_minutes: 'Préavis SLA (minutes)',
  tickets_per_page: 'Tickets par page',
}

export function Administration({ token, onExpired }) {
  const settings = useSection('/settings', token, onExpired)
  const [page, setPage] = useState(1)
  const [saved, setSaved] = useState(false)
  const audit = useSection('/audit?page=' + page, token, onExpired)
  const action = useAction(token, onExpired)

  return <>
    <Panel title="Paramètres de l’application" icon={Settings}>
      <Failure action={action} />
      {saved && <p className="notice success" role="status">Paramètres enregistrés.</p>}
      <State request={settings}>
        {settings.data && <form className="workspace-form" onSubmit={(event) => {
          event.preventDefault()
          setSaved(false)
          const fields = new FormData(event.currentTarget)
          const current = settings.data.data
          const values = Object.fromEntries(Object.keys(editableSettings).map((key) => [
            key, typeof current[key] === 'boolean' ? fields.has(key) : Number(fields.get(key)),
          ]))
          action.run({ method: 'patch', url: '/settings', data: { settings: values } }, () => { setSaved(true); settings.reload(); audit.reload() })
        }}>
          <div className="workspace-scores">{Object.entries(editableSettings).map(([key, label]) => (
            typeof settings.data.data[key] === 'boolean'
              ? <label className="workspace-check" key={key}><input type="checkbox" name={key} defaultChecked={settings.data.data[key]} />{label}</label>
              : <label key={key}>{label}<input type="number" name={key} required min="1" step={key === 'low_rating_threshold' ? '0.1' : '1'} defaultValue={settings.data.data[key]} /></label>
          ))}</div>
          <button className="ticket-button" disabled={action.busy}><Save size={15} aria-hidden="true" /> Enregistrer</button>
        </form>}
      </State>
    </Panel>
    <Panel title="Journal d’audit" icon={Settings}>
      <State request={audit}>
        {audit.data?.data.length ? <ul className="portal-list">{audit.data.data.map((item) => (
          <li key={item.id}><strong>{item.action}</strong><small>{item.user?.name || 'Système'} · {new Date(item.created_at).toLocaleString('fr-FR')}</small></li>
        ))}</ul> : <p className="workspace-muted">Aucun événement.</p>}
        <Pagination page={page} last={audit.data?.last_page} onPage={setPage} />
      </State>
    </Panel>
  </>
}

function AccountDepartmentFields({ companies, departments, role, current, currentCompanyId }) {
  const enterprise = role === 'company_client'
  const [companyId, setCompanyId] = useState(currentCompanyId ? String(currentCompanyId) : '')
  const internalId = companies.data?.internal_company_id
  const choice = enterprise ? companyId : String(internalId)
  const activeDepartments = departments.data?.data.filter((department) =>
    department.is_active && String(department.company_id) === choice
  ) ?? []

  if (!role || role === 'client') return null

  return <>
    {enterprise && <label>Entreprise<select name="company_id" required value={companyId} onChange={(event) => setCompanyId(event.target.value)}>
      <option value="">Choisir une entreprise</option>
      {companies.data?.data.filter((company) => company.id !== internalId)
        .map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
    </select></label>}
    <label>Département ou service
      <select key={choice} name="department_id"
        defaultValue={String(current?.company_id) === choice ? current?.id ?? '' : ''}>
        <option value="">{enterprise && !companyId ? 'Choisissez d’abord une entreprise' : 'Aucun département par défaut'}</option>
        {activeDepartments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
      </select>
    </label>
  </>
}

function SpecialtyFields({ active, selected = [] }) {
  const activeIds = new Set(active.map(({ id }) => id))
  const selectedIds = new Set(selected.map(({ id }) => id))
  const options = [...active, ...selected.filter(({ id }) => !activeIds.has(id))]

  return <fieldset className="technician-specialties">
    <legend>Spécialités</legend>
    {options.length ? <>
      <p className="workspace-muted">Cochez les spécialités du technicien.</p>
      <div className="technician-specialty-options">
        {options.map((category) => <label key={category.id}>
          <input type="checkbox" name="category_ids" value={category.id} defaultChecked={selectedIds.has(category.id)} />
          {category.name}{!activeIds.has(category.id) && ' (inactive)'}
        </label>)}
      </div>
    </> : <p className="workspace-muted">Aucune catégorie de support active.</p>}
  </fieldset>
}

const activeSpecialties = '/categories?is_active=1&per_page=100'

function NewUserForm({ id, roles, companies, departments, token, onExpired, onCreated, onCancel, technicianOnly = false }) {
  const action = useAction(token, onExpired)
  const [roleId, setRoleId] = useState('')
  const roleChoices = roles.data?.data ?? []
  const selectedRole = roleChoices.find((role) => technicianOnly ? role.slug === 'technician' : String(role.id) === roleId)
  const technician = selectedRole?.slug === 'technician'
  const specialties = useSection(technician ? activeSpecialties : null, token, onExpired, false, null, 0, true)

  function submit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const data = Object.fromEntries(form)
    data.department_id = data.department_id ? Number(data.department_id) : null
    if (technician) data.category_ids = form.getAll('category_ids').map(Number)
    action.run({ method: 'post', url: '/users', data }, onCreated)
  }

  return <section id={id} className="admin-create-form" aria-labelledby={id + '-heading'}>
    <h3 id={id + '-heading'}>{technicianOnly ? 'Nouveau technicien' : 'Nouvel utilisateur'}</h3>
    <State request={roles}>
        <form className="workspace-form" onSubmit={submit}>
          <Failure action={action} />
          <label>Nom complet<input name="name" autoComplete="off" required maxLength={150} /></label>
          <label>Adresse e-mail<input name="email" type="email" autoComplete="off" required maxLength={255} /></label>
          {technicianOnly
            ? <input type="hidden" name="role_id" value={selectedRole?.id ?? ''} />
            : <div className="workspace-scores">
            <label>Rôle<select name="role_id" required value={roleId} onChange={(event) => setRoleId(event.target.value)}>
              <option value="" disabled>Choisir un rôle</option>
              {roleChoices.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
            </select></label>
            <State request={companies}><State request={departments}>
              <AccountDepartmentFields key={selectedRole?.slug} companies={companies} departments={departments} role={selectedRole?.slug} />
            </State></State>
          </div>}
          {technician && <State request={specialties}>
            <SpecialtyFields active={specialties.data?.data ?? []} />
          </State>}
          <label>Mot de passe<input name="password" type="password" autoComplete="new-password" minLength={8} maxLength={72} required />
            <small className="workspace-muted">8 caractères minimum, avec majuscule, minuscule, chiffre et symbole.</small>
          </label>
          <label>Confirmer le mot de passe<input name="password_confirmation" type="password" autoComplete="new-password" minLength={8} maxLength={72} required /></label>
          <div className="workspace-actions">
            <button className="ticket-button" disabled={action.busy || (technicianOnly && !selectedRole)
              || (!technicianOnly && (!companies.data || !departments.data)) || (technician && !specialties.data?.data.length)}>
              <UserPlus size={15} aria-hidden="true" /> {technicianOnly ? 'Créer le technicien' : 'Créer l’utilisateur'}
            </button>
            <button className="dash-text-button" type="button" disabled={action.busy} onClick={onCancel}><X size={15} aria-hidden="true" /> Annuler</button>
          </div>
        </form>
    </State>
  </section>
}

export function CategoryForm({ category, token, onExpired, onSaved, onCancel }) {
  const formId = useId()
  const heading = useRef(null)
  const action = useAction(token, onExpired)

  useEffect(() => { heading.current?.focus() }, [])

  function submit(event) {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget))
    action.run({
      method: category ? 'put' : 'post',
      url: category ? '/categories/' + category.id : '/categories',
      data,
    }, onSaved)
  }

  return <section className="admin-create-form" aria-labelledby={formId}>
    <h3 id={formId} tabIndex={-1} ref={heading}>{category ? 'Modifier ' + category.name : 'Nouvelle catégorie'}</h3>
    <form className="workspace-form" onSubmit={submit}>
      <Failure action={action} />
      <label>Nom de la catégorie<input name="name" defaultValue={category?.name ?? ''} required maxLength={150} /></label>
      <label>Description (facultative)<textarea name="description" defaultValue={category?.description ?? ''} rows={3} maxLength={5000} /></label>
      <label>Couleur<input className="category-color" name="color" type="color" defaultValue={category?.color ?? '#2563eb'} /></label>
      <div className="workspace-actions">
        <button className="ticket-button" type="submit" disabled={action.busy}>
          <Save size={15} aria-hidden="true" /> {category ? 'Enregistrer les modifications' : 'Créer la catégorie'}
        </button>
        <button className="dash-text-button" type="button" disabled={action.busy} onClick={onCancel}><X size={15} aria-hidden="true" /> Annuler</button>
      </div>
    </form>
  </section>
}

export function AddTechnician({ token, onExpired, onCreated }) {
  const formId = useId()
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState('')
  const roles = useSection(open ? '/roles' : null, token, onExpired)

  return <div className="workspace-body">
    <button type="button" className="ticket-button" aria-expanded={open} aria-controls={formId}
      onClick={() => { setMessage(''); setOpen(!open) }}>
      <UserPlus size={17} aria-hidden="true" /> Ajouter un technicien
    </button>
    {message && <p className="notice success" role="status">{message}</p>}
    {open && <NewUserForm id={formId} roles={roles} technicianOnly token={token} onExpired={onExpired}
      onCancel={() => setOpen(false)} onCreated={(result) => {
        setMessage(result.message)
        setOpen(false)
        onCreated()
      }} />}
  </div>
}

export function EditTechnician({ technician, token, onExpired, onSaved, onCancel }) {
  const formId = useId()
  const heading = useRef(null)
  const path = '/users/' + technician.id
  const account = useSection(path, token, onExpired)
  const specialties = useSection(activeSpecialties, token, onExpired, false, null, 0, true)
  const action = useAction(token, onExpired)
  const user = account.data?.data

  useEffect(() => { heading.current?.focus() }, [])

  function submit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const data = Object.fromEntries(form)
    data.category_ids = form.getAll('category_ids').map(Number)
    action.run({ method: 'patch', url: path, data }, onSaved)
  }

  return <section className="workspace-body" aria-labelledby={formId}>
    <h3 id={formId} ref={heading} tabIndex={-1}>Modifier {technician.name}</h3>
    <State request={account}><State request={specialties}>
      {user && (user.role?.slug === 'technician' ? <form className="workspace-form admin-create-form" onSubmit={submit}>
        <Failure action={action} />
        <label>Nom complet<input name="name" defaultValue={user.name} required maxLength={150} /></label>
        <label>Adresse e-mail<input name="email" type="email" defaultValue={user.email} required maxLength={255} /></label>
        <label>Téléphone (facultatif)<input name="phone" type="tel" defaultValue={user.phone ?? ''} maxLength={30} /></label>
        <SpecialtyFields active={specialties.data?.data ?? []} selected={user.specialties} />
        <button type="submit" className="ticket-button" disabled={action.busy}><Save size={15} aria-hidden="true" /> Enregistrer les modifications</button>
      </form> : <p>Ce compte a changé de rôle.</p>)}
    </State></State>
    <button type="button" className="dash-text-button" disabled={action.busy} onClick={onCancel}><X size={15} aria-hidden="true" /> Annuler la modification</button>
  </section>
}

function AccountRoleForm({ selected, roles, companies, departments, modify, busy }) {
  const [roleId, setRoleId] = useState(String(selected.role?.id ?? ''))
  const choices = roles.data?.data ?? []
  const incomingCompany = selected.role?.slug !== 'company_client' &&
    choices.find((role) => String(role.id) === roleId)?.slug === 'company_client'

  return <form className="workspace-form" onSubmit={(event) => {
    event.preventDefault()
    modify('patch', '/users/' + selected.id + '/role', Object.fromEntries(new FormData(event.currentTarget)), 'Modifier le rôle de ce compte ?')
  }}>
    <label>Rôle<select name="role_id" value={roleId} onChange={(event) => setRoleId(event.target.value)} required>
      {choices.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
    </select></label>
    {incomingCompany && <State request={companies}><State request={departments}>
      <AccountDepartmentFields companies={companies} departments={departments} role="company_client" />
    </State></State>}
    <button className="ticket-button" disabled={busy || (incomingCompany && (!companies.data || !departments.data))}><Save size={15} aria-hidden="true" /> Enregistrer le rôle</button>
  </form>
}

export function Users({ token, onExpired, user }) {
  const formId = useId()
  const [creating, setCreating] = useState(false)
  const [creationMessage, setCreationMessage] = useState('')
  const [search, setSearch] = useState('')
  const [archived, setArchived] = useState(false)
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState(null)
  const request = useSection((archived ? '/users/archived' : '/users') + '?' + new URLSearchParams({ page, search }), token, onExpired)
  const roles = useSection('/roles', token, onExpired)
  const departments = useSection('/departments', token, onExpired)
  const companies = useSection('/companies', token, onExpired)
  const action = useAction(token, onExpired)

  function modify(method, path, data, confirmText) {
    if (confirmText && !window.confirm(confirmText)) return
    action.run({ method, url: path, data }, () => { setSelected(null); request.reload() })
  }

  function userCreated(result) {
    setCreating(false)
    setArchived(false)
    setPage(1)
    setSearch('')
    setCreationMessage(result.message)
    request.reload()
  }

  return <Panel title={archived ? 'Comptes archivés' : 'Utilisateurs'} icon={Settings}>
    <div className="workspace-actions">
      <button className="ticket-button" type="button" aria-expanded={creating} aria-controls={formId} onClick={() => {
        setCreationMessage('')
        setSelected(null)
        setCreating(!creating)
      }}><UserPlus size={17} aria-hidden="true" /> Ajouter un utilisateur</button>
      <AddCompany token={token} onExpired={onExpired} onCreated={companies.reload} />
      <AddDepartment companies={companies} token={token} onExpired={onExpired} onCreated={departments.reload} />
    </div>
    {creationMessage && <p className="notice success" role="status">{creationMessage}</p>}
    {creating && <NewUserForm id={formId} roles={roles} companies={companies} departments={departments} token={token} onExpired={onExpired}
      onCreated={userCreated} onCancel={() => setCreating(false)} />}
    <form key={search} className="workspace-form" onSubmit={(event) => {
      event.preventDefault()
      setSearch(new FormData(event.currentTarget).get('search').trim())
      setPage(1)
    }}>
      <label>Rechercher un utilisateur<input name="search" type="search" maxLength={150} defaultValue={search} /></label>
      <div className="workspace-actions">
        <button className="ticket-button"><Search size={15} aria-hidden="true" /> Rechercher</button>
        <button className="ticket-button ticket-link-button" type="button" onClick={() => { setPage(1); setSelected(null); setArchived(!archived) }}>
          <Archive size={15} aria-hidden="true" /> {archived ? 'Voir les comptes courants' : 'Voir les archives'}
        </button>
      </div>
    </form>
    <Failure action={action} />
    <State request={request}>
      {request.data?.data.length ? <ul className="portal-list">{request.data.data.map((account) => (
        <li key={account.id}>
          <span><strong>{account.name}</strong><small>{account.email} · {account.role?.name}
            {account.company && ' · ' + account.company.name}{account.department && ' · ' + account.department.name}
            {!account.is_active && ' · Inactif'}</small></span>
          {archived
            ? <button className="dash-text-button" disabled={action.busy} onClick={() => modify('patch', '/users/' + account.id + '/restore', null, 'Restaurer ce compte ?')}><RotateCcw size={15} aria-hidden="true" /> Restaurer</button>
            : <button className="dash-text-button" onClick={() => setSelected(account)}><Pencil size={15} aria-hidden="true" /> Gérer</button>}
        </li>
      ))}</ul> : <p className="workspace-muted">Aucun compte trouvé.</p>}
      <Pagination page={page} last={request.data?.meta.last_page} onPage={setPage} />
    </State>
    {selected && <div className="workspace-form">
      <h3>Gérer {selected.name}</h3>
      {selected.id !== user.id && <State request={roles}>
        <AccountRoleForm key={selected.id} selected={selected} roles={roles} companies={companies} departments={departments} modify={modify} busy={action.busy} />
      </State>}
      {selected.role?.slug !== 'client' && <State request={companies}><State request={departments}>
        <form className="workspace-form" key={'department-' + selected.id} onSubmit={(event) => {
          event.preventDefault()
          const data = Object.fromEntries(new FormData(event.currentTarget))
          data.department_id = data.department_id ? Number(data.department_id) : null
          modify('patch', '/users/' + selected.id, data)
        }}>
          <AccountDepartmentFields companies={companies} departments={departments}
            role={selected.role?.slug} current={selected.department} currentCompanyId={selected.company_id} />
          <button className="ticket-button" disabled={action.busy}><Save size={15} aria-hidden="true" /> Enregistrer le rattachement</button>
        </form>
      </State></State>}
      <div className="workspace-actions">
        {selected.id !== user.id && <>
        <button className="ticket-button ticket-link-button" disabled={action.busy} onClick={() => modify(
          'patch', '/users/' + selected.id + '/status', { is_active: !selected.is_active }, 'Changer l’état de ce compte ?',
        )}><Power size={15} aria-hidden="true" /> {selected.is_active ? 'Désactiver' : 'Activer'}</button>
        <button className="ticket-button ticket-link-button" disabled={action.busy} onClick={() => modify(
          'delete', '/users/' + selected.id, null, 'Archiver ce compte ?',
        )}><Archive size={15} aria-hidden="true" /> Archiver</button>
        </>}
        <button className="dash-text-button" onClick={() => setSelected(null)}><X size={15} aria-hidden="true" /> Fermer</button>
      </div>
    </div>}
  </Panel>
}
