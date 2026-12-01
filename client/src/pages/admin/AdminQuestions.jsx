import { useCallback, useEffect, useState } from 'react';
import api, { errMsg } from '../../api.js';
import { Alert, ConfirmModal, EmptyState, Icon, Modal, PageLoader } from '../../components/ui.jsx';
import { LETTERS } from '../../utils.js';

const EMPTY = {
  courseId: '',
  questionText: '',
  optionA: '',
  optionB: '',
  optionC: '',
  optionD: '',
  correctAnswer: 'A',
  explanation: '',
  year: '',
  difficulty: 'medium',
};

const TEMPLATE_CSV =
  'questionText,optionA,optionB,optionC,optionD,correctAnswer,explanation\n' +
  'Which part of the computer is called the brain?,Monitor,CPU,Keyboard,Printer,B,The CPU executes instructions.\n' +
  '"Which of these is an input device?",Monitor,Speaker,Keyboard,Projector,C,A keyboard sends data into the computer.\n';

function downloadTemplate() {
  const blob = new Blob([TEMPLATE_CSV], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'questions-template.csv';
  a.click();
  URL.revokeObjectURL(url);
}

function QuestionForm({ question, courses, defaultCourseId, onClose, onSaved }) {
  const [form, setForm] = useState(() =>
    question
      ? {
          ...EMPTY,
          ...question,
          courseId: question.courseId?._id || question.courseId || '',
          year: question.year || '',
          explanation: question.explanation || '',
        }
      : { ...EMPTY, courseId: defaultCourseId || courses[0]?._id || '' }
  );
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const body = {
        courseId: form.courseId,
        questionText: form.questionText,
        optionA: form.optionA,
        optionB: form.optionB,
        optionC: form.optionC,
        optionD: form.optionD,
        correctAnswer: form.correctAnswer,
        explanation: form.explanation,
        year: form.year,
        difficulty: form.difficulty,
      };
      if (question) await api.put(`/questions/${question._id}`, body);
      else await api.post('/questions', body);
      onSaved();
    } catch (err) {
      setError(errMsg(err));
      setBusy(false);
    }
  };

  return (
    <Modal title={question ? 'Edit question' : 'Add question'} onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-4">
        <Alert>{error}</Alert>
        <div>
          <label className="label">Course</label>
          <select className="input" value={form.courseId} onChange={set('courseId')} required>
            {courses.map((c) => (
              <option key={c._id} value={c._id}>
                {c.courseCode} - {c.courseTitle}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Question</label>
          <textarea
            className="input min-h-[96px]"
            placeholder="Type the question, e.g. Which part of the computer is called the brain?"
            value={form.questionText}
            onChange={set('questionText')}
            required
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {LETTERS.map((L) => (
            <div key={L}>
              <label className="label">Option {L}</label>
              <input
                className="input"
                placeholder={`Answer for option ${L}`}
                value={form[`option${L}`]}
                onChange={set(`option${L}`)}
                required
              />
            </div>
          ))}
        </div>
        <div>
          <label className="label">Correct answer</label>
          <div className="grid grid-cols-4 gap-2">
            {LETTERS.map((L) => (
              <button
                type="button"
                key={L}
                onClick={() => setForm({ ...form, correctAnswer: L })}
                className={`min-h-[48px] rounded-xl border-2 text-lg font-bold ${
                  form.correctAnswer === L ? 'border-brand-700 bg-brand-700 text-white' : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                {L}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="label">Explanation (shown after the test)</label>
          <textarea
            className="input min-h-[72px]"
            placeholder="Briefly explain why the correct answer is right"
            value={form.explanation}
            onChange={set('explanation')}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Year (optional)</label>
            <input className="input" type="number" min="1980" max="2100" placeholder="e.g. 2023" value={form.year} onChange={set('year')} />
          </div>
          <div>
            <label className="label">Difficulty</label>
            <select className="input" value={form.difficulty} onChange={set('difficulty')}>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>
        </div>
        <button className="btn btn-primary w-full" disabled={busy}>
          {busy ? 'Saving...' : question ? 'Save changes' : 'Add question'}
        </button>
      </form>
    </Modal>
  );
}

function BulkUpload({ courses, defaultCourseId, onClose, onDone }) {
  const [courseId, setCourseId] = useState(defaultCourseId || courses[0]?._id || '');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState(null);

  const upload = async (e) => {
    e.preventDefault();
    if (!file) return setError('Choose a CSV file first');
    setError('');
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('courseId', courseId);
      fd.append('file', file);
      const { data } = await api.post('/questions/bulk', fd);
      setSummary(data);
      onDone();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Bulk upload (CSV)" onClose={onClose} wide>
      <form onSubmit={upload} className="space-y-4">
        <Alert>{error}</Alert>
        <div className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
          <p className="mb-1 font-semibold text-slate-800">Your CSV needs these columns:</p>
          <code className="block break-words text-xs">questionText, optionA, optionB, optionC, optionD, correctAnswer, explanation</code>
          <p className="mt-2">
            <b>correctAnswer</b> must be A, B, C or D. In Excel, use <i>Save As &rarr; CSV UTF-8</i>.
          </p>
          <button type="button" onClick={downloadTemplate} className="mt-2 font-semibold text-brand-700 underline">
            Download template
          </button>
        </div>
        <div>
          <label className="label">Add these questions to</label>
          <select className="input" value={courseId} onChange={(e) => setCourseId(e.target.value)} required>
            {courses.map((c) => (
              <option key={c._id} value={c._id}>
                {c.courseCode} - {c.courseTitle}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">CSV file</label>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => {
              setFile(e.target.files?.[0] || null);
              setSummary(null);
            }}
            className="block w-full rounded-xl border border-slate-300 bg-white p-2 text-sm file:mr-3 file:min-h-[40px] file:rounded-lg file:border-0 file:bg-brand-700 file:px-4 file:font-semibold file:text-white"
          />
        </div>

        {summary && (
          <div className="space-y-2">
            <Alert type={summary.inserted ? 'success' : 'warn'}>
              <b>{summary.inserted}</b> question{summary.inserted === 1 ? '' : 's'} added
              {summary.skipped ? `, ${summary.skipped} skipped.` : '.'}
            </Alert>
            {summary.errors?.length > 0 && (
              <div className="max-h-40 overflow-y-auto rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                {summary.errors.map((er) => (
                  <div key={er.row}>
                    Row {er.row}: {er.message}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            {summary ? 'Close' : 'Cancel'}
          </button>
          <button className="btn btn-primary" disabled={busy || !file}>
            <Icon name="upload" className="h-5 w-5" /> {busy ? 'Uploading...' : 'Upload'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function AdminQuestions() {
  const [courses, setCourses] = useState(null);
  const [courseFilter, setCourseFilter] = useState('');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null); // null | 'new' | question
  const [bulk, setBulk] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .get('/courses')
      .then((res) => setCourses(res.data.courses))
      .catch((err) => setError(errMsg(err)));
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(() => {
    api
      .get('/questions', { params: { courseId: courseFilter || undefined, search: query || undefined, page, limit: 20 } })
      .then((res) => setData(res.data))
      .catch((err) => setError(errMsg(err)));
  }, [courseFilter, query, page]);
  useEffect(load, [load]);

  const remove = async () => {
    setBusy(true);
    try {
      await api.delete(`/questions/${deleting._id}`);
      setDeleting(null);
      load();
    } catch (err) {
      setError(errMsg(err));
      setDeleting(null);
    } finally {
      setBusy(false);
    }
  };

  if (!courses) return error ? <Alert>{error}</Alert> : <PageLoader />;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-extrabold text-slate-900">
          Questions {data && <span className="text-slate-400">({data.total})</span>}
        </h1>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <button className="btn btn-outline" onClick={() => setBulk(true)} disabled={!courses.length}>
            <Icon name="upload" className="h-5 w-5" /> Bulk upload
          </button>
          <button className="btn btn-primary" onClick={() => setEditing('new')} disabled={!courses.length}>
            <Icon name="plus" className="h-5 w-5" /> Add question
          </button>
        </div>
      </div>

      <Alert onClose={() => setError('')}>{error}</Alert>

      {courses.length === 0 ? (
        <EmptyState icon="book" title="Add a course first">
          Questions belong to a course. Go to the Courses tab and add one.
        </EmptyState>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <select
              className="input"
              value={courseFilter}
              onChange={(e) => {
                setCourseFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All courses</option>
              {courses.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.courseCode} - {c.courseTitle}
                </option>
              ))}
            </select>
            <div className="relative">
              <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
              <input className="input pl-10" placeholder="Search question text" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
          </div>

          {!data ? (
            <PageLoader />
          ) : data.questions.length === 0 ? (
            <EmptyState icon="question" title="No questions found">
              Add a question or upload a CSV file.
            </EmptyState>
          ) : (
            <div className="space-y-3">
              {data.questions.map((q) => (
                <div key={q._id} className="card">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <span className="badge bg-brand-50 text-brand-800">{q.courseId?.courseCode || 'No course'}</span>
                    <span className="badge bg-slate-100 capitalize text-slate-600">{q.difficulty}</span>
                    {q.year && <span className="badge bg-slate-100 text-slate-600">{q.year}</span>}
                    <span className="badge ml-auto bg-brand-700 text-white">Answer: {q.correctAnswer}</span>
                  </div>
                  <p className="line-clamp-3 font-semibold text-slate-900">{q.questionText}</p>
                  <div className="mt-2 grid gap-1 text-sm text-slate-600 sm:grid-cols-2">
                    {LETTERS.map((L) => (
                      <div key={L} className={q.correctAnswer === L ? 'font-semibold text-brand-700' : ''}>
                        {L}. {q[`option${L}`]}
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:justify-end">
                    <button className="btn btn-ghost btn-sm" onClick={() => setEditing(q)}>
                      <Icon name="pencil" className="h-4 w-4" /> Edit
                    </button>
                    <button className="btn btn-sm bg-red-50 text-red-700 hover:bg-red-100" onClick={() => setDeleting(q)}>
                      <Icon name="trash" className="h-4 w-4" /> Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {data && data.pages > 1 && (
            <div className="flex items-center justify-between gap-3">
              <button className="btn btn-ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                <Icon name="left" className="h-5 w-5" /> Prev
              </button>
              <span className="text-sm text-slate-500">
                Page {data.page} of {data.pages}
              </span>
              <button className="btn btn-ghost" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>
                Next <Icon name="right" className="h-5 w-5" />
              </button>
            </div>
          )}
        </>
      )}

      {editing && (
        <QuestionForm
          question={editing === 'new' ? null : editing}
          courses={courses}
          defaultCourseId={courseFilter}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load();
          }}
        />
      )}

      {bulk && <BulkUpload courses={courses} defaultCourseId={courseFilter} onClose={() => setBulk(false)} onDone={load} />}

      {deleting && (
        <ConfirmModal title="Delete question?" danger confirmText="Delete" busy={busy} onConfirm={remove} onClose={() => setDeleting(null)}>
          <p className="line-clamp-4">{deleting.questionText}</p>
          <p className="mt-2 text-sm">This cannot be undone.</p>
        </ConfirmModal>
      )}
    </div>
  );
}
