import { useCallback, useEffect, useState } from 'react';
import api, { errMsg } from '../../api.js';
import { Alert, ConfirmModal, EmptyState, Icon, Modal, PageLoader } from '../../components/ui.jsx';

const EMPTY = { courseId: '', questionText: '', modelAnswer: '', maxMarks: 2, year: '', explanation: '' };
const fmt = (n) => (Number.isInteger(n) ? String(n) : Number(n).toFixed(1));

const TEMPLATE_CSV =
  'questionText,modelAnswer,maxMarks,year,explanation\n' +
  '"Define data and information.","Data is raw, unprocessed facts and figures. Information is data that has been processed into a meaningful form.",2,2024,\n';

function QuestionForm({ courses, question, defaultCourseId, onClose, onSaved }) {
  const [form, setForm] = useState(
    question
      ? {
          courseId: question.courseId?._id || question.courseId,
          questionText: question.questionText,
          modelAnswer: question.modelAnswer,
          maxMarks: question.maxMarks,
          year: question.year || '',
          explanation: question.explanation || '',
        }
      : { ...EMPTY, courseId: defaultCourseId || '' }
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (question) await api.put(`/theory/admin/questions/${question._id}`, form);
      else await api.post('/theory/admin/questions', form);
      onSaved();
      onClose();
    } catch (err) {
      setError(errMsg(err));
      setBusy(false);
    }
  };

  return (
    <Modal title={question ? 'Edit theory question' : 'Add theory question'} onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-4">
        <Alert onClose={() => setError('')}>{error}</Alert>
        <div>
          <label className="label">Course</label>
          <select className="input" value={form.courseId} onChange={set('courseId')} required>
            <option value="">Choose a course</option>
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
            className="input min-h-[96px] py-3"
            placeholder="e.g. Explain the term memory volatility, giving an example."
            value={form.questionText}
            onChange={set('questionText')}
            required
          />
        </div>
        <div>
          <label className="label">Model answer (students compare their answer with this)</label>
          <textarea
            className="input min-h-[140px] py-3"
            placeholder="Write the full correct answer, with every point a student should mention"
            value={form.modelAnswer}
            onChange={set('modelAnswer')}
            required
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">Marks</label>
            <input className="input" type="number" min="0.5" max="100" step="0.5" placeholder="e.g. 4" value={form.maxMarks} onChange={set('maxMarks')} required />
          </div>
          <div>
            <label className="label">Year (optional)</label>
            <input className="input" type="number" min="1980" max="2100" placeholder="e.g. 2024" value={form.year} onChange={set('year')} />
          </div>
        </div>
        <div>
          <label className="label">Note for students (optional)</label>
          <input className="input" placeholder="e.g. Learn the three types of ROM" value={form.explanation} onChange={set('explanation')} />
        </div>
        <div className="flex gap-3">
          <button type="button" className="btn btn-ghost flex-1" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary flex-1" disabled={busy}>
            {busy ? 'Saving...' : 'Save'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function BulkUpload({ courses, defaultCourseId, onClose, onDone }) {
  const [courseId, setCourseId] = useState(defaultCourseId || '');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [report, setReport] = useState(null);

  const downloadTemplate = () => {
    const blob = new Blob([TEMPLATE_CSV], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'theory-template.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!courseId) return setError('Choose a course first');
    if (!file) return setError('Choose a CSV file first');
    setBusy(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('courseId', courseId);
      fd.append('file', file);
      const { data } = await api.post('/theory/admin/bulk', fd);
      setReport(data);
      onDone();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Upload theory questions (CSV)" onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-4">
        <Alert onClose={() => setError('')}>{error}</Alert>
        <div className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
          Columns: <code className="text-xs">questionText, modelAnswer, maxMarks, year, explanation</code>. Only the first two are
          required. Marks default to 1.
          <button type="button" className="ml-2 font-semibold text-brand-700 underline" onClick={downloadTemplate}>
            Download template
          </button>
        </div>
        <div>
          <label className="label">Course</label>
          <select className="input" value={courseId} onChange={(e) => setCourseId(e.target.value)}>
            <option value="">Choose a course</option>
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
              setReport(null);
            }}
            className="block w-full rounded-xl border border-slate-300 bg-white p-2 text-sm file:mr-3 file:min-h-[40px] file:rounded-lg file:border-0 file:bg-brand-700 file:px-4 file:font-semibold file:text-white"
          />
        </div>
        {report && (
          <Alert type={report.skipped ? 'warn' : 'success'}>
            {report.inserted} question{report.inserted === 1 ? '' : 's'} added
            {report.skipped ? `, ${report.skipped} skipped.` : '.'}
            {report.errors?.length > 0 && (
              <ul className="mt-2 list-disc pl-5 text-sm">
                {report.errors.map((r) => (
                  <li key={r.row}>
                    Row {r.row}: {r.message}
                  </li>
                ))}
              </ul>
            )}
          </Alert>
        )}
        <div className="flex gap-3">
          <button type="button" className="btn btn-ghost flex-1" onClick={onClose}>
            {report ? 'Close' : 'Cancel'}
          </button>
          <button className="btn btn-primary flex-1" disabled={busy || !file}>
            {busy ? 'Uploading...' : 'Upload'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function AdminTheory() {
  const [courses, setCourses] = useState([]);
  const [data, setData] = useState(null);
  const [courseFilter, setCourseFilter] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const [form, setForm] = useState(null); // null | 'new' | question
  const [bulk, setBulk] = useState(false);
  const [del, setDel] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .get('/courses')
      .then((res) => setCourses(res.data.courses))
      .catch((err) => setError(errMsg(err)));
  }, []);

  const load = useCallback(() => {
    api
      .get('/theory/admin/questions', { params: { courseId: courseFilter || undefined, search: query || undefined, page, limit: 20 } })
      .then((res) => setData(res.data))
      .catch((err) => setError(errMsg(err)));
  }, [courseFilter, query, page]);
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const remove = async () => {
    setBusy(true);
    try {
      await api.delete(`/theory/admin/questions/${del._id}`);
      setDel(null);
      load();
    } catch (err) {
      setError(errMsg(err));
      setDel(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Theory questions</h1>
          <p className="text-sm text-slate-600">Students answer these and mark themselves against your model answer.</p>
        </div>
        <div className="flex gap-2">
          <button className="btn btn-outline" onClick={() => setBulk(true)} disabled={!courses.length}>
            <Icon name="upload" className="h-5 w-5" /> Upload CSV
          </button>
          <button className="btn btn-primary" onClick={() => setForm('new')} disabled={!courses.length}>
            <Icon name="plus" className="h-5 w-5" /> Add
          </button>
        </div>
      </div>
      <Alert onClose={() => setError('')}>{error}</Alert>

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
        <input
          className="input"
          placeholder="Search question text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
        />
      </div>

      {!courses.length && (
        <Alert type="warn">Add a course first (Courses tab). Theory questions belong to a course.</Alert>
      )}

      {!data ? (
        <PageLoader />
      ) : data.questions.length === 0 ? (
        <EmptyState icon="question" title="No theory questions yet">
          Add one, or upload a CSV file.
        </EmptyState>
      ) : (
        <div className="space-y-3">
          <div className="text-sm text-slate-500">{data.total} question{data.total === 1 ? '' : 's'}</div>
          {data.questions.map((q) => (
            <div key={q._id} className="card">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="badge bg-brand-100 text-brand-800">{q.courseId?.courseCode || 'Deleted course'}</span>
                {q.year && <span className="badge bg-slate-100 text-slate-600">{q.year}</span>}
                <span className="badge ml-auto bg-amber-100 text-amber-800">{fmt(q.maxMarks)} marks</span>
              </div>
              <p className="line-clamp-3 whitespace-pre-wrap font-semibold text-slate-900">{q.questionText}</p>
              <p className="mt-2 line-clamp-3 rounded-lg bg-slate-50 p-2 text-sm text-slate-600">
                <b>Model answer:</b> {q.modelAnswer}
              </p>
              <div className="mt-3 flex gap-2">
                <button className="btn btn-ghost btn-sm" onClick={() => setForm(q)}>
                  <Icon name="pencil" className="h-4 w-4" /> Edit
                </button>
                <button className="btn btn-sm bg-red-50 text-red-700 hover:bg-red-100" onClick={() => setDel(q)}>
                  <Icon name="trash" className="h-4 w-4" /> Delete
                </button>
              </div>
            </div>
          ))}
          {data.pages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                Previous
              </button>
              <span className="text-sm text-slate-500">
                Page {data.page} of {data.pages}
              </span>
              <button className="btn btn-ghost btn-sm" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>
                Next
              </button>
            </div>
          )}
        </div>
      )}

      {form && (
        <QuestionForm
          courses={courses}
          question={form === 'new' ? null : form}
          defaultCourseId={courseFilter}
          onClose={() => setForm(null)}
          onSaved={load}
        />
      )}
      {bulk && <BulkUpload courses={courses} defaultCourseId={courseFilter} onClose={() => setBulk(false)} onDone={load} />}
      {del && (
        <ConfirmModal title="Delete this question?" confirmText="Delete" danger busy={busy} onConfirm={remove} onClose={() => setDel(null)}>
          Students will no longer see it. Their past marks stay.
        </ConfirmModal>
      )}
    </div>
  );
}
