import { useCallback, useEffect, useState } from 'react';
import api, { errMsg } from '../../api.js';
import { Alert, ConfirmModal, EmptyState, Icon, PageLoader } from '../../components/ui.jsx';
import { formatDate } from '../../utils.js';

export default function AdminUsers() {
  const [data, setData] = useState(null); // { users, totalRegistered, totalWhoTested }
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  // Wait until the admin stops typing before searching
  useEffect(() => {
    const t = setTimeout(() => setQuery(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(() => {
    api
      .get('/admin/users', { params: { search: query } })
      .then((res) => setData(res.data))
      .catch((err) => setError(errMsg(err)));
  }, [query]);
  useEffect(load, [load]);

  const remove = async () => {
    setBusy(true);
    try {
      await api.delete(`/admin/users/${deleting._id}`);
      setDeleting(null);
      load();
    } catch (err) {
      setError(errMsg(err));
      setDeleting(null);
    } finally {
      setBusy(false);
    }
  };

  const users = data?.users;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Students who took a test {users && <span className="text-slate-400">({users.length})</span>}
          </h1>
          {data && (
            <p className="mt-1 text-sm text-slate-500">
              {data.totalWhoTested} of {data.totalRegistered} registered student{data.totalRegistered === 1 ? '' : 's'} have submitted at
              least one test.
            </p>
          )}
        </div>
        <div className="relative sm:w-80">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <input
            className="input pl-10"
            placeholder="Search name, matric no or email"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>
      <Alert onClose={() => setError('')}>{error}</Alert>

      {!users ? (
        <PageLoader />
      ) : users.length === 0 ? (
        query ? (
          <EmptyState icon="search" title="No matching student">
            No student who has taken a test matches "{query}".
          </EmptyState>
        ) : (
          <EmptyState icon="users" title="No test results yet">
            Students appear here after they submit their first test.
          </EmptyState>
        )
      ) : (
        <>
          {/* Phones: cards */}
          <div className="space-y-3 md:hidden">
            {users.map((u) => (
              <div key={u._id} className="card">
                <div className="font-bold text-slate-900">{u.fullName}</div>
                <div className="text-sm font-semibold text-brand-800">{u.matricNo}</div>
                <div className="break-all text-sm text-slate-500">{u.email}</div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-slate-50 py-2">
                    <div className="font-extrabold text-slate-900">{u.testsTaken}</div>
                    <div className="text-xs text-slate-500">Tests</div>
                  </div>
                  <div className="rounded-lg bg-slate-50 py-2">
                    <div className="font-extrabold text-slate-900">{u.averageScore}%</div>
                    <div className="text-xs text-slate-500">Average</div>
                  </div>
                  <div className="rounded-lg bg-slate-50 py-2">
                    <div className="font-extrabold text-slate-900">{u.bestScore}%</div>
                    <div className="text-xs text-slate-500">Best</div>
                  </div>
                </div>
                <div className="mt-2 text-xs text-slate-400">Last test {formatDate(u.lastTestAt)}</div>
                <button className="btn btn-sm mt-3 w-full bg-red-50 text-red-700 hover:bg-red-100" onClick={() => setDeleting(u)}>
                  <Icon name="trash" className="h-4 w-4" /> Delete
                </button>
              </div>
            ))}
          </div>

          {/* Larger screens: table */}
          <div className="card hidden overflow-hidden !p-0 md:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Matric no</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Tests</th>
                  <th className="px-4 py-3">Average</th>
                  <th className="px-4 py-3">Best</th>
                  <th className="px-4 py-3">Last test</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u._id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-slate-900">{u.fullName}</td>
                    <td className="px-4 py-3 font-semibold text-brand-800">{u.matricNo}</td>
                    <td className="px-4 py-3 text-slate-600">{u.email}</td>
                    <td className="px-4 py-3">{u.testsTaken}</td>
                    <td className="px-4 py-3 font-semibold">{u.averageScore}%</td>
                    <td className="px-4 py-3">{u.bestScore}%</td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-500">{formatDate(u.lastTestAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <button className="btn btn-sm bg-red-50 text-red-700 hover:bg-red-100" onClick={() => setDeleting(u)}>
                        <Icon name="trash" className="h-4 w-4" /> Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {deleting && (
        <ConfirmModal title="Delete student?" danger confirmText="Delete" busy={busy} onConfirm={remove} onClose={() => setDeleting(null)}>
          <p>
            Delete <b>{deleting.fullName}</b> ({deleting.matricNo})? Their account and all their test results will be removed. This cannot be undone.
          </p>
        </ConfirmModal>
      )}
    </div>
  );
}
