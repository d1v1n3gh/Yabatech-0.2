import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { PageLoader } from '../components/ui.jsx';
import AboutSection from '../components/AboutSection.jsx';

const LENGTHS = [10, 20, 40];

function scrollToAbout() {
  const el = document.getElementById('about');
  if (!el) return;
  const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
}

const SAMPLE_OPTIONS = [
  { key: 'A', text: 'Monitor' },
  { key: 'B', text: 'Keyboard', picked: true },
  { key: 'C', text: 'Printer' },
];

const FEATURES = [
  { title: 'Real past questions', text: 'Added by your lecturers.' },
  { title: 'Real exam timer', text: '10, 20 or 40 questions.' },
  { title: 'Instant marking', text: 'Answers and explanations.' },
  { title: 'Track progress', text: 'Watch scores climb.' },
];

export default function Landing() {
  const { user, loading } = useAuth();
  const [length, setLength] = useState(20);

  if (loading) return <PageLoader />;
  if (user) return <Navigate to={user.role === 'admin' ? '/admin' : '/dashboard'} replace />;

  return (
    <div className="min-h-screen bg-brand-900 text-white">
      <div className="mx-auto max-w-5xl px-4 pb-10">
        {/* Top bar */}
        <header className="flex h-16 items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-400 font-display text-base font-extrabold text-brand-900">
              Y
            </div>
            <span className="text-sm font-extrabold tracking-wide">YABATECH CBT</span>
          </div>
          <nav className="flex items-center gap-1">
            <button type="button" onClick={scrollToAbout} className="rounded-lg px-3 py-2 text-sm font-bold hover:bg-brand-800">
              About
            </button>
            <Link to="/login" className="rounded-lg px-3 py-2 text-sm font-bold hover:bg-brand-800">
              Log in
            </Link>
          </nav>
        </header>

        {/* Hero: headline and a sample exam question */}
        <section className="grid gap-8 pt-6 md:grid-cols-2 md:items-center md:gap-12 md:pt-12">
          <div>
            <span className="inline-block rounded-full border border-brand-400/50 px-3 py-1 text-xs font-semibold text-brand-100">
              Computer Science · COM courses
            </span>
            <h1 className="mt-4 font-display text-4xl font-extrabold leading-[1.05] sm:text-5xl md:text-6xl">
              Beat the clock.
              <br />
              <span className="text-amber-400">Ace the exam.</span>
            </h1>
            <p className="mt-4 max-w-md text-base text-brand-100 sm:text-lg">
              Timed past-question tests, marked instantly, built for YABATECH students.
            </p>
            <div className="mt-6 flex gap-3">
              <Link to="/register" className="btn flex-1 bg-amber-400 text-brand-900 hover:bg-amber-300 sm:flex-none sm:px-8">
                Start practising
              </Link>
              <Link to="/login" className="btn border-2 border-white/40 px-6 text-white hover:bg-brand-800">
                Log in
              </Link>
            </div>
          </div>

          <div className="rounded-2xl bg-white p-4 text-slate-800 shadow-xl sm:p-5" aria-label="Sample exam question">
            <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
              <span>COM 111 · Question 4 of 20</span>
              <span className="rounded-full bg-red-50 px-2.5 py-1 font-mono text-xs font-bold tabular-nums text-red-600">14:32</span>
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full w-1/5 rounded-full bg-brand-600" />
            </div>
            <p className="mt-4 font-semibold text-slate-900">Which of these is an input device?</p>
            <div className="mt-3 space-y-2">
              {SAMPLE_OPTIONS.map((o) => (
                <div
                  key={o.key}
                  className={`rounded-lg border px-3 py-2.5 text-sm ${
                    o.picked ? 'border-brand-600 bg-brand-50 font-semibold text-brand-900' : 'border-slate-200 text-slate-700'
                  }`}
                >
                  {o.key}. {o.text}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Choose your test length */}
        <section className="mt-8 rounded-2xl bg-white p-4 text-slate-900 sm:p-6" aria-labelledby="length-heading">
          <h2 id="length-heading" className="font-display text-xl font-extrabold">
            Choose your test length
          </h2>
          <div className="mt-4 grid grid-cols-3 gap-3" role="group" aria-labelledby="length-heading">
            {LENGTHS.map((n) => {
              const on = n === length;
              return (
                <button
                  key={n}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setLength(n)}
                  className={`min-h-[76px] rounded-xl border-2 bg-white py-3 text-center transition ${
                    on ? 'border-brand-700 shadow-md ring-2 ring-brand-200' : 'border-slate-200 hover:border-brand-300'
                  }`}
                >
                  <div className={`font-display text-3xl font-extrabold ${on ? 'text-brand-800' : 'text-slate-800'}`}>{n}</div>
                  <div className="text-xs text-slate-500">questions</div>
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-sm text-slate-500">You also pick 10, 20 or 30 minutes when you start.</p>
        </section>

        {/* Features */}
        <section className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          {FEATURES.map((f) => (
            <div key={f.title} className="rounded-xl border border-white/10 bg-brand-800 p-4">
              <div className="text-sm font-bold text-amber-400">{f.title}</div>
              <p className="mt-1 text-sm text-brand-100">{f.text}</p>
            </div>
          ))}
        </section>

        <AboutSection />

        <p className="mt-10 text-center text-xs text-brand-200">
          Lecturers and admins:{' '}
          <Link to="/admin/login" className="font-bold text-amber-400">
            admin login
          </Link>
        </p>
      </div>
    </div>
  );
}
