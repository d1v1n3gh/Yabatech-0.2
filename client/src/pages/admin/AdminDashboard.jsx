import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../../api.js';
import { Alert, EmptyState, PageLoader, StatCard } from '../../components/ui.jsx';

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/admin/stats')
      .then((res) => setStats(res.data))
      .catch((err) => setError(errMsg(err)));
  }, []);

  if (!stats && !error) return <PageLoader />;

  const max = stats ? Math.max(1, ...stats.questionsPerCourse.map((c) => c.count)) : 1;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-slate-900">Admin dashboard</h1>
      <Alert>{error}</Alert>

      {stats && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard icon="question" label="Total questions" value={stats.totalQuestions} />
            <StatCard
              icon="users"
              label="Registered students"
              value={stats.totalStudents}
              hint={`${stats.studentsWhoTested ?? 0} have taken a test`}
            />
            <StatCard icon="chart" label="Tests taken" value={stats.totalTests} />
            <StatCard icon="book" label="Courses" value={stats.totalCourses} />
          </div>

          <section className="card">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-bold text-slate-900">Questions per course</h2>
              <Link to="/admin/questions" className="text-sm font-semibold text-brand-700">
                Manage
              </Link>
            </div>
            {stats.questionsPerCourse.length === 0 ? (
              <EmptyState icon="book" title="No courses yet">
                <Link to="/admin/courses" className="btn btn-primary mt-3">
                  Add a course
                </Link>
              </EmptyState>
            ) : (
              <div className="space-y-3">
                {stats.questionsPerCourse.map((c) => (
                  <div key={c.courseId}>
                    <div className="mb-1 flex items-center justify-between gap-3 text-sm">
                      <span className="truncate">
                        <b className="text-brand-800">{c.courseCode}</b>{' '}
                        <span className="text-slate-500">{c.courseTitle}</span>
                      </span>
                      <span className="font-bold text-slate-700">{c.count}</span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-brand-600" style={{ width: `${(c.count / max) * 100}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
