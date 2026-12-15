import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, Eye, History, Plus, Search, Ticket, Archive, Phone, RefreshCw, RotateCcw, Save, UserRoundPlus, X } from 'lucide-react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import api, { authorization } from './services/api'
import TicketWorkspace, { TicketTracking } from './TicketWorkspace'
import { loadApiData, useAction } from './services/useApi'

const base = '/dashboard/tickets'
const dateTime = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })

function formatDate(value) {
  return value ? dateTime.format(new Date(value)) : '—'
}

function useTicketData(url, token, onExpired, allPages = false) {
  const [result, setResult] = useState(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!url) return
    const controller = new AbortController()
    loadApiData(url, { ...authorization(token), signal: controller.signal }, allPages)
      .then((data) => {
        if (!controller.signal.aborted) setResult({ url, data })
      })
      .catch((error) => {
        if (controller.signal.aborted) return
        if (error.response?.status === 401) onExpired()
        else setResult({ url, error: error.response?.status === 403 || error.response?.status === 404
          ? 'Ce contenu est indisponible pour votre compte.'
          : 'Le chargement a échoué.' })
      })
    return () => controller.abort()
  }, [allPages, attempt, onExpired, token, url])

  return {
    ...(result?.url === url ? result : {}),
    refresh() { setAttempt((current) => current + 1) },
    retry() {
      setResult(null)
      setAttempt((current) => current + 1)
    },
  }
}

function TicketState({ request, children }) {
  if (request.error) return <p className="dash-state" role="alert">
    {request.error}{' '}<button className="dash-text-button" type="button" onClick={request.retry}><RefreshCw size={15} aria-hidden="true" /> Réessayer</button>
  </p>
  if (!request.data) return <p className="dash-state" role="status">Chargement…</p>
  return children
}

function TicketBadge({ item }) {
  return <span className="dash-badge ticket-badge">
    <i style={{ backgroundColor: item.color }} aria-hidden="true" />{item.name}
  </span>
}

