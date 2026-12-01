import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../api.js';
import PerformanceChart from '../components/PerformanceChart.jsx';
import { Alert, EmptyState, PageLoader } from '../components/ui.jsx';
import { formatDate, formatDuration } from '../utils.js';

export default function History() {
  const [results, setResults] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/results')
      .then((res) => setResults(res.data.results))
      .catch((err) => setError(errMsg(err)));
  }, []);

  if (!results && !error) return <PageLoader />;

  const oldestFirst = results ? [...results].reverse() : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Test history</h1>
        <p className="text-slate-500">See how your scores change over time.</p>
      </div>

      <Alert>{error}</Alert>

      {results && results.length === 0 && (
        <EmptyState icon="chart" title="No tests taken yet">
          <Link to="/take-test" className="btn btn-primary mt-4">
            Take your first test
          </Link>
        </EmptyState>
      )}

      {results && results.length > 0 && (
        <>
          <section className="card">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-bold text-slate-900">Performance over time</h2>
              <div className="flex items-center gap-3 text-xs text-slate-500">
                <span className="flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-brand-700" /> Pass
                </span>
                <span className="flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-red-600" /> Fail
                </span>
              </div>
            </div>
            <PerformanceChart results={oldestFirst} />
          </section>

          <section className="card !p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Course</th>
                    <th className="px-4 py-3">Score</th>
                    <th className="px-4 py-3">%</th>
                    <th className="px-4 py-3">Time</th>
                    <th className="px-4 py-3">Result</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {results.map((r) => (
                    <tr key={r._id} className="hover:bg-slate-50">
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatDate(r.date)}</td>
                      <td className="px-4 py-3 font-bold text-brand-800">{r.courseCode}</td>
                      <td className="px-4 py-3">
                        {r.score}/{r.totalQuestions}
                      </td>
                      <td className="px-4 py-3 font-semibold">{r.percentage}%</td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatDuration(r.timeSpent)}</td>
                      <td className="px-4 py-3">
                        <span className={`badge ${r.passed ? 'bg-brand-100 text-brand-800' : 'bg-red-100 text-red-700'}`}>
                          {r.passed ? 'Pass' : 'Fail'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link to={`/result/${r._id}`} className="btn btn-ghost btn-sm">
                          Review
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
