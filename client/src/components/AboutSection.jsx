// Public "About" content: who built the portal, how to reach them, and what makes it work.
// Shown on the landing page and on the /about page, on the dark green background.

const WHATSAPP_HANDLE = 'i.am.divine';
const WHATSAPP_NUMBER = '07069382798';
const WHATSAPP_LINK = 'https://wa.me/2347069382798'; // 0706... written in international format
const FACEBOOK_HANDLE = '@divine ud';

const STACK = ['React', 'Tailwind CSS', 'Node.js', 'Express', 'MongoDB'];

const FACTS = [
  { title: 'The server keeps your time', text: 'Refresh the page or switch tabs and your clock is still right. Nobody gets extra minutes.' },
  { title: 'A fresh order every time', text: 'Questions and answer options are shuffled on every attempt, so you cannot memorise positions.' },
  { title: 'Marked on the server', text: 'Scores are worked out on the server, so a result cannot be changed from the browser.' },
  { title: 'Built for small screens', text: 'Big, easy-to-tap buttons and a layout that fits a phone as well as a lab computer.' },
];

export default function AboutSection() {
  return (
    <section id="about" className="mt-12 scroll-mt-4" aria-labelledby="about-heading">
      <h2 id="about-heading" className="font-display text-2xl font-extrabold sm:text-3xl">
        About this project
      </h2>
      <p className="mt-2 max-w-2xl text-base text-brand-100">
        The YABATECH CBT Practice Portal was created by Divine Akpan James as a final year project at Yaba College of Technology.
      </p>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {/* The developer */}
        <div className="rounded-2xl border border-white/10 bg-brand-800 p-5">
          <div className="flex items-center gap-3">
            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-amber-400 font-display text-lg font-extrabold text-brand-900"
              aria-hidden="true"
            >
              DJ
            </div>
            <div className="min-w-0">
              <div className="font-display text-lg font-extrabold">Divine Akpan James</div>
              <div className="text-sm text-brand-100">Software engineer · Computer Science student</div>
            </div>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-brand-100">
            I'm studying Computer Science at Yaba College of Technology and I build software. I made this portal so students in my
            department can practise past questions the same timed, computer-based way they will write their exams.
          </p>
          <div className="mt-4">
            <div className="text-xs font-bold uppercase tracking-wide text-brand-200">Built with</div>
            <ul className="mt-2 flex flex-wrap gap-2">
              {STACK.map((s) => (
                <li key={s} className="rounded-full border border-brand-400/50 px-3 py-1 text-xs font-semibold text-brand-100">
                  {s}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Contact */}
        <div className="rounded-2xl bg-white p-5 text-slate-900">
          <h3 className="font-display text-lg font-extrabold">Get in touch</h3>
          <p className="mt-1 text-sm text-slate-600">
            Spotted a wrong answer, want a course added, or just want to say hello? Send a message.
          </p>

          <dl className="mt-4 space-y-3">
            <div className="rounded-xl bg-slate-50 p-3">
              <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">WhatsApp</dt>
              <dd className="mt-1 font-semibold text-slate-900">{WHATSAPP_HANDLE}</dd>
              <dd className="text-sm text-slate-600">
                <a href={`tel:${WHATSAPP_NUMBER}`} className="font-semibold text-brand-700 underline">
                  {WHATSAPP_NUMBER}
                </a>
              </dd>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Facebook</dt>
              <dd className="mt-1 font-semibold text-slate-900">{FACEBOOK_HANDLE}</dd>
            </div>
          </dl>

          <a
            href={WHATSAPP_LINK}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary mt-4 w-full"
          >
            Message on WhatsApp
          </a>
        </div>
      </div>

      {/* What makes it work */}
      <h3 className="mt-8 font-display text-lg font-extrabold">How it keeps practice fair</h3>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4">
        {FACTS.map((f) => (
          <div key={f.title} className="rounded-xl border border-white/10 bg-brand-800 p-4">
            <div className="text-sm font-bold text-amber-400">{f.title}</div>
            <p className="mt-1 text-sm text-brand-100">{f.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
