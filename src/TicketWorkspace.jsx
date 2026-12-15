import { useEffect, useState } from 'react'
import { Clock3, History, MessageSquare, Paperclip, Star, Archive, ArrowLeft, ArrowRight, Check, Pencil, RefreshCw, Save, Trash2, UserRoundMinus, UserRoundPlus, X } from 'lucide-react'
import { downloadBlob, useAction, useSection } from './services/useApi'

const date = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })
const outcomes = { yes: 'Oui', partial: 'Partiellement', no: 'Non' }
const scoreFields = [
  ['quality_score', 'Qualité'],
  ['speed_score', 'Rapidité'],
  ['communication_score', 'Communication'],
  ['professionalism_score', 'Professionnalisme'],
]
const labels = {
  in_progress: 'Prendre en charge', on_hold: 'Mettre en attente', resolved: 'Résoudre',
  closed: 'Clôturer', reopened: 'Rouvrir', cancelled: 'Annuler',
}

function Section({ icon: Icon, title, children, id }) {
  return <section className="dash-panel ticket-detail-panel workspace-section" aria-labelledby={id}>
    <div className="dash-panel-header"><h2 id={id} tabIndex={id ? -1 : undefined} className={id ? 'ticket-anchor' : undefined}>
      <Icon size={19} aria-hidden="true" />{title}
    </h2></div>
    <div className="workspace-body">{children}</div>
  </section>
}

function Load({ request, children }) {
  if (request.error) return <p role="alert">{request.error}{' '}<button className="dash-text-button" onClick={request.reload}><RefreshCw size={15} aria-hidden="true" /> Réessayer</button></p>
  if (!request.data) return <p role="status">Chargement…</p>
  return children
}

function ErrorText({ action }) {
  return action.error && <p className="notice error" role="alert">{action.error}</p>
}

function TicketActions({ ticket, user, token, onExpired, onChange, base }) {
  const role = user.role?.slug
  const supervisor = role === 'admin' || role === 'manager'
  const assigned = ticket.technician?.id === user.id && role === 'technician'
  const status = ticket.status.slug
  const final = status === 'closed' || status === 'cancelled'
  const canAssign = ticket.can_assign
  const team = useSection(canAssign ? '/technicians?per_page=100' : null, token, onExpired, false, null, 0, true)
  const action = useAction(token, onExpired)
  const [target, setTarget] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [assignmentMessage, setAssignmentMessage] = useState('')
  const allowed = []

  if (assigned && ['assigned', 'on_hold', 'reopened'].includes(status)) allowed.push('in_progress')
  if (assigned && status === 'in_progress') allowed.push('on_hold')
  if (assigned && ['in_progress', 'on_hold'].includes(status)) allowed.push('resolved')
  if (supervisor || ['client', 'company_client'].includes(role)) {
    if (status === 'resolved') allowed.push('closed')
    if (['resolved', 'closed'].includes(status)) allowed.push('reopened')
    if (status === 'new') allowed.push('cancelled')
  }
  if (!canAssign && !allowed.length && !(role === 'admin' && final)) return null

  function transition(event) {
    event.preventDefault()
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    const cancelled = target === 'cancelled'
    action.run({ method: 'patch', url: base + (cancelled ? '/cancel' : '/status'), data: { status: target, ...fields } }, () => {
      setTarget('')
      onChange()
    })
  }

  function assign(event) {
    event.preventDefault()
    setAssignmentMessage('')
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    action.run({ method: 'put', url: base + '/assignment', data: fields }, (response) => {
      setAssignmentMessage(`Ticket affecté à ${response.data.technician.name}.`)
      onChange()
    })
  }

  function unassign() {
    setAssignmentMessage('')
    action.run({ method: 'delete', url: base + '/assignment' }, onChange)
  }

  return <Section title="Actions du ticket" icon={Clock3}>
    <ErrorText action={action} />
    {canAssign && <div className="ticket-assignment">
      <h3 id="affectation" className="ticket-anchor" tabIndex={-1}>Affecter un technicien</h3>
      {assignmentMessage && <p className="notice success" role="status">{assignmentMessage}</p>}
      <Load request={team}><form className="workspace-form" aria-labelledby="affectation" onSubmit={assign}>
        <label>Technicien<select key={ticket.technician?.id ?? 'unassigned'} name="technician_id" required defaultValue={ticket.technician?.id ?? ''}>
          <option value="" disabled>Choisir un technicien</option>
          {team.data?.data.map((member) => <option value={member.id} key={member.id}>{member.name} · {member.active_assignments} en cours</option>)}
        </select></label>
        <div className="workspace-actions">
          <button className="ticket-button" type="submit" disabled={action.busy || !team.data?.data.length}><UserRoundPlus size={15} aria-hidden="true" /> Affecter</button>
          {ticket.technician && <button type="button" className="ticket-button ticket-link-button" disabled={action.busy}
            onClick={unassign}><UserRoundMinus size={15} aria-hidden="true" /> Retirer l’affectation</button>}
        </div>
        {!team.data?.data.length && <p className="workspace-muted">Aucun technicien actif disponible.</p>}
      </form></Load>
    </div>}
    {allowed.length > 0 && <form className="workspace-form" onSubmit={transition}>
      <label>Changer l’état<select value={target} onChange={(event) => setTarget(event.target.value)} required>
        <option value="">Choisir une action</option>
        {allowed.map((value) => <option value={value} key={value}>{labels[value]}</option>)}
      </select></label>
      {target === 'resolved' && <label>Solution<textarea name="resolution" required rows={3} maxLength={10000} /></label>}
      {['reopened', 'cancelled'].includes(target) && <label>Motif<textarea name="reason" required rows={3} maxLength={2000} /></label>}
      <button className="ticket-button" disabled={!target || action.busy}><Check size={15} aria-hidden="true" /> Appliquer</button>
    </form>}
    {role === 'admin' && final && (
      confirming ? <div className="workspace-actions">
        <span>Archiver ce ticket ?</span>
        <button className="ticket-button" disabled={action.busy} onClick={() => action.run({ method: 'delete', url: base }, onChange)}><Check size={15} aria-hidden="true" /> Confirmer</button>
        <button className="dash-text-button" onClick={() => setConfirming(false)}><ArrowLeft size={15} aria-hidden="true" /> Retour</button>
      </div> : <button className="ticket-button ticket-link-button" onClick={() => setConfirming(true)}><Archive size={15} aria-hidden="true" /> Archiver le ticket</button>
    )}
  </Section>
}

