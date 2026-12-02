import React, { useState } from 'react';
import { MessageSquare, Plus, Search, Trash2, UserCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { AppLanguage, UserDirectoryEntry } from '../types/fitness';
import { getIntlLocale } from '../utils/date';
import { formatFirestoreErrorMessage } from '../utils/firestoreErrors';

const CLIENTS_EXTRA_COPY: Record<
  AppLanguage,
  {
    subtitle: string;
    alreadyLinkedError: string;
    nameRequired: string;
    goalRequired: string;
    saveError: string;
    lookupPlaceholder: string;
    linkedLabel: string;
    unlink: string;
    athleteNameLabel: string;
    goalLabel: string;
    freqLabel: string;
    notesLabel: string;
    notesPlaceholder: string;
    managedTitle: string;
    perWeek: string;
    closeBtn: string;
    evolutionBtn: string;
    messageAria: string;
    confirmDelete: string;
    removeAria: string;
    progressOverview: string;
    plansLabel: string;
    logsLabel: string;
    noLogs: string;
    colDate: string;
    colExercise: string;
    colSetsReps: string;
    colLoad: string;
    colVolume: string;
  }
> = {
  de: {
    subtitle: 'Athleten anlegen, registrierte Nutzer verknüpfen und Trainingsfortschritte auswerten.',
    alreadyLinkedError: 'Dieser Athlet ist bereits mit einem anderen Personal Trainer verknüpft.',
    nameRequired: 'Bitte geben Sie einen Namen (mind. 2 Zeichen) ein.',
    goalRequired: 'Bitte geben Sie ein Trainingsziel ein.',
    saveError: 'Fehler beim Speichern.',
    lookupPlaceholder: 'lena.meyer oder E-Mail',
    linkedLabel: 'Verknüpft:',
    unlink: 'Lösen',
    athleteNameLabel: 'Name des Athleten',
    goalLabel: 'Trainingsziel',
    freqLabel: 'Ziel-Einheiten pro Woche',
    notesLabel: 'Anamnese / Hinweise (optional)',
    notesPlaceholder: 'z. B. Kniebelastung behutsam steigern',
    managedTitle: 'Betreute Athleten',
    perWeek: '×/Woche',
    closeBtn: 'Schließen',
    evolutionBtn: 'Entwicklung',
    messageAria: 'Nachricht an',
    confirmDelete: 'Bestätigen',
    removeAria: 'entfernen',
    progressOverview: 'Fortschritts-Übersicht:',
    plansLabel: 'Pläne',
    logsLabel: 'Protokolle',
    noLogs: 'Für diesen Athleten liegen noch keine abgeschlossenen Übungsprotokolle vor.',
    colDate: 'Datum',
    colExercise: 'Übung',
    colSetsReps: 'Sätze × Wdh.',
    colLoad: 'Last',
    colVolume: 'Volumen',
  },
  en: {
    subtitle: 'Create athlete profiles, link registered users, and inspect training progression.',
    alreadyLinkedError: 'This athlete is already linked to another personal trainer.',
    nameRequired: 'Please enter a name (at least 2 characters).',
    goalRequired: 'Please enter a training goal.',
    saveError: 'Error saving athlete.',
    lookupPlaceholder: 'lena.meyer or email',
    linkedLabel: 'Linked:',
    unlink: 'Unlink',
    athleteNameLabel: 'Athlete Name',
    goalLabel: 'Training Goal',
    freqLabel: 'Target Sessions per Week',
    notesLabel: 'Notes / Intake (optional)',
    notesPlaceholder: 'e.g. progress knee loading gradually',
    managedTitle: 'Managed Athletes',
    perWeek: '×/week',
    closeBtn: 'Close',
    evolutionBtn: 'Progress',
    messageAria: 'Message',
    confirmDelete: 'Confirm',
    removeAria: 'remove',
    progressOverview: 'Progress Overview:',
    plansLabel: 'Plans',
    logsLabel: 'Logs',
    noLogs: 'No completed exercise logs recorded for this athlete yet.',
    colDate: 'Date',
    colExercise: 'Exercise',
    colSetsReps: 'Sets × Reps',
    colLoad: 'Load',
    colVolume: 'Volume',
  },
  pt: {
    subtitle: 'Cadastre alunos, vincule usuários registrados e acompanhe a evolução dos treinos.',
    alreadyLinkedError: 'Este aluno já está vinculado a outro personal trainer.',
    nameRequired: 'Informe um nome (mínimo de 2 caracteres).',
    goalRequired: 'Informe um objetivo de treino.',
    saveError: 'Erro ao salvar.',
    lookupPlaceholder: 'lena.meyer ou e-mail',
    linkedLabel: 'Vinculado:',
    unlink: 'Desvincular',
    athleteNameLabel: 'Nome do Aluno',
    goalLabel: 'Objetivo de Treino',
    freqLabel: 'Sessões-Alvo por Semana',
    notesLabel: 'Anamnese / Observações (opcional)',
    notesPlaceholder: 'ex.: evoluir carga de joelho gradualmente',
    managedTitle: 'Alunos Acompanhados',
    perWeek: '×/sem',
    closeBtn: 'Fechar',
    evolutionBtn: 'Evolução',
    messageAria: 'Mensagem para',
    confirmDelete: 'Confirmar',
    removeAria: 'remover',
    progressOverview: 'Resumo de Progresso:',
    plansLabel: 'Treinos',
    logsLabel: 'Registros',
    noLogs: 'Ainda não há registros de exercícios concluídos para este aluno.',
    colDate: 'Data',
    colExercise: 'Exercício',
    colSetsReps: 'Séries × Reps',
    colLoad: 'Carga',
    colVolume: 'Volume',
  },
};

export const ClientsManager: React.FC = () => {
  const {
    profile,
    language,
    t,
    clients,
    workouts,
    workoutLogs,
    createClient,
    removeClient,
    lookupUser,
    openChatWithUser,
  } = useApp();

  const copy = CLIENTS_EXTRA_COPY[language];
  const locale = getIntlLocale(language);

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
    if (!found || found.role !== 'athlete') {
      setLinkedUser(null);
      setLookupMsg(t.messages.userNotFound);
      return;
    }
    if (found.trainerId && profile && found.trainerId !== profile.uid) {
      setLinkedUser(null);
      setLookupMsg(copy.alreadyLinkedError);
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
      setFormError(copy.nameRequired);
      return;
    }
    if (goal.trim().length < 2) {
      setFormError(copy.goalRequired);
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
      setFormError(formatFirestoreErrorMessage(err, language, copy.saveError));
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
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
          {t.trainer.rosterTitle}
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{copy.subtitle}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Add / Link Athlete Form */}
        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5 h-fit">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{t.trainer.addClient}</h3>

          <form onSubmit={handleLookup} noValidate className="space-y-2">
            <label htmlFor="lookup-athlete" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              {t.trainer.linkExistingUser}
            </label>
            <div className="flex gap-2">
              <input
                id="lookup-athlete"
                type="text"
                value={lookupTerm}
                onChange={(e) => setLookupTerm(e.target.value)}
                placeholder={copy.lookupPlaceholder}
                className="flex-1 min-w-0 px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
              <button
                type="submit"
                className="px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-medium rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Search className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.common.search}</span>
              </button>
            </div>
            {linkedUser && (
              <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {copy.linkedLabel} <strong>{linkedUser.displayName}</strong> (@{linkedUser.username})
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setLinkedUser(null)}
                  className="text-emerald-800 dark:text-emerald-300 underline"
                >
                  {copy.unlink}
                </button>
              </div>
            )}
            {lookupMsg && <p className="text-xs text-amber-700 dark:text-amber-400">{lookupMsg}</p>}
          </form>

          <form onSubmit={handleAddClient} noValidate className="space-y-3.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
              <label htmlFor="client-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {copy.athleteNameLabel}
              </label>
              <input
                id="client-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Max Mustermann"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>

            <div>
              <label htmlFor="client-goal" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {copy.goalLabel}
              </label>
              <input
                id="client-goal"
                type="text"
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="Hypertrophie & Rückengesundheit"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>

            <div>
              <label htmlFor="client-freq" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {copy.freqLabel}
              </label>
              <input
                id="client-freq"
                type="number"
                min={1}
                max={14}
                value={targetSessions}
                onChange={(e) => setTargetSessions(Number(e.target.value) || 3)}
                className="w-full px-3 py-2 text-sm font-mono-tabular bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>

            <div>
              <label htmlFor="client-notes" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                {copy.notesLabel}
              </label>
              <textarea
                id="client-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={copy.notesPlaceholder}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>

            {formError && (
              <p role="alert" className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 p-2.5 rounded-lg">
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
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {copy.managedTitle} ({clients.length})
              </h3>
            </div>

            {clients.length === 0 ? (
              <p className="p-8 text-sm text-slate-500 dark:text-slate-400 text-center">{t.common.noData}</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {clients.map((c) => {
                  const isSelected = selectedClientId === c.id;
                  return (
                    <div
                      key={c.id}
                      className={`p-5 transition-colors ${
                        isSelected
                          ? 'bg-slate-50 dark:bg-slate-800/70'
                          : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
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
                            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-emerald-700 dark:group-hover:text-emerald-400">
                              {c.name}
                            </p>
                          </button>
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            {c.goal} ·{' '}
                            <span className="font-mono-tabular">
                              {c.targetSessionsPerWeek}{copy.perWeek}
                            </span>{' '}
                            · {t.status[c.status]}
                          </p>
                          {c.notes && (
                            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">{c.notes}</p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setSelectedClientId(isSelected ? null : c.id)}
                            className="px-3 py-1.5 text-xs font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg"
                          >
                            {isSelected ? copy.closeBtn : copy.evolutionBtn}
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
                              aria-label={`${copy.messageAria} ${c.name}`}
                              className="p-2 text-slate-600 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 rounded-lg"
                            >
                              <MessageSquare className="w-4 h-4" />
                            </button>
                          )}
                          {confirmDeleteId === c.id ? (
                            <button
                              type="button"
                              onClick={() => {
                                removeClient(c.id);
                                if (selectedClientId === c.id) {
                                  setSelectedClientId(null);
                                }
                                setConfirmDeleteId(null);
                              }}
                              className="px-2.5 py-1.5 text-xs font-semibold bg-red-600 text-white rounded-lg"
                            >
                              {copy.confirmDelete}
                            </button>
                          ) : (
                            <button
                              type="button"
                              aria-label={`${c.name} ${copy.removeAria}`}
                              onClick={() => setConfirmDeleteId(c.id)}
                              className="p-2 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded-lg"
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
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {copy.progressOverview} {selectedClient.name}
                </h4>
                <span className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                  {selectedWorkouts.length} {copy.plansLabel} · {selectedLogs.length} {copy.logsLabel}
                </span>
              </div>

              {selectedLogs.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">{copy.noLogs}</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                        <th className="py-2 font-medium">{copy.colDate}</th>
                        <th className="py-2 font-medium">{copy.colExercise}</th>
                        <th className="py-2 font-medium text-right">{copy.colSetsReps}</th>
                        <th className="py-2 font-medium text-right">{copy.colLoad}</th>
                        <th className="py-2 font-medium text-right">{copy.colVolume}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {selectedLogs.slice(0, 8).map((log) => (
                        <tr key={log.id}>
                          <td className="py-2.5 font-mono-tabular text-slate-600 dark:text-slate-300">
                            {log.loggedDate}
                          </td>
                          <td className="py-2.5 font-medium text-slate-900 dark:text-slate-100">
                            {log.exerciseName}
                          </td>
                          <td className="py-2.5 text-right font-mono-tabular text-slate-700 dark:text-slate-300">
                            {log.setsCompleted} × {log.repsCompleted}
                          </td>
                          <td className="py-2.5 text-right font-mono-tabular text-slate-700 dark:text-slate-300">
                            {log.loadKg} kg
                          </td>
                          <td className="py-2.5 text-right font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400">
                            {log.volumeKg.toLocaleString(locale)} kg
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
