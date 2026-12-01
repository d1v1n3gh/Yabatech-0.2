import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api, { errMsg } from '../api.js';
import { Alert, ConfirmModal, Icon, Modal, PageLoader, Spinner } from '../components/ui.jsx';
import { formatClock, LETTERS } from '../utils.js';

function Palette({ questions, answers, current, onPick }) {
  return (
    <div>
      <div className="grid grid-cols-5 gap-2">
        {questions.map((q, i) => {
          const done = !!answers[q.id];
          return (
            <button
              key={q.id}
              onClick={() => onPick(i)}
              aria-label={`Question ${i + 1}${done ? ', answered' : ', not answered'}`}
              className={`flex h-12 items-center justify-center rounded-lg text-sm font-bold transition ${
                done ? 'bg-brand-700 text-white' : 'bg-slate-100 text-slate-600'
              } ${i === current ? 'ring-4 ring-amber-300' : ''}`}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-brand-700" /> Answered
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-slate-200" /> Unanswered
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded ring-2 ring-amber-300" /> Current
        </span>
      </div>
    </div>
  );
}

export default function CBT() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [test, setTest] = useState(null);
  const [answers, setAnswers] = useState({});
  const [current, setCurrent] = useState(0);
  const [remaining, setRemaining] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showWarning, setShowWarning] = useState(false);

  const answersRef = useRef({});
  const submittedRef = useRef(false);
  const warnedRef = useRef(false);
  const retryAtRef = useRef(0);
  const offsetRef = useRef(0); // server clock minus this device's clock
  const expiresRef = useRef(0); // test end time (ms, server time)

  // ---- Load the test. This same call restores everything after a page refresh:
  // the end time comes from the server, so the clock never restarts.
  useEffect(() => {
    let cancelled = false;
    api
      .get(`/tests/${id}`)
      .then(({ data }) => {
        if (cancelled) return;
        if (data.status === 'submitted') {
          navigate(data.resultId ? `/result/${data.resultId}` : '/dashboard', { replace: true });
          return;
        }
        offsetRef.current = new Date(data.serverNow).getTime() - Date.now();
        expiresRef.current = new Date(data.expiresAt).getTime();
        answersRef.current = data.answers || {};
        setAnswers(data.answers || {});
        setRemaining(Math.max(0, Math.ceil((expiresRef.current - (Date.now() + offsetRef.current)) / 1000)));
        setTest(data);
      })
      .catch((err) => !cancelled && setLoadError(errMsg(err)));
    return () => {
      cancelled = true;
    };
  }, [id, navigate]);

  // ---- Submit (manual, or automatically when the timer reaches 0). Scoring happens on the server.
  const submit = useCallback(
    async (auto = false) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      setSubmitting(true);
      setConfirming(false);
      try {
        const { data } = await api.post(`/tests/${id}/submit`, { answers: answersRef.current });
        navigate(`/result/${data.resultId}`, { replace: true });
      } catch (err) {
        submittedRef.current = false;
        setSubmitting(false);
        setError(errMsg(err) + (auto ? ' Trying again...' : ''));
        if (auto) retryAtRef.current = Date.now() + 3000;
      }
    },
    [id, navigate]
  );

  // ---- Countdown. Always computed from the server end time, so it survives tab sleeping and refreshes.
  useEffect(() => {
    if (!test) return undefined;
    const tick = () => {
      const rem = Math.max(0, Math.ceil((expiresRef.current - (Date.now() + offsetRef.current)) / 1000));
      setRemaining(rem);
      if (rem > 0 && rem <= 120 && !warnedRef.current) {
        warnedRef.current = true;
        setShowWarning(true);
      }
      if (rem <= 0 && Date.now() >= retryAtRef.current) submit(true);
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [test, submit]);

  useEffect(() => {
    if (!showWarning) return undefined;
    const t = setTimeout(() => setShowWarning(false), 12000);
    return () => clearTimeout(t);
  }, [showWarning]);

  // ---- Save each answer immediately (the final submit also sends all answers)
  const choose = useCallback(
    (questionId, key) => {
      if (submittedRef.current) return;
      const next = { ...answersRef.current, [questionId]: key };
      answersRef.current = next;
      setAnswers(next);
      api.put(`/tests/${id}/answer`, { questionId, selected: key }).catch(() => {});
    },
    [id]
  );

  // ---- Keyboard shortcuts for desktop labs: arrows / N / P to move, A-D to answer
  useEffect(() => {
    if (!test) return undefined;
    const onKey = (e) => {
      if (confirming || paletteOpen || submitting) return;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
      const k = e.key.toLowerCase();
      const last = test.questions.length - 1;
      if (k === 'arrowright' || k === 'n') setCurrent((c) => Math.min(c + 1, last));
      else if (k === 'arrowleft' || k === 'p') setCurrent((c) => Math.max(c - 1, 0));
      else if (['a', 'b', 'c', 'd'].includes(k)) {
        const q = test.questions[current];
        const opt = q.options[LETTERS.indexOf(k.toUpperCase())];
        if (opt) choose(q.id, opt.key);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [test, current, confirming, paletteOpen, submitting, choose]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [current]);

  if (loadError) {
    return (
      <div className="mx-auto max-w-md p-6">
        <Alert>{loadError}</Alert>
        <button className="btn btn-primary mt-4 w-full" onClick={() => navigate('/dashboard', { replace: true })}>
          Back to dashboard
        </button>
      </div>
    );
  }
  if (!test) return <PageLoader text="Loading your test..." />;

  const questions = test.questions;
  const total = questions.length;
  const q = questions[current];
  const answeredCount = questions.filter((x) => answers[x.id]).length;
  const unanswered = total - answeredCount;
  const low = remaining !== null && remaining <= 120;
  const isLast = current === total - 1;

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 pb-28">
      {/* Top bar: course, countdown, submit */}
      <header className="sticky top-0 z-30 bg-brand-800 text-white shadow">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4">
          <div className="min-w-0">
            <div className="truncate text-base font-extrabold">{test.courseCode}</div>
            <div className="text-xs text-brand-100">
              {answeredCount}/{total} answered
            </div>
          </div>
          <div
            className={`flex items-center gap-2 rounded-xl px-3 py-2 font-mono text-xl font-extrabold tabular-nums sm:px-4 sm:text-2xl ${
              low ? 'animate-pulse bg-red-600' : 'bg-brand-900'
            }`}
            aria-label="Time remaining"
          >
            <Icon name="clock" className="h-5 w-5" />
            {formatClock(remaining ?? 0)}
          </div>
          <button className="btn btn-sm bg-white text-brand-800 hover:bg-brand-50" onClick={() => setConfirming(true)}>
            Submit
          </button>
        </div>
        <div className="h-1.5 bg-brand-900">
          <div className="h-full bg-brand-300 transition-all" style={{ width: `${(answeredCount / total) * 100}%` }} />
        </div>
      </header>

      {/* 2-minute warning */}
      {showWarning && (
        <div className="sticky top-[70px] z-20 mx-auto mt-3 w-full max-w-5xl px-4">
          <div className="flex items-start gap-3 rounded-xl border-2 border-red-300 bg-red-50 p-3 text-red-800 shadow">
            <Icon name="warn" className="mt-0.5 h-6 w-6 shrink-0" />
            <div className="flex-1 text-sm font-semibold">
              Only 2 minutes left! Your test will be submitted automatically when the time is up.
            </div>
            <button onClick={() => setShowWarning(false)} aria-label="Dismiss" className="p-1">
              <Icon name="x" className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}

      <div className="mx-auto mt-4 grid w-full max-w-5xl flex-1 gap-5 px-4 md:grid-cols-[1fr_17rem]">
        <main>
          {error && (
            <div className="mb-3">
              <Alert onClose={() => setError('')}>{error}</Alert>
            </div>
          )}
          <div className="card">
            <div className="mb-3 text-sm font-bold uppercase tracking-wide text-brand-700">
              Question {current + 1} of {total}
            </div>
            <p className="whitespace-pre-wrap text-lg font-semibold leading-relaxed text-slate-900">{q.text}</p>

            <div className="mt-5 space-y-3">
              {q.options.map((o, i) => {
                const on = answers[q.id] === o.key;
                return (
                  <button
                    key={o.key}
                    onClick={() => choose(q.id, o.key)}
                    className={`flex min-h-[60px] w-full items-center gap-3 rounded-xl border-2 px-4 py-3 text-left text-base transition active:scale-[0.99] ${
                      on ? 'border-brand-700 bg-brand-50 ring-2 ring-brand-200' : 'border-slate-200 bg-white hover:border-brand-300'
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                        on ? 'bg-brand-700 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {LETTERS[i]}
                    </span>
                    <span className="flex-1 break-words">{o.text}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </main>

        {/* Question palette (desktop sidebar) */}
        <aside className="hidden md:block">
          <div className="card sticky top-24">
            <h2 className="mb-3 font-bold text-slate-900">Questions</h2>
            <Palette questions={questions} answers={answers} current={current} onPick={setCurrent} />
          </div>
        </aside>
      </div>

      {/* Bottom controls */}
      <footer className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex max-w-5xl gap-3 p-3">
          <button
            className="btn btn-ghost flex-1"
            onClick={() => setCurrent((c) => Math.max(0, c - 1))}
            disabled={current === 0}
          >
            <Icon name="left" className="h-5 w-5" /> Prev
          </button>
          <button className="btn btn-outline md:hidden" onClick={() => setPaletteOpen(true)} aria-label="Open question list">
            {answeredCount}/{total}
          </button>
          {isLast ? (
            <button className="btn btn-primary flex-1" onClick={() => setConfirming(true)}>
              Finish <Icon name="check" className="h-5 w-5" />
            </button>
          ) : (
            <button className="btn btn-primary flex-1" onClick={() => setCurrent((c) => Math.min(total - 1, c + 1))}>
              Next <Icon name="right" className="h-5 w-5" />
            </button>
          )}
        </div>
      </footer>

      {paletteOpen && (
        <Modal title="Questions" onClose={() => setPaletteOpen(false)}>
          <Palette
            questions={questions}
            answers={answers}
            current={current}
            onPick={(i) => {
              setCurrent(i);
              setPaletteOpen(false);
            }}
          />
        </Modal>
      )}

      {confirming && (
        <ConfirmModal
          title="Submit your test?"
          confirmText="Yes, submit"
          busy={submitting}
          onConfirm={() => submit(false)}
          onClose={() => setConfirming(false)}
        >
          <p>
            You have answered <b>{answeredCount}</b> of <b>{total}</b> questions.
          </p>
          {unanswered > 0 && (
            <p className="mt-2 font-semibold text-amber-700">
              {unanswered} question{unanswered > 1 ? 's are' : ' is'} still unanswered.
            </p>
          )}
          <p className="mt-2 text-sm">You cannot change your answers after submitting.</p>
        </ConfirmModal>
      )}

      {submitting && (
        <div className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-3 bg-white/90">
          <Spinner className="h-10 w-10" />
          <p className="font-semibold text-slate-700">Submitting your test...</p>
        </div>
      )}
    </div>
  );
}
