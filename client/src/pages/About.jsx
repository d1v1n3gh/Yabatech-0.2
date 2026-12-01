import { Link } from 'react-router-dom';
import AboutSection from '../components/AboutSection.jsx';

// Public page, also reachable by signed-in students (unlike the landing page, it never redirects).
export default function About() {
  return (
    <div className="min-h-screen bg-brand-900 text-white">
      <div className="mx-auto max-w-5xl px-4 pb-12">
        <header className="flex h-16 items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-400 font-display text-base font-extrabold text-brand-900">
              Y
            </div>
            <span className="text-sm font-extrabold tracking-wide">YABATECH CBT</span>
          </div>
          <Link to="/" className="rounded-lg px-3 py-2 text-sm font-bold hover:bg-brand-800">
            Home
          </Link>
        </header>
        <AboutSection />
      </div>
    </div>
  );
}
