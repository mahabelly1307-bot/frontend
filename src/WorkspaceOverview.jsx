import { lazy, Suspense, useState } from 'react'
import {
  ArrowRight, Bell, BookOpen, Building2, ChartNoAxesCombined, CircleCheck, Clock3, Headset,
  Layers3, ListChecks, Plus, ShieldCheck, Star, Ticket, UserRound, Users, Wrench,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useSection } from './services/useApi'

const TicketTrend = lazy(() => import('./TicketTrend'))
const number = new Intl.NumberFormat('fr-FR')
const shortDate = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: 'Europe/Paris' })
const fullDate = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' })
const colors = ['#315dcb', '#16857c', '#8252be', '#d58036', '#5079af', '#73839c']

const layouts = {
  admin: {
    title: 'Administration',
    description: 'Suivez l’activité du support et gérez les comptes et les entreprises.',
    primary: [Plus, 'Nouveau ticket', 'tickets/nouveau'],
    sideTitle: 'Comptes par rôle',
    sideIcon: ShieldCheck,
    quick: [[Users, 'Gérer les utilisateurs', 'utilisateurs'], [Building2, 'Gérer les entreprises', 'entreprises'], [Layers3, 'Gérer les catégories', 'categories']],
  },
  manager: {
    title: 'Pilotage du support',
    description: 'Suivez les tickets en cours, la charge de l’équipe et les délais de traitement.',
    primary: [ListChecks, 'Ouvrir la file de tickets', 'tickets'],
    sideTitle: 'Tickets par statut',
    sideIcon: ListChecks,
    quick: [[Users, 'Voir l’équipe technique', 'equipe'], [ChartNoAxesCombined, 'Suivre les délais SLA', 'statistiques'], [Plus, 'Créer un ticket', 'tickets/nouveau']],
  },
  technician: {
    title: 'Mes interventions',
    description: 'Retrouvez les tickets qui vous sont assignés et suivez vos résultats.',
    primary: [Wrench, 'Voir mes affectations', 'tickets'],
    sideTitle: 'Mes spécialités',
    sideIcon: Wrench,
    quick: [[Bell, 'Voir mes notifications', 'notifications'], [BookOpen, 'Consulter les guides', 'connaissances'], [UserRound, 'Gérer mon profil', 'compte']],
  },
  company_client: {
    title: 'Espace entreprise',
    description: 'Suivez les demandes de votre entreprise et gérez ses services.',
    primary: [Plus, 'Nouvelle demande', 'tickets/nouveau'],
    sideTitle: 'Tickets par service',
    sideIcon: Building2,
    quick: [[Building2, 'Gérer mes services', 'entreprises'], [ChartNoAxesCombined, 'Statistiques de l’entreprise', 'statistiques'], [BookOpen, 'Consulter l’aide', 'connaissances']],
  },
  client: {
    title: 'Mes demandes',
    description: 'Créez une demande et retrouvez les réponses du support.',
    primary: [Plus, 'Nouvelle demande', 'tickets/nouveau'],
    sideTitle: 'Suivi de mes demandes',
    sideIcon: ListChecks,
    quick: [[Ticket, 'Voir tous mes tickets', 'tickets'], [BookOpen, 'Consulter l’aide', 'connaissances'], [UserRound, 'Mettre à jour mon profil', 'compte']],
  },
}

function Card({ title, icon: Icon, action, children }) {
  return <section className="dash-panel workspace-overview-card">
    <div className="dash-panel-header">
      <h2><Icon size={19} aria-hidden="true" /> {title}</h2>
      {action}
    </div>
    {children}
  </section>
}

function WorkspaceData({ request, children }) {
  if (request.error) return <p className="dash-state" role="alert">{request.error}{' '}
    <button className="dash-text-button" type="button" onClick={request.reload}>Réessayer</button>
  </p>
  if (!request.data) return <p className="dash-state" role="status">Chargement…</p>
  return children
}

function Breakdown({ rows, empty }) {
  const max = Math.max(1, ...rows.map((row) => row.total))
  if (!rows.length) return <p className="dash-state">{empty}</p>
  return <ul className="workspace-breakdown">
    {rows.map((row, index) => <li key={row.id ?? 'unassigned'}>
      <div><span>{row.name ?? 'Aucun service'}</span><strong>{number.format(row.total)}</strong></div>
      <div className="workspace-breakdown-track" aria-hidden="true">
        <span style={{ width: `${row.total / max * 100}%`, backgroundColor: colors[index % colors.length] }} />
      </div>
    </li>)}
  </ul>
}

function RecentTickets({ tickets }) {
  if (!tickets.length) return <p className="dash-state">Aucun ticket à afficher.</p>
  return <ul className="workspace-recents">
    {tickets.map((ticket) => <li key={ticket.id}>
      <Link to={`/dashboard/tickets/${ticket.id}`}>
        <span className="workspace-ticket-icon"><Ticket size={17} aria-hidden="true" /></span>
        <span className="workspace-recent-name"><strong>{ticket.title}</strong><small>{ticket.reference}</small></span>
        <span className="workspace-recent-status">{ticket.status.name}</span>
        <time dateTime={ticket.created_at}>{shortDate.format(new Date(ticket.created_at))}</time>
        <ArrowRight size={15} aria-hidden="true" />
      </Link>
    </li>)}
  </ul>
}

