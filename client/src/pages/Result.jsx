import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { errMsg } from '../api.js';
import { Alert, Icon, PageLoader } from '../components/ui.jsx';
import { formatDateTime, formatDuration, LETTERS } from '../utils.js';

function ReviewCard({ item }) {
  const unanswered = !item.selected;
  return (
    <div className={`card border-l-4 ${item.isCorrect ? 'border-l-brand-600' : 'border-l-red-500'}`}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-sm font-bold text-slate-500">Question {item.number}</span>
        <span
          className={`badge ${item.isCorrect ? 'bg-brand-100 text-brand-800' : unanswered ? 'bg-amber-100 text-amber-800' : 'bg-red-100 text-red-700'}`}
        >
          {item.isCorrect ? 'Correct' : unanswered ? 'Not answered' : 'Wrong'}
        </span>
      </div>
      <p className="whitespace-pre-wrap font-semibold text-slate-900">{item.questionText}</p>

      <div className="mt-3 space-y-2">
        {item.options.map((o, i) => {
          const isCorrect = o.key === item.correctAnswer;
          const isPicked = o.key === item.selected;
          let style = 'border-slate-200 bg-white text-slate-700';
          if (isCorrect) style = 'border-brand-600 bg-brand-50 text-brand-900';
          else if (isPicked) style = 'border-red-500 bg-red-50 text-red-900';
          return (
            <div key={o.key} className={`flex items-start gap-3 rounded-xl border-2 px-3 py-2.5 ${style}`}>
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  isCorrect ? 'bg-brand-600 text-white' : isPicked ? 'bg-red-500 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {LETTERS[i]}
              </span>
              <span className="flex-1 break-words text-sm">{o.text}</span>
              {isCorrect && <span className="shrink-0 text-xs font-bold text-brand-700">Correct answer</span>}
              {isPicked && !isCorrect && <span className="shrink-0 text-xs font-bold text-red-600">Your answer</span>}
            </div>
          );
        })}
      </div>

      {item.explanation && (
        <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
          <span className="font-bold text-slate-900">Explanation: </span>
          {item.explanation}
        </div>
      )}
    </div>
  );
}

export default function Result() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    api
      .get(`/results/${id}`)
      .then((res) => setData(res.data))
      .catch((err) => setError(errMsg(err)));
  }, [id]);

  const shown = useMemo(() => {
    if (!data) return [];
    if (filter === 'wrong') return data.review.filter((r) => !r.isCorrect);
    if (filter === 'correct') return data.review.filter((r) => r.isCorrect);
    return data.review;
  }, [data, filter]);

  if (error) {
    return (
      <div className="space-y-4">
        <Alert>{error}</Alert>
        <Link to="/dashboard" className="btn btn-primary">Back to dashboard</Link>
      </div>
    );
  }
  if (!data) return <PageLoader text="Loading your result..." />;

  const { result, review } = data;
  const passed = result.passed;
  const wrong = review.filter((r) => !r.isCorrect).length;

  return (
    <div className="space-y-6">
      <div className={`overflow-hidden rounded-3xl text-white shadow-lg ${passed ? 'bg-brand-700' : 'bg-red-600'}`}>
        <div className="px-5 py-7 text-center sm:py-9">
          <div className="text-sm font-semibold uppercase tracking-wider opacity-80">
            {result.courseCode} · {result.courseTitle}
          </div>
          <div className="mt-3 text-6xl font-extrabold sm:text-7xl">{result.percentage}%</div>
          <div className="mt-1 text-lg font-semibold">
            {result.score} out of {result.totalQuestions} correct
          </div>
          <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/20 px-5 py-2 text-lg font-extrabold">
            <Icon name={passed ? 'check' : 'x'} className="h-5 w-5" />
            {passed ? 'PASSED' : 'FAILED'}
          </div>
          <div className="mt-2 text-sm opacity-80">Pass mark is 50%</div>
        </div>
        <div className="grid grid-cols-3 divide-x divide-white/20 border-t border-white/20 bg-black/10 text-center">
          <div className="p-3">
            <div className="text-lg font-bold">{result.score}</div>
            <div className="text-xs opacity-80">Correct</div>
          </div>
          <div className="p-3">
            <div className="text-lg font-bold">{wrong}</div>
            <div className="text-xs opacity-80">Wrong / skipped</div>
          </div>
          <div className="p-3">
            <div className="text-lg font-bold">{formatDuration(result.timeSpent)}</div>
            <div className="text-xs opacity-80">Time spent</div>
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Link to={`/take-test?course=${result.courseId}`} className="btn btn-primary">
          <Icon name="play" className="h-5 w-5" /> Practise this course again
        </Link>
        <Link to="/history" className="btn btn-outline">
          View history
        </Link>
      </div>
      <p className="text-center text-xs text-slate-400">Taken on {formatDateTime(result.date)}</p>

      <section className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-bold text-slate-900">Review your answers</h2>
          <div className="grid grid-cols-3 gap-2 sm:w-80">
            {[
              ['all', `All (${review.length})`],
              ['wrong', `Wrong (${wrong})`],
              ['correct', `Correct (${review.length - wrong})`],
            ].map(([key, label]) => (
              <button
                key={key}
                onClick={() => setFilter(key)}
                className={`btn btn-sm ${filter === key ? 'btn-primary' : 'btn-ghost'}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {review.length === 0 && <Alert type="info">The question review is not available for this result.</Alert>}
        {shown.map((item) => (
          <ReviewCard key={item.number} item={item} />
        ))}
      </section>
    </div>
  );
}
