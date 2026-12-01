import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api, { errMsg } from '../api.js';
import { Alert, Icon, PageLoader } from '../components/ui.jsx';

const COUNTS = [10, 20, 40];
const DURATIONS = [10, 20, 30];

function Choice({ options, value, onChange, suffix }) {
  return (
    <div className="grid grid-cols-3 gap-3">
      {options.map((o) => (
        <button
          type="button"
          key={o}
          onClick={() => onChange(o)}
          className={`min-h-[64px] rounded-xl border-2 text-center font-bold transition ${
            value === o
              ? 'border-brand-700 bg-brand-700 text-white shadow'
              : 'border-slate-200 bg-white text-slate-700 hover:border-brand-300'
          }`}
        >
          <div className="text-2xl">{o}</div>
          <div className={`text-xs font-medium ${value === o ? 'text-brand-100' : 'text-slate-500'}`}>{suffix}</div>
        </button>
      ))}
    </div>
  );
}

export default function TakeTest() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [courses, setCourses] = useState([]);
  const [courseId, setCourseId] = useState(params.get('course') || '');
  const [search, setSearch] = useState('');
  const [numQuestions, setNumQuestions] = useState(10);
  const [durationMins, setDurationMins] = useState(20);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [resumeId, setResumeId] = useState('');

  useEffect(() => {
    Promise.all([api.get('/courses'), api.get('/tests/active')])
      .then(([c, a]) => {
        setCourses(c.data.courses);
        if (a.data.active) setResumeId(a.data.active.sessionId);
      })
      .catch((err) => setError(errMsg(err)))
      .finally(() => setLoading(false));
  }, []);

  const selected = courses.find((c) => c._id === courseId);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return courses.filter((c) => !q || c.courseCode.toLowerCase().includes(q) || c.courseTitle.toLowerCase().includes(q));
  }, [courses, search]);

  const actual = selected ? Math.min(numQuestions, selected.questionCount) : numQuestions;

  const start = async () => {
    setError('');
    setBusy(true);
    try {
      const { data } = await api.post('/tests/start', { courseId, numQuestions, durationMins });
      navigate(`/test/${data.sessionId}`);
    } catch (err) {
      if (err.response?.status === 409 && err.response.data.sessionId) setResumeId(err.response.data.sessionId);
      setError(errMsg(err));
      setBusy(false);
    }
  };

  if (loading) return <PageLoader />;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Take a practice test</h1>
        <p className="text-slate-500">Questions and options are shuffled every time.</p>
      </div>

      <Alert>{error}</Alert>

      {resumeId && (
        <div className="flex flex-col gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="font-semibold text-amber-900">You already have a test in progress.</div>
          <button className="btn btn-primary" onClick={() => navigate(`/test/${resumeId}`)}>
            Resume test
          </button>
        </div>
      )}

      <section className="card space-y-3">
        <h2 className="font-bold text-slate-900">1. Choose a course</h2>
        <div className="relative">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <input className="input pl-10" placeholder="Search courses" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
          {filtered.length === 0 && <p className="py-4 text-center text-sm text-slate-500">No course found.</p>}
          {filtered.map((c) => {
            const on = c._id === courseId;
            return (
              <button
                type="button"
                key={c._id}
                disabled={!c.questionCount}
                onClick={() => setCourseId(c._id)}
                className={`flex min-h-[60px] w-full items-center justify-between gap-3 rounded-xl border-2 px-4 py-2 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${
                  on ? 'border-brand-700 bg-brand-50' : 'border-slate-200 bg-white hover:border-brand-300'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-bold text-brand-800">{c.courseCode}</div>
                  <div className="truncate text-sm text-slate-600">{c.courseTitle}</div>
                </div>
                <div className="shrink-0 text-right text-xs text-slate-500">
                  {c.level}
                  <br />
                  {c.questionCount} Qs
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="card space-y-3">
        <h2 className="font-bold text-slate-900">2. Number of questions</h2>
        <Choice options={COUNTS} value={numQuestions} onChange={setNumQuestions} suffix="questions" />
        {selected && selected.questionCount < numQuestions && (
          <Alert type="warn">
            {selected.courseCode} only has {selected.questionCount} questions so far, so your test will have{' '}
            {selected.questionCount}.
          </Alert>
        )}
      </section>

      <section className="card space-y-3">
        <h2 className="font-bold text-slate-900">3. Duration</h2>
        <Choice options={DURATIONS} value={durationMins} onChange={setDurationMins} suffix="minutes" />
      </section>

      <div className="sticky bottom-20 md:bottom-4">
        <button className="btn btn-primary w-full !min-h-[56px] text-lg shadow-lg" disabled={!courseId || busy} onClick={start}>
          {busy ? 'Preparing your test...' : selected ? `Start test · ${actual} questions · ${durationMins} min` : 'Select a course to start'}
        </button>
      </div>
    </div>
  );
}