export default function WorkspaceOverview({ user, token, onExpired, unread }) {
  const [today] = useState(() => fullDate.format(new Date()))
  const role = user.role?.slug
  const layout = layouts[role] ?? layouts.client
  const report = useSection('/dashboard/statistics', token, onExpired)
  const latest = useSection('/tickets?per_page=5&sort=-updated_at', token, onExpired)
  const detailsPath = {
    admin: '/users/statistics',
    manager: '/technicians?per_page=1',
    technician: `/technicians/${user.id}`,
    company_client: user.company_id ? `/companies/${user.company_id}` : null,
  }
  const details = useSection(detailsPath[role], token, onExpired)
  const stats = report.data?.data
  const extra = details.data?.data
  const finished = stats ? stats.total - stats.open : null
  const metrics = {
    admin: [[Users, 'Utilisateurs', details.data?.total_users], [Ticket, 'Tickets ouverts', stats?.open],
      [Headset, 'Techniciens', details.data?.total_technicians], [Bell, 'Notifications non lues', unread]],
    manager: [[Ticket, 'Tickets ouverts', stats?.open], [ListChecks, 'À affecter', stats?.unassigned],
      [Clock3, 'En retard', stats?.overdue], [Headset, 'Techniciens actifs', details.data?.meta?.total]],
    technician: [[Ticket, 'Affectations actives', extra?.active_assignments], [CircleCheck, 'Tickets résolus', extra?.resolved_tickets],
      [Star, 'Note moyenne', extra?.average_rating], [Bell, 'Notifications non lues', unread]],
    company_client: [[Ticket, 'Tickets de l’entreprise', stats?.total], [Clock3, 'Tickets ouverts', stats?.open],
      [CircleCheck, 'Tickets terminés', finished], [Building2, 'Services actifs', extra?.departments?.filter((item) => item.is_active).length]],
    client: [[Ticket, 'Mes tickets', stats?.total], [Clock3, 'En cours de suivi', stats?.open],
      [CircleCheck, 'Tickets terminés', finished], [Bell, 'Notifications non lues', unread]],
  }
  const [PrimaryIcon, primaryLabel, primaryPath] = layout.primary
  const distribution = role === 'admin'
    ? details.data?.users_by_role?.map(({ id, name, users_count }) => ({ id, name, total: users_count }))
    : role === 'company_client' ? stats?.by_department : stats?.by_status
  const monthly = stats?.monthly?.slice(-8)
  const companyName = role === 'company_client' ? extra?.name ?? user.company?.name : null

  return <>
    <div className="workspace-intro">
      <div>
        <p className="workspace-date"><Clock3 size={14} aria-hidden="true" /> {today}</p>
        <h1>{companyName ?? layout.title}</h1>
        <p>{layout.description}</p>
      </div>
      <Link className="ticket-button workspace-primary-action" to={'/dashboard/' + primaryPath}>
        <PrimaryIcon size={17} aria-hidden="true" /> {primaryLabel}
      </Link>
    </div>
    {report.error && <p className="dash-inline-error" role="alert">Les indicateurs de tickets sont indisponibles.{' '}
      <button className="dash-text-button" type="button" onClick={report.reload}>Réessayer</button>
    </p>}
    <div className="dash-metrics" aria-label="Indicateurs">
      {(metrics[role] ?? metrics.client).map(([Icon, label, value]) => <div className="dash-metric" key={label}>
        <div className="workspace-metric-label"><p>{label}</p><span className="dash-metric-icon"><Icon size={18} aria-hidden="true" /></span></div>
        <strong>{value == null ? '—' : number.format(value)}</strong>
      </div>)}
    </div>
    <div className="dash-overview-grid">
      <Card title={role === 'technician' ? 'Tickets assignés par mois' : 'Évolution des tickets'} icon={ChartNoAxesCombined}
        action={<Link className="dash-panel-link" to="/dashboard/statistiques">Statistiques <ArrowRight size={15} aria-hidden="true" /></Link>}>
        <WorkspaceData request={report}>
          {monthly?.length ? <Suspense fallback={<p className="dash-state" role="status">Chargement du graphique…</p>}>
            <TicketTrend data={monthly} overview />
          </Suspense> : <p className="dash-state">Le graphique apparaîtra dès le premier ticket.</p>}
        </WorkspaceData>
      </Card>
      <Card title={layout.sideTitle} icon={layout.sideIcon}>
        <WorkspaceData request={role === 'admin' || role === 'technician' ? details : report}>
          {role === 'technician'
            ? (extra?.specialties?.length ? <ul className="workspace-specialties">
              {extra.specialties.map(({ id, name }) => <li key={id}><Wrench size={16} aria-hidden="true" /> {name}</li>)}
            </ul> : <p className="dash-state">Aucune spécialité attribuée.</p>)
            : <Breakdown rows={distribution ?? []} empty="Aucune donnée disponible." />}
        </WorkspaceData>
      </Card>
    </div>
    <div className="dash-overview-grid">
      <Card title={role === 'technician' ? 'Mes dernières affectations' : 'Tickets récents'} icon={Ticket}
        action={<Link className="dash-panel-link" to="/dashboard/tickets">Voir la liste <ArrowRight size={15} aria-hidden="true" /></Link>}>
        <WorkspaceData request={latest}><RecentTickets tickets={latest.data?.data ?? []} /></WorkspaceData>
      </Card>
      <Card title="Accès rapides" icon={Layers3}>
        <ul className="workspace-quick-links">
          {layout.quick.map(([Icon, text, path]) => <li key={path}><Link to={'/dashboard/' + path}>
            <span><Icon size={17} aria-hidden="true" /> {text}</span><ArrowRight size={15} aria-hidden="true" />
          </Link></li>)}
        </ul>
      </Card>
    </div>
  </>
}
