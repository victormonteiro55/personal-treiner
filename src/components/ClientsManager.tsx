import React, { useState } from 'react';
import { MessageSquare, Plus, Search, Trash2, UserCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { UserDirectoryEntry } from '../types/fitness';

export const ClientsManager: React.FC = () => {
  const {
    t,
    clients,
    workouts,
    workoutLogs,
    createClient,
    removeClient,
    lookupUser,
    openChatWithUser,
  } = useApp();

  const [name, setName] = useState('');
  const [goal, setGoal] = useState('');
  const [notes, setNotes] = useState('');
  const [targetSessions, setTargetSessions] = useState(3);
  const [linkedUser, setLinkedUser] = useState<UserDirectoryEntry | null>(null);
  const [lookupTerm, setLookupTerm] = useState('');
  const [lookupMsg, setLookupMsg] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupMsg(null);
    if (!lookupTerm.trim()) return;
    const found = await lookupUser(lookupTerm);
    if (!found) {
      setLinkedUser(null);
      setLookupMsg(t.messages.userNotFound);
      return;
    }
    setLinkedUser(found);
    setName(found.displayName);
    if (found.specialtyOrGoal && !goal) {
      setGoal(found.specialtyOrGoal);
    }
  };

  const handleAddClient = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (name.trim().length < 2) {
      setFormError('Bitte geben Sie einen Namen (mind. 2 Zeichen) ein.');
      return;
    }
    if (goal.trim().length < 2) {
      setFormError('Bitte geben Sie ein Trainingsziel ein.');
      return;
    }

    setSaving(true);
    try {
      await createClient({
        name: name.trim(),
        goal: goal.trim(),
        notes: notes.trim() || undefined,
        targetSessionsPerWeek: targetSessions,
        athleteUid: linkedUser?.uid,
      });
      setName('');
      setGoal('');
      setNotes('');
      setLookupTerm('');
      setLinkedUser(null);
      setTargetSessions(3);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Fehler beim Speichern.');
    } finally {
      setSaving(false);
    }
  };

  const selectedClient = clients.find((c) => c.id === selectedClientId) ?? null;
  const selectedLogs = selectedClient?.athleteUid
    ? workoutLogs.filter((l) => l.athleteId === selectedClient.athleteUid)
    : [];
  const selectedWorkouts = selectedClient?.athleteUid
    ? workouts.filter((w) => w.athleteId === selectedClient.athleteUid)
    : [];

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">
          {t.trainer.rosterTitle}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Athleten anlegen, registrierte Nutzer verknüpfen und Trainingsfortschritte auswerten.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Add / Link Athlete Form */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5 h-fit">
          <h3 className="text-base font-semibold text-slate-900">{t.trainer.addClient}</h3>

          <form onSubmit={handleLookup} className="space-y-2">
            <label htmlFor="lookup-athlete" className="block text-xs font-medium text-slate-700">
              {t.trainer.linkExistingUser}
            </label>
            <div className="flex gap-2">
              <input
                id="lookup-athlete"
                type="text"
                value={lookupTerm}
                onChange={(e) => setLookupTerm(e.target.value)}
                placeholder="lena.meyer oder E-Mail"
                className="flex-1 min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
              <button
                type="submit"
                className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Search className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.common.search}</span>
              </button>
            </div>
            {linkedUser && (
              <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    Verknüpft: <strong>{linkedUser.displayName}</strong> (@{linkedUser.username})
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setLinkedUser(null)}
                  className="text-emerald-800 underline"
                >
                  Lösen
                </button>
              </div>
            )}
            {lookupMsg && <p className="text-xs text-amber-700">{lookupMsg}</p>}
          </form>

          <form onSubmit={handleAddClient} noValidate className="space-y-3.5 pt-2 border-t border-slate-100">
            <div>
              <label htmlFor="client-name" className="block text-xs font-medium text-slate-700 mb-1">
                Name des Athleten
              </label>
              <input
                id="client-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Max Mustermann"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>

            <div>
              <label htmlFor="client-goal" className="block text-xs font-medium text-slate-700 mb-1">
                Trainingsziel
              </label>
              <input
                id="client-goal"
                type="text"
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="Hypertrophie & Rückengesundheit"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>

            <div>
              <label htmlFor="client-freq" className="block text-xs font-medium text-slate-700 mb-1">
                Ziel-Einheiten pro Woche
              </label>
              <input
                id="client-freq"
                type="number"
                min={1}
                max={14}
                value={targetSessions}
                onChange={(e) => setTargetSessions(Number(e.target.value) || 3)}
                className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>

            <div>
              <label htmlFor="client-notes" className="block text-xs font-medium text-slate-700 mb-1">
                Anamnese / Hinweise (optional)
              </label>
              <textarea
                id="client-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="z. B. Kniebelastung behutsam steigern"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>

            {formError && (
              <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 p-2.5 rounded-lg">
                {formError}
              </p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{t.trainer.addClient}</span>
            </button>
          </form>
        </section>

        {/* Right: Athlete List + Evolution Inspector */}
        <section className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                Betreute Athleten ({clients.length})
              </h3>
            </div>

            {clients.length === 0 ? (
              <p className="p-8 text-sm text-slate-500 text-center">{t.common.noData}</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {clients.map((c) => {
                  const isSelected = selectedClientId === c.id;
                  return (
                    <div
                      key={c.id}
                      className={`p-5 transition-colors ${
                        isSelected ? 'bg-slate-50' : 'hover:bg-slate-50/70'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedClientId(isSelected ? null : c.id)
                            }
                            className="text-left group"
                          >
                            <p className="text-sm font-semibold text-slate-900 group-hover:text-emerald-700">
                              {c.name}
                            </p>
                          </button>
                          <p className="mt-1 text-xs text-slate-500">
                            {c.goal} ·{' '}
                            <span className="font-mono-tabular">
                              {c.targetSessionsPerWeek}×/Woche
                            </span>{' '}
                            · {t.status[c.status]}
                          </p>
                          {c.notes && (
                            <p className="mt-1.5 text-xs text-slate-600">{c.notes}</p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setSelectedClientId(isSelected ? null : c.id)}
                            className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-lg"
                          >
                            {isSelected ? 'Schließen' : 'Entwicklung'}
                          </button>
                          {c.athleteUid && (
                            <button
                              type="button"
                              onClick={() =>
                                openChatWithUser({
                                  uid: c.athleteUid!,
                                  displayName: c.name,
                                  role: 'athlete',
                                })
                              }
                              aria-label={`Nachricht an ${c.name}`}
                              className="p-2 text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg"
                            >
                              <MessageSquare className="w-4 h-4" />
                            </button>
                          )}
                          {confirmDeleteId === c.id ? (
                            <button
                              type="button"
                              onClick={() => {
                                removeClient(c.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2.5 py-1.5 text-xs font-semibold bg-red-600 text-white rounded-lg"
                            >
                              Bestätigen
                            </button>
                          ) : (
                            <button
                              type="button"
                              aria-label={`${c.name} entfernen`}
                              onClick={() => setConfirmDeleteId(c.id)}
                              className="p-2 text-slate-400 hover:text-red-600 rounded-lg"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {selectedClient && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-base font-semibold text-slate-900">
                  Fortschritts-Übersicht: {selectedClient.name}
                </h4>
                <span className="text-xs font-mono-tabular text-slate-500">
                  {selectedWorkouts.length} Pläne · {selectedLogs.length} Protokolle
                </span>
              </div>

              {selectedLogs.length === 0 ? (
                <p className="text-sm text-slate-500">
                  Für diesen Athleten liegen noch keine abgeschlossenen Übungsprotokolle vor.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 font-medium">Datum</th>
                        <th className="py-2 font-medium">Übung</th>
                        <th className="py-2 font-medium text-right">Sätze × Wdh.</th>
                        <th className="py-2 font-medium text-right">Last</th>
                        <th className="py-2 font-medium text-right">Volumen</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedLogs.slice(0, 8).map((log) => (
                        <tr key={log.id}>
                          <td className="py-2.5 font-mono-tabular text-slate-600">
                            {log.loggedDate}
                          </td>
                          <td className="py-2.5 font-medium text-slate-900">
                            {log.exerciseName}
                          </td>
                          <td className="py-2.5 text-right font-mono-tabular text-slate-700">
                            {log.setsCompleted} × {log.repsCompleted}
                          </td>
                          <td className="py-2.5 text-right font-mono-tabular text-slate-700">
                            {log.loadKg} kg
                          </td>
                          <td className="py-2.5 text-right font-mono-tabular font-semibold text-emerald-700">
                            {log.volumeKg.toLocaleString('de-DE')} kg
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
