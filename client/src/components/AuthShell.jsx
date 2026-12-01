import { Logo } from './ui.jsx';

export default function AuthShell({ title, subtitle, children, footer, dark = false }) {
  return (
    <div className={`flex min-h-screen flex-col ${dark ? 'bg-brand-900' : 'bg-brand-800'}`}>
      <div className="px-5 pb-10 pt-8 text-white sm:pt-12">
        <div className="mx-auto max-w-md">
          <Logo />
          <h1 className="mt-8 text-3xl font-extrabold leading-tight">{title}</h1>
          {subtitle && <p className="mt-2 text-brand-100">{subtitle}</p>}
        </div>
      </div>
      <div className="flex-1 rounded-t-[2rem] bg-white px-5 pb-10 pt-8 sm:mx-auto sm:w-full sm:max-w-md sm:flex-none sm:rounded-2xl sm:shadow-xl">
        <div className="mx-auto max-w-md">{children}</div>
        {footer && <div className="mx-auto mt-6 max-w-md text-center text-sm text-slate-600">{footer}</div>}
      </div>
      <div className="hidden py-6 text-center text-xs text-brand-200 sm:block">
        Yaba College of Technology · Department of Computer Science
      </div>
    </div>
  );
}
