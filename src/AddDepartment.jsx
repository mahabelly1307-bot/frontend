import { useId, useState } from 'react'
import { Plus, RefreshCw, X } from 'lucide-react'
import { useAction } from './services/useApi'

export function AddCompany({ token, onExpired, onCreated, primary = false }) {
  const action = useAction(token, onExpired)
  const formId = useId()
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState('')

  function submit(event) {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget))
    action.run({ method: 'post', url: '/companies', data }, (result) => {
      setOpen(false)
      setMessage(result.message)
      onCreated()
    })
  }

  return <>
    <button className={primary ? 'ticket-button' : 'ticket-button ticket-link-button'} type="button" aria-expanded={open} aria-controls={open ? formId : undefined}
      onClick={() => { setMessage(''); setOpen(!open) }} disabled={action.busy}>
      <Plus size={17} aria-hidden="true" /> Ajouter une entreprise
    </button>
    {message && <p className="notice success admin-form-feedback" role="status">{message}</p>}
    {open && <form id={formId} className="workspace-form admin-create-form" onSubmit={submit} aria-label="Nouvelle entreprise">
      {action.error && <p className="notice error" role="alert">{action.error}</p>}
      <label>Nom de l’entreprise<input name="name" required maxLength={150} /></label>
      <div className="workspace-actions">
        <button className="ticket-button" disabled={action.busy}><Plus size={15} aria-hidden="true" /> Créer l’entreprise</button>
        <button className="dash-text-button" type="button" disabled={action.busy} onClick={() => setOpen(false)}><X size={15} aria-hidden="true" /> Annuler</button>
      </div>
    </form>}
  </>
}

export default function AddDepartment({ companies, company, token, onExpired, onCreated, primary = false }) {
  const action = useAction(token, onExpired)
  const formId = useId()
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState('')

  function submit(event) {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget))
    if (company) data.company_id = company.id
    setMessage('')
    action.run({ method: 'post', url: '/departments', data }, (result) => {
      setOpen(false)
      setMessage(result.message)
      onCreated()
    })
  }

  return <>
    <button className={primary ? 'ticket-button' : 'ticket-button ticket-link-button'} type="button" aria-expanded={open} aria-controls={open ? formId : undefined}
      onClick={() => { setMessage(''); setOpen(!open) }} disabled={action.busy}>
      <Plus size={17} aria-hidden="true" /> Ajouter un département
    </button>
    {message && <p className="notice success admin-form-feedback" role="status">{message}</p>}
    {open && <form id={formId} className="workspace-form admin-create-form" onSubmit={submit} aria-label="Nouveau département">
      {action.error && <p className="notice error" role="alert">{action.error}</p>}
      {!company && <label>Entreprise<select name="company_id" defaultValue="" required>
        <option value="" disabled>Choisir une entreprise</option>
        {companies.data?.data.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
      </select></label>}
      {companies?.error && <button className="dash-text-button" type="button" onClick={companies.reload}><RefreshCw size={15} aria-hidden="true" /> Recharger les entreprises</button>}
      <label>Nom du département ou service<input name="name" required maxLength={150} /></label>
      <label>Description (facultative)<textarea name="description" rows={2} /></label>
      <div className="workspace-actions">
        <button className="ticket-button" disabled={action.busy}><Plus size={15} aria-hidden="true" /> Créer le département</button>
        <button className="dash-text-button" type="button" disabled={action.busy} onClick={() => setOpen(false)}><X size={15} aria-hidden="true" /> Annuler</button>
      </div>
    </form>}
  </>
}