function TicketList({ token, user, onExpired, canCreate, title }) {
  const [query, setQuery] = useSearchParams()
  const { search: listSearch, state } = useLocation()
  const archived = query.get('archived') === '1' && user.role?.slug === 'admin'
  const search = query.get('search') ?? ''
  const status = query.get('status_id') ?? ''
  const priority = query.get('priority_id') ?? ''
  const hasFilters = Boolean(search || status || priority)
  const page = Math.max(1, Number.parseInt(query.get('page'), 10) || 1)
  const filters = new URLSearchParams({ page, ...(search && { search }), ...(status && { status_id: status }),
    ...(priority && { priority_id: priority }), ...(archived && { archived: '1' }) })
  const request = useTicketData(`/tickets?${filters}`, token, onExpired)
  const statuses = useTicketData('/statuses', token, onExpired)
  const priorities = useTicketData('/priorities', token, onExpired)

  function applyFilters(event) {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    const appliedSearch = values.get('search').trim()
    setQuery({
      ...(appliedSearch && { search: appliedSearch }),
      ...(values.get('status') && { status_id: values.get('status') }),
      ...(values.get('priority') && { priority_id: values.get('priority') }),
      ...(archived && { archived: '1' }),
    })
  }

  function setPage(next) {
    const params = new URLSearchParams(filters)
    params.set('page', next)
    setQuery(params)
  }

  function clearFilters(event) {
    event.currentTarget.form.reset()
    setQuery(archived ? { archived: '1' } : {})
  }

  function toggleArchive() {
    const params = new URLSearchParams(filters)
    params.delete('page')
    if (archived) params.delete('archived')
    else params.set('archived', '1')
    setQuery(params)
  }

  return <section className="dash-panel ticket-list-panel">
    <div className="dash-panel-header">
      <h2><Ticket size={19} aria-hidden="true" />{title}</h2>
      <div className="workspace-actions">
        {user.role?.slug === 'admin' && <button className="ticket-button ticket-link-button" type="button"
          onClick={toggleArchive}>
          <Archive size={15} aria-hidden="true" /> {archived ? 'Voir les tickets courants' : 'Voir les archives'}
        </button>}
        {canCreate && !archived && <Link className="ticket-button" to={`${base}/nouveau`}><Plus size={17} aria-hidden="true" /> Nouveau ticket</Link>}
      </div>
    </div>
    {!archived && state?.createdReference && <p className="notice success ticket-created" role="status">
      Ticket créé. Référence <strong>{state.createdReference}</strong>.
    </p>}
    <form className="ticket-filters" onSubmit={applyFilters}>
      <label>Rechercher<input key={search} name="search" type="search" defaultValue={search} maxLength={150} placeholder="Référence, titre ou description" /></label>
      <label>Statut<select key={status + (statuses.data ? '-loaded' : '')} name="status" defaultValue={status}>
        <option value="">Tous les statuts</option>
        {statuses.data?.data.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <label>Priorité<select key={priority + (priorities.data ? '-loaded' : '')} name="priority" defaultValue={priority}>
        <option value="">Toutes les priorités</option>
        {priorities.data?.data.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <div className="ticket-filter-actions">
        <button className="ticket-button" type="submit"><Search size={16} aria-hidden="true" /> Rechercher</button>
        {hasFilters && <button className="ticket-button ticket-link-button" type="button" onClick={clearFilters}>
          <X size={16} aria-hidden="true" /> Effacer les filtres
        </button>}
      </div>
    </form>
    {(statuses.error || priorities.error) && <p className="dash-state" role="alert">
      Certains filtres sont indisponibles.{' '}
      <button className="dash-text-button" type="button" onClick={() => { statuses.retry(); priorities.retry() }}><RefreshCw size={15} aria-hidden="true" /> Réessayer</button>
    </p>}
    <TicketState request={request}>
      {request.data?.data.length ? <div className="dash-table-wrap" role="region" aria-label="Liste des tickets" tabIndex={0}>
        <table className="dash-table ticket-table">
          <thead><tr>
            <th scope="col">Ticket</th><th scope="col">Client ou entreprise</th><th scope="col">Technicien</th>
            <th scope="col">Statut</th><th scope="col">Priorité</th>
            <th scope="col">Catégorie</th><th scope="col">Créé le</th><th scope="col">Actions</th>
          </tr></thead>
          <tbody>{request.data.data.map((ticket) => {
            const detailPath = `${base}/${ticket.id}${archived ? '?archived=1' : ''}`
            const returnState = { listSearch }
            return <tr key={ticket.id}>
              <td><Link className="ticket-title-link" to={detailPath} state={returnState}>
                <strong>{ticket.title}</strong><small>{ticket.reference}</small>
              </Link></td>
              <td>{ticket.company?.name ?? ticket.requester?.name ?? 'Non renseigné'}</td>
              <td>{ticket.resolver?.name ?? ticket.technician?.name ?? 'Non affecté'}</td>
              <td><TicketBadge item={ticket.status} /></td><td><TicketBadge item={ticket.priority} /></td>
              <td>{ticket.category.name}</td><td>{formatDate(ticket.created_at)}</td>
              <td><div className="ticket-row-actions">
                {ticket.can_assign && !archived && <Link className="ticket-button ticket-link-button ticket-details-action"
                  to={detailPath + '#affectation'} state={returnState} aria-label={`Affecter un technicien au ticket ${ticket.reference}`}>
                  <UserRoundPlus size={15} aria-hidden="true" /> Affecter
                </Link>}
                <Link className="ticket-button ticket-link-button ticket-details-action" to={detailPath + '#suivi'} state={returnState}
                  aria-label={`Suivi du ticket ${ticket.reference}`}>
                  <History size={15} aria-hidden="true" /> Suivi
                </Link>
                <Link className="ticket-button ticket-link-button ticket-details-action" to={detailPath} state={returnState}
                  aria-label={`Voir les détails du ticket ${ticket.title} (${ticket.reference})`}>
                  <Eye size={15} aria-hidden="true" /> Voir les détails
                </Link>
              </div></td>
            </tr>
          })}</tbody>
        </table>
      </div> : <p className="dash-state ticket-empty">{hasFilters
        ? 'Aucun ticket ne correspond à ces filtres.'
        : 'Aucun ticket à afficher.'}</p>}
      {request.data?.meta.last_page > 1 && <nav className="dash-pagination" aria-label="Pagination des tickets">
        <button aria-label="Page précédente" type="button" disabled={page === 1} onClick={() => setPage(page - 1)}><ArrowLeft size={17} /></button>
        <span>Page {page} sur {request.data.meta.last_page}</span>
        <button aria-label="Page suivante" type="button" disabled={page >= request.data.meta.last_page} onClick={() => setPage(page + 1)}><ArrowRight size={17} /></button>
      </nav>}
    </TicketState>
  </section>
}

function NewTicket({ token, user, onExpired }) {
  const navigate = useNavigate()
  const [errors, setErrors] = useState({})
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [clientId, setClientId] = useState('')
  const admin = user.role?.slug === 'admin'
  const clients = useTicketData(admin ? '/users?clients_only=1&is_active=1&per_page=100' : null, token, onExpired, true)
  const selectedClient = clients.data?.data.find((client) => String(client.id) === clientId)
  const requester = selectedClient ?? user
  const categories = useTicketData('/categories?is_active=1&per_page=100', token, onExpired, true)
  const priorities = useTicketData('/priorities', token, onExpired)
  const hasDepartments = requester.role?.slug !== 'client'
  const departments = useTicketData(hasDepartments ? '/departments' : null, token, onExpired)
  const ready = categories.data && priorities.data && (!hasDepartments || departments.data)
  const failed = categories.error || priorities.error || (hasDepartments && departments.error)
  const noChoices = ready && (!categories.data.data.length || !priorities.data.data.length)
  const companyId = requester.company_id
  const departmentChoices = departments.data?.data.filter((item) =>
    item.is_active && (companyId == null ? item.is_internal : item.company_id === companyId)
  ) ?? []
  const defaultDepartment = departmentChoices.find((item) => item.id === requester.department?.id)?.id ?? ''

  async function submit(event) {
    event.preventDefault()
    if (busy) return

    const fields = Object.fromEntries(new FormData(event.currentTarget))
    if (!fields.client_id) delete fields.client_id
    setBusy(true)
    setErrors({})
    setNotice('')
    try {
      const { data } = await api.post('/tickets', fields, authorization(token))
      navigate(base, { replace: true, state: { createdReference: data.data.reference } })
    } catch (error) {
      if (error.response?.status === 401) onExpired()
      else if (error.response?.status === 422) setErrors(error.response.data.errors)
      else setNotice(error.response?.data?.message || 'Le ticket n’a pas pu être créé. Réessayez.')
    } finally {
      setBusy(false)
    }
  }

  function fieldError(name) {
    return errors[name]?.[0] && <span id={`ticket-${name}-error`} className="field-error" role="alert">{errors[name][0]}</span>
  }

  function fieldProps(name) {
    return { name, 'aria-invalid': Boolean(errors[name]), 'aria-describedby': errors[name] ? `ticket-${name}-error` : undefined }
  }

  return <section className="dash-panel ticket-form-panel">
    <div className="dash-panel-header">
      <h2><Ticket size={19} aria-hidden="true" /> Décrire votre demande</h2>
      <Link className="dash-panel-link" to={base}><ArrowLeft size={15} /> Retour aux tickets</Link>
    </div>
    {failed && <p className="dash-state" role="alert">Les choix du formulaire n’ont pas pu être chargés.{' '}
      <button type="button" className="dash-text-button" onClick={() => { categories.retry(); priorities.retry(); departments.retry() }}><RefreshCw size={15} aria-hidden="true" /> Réessayer</button>
    </p>}
    {!ready && !failed && <p className="dash-state" role="status">Chargement du formulaire…</p>}
    {noChoices && <p className="dash-state">La création d’un ticket nécessite au moins une catégorie active et une priorité.</p>}
    {ready && !noChoices && <form className="ticket-form" onSubmit={submit}>
      {notice && <p className="notice error" role="alert">{notice}</p>}
      {admin && <>
        <label>Créer le ticket pour
          <select {...fieldProps('client_id')} value={clientId} onChange={(event) => setClientId(event.target.value)}>
            <option value="">Moi-même</option>
            {clients.data?.data.map((client) => <option key={client.id} value={client.id}>
              {client.name} · {client.email}{client.company && ' · ' + client.company.name}
            </option>)}
          </select>
          {fieldError('client_id')}
        </label>
        {clients.error && <p className="workspace-muted" role="alert">La liste des clients est indisponible.{' '}
          <button type="button" className="dash-text-button" onClick={clients.retry}><RefreshCw size={15} aria-hidden="true" /> Réessayer</button>
        </p>}
        {!clients.error && !clients.data &&
          <p className="workspace-muted" role="status">Chargement des clients…</p>}
        {clients.data?.data.length === 0 && <p className="workspace-muted">Aucun client actif.</p>}
      </>}
      <label>Titre<input {...fieldProps('title')} required maxLength={255} placeholder="Ex. Impossible d’accéder à mon compte" />{fieldError('title')}</label>
      <label>Description<textarea {...fieldProps('description')} required maxLength={10000} rows={6}
        placeholder="Décrivez le problème et les étapes qui permettent de le reproduire." />{fieldError('description')}</label>
      <label>Téléphone de contact
        <input key={requester.id} {...fieldProps('contact_phone')} type="tel" autoComplete="tel" required maxLength={32}
          defaultValue={requester.phone ?? ''} placeholder="+212 6 12 34 56 78" />
        {fieldError('contact_phone')}
      </label>
      <div className="ticket-form-grid">
        <label>Catégorie<select {...fieldProps('category_id')} defaultValue="" required>
          <option value="" disabled>Choisir une catégorie</option>
          {categories.data.data.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>{fieldError('category_id')}</label>
        <label>Priorité<select {...fieldProps('priority_id')} defaultValue="" required>
          <option value="" disabled>Choisir une priorité</option>
          {priorities.data.data.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>{fieldError('priority_id')}</label>
        {hasDepartments && <label>Département ou service (facultatif)<select key={clientId} {...fieldProps('department_id')}
          defaultValue={defaultDepartment}>
          <option value="">Aucun département</option>
          {departmentChoices.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>{fieldError('department_id')}</label>}
      </div>
      <button className="ticket-button" type="submit" disabled={busy}><Plus size={15} aria-hidden="true" /> {busy ? 'Création…' : 'Créer le ticket'}</button>
    </form>}
  </section>
}

function TicketContactPhone({ ticket, token, onExpired, onUpdated }) {
  const [editing, setEditing] = useState(false)
  const [saved, setSaved] = useState(false)
  const action = useAction(token, onExpired)

  function submit(event) {
    event.preventDefault()
    const contactPhone = new FormData(event.currentTarget).get('contact_phone')
    action.run({ method: 'patch', url: `/tickets/${ticket.id}/contact-phone`, data: { contact_phone: contactPhone } }, () => {
      setEditing(false)
      setSaved(true)
      onUpdated()
    })
  }

  return <div>
    <dt>Téléphone de contact</dt>
    <dd>{ticket.contact_phone
      ? <a className="dash-panel-link" href={'tel:' + ticket.contact_phone.replace(/[^+0-9]/g, '')}>{ticket.contact_phone}</a>
      : 'Non renseigné'}
      {ticket.can_update_contact_phone && (editing
        ? <form className="workspace-form ticket-phone-editor" onSubmit={submit}>
          {action.error && <p className="notice error" role="alert">{action.error}</p>}
          <label>Numéro de téléphone<input name="contact_phone" type="tel" autoComplete="tel" required maxLength={32}
            defaultValue={ticket.contact_phone ?? ''} placeholder="+212 6 12 34 56 78" /></label>
          <div className="workspace-actions">
            <button className="ticket-button" type="submit" disabled={action.busy}><Save size={15} aria-hidden="true" /> Enregistrer</button>
            <button className="dash-text-button" type="button" disabled={action.busy} onClick={() => setEditing(false)}><X size={15} aria-hidden="true" /> Annuler</button>
          </div>
        </form>
        : <div><button type="button" className="dash-text-button" onClick={() => { setEditing(true); setSaved(false) }}>
          <Phone size={15} aria-hidden="true" /> {ticket.contact_phone ? 'Modifier le numéro' : 'Ajouter un numéro'}
        </button></div>)}
      {saved && <span className="workspace-muted" role="status">Numéro enregistré.</span>}
    </dd>
  </div>
}

function TicketDetails({ token, user, onExpired, id }) {
  const [query] = useSearchParams()
  const { hash, state } = useLocation()
  const navigate = useNavigate()
  const archived = query.get('archived') === '1' && user.role?.slug === 'admin'
  const returnSearch = state?.listSearch ?? (archived ? '?archived=1' : '')
  const restore = useAction(token, onExpired)
  const request = useTicketData(`/tickets/${id}${archived ? '?archived=1' : ''}`, token, onExpired)
  const ticket = request.data?.data

  useEffect(() => {
    if (!ticket?.id || !['#affectation', '#suivi'].includes(hash)) return
    const anchor = document.getElementById(hash.slice(1))
    if (anchor) {
      anchor.focus({ preventScroll: true })
      anchor.scrollIntoView({ block: 'start' })
    }
  }, [hash, ticket?.id])

  return <>
    <section className="dash-panel ticket-detail-panel">
    <div className="dash-panel-header">
      <h2><Ticket size={19} aria-hidden="true" />{ticket?.reference || 'Détail du ticket'}</h2>
      <Link className="dash-panel-link" to={{ pathname: base, search: returnSearch }}><ArrowLeft size={15} aria-hidden="true" /> Retour aux tickets</Link>
    </div>
    <TicketState request={request}>
      {ticket && <div className="ticket-detail">
        <h3>{ticket.title}</h3>
        <div className="ticket-detail-badges"><TicketBadge item={ticket.status} /><TicketBadge item={ticket.priority} /></div>
        <h4>Description</h4><p className="ticket-description">{ticket.description}</p>
        {ticket.resolution && <><h4>Résolution</h4><p className="ticket-description">{ticket.resolution}</p></>}
        <dl className="ticket-meta">
          <div><dt>{ticket.company ? 'Entreprise' : 'Demandeur'}</dt><dd>{ticket.company?.name ?? ticket.requester?.name ?? 'Non renseigné'}</dd></div>
          {ticket.company && ticket.requester && <div><dt>Demandeur</dt><dd>{ticket.requester.name}</dd></div>}
          <div><dt>{ticket.resolver ? 'Résolu par' : 'Technicien affecté'}</dt><dd>{ticket.resolver?.name ?? ticket.technician?.name ?? 'Non affecté'}</dd></div>
          <TicketContactPhone key={ticket.id} ticket={ticket} token={token} onExpired={onExpired} onUpdated={request.refresh} />
          <div><dt>Catégorie</dt><dd>{ticket.category.name}</dd></div>
          {user.role?.slug !== 'client' && <div><dt>Département</dt><dd>{ticket.department?.name ?? '—'}</dd></div>}
          <div><dt>Créé le</dt><dd>{formatDate(ticket.created_at)}</dd></div>
          <div><dt>Échéance de première réponse</dt><dd>{formatDate(ticket.first_response_due_at)}</dd></div>
          <div><dt>Échéance de résolution</dt><dd>{formatDate(ticket.due_at)}</dd></div>
        </dl>
      </div>}
    </TicketState>
    </section>
    {ticket && !archived && <TicketWorkspace key={ticket.id} ticket={ticket} user={user} token={token}
      onExpired={onExpired} onChange={request.refresh} />}
    {ticket && archived && <><TicketTracking key={ticket.id} ticket={ticket} token={token} onExpired={onExpired} archived />
    <section className="dash-panel workspace-body">
      {restore.error && <p className="notice error" role="alert">{restore.error}</p>}
      <button className="ticket-button" disabled={restore.busy} onClick={() => restore.run(
        { method: 'patch', url: '/tickets/' + id + '/restore' }, () => navigate(base + '/' + id, { replace: true }),
      )}><RotateCcw size={15} aria-hidden="true" /> Restaurer le ticket</button>
    </section></>}
  </>
}

export default function Tickets({ token, user, onExpired, id, canCreate, title }) {
  if (id === 'nouveau') return canCreate
    ? <NewTicket token={token} user={user} onExpired={onExpired} />
    : <p className="dash-state" role="alert">Votre rôle ne permet pas de créer un ticket. <Link className="dash-panel-link" to={base}>Retour aux tickets</Link></p>
  if (id && !/^\d+$/.test(id)) return <p className="dash-state" role="alert">Ticket introuvable. <Link className="dash-panel-link" to={base}>Retour aux tickets</Link></p>
  if (id) return <TicketDetails token={token} user={user} onExpired={onExpired} id={id} />
  return <TicketList token={token} user={user} onExpired={onExpired} canCreate={canCreate} title={title} />
}
