import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { errMsg } from '../api.js';
import { Alert, ConfirmModal, Icon, PageLoader } from '../components/ui.jsx';

const fmt = (n) => (Number.isInteger(n) ? String(n) : Number(n).toFixed(1));
const clock = (sec) => {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const p = (n) => String(n).padStart(2, '0');
  return `${p(h)}:${p(m)}:${p(s % 60)}`;
};

const SECTIONS = [
  { key: 'objective', letter: 'A', title: 'Objective', hint: 'Choose the correct option.' },
  { key: 'trueFalse', letter: 'B', title: 'True / False', hint: 'Say whether each statement is true or false.' },
  { key: 'theory', letter: 'C', title: 'Theory', hint: 'Write your answers. You will mark them yourself after the time.' },
];

/* ---------------------------- writing phase ---------------------------- */
function Writing({ exam, onSubmitted }) {
  const [answers, setAnswers] = useState(exam.answers || {});
  const [tab, setTab] = useState(() => SECTIONS.find((s) => exam[s.key].length)?.key || 'objective');
  const [left, setLeft] = useState(exam.remainingSec);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saveNote, setSaveNote] = useState('');
  const answersRef = useRef(answers);
  const deadline = useRef(Date.now() + exam.remainingSec * 1000);
  const timers = useRef({});
  const submitting = useRef(false);
  answersRef.current = answers;

  const save = useCallback(
    async (questionId, value) => {
      try {
        await api.put(`/exam/${exam._id}/answer`, { questionId, value });
        setSaveNote('');
      } catch (err) {
        if (err?.response?.status === 409) setSaveNote('Time is up');
        else setSaveNote('Not saved yet. Check your connection.');
      }
    },
    [exam._id]
  );

  const submit = useCallback(async () => {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError('');
    Object.values(timers.current).forEach(clearTimeout);
    try {
      await api.post(`/exam/${exam._id}/submit`, { answers: answersRef.current });
      onSubmitted();
    } catch (err) {
      submitting.current = false;
      setBusy(false);
      setError(errMsg(err));
    }
  }, [exam._id, onSubmitted]);

  // Countdown. The server also closes the exam by itself, so this only drives the display and the auto-submit.
  useEffect(() => {
    const id = setInterval(() => {
      const rem = Math.round((deadline.current - Date.now()) / 1000);
      setLeft(rem);
      if (rem <= 0) submit();
    }, 1000);
    return () => clearInterval(id);
  }, [submit]);

  const pick = (qid, key) => {
    setAnswers((a) => ({ ...a, [qid]: key }));
    save(qid, key);
  };
  const type = (qid, text) => {
    setAnswers((a) => ({ ...a, [qid]: text }));
    clearTimeout(timers.current[qid]);
    timers.current[qid] = setTimeout(() => save(qid, text), 800);
  };
  const flush = (qid) => {
    clearTimeout(timers.current[qid]);
    if (typeof answersRef.current[qid] === 'string') save(qid, answersRef.current[qid]);
  };

  const answered = (key) => exam[key].filter((q) => String(answers[q.id] ?? '').trim()).length;
  const total = SECTIONS.reduce((n, s) => n + exam[s.key].length, 0);
  const done = SECTIONS.reduce((n, s) => n + answered(s.key), 0);
  const low = left <= 300;
  const sec = SECTIONS.find((s) => s.key === tab);
  const list = exam[tab];

  return (
    <div className="min-h-screen bg-slate-50 pb-28">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white shadow-sm">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <div className="truncate font-extrabold text-brand-800">{exam.courseCode}</div>
            <div className="text-xs text-slate-500">
              {done}/{total} answered{saveNote && <span className="ml-2 font-semibold text-amber-600">{saveNote}</span>}
            </div>
          </div>
          <div className={`flex items-center gap-2 rounded-xl px-3 py-2 font-mono text-lg font-extrabold ${low ? 'bg-red-100 text-red-700' : 'bg-brand-50 text-brand-800'}`}>
            <Icon name="clock" className="h-5 w-5" />
            {clock(left)}
          </div>
        </div>
        <div className="mx-auto flex max-w-3xl gap-2 px-4 pb-3">
          {SECTIONS.filter((s) => exam[s.key].length).map((s) => (
            <button
              key={s.key}
              onClick={() => setTab(s.key)}
              className={`flex-1 rounded-lg border-2 px-2 py-2 text-center text-xs font-bold leading-tight ${
                tab === s.key ? 'border-brand-700 bg-brand-700 text-white' : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              Section {s.letter}
              <div className={`font-medium ${tab === s.key ? 'text-brand-100' : 'text-slate-500'}`}>
                {answered(s.key)}/{exam[s.key].length}
              </div>
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-4 px-4 pt-4">
        {error && <Alert onClose={() => setError('')}>{error}</Alert>}
        <div>
          <h2 className="text-lg font-extrabold text-slate-800">
            Section {sec.letter}: {sec.title}
          </h2>
          <p className="text-sm text-slate-500">{sec.hint}</p>
        </div>

        {tab !== 'theory'
          ? list.map((q, i) => (
              <div key={q.id} className="card">
                <div className="mb-3 font-semibold text-slate-800">
                  {i + 1}. {q.text}
                </div>
                <div className={tab === 'trueFalse' ? 'grid grid-cols-2 gap-2' : 'space-y-2'}>
                  {q.options.map((o, j) => {
                    const on = answers[q.id] === o.key;
                    return (
                      <button
                        key={o.key}
                        onClick={() => pick(q.id, o.key)}
                        className={`flex min-h-[48px] w-full items-center gap-3 rounded-xl border-2 px-3 py-2 text-left transition ${
                          on ? 'border-brand-700 bg-brand-50 text-brand-900' : 'border-slate-200 bg-white hover:border-brand-300'
                        }`}
                      >
                        {tab !== 'trueFalse' && (
                          <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${on ? 'bg-brand-700 text-white' : 'bg-slate-100 text-slate-600'}`}>
                            {'ABCD'[j]}
                          </span>
                        )}
                        <span className={tab === 'trueFalse' ? 'w-full text-center font-bold' : ''}>{o.text}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          : list.map((q, i) => (
              <div key={q.id} className="card">
                <div className="mb-1 flex items-start justify-between gap-3">
                  <div className="font-semibold text-slate-800">
                    {i + 1}. {q.text}
                  </div>
                  <span className="shrink-0 rounded-full bg-slate-100 px-2 py-1 text-xs font-bold text-slate-600">{fmt(q.maxMarks)} marks</span>
                </div>
                <textarea
                  className="input mt-2 min-h-[160px]"
                  placeholder="Type your answer here..."
                  maxLength={3000}
                  value={answers[q.id] || ''}
                  onChange={(e) => type(q.id, e.target.value)}
                  onBlur={() => flush(q.id)}
                />
              </div>
            ))}
      </main>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-3xl">
          <button className="btn btn-primary w-full" onClick={() => setConfirm(true)} disabled={busy}>
            {busy ? 'Submitting...' : 'Submit exam'}
          </button>
        </div>
      </div>

      {confirm && (
        <ConfirmModal title="Submit your exam?" confirmText="Yes, submit" busy={busy} onConfirm={submit} onClose={() => setConfirm(false)}>
          You have answered {done} of {total} questions.
          {done < total && <> {total - done} still have no answer.</>} You cannot come back and change your answers after you submit.
        </ConfirmModal>
      )}
    </div>
  );
}