function Conversation({ ticket, user, token, onExpired, onChange, base }) {
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState(null)
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 20_000)
    return () => clearInterval(timer)
  }, [])
  const request = useSection(base + '/comments?page=' + page, token, onExpired)
  const action = useAction(token, onExpired)
  const client = ['client', 'company_client'].includes(user.role?.slug)
  const closed = ['closed', 'cancelled'].includes(ticket.status.slug)

  function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = Object.fromEntries(new FormData(form))
    if (!editing) fields.is_internal = fields.is_internal === 'on'
    action.run({ method: editing ? 'patch' : 'post', url: base + '/comments' + (editing ? '/' + editing.id : ''), data: fields }, () => {
      form.reset()
      setEditing(null)
      const after = !editing ? Math.ceil(((request.data?.meta.total ?? 0) + 1) / 20) : page
      if (after !== page) setPage(after)
      else request.reload()
      onChange()
    })
  }

  return <Section title="Conversation" icon={MessageSquare}>
    <Load request={request}>
      {request.data?.data.length ? <ul className="workspace-messages">
        {request.data.data.map((comment) => {
          const owner = comment.author?.id === user.id
          const editable = owner && !closed && now - new Date(comment.created_at).getTime() <= 30 * 60 * 1000
          return <li className={comment.is_internal ? 'internal-message' : undefined} key={comment.id}>
            <div><strong>{comment.author?.name || 'Compte archivé'}</strong>{comment.is_internal && <span className="dash-badge">Note interne</span>}
              <time dateTime={comment.created_at}>{date.format(new Date(comment.created_at))}</time></div>
            <p>{comment.content}</p>
            {(editable || user.role?.slug === 'admin') && <div className="workspace-actions">
              {editable && <button className="dash-text-button" onClick={() => setEditing(comment)}><Pencil size={15} aria-hidden="true" /> Modifier</button>}
              <button className="dash-text-button" onClick={() => {
                if (window.confirm('Supprimer ce message ?')) action.run({ method: 'delete', url: base + '/comments/' + comment.id }, request.reload)
              }}><Trash2 size={15} aria-hidden="true" /> Supprimer</button>
            </div>}
          </li>
        })}
      </ul> : <p className="workspace-muted">Aucun message pour le moment.</p>}
      {request.data?.meta.last_page > 1 && <div className="workspace-actions">
        <button className="dash-text-button" disabled={page === 1} onClick={() => setPage(page - 1)}><ArrowLeft size={15} aria-hidden="true" /> Page précédente</button>
        <span>Page {page} / {request.data.meta.last_page}</span>
        <button className="dash-text-button" disabled={page >= request.data.meta.last_page} onClick={() => setPage(page + 1)}><ArrowRight size={15} aria-hidden="true" /> Page suivante</button>
      </div>}
    </Load>
    <ErrorText action={action} />
    {!closed && <form className="workspace-form" onSubmit={submit} key={editing?.id ?? 'new'}>
      <label>{editing ? 'Modifier le message' : 'Votre message'}<textarea name="content" rows={3} required maxLength={10000} defaultValue={editing?.content} /></label>
      {!client && !editing && <label className="workspace-check"><input name="is_internal" type="checkbox" /> Note interne</label>}
      <div className="workspace-actions">
        <button className="ticket-button" disabled={action.busy}><Save size={15} aria-hidden="true" /> {editing ? 'Enregistrer' : 'Envoyer'}</button>
        {editing && <button className="dash-text-button" type="button" onClick={() => setEditing(null)}><X size={15} aria-hidden="true" /> Annuler</button>}
      </div>
    </form>}
  </Section>
}

