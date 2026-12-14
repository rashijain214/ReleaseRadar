import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  Activity, ArrowDownToLine, ArrowUpRight, BarChart3, Bell, Boxes,
  Check, CircleHelp, GitBranch, GitCommitHorizontal, Github, LayoutDashboard,
  LogOut, Menu, Rocket, Settings, ShieldCheck, X
} from "lucide-react";
import {
  Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis
} from "recharts";
import { Link, Navigate, NavLink, Route, Routes, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { api, getErrorMessage } from "./api";
import { useAuth, type User } from "./auth";

type Repository = {
  _id: string;
  fullName: string;
  description: string;
  private: boolean;
  language: string | null;
  htmlUrl: string;
  pushedAt: string | null;
  isMonitored?: boolean;
};
type Workflow = {
  _id: string;
  name: string;
  status: string;
  conclusion: string | null;
  branch: string;
  event: string;
  htmlUrl: string;
  updatedAtGitHub: string | null;
  repositoryId?: { fullName: string; htmlUrl: string };
};
type Release = {
  _id: string;
  tagName: string;
  name: string;
  htmlUrl: string;
  publishedAt: string | null;
  body?: string;
  author?: string;
  repositoryId?: { fullName: string };
};
type Deployment = {
  _id: string;
  environment: string;
  ref: string;
  state: string;
  htmlUrl: string;
  deployedAt: string | null;
  repositoryId?: { fullName: string };
};
type Notification = {
  _id: string;
  type: string;
  title: string;
  message: string;
  url: string;
  readAt: string | null;
  createdAt: string;
};
type Analytics = {
  totalRepositories: number;
  totalRuns: number;
  successfulRuns: number;
  failedRuns: number;
  deployments: number;
  completedRuns: number;
  successRate: number | null;
  averageDurationMs: number | null;
  totalReleases: number;
  buildTrends: { date: string; successful: number; failed: number }[];
  repositoryFailures: { repository: string; failures: number }[];
};

function useApi<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    api.get<T>(path)
      .then(({ data: result }) => { if (active) setData(result); })
      .catch((reason: unknown) => { if (active) setError(getErrorMessage(reason)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [path, version]);

  return { data, loading, error, reload: () => setVersion((value) => value + 1) };
}

function Protected({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="screen-state"><span className="spinner" />Checking session</div>;
  return user ? <>{children}</> : <Navigate to="/login" replace />;
}

function App() {
  return (
    <Routes>
      <Route path="/login" element={<AuthPage mode="login" />} />
      <Route path="/register" element={<AuthPage mode="register" />} />
      <Route path="*" element={<Protected><DashboardLayout /></Protected>} />
    </Routes>
  );
}

function AuthPage({ mode }: { mode: "login" | "register" }) {
  const { user, acceptSession } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const registering = mode === "register";
  if (user) return <Navigate to="/" replace />;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const { data } = await api.post<{ token: string; user: User }>(
        `/auth/${registering ? "register" : "login"}`,
        {
          name: form.get("name"),
          email: form.get("email"),
          password: form.get("password")
        }
      );
      acceptSession(data.token, data.user);
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-card">
        <Link to="/login" className="brand auth-brand"><span className="brand-mark"><Activity size={19} /></span>ReleaseRadar</Link>
        <div className="eyebrow">YOUR RELEASES, IN FOCUS</div>
        <h1>{registering ? "Create your account" : "Welcome back"}</h1>
        <p className="muted">{registering ? "Start monitoring your GitHub delivery pipeline." : "Sign in to your release workspace."}</p>
        {error && <div className="alert">{error}</div>}
        <form className="auth-form" onSubmit={submit}>
          {registering && <label>Name<input name="name" autoComplete="name" required maxLength={100} /></label>}
          <label>Email<input name="email" type="email" autoComplete="email" required /></label>
          <label>Password<input name="password" type="password" autoComplete={registering ? "new-password" : "current-password"} minLength={registering ? 10 : undefined} required /></label>
          {registering && <small className="muted">Use at least 10 characters.</small>}
          <button className="button primary full" disabled={busy}>{busy ? "Please wait…" : registering ? "Create account" : "Sign in"} <ArrowUpRight size={16} /></button>
        </form>
        <div className="auth-switch">{registering ? "Already have an account?" : "New to ReleaseRadar?"} <Link to={registering ? "/login" : "/register"}>{registering ? "Sign in" : "Create account"}</Link></div>
        <div className="secure-note"><ShieldCheck size={15} /> GitHub access stays on the server</div>
      </div>
    </main>
  );
}

const navigation = [
  { to: "/", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/repositories", label: "Repositories", icon: Boxes },
  { to: "/pipelines", label: "Pipelines", icon: GitBranch },
  { to: "/releases", label: "Releases", icon: GitCommitHorizontal },
  { to: "/deployments", label: "Deployments", icon: Rocket },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/settings", label: "Settings", icon: Settings }
];

function DashboardLayout() {
  const { user, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <div className="app-frame">
      <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
        <div className="sidebar-top">
          <Link to="/" className="brand"><span className="brand-mark"><Activity size={19} /></span><span>ReleaseRadar</span></Link>
          <button className="icon-button mobile-menu-close" aria-label="Close menu" onClick={() => setMenuOpen(false)}><X size={18} /></button>
        </div>
        <div className="workspace-label">WORKSPACE</div>
        <div className="workspace-selector"><span className="workspace-avatar">{(user?.name || "R").slice(0, 1).toUpperCase()}</span><span className="workspace-name">{user?.name || "My workspace"}</span><span className="online-dot" /></div>
        <nav className="main-nav" aria-label="Main navigation">
          {navigation.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} onClick={() => setMenuOpen(false)} className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}>
              <Icon size={17} strokeWidth={1.8} /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="connection-card">
            <span className="connection-icon"><Github size={16} /></span>
            <div><strong>{user?.githubLogin ? "GitHub connected" : "Connect GitHub"}</strong><small>{user?.githubLogin || "Link a GitHub account"}</small></div>
            {user?.githubLogin && <Check size={15} className="success-icon" />}
          </div>
          <div className="profile-row">
            <span className="profile-avatar">{(user?.name || "U").slice(0, 1).toUpperCase()}</span>
            <div className="profile-details"><strong>{user?.name}</strong><small>{user?.email}</small></div>
            <button className="icon-button" title="Sign out" aria-label="Sign out" onClick={signOut}><LogOut size={16} /></button>
          </div>
        </div>
      </aside>
      {menuOpen && <button className="mobile-backdrop" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
      <main className="main-content">
        <header className="topbar">
          <button className="icon-button mobile-menu-open" aria-label="Open menu" onClick={() => setMenuOpen(true)}><Menu size={19} /></button>
          <div className="breadcrumb"><span>Workspace</span><span className="crumb-separator">/</span><span className="crumb-current">Overview</span></div>
          <div className="topbar-actions"><span className="live-status"><span className="online-dot" /> System operational</span><Link to="/notifications" className="icon-button" aria-label="Notifications"><Bell size={17} /></Link></div>
        </header>
        <div className="page-content">
          <Routes>
            <Route path="/" element={<OverviewPage />} />
            <Route path="/repositories" element={<RepositoriesPage />} />
            <Route path="/pipelines" element={<PipelinesPage />} />
            <Route path="/releases" element={<ReleasesPage />} />
            <Route path="/deployments" element={<DeploymentsPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
        <footer className="footer"><span>ReleaseRadar <span className="footer-dot">·</span> GitHub delivery monitor</span><a href="https://docs.github.com/rest" target="_blank" rel="noreferrer">GitHub REST API <ArrowUpRight size={12} /></a></footer>
      </main>
    </div>
  );
}

function PageHeading({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: ReactNode }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p className="muted">{description}</p></div>{action}</div>;
}

function MetricCard({ label, value, note, icon: Icon }: { label: string; value: number | string; note: string; icon: typeof Activity }) {
  return <div className="metric-card"><div className="metric-top"><span>{label}</span><span className="metric-icon"><Icon size={17} /></span></div><strong className="metric-value">{value}</strong><span className="metric-note">{note}</span></div>;
}

function ErrorState({ message, retry }: { message: string; retry?: () => void }) {
  return <div className="state-card error-state"><CircleHelp size={20} /><div><strong>Couldn’t load this data</strong><p>{message}</p>{retry && <button className="text-button" onClick={retry}>Try again</button>}</div></div>;
}

function LoadingState() {
  return <div className="state-card"><span className="spinner" /> Loading data from your workspace…</div>;
}

function EmptyState({ title, message, action }: { title: string; message: string; action?: ReactNode }) {
  return <div className="empty-state"><span className="empty-icon"><Boxes size={21} /></span><h3>{title}</h3><p>{message}</p>{action}</div>;
}

function OverviewPage() {
  const analytics = useApi<{ analytics: Analytics }>("/github/analytics");
  const repositories = useApi<{ repositories: Repository[] }>("/github/repositories");
  const system = useApi<{
    githubConnected: boolean;
    githubOAuthConfigured: boolean;
    webhookConfigured: boolean;
    databaseReady: boolean;
  }>("/github/status");
  const metric = analytics.data?.analytics;
  const list = repositories.data?.repositories || [];
  return (
    <>
      <PageHeading eyebrow="MONITORING" title="Overview" description="A live view of your GitHub delivery activity." action={<Link className="button secondary" to="/repositories">View repositories <ArrowUpRight size={15} /></Link>} />
      {analytics.error ? <ErrorState message={analytics.error} retry={analytics.reload} /> : analytics.loading ? <LoadingState /> : (
        <div className="metric-grid">
          <MetricCard label="Repositories" value={metric?.totalRepositories ?? 0} note="Connected to workspace" icon={Boxes} />
          <MetricCard label="Workflow runs" value={metric?.totalRuns ?? 0} note="Synced from GitHub Actions" icon={GitBranch} />
          <MetricCard label="Successful runs" value={metric?.successfulRuns ?? 0} note="Completed successfully" icon={Check} />
          <MetricCard label="Deployments" value={metric?.deployments ?? 0} note="Tracked environments" icon={Rocket} />
        </div>
      )}
      <div className="section-grid">
        <section className="panel">
          <div className="panel-heading"><div><h2>Repositories</h2><p>Recently updated GitHub repositories</p></div><Link to="/repositories" className="panel-link">View all <ArrowUpRight size={14} /></Link></div>
          {repositories.loading ? <LoadingState /> : repositories.error ? <ErrorState message={repositories.error} retry={repositories.reload} /> : list.length === 0 ? <EmptyState title="No repositories yet" message="Connect GitHub and sync your repositories to see activity here." action={<Link className="button primary small" to="/settings">Connect GitHub</Link>} /> : <RepositoryRows repositories={list.slice(0, 5)} />}
        </section>
        <section className="panel health-panel">
          <div className="panel-heading"><div><h2>Workspace status</h2><p>Connection and service health</p></div></div>
          {system.loading ? <LoadingState /> : system.error ? <ErrorState message={system.error} retry={system.reload} /> : <>
            <HealthCheck label="GitHub account" detail={system.data?.githubOAuthConfigured ? "OAuth is configured on the API server" : "Add OAuth credentials to the server environment"} status={system.data?.githubConnected ? "Connected" : "Needs setup"} />
            <HealthCheck label="MongoDB connection" detail={system.data?.databaseReady ? "Workspace data is being persisted" : "Database is not currently connected"} status={system.data?.databaseReady ? "Ready" : "Unavailable"} />
            <HealthCheck label="Webhook ingestion" detail={system.data?.webhookConfigured ? "HMAC signature verification is configured" : "Add a webhook secret to the server environment"} status={system.data?.webhookConfigured ? "Ready" : "Needs setup"} />
          </>}
          <div className="panel-footnote">Connection details are available in <Link to="/settings">settings</Link>.</div>
        </section>
      </div>
    </>
  );
}

function HealthCheck({ label, detail, status }: { label: string; detail: string; status: string }) {
  const ready = status === "Ready" || status === "Connected";
  return <div className="health-check"><span className={`health-check-icon ${ready ? "" : "health-warning"}`}><ShieldCheck size={16} /></span><div><strong>{label}</strong><small>{detail}</small></div><span className={ready ? "status-configured" : "status-needs-setup"}>{status}</span></div>;
}

function RepositoryRows({ repositories, onToggle, busyId }: {
  repositories: Repository[];
  onToggle?: (repository: Repository) => void;
  busyId?: string | null;
}) {
  return (
    <div className="repository-list">
      {repositories.map((repository) => (
        <div className="repository-entry" key={repository._id}>
          <a href={repository.htmlUrl} target="_blank" rel="noreferrer" className="repository-row">
            <span className="repo-icon"><GitBranch size={16} /></span>
            <span className="repo-main">
              <strong>{repository.fullName}</strong>
              <small>{repository.description || "No description"}</small>
            </span>
            <span className="repo-meta">
              {repository.private ? "Private" : "Public"}
              {repository.language ? ` · ${repository.language}` : ""}
            </span>
            <ArrowUpRight size={14} className="row-arrow" />
          </a>
          {onToggle && <button
            className={`button small ${repository.isMonitored ? "secondary" : "primary"}`}
            onClick={() => onToggle(repository)}
            disabled={busyId === repository._id}
          >
            {busyId === repository._id ? "Saving…" : repository.isMonitored ? "Stop monitoring" : "Monitor"}
          </button>}
        </div>
      ))}
    </div>
  );
}

function RepositoriesPage() {
  const { data, loading, error, reload } = useApi<{ repositories: Repository[] }>("/github/repositories");
  const [syncing, setSyncing] = useState(false);
  const [monitoringId, setMonitoringId] = useState<string | null>(null);
  async function sync() {
    setSyncing(true);
    try {
      const { data: result } = await api.post<{ repositoryCount: number }>("/github/sync");
      toast.success(`Synced ${result.repositoryCount} repositories and recent activity`);
      reload();
    } catch (reason) {
      toast.error(getErrorMessage(reason));
    } finally {
      setSyncing(false);
    }
  }
  async function toggleMonitoring(repository: Repository) {
    setMonitoringId(repository._id);
    try {
      await api.patch(`/github/repositories/${repository._id}/monitor`, {
        isMonitored: !repository.isMonitored
      });
      toast.success(repository.isMonitored ? "Repository monitoring stopped" : "Repository is now monitored");
      reload();
    } catch (reason) {
      toast.error(getErrorMessage(reason));
    } finally {
      setMonitoringId(null);
    }
  }
  const repositories = data?.repositories || [];
  return (
    <>
      <PageHeading eyebrow="SOURCE CONTROL" title="Repositories" description="Repositories connected to your GitHub account." action={<button className="button primary" onClick={sync} disabled={syncing}><ArrowDownToLine size={15} />{syncing ? "Syncing…" : "Sync repositories"}</button>} />
      {loading ? <LoadingState /> : error ? <ErrorState message={error} retry={reload} /> : repositories.length ? <section className="panel"><div className="panel-heading"><div><h2>GitHub repositories</h2><p>{repositories.filter((repository) => repository.isMonitored).length} of {repositories.length} monitored</p></div></div><RepositoryRows repositories={repositories} onToggle={toggleMonitoring} busyId={monitoringId} /></section> : <section className="panel"><EmptyState title="No repositories connected" message="Connect GitHub in settings, then sync to import repositories you can access." action={<Link className="button primary small" to="/settings">Connect GitHub</Link>} /></section>}
    </>
  );
}

function PipelinesPage() {
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const query = new URLSearchParams();
  if (status) query.set("status", status);
  if (search.trim()) query.set("search", search.trim());
  const queryString = query.toString();
  const { data, loading, error, reload } = useApi<{ workflows: Workflow[] }>(
    `/github/workflows${queryString ? `?${queryString}` : ""}`
  );
  const workflows = data?.workflows || [];
  return (
    <>
      <PageHeading eyebrow="CONTINUOUS INTEGRATION" title="Pipelines" description="Recent GitHub Actions workflow runs across your monitored repositories." action={<div className="pipeline-filters"><input aria-label="Search workflows or branches" placeholder="Search workflows or branches" value={search} onChange={(event) => setSearch(event.target.value)} /><select aria-label="Filter by workflow status" value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option><option value="queued">Queued</option><option value="in_progress">In progress</option><option value="completed">Completed</option></select><Link to="/repositories" className="button secondary">Manage repositories <ArrowUpRight size={15} /></Link></div>} />
      {loading ? <LoadingState /> : error ? <ErrorState message={error} retry={reload} /> : workflows.length ? <section className="panel"><div className="panel-heading"><div><h2>Recent workflow runs</h2><p>Most recently updated runs</p></div><span className="count-pill">{workflows.length}</span></div><div className="data-table"><div className="table-head pipeline-columns"><span>WORKFLOW</span><span>REPOSITORY</span><span>BRANCH</span><span>STATUS</span><span>UPDATED</span></div>{workflows.map((run) => <div className="table-row pipeline-columns" key={run._id}><span className="table-primary"><GitBranch size={15} />{run.name || "Workflow run"}</span><span>{run.repositoryId?.fullName || "—"}</span><span className="mono">{run.branch || "—"}</span><span><StatusBadge value={run.conclusion || run.status} /></span><span>{formatDate(run.updatedAtGitHub)}</span></div>)}</div></section> : <section className="panel"><EmptyState title="No workflow runs yet" message="Sync repositories to import recent GitHub Actions runs." action={<Link className="button secondary small" to="/repositories">Go to repositories</Link>} /></section>}
    </>
  );
}

function StatusBadge({ value }: { value: string }) {
  const normalized = value.toLowerCase();
  const tone = ["success", "succeeded"].includes(normalized) ? "good" : ["failure", "failed", "error"].includes(normalized) ? "bad" : ["in_progress", "queued", "pending"].includes(normalized) ? "working" : "neutral";
  return <span className={`status-badge ${tone}`}><span />{value.replace(/_/g, " ")}</span>;
}

function ReleasesPage() {
  const { data, loading, error, reload } = useApi<{ releases: Release[] }>("/github/releases");
  const releases = data?.releases || [];
  return (
    <>
      <PageHeading eyebrow="VERSION HISTORY" title="Releases" description="Published releases and tags from your repositories." />
      {loading ? <LoadingState /> : error ? <ErrorState message={error} retry={reload} /> : releases.length ? <section className="panel"><div className="panel-heading"><div><h2>Recent releases</h2><p>Synced release records</p></div><span className="count-pill">{releases.length}</span></div><div className="data-table"><div className="table-head release-columns"><span>RELEASE</span><span>REPOSITORY</span><span>PUBLISHED</span><span>LINK</span></div>{releases.map((release) => <div className="table-row release-columns" key={release._id}><span className="table-primary"><GitCommitHorizontal size={15} />{release.name || release.tagName}</span><span>{release.repositoryId?.fullName || "—"}</span><span>{formatDate(release.publishedAt)}</span><span><ExternalLink href={release.htmlUrl} /></span></div>)}</div></section> : <section className="panel"><EmptyState title="No releases found" message="Once repositories are synced, published GitHub releases will appear here." /></section>}
    </>
  );
}

function DeploymentsPage() {
  const { data, loading, error, reload } = useApi<{ deployments: Deployment[] }>("/github/deployments");
  const deployments = data?.deployments || [];
  return (
    <>
      <PageHeading eyebrow="DELIVERY" title="Deployments" description="Deployment records and environment status from GitHub." />
      {loading ? <LoadingState /> : error ? <ErrorState message={error} retry={reload} /> : deployments.length ? <section className="panel"><div className="panel-heading"><div><h2>Deployment history</h2><p>Latest deployments across tracked repositories</p></div><span className="count-pill">{deployments.length}</span></div><div className="data-table"><div className="table-head deployment-columns"><span>ENVIRONMENT</span><span>REPOSITORY</span><span>REF</span><span>STATE</span><span>DEPLOYED</span></div>{deployments.map((deployment) => <div className="table-row deployment-columns" key={deployment._id}><span className="table-primary"><Rocket size={15} />{deployment.environment || "Default"}</span><span>{deployment.repositoryId?.fullName || "—"}</span><span className="mono">{deployment.ref || "—"}</span><span><StatusBadge value={deployment.state} /></span><span>{formatDate(deployment.deployedAt)}</span></div>)}</div></section> : <section className="panel"><EmptyState title="No deployment activity" message="GitHub deployment events will show here after repository sync or webhook delivery." /></section>}
    </>
  );
}

function AnalyticsPage() {
  const { data, loading, error, reload } = useApi<{ analytics: Analytics }>("/github/analytics");
  const values = data?.analytics;
  const chartData = values?.buildTrends || [];
  return (
    <>
      <PageHeading eyebrow="DELIVERY INSIGHTS" title="Analytics" description="A summary of activity recorded from your connected GitHub repositories." />
      {loading ? <LoadingState /> : error ? <ErrorState message={error} retry={reload} /> : (
        <>
          <div className="metric-grid analytics-metrics">
            <MetricCard label="Total runs" value={values?.totalRuns ?? 0} note="Workflow runs synced" icon={Activity} />
            <MetricCard label="Success rate" value={values?.successRate == null ? "—" : `${values.successRate}%`} note={`${values?.completedRuns ?? 0} completed runs` } icon={Check} />
            <MetricCard label="Failed" value={values?.failedRuns ?? 0} note="Failed conclusions" icon={X} />
            <MetricCard label="Average duration" value={formatDuration(values?.averageDurationMs)} note="Completed runs with timing data" icon={Activity} />
            <MetricCard label="Releases" value={values?.totalReleases ?? 0} note="Published GitHub releases" icon={GitCommitHorizontal} />
            <MetricCard label="Deployments" value={values?.deployments ?? 0} note="GitHub deployment records" icon={Rocket} />
          </div>
          <section className="panel chart-panel"><div className="panel-heading"><div><h2>Build trends</h2><p>Daily completed workflow runs over the last 30 days</p></div></div>{chartData.length ? <div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><BarChart data={chartData} margin={{ top: 10, right: 12, left: -20, bottom: 0 }}><CartesianGrid stroke="#202a3b" vertical={false} /><XAxis dataKey="date" stroke="#748198" tickLine={false} axisLine={false} /><YAxis allowDecimals={false} stroke="#748198" tickLine={false} axisLine={false} /><Tooltip contentStyle={{ background: "#111827", border: "1px solid #263349", borderRadius: 10, color: "#e5eaf2" }} /><Bar dataKey="successful" name="Successful" fill="#36c58b" radius={[4, 4, 0, 0]} /><Bar dataKey="failed" name="Failed" fill="#f06472" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div> : <EmptyState title="No analytics to show" message="Sync monitored repositories with completed workflow runs to build this trend." />}</section>
          <section className="panel"><div className="panel-heading"><div><h2>Repositories with most failures</h2><p>From synchronized workflow runs</p></div></div>{values?.repositoryFailures?.length ? <div className="repository-list">{values.repositoryFailures.map((item) => <div className="repository-row" key={item.repository}><strong className="repo-main">{item.repository}</strong><span className="count-pill">{item.failures} failed</span></div>)}</div> : <EmptyState title="No failed runs recorded" message="Repository failure rankings appear after monitored workflow data is synced." />}</section>
        </>
      )}
    </>
  );
}

function NotificationsPage() {
  const { data, loading, error, reload } = useApi<{ notifications: Notification[] }>("/notifications");
  const notifications = data?.notifications || [];
  async function markAllRead() {
    try {
      await api.patch("/notifications/read-all");
      toast.success("Notifications marked as read");
      reload();
    } catch (reason) {
      toast.error(getErrorMessage(reason));
    }
  }
  async function markRead(id: string) {
    try {
      await api.patch(`/notifications/${id}/read`);
      reload();
    } catch (reason) {
      toast.error(getErrorMessage(reason));
    }
  }
  return (
    <>
      <PageHeading eyebrow="ACTIVITY FEED" title="Notifications" description="Events delivered by GitHub webhooks for monitored repositories." action={<><button className="button secondary" onClick={reload}>Refresh</button><button className="button secondary" onClick={markAllRead} disabled={!notifications.some((notification) => !notification.readAt)}>Mark all read</button></>} />
      {loading ? <LoadingState /> : error ? <ErrorState message={error} retry={reload} /> : notifications.length ? <section className="panel notification-list">{notifications.map((notification) => <div className={`notification-row ${notification.readAt ? "notification-read" : ""}`} key={notification._id}><span className="notification-icon"><Bell size={16} /></span><div className="notification-copy"><strong>{notification.title}</strong><p>{notification.message || notification.type}</p></div><time>{formatDate(notification.createdAt)}</time>{!notification.readAt && <button className="text-button" onClick={() => markRead(notification._id)}>Mark read</button>}{notification.url && <ExternalLink href={notification.url} />}</div>)}</section> : <section className="panel"><EmptyState title="No notifications yet" message="GitHub webhook events will be recorded here when they arrive." /></section>}
    </>
  );
}

function SettingsPage() {
  const { user, acceptSession } = useAuth();
  const [params] = useSearchParams();
  const [connected, setConnected] = useState(Boolean(user?.githubLogin));
  const [connecting, setConnecting] = useState(false);

  useEffect(() => {
    if (params.get("github") === "connected") {
      setConnected(true);
      toast.success("GitHub account connected");
    } else if (params.get("github") === "error") {
      toast.error("GitHub connection was not completed");
    }
  }, [params]);

  async function connect() {
    setConnecting(true);
    try {
      const { data } = await api.get<{ authorizationUrl: string }>("/github/connect", { withCredentials: true });
      window.location.assign(data.authorizationUrl);
    } catch (error) {
      toast.error(getErrorMessage(error));
      setConnecting(false);
    }
  }

  async function disconnect() {
    setConnecting(true);
    try {
      await api.delete("/github/disconnect");
      const token = localStorage.getItem("releaseradar_token");
      if (token && user) acceptSession(token, { ...user, githubLogin: null });
      setConnected(false);
      toast.success("GitHub account disconnected");
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setConnecting(false);
    }
  }

  return (
    <>
      <PageHeading eyebrow="WORKSPACE PREFERENCES" title="Settings" description="Manage your account and GitHub connection." />
      <section className="panel settings-panel"><div className="panel-heading"><div><h2>GitHub connection</h2><p>Authorize ReleaseRadar to read repository delivery activity.</p></div><Github size={20} className="settings-github" /></div><div className="settings-connection"><span className={`connection-large-icon ${connected ? "connected" : ""}`}><Github size={21} /></span><div className="settings-connection-copy"><strong>{connected ? `Connected${user?.githubLogin ? ` as @${user.githubLogin}` : ""}` : "No GitHub account connected"}</strong><p>{connected ? "Your repositories and recent activity can be synced." : "Connect an account to import repositories, workflow runs, releases, and deployments."}</p></div>{connected ? <button className="button secondary" onClick={disconnect} disabled={connecting}>{connecting ? "Disconnecting…" : "Disconnect GitHub"}</button> : <button className="button primary" onClick={connect} disabled={connecting}>{connecting ? "Opening GitHub…" : "Connect GitHub"} <ArrowUpRight size={15} /></button>}</div><div className="settings-note"><ShieldCheck size={16} /><span>GitHub tokens are stored by the API server and are never sent to your browser. The server requires GitHub OAuth credentials to enable account linking.</span></div></section>
      <section className="panel account-panel"><div className="panel-heading"><div><h2>Account</h2><p>Your ReleaseRadar sign-in details.</p></div></div><div className="account-fields"><div><span>Name</span><strong>{user?.name}</strong></div><div><span>Email</span><strong>{user?.email}</strong></div></div></section>
    </>
  );
}

function ExternalLink({ href }: { href: string }) {
  return href ? <a href={href} target="_blank" rel="noreferrer" className="external-link" aria-label="Open on GitHub"><ArrowUpRight size={15} /></a> : <span className="muted">—</span>;
}

function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(date);
}

function formatDuration(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return "—";
  const minutes = Math.round(value / 60000);
  if (minutes < 60) return `${minutes}m`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

export default App;
