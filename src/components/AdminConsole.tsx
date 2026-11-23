import React, { useState } from 'react';
import { Ban, CheckCircle, Search, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { UserRole } from '../types/fitness';
import { computePlatformStats } from '../utils/analytics';

export const AdminConsole: React.FC = () => {
  const {
    profile,
    t,
    allUsers,
    workouts,
    workoutLogs,
    adminEditUser,
    adminDeleteUser,
  } = useApp();

  const [queryText, setQueryText] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [confirmDeleteUid, setConfirmDeleteUid] = useState<string | null>(null);
  const [editingUid, setEditingUid] = useState<string | null>(null);
  const [editName, setEditName] = useState('');

  if (!profile) return null;

  const stats = computePlatformStats(allUsers, workouts, workoutLogs);

  const filteredUsers = allUsers.filter((u) => {
    const matchesRole = roleFilter === 'all' || u.role === roleFilter;
    const q = queryText.trim().toLowerCase();
    const matchesQuery =
      !q ||
      u.displayName.toLowerCase().includes(q) ||
      u.username.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q);
    return matchesRole && matchesQuery;
  });

  const handleSaveName = async (uid: string) => {
    if (editName.trim().length < 2) return;
    await adminEditUser(uid, { displayName: editName.trim() });
    setEditingUid(null);
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">
          {t.admin.title}
        </h2>
        <p className="mt-1 text-sm text-slate-500">{t.admin.subtitle}</p>
      </div>

      {/* Platform Telemetry Strip */}
      <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">{t.admin.totalUsers}</p>
          <p className="mt-1.5 text-xl font-bold font-mono-tabular text-slate-900">
            {stats.totalUsers}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">{t.admin.trainers}</p>
          <p className="mt-1.5 text-xl font-bold font-mono-tabular text-slate-900">
            {stats.trainersCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">{t.admin.athletes}</p>
          <p className="mt-1.5 text-xl font-bold font-mono-tabular text-slate-900">
            {stats.athletesCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">{t.admin.workoutsTotal}</p>
          <p className="mt-1.5 text-xl font-bold font-mono-tabular text-slate-900">
            {stats.totalWorkouts}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">{t.admin.logsTotal}</p>
          <p className="mt-1.5 text-xl font-bold font-mono-tabular text-emerald-700">
            {stats.totalLogs}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">{t.admin.blockedUsers}</p>
          <p className="mt-1.5 text-xl font-bold font-mono-tabular text-red-700">
            {stats.blockedCount}
          </p>
        </div>
      </section>

      {/* Users Governance Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <h3 className="text-base font-semibold text-slate-900">
            {t.admin.usersTable} ({filteredUsers.length})
          </h3>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="text"
                aria-label={t.common.search}
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder="Name, @user oder E-Mail…"
                className="pl-9 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['all', 'trainer', 'athlete', 'admin'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRoleFilter(r)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                    roleFilter === r ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  {r === 'all' ? 'Alle' : t.roles[r]}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/60 text-slate-500">
                <th className="py-3 px-4 font-medium">Benutzer</th>
                <th className="py-3 px-4 font-medium">E-Mail</th>
                <th className="py-3 px-4 font-medium">Rolle</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Aktionen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredUsers.map((u) => {
                const isSelf = u.uid === profile.uid;
                const isBlocked = u.status === 'blocked';
                return (
                  <tr key={u.uid} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      {editingUid === u.uid ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="px-2 py-1 text-xs border border-slate-300 rounded"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveName(u.uid)}
                            className="px-2 py-1 bg-emerald-600 text-white rounded text-[11px]"
                          >
                            OK
                          </button>
                        </div>
                      ) : (
                        <div>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingUid(u.uid);
                              setEditName(u.displayName);
                            }}
                            className="font-semibold text-slate-900 hover:text-emerald-700 text-left"
                          >
                            {u.displayName}
                          </button>
                          <p className="text-slate-500">@{u.username}</p>
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-slate-600">{u.email}</td>
                    <td className="py-3 px-4">
                      <select
                        aria-label={`Rolle für ${u.displayName}`}
                        value={u.role}
                        disabled={isSelf}
                        onChange={(e) =>
                          adminEditUser(u.uid, { role: e.target.value as UserRole })
                        }
                        className="px-2 py-1 text-xs border border-slate-200 rounded bg-white disabled:bg-slate-100"
                      >
                        <option value="trainer">{t.roles.trainer}</option>
                        <option value="athlete">{t.roles.athlete}</option>
                        <option value="admin">{t.roles.admin}</option>
                      </select>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`font-semibold ${
                          isBlocked ? 'text-red-700' : 'text-emerald-700'
                        }`}
                      >
                        {t.status[u.status]}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() =>
                            adminEditUser(u.uid, {
                              status: isBlocked ? 'active' : 'blocked',
                            })
                          }
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 disabled:opacity-40 ${
                            isBlocked
                              ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                              : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                          }`}
                        >
                          {isBlocked ? (
                            <>
                              <CheckCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{t.admin.unblock}</span>
                            </>
                          ) : (
                            <>
                              <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{t.admin.block}</span>
                            </>
                          )}
                        </button>

                        {confirmDeleteUid === u.uid ? (
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => {
                              adminDeleteUser(u.uid);
                              setConfirmDeleteUid(null);
                            }}
                            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-red-600 text-white"
                          >
                            Bestätigen
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isSelf}
                            aria-label={`${u.displayName} löschen`}
                            onClick={() => setConfirmDeleteUid(u.uid)}
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg disabled:opacity-40"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