function Files({ ticket, token, onExpired, base }) {
  const request = useSection(base + '/attachments', token, onExpired)
  const action = useAction(token, onExpired)
  const closed = ['closed', 'cancelled'].includes(ticket.status.slug)

  return <Section title="Pièces jointes" icon={Paperclip}>
    <Load request={request}>
      {request.data?.data.length ? <ul className="workspace-files">
        {request.data.data.map((file) => <li key={file.id}>
          <button className="dash-text-button" disabled={action.busy} onClick={() => action.run({
            method: 'get', url: base + '/attachments/' + file.id, responseType: 'blob',
          }, (blob) => downloadBlob(blob, file.original_name))}>{file.original_name}</button> <small>{Math.max(1, Math.round(file.size / 1024))} Ko</small>
        </li>)}
      </ul> : <p className="workspace-muted">Aucun fichier associé.</p>}
    </Load>
    <ErrorText action={action} />
    {!closed && <form className="workspace-form" onSubmit={(event) => {
      event.preventDefault()
      const form = event.currentTarget
      action.run({ method: 'post', url: base + '/attachments', data: new FormData(form),
        headers: { 'Content-Type': 'multipart/form-data' } }, () => { form.reset(); request.reload() })
    }}>
      <label>Ajouter des fichiers<input name="files[]" type="file" required multiple accept=".jpg,.jpeg,.png,.pdf,.docx,.xlsx,.txt" /></label>
      <button className="ticket-button" disabled={action.busy}><Paperclip size={15} aria-hidden="true" /> Joindre les fichiers</button>
    </form>}
  </Section>
}

