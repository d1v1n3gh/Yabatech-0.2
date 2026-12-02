import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api, { errMsg } from '../api.js';
import { Alert, EmptyState, Icon, PageLoader, Spinner } from '../components/ui.jsx';

const fmt = (n) => (Number.isInteger(n) ? String(n) : Number(n).toFixed(1));

function CourseList({ courses, onPick }) {
  if (!courses.length) {
    return (
      <EmptyState icon="book" title="No theory questions yet">
        Your lecturer has not added any theory questions. Check back soon.
      </EmptyState>
    );
  }
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {courses.map((c) => (
        <button
          key={c._id}
          onClick={() => onPick(c._id)}
          className="card flex min-h-[88px] items-center justify-between gap-3 text-left transition hover:border-brand-300 active:scale-[0.99]"
        >
          <div className="min-w-0">
            <div className="font-extrabold text-brand-800">{c.courseCode}</div>
            <div className="truncate text-sm text-slate-600">{c.courseTitle}</div>
            <div className="mt-1 text-xs text-slate-500">
              {c.total} question{c.total === 1 ? '' : 's'} · tried {c.seen}/{c.total}
              {c.percentage !== null && <> · your average {c.percentage}%</>}
            </div>
          </div>
          <Icon name="right" className="h-5 w-5 shrink-0 text-slate-400" />
        </button>
      ))}
    </div>
  );
}

function Practice({ courseId, onBack }) {
  const [q, setQ] = useState(null); // { question, course, progress }
  const [answer, setAnswer] = useState('');
  const [model, setModel] = useState(null); // { modelAnswer, explanation, maxMarks }
  const [result, setResult] = useState(null); // marks earned after self-marking
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [session, setSession] = useState({ done: 0, earned: 0, possible: 0 });

  const load = useCallback(
    async (exclude) => {
      setLoading(true);
      setError('');
      setModel(null);
      setResult(null);
      setAnswer('');
      try {
        const { data } = await api.get('/theory/next', { params: { courseId, exclude } });
        setQ(data);
      } catch (err) {
        setError(errMsg(err));
        setQ(null);
      } finally {
        setLoading(false);
      }
    },
    [courseId]
  );
  useEffect(() => {
    load();
  }, [load]);

  const reveal = async () => {
    setBusy(true);
    setError('');
    try {
      const { data } = await api.get(`/theory/questions/${q.question._id}/answer`);
      setModel(data);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  const rate = async (rating) => {
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post('/theory/attempts', { questionId: q.question._id, rating, answerText: answer });
      setResult(data);
      setSession((s) => ({ done: s.done + 1, earned: s.earned + data.marks, possible: s.possible + data.maxMarks }));
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <PageLoader />;

  return (
    <div className="space-y-4">
      <button onClick={onBack} className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700">
        <Icon name="left" className="h-4 w-4" /> All courses
      </button>
      <Alert onClose={() => setError('')}>{error}</Alert>

      {q && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-lg font-extrabold text-brand-800">{q.course.courseCode}</div>
              <div className="text-sm text-slate-600">{q.course.courseTitle}</div>
            </div>
            {session.done > 0 && (
              <span className="badge bg-brand-100 text-brand-800">
                This session: {fmt(session.earned)}/{fmt(session.possible)} marks · {session.done} answered
              </span>
            )}
          </div>

          {q.progress.newRound && (
            <Alert type="info">You have tried every question in this course. Starting another round.</Alert>
          )}

          <div className="card">
            <div className="mb-2 flex items-center justify-between gap-2 text-sm">
              <span className="font-bold text-slate-500">Theory question{q.question.year ? ` · ${q.question.year}` : ''}</span>
              <span className="badge bg-amber-100 text-amber-800">
                {fmt(q.question.maxMarks)} mark{q.question.maxMarks === 1 ? '' : 's'}
              </span>
            </div>
            <p className="whitespace-pre-wrap text-lg font-semibold leading-relaxed text-slate-900">{q.question.questionText}</p>

            <div className="mt-4">
              <label htmlFor="your-answer" className="label">
                Your answer
              </label>
              <textarea
                id="your-answer"
                className="input min-h-[180px] py-3 leading-relaxed"
                placeholder="Write your answer here, as you would in the exam. Then tap Show model answer."
                value={answer}
                maxLength={3000}
                onChange={(e) => setAnswer(e.target.value)}
                readOnly={!!model}
              />
            </div>

            {!model && (
              <button className="btn btn-primary mt-4 w-full" onClick={reveal} disabled={busy}>
                {busy ? <Spinner className="h-5 w-5" /> : null} Show model answer
              </button>
            )}
          </div>

          {model && (
            <div className="card border-2 border-brand-200 bg-brand-50">
              <div className="mb-1 font-bold text-brand-900">Model answer</div>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-brand-900">{model.modelAnswer}</p>
              {model.explanation && (
                <p className="mt-3 rounded-lg bg-white p-3 text-sm text-slate-700">
                  <span className="font-bold">Note: </span>
                  {model.explanation}
                </p>
              )}
            </div>
          )}

          {model && !result && (
            <div className="card">
              <div className="mb-3 font-bold text-slate-900">Mark yourself. Be honest, it is for your own practice.</div>
              <div className="grid gap-3 sm:grid-cols-3">
                <button className="btn btn-primary" disabled={busy} onClick={() => rate('full')}>
                  Got it right
                  <span className="text-xs font-normal opacity-80">({fmt(q.question.maxMarks)} marks)</span>
                </button>
                <button className="btn btn-outline" disabled={busy} onClick={() => rate('partial')}>
                  Partly right
                  <span className="text-xs font-normal opacity-80">({fmt(q.question.maxMarks / 2)} marks)</span>
                </button>
                <button className="btn btn-ghost" disabled={busy} onClick={() => rate('missed')}>
                  I missed it
                  <span className="text-xs font-normal opacity-80">(0 marks)</span>
                </button>
              </div>
            </div>
          )}

          {result && (
            <div className="card flex flex-wrap items-center justify-between gap-3">
              <div className="font-bold text-slate-900">
                You scored {fmt(result.marks)} out of {fmt(result.maxMarks)}.
              </div>
              <button className="btn btn-primary" onClick={() => load(q.question._id)}>
                Next question <Icon name="right" className="h-5 w-5" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function Theory() {
  const [params, setParams] = useSearchParams();
  const courseId = params.get('course');
  const [courses, setCourses] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (courseId) return;
    api
      .get('/theory/courses')
      .then((res) => setCourses(res.data.courses))
      .catch((err) => setError(errMsg(err)));
  }, [courseId]);

  if (courseId) return <Practice courseId={courseId} onBack={() => setParams({})} />;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Theory practice</h1>
        <p className="text-slate-600">
          Write your answer, look at the model answer, then mark yourself. This is separate from the timed tests and does not
          appear in your test history.
        </p>
      </div>
      <Alert>{error}</Alert>
      {!courses && !error ? <PageLoader /> : courses && <CourseList courses={courses} onPick={(id) => setParams({ course: id })} />}
    </div>
  );
}
