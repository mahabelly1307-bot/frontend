import { lazy, Suspense, useEffect, useId, useRef, useState } from 'react'
import { ArrowLeft, BarChart3, Bell, BellOff, BookOpen, Building2, Download, History, Network, Settings, UserPlus, Users as UsersIcon, Archive, ArrowRight, CalendarDays, Check, Pencil, Plus, Power, RefreshCw, RotateCcw, Save, Search, Trash2, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import AddDepartment, { AddCompany } from './AddDepartment'
import { downloadBlob, useAction, useSection } from './services/useApi'
import { isPushEnabled, registerPush, supportsPush, unregisterPush } from './services/notificationChannels'

const TicketTrend = lazy(() => import('./TicketTrend'))
const portalDateTime = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })

function Panel({ title, icon: Icon, children, className = '' }) {
  return <section className={`dash-panel workspace-section ${className}`}>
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
  const [search, setSearch] = useState('')
  const query = search.trim().toLocaleLowerCase('fr')
  const clients = companies.data?.data.filter((company) => company.id !== companies.data.internal_company_id &&
    company.name.toLocaleLowerCase('fr').includes(query)) ?? []

  return <section className="dash-panel company-directory">
    <div className="dash-panel-header">
      <h2><Building2 size={19} aria-hidden="true" /> Liste des entreprises</h2>
    </div>
    <div className="workspace-actions company-command-bar">
      <label className="company-search">
        <Search size={17} aria-hidden="true" />
        <input type="search" aria-label="Rechercher une entreprise" placeholder="Rechercher une entreprise"
          value={search} onChange={(event) => setSearch(event.target.value)} />
      </label>
      <AddCompany primary token={token} onExpired={onExpired} onCreated={() => { setSearch(''); companies.reload() }} />
    </div>
    <State request={companies}>
      {clients.length ? <ul className="directory-records" aria-label="Entreprises clientes">{clients.map((company) => (
        <li key={company.id}>
          <div className="directory-record-info">
            <span className="directory-record-icon"><Building2 size={17} aria-hidden="true" /></span>
            <strong>{company.name}</strong>
          </div>
          <Link className="ticket-button ticket-link-button" to={companiesPath + '/' + company.id} aria-label={`Voir l’entreprise ${company.name}`}>
            Voir l’entreprise <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </li>
      ))}</ul> : <p className="workspace-muted company-empty" role="status">{query
        ? 'Aucune entreprise ne correspond à votre recherche.' : 'Aucune entreprise cliente enregistrée.'}</p>}
    </State>
  </section>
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

  return <section className="dash-panel company-directory">
    <div className="dash-panel-header">
      <h2><Building2 size={19} aria-hidden="true" /> {company?.name ?? 'Fiche entreprise'}</h2>
      {admin && <Link className="dash-panel-link" to={companiesPath}><ArrowLeft size={16} aria-hidden="true" /> Retour aux entreprises</Link>}
    </div>
    {!validId ? <p>Entreprise introuvable.</p> : <State request={request}>
      {company ? <>
        <Failure action={action} />
        <div className="workspace-actions company-command-bar">
          <h3><Network size={17} aria-hidden="true" /> Départements et services</h3>
          <AddDepartment primary company={company} token={token} onExpired={onExpired} onCreated={request.reload} />
        </div>
        {company.departments.length ? <ul className="directory-records" aria-label="Départements et services">{company.departments.map((department) => (
          <li key={department.id}>
            {editingId === department.id ? <form className="workspace-form admin-create-form" aria-label={`Modifier ${department.name}`} onSubmit={(event) => {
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
              <div className="directory-record-info">
                <span className="directory-record-icon"><Network size={17} aria-hidden="true" /></span>
                <div className="directory-record-copy">
                  <div><strong>{department.name}</strong>{' '}
                    <span className={`dash-badge${department.is_active ? ' dash-badge-green' : ''}`}>{department.is_active ? 'Actif' : 'Inactif'}</span>
                  </div>
                  {department.description && <p>{department.description}</p>}
                </div>
              </div>
              <div className="workspace-actions">
                <button type="button" className="ticket-button ticket-link-button" disabled={action.busy}
                  aria-label={`Modifier ${department.name}`} onClick={() => setEditingId(department.id)}><Pencil size={15} aria-hidden="true" /> Modifier</button>
                <button type="button" className="ticket-button ticket-link-button company-remove" disabled={action.busy}
                  aria-label={`Supprimer ${department.name}`} onClick={() => {
                    if (window.confirm(`Retirer « ${department.name} » de la liste des services ? Les anciens tickets garderont ce service.`)) {
                      changeDepartment('delete', department)
                    }
                  }}><Trash2 size={15} aria-hidden="true" /> Supprimer</button>
              </div>
            </>}
          </li>
        ))}</ul> : <p className="workspace-muted company-empty">Aucun département ni service pour cette entreprise.</p>}
      </> : <p>Entreprise introuvable.</p>}
    </State>}
  </section>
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
const formatReportNumber = new Intl.NumberFormat('fr-FR')

export function Reports({ token, onExpired, individual }) {
  const [filters, setFilters] = useState('')
  const [filterError, setFilterError] = useState('')
  const request = useSection('/dashboard/statistics' + filters, token, onExpired)
  const categories = useSection('/categories?per_page=100', token, onExpired)
  const departments = useSection(individual ? null : '/departments', token, onExpired)
  const [group, setGroup] = useState('by_status')
  const action = useAction(token, onExpired)
  const data = request.data?.data
  const breakdown = data?.[group] ?? []
  const breakdownTotal = breakdown.reduce((total, item) => total + Number(item.total), 0)

  return <Panel title="Indicateurs de tickets" icon={BarChart3} className="management-directory reports-panel">
    <form className="workspace-form reports-filters" aria-label="Filtres des statistiques" onReset={() => { setFilters(''); setFilterError('') }} onSubmit={(event) => {
      event.preventDefault()
      const dates = new URLSearchParams(new FormData(event.currentTarget))
      const from = dates.get('from')
      const to = dates.get('to')
      if (from && to && from > to) {
        setFilterError('La date de fin doit être égale ou postérieure à la date de début.')
        return
      }
      setFilterError('')
      for (const [key, value] of Array.from(dates)) if (!value) dates.delete(key)
      setFilters(dates.size ? '?' + dates : '')
    }}>
      <div className="reports-filter-fields">
        <label>Date de début<input name="from" type="date" /></label><label>Date de fin<input name="to" type="date" /></label>
        <label>Catégorie<select name="category_id"><option value="">Toutes</option>
          {categories.data?.data.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
        {!individual && <label>Département<select name="department_id"><option value="">Tous</option>
          {departments.data?.data.map((department) => <option key={department.id} value={department.id}>
            {department.name}{department.company && ' · ' + department.company.name}
          </option>)}</select></label>}
      </div>
      {filterError && <p className="notice error" role="alert">{filterError}</p>}
      <div className="workspace-actions">
        <button className="ticket-button" type="submit"><CalendarDays size={15} aria-hidden="true" /> Appliquer les filtres</button>
        <button className="ticket-button ticket-link-button" type="reset"><X size={15} aria-hidden="true" /> Effacer les filtres</button>
      </div>
    </form>
    <div className="workspace-actions reports-exports" role="group" aria-label="Exporter le rapport">
        {['CSV', 'XLSX', 'PDF'].map((format) => <button className="ticket-button ticket-link-button" type="button"
          key={format} disabled={action.busy} onClick={() => {
            const extension = format.toLowerCase()
            action.run({ method: 'get', url: '/reports/tickets.' + extension + filters, responseType: 'blob' },
              (blob) => downloadBlob(blob, 'tickets-supportdesk.' + extension))
          }}><Download size={16} aria-hidden="true" /> Exporter {format}</button>)}
    </div>
    <Failure action={action} />
    <State request={request}>
      {data && <>
        <dl className="dash-metrics reports-totals">
          <div className="dash-metric"><dt>Total des tickets</dt><dd>{formatReportNumber.format(data.total)}</dd></div>
          <div className="dash-metric"><dt>Ouverts</dt><dd>{formatReportNumber.format(data.open)}</dd></div>
          <div className="dash-metric reports-overdue"><dt>En retard</dt><dd>{formatReportNumber.format(data.overdue)}</dd></div>
          <div className="dash-metric"><dt>Sans affectation</dt><dd>{formatReportNumber.format(data.unassigned)}</dd></div>
        </dl>
        <dl className="reports-service">
          <div><dt>Réponses dans les délais</dt><dd>{percent(data.response_sla)}</dd></div>
          <div><dt>Résolutions dans les délais</dt><dd>{percent(data.resolution_sla)}</dd></div>
          <div><dt>Réponse moyenne</dt><dd>{data.average_response_minutes == null ? '—' : `${data.average_response_minutes.toLocaleString('fr-FR')} min`}</dd></div>
          <div><dt>Résolution moyenne</dt><dd>{data.average_resolution_minutes == null ? '—' : `${data.average_resolution_minutes.toLocaleString('fr-FR')} min`}</dd></div>
          <div><dt>Évaluation moyenne</dt><dd>{data.rating_count ? `${Number(data.rating_average).toLocaleString('fr-FR')} / 5 · ${data.rating_count}` : '—'}</dd></div>
        </dl>
        <div className={data.monthly.length ? 'reports-charts' : undefined}>
          {data.monthly.length > 0 && <Suspense fallback={<p className="workspace-muted" role="status">Chargement du graphique…</p>}>
            <TicketTrend data={data.monthly} />
          </Suspense>}
          <section className="portal-chart reports-breakdown">
            <div className="workspace-form"><label>Répartition des tickets<select value={group} onChange={(event) => setGroup(event.target.value)}>
              <option value="by_status">Par statut</option><option value="by_priority">Par priorité</option>
              <option value="by_category">Par catégorie</option>{!individual && <option value="by_department">Par département</option>}
            </select></label></div>
            {breakdown.length ? <ul className="workspace-breakdown">{breakdown.map((item) => <li key={item.id ?? 'none'}>
              <div><span>{item.name ?? 'Non renseigné'}</span><strong>{formatReportNumber.format(item.total)}</strong></div>
              <div className="workspace-breakdown-track" aria-hidden="true"><span style={{ width: `${100 * item.total / breakdownTotal}%` }} /></div>
            </li>)}</ul> : <p className="workspace-muted" role="status">Aucun ticket pour ces filtres.</p>}
          </section>
        </div>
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

  return <>
    <button className="ticket-button ticket-link-button" type="button" disabled={busy} onClick={toggle}>
      {active ? <BellOff size={16} aria-hidden="true" /> : <Bell size={16} aria-hidden="true" />}
      {active ? 'Désactiver les notifications du navigateur' : 'Activer les notifications du navigateur'}
    </button>
    {message && <p className="notice error admin-form-feedback" role="alert">{message}</p>}
  </>
}

export function Notifications({ token, onExpired, onRead, revision, realtime, pushKey }) {
  const [page, setPage] = useState(1)
  const request = useSection('/notifications?page=' + page, token, onExpired, false, realtime === 'online' ? null : 45_000, revision)
  const action = useAction(token, onExpired)
  const unread = request.data?.unread
  const online = realtime === 'online'

  return <Panel title="Centre de notifications" icon={Bell} className="management-directory inbox-directory">
    <div className="workspace-actions directory-command-bar inbox-command-bar">
      <div className="inbox-summary" role="status">
        {unread != null && <strong>{unread === 0 ? 'Aucune notification non lue' : unread === 1
          ? '1 notification non lue' : `${unread} notifications non lues`}</strong>}
        <span className="workspace-muted"><i className={online ? 'inbox-online' : undefined} aria-hidden="true" />
          {online ? 'Notifications en temps réel' : 'Actualisation périodique'}
        </span>
      </div>
      <div className="workspace-actions inbox-actions">
        <BrowserNotifications token={token} pushKey={pushKey} />
        {unread > 0 && <button className="ticket-button" type="button" disabled={action.busy}
          onClick={() => action.run({ method: 'patch', url: '/notifications/read-all' }, onRead)}>
          <Check size={15} aria-hidden="true" /> Tout marquer comme lu</button>}
      </div>
    </div>
    <Failure action={action} />
    <State request={request}>
      {request.data?.items.data.length
        ? <ul className="directory-records inbox-records" aria-label="Notifications de tickets">{request.data.items.data.map((item) => (
          <li key={item.id} className={item.read_at ? undefined : 'inbox-unread'}>
            <div className="directory-record-info">
              <span className="directory-record-icon"><Bell size={17} aria-hidden="true" /></span>
              <div className="directory-record-copy">
                <div className="inbox-record-heading">
                  <Link className="ticket-title-link" to={'/dashboard/tickets/' + item.data.ticket_id}><strong>{item.data.label}</strong></Link>
                  <span className="dash-badge">{item.read_at ? 'Lue' : 'Non lue'}</span>
                </div>
                <p>{item.data.reference}{' · '}<time dateTime={item.created_at}>{portalDateTime.format(new Date(item.created_at))}</time></p>
              </div>
            </div>
            {!item.read_at && <button className="ticket-button ticket-link-button" type="button" disabled={action.busy} onClick={() => action.run({
              method: 'patch', url: '/notifications/' + item.id + '/read',
            }, onRead)}><Check size={15} aria-hidden="true" /> Marquer comme lu</button>}
          </li>
        ))}</ul>
        : <p className="workspace-muted">Aucune notification.</p>}
      <Pagination page={page} last={request.data?.items.last_page} onPage={setPage} />
    </State>
  </Panel>
}

export function Knowledge({ user, token, onExpired }) {
  const heading = useRef(null)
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

  useEffect(() => { heading.current?.focus() }, [article?.id, editing])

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

  return <Panel title="Base de connaissances" icon={BookOpen} className="management-directory knowledge-directory">
    <Failure action={action} />
    {editing && <section className="admin-create-form knowledge-editor">
      <h3 ref={heading} tabIndex={-1}>{selected ? 'Modifier l’article' : 'Nouvel article'}</h3>
      <State request={categories}><form className="workspace-form" onSubmit={save}>
        <label>Titre<input name="title" required maxLength={255} defaultValue={article?.title} /></label>
        <label>Catégorie<select name="category_id" required defaultValue={article?.category_id ?? ''}>
          <option value="" disabled>Choisir une catégorie</option>
          {categories.data?.data.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
        </select></label>
        <label>Contenu<textarea name="content" required rows={8} maxLength={30000} defaultValue={article?.content} /></label>
        <label className="workspace-check knowledge-publish"><input name="is_published" type="checkbox" defaultChecked={article?.is_published} /> Publier l’article</label>
        <div className="workspace-actions">
          <button className="ticket-button" type="submit" disabled={action.busy}><Save size={15} aria-hidden="true" /> Enregistrer</button>
          <button type="button" className="ticket-button ticket-link-button" disabled={action.busy} onClick={() => setEditing(false)}><X size={15} aria-hidden="true" /> Annuler</button>
        </div>
      </form></State>
    </section>}
    {!editing && selected && <>
      <div className="workspace-actions directory-command-bar">
        <button type="button" className="ticket-button ticket-link-button" onClick={() => setSelected(null)}><ArrowLeft size={15} aria-hidden="true" /> Retour aux articles</button>
        {article && supervisor && <button type="button" className="ticket-button" onClick={() => setEditing(true)}><Pencil size={15} aria-hidden="true" /> Modifier l’article</button>}
      </div>
      <State request={selectedArticle}>
        {article && <article className="portal-article knowledge-article">
          <h3 ref={heading} tabIndex={-1}>{article.title}</h3>
          <div className="knowledge-labels">
            {article.category && <span className="dash-badge">{article.category.name}</span>}
            {supervisor && <span className={`dash-badge${article.is_published ? ' dash-badge-green' : ' knowledge-draft'}`}>{article.is_published ? 'Publié' : 'Brouillon'}</span>}
          </div>
          <p>{article.content}</p>
        </article>}
      </State>
    </>}
    {!selected && !editing && <>
      <div className="workspace-actions directory-command-bar">
        <form className="directory-search" role="search" aria-label="Recherche d’articles" onSubmit={(event) => {
          event.preventDefault()
          setPage(1)
          setSearch(new FormData(event.currentTarget).get('search').trim())
        }}>
          <input name="search" type="search" aria-label="Rechercher un article" placeholder="Rechercher un article" maxLength={150} defaultValue={search} />
          <button type="submit" className="ticket-button ticket-link-button"><Search size={15} aria-hidden="true" /> Rechercher</button>
        </form>
        {supervisor && <button type="button" className="ticket-button" onClick={() => setEditing(true)}><Plus size={15} aria-hidden="true" /> Nouvel article</button>}
      </div>
      <State request={list}>
        {list.data?.data.length ? <ul className="directory-records" aria-label="Articles de la base de connaissances">{list.data.data.map((item) => (
          <li key={item.slug}>
            <div className="directory-record-info">
              <span className="directory-record-icon"><BookOpen size={17} aria-hidden="true" /></span>
              <div className="directory-record-copy">
                <strong>{item.title}</strong>
                <div className="knowledge-labels">
                  {item.category && <span className="workspace-muted">{item.category.name}</span>}
                  {supervisor && <span className={`dash-badge${item.is_published ? ' dash-badge-green' : ' knowledge-draft'}`}>{item.is_published ? 'Publié' : 'Brouillon'}</span>}
                </div>
              </div>
            </div>
            <button type="button" className="ticket-button ticket-link-button" aria-label={`Lire l’article ${item.title}`} onClick={() => setSelected(item.slug)}>
              Lire l’article <ArrowRight size={15} aria-hidden="true" />
            </button>
          </li>
        ))}</ul> : <p className="workspace-muted knowledge-empty" role="status">{search ? 'Aucun article ne correspond à votre recherche.' : 'Aucun article disponible.'}</p>}
        <Pagination page={page} last={list.data?.last_page} onPage={setPage} />
      </State>
    </>}
  </Panel>
}

const settingGroups = [
  ['Accès et tickets', [
    ['registration_enabled', 'Inscriptions'],
    ['auto_assignment_enabled', 'Affectation automatique'],
    ['max_attachment_size_mb', 'Taille maximale des pièces jointes (Mo)', { max: 25 }],
    ['tickets_per_page', 'Tickets par page', { max: 100 }],
  ]],
  ['Délais de service', [
    ['sla_enabled', 'Suivi SLA'],
    ['sla_warning_minutes', 'Préavis SLA (minutes)', { max: 1440 }],
  ]],
  ['Évaluations', [
    ['rating_enabled', 'Évaluations'],
    ['rating_edit_hours', 'Délai de modification des évaluations (heures)', { max: 168 }],
    ['low_rating_threshold', 'Seuil d’alerte des notes faibles', { max: 5, step: 0.1 }],
  ]],
  ['Notifications', [
    ['email_notifications_enabled', 'Notifications par e-mail'],
    ['database_notifications_enabled', 'Notifications internes'],
    ['push_notifications_enabled', 'Notifications du navigateur'],
  ]],
]
const settingsLabels = Object.fromEntries(settingGroups.flatMap(([, fields]) => fields.map(([key, label]) => [key, label])))

export function Administration({ token, onExpired }) {
  const settings = useSection('/settings', token, onExpired)
  const [page, setPage] = useState(1)
  const [saved, setSaved] = useState(false)
  const audit = useSection('/audit?page=' + page, token, onExpired)
  const action = useAction(token, onExpired)
  const current = settings.data?.data

  function saveSettings(event) {
    event.preventDefault()
    setSaved(false)
    const fields = new FormData(event.currentTarget)
    const values = Object.fromEntries(settingGroups.flatMap(([, group]) => group.map(([key, , limits]) => [
      key, limits ? Number(fields.get(key)) : fields.has(key),
    ])))
    action.run({ method: 'patch', url: '/settings', data: { settings: values } }, () => {
      setSaved(true)
      settings.reload()
      audit.reload()
    })
  }

  return <>
    <Panel title="Paramètres de l’application" icon={Settings} className="management-directory settings-panel">
      <Failure action={action} />
      {saved && <p className="notice success" role="status">Paramètres enregistrés.</p>}
      <State request={settings}>
        {current && <form className="workspace-form settings-form" onSubmit={saveSettings}>
          <div className="settings-groups">{settingGroups.map(([title, fields]) => <fieldset key={title} className="settings-group">
            <legend>{title}</legend>
            {fields.map(([key, label, limits]) => limits
              ? <label key={key}>{label}<input type="number" name={key} required min="1" {...limits} defaultValue={current[key]} /></label>
              : <label key={key} className="workspace-check"><input type="checkbox" name={key} defaultChecked={current[key]} />{label}</label>)}
          </fieldset>)}</div>
          <div className="workspace-actions settings-actions">
            <button className="ticket-button" type="submit" disabled={action.busy}><Save size={15} aria-hidden="true" /> Enregistrer les paramètres</button>
          </div>
        </form>}
      </State>
    </Panel>
    <Panel title="Journal d’audit" icon={History} className="management-directory audit-panel">
      <State request={audit}>
        {audit.data?.data.length ? <ul className="directory-records" aria-label="Événements du journal d’audit">{audit.data.data.map((item) => {
          const setting = item.action === 'setting.updated' && settingsLabels[Object.keys(item.new_values ?? {})[0]]
          return <li key={item.id}>
            <div className="directory-record-info">
              <span className="directory-record-icon"><History size={17} aria-hidden="true" /></span>
              <div className="directory-record-copy">
                <strong>{setting ? `Paramètre modifié · ${setting}` : item.action}</strong>
                <p>{item.user?.name || 'Système'}</p>
              </div>
            </div>
            <time className="workspace-muted" dateTime={item.created_at}>{portalDateTime.format(new Date(item.created_at))}</time>
          </li>
        })}</ul> : <p className="workspace-muted" role="status">Aucun événement.</p>}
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
      <label>Couleur de la catégorie<input className="category-color" name="color" type="color" defaultValue={category?.color ?? '#2563eb'} /></label>
      <div className="workspace-actions">
        <button className="ticket-button" type="submit" disabled={action.busy}>
          {category ? <Save size={15} aria-hidden="true" /> : <Plus size={15} aria-hidden="true" />}
          {category ? 'Enregistrer les modifications' : 'Créer la catégorie'}
        </button>
        <button className="dash-text-button" type="button" disabled={action.busy} onClick={onCancel}><X size={15} aria-hidden="true" /> Annuler</button>
      </div>
    </form>
  </section>
}

export function AddTechnician({ token, onExpired, onCreated, children }) {
  const formId = useId()
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState('')
  const roles = useSection(open ? '/roles' : null, token, onExpired)

  return <>
    <div className="workspace-actions directory-command-bar">
      <button type="button" className="ticket-button" aria-expanded={open} aria-controls={open ? formId : undefined}
        onClick={() => { setMessage(''); setOpen(!open) }}>
        <UserPlus size={17} aria-hidden="true" /> Ajouter un technicien
      </button>
      {children}
    </div>
    {(message || open) && <div className="workspace-body directory-editor">
      {message && <p className="notice success" role="status">{message}</p>}
      {open && <NewUserForm id={formId} roles={roles} technicianOnly token={token} onExpired={onExpired}
        onCancel={() => setOpen(false)} onCreated={(result) => {
          setMessage(result.message)
          setOpen(false)
          onCreated()
        }} />}
    </div>}
  </>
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

  return <section className="workspace-body directory-editor" aria-labelledby={formId}>
    <h3 id={formId} ref={heading} tabIndex={-1}>Modifier {technician.name}</h3>
    <State request={account}><State request={specialties}>
      {user && (user.role?.slug === 'technician' ? <form className="workspace-form admin-create-form" aria-labelledby={formId} onSubmit={submit}>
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
  const managementHeading = useRef(null)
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

  useEffect(() => { managementHeading.current?.focus() }, [selected])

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

  return <Panel title={archived ? 'Comptes archivés' : 'Comptes utilisateurs'} icon={archived ? Archive : UsersIcon} className="user-directory management-directory">
    <div className="workspace-actions directory-command-bar user-create-bar">
      <button className="ticket-button" type="button" aria-expanded={creating} aria-controls={creating ? formId : undefined} onClick={() => {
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
    <div className="workspace-actions user-filter-bar">
      <form key={search} className="directory-search" role="search" aria-label="Recherche d’utilisateurs" onSubmit={(event) => {
        event.preventDefault()
        setSearch(new FormData(event.currentTarget).get('search').trim())
        setSelected(null)
        setPage(1)
      }}>
        <input name="search" type="search" aria-label="Nom ou adresse e-mail" placeholder="Nom ou adresse e-mail" maxLength={150} defaultValue={search} />
        <button type="submit" className="ticket-button ticket-link-button"><Search size={15} aria-hidden="true" /> Rechercher</button>
      </form>
      <button className="ticket-button ticket-link-button" type="button" onClick={() => { setPage(1); setSelected(null); setArchived(!archived) }}>
        {archived ? <UsersIcon size={15} aria-hidden="true" /> : <Archive size={15} aria-hidden="true" />}
        {archived ? 'Voir les comptes courants' : 'Voir les archives'}
      </button>
    </div>
    <Failure action={action} />
    <State request={request}>
      {request.data?.data.length ? <ul className="directory-records" aria-label={archived ? 'Utilisateurs archivés' : 'Comptes courants'}>{request.data.data.map((account) => (
        <li key={account.id}>
          <div className="directory-record-info">
            <span className="directory-record-icon"><UsersIcon size={17} aria-hidden="true" /></span>
            <div className="directory-record-copy">
              <div className="user-record-heading">
                <strong>{account.name}</strong>
                {account.role?.name && <span className="dash-badge user-role-badge">{account.role.name}</span>}
                <span className={`dash-badge${!archived && account.is_active ? ' dash-badge-green' : ''}`}>
                  {archived ? 'Archivé' : account.is_active ? 'Actif' : 'Inactif'}
                </span>
              </div>
              <p>{[account.email, account.company?.name, account.department?.name].filter(Boolean).join(' · ')}</p>
            </div>
          </div>
          {archived
            ? <button className="ticket-button ticket-link-button" type="button" aria-label={`Restaurer ${account.name}`} disabled={action.busy}
              onClick={() => modify('patch', '/users/' + account.id + '/restore', null, 'Restaurer ce compte ?')}><RotateCcw size={15} aria-hidden="true" /> Restaurer</button>
            : <button className="ticket-button ticket-link-button" type="button" aria-label={`Gérer ${account.name}`} onClick={() => setSelected(account)}>
              <Pencil size={15} aria-hidden="true" /> Gérer</button>}
        </li>
      ))}</ul> : <p className="workspace-muted">Aucun compte trouvé.</p>}
      <Pagination page={page} last={request.data?.meta.last_page} onPage={setPage} />
    </State>
    {selected && <section className="workspace-form admin-create-form user-editor" aria-labelledby={formId + '-management'}>
      <h3 tabIndex={-1} ref={managementHeading} id={formId + '-management'}>Gérer {selected.name}</h3>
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
        <button className="ticket-button ticket-link-button directory-remove" disabled={action.busy} onClick={() => modify(
          'delete', '/users/' + selected.id, null, 'Archiver ce compte ?',
        )}><Archive size={15} aria-hidden="true" /> Archiver</button>
        </>}
        <button className="dash-text-button" onClick={() => setSelected(null)}><X size={15} aria-hidden="true" /> Fermer</button>
      </div>
    </section>}
  </Panel>
}