/* ------------------------- review / marking phase ------------------------- */
function ChoiceReview({ q, i, picked }) {
  const ok = picked === q.correctAnswer;
  const label = (k) => q.options.find((o) => o.key === k)?.text;
  return (
    <div className={`card border-l-4 ${ok ? 'border-l-emerald-500' : 'border-l-red-400'}`}>
      <div className="font-semibold text-slate-800">
        {i + 1}. {q.text}
      </div>
      <div className="mt-2 space-y-1 text-sm">
        <div className={ok ? 'font-semibold text-emerald-700' : 'text-red-600'}>
          Your answer: {picked ? label(picked) : 'No answer'} {ok ? '✓' : '✗'}
        </div>
        {!ok && <div className="font-semibold text-emerald-700">Correct answer: {label(q.correctAnswer)}</div>}
        {q.explanation && <div className="rounded-lg bg-slate-50 p-2 text-slate-600">{q.explanation}</div>}
      </div>
    </div>
  );
}

const RATE = [
  { key: 'full', label: 'Got it', cls: 'border-emerald-600 bg-emerald-600 text-white' },
  { key: 'partial', label: 'Half', cls: 'border-amber-500 bg-amber-500 text-white' },
  { key: 'missed', label: 'Missed', cls: 'border-red-500 bg-red-500 text-white' },
];

