import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { errMsg } from '../api.js';
import { Alert, EmptyState, PageLoader } from '../components/ui.jsx';
import { formatDateTime } from '../utils.js';

const fmt = (n) => (Number.isInteger(n) ? String(n) : Number(n).toFixed(1));
const label = (m) => (m >= 60 ? `${m / 60} hr${m > 60 ? 's' : ''}` : `${m} min`);

function Stepper({ title, value, max, onChange }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3">
      <div>
        <div className="font-semibold text-slate-800">{title}</div>
        <div className="text-xs text-slate-500">{max} available</div>
      </div>
      <div className="flex items-center gap-2">
        <button type="button" className="btn btn-outline btn-sm h-10 w-10" onClick={() => onChange(Math.max(0, value - 1))} disabled={value <= 0}>
          −
        </button>
        <div className="w-8 text-center text-lg font-extrabold">{value}</div>
        <button type="button" className="btn btn-outline btn-sm h-10 w-10" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max}>
          +
        </button>
      </div>
    </div>
  );
}

export default function Exam() {
  const navigate = useNavigate();
  const [opts, setOpts] = useState(null);
  const [exams, setExams] = useState([]);
  const [active, setActive] = useState(null);
  const [courseId, setCourseId] = useState('');
  const [mins, setMins] = useState(180);
  const [counts, setCounts] = useState({ objective: 0, trueFalse: 0, theory: 0 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.get('/exam/options'), api.get('/exam'), api.get('/exam/active')])
      .then(([o, h, a]) => {
        setOpts(o.data);
        setExams(h.data.exams);
        setActive(a.data.exam);
      })
      .catch((err) => setError(errMsg(err)));
  }, []);

  const course = opts?.courses.find((c) => c._id === courseId);
  const pick = (id) => {
    setCourseId(id);
    const c = opts.courses.find((x) => x._id === id);
    if (c)
      setCounts({
        objective: Math.min(opts.paper.objective, c.objective),
        trueFalse: Math.min(opts.paper.trueFalse, c.trueFalse),
        theory: Math.min(opts.paper.theory, c.theory),
      });
  };
  const total = counts.objective + counts.trueFalse + counts.theory;

  const start = async () => {
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/exam/start', { courseId, durationMins: mins, ...counts });
      navigate(`/exam/${data.sessionId}`);
    } catch (err) {
      if (err?.response?.data?.sessionId) navigate(`/exam/${err.response.data.sessionId}`);
      else setError(errMsg(err));
      setBusy(false);
    }
  };

  if (!opts && !error) return <PageLoader />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-800">Full Exam</h1>
        <p className="text-slate-500">One timed paper: Section A objective, Section B true/false and Section C theory.</p>
      </div>
      {error && <Alert onClose={() => setError('')}>{error}</Alert>}

      {active && (
        <div className="card flex items-center justify-between gap-3 border-amber-300 bg-amber-50">
          <div>
            <div className="font-bold text-amber-900">
              {active.status === 'active' ? 'You have an exam running' : 'An exam is waiting to be marked'}
            </div>
            <div className="text-sm text-amber-800">{active.courseCode}</div>
          </div>
          <Link to={`/exam/${active._id}`} className="btn btn-primary">
            {active.status === 'active' ? 'Resume' : 'Mark it'}
          </Link>
        </div>
      )}

      {opts && !opts.courses.length ? (
        <EmptyState icon="book" title="No questions yet">
          Questions have not been added. Check back soon.
        </EmptyState>
      ) : (
        opts && (
          <div className="card space-y-4">
            <div>
              <label className="label">Course</label>
              <select className="input" value={courseId} onChange={(e) => pick(e.target.value)}>
                <option value="">Choose a course</option>
                {opts.courses.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.courseCode} - {c.courseTitle}
                  </option>
                ))}
              </select>
            </div>

            {course && (
              <>
                <div className="space-y-2">
                  <Stepper title="Section A: Objective" value={counts.objective} max={course.objective} onChange={(v) => setCounts({ ...counts, objective: v })} />
                  <Stepper title="Section B: True / False" value={counts.trueFalse} max={course.trueFalse} onChange={(v) => setCounts({ ...counts, trueFalse: v })} />
                  <Stepper title="Section C: Theory" value={counts.theory} max={course.theory} onChange={(v) => setCounts({ ...counts, theory: v })} />
                </div>
                <div>
                  <label className="label">Time allowed</label>
                  <div className="grid grid-cols-4 gap-2">
                    {opts.minutes.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setMins(m)}
                        className={`min-h-[48px] rounded-xl border-2 text-sm font-bold ${mins === m ? 'border-brand-700 bg-brand-700 text-white' : 'border-slate-200 bg-white text-slate-700'}`}
                      >
                        {label(m)}
                      </button>
                    ))}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">The longest is 3 hours. The clock keeps running even if you close the page.</p>
                </div>
                <button className="btn btn-primary w-full" onClick={start} disabled={busy || !total}>
                  {busy ? 'Starting...' : `Start exam (${total} questions, ${label(mins)})`}
                </button>
              </>
            )}
          </div>
        )
      )}

      {exams.length > 0 && (
        <div>
          <h2 className="mb-2 text-lg font-extrabold text-slate-800">Your past exams</h2>
          <div className="space-y-2">
            {exams.map((e) => (
              <Link key={e._id} to={`/exam/${e._id}`} className="card flex items-center justify-between gap-3 transition hover:border-brand-300">
                <div>
                  <div className="font-extrabold text-brand-800">{e.courseCode}</div>
                  <div className="text-xs text-slate-500">{formatDateTime(e.startedAt)}</div>
                </div>
                <div className="text-right">
                  <div className="font-extrabold text-slate-800">
                    {fmt(e.score)}/{fmt(e.totalMarks)}
                  </div>
                  <div className="text-xs text-slate-500">{e.percentage}%</div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
