import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft, ArrowRight, BarChart3, Bell, BookOpen, Building2, ChevronRight, CircleCheck, Clock3, FolderOpen, Headset,
  LayoutDashboard, ListChecks, LogOut, Menu, Pencil, Plus, RefreshCw, Search, SlidersHorizontal, Ticket, Trash2, UserRound, Users,
} from 'lucide-react'
import { Link, Navigate, NavLink, useNavigate, useParams } from 'react-router-dom'
import api, { authorization } from './services/api'
import Tickets from './Tickets'
import WorkspaceOverview from './WorkspaceOverview'
import { AddTechnician, Administration, CategoryForm, Companies, CompanyDetails, EditTechnician, Knowledge, Notifications, Reports, Users as UserAdministration } from './PortalPages'
import { useAction, useSection } from './services/useApi'
import AddDepartment, { AddCompany } from './AddDepartment'
import { useNotificationSocket } from './services/notificationChannels'

const number = new Intl.NumberFormat('fr-FR')
const showNumber = (value) => value == null ? '—' : number.format(value)

const navigation = [
  { id: '', label: 'Vue d’ensemble', icon: LayoutDashboard },
  { id: 'tickets', label: 'Tickets', icon: Ticket },
  { id: 'categories', label: 'Catégories', icon: FolderOpen },
  { id: 'equipe', label: 'Équipe technique', icon: Users },
  { id: 'referentiels', label: 'Référentiels', icon: SlidersHorizontal },
  { id: 'statistiques', label: 'Statistiques', icon: BarChart3 },
  { id: 'connaissances', label: 'Aide et connaissances', icon: BookOpen },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'utilisateurs', label: 'Utilisateurs', icon: Users },
  { id: 'entreprises', label: 'Entreprises', icon: Building2 },
  { id: 'parametres', label: 'Paramètres', icon: SlidersHorizontal },
  { id: 'compte', label: 'Mon compte', icon: UserRound },
]

const workspaceNavigation = {
  admin: [['Pilotage', ['', 'tickets', 'statistiques']], ['Administration', ['utilisateurs', 'entreprises', 'equipe', 'categories']],
    ['Configuration', ['referentiels', 'parametres', 'connaissances', 'notifications']]],
  manager: [['Support', ['', 'tickets', 'equipe', 'statistiques']], ['Ressources', ['categories', 'referentiels', 'connaissances', 'notifications']]],
  technician: [['Mes interventions', ['', 'tickets', 'statistiques']], ['Ressources', ['connaissances', 'categories', 'referentiels', 'notifications']]],
  company_client: [['Mon entreprise', ['', 'entreprises', 'tickets', 'statistiques']], ['Assistance', ['connaissances', 'categories', 'referentiels', 'notifications']]],
  client: [['Assistance', ['', 'tickets', 'notifications', 'connaissances']], ['Mes ressources', ['statistiques', 'categories', 'referentiels']]],
}

function dashboardPath(section) {
  return section ? `/dashboard/${section}` : '/dashboard'
}

function useDashboardData(token, endpoints, onExpired) {
  const [data, setData] = useState({})
  const [errors, setErrors] = useState({})
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    for (const [key, url] of Object.entries(endpoints)) {
      api.get(url, { ...authorization(token), signal: controller.signal })
        .then((response) => {
          if (!controller.signal.aborted) {
            setData((previous) => ({ ...previous, [key]: { url, value: response.data } }))
          }
        })
        .catch((error) => {
          if (controller.signal.aborted) return
          if (error.response?.status === 401) onExpired()
          else setErrors((previous) => ({ ...previous, [key]: { url, message: 'Le chargement a échoué.' } }))
        })
    }
    return () => controller.abort()
  }, [endpoints, onExpired, refresh, token])

  return {
    data: Object.fromEntries(Object.keys(endpoints).map((key) => [
      key, data[key]?.url === endpoints[key] ? data[key].value : undefined,
    ])),
    errors: Object.fromEntries(Object.keys(endpoints).map((key) => [
      key, errors[key]?.url === endpoints[key] ? errors[key].message : undefined,
    ])),
    retry() {
      setErrors({})
      setRefresh((previous) => previous + 1)
    },
  }
}

