import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { errMsg } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Alert, EmptyState, Icon, PageLoader, StatCard } from '../components/ui.jsx';
import { formatDate, formatDuration } from '../utils.js';

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [courses, setCourses] = useState([]);
  const [summary, setSummary] = useState(null);
  const [active, setActive] = useState(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.get('/courses'), api.get('/results/summary'), api.get('/tests/active')])
      .then(([c, s, a]) => {
        setCourses(c.data.courses);
        setSummary(s.data);
        setActive(a.data.active);
      })
      .catch((err) => setError(errMsg(err)))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return courses;
    return courses.filter((c) => c.courseCode.toLowerCase().includes(q) || c.courseTitle.toLowerCase().includes(q));
  }, [courses, search]);

  if (loading) return <PageLoader />;

  const stats = summary?.stats;
  const firstName = user?.fullName?.split(' ')[0] || 'Student';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Hi, {firstName} 👋</h1>
        <p className="text-slate-500">Pick a course and practise past questions.</p>
        {user?.lastLoginAt && (
          <p className="mt-1 text-xs text-slate-400">Last login: {formatDate(user.lastLoginAt)}</p>
        )}
      </div>

      <Alert>{error}</Alert>

      {active && (
        <div className="flex flex-col gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="font-bold text-amber-900">You have an unfinished test</div>
            <div className="text-sm text-amber-800">
              {active.courseCode} · {active.totalQuestions} questions. The timer keeps running, so continue now.
            </div>
          </div>
          <button className="btn btn-primary" onClick={() => navigate(`/test/${active.sessionId}`)}>
            Resume test
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon="book" label="Tests taken" value={stats?.testsTaken ?? 0} />
        <StatCard icon="chart" label="Average score" value={`${stats?.averageScore ?? 0}%`} />
        <StatCard icon="check" label="Best score" value={`${stats?.bestScore ?? 0}%`} />
        <StatCard icon="clock" label="Pass rate" value={`${stats?.passRate ?? 0}%`} hint="50% and above" />
      </div>

      <section>
        <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-bold text-slate-900">Courses</h2>
          <div className="relative sm:w-72">
            <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input
              className="input pl-10"
              placeholder="Search course code or title"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState icon="search" title={courses.length ? 'No course matches your search' : 'No courses yet'}>
            {courses.length ? 'Try a different code or title.' : 'Your lecturer has not added any courses.'}
          </EmptyState>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((c) => (
              <div key={c._id} className="card flex flex-col">
                <div className="flex items-start justify-between gap-2">
                  <div className="text-lg font-extrabold text-brand-800">{c.courseCode}</div>
                  <span className="badge bg-brand-50 text-brand-700">{c.level}</span>
                </div>
                <div className="mt-1 flex-1 text-sm text-slate-600">{c.courseTitle}</div>
                <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                  <span>{c.semester} semester</span>
                  <span>{c.questionCount} questions</span>
                </div>
                <button
                  className="btn btn-primary mt-3 w-full"
                  disabled={!c.questionCount}
                  onClick={() => navigate(`/take-test?course=${c._id}`)}
                >
                  {c.questionCount ? 'Practice' : 'No questions yet'}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">Recent results</h2>
          {summary?.recent?.length > 0 && (
            <Link to="/history" className="text-sm font-semibold text-brand-700">
              View all
            </Link>
          )}
        </div>
        {!summary?.recent?.length ? (
          <EmptyState icon="chart" title="No tests yet">
            Take your first practice test and your results will show up here.
          </EmptyState>
        ) : (
          <div className="space-y-2">
            {summary.recent.map((r) => (
              <Link
                key={r._id}
                to={`/result/${r._id}`}
                className="card flex min-h-[64px] items-center justify-between gap-3 !py-3 hover:border-brand-300"
              >
                <div className="min-w-0">
                  <div className="truncate font-bold text-slate-900">{r.courseCode}</div>
                  <div className="text-xs text-slate-500">
                    {formatDate(r.date)} · {formatDuration(r.timeSpent)}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <div className="font-extrabold text-slate-900">
                      {r.score}/{r.totalQuestions}
                    </div>
                    <div className="text-xs text-slate-500">{r.percentage}%</div>
                  </div>
                  <span className={`badge ${r.passed ? 'bg-brand-100 text-brand-800' : 'bg-red-100 text-red-700'}`}>
                    {r.passed ? 'Pass' : 'Fail'}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