function Rating({ ticket, user, token, onExpired, base }) {
  const request = useSection(base + '/rating', token, onExpired, true)
  const action = useAction(token, onExpired)
  const rating = request.data?.data
  const [editing, setEditing] = useState(false)
  const client = ['client', 'company_client'].includes(user.role?.slug)

  if (ticket.status.slug !== 'closed') return null
  return <Section title="Évaluation du support" icon={Star}>
    <Load request={request}>
      {rating && !editing && <div className="workspace-form">
        <p><strong>{Number(rating.score).toLocaleString('fr-FR')} / 5</strong> · Problème résolu {' '}{outcomes[rating.resolution_status]}</p>
        {rating.feedback && <p>{rating.feedback}</p>}
        {client && <button className="dash-text-button" onClick={() => setEditing(true)}><Pencil size={15} aria-hidden="true" /> Modifier mon évaluation</button>}
      </div>}
      {!client && !rating && <p className="workspace-muted">Aucune évaluation disponible.</p>}
      {client && (!rating || editing) && <form className="workspace-form" key={rating?.id ?? 'new'} onSubmit={(event) => {
        event.preventDefault()
        action.run({ method: rating ? 'put' : 'post', url: base + '/rating',
          data: Object.fromEntries(new FormData(event.currentTarget)) }, () => { setEditing(false); request.reload() })
      }}>
        <div className="workspace-scores">{scoreFields.map(([key, label]) => <label key={key}>{label}
          <select name={key} required defaultValue={rating?.[key] ?? ''}><option value="" disabled>Note sur 5</option>
            {[1, 2, 3, 4, 5].map((mark) => <option key={mark}>{mark}</option>)}
          </select></label>)}</div>
        <label>Votre problème est-il résolu ?<select name="resolution_status" defaultValue={rating?.resolution_status ?? 'yes'}>
          {Object.entries(outcomes).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
        <label>Votre avis (facultatif)<textarea name="feedback" rows={3} maxLength={4000} defaultValue={rating?.feedback ?? ''} /></label>
        <button className="ticket-button" disabled={action.busy}><Save size={15} aria-hidden="true" /> Enregistrer l’évaluation</button>
      </form>}
    </Load>
    <ErrorText action={action} />
  </Section>
}

export function TicketTracking({ ticket, token, onExpired, archived = false, revision = 0 }) {
  const [page, setPage] = useState(1)
  const params = new URLSearchParams({ page, ...(archived && { archived: '1' }) })
  const history = useSection(`/tickets/${ticket.id}/history?${params}`, token, onExpired, false, null, revision)
  const milestones = [
    ['Création', ticket.created_at], ['Première réponse', ticket.first_response_at],
    ['Résolution', ticket.resolved_at], ['Clôture', ticket.closed_at],
  ]

  return <Section title="Suivi du ticket" icon={History} id="suivi">
    <p className="ticket-tracking-status"><strong>Statut actuel</strong> <span className="dash-badge ticket-badge">
      <i style={{ backgroundColor: ticket.status.color }} aria-hidden="true" /> {ticket.status.name}
    </span></p>
    <dl className="ticket-meta">
      {milestones.filter(([, timestamp]) => timestamp).map(([label, timestamp]) => <div key={label}>
        <dt>{label}</dt><dd><time dateTime={timestamp}>{date.format(new Date(timestamp))}</time></dd>
      </div>)}
    </dl>
    <h3 className="ticket-tracking-heading">Historique des étapes</h3>
    <Load request={history}>
      {history.data?.data.length ? <ol className="workspace-history ticket-timeline">{history.data.data.map((event) => (
        <li key={event.id}><time dateTime={event.created_at}>{date.format(new Date(event.created_at))}</time> <span>{event.description}</span></li>
      ))}</ol> : <p className="workspace-muted">Aucun événement enregistré.</p>}
      {history.data?.meta.last_page > 1 && <nav className="dash-pagination" aria-label="Pagination de l’historique">
        <button type="button" aria-label="Page précédente" disabled={page === 1} onClick={() => setPage(page - 1)}><ArrowLeft size={16} aria-hidden="true" /></button>
        <span>Page {page} sur {history.data.meta.last_page}</span>
        <button type="button" aria-label="Page suivante" disabled={page >= history.data.meta.last_page} onClick={() => setPage(page + 1)}><ArrowRight size={16} aria-hidden="true" /></button>
      </nav>}
    </Load>
  </Section>
}

export default function TicketWorkspace({ ticket, user, token, onExpired, onChange }) {
  const base = '/tickets/' + ticket.id
  const props = { ticket, user, token, onExpired, onChange, base }
  const [historyRevision, setHistoryRevision] = useState(0)
  const refresh = () => { onChange(); setHistoryRevision((current) => current + 1) }

  return <div className="ticket-workspace">
    <TicketActions {...props} onChange={refresh} />
    <TicketTracking ticket={ticket} token={token} onExpired={onExpired} revision={historyRevision} />
    <Conversation {...props} onChange={refresh} />
    <Files {...props} />
    <Rating {...props} />
  </div>
}