function Panel({ title, icon: Icon, action, children, className = 'dash-panel' }) {
  return (
    <section className={className}>
      <div className="dash-panel-header">
        <h2><Icon size={19} aria-hidden="true" />{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

function DataState({ value, error, retry, children }) {
  if (error) return (
    <div className="dash-state" role="alert">
      {error} <button type="button" className="dash-text-button" onClick={retry}><RefreshCw size={14} aria-hidden="true" /> Réessayer</button>
    </div>
  )
  if (value === undefined) return <p className="dash-state" role="status">Chargement…</p>
  return children
}

function DataTable({ columns, rows, empty, label = 'Tableau de données' }) {
  if (!rows?.length) return <p className="dash-state">{empty}</p>
  return (
    <div className="dash-table-wrap" tabIndex={0} role="region" aria-label={label}>
      <table className="dash-table">
        <thead><tr>{columns.map(([label]) => <th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{rows.map((row) => (
          <tr key={row.id}>{columns.map(([label, cell]) => <td key={label}>{cell(row)}</td>)}</tr>
        ))}</tbody>
      </table>
    </div>
  )
}

const badge = (label, active = false) => <span className={active ? 'dash-badge dash-badge-green' : 'dash-badge'}>{label}</span>
const nameCell = (row) => <strong>{row.name}</strong>
const colorName = (row) => <span className="dash-color-name"><i style={{ backgroundColor: row.color }} aria-hidden="true" />{row.name}</span>
const stateCell = (row) => badge(row.is_active ? 'Actif' : 'Inactif', row.is_active)

const teamColumns = [
  ['Technicien', (row) => <span className="team-person"><span><UserRound size={16} aria-hidden="true" /></span>{nameCell(row)}</span>],
  ['Département', (row) => row.department?.name ?? '—'],
  ['Spécialités', (row) => row.specialties?.length ? <ul className="team-specialty-tags">
    {row.specialties.map((specialty) => <li key={specialty.id}>{specialty.name}</li>)}
  </ul> : '—'],
  ['Affectations actives', (row) => showNumber(row.active_assignments)],
  ['Tickets résolus', (row) => showNumber(row.resolved_tickets)],
  ['Note moyenne', (row) => row.average_rating == null ? '—' : showNumber(row.average_rating)],
]

const references = [
  { key: 'priorities', url: '/priorities', title: 'Priorités', icon: ListChecks, columns: [
    ['Priorité', colorName], ['Niveau', (row) => row.level],
  ] },
  { key: 'statuses', url: '/statuses', title: 'Statuts', icon: CircleCheck, columns: [
    ['Statut', colorName], ['Type', (row) => badge(row.is_final ? 'Final' : 'Intermédiaire', row.is_final)],
  ] },
  { key: 'departments', url: '/departments', title: 'Départements et services', icon: Building2, columns: [
    ['Département', nameCell], ['Entreprise', (row) => row.company?.name ?? '—'], ['État', stateCell],
  ] },
]

const slaReference = {
  key: 'sla', url: '/sla-policies', title: 'Délais de service (SLA)', icon: Clock3, columns: [
    ['Politique', nameCell], ['Priorité', (row) => row.priority?.name ?? '—'],
    ['Réponse', (row) => formatDuration(row.response_minutes)],
    ['Résolution', (row) => formatDuration(row.resolution_minutes)],
    ['État', stateCell],
  ],
}

function formatDuration(minutes) {
  const hours = Math.floor(minutes / 60)
  const remainder = minutes % 60
  if (!hours) return `${remainder} min`
  return remainder ? `${hours} h ${remainder} min` : `${hours} h`
}

function PaginatedSection({ token, onExpired, team, supervisor, admin }) {
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [includeInactive, setIncludeInactive] = useState(false)
  const [editing, setEditing] = useState(null)
  const [addingCategory, setAddingCategory] = useState(false)
  const [message, setMessage] = useState('')
  const archive = useAction(token, onExpired)
  const endpoints = useMemo(() => {
    const filters = new URLSearchParams({ per_page: 15, page })
    if (includeInactive) filters.set('include_inactive', '1')
    if (search) filters.set('search', search)
    return { list: `/${team ? 'technicians' : 'categories'}?${filters}` }
  }, [includeInactive, page, search, team])
  const { data, errors, retry } = useDashboardData(token, endpoints, onExpired)
  const managesTeam = team && admin
  const managesCategories = !team && admin

  function remove(item) {
    const question = team
      ? `Archiver le compte de ${item.name} ? Ses interventions seront conservées.`
      : `Supprimer la catégorie « ${item.name} » ? Les tickets existants conserveront leur catégorie.`
    if (!window.confirm(question)) return
    setMessage('')
    archive.run({ method: 'delete', url: (team ? '/users/' : '/categories/') + item.id }, () => {
      if (data.list?.data.length === 1 && page > 1) setPage(page - 1)
      setMessage(team ? `Le compte de ${item.name} a été archivé.` : 'Catégorie supprimée.')
      retry()
    })
  }

  const columns = team ? [
    ...teamColumns,
    ...(includeInactive ? [['État', stateCell]] : []),
  ] : [
    ['Catégorie', (row) => <span className="category-name"><i style={{ backgroundColor: row.color }} aria-hidden="true" />{nameCell(row)}</span>],
    ['Description', (row) => row.description || '—'],
    ...(supervisor ? [
      ['Tickets', (row) => showNumber(row.tickets_count)],
      ['Techniciens', (row) => showNumber(row.technicians_count)],
      ['État', stateCell],
    ] : []),
  ]

  if (admin) {
    const actionsDisabled = archive.busy || editing !== null || addingCategory
    columns.push(['Actions', (item) => <div className="workspace-actions">
      <button type="button" className="ticket-button ticket-link-button" disabled={actionsDisabled}
        aria-label={`Modifier ${item.name}`} onClick={() => { setMessage(''); setEditing(item) }}><Pencil size={15} aria-hidden="true" /> Modifier</button>
      <button type="button" className="ticket-button ticket-link-button directory-remove" disabled={actionsDisabled}
        aria-label={`Supprimer ${item.name}`} onClick={() => remove(item)}><Trash2 size={15} aria-hidden="true" /> Supprimer</button>
    </div>])
  }

  return (
    <Panel title={team ? (includeInactive ? 'Techniciens' : 'Techniciens actifs') : 'Catégories de support'} icon={team ? Users : FolderOpen}
      className={team ? 'dash-panel management-directory team-directory' : 'dash-panel management-directory category-directory'}>
      {managesTeam && <>
        <AddTechnician token={token} onExpired={onExpired} onCreated={() => {
          setPage(1)
          retry()
        }}>
          <label className="team-filter"><input type="checkbox" checked={includeInactive} onChange={(event) => {
            setIncludeInactive(event.target.checked)
            setPage(1)
          }} /> Afficher aussi les techniciens inactifs</label>
        </AddTechnician>
        {editing && <EditTechnician key={editing.id} technician={editing} token={token} onExpired={onExpired}
          onCancel={() => setEditing(null)} onSaved={() => {
            setEditing(null)
            setMessage('Technicien modifié avec succès.')
            retry()
          }} />}
      </>}
      {!team && <div className="workspace-actions directory-command-bar">
        <form className="directory-search" role="search" aria-label="Recherche de catégories" onSubmit={(event) => {
          event.preventDefault()
          setSearch(new FormData(event.currentTarget).get('search').trim())
          setPage(1)
        }}>
          <input type="search" name="search" aria-label="Nom ou description de la catégorie" placeholder="Nom ou description" maxLength={150} />
          <button type="submit" className="ticket-button ticket-link-button"><Search size={16} aria-hidden="true" /> Rechercher</button>
        </form>
        {managesCategories && <button type="button" className="ticket-button" disabled={archive.busy || editing !== null || addingCategory}
          onClick={() => { setMessage(''); setAddingCategory(true) }}><Plus size={17} aria-hidden="true" /> Ajouter une catégorie</button>}
      </div>}
      {managesCategories && (addingCategory || editing) && <div className="workspace-body directory-editor">
        <CategoryForm key={editing?.id ?? 'new'} category={editing} token={token} onExpired={onExpired}
          onCancel={() => { setAddingCategory(false); setEditing(null) }}
          onSaved={(result) => {
            if (addingCategory) setPage(1)
            setAddingCategory(false)
            setEditing(null)
            setMessage(result.message)
            retry()
          }} />
      </div>}
      {(message || archive.error) && <div className="workspace-body">
        {message && <p className="notice success" role="status">{message}</p>}
        {archive.error && <p className="notice error" role="alert">{archive.error}</p>}
      </div>}
      <DataState value={data.list} error={errors.list} retry={retry}>
        <DataTable rows={data.list?.data} columns={columns}
          empty={team ? (includeInactive ? 'Aucun technicien.' : 'Aucun technicien actif.') : search
            ? 'Aucune catégorie ne correspond à votre recherche.' : 'Aucune catégorie disponible.'} />
        {data.list?.meta.last_page > 1 && (
          <nav className="dash-pagination" aria-label="Pagination">
            <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)} aria-label="Page précédente">
              <ArrowLeft size={17} />
            </button>
            <span>Page {page} sur {data.list.meta.last_page}</span>
            <button type="button" disabled={page === data.list.meta.last_page} onClick={() => setPage(page + 1)} aria-label="Page suivante">
              <ArrowRight size={17} />
            </button>
          </nav>
        )}
      </DataState>
    </Panel>
  )
}

function ReferenceSection({ token, onExpired, staff, admin, individual }) {
  const companies = useSection(admin ? '/companies' : null, token, onExpired)
  const visible = useMemo(() => staff ? [...references, slaReference]
    : references.filter(({ key }) => !individual || key !== 'departments'), [individual, staff])
  const endpoints = useMemo(() => Object.fromEntries(
    visible.map(({ key, url }) => [key, url]),
  ), [visible])
  const { data, errors, retry } = useDashboardData(token, endpoints, onExpired)

  return (
    <div className="dash-reference-grid">
      {admin && <Panel title="Entreprises et départements" icon={Building2} className="dash-panel management-directory reference-tools">
        <div className="workspace-actions directory-command-bar">
          <AddCompany primary token={token} onExpired={onExpired} onCreated={companies.reload} />
          <AddDepartment companies={companies} token={token} onExpired={onExpired} onCreated={retry} />
        </div>
      </Panel>}
      {visible.map(({ key, title, icon, columns }) => (
        <Panel key={key} title={title} icon={icon}
          className={`dash-panel management-directory reference-table${key === 'sla' || key === 'departments' ? ' reference-wide' : ''}`}>
          <DataState value={data[key]} error={errors[key]} retry={retry}>
            <DataTable label={title} columns={columns} rows={data[key]?.data} empty="Aucune donnée disponible." />
          </DataState>
        </Panel>
      ))}
    </div>
  )
}

function Dashboard({ user, token, onExpired, onLogout, account }) {
  const { section = '', itemId } = useParams()
  const ticketId = section === 'tickets' ? itemId : undefined
  const navigate = useNavigate()
  const [navigationOpen, setNavigationOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const role = user.role?.slug
  const admin = role === 'admin'
  const companyClient = role === 'company_client'
  const supervisor = admin || role === 'manager'
  const technician = role === 'technician'
  const ticketTitle = companyClient ? 'Tickets de l’entreprise' : role === 'client' ? 'Mes tickets' : technician ? 'Tickets assignés' : 'Tickets'
  const channels = useSection('/notifications/channels', token, onExpired)
  const [inboxRevision, setInboxRevision] = useState(0)
  const refreshInbox = useCallback(() => setInboxRevision((value) => value + 1), [])
  const realtime = useNotificationSocket(channels.data?.realtime, token, refreshInbox)
  const notifications = useSection('/notifications', token, onExpired, false, realtime === 'online' ? null : 45_000, inboxRevision)
  const labels = { tickets: ticketTitle, ...(companyClient && { entreprises: 'Mon entreprise' }) }
  const groups = [...(workspaceNavigation[role] ?? workspaceNavigation.client), ['Compte', ['compte']]]
  const activeItem = groups.some(([, routes]) => routes.includes(section)) && navigation.find((item) => item.id === section)
  const title = ticketId === 'nouveau' ? 'Nouveau ticket' : labels[section] ?? activeItem?.label
  const unread = notifications.data?.unread
  const initials = user.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()

  async function signOut() {
    setSigningOut(true)
    setLogoutError('')
    try {
      await onLogout()
    } catch {
      setLogoutError('La déconnexion a échoué. Réessayez.')
    } finally {
      setSigningOut(false)
    }
  }

  function searchTickets(event) {
    event.preventDefault()
    const form = event.currentTarget
    const search = new FormData(form).get('search').trim()
    navigate('/dashboard/tickets' + (search ? '?' + new URLSearchParams({ search }) : ''))
    form.reset()
    setNavigationOpen(false)
  }

  if (!activeItem || (itemId && !['tickets', 'entreprises'].includes(section))) return <Navigate to="/dashboard" replace />

  return (
    <div className="dash-shell" data-workspace={role} data-navigation-open={navigationOpen}>
      <header className="dash-header">
        <div className="workspace-header-brand">
          <button className="workspace-icon-button workspace-menu-toggle" type="button" aria-controls="workspace-navigation"
            aria-label={navigationOpen ? 'Fermer la navigation' : 'Ouvrir la navigation'} aria-expanded={navigationOpen}
            onClick={() => setNavigationOpen(!navigationOpen)}><Menu size={20} aria-hidden="true" /></button>
          <Link className="dash-brand" to="/dashboard" onClick={() => setNavigationOpen(false)}>
            <span className="workspace-brand-symbol"><Headset size={19} aria-hidden="true" /></span>
            <strong>SupportDesk</strong>
          </Link>
        </div>
        <form className="workspace-search" role="search" onSubmit={searchTickets}>
          <button className="workspace-icon-button" type="submit" aria-label="Rechercher un ticket"><Search size={17} aria-hidden="true" /></button>
          <input type="search" aria-label="Référence, titre ou description du ticket" name="search" maxLength={150} placeholder="Rechercher un ticket" />
        </form>
        <div className="workspace-header-actions">
          <Link className="workspace-icon-button workspace-header-bell" to={dashboardPath('notifications')}
            aria-label={unread ? `Notifications, ${unread} non lues` : 'Notifications'}
            onClick={() => setNavigationOpen(false)}>
            <Bell size={19} aria-hidden="true" />
            {unread > 0 && <span aria-hidden="true">{unread > 99 ? '99+' : unread}</span>}
          </Link>
          <Link className="dash-profile" to={dashboardPath('compte')} aria-label="Mon compte" onClick={() => setNavigationOpen(false)}>
            <span className="dash-avatar" aria-hidden="true">{initials}</span>
            <span><strong>{user.name}</strong><small>{user.role?.name}</small></span>
          </Link>
        </div>
      </header>
      <aside className="dash-sidebar" id="workspace-navigation">
        <div className="workspace-sidebar-role">
          <span className="workspace-role-dot" aria-hidden="true" />
          <span><strong>{user.role?.name}</strong>{companyClient && user.company?.name && <small>{user.company.name}</small>}</span>
        </div>
        <nav className="dash-nav" aria-label="Navigation du tableau de bord">
          {groups.map(([group, routes]) => (
            <div className="workspace-nav-group" key={group}>
              <p>{group}</p>
              {routes.map((id) => {
                const { label, icon: Icon } = navigation.find((item) => item.id === id)

                return <NavLink end={!['tickets', 'entreprises'].includes(id)} key={id} to={dashboardPath(id)}
                  onClick={() => setNavigationOpen(false)}>
                  <Icon size={17} aria-hidden="true" />{labels[id] ?? label}
                  {id === 'notifications' && unread > 0 && <span className="nav-unread">{unread}</span>}
                </NavLink>
              })}
            </div>
          ))}
        </nav>
        <button className="dash-logout" type="button" onClick={signOut} disabled={signingOut}>
          <LogOut size={18} aria-hidden="true" />{signingOut ? 'Déconnexion…' : 'Se déconnecter'}
        </button>
        {logoutError && <p className="dash-inline-error" role="alert">{logoutError}</p>}
      </aside>
      <main className="dash-main">
        <div className="dash-content">
          {section && <div className="workspace-page-heading">
            <nav className="workspace-breadcrumb" aria-label="Fil d’Ariane">
              <Link to="/dashboard">Vue d’ensemble</Link>
              <ChevronRight size={14} aria-hidden="true" />
              <span aria-current="page">{title}</span>
            </nav>
            <h1>{title}</h1>
          </div>}
          {section === '' && <WorkspaceOverview user={user} token={token} onExpired={onExpired} unread={unread} />}
          {section === 'tickets' && <Tickets token={token} user={user} onExpired={onExpired}
            id={ticketId} canCreate={supervisor || role === 'client' || companyClient} title={ticketTitle} />}
          {section === 'categories' && <PaginatedSection key="categories" token={token} onExpired={onExpired} supervisor={supervisor} admin={admin} />}
          {section === 'equipe' && <PaginatedSection key="team" token={token} onExpired={onExpired} team admin={admin} />}
          {section === 'referentiels' && <ReferenceSection token={token} onExpired={onExpired} staff={supervisor || technician} admin={admin} individual={role === 'client'} />}
          {section === 'statistiques' && <Reports token={token} onExpired={onExpired} individual={role === 'client'} />}
          {section === 'connaissances' && <Knowledge user={user} token={token} onExpired={onExpired} />}
          {section === 'notifications' && <Notifications token={token} onExpired={onExpired} onRead={refreshInbox}
            revision={inboxRevision} realtime={realtime} pushKey={channels.data?.push_public_key} />}
          {section === 'utilisateurs' && admin && <UserAdministration token={token} user={user} onExpired={onExpired} />}
          {section === 'entreprises' && admin && (itemId
            ? <CompanyDetails key={itemId} companyId={itemId} token={token} onExpired={onExpired} admin />
            : <Companies token={token} onExpired={onExpired} />)}
          {section === 'entreprises' && companyClient && <CompanyDetails companyId={user.company_id} token={token} onExpired={onExpired} />}
          {section === 'parametres' && admin && <Administration token={token} onExpired={onExpired} />}
          {section === 'compte' && account}
        </div>
      </main>
    </div>
  )
}

export default Dashboard