function Review({ exam, reload }) {
  const marked = exam.status === 'marked';
  const [ratings, setRatings] = useState(exam.ratings || {});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const rated = exam.theory.filter((q) => ratings[q.id]).length;
  const live = useMemo(() => {
    let s = 0;
    for (const q of exam.theory) s += q.maxMarks * ({ full: 1, partial: 0.5, missed: 0 }[ratings[q.id]] || 0);
    return s;
  }, [exam.theory, ratings]);
  const theoryMax = exam.theory.reduce((n, q) => n + q.maxMarks, 0);

  const finish = async () => {
    setBusy(true);
    setError('');
    try {
      await api.post(`/exam/${exam._id}/mark`, { ratings });
      await reload();
    } catch (err) {
      setError(errMsg(err));
      setBusy(false);
    }
  };

  const part = (label, got, of) =>
    of > 0 && (
      <div className="rounded-xl bg-white/10 p-3 text-center">
        <div className="text-xl font-extrabold">
          {fmt(got)}/{fmt(of)}
        </div>
        <div className="text-xs text-brand-100">{label}</div>
      </div>
    );

  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-6 pb-28">
      <div className="rounded-2xl bg-brand-800 p-5 text-white">
        <div className="text-sm text-brand-100">
          {exam.courseCode} · {marked ? 'Final result' : 'Time is over'}
        </div>
        {marked ? (
          <div className="mt-1 text-4xl font-extrabold">
            {fmt(exam.score)}/{fmt(exam.totalMarks)} <span className="text-xl font-bold text-brand-100">({exam.percentage}%)</span>
          </div>
        ) : (
          <div className="mt-1 text-lg font-bold">Your objective and true/false answers are marked. Now mark your theory answers.</div>
        )}
        <div className="mt-4 grid grid-cols-3 gap-2">
          {part('Section A', exam.objectiveScore, exam.objective.length)}
          {part('Section B', exam.trueFalseScore, exam.trueFalse.length)}
          {part('Section C', marked ? exam.theoryScore : live, theoryMax)}
        </div>
      </div>

      {error && <Alert onClose={() => setError('')}>{error}</Alert>}

      {exam.theory.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-extrabold text-slate-800">Section C: Theory</h2>
          {!marked && <p className="text-sm text-slate-500">Compare your answer with the model answer, then choose how much of it you got right.</p>}
          {exam.theory.map((q, i) => (
            <div key={q.id} className="card space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="font-semibold text-slate-800">
                  {i + 1}. {q.text}
                </div>
                <span className="shrink-0 rounded-full bg-slate-100 px-2 py-1 text-xs font-bold text-slate-600">{fmt(q.maxMarks)} marks</span>
              </div>
              <div>
                <div className="text-xs font-bold uppercase tracking-wide text-slate-500">Your answer</div>
                <div className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{exam.answers[q.id]?.trim() || 'You did not write an answer.'}</div>
              </div>
              <div>
                <div className="text-xs font-bold uppercase tracking-wide text-emerald-700">Model answer</div>
                <div className="whitespace-pre-wrap rounded-lg bg-emerald-50 p-3 text-sm text-slate-800">{q.modelAnswer}</div>
              </div>
              {q.explanation && <div className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">{q.explanation}</div>}
              {marked ? (
                <div className="text-sm font-bold text-slate-700">
                  You gave yourself: {RATE.find((r) => r.key === exam.ratings[q.id])?.label} ({fmt(q.maxMarks * ({ full: 1, partial: 0.5, missed: 0 }[exam.ratings[q.id]] || 0))}/{fmt(q.maxMarks)})
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  {RATE.map((r) => (
                    <button
                      key={r.key}
                      onClick={() => setRatings((x) => ({ ...x, [q.id]: r.key }))}
                      className={`min-h-[48px] rounded-xl border-2 text-sm font-bold ${ratings[q.id] === r.key ? r.cls : 'border-slate-200 bg-white text-slate-700'}`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </section>
      )}

      {SECTIONS.slice(0, 2).map(
        (s) =>
          exam[s.key].length > 0 && (
            <section key={s.key} className="space-y-3">
              <h2 className="text-lg font-extrabold text-slate-800">
                Section {s.letter}: {s.title}
              </h2>
              {exam[s.key].map((q, i) => (
                <ChoiceReview key={q.id} q={q} i={i} picked={exam.answers[q.id]} />
              ))}
            </section>
          )
      )}

      {marked ? (
        <div className="grid grid-cols-2 gap-3">
          <Link to="/exam" className="btn btn-primary">
            New exam
          </Link>
          <Link to="/dashboard" className="btn btn-outline">
            Dashboard
          </Link>
        </div>
      ) : (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto max-w-3xl">
            <button className="btn btn-primary w-full" disabled={busy || rated < exam.theory.length} onClick={finish}>
              {busy ? 'Saving...' : rated < exam.theory.length ? `Mark all theory questions (${rated}/${exam.theory.length})` : 'Finish and see my score'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ExamRoom() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [exam, setExam] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const { data } = await api.get(`/exam/${id}`);
      setExam(data.exam);
      window.scrollTo(0, 0);
    } catch (err) {
      setError(errMsg(err));
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (error)
    return (
      <div className="mx-auto max-w-md p-6">
        <Alert>{error}</Alert>
        <button className="btn btn-primary mt-4 w-full" onClick={() => navigate('/exam')}>
          Back
        </button>
      </div>
    );
  if (!exam) return <PageLoader text="Opening your exam..." />;
  if (exam.status === 'active') return <Writing key={exam._id} exam={exam} onSubmitted={load} />;
  return <Review key={exam.status} exam={exam} reload={load} />;
}
