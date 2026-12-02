import React, { useState } from 'react';
import { Ban, CheckCircle, Search, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { AppLanguage, UserRole } from '../types/fitness';
import { computePlatformStats } from '../utils/analytics';
import { formatFirestoreErrorMessage } from '../utils/firestoreErrors';

const ADMIN_EXTRA_COPY: Record<
  AppLanguage,
  {
    searchPlaceholder: string;
    allRoles: string;
    colUser: string;
    colEmail: string;
    colRole: string;
    colStatus: string;
    colActions: string;
    roleFor: string;
    confirmDelete: string;
    deleteVerb: string;
    saveError: string;
  }
> = {
  de: {
    searchPlaceholder: 'Name, @user oder E-Mail…',
    allRoles: 'Alle',
    colUser: 'Benutzer',
    colEmail: 'E-Mail',
    colRole: 'Rolle',
    colStatus: 'Status',
    colActions: 'Aktionen',
    roleFor: 'Rolle für',
    confirmDelete: 'Bestätigen',
    deleteVerb: 'löschen',
    saveError: 'Aktion konnte nicht ausgeführt werden.',
  },
  en: {
    searchPlaceholder: 'Name, @user or email…',
    allRoles: 'All',
    colUser: 'User',
    colEmail: 'Email',
    colRole: 'Role',
    colStatus: 'Status',
    colActions: 'Actions',
    roleFor: 'Role for',
    confirmDelete: 'Confirm',
    deleteVerb: 'delete',
    saveError: 'Action could not be completed.',
  },
  pt: {
    searchPlaceholder: 'Nome, @usuário ou e-mail…',
    allRoles: 'Todos',
    colUser: 'Usuário',
    colEmail: 'E-mail',
    colRole: 'Função',
    colStatus: 'Status',
    colActions: 'Ações',
    roleFor: 'Função para',
    confirmDelete: 'Confirmar',
    deleteVerb: 'excluir',
    saveError: 'Não foi possível concluir a ação.',
  },
};

export const AdminConsole: React.FC = () => {
  const {
    profile,
    language,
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
  const [adminError, setAdminError] = useState<string | null>(null);

  if (!profile) return null;

  const copy = ADMIN_EXTRA_COPY[language];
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
    setAdminError(null);
    try {
      await adminEditUser(uid, { displayName: editName.trim() });
      setEditingUid(null);
    } catch (err: unknown) {
      setAdminError(formatFirestoreErrorMessage(err, language, copy.saveError));
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
          {t.admin.title}
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{t.admin.subtitle}</p>
      </div>

      {/* Platform Telemetry Strip */}
      <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.admin.totalUsers}</p>
          <p className="mt-1.5 text-xl font-bold font-mono-tabular text-slate-900 dark:text-slate-100">
            {stats.totalUsers}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.admin.trainers}</p>
          <p className="mt-1.5 text-xl font-bold font-mono-tabular text-slate-900 dark:text-slate-100">
            {stats.trainersCount}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.admin.athletes}</p>
          <p className="mt-1.5 text-xl font-bold font-mono-tabular text-slate-900 dark:text-slate-100">
            {stats.athletesCount}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.admin.workoutsTotal}</p>
          <p className="mt-1.5 text-xl font-bold font-mono-tabular text-slate-900 dark:text-slate-100">
            {stats.totalWorkouts}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.admin.logsTotal}</p>
          <p className="mt-1.5 text-xl font-bold font-mono-tabular text-emerald-700 dark:text-emerald-400">
            {stats.totalLogs}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.admin.blockedUsers}</p>
          <p className="mt-1.5 text-xl font-bold font-mono-tabular text-red-700 dark:text-red-400">
            {stats.blockedCount}
          </p>
        </div>
      </section>

      {adminError && (
        <div
          role="alert"
          className="px-4 py-2.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-lg text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-3"
        >
          <span>{adminError}</span>
          <button
            type="button"
            onClick={() => setAdminError(null)}
            aria-label={t.common.close}
            className="text-red-600 dark:text-red-400 hover:text-red-900 dark:hover:text-red-200"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Users Governance Table */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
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
                placeholder={copy.searchPlaceholder}
                className="pl-9 pr-3 py-1.5 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              {(['all', 'trainer', 'athlete', 'admin'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRoleFilter(r)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                    roleFilter === r
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {r === 'all' ? copy.allRoles : t.roles[r]}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-medium">{copy.colUser}</th>
                <th className="py-3 px-4 font-medium">{copy.colEmail}</th>
                <th className="py-3 px-4 font-medium">{copy.colRole}</th>
                <th className="py-3 px-4 font-medium">{copy.colStatus}</th>
                <th className="py-3 px-4 font-medium text-right">{copy.colActions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredUsers.map((u) => {
                const isSelf = u.uid === profile.uid;
                const isBlocked = u.status === 'blocked';
                return (
                  <tr key={u.uid} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                    <td className="py-3 px-4">
                      {editingUid === u.uid ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            aria-label={t.common.edit}
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                void handleSaveName(u.uid);
                              } else if (e.key === 'Escape') {
                                setEditingUid(null);
                              }
                            }}
                            className="px-2 py-1 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveName(u.uid)}
                            className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[11px] font-medium"
                          >
                            OK
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingUid(null)}
                            aria-label={t.common.cancel}
                            className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded"
                          >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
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
                            className="font-semibold text-slate-900 dark:text-slate-100 hover:text-emerald-700 dark:hover:text-emerald-400 text-left"
                          >
                            {u.displayName}
                          </button>
                          <p className="text-slate-500 dark:text-slate-400">@{u.username}</p>
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono-tabular text-slate-600 dark:text-slate-300">{u.email}</td>
                    <td className="py-3 px-4">
                      <select
                        aria-label={`${copy.roleFor} ${u.displayName}`}
                        value={u.role}
                        disabled={isSelf}
                        onChange={(e) =>
                          adminEditUser(u.uid, { role: e.target.value as UserRole }).catch((err: unknown) =>
                            setAdminError(err instanceof Error ? err.message : copy.saveError)
                          )
                        }
                        className="px-2 py-1 text-xs border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:bg-slate-100 dark:disabled:bg-slate-800"
                      >
                        <option value="trainer">{t.roles.trainer}</option>
                        <option value="athlete">{t.roles.athlete}</option>
                        <option value="admin">{t.roles.admin}</option>
                      </select>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`font-semibold ${
                          isBlocked ? 'text-red-700 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'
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
                            }).catch((err: unknown) =>
                              setAdminError(err instanceof Error ? err.message : copy.saveError)
                            )
                          }
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 disabled:opacity-40 ${
                            isBlocked
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60'
                              : 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/60'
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
                              adminDeleteUser(u.uid).catch((err: unknown) =>
                                setAdminError(err instanceof Error ? err.message : copy.saveError)
                              );
                              setConfirmDeleteUid(null);
                            }}
                            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-red-600 text-white"
                          >
                            {copy.confirmDelete}
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isSelf}
                            aria-label={`${u.displayName} ${copy.deleteVerb}`}
                            onClick={() => setConfirmDeleteUid(u.uid)}
                            className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded-lg disabled:opacity-40"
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
