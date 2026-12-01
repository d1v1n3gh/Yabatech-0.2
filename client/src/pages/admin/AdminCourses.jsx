import { useCallback, useEffect, useState } from 'react';
import api, { errMsg } from '../../api.js';
import { Alert, ConfirmModal, EmptyState, Icon, Modal, PageLoader } from '../../components/ui.jsx';
import { LEVELS, SEMESTERS } from '../../utils.js';

const EMPTY = { courseCode: '', courseTitle: '', level: 'ND1', semester: 'First' };

function CourseForm({ course, onClose, onSaved }) {
  const [form, setForm] = useState(course ? { ...course } : EMPTY);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const body = {
        courseCode: form.courseCode,
        courseTitle: form.courseTitle,
        level: form.level,
        semester: form.semester,
      };
      if (course) await api.put(`/courses/${course._id}`, body);
      else await api.post('/courses', body);
      onSaved();
    } catch (err) {
      setError(errMsg(err));
      setBusy(false);
    }
  };

  return (
    <Modal title={course ? 'Edit course' : 'Add course'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Alert>{error}</Alert>
        <div>
          <label className="label">Course code</label>
          <input className="input uppercase" placeholder="e.g. COM 112" value={form.courseCode} onChange={set('courseCode')} required />
        </div>
        <div>
          <label className="label">Course title</label>
          <input className="input" placeholder="e.g. Introduction to Computer Programming" value={form.courseTitle} onChange={set('courseTitle')} required />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Level</label>
            <select className="input" value={form.level} onChange={set('level')}>
              {LEVELS.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Semester</label>
            <select className="input" value={form.semester} onChange={set('semester')}>
              {SEMESTERS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>
        <button className="btn btn-primary w-full" disabled={busy}>
          {busy ? 'Saving...' : course ? 'Save changes' : 'Add course'}
        </button>
      </form>
    </Modal>
  );
}

export default function AdminCourses() {
  const [courses, setCourses] = useState(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null); // null | 'new' | course
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api
      .get('/courses')
      .then((res) => setCourses(res.data.courses))
      .catch((err) => setError(errMsg(err)));
  }, []);
  useEffect(load, [load]);

  const remove = async () => {
    setBusy(true);
    try {
      await api.delete(`/courses/${deleting._id}`);
      setDeleting(null);
      load();
    } catch (err) {
      setError(errMsg(err));
      setDeleting(null);
    } finally {
      setBusy(false);
    }
  };

  if (!courses && !error) return <PageLoader />;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold text-slate-900">Courses</h1>
        <button className="btn btn-primary" onClick={() => setEditing('new')}>
          <Icon name="plus" className="h-5 w-5" /> Add course
        </button>
      </div>
      <Alert onClose={() => setError('')}>{error}</Alert>

      {courses && courses.length === 0 ? (
        <EmptyState icon="book" title="No courses yet">
          Add your first course, then add questions to it.
        </EmptyState>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {courses?.map((c) => (
            <div key={c._id} className="card flex flex-col">
              <div className="flex items-start justify-between gap-2">
                <div className="text-lg font-extrabold text-brand-800">{c.courseCode}</div>
                <span className="badge bg-brand-50 text-brand-700">{c.level}</span>
              </div>
              <div className="mt-1 flex-1 text-sm text-slate-600">{c.courseTitle}</div>
              <div className="mt-2 text-xs text-slate-500">
                {c.semester} semester · {c.questionCount} questions
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button className="btn btn-ghost btn-sm" onClick={() => setEditing(c)}>
                  <Icon name="pencil" className="h-4 w-4" /> Edit
                </button>
                <button className="btn btn-sm bg-red-50 text-red-700 hover:bg-red-100" onClick={() => setDeleting(c)}>
                  <Icon name="trash" className="h-4 w-4" /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <CourseForm
          course={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load();
          }}
        />
      )}

      {deleting && (
        <ConfirmModal title="Delete course?" danger confirmText="Delete" busy={busy} onConfirm={remove} onClose={() => setDeleting(null)}>
          <p>
            Delete <b>{deleting.courseCode}</b>? This also deletes its <b>{deleting.questionCount}</b> question
            {deleting.questionCount === 1 ? '' : 's'}. Students' past results are kept.
          </p>
        </ConfirmModal>
      )}
    </div>
  );
}
