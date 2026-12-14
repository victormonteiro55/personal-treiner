import type { AppLanguage } from '../types/fitness';

export interface TranslationBundle {
  brand: string;
  tagline: string;
  nav: {
    overview: string;
    workouts: string;
    templates: string;
    library: string;
    nutrition: string;
    calendar: string;
    clients: string;
    messages: string;
    admin: string;
    profile: string;
    logout: string;
  };
  auth: {
    loginTitle: string;
    registerTitle: string;
    resetTitle: string;
    email: string;
    password: string;
    displayName: string;
    username: string;
    roleLabel: string;
    roleTrainer: string;
    roleAthlete: string;
    specialtyLabel: string;
    goalLabel: string;
    loginAction: string;
    registerAction: string;
    resetAction: string;
    googleAction: string;
    signingInStatus: string;
    forgotLink: string;
    backToLogin: string;
    switchToRegister: string;
    switchToLogin: string;
    noInviteHint: string;
    resetSent: string;
    previewCta: string;
    previewTrainer: string;
    previewAthlete: string;
    previewAdmin: string;
    heroHeadline: string;
    heroSub: string;
  };
  roles: {
    trainer: string;
    athlete: string;
    admin: string;
  };
  status: {
    active: string;
    blocked: string;
    paused: string;
    planned: string;
    in_progress: string;
    completed: string;
  };
  common: {
    save: string;
    cancel: string;
    delete: string;
    edit: string;
    create: string;
    search: string;
    loading: string;
    noData: string;
    close: string;
    confirmDelete: string;
    language: string;
    previewBanner: string;
    exitPreview: string;
    theme: {
      label: string;
      light: string;
      dark: string;
      switchToDark: string;
      switchToLight: string;
      appearanceTitle: string;
      appearanceDesc: string;
    };
  };
  trainer: {
    welcome: string;
    activeAthletes: string;
    plannedWorkouts: string;
    completionRate: string;
    weeklyVolume: string;
    volumeChartTitle: string;
    rosterTitle: string;
    addClient: string;
    linkExistingUser: string;
    activityTitle: string;
    createWorkout: string;
    editWorkout: string;
    workoutTitle: string;
    muscleGroup: string;
    scheduledDate: string;
    selectAthlete: string;
    description: string;
    exercises: string;
    addExercise: string;
    exerciseName: string;
    sets: string;
    reps: string;
    loadKg: string;
    restSec: string;
    notes: string;
    saveTraining: string;
    trainingSession: {
      sectionTitle: string;
      newSessionBtn: string;
      hideBuilderBtn: string;
      savedToast: string;
      emptyState: string;
      hint: string;
      totalVolumeLabel: string;
      exercisesCountLabel: string;
    };
    templates: {
      assignedTab: string;
      templatesTab: string;
      subtitle: string;
      createTemplate: string;
      editTemplate: string;
      saveAsTemplate: string;
      savedAsTemplateToast: string;
      loadFromTemplate: string;
      hideTemplatePicker: string;
      quickAssign: string;
      assignTitle: string;
      assignSubmit: string;
      assignSuccess: string;
      customizeInBuilder: string;
      searchPlaceholder: string;
      allLevels: string;
      durationMin: string;
      levelLabel: string;
      emptyTitle: string;
      emptyDesc: string;
      exercisesCount: string;
      setsTotal: string;
      useTemplate: string;
      backToWorkouts: string;
      openTemplatesView: string;
      totalTemplatesLabel: string;
      totalExercisesLabel: string;
      avgDurationLabel: string;
      assignedWorkoutsLabel: string;
      clearSearch: string;
      resetFilters: string;
      noSearchMatchesTitle: string;
      noSearchMatchesDesc: string;
      matchingCountLabel: string;
    };
    warmup: {
      buttonLabel: string;
      hideButtonLabel: string;
      panelTitle: string;
      panelSubtitle: string;
      focusLabel: string;
      addToStartBtn: string;
      addedToast: string;
      alreadyAddedToast: string;
      badgeLabel: string;
      focuses: {
        upper_push: string;
        upper_pull: string;
        upper_body: string;
        lower_body: string;
        core: string;
        full_body: string;
      };
    };
  };
  athlete: {
    welcome: string;
    connectedTrainer: string;
    noTrainerYet: string;
    findTrainer: string;
    assignedWorkouts: string;
    completedCount: string;
    totalVolume: string;
    activeStreak: string;
    logExercise: string;
    markDone: string;
    doneLabel: string;
    completeWorkout: string;
    actualLoad: string;
    actualReps: string;
    historyTitle: string;
    progressTitle: string;
    messageTrainer: string;
    progression: {
      combinedTab: string;
      volumeTab: string;
      strengthTab: string;
      allExercises: string;
      range14: string;
      range30: string;
      rangeAll: string;
      peakLoad: string;
      est1Rm: string;
      sessionsLogged: string;
      volumeMetric: string;
      loadMetric: string;
      est1RmMetric: string;
      emptyFiltered: string;
      logWorkoutBtn: string;
      hideLogFormBtn: string;
      dateLabel: string;
      sessionTitleLabel: string;
      sessionTitlePlaceholder: string;
      exerciseLabel: string;
      exercisePlaceholder: string;
      setsLabel: string;
      repsLabel: string;
      loadLabel: string;
      notesLabel: string;
      notesPlaceholder: string;
      saveLogBtn: string;
      estimatedVolumeLabel: string;
      recentLogsTitle: string;
      deleteLogAria: string;
      emptyCtaHint: string;
    };
    timer: {
      title: string;
      restTab: string;
      intervalTab: string;
      start: string;
      pause: string;
      resume: string;
      reset: string;
      restCompleted: string;
      intervalCompleted: string;
      workPhase: string;
      restPhase: string;
      roundLabel: string;
      workDuration: string;
      restDuration: string;
      rounds: string;
      autoStartLabel: string;
      soundLabel: string;
      startRestPrefix: string;
      activeExercise: string;
      customRestHint: string;
    };
    bodyMetrics: {
      title: string;
      subtitle: string;
      bothTab: string;
      weightTab: string;
      bodyFatTab: string;
      range30: string;
      range90: string;
      rangeAll: string;
      currentWeight: string;
      currentBodyFat: string;
      leanMass: string;
      fatMass: string;
      entriesLabel: string;
      weightUnitLabel: string;
      bodyFatUnitLabel: string;
      logBtn: string;
      hideFormBtn: string;
      dateLabel: string;
      weightLabel: string;
      bodyFatLabel: string;
      noteLabel: string;
      notePlaceholder: string;
      saveBtn: string;
      recentEntriesTitle: string;
      emptyState: string;
      deleteEntryAria: string;
    };
  };
  messages: {
    title: string;
    searchPlaceholder: string;
    searchButton: string;
    conversations: string;
    contactsSection: string;
    noConversations: string;
    startChatHint: string;
    typeMessage: string;
    send: string;
    unread: string;
    userNotFound: string;
    startConversation: string;
    noMessagesYet: string;
    backToChats: string;
    tapToOpenChat: string;
    emptyCanvasTitle: string;
    attachPhoto: string;
    attachVideo: string;
    attachPdf: string;
    attachAudio: string;
    recordAudio: string;
    stopRecording: string;
    cancelRecording: string;
    sendAudio: string;
    recordingStatus: string;
    micPermissionDenied: string;
    micNotSupported: string;
    micNoDevice: string;
    recordingEmpty: string;
    removeAttachment: string;
    uploadingAttachment: string;
    loadingAttachment: string;
    retryAttachment: string;
    openFile: string;
    downloadPdf: string;
    invalidFileType: string;
    fileTooLarge: string;
    emptyFileError: string;
    unsafeFileNameError: string;
    deleteMessage: string;
    deleteConfirmTitle: string;
    deleteConfirmHint: string;
    deleteForEveryone: string;
    deleteForMe: string;
    deletedByMe: string;
    deletedForEveryone: string;
  };
  admin: {
    title: string;
    subtitle: string;
    totalUsers: string;
    trainers: string;
    athletes: string;
    workoutsTotal: string;
    logsTotal: string;
    blockedUsers: string;
    usersTable: string;
    block: string;
    unblock: string;
    changeRole: string;
  };
  library: {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    allMuscles: string;
    allEquipment: string;
    allLevels: string;
    instructions: string;
    watchVideo: string;
    addToWorkout: string;
    addToExistingWorkout: string;
    newWorkoutWithExercise: string;
    pickFromLibrary: string;
    hideLibraryPicker: string;
    createCustomTitle: string;
    createCustomBtn: string;
    customStepsHint: string;
    showTechnique: string;
    hideTechnique: string;
  };
  notifications: {
    title: string;
    enablePush: string;
    pushEnabled: string;
    pushDenied: string;
    pushUnsupported: string;
    markAllRead: string;
    empty: string;
    settingsTitle: string;
    settingsDesc: string;
  };
  nutrition: {
    title: string;
    subtitle: string;
    dateLabel: string;
    trainingDayBadge: string;
    restDayBadge: string;
    trainingDayHint: string;
    restDayHint: string;
    caloriesLabel: string;
    proteinLabel: string;
    carbsLabel: string;
    fatLabel: string;
    remainingLabel: string;
    overLabel: string;
    macroSplitTitle: string;
    trendChartTitle: string;
    actualCalories: string;
    targetCaloriesLine: string;
    addMealTitle: string;
    quickTemplatesLabel: string;
    mealTypeLabel: string;
    foodNameLabel: string;
    foodNamePlaceholder: string;
    autoCalcKcal: string;
    notesLabel: string;
    notesPlaceholder: string;
    addMealBtn: string;
    mealsLogTitle: string;
    emptyDay: string;
    targetsTitle: string;
    editTargetsBtn: string;
    baseCaloriesLabel: string;
    trainingBonusLabel: string;
    saveTargetsBtn: string;
    athleteSelectorLabel: string;
    noAthleteSelected: string;
    statusLabels: {
      empty: string;
      under_target: string;
      on_track: string;
      over_target: string;
    };
    mealTypes: {
      breakfast: string;
      lunch: string;
      dinner: string;
      snack: string;
      pre_post_workout: string;
    };
    waterTargetLabel: string;
    hydration: {
      title: string;
      subtitle: string;
      dailyTargetLabel: string;
      trainingBonusNote: string;
      remainingLabel: string;
      goalMetLabel: string;
      customAmountLabel: string;
      customNotePlaceholder: string;
      addBtn: string;
      todayEntriesTitle: string;
      emptyDay: string;
      weeklySummaryTitle: string;
      weeklyAverageLabel: string;
      weeklyTotalLabel: string;
      goalDaysLabel: string;
      daysUnit: string;
    };
  };
  calendar: {
    subtitle: string;
    suggestFrequencyBtn: string;
    analyzingBtn: string;
    athleteSelectorLabel: string;
    noAthleteAvailable: string;
    resultTitle: string;
    recommendedPerWeek: string;
    perWeekShort: string;
    recommendedDaysLabel: string;
    confidenceLabel: string;
    confidenceLevels: {
      high: string;
      medium: string;
      low: string;
    };
    observedFreqLabel: string;
    completionRateLabel: string;
    loggedSessionsLabel: string;
    volumeTrendLabel: string;
    recoveryLabel: string;
    focusLabel: string;
    refreshBtn: string;
  };
}

export const TRANSLATIONS: Record<AppLanguage, TranslationBundle> = {
  de: {
    brand: 'FormWerk',
    tagline: 'Präzisions-Plattform für Personal Training & Athleten-Steuerung',
    nav: {
      overview: 'Übersicht',
      workouts: 'Trainingspläne',
      templates: 'Trainingsvorlagen',
      library: 'Übungsbibliothek',
      nutrition: 'Ernährung',
      calendar: 'Kalender',
      clients: 'Athleten',
      messages: 'Nachrichten',
      admin: 'Verwaltung',
      profile: 'Profil',
      logout: 'Abmelden',
    },
    auth: {
      loginTitle: 'Bei FormWerk anmelden',
      registerTitle: 'Neues Konto erstellen',
      resetTitle: 'Passwort zurücksetzen',
      email: 'E-Mail-Adresse',
      password: 'Passwort',
      displayName: 'Vollständiger Name',
      username: 'Benutzername',
      roleLabel: 'Kontotyp wählen',
      roleTrainer: 'Personal Trainer',
      roleAthlete: 'Athlet / Trainierender',
      specialtyLabel: 'Schwerpunkt / Lizenz (optional)',
      goalLabel: 'Trainingsziel (optional)',
      loginAction: 'Anmelden',
      registerAction: 'Kostenlos registrieren',
      resetAction: 'Link zum Zurücksetzen senden',
      googleAction: 'Mit Google fortfahren',
      signingInStatus: 'Anmeldung wird abgeschlossen…',
      forgotLink: 'Passwort vergessen?',
      backToLogin: 'Zurück zur Anmeldung',
      switchToRegister: 'Noch kein Konto? Jetzt registrieren',
      switchToLogin: 'Bereits registriert? Anmelden',
      noInviteHint: 'Sofortiger Zugang ohne Einladungscode für Trainer und Athleten.',
      resetSent: 'Falls ein Konto existiert, wurde eine E-Mail zum Zurücksetzen gesendet.',
      previewCta: 'Interaktive Vorschau ohne Konto testen:',
      previewTrainer: 'Als Trainer testen',
      previewAthlete: 'Als Athlet testen',
      previewAdmin: 'Als Admin testen',
      heroHeadline: 'Strukturiertes Coaching. Messbarer Fortschritt.',
      heroSub:
        'Planen Sie individuelle Einheiten, steuern Sie Belastungen in Echtzeit und begleiten Sie Ihre Athleten direkt im DACH-Raum.',
    },
    roles: {
      trainer: 'Personal Trainer',
      athlete: 'Athlet',
      admin: 'Administrator',
    },
    status: {
      active: 'Aktiv',
      blocked: 'Gesperrt',
      paused: 'Pausiert',
      planned: 'Geplant',
      in_progress: 'In Arbeit',
      completed: 'Abgeschlossen',
    },
    common: {
      save: 'Speichern',
      cancel: 'Abbrechen',
      delete: 'Löschen',
      edit: 'Bearbeiten',
      create: 'Erstellen',
      search: 'Suchen',
      loading: 'Wird geladen…',
      noData: 'Noch keine Einträge vorhanden.',
      close: 'Schließen',
      confirmDelete: 'Diesen Eintrag wirklich dauerhaft löschen?',
      language: 'Sprache',
      previewBanner: 'Interaktiver Vorschaumodus — Änderungen werden lokal simuliert.',
      exitPreview: 'Vorschau beenden',
      theme: {
        label: 'Darstellung',
        light: 'Hell',
        dark: 'Dunkel',
        switchToDark: 'Zu Dunkelmodus wechseln',
        switchToLight: 'Zu Hellmodus wechseln',
        appearanceTitle: 'Erscheinungsbild',
        appearanceDesc: 'Wählen Sie zwischen hellem und dunklem Design für die gesamte Plattform.',
      },
    },
    trainer: {
      welcome: 'Trainer-Steuerung',
      activeAthletes: 'Aktive Athleten',
      plannedWorkouts: 'Offene Einheiten',
      completionRate: 'Abschlussquote',
      weeklyVolume: 'Erfasstes Volumen',
      volumeChartTitle: 'Trainingsvolumen der letzten 7 Tage (kg)',
      rosterTitle: 'Athleten-Verwaltung',
      addClient: 'Athlet anlegen',
      linkExistingUser: 'Konto verknüpfen (Benutzername / E-Mail)',
      activityTitle: 'Aktivitätsprotokoll',
      createWorkout: 'Neuen Trainingsplan erstellen',
      editWorkout: 'Trainingsplan bearbeiten',
      workoutTitle: 'Titel der Einheit',
      muscleGroup: 'Muskelgruppe / Fokus',
      scheduledDate: 'Geplantes Datum',
      selectAthlete: 'Athlet auswählen',
      description: 'Coaching-Hinweise',
      exercises: 'Übungen',
      addExercise: 'Übung hinzufügen',
      exerciseName: 'Übungsname',
      sets: 'Sätze',
      reps: 'Wdh.',
      loadKg: 'Last (kg)',
      restSec: 'Pause (Sek.)',
      notes: 'Techniknotiz',
      saveTraining: 'Training speichern',
      trainingSession: {
        sectionTitle: 'Gespeicherte Trainingseinheiten',
        newSessionBtn: 'Neue Trainingseinheit',
        hideBuilderBtn: 'Editor schließen',
        savedToast: 'Trainingseinheit für dein Konto gespeichert.',
        emptyState: 'Noch keine eigenen Trainingseinheiten gespeichert.',
        hint: 'Speichert die aktuelle Einheit direkt für dein Konto und aktualisiert deinen Trainingsverlauf.',
        totalVolumeLabel: 'Gesamtvolumen',
        exercisesCountLabel: 'Übungen',
      },
      templates: {
        assignedTab: 'Zugewiesene Pläne',
        templatesTab: 'Trainingsvorlagen',
        subtitle: 'Wiederverwendbare Trainingsprogramme erstellen, pflegen und mit einem Klick an Athleten vergeben.',
        createTemplate: 'Neue Vorlage erstellen',
        editTemplate: 'Vorlage bearbeiten',
        saveAsTemplate: 'Als Vorlage speichern',
        savedAsTemplateToast: 'Plan als Trainingsvorlage gespeichert.',
        loadFromTemplate: 'Aus Vorlage laden',
        hideTemplatePicker: 'Vorlagen ausblenden',
        quickAssign: 'Schnell zuweisen',
        assignTitle: 'Vorlage an Athleten zuweisen',
        assignSubmit: 'Trainingsplan jetzt zuweisen',
        assignSuccess: 'Trainingsplan erfolgreich aus Vorlage zugewiesen.',
        customizeInBuilder: 'Im Builder anpassen',
        searchPlaceholder: 'Vorlage, Muskelgruppe, Übung oder Gerät (z. B. Kabelzug)…',
        allLevels: 'Alle Niveaus',
        durationMin: 'Dauer (Min.)',
        levelLabel: 'Niveau',
        emptyTitle: 'Noch keine Trainingsvorlagen',
        emptyDesc: 'Speichern Sie bewährte Trainingsprogramme als Vorlage, um Athleten schneller zu planen.',
        exercisesCount: 'Übungen',
        setsTotal: 'Sätze',
        useTemplate: 'Übernehmen',
        backToWorkouts: 'Zu den Trainingsplänen',
        openTemplatesView: 'Vorlagen verwalten',
        totalTemplatesLabel: 'Gespeicherte Vorlagen',
        totalExercisesLabel: 'Übungen gesamt',
        avgDurationLabel: 'Ø Dauer',
        assignedWorkoutsLabel: 'Zugewiesene Pläne',
        clearSearch: 'Suche leeren',
        resetFilters: 'Filter zurücksetzen',
        noSearchMatchesTitle: 'Keine passenden Vorlagen gefunden',
        noSearchMatchesDesc: 'Passen Sie Ihren Suchbegriff oder das gewählte Niveau an.',
        matchingCountLabel: 'Treffer',
      },
      warmup: {
        buttonLabel: 'Warm-up Generator',
        hideButtonLabel: 'Warm-up ausblenden',
        panelTitle: 'Warm-up Generator (Dynamisches Dehnen & Mobilität)',
        panelSubtitle: 'Fügt passende dynamische Dehn- und Mobilitätsübungen an den Anfang des Plans ein.',
        focusLabel: 'Trainingsfokus',
        addToStartBtn: 'Warm-up an den Anfang einfügen',
        addedToast: '3 Warm-up- & Mobilitätsübungen an den Anfang des Trainings eingefügt.',
        alreadyAddedToast: 'Diese Warm-up-Übungen sind bereits im Trainingsplan enthalten.',
        badgeLabel: 'Warm-up & Mobility',
        focuses: {
          upper_push: 'Oberkörper Push (Brust & Schultern)',
          upper_pull: 'Oberkörper Pull (Rücken & Zug)',
          upper_body: 'Oberkörper Gesamt',
          lower_body: 'Beine & Unterkörper',
          core: 'Core & Rumpfstabilität',
          full_body: 'Ganzkörper & Athletik',
        },
      },
    },
    athlete: {
      welcome: 'Athleten-Cockpit',
      connectedTrainer: 'Verbundener Personal Trainer',
      noTrainerYet: 'Noch kein Trainer verknüpft',
      findTrainer: 'Trainer per Benutzername oder E-Mail suchen',
      assignedWorkouts: 'Zugewiesene Trainingspläne',
      completedCount: 'Abgeschlossene Einheiten',
      totalVolume: 'Gesamtvolumen',
      activeStreak: 'Protokollierte Übungen',
      logExercise: 'Satzwerte speichern',
      markDone: 'Als erledigt markieren',
      doneLabel: 'Erledigt',
      completeWorkout: 'Trainingseinheit abschließen',
      actualLoad: 'Ist-Last (kg)',
      actualReps: 'Ist-Wdh.',
      historyTitle: 'Trainingshistorie & Protokoll',
      progressTitle: 'Trainings- & Kraftverlauf',
      messageTrainer: 'Trainer schreiben',
      progression: {
        combinedTab: 'Volumen & Last',
        volumeTab: 'Volumen',
        strengthTab: 'Kraftverlauf',
        allExercises: 'Alle Übungen',
        range14: '14T',
        range30: '30T',
        rangeAll: 'Alle',
        peakLoad: 'Max. Last',
        est1Rm: 'Gesch. 1RM',
        sessionsLogged: 'Trainingstage',
        volumeMetric: 'Volumen',
        loadMetric: 'Top-Last',
        est1RmMetric: 'Gesch. 1RM',
        emptyFiltered: 'Keine protokollierten Sätze für diesen Zeitraum oder diese Übung.',
        logWorkoutBtn: 'Training erfassen',
        hideLogFormBtn: 'Schließen',
        dateLabel: 'Datum',
        sessionTitleLabel: 'Einheit / Fokus (optional)',
        sessionTitlePlaceholder: 'z. B. Freies Krafttraining',
        exerciseLabel: 'Übung',
        exercisePlaceholder: 'z. B. Kniebeuge, Bankdrücken…',
        setsLabel: 'Sätze',
        repsLabel: 'Wdh.',
        loadLabel: 'Last (kg)',
        notesLabel: 'Notiz (optional)',
        notesPlaceholder: 'z. B. RPE 8, saubere Technik',
        saveLogBtn: 'Eintrag speichern',
        estimatedVolumeLabel: 'Berechnetes Volumen',
        recentLogsTitle: 'Letzte Trainingseinträge',
        deleteLogAria: 'Eintrag löschen',
        emptyCtaHint: 'Erfasse deine erste Übung direkt hier, um Volumen- und Kraftkurven zu starten.',
      },
      timer: {
        title: 'Pausen- & Intervalltimer',
        restTab: 'Satzpause',
        intervalTab: 'Intervall',
        start: 'Starten',
        pause: 'Pausieren',
        resume: 'Fortsetzen',
        reset: 'Zurücksetzen',
        restCompleted: 'Pause beendet — nächster Satz!',
        intervalCompleted: 'Intervallblock abgeschlossen!',
        workPhase: 'Belastung',
        restPhase: 'Pause',
        roundLabel: 'Runde',
        workDuration: 'Belastung (Sek.)',
        restDuration: 'Pause (Sek.)',
        rounds: 'Runden',
        autoStartLabel: 'Auto-Pause nach Satz',
        soundLabel: 'Signalton',
        startRestPrefix: 'Pause',
        activeExercise: 'Aktive Übung',
        customRestHint: 'Vorgabe aus Übung oder Preset wählen',
      },
      bodyMetrics: {
        title: 'Körpergewicht & Körperfettverlauf',
        subtitle: 'Langfristige Entwicklung von Körpergewicht, Körperfettanteil und fettfreier Masse.',
        bothTab: 'Beides',
        weightTab: 'Gewicht',
        bodyFatTab: 'Körperfett',
        range30: '30T',
        range90: '90T',
        rangeAll: 'Alle',
        currentWeight: 'Aktuelles Gewicht',
        currentBodyFat: 'Körperfettanteil',
        leanMass: 'Fettfreie Masse',
        fatMass: 'Fettmasse',
        entriesLabel: 'Messungen',
        weightUnitLabel: 'Gewicht (kg)',
        bodyFatUnitLabel: 'Körperfett (%)',
        logBtn: 'Messung erfassen',
        hideFormBtn: 'Formular ausblenden',
        dateLabel: 'Datum',
        weightLabel: 'Gewicht (kg)',
        bodyFatLabel: 'Körperfett (%)',
        noteLabel: 'Notiz (optional)',
        notePlaceholder: 'z. B. Morgenmessung nüchtern',
        saveBtn: 'Messung speichern',
        recentEntriesTitle: 'Letzte Check-ins',
        emptyState: 'Noch keine Körperdaten im gewählten Zeitraum protokolliert.',
        deleteEntryAria: 'Messung löschen',
      },
    },
    messages: {
      title: 'Direktnachrichten',
      searchPlaceholder: 'Nutzer oder E-Mail suchen…',
      searchButton: 'Nutzer finden',
      conversations: 'Chats',
      contactsSection: 'Alle Kontakte — antippen zum Chatten',
      noConversations: 'Noch keine Chats.',
      startChatHint: 'Tippen Sie oben einen Namen oder @Benutzernamen ein und wählen Sie die Person direkt aus.',
      typeMessage: 'Nachricht schreiben…',
      send: 'Senden',
      unread: 'Ungelesen',
      userNotFound: 'Kein aktives Profil gefunden.',
      startConversation: 'Chat starten',
      noMessagesYet: 'Noch keine Nachrichten. Senden Sie die erste Nachricht!',
      backToChats: 'Zurück zu den Chats',
      tapToOpenChat: 'Antippen zum Chatten',
      emptyCanvasTitle: 'Wählen Sie einen Chat oder suchen Sie oben nach einem Nutzer',
      attachPhoto: 'Foto',
      attachVideo: 'Video',
      attachPdf: 'PDF',
      attachAudio: 'Audio',
      recordAudio: 'Sprachnachricht aufnehmen',
      stopRecording: 'Aufnahme beenden',
      cancelRecording: 'Aufnahme verwerfen',
      sendAudio: 'Audio senden',
      recordingStatus: 'Aufnahme läuft…',
      micPermissionDenied: 'Mikrofonzugriff wurde blockiert. Bitte erlauben Sie das Mikrofon im Browser.',
      micNotSupported: 'Audioaufnahme wird von diesem Browser oder Kontext nicht unterstützt.',
      micNoDevice: 'Kein funktionsfähiges Mikrofon gefunden.',
      recordingEmpty: 'Die Audioaufnahme war zu kurz. Bitte versuchen Sie es erneut.',
      removeAttachment: 'Anhang entfernen',
      uploadingAttachment: 'Wird hochgeladen…',
      loadingAttachment: 'Anhang wird geladen…',
      retryAttachment: 'Erneut laden',
      openFile: 'Öffnen',
      downloadPdf: 'PDF öffnen',
      invalidFileType: 'Nicht unterstütztes Dateiformat. Erlaubt: JPG/PNG/WebP, PDF, MP4/WebM/MOV und Audio.',
      fileTooLarge: 'Die Datei überschreitet das Limit von 50 MB (Foto, PDF, Video & Audio).',
      emptyFileError: 'Die ausgewählte Datei ist leer.',
      unsafeFileNameError: 'Bitte benennen Sie die Datei ohne Sonderzeichen oder Pfade um.',
      deleteMessage: 'Nachricht löschen',
      deleteConfirmTitle: 'Nachricht löschen?',
      deleteConfirmHint: 'Wählen Sie, ob diese Nachricht nur für Sie oder für alle Teilnehmenden gelöscht werden soll.',
      deleteForEveryone: 'Für alle löschen',
      deleteForMe: 'Für mich löschen',
      deletedByMe: 'Sie haben diese Nachricht gelöscht',
      deletedForEveryone: 'Diese Nachricht wurde gelöscht',
    },
    admin: {
      title: 'Plattform-Administration',
      subtitle: 'Kontoverwaltung, Rollensteuerung und Nutzungsstatistiken',
      totalUsers: 'Konten gesamt',
      trainers: 'Personal Trainer',
      athletes: 'Athleten',
      workoutsTotal: 'Trainingspläne',
      logsTotal: 'Übungsprotokolle',
      blockedUsers: 'Gesperrte Konten',
      usersTable: 'Registrierte Benutzer',
      block: 'Sperren',
      unblock: 'Entsperren',
      changeRole: 'Rolle ändern',
    },
    library: {
      title: 'Übungsbibliothek',
      subtitle: 'Kuratierte Kraft- und Athletikübungen mit Biomechanik, Ausführungsanleitung und Videodemonstration.',
      searchPlaceholder: 'Übung, Muskelgruppe oder Gerät suchen…',
      allMuscles: 'Alle Muskelgruppen',
      allEquipment: 'Alle Geräte',
      allLevels: 'Alle Niveaus',
      instructions: 'Ausführungsschritte',
      watchVideo: 'Demovideo ansehen',
      addToWorkout: 'Zu Training hinzufügen',
      addToExistingWorkout: 'In bestehenden Plan übernehmen',
      newWorkoutWithExercise: 'Neuen Plan mit Übung starten',
      pickFromLibrary: 'Aus Bibliothek wählen',
      hideLibraryPicker: 'Bibliothek ausblenden',
      createCustomTitle: 'Eigene Übung hinterlegen',
      createCustomBtn: 'Eigene Übung erstellen',
      customStepsHint: 'Ein Schritt pro Zeile eingeben',
      showTechnique: 'Technik & Video',
      hideTechnique: 'Ausblenden',
    },
    notifications: {
      title: 'Benachrichtigungen',
      enablePush: 'Push aktivieren',
      pushEnabled: 'Browser-Push aktiv',
      pushDenied: 'Push im Browser blockiert',
      pushUnsupported: 'Push nicht unterstützt',
      markAllRead: 'Alle gelesen',
      empty: 'Aktuell keine Benachrichtigungen.',
      settingsTitle: 'Push-Benachrichtigungen',
      settingsDesc: 'Erhalten Sie Echtzeit-Hinweise bei neuen Trainingsplänen, Direktnachrichten und protokollierten Einheiten.',
    },
    nutrition: {
      title: 'Ernährung & Makronährstoffe',
      subtitle: 'Tägliche Kalorien- und Makro-Protokollierung abgestimmt auf Trainings- und Ruhetage.',
      dateLabel: 'Datum',
      trainingDayBadge: 'Trainingstag',
      restDayBadge: 'Ruhetag',
      trainingDayHint: 'Aktive Einheit geplant — Kalorien- und Kohlenhydratziel automatisch erhöht.',
      restDayHint: 'Kein Training geplant — Basis-Regenerationsziel aktiv.',
      caloriesLabel: 'Kalorien',
      proteinLabel: 'Protein',
      carbsLabel: 'Kohlenhydrate',
      fatLabel: 'Fett',
      remainingLabel: 'Verbleibend',
      overLabel: 'Über Ziel',
      macroSplitTitle: 'Makro-Verteilung (Energieanteil)',
      trendChartTitle: '7-Tage Kalorienabgleich vs. Trainingsziel',
      actualCalories: 'Erfasst (kcal)',
      targetCaloriesLine: 'Tagesziel (kcal)',
      addMealTitle: 'Mahlzeit erfassen',
      quickTemplatesLabel: 'Schnellvorlagen',
      mealTypeLabel: 'Mahlzeit',
      foodNameLabel: 'Lebensmittel / Gericht',
      foodNamePlaceholder: 'z. B. Hähnchenbrust, Reis & Brokkoli',
      autoCalcKcal: 'kcal aus Makros (4-4-9) berechnen',
      notesLabel: 'Notiz (optional)',
      notesPlaceholder: 'z. B. 60 Min. vor dem Training',
      addMealBtn: 'Mahlzeit speichern',
      mealsLogTitle: 'Tagesprotokoll',
      emptyDay: 'Für dieses Datum wurden noch keine Mahlzeiten erfasst.',
      targetsTitle: 'Tagesziele & Trainingstag-Abgleich',
      editTargetsBtn: 'Ziele anpassen',
      baseCaloriesLabel: 'Basis-Kalorien (Ruhetag)',
      trainingBonusLabel: 'Trainingstag-Bonus (kcal)',
      saveTargetsBtn: 'Ziele speichern',
      athleteSelectorLabel: 'Athlet auswählen',
      noAthleteSelected: 'Wählen Sie einen Athleten aus, um dessen Ernährungsprotokoll einzusehen.',
      statusLabels: {
        empty: 'Noch keine Einträge',
        under_target: 'Unter Tagesziel',
        on_track: 'Im Zielkorridor',
        over_target: 'Über Tagesziel',
      },
      mealTypes: {
        breakfast: 'Frühstück',
        lunch: 'Mittagessen',
        dinner: 'Abendessen',
        snack: 'Snack',
        pre_post_workout: 'Pre / Post-Workout',
      },
      waterTargetLabel: 'Wasserziel (ml)',
      hydration: {
        title: 'Hydration & Wasserzufuhr',
        subtitle: 'Tägliche Flüssigkeitsbilanz inkl. Trainingstag-Zuschlag und 7-Tage-Trend.',
        dailyTargetLabel: 'Tagesziel',
        trainingBonusNote: '+500 ml Trainingstag-Ausgleich aktiv',
        remainingLabel: 'Noch offen',
        goalMetLabel: 'Tagesziel erreicht',
        customAmountLabel: 'Menge (ml)',
        customNotePlaceholder: 'Notiz (optional, z. B. Elektrolyte)',
        addBtn: 'Erfassen',
        todayEntriesTitle: 'Heutige Einträge',
        emptyDay: 'Für diesen Tag noch kein Wasser erfasst.',
        weeklySummaryTitle: '7-Tage Wochenübersicht',
        weeklyAverageLabel: 'Ø pro Tag',
        weeklyTotalLabel: 'Wochengesamt',
        goalDaysLabel: 'Zieltage',
        daysUnit: 'Tage',
      },
    },
    calendar: {
      subtitle: 'Monatsübersicht aller geplanten und abgeschlossenen Trainingseinheiten.',
      suggestFrequencyBtn: 'KI-Frequenz empfehlen',
      analyzingBtn: 'Analysiere Daten…',
      athleteSelectorLabel: 'Athlet für Analyse',
      noAthleteAvailable: 'Kein verknüpfter Athlet für die Analyse gefunden.',
      resultTitle: 'KI-Empfehlung zur Trainingsfrequenz',
      recommendedPerWeek: 'Empfohlen pro Woche',
      perWeekShort: 'Woche',
      recommendedDaysLabel: 'Optimale Trainingstage',
      confidenceLabel: 'Datenbasis',
      confidenceLevels: {
        high: 'Hoch',
        medium: 'Mittel',
        low: 'Gering',
      },
      observedFreqLabel: 'Aktuelle Frequenz (28T)',
      completionRateLabel: 'Abschlussquote',
      loggedSessionsLabel: 'Protokollierte Tage',
      volumeTrendLabel: 'Volumentrend',
      recoveryLabel: 'Regenerationshinweis',
      focusLabel: 'Empfohlene Wochenstruktur',
      refreshBtn: 'Neu berechnen',
    },
  },
  en: {
    brand: 'FormWerk',
    tagline: 'Precision SaaS for Personal Trainers & Athletes',
    nav: {
      overview: 'Overview',
      workouts: 'Workouts',
      templates: 'Workout Templates',
      library: 'Exercise Library',
      nutrition: 'Nutrition',
      calendar: 'Calendar',
      clients: 'Athletes',
      messages: 'Messages',
      admin: 'Admin',
      profile: 'Profile',
      logout: 'Sign out',
    },
    auth: {
      loginTitle: 'Sign in to FormWerk',
      registerTitle: 'Create an account',
      resetTitle: 'Reset password',
      email: 'Email address',
      password: 'Password',
      displayName: 'Full name',
      username: 'Username',
      roleLabel: 'Account type',
      roleTrainer: 'Personal Trainer',
      roleAthlete: 'Athlete / Client',
      specialtyLabel: 'Specialization (optional)',
      goalLabel: 'Training goal (optional)',
      loginAction: 'Sign in',
      registerAction: 'Create free account',
      resetAction: 'Send reset email',
      googleAction: 'Continue with Google',
      signingInStatus: 'Signing into your account…',
      forgotLink: 'Forgot password?',
      backToLogin: 'Back to sign in',
      switchToRegister: 'New here? Create an account',
      switchToLogin: 'Already have an account? Sign in',
      noInviteHint: 'Instant access without invite codes for trainers and athletes.',
      resetSent: 'If an account exists, a password reset email has been sent.',
      previewCta: 'Try interactive preview without account:',
      previewTrainer: 'Preview as Trainer',
      previewAthlete: 'Preview as Athlete',
      previewAdmin: 'Preview as Admin',
      heroHeadline: 'Structured Coaching. Measurable Progress.',
      heroSub:
        'Design tailored training plans, track loads in real time, and coach your athletes across Germany and beyond.',
    },
    roles: {
      trainer: 'Personal Trainer',
      athlete: 'Athlete',
      admin: 'Administrator',
    },
    status: {
      active: 'Active',
      blocked: 'Blocked',
      paused: 'Paused',
      planned: 'Planned',
      in_progress: 'In progress',
      completed: 'Completed',
    },
    common: {
      save: 'Save',
      cancel: 'Cancel',
      delete: 'Delete',
      edit: 'Edit',
      create: 'Create',
      search: 'Search',
      loading: 'Loading…',
      noData: 'No entries available yet.',
      close: 'Close',
      confirmDelete: 'Permanently delete this item?',
      language: 'Language',
      previewBanner: 'Interactive preview mode — mutations run locally.',
      exitPreview: 'Exit preview',
      theme: {
        label: 'Theme',
        light: 'Light',
        dark: 'Dark',
        switchToDark: 'Switch to dark theme',
        switchToLight: 'Switch to light theme',
        appearanceTitle: 'Appearance',
        appearanceDesc: 'Choose between light and dark mode across the entire application.',
      },
    },
    trainer: {
      welcome: 'Trainer Control',
      activeAthletes: 'Active Athletes',
      plannedWorkouts: 'Open Workouts',
      completionRate: 'Completion Rate',
      weeklyVolume: 'Logged Volume',
      volumeChartTitle: '7-Day Training Volume (kg)',
      rosterTitle: 'Athlete Roster',
      addClient: 'Add Athlete',
      linkExistingUser: 'Connect user (username / email)',
      activityTitle: 'Activity Feed',
      createWorkout: 'Create Workout Plan',
      editWorkout: 'Edit Workout Plan',
      workoutTitle: 'Workout Title',
      muscleGroup: 'Muscle Group / Focus',
      scheduledDate: 'Scheduled Date',
      selectAthlete: 'Select Athlete',
      description: 'Coaching Notes',
      exercises: 'Exercises',
      addExercise: 'Add Exercise',
      exerciseName: 'Exercise Name',
      sets: 'Sets',
      reps: 'Reps',
      loadKg: 'Load (kg)',
      restSec: 'Rest (sec)',
      notes: 'Form Cue',
      saveTraining: 'Save Training',
      trainingSession: {
        sectionTitle: 'Saved Training Sessions',
        newSessionBtn: 'New Training Session',
        hideBuilderBtn: 'Close Builder',
        savedToast: 'Training session saved to your account.',
        emptyState: 'No saved training sessions yet.',
        hint: 'Saves the current workout inputs directly as a session entry for your account.',
        totalVolumeLabel: 'Total Volume',
        exercisesCountLabel: 'Exercises',
      },
      templates: {
        assignedTab: 'Assigned Workouts',
        templatesTab: 'Workout Templates',
        subtitle: 'Save, refine, and quickly assign reusable training programs to your athletes.',
        createTemplate: 'Create Template',
        editTemplate: 'Edit Template',
        saveAsTemplate: 'Save as Template',
        savedAsTemplateToast: 'Saved workout as a reusable template.',
        loadFromTemplate: 'Load from Template',
        hideTemplatePicker: 'Hide Templates',
        quickAssign: 'Quick Assign',
        assignTitle: 'Assign Template to Athlete',
        assignSubmit: 'Assign Workout Plan',
        assignSuccess: 'Workout assigned from template.',
        customizeInBuilder: 'Customize in Builder',
        searchPlaceholder: 'Search template name, muscle group, or exercise type…',
        allLevels: 'All Levels',
        durationMin: 'Duration (min)',
        levelLabel: 'Level',
        emptyTitle: 'No workout templates yet',
        emptyDesc: 'Save recurring training sessions as templates to assign programs in seconds.',
        exercisesCount: 'Exercises',
        setsTotal: 'Sets',
        useTemplate: 'Load',
        backToWorkouts: 'Back to Workouts',
        openTemplatesView: 'Manage Templates',
        totalTemplatesLabel: 'Saved Templates',
        totalExercisesLabel: 'Total Exercises',
        avgDurationLabel: 'Avg. Duration',
        assignedWorkoutsLabel: 'Assigned Workouts',
        clearSearch: 'Clear search',
        resetFilters: 'Reset filters',
        noSearchMatchesTitle: 'No matching templates found',
        noSearchMatchesDesc: 'Try a different template name, exercise type, or difficulty level.',
        matchingCountLabel: 'Matches',
      },
      warmup: {
        buttonLabel: 'Warm-up Generator',
        hideButtonLabel: 'Hide Warm-up',
        panelTitle: 'Warm-up Generator (Dynamic Stretching & Mobility)',
        panelSubtitle: 'Prepends targeted dynamic stretching and mobility drills to the start of the workout.',
        focusLabel: 'Training Focus',
        addToStartBtn: 'Add Warm-up to Start',
        addedToast: 'Added 3 dynamic warm-up & mobility exercises to the start of the workout.',
        alreadyAddedToast: 'These warm-up exercises are already included in the workout.',
        badgeLabel: 'Warm-up & Mobility',
        focuses: {
          upper_push: 'Upper Body Push (Chest & Shoulders)',
          upper_pull: 'Upper Body Pull (Back & Lats)',
          upper_body: 'Upper Body General',
          lower_body: 'Lower Body & Legs',
          core: 'Core & Trunk Stability',
          full_body: 'Full Body & Athletic',
        },
      },
    },
    athlete: {
      welcome: 'Athlete Hub',
      connectedTrainer: 'Connected Personal Trainer',
      noTrainerYet: 'No trainer connected yet',
      findTrainer: 'Find trainer by username or email',
      assignedWorkouts: 'Assigned Workouts',
      completedCount: 'Completed Sessions',
      totalVolume: 'Total Volume',
      activeStreak: 'Logged Exercises',
      logExercise: 'Save Set Log',
      markDone: 'Mark Complete',
      doneLabel: 'Completed',
      completeWorkout: 'Finish Workout Session',
      actualLoad: 'Actual Load (kg)',
      actualReps: 'Actual Reps',
      historyTitle: 'Workout History & Logs',
      progressTitle: 'Volume & Strength Progression',
      messageTrainer: 'Message Trainer',
      progression: {
        combinedTab: 'Volume & Weight',
        volumeTab: 'Volume',
        strengthTab: 'Strength',
        allExercises: 'All Exercises',
        range14: '14D',
        range30: '30D',
        rangeAll: 'All',
        peakLoad: 'Peak Load',
        est1Rm: 'Est. 1RM',
        sessionsLogged: 'Training Days',
        volumeMetric: 'Volume',
        loadMetric: 'Top Load',
        est1RmMetric: 'Est. 1RM',
        emptyFiltered: 'No logged sets for this timeframe or exercise yet.',
        logWorkoutBtn: 'Log Workout',
        hideLogFormBtn: 'Close',
        dateLabel: 'Date',
        sessionTitleLabel: 'Session / Focus (optional)',
        sessionTitlePlaceholder: 'e.g. Free Strength Session',
        exerciseLabel: 'Exercise',
        exercisePlaceholder: 'e.g. Squat, Bench Press…',
        setsLabel: 'Sets',
        repsLabel: 'Reps',
        loadLabel: 'Load (kg)',
        notesLabel: 'Notes (optional)',
        notesPlaceholder: 'e.g. RPE 8, clean form',
        saveLogBtn: 'Save Record',
        estimatedVolumeLabel: 'Calculated Volume',
        recentLogsTitle: 'Recent Workout Logs',
        deleteLogAria: 'Delete log',
        emptyCtaHint: 'Log your first exercise here to start tracking volume and strength trends.',
      },
      timer: {
        title: 'Rest & Interval Timer',
        restTab: 'Set Rest',
        intervalTab: 'Interval',
        start: 'Start',
        pause: 'Pause',
        resume: 'Resume',
        reset: 'Reset',
        restCompleted: 'Rest complete — next set!',
        intervalCompleted: 'Interval block completed!',
        workPhase: 'Work',
        restPhase: 'Rest',
        roundLabel: 'Round',
        workDuration: 'Work (sec)',
        restDuration: 'Rest (sec)',
        rounds: 'Rounds',
        autoStartLabel: 'Auto-rest on set log',
        soundLabel: 'Audio cue',
        startRestPrefix: 'Rest',
        activeExercise: 'Active exercise',
        customRestHint: 'Select a preset or launch directly from any exercise',
      },
      bodyMetrics: {
        title: 'Weight & Body Fat Trends',
        subtitle: 'Track body weight, body fat percentage, and estimated lean mass over time.',
        bothTab: 'Both',
        weightTab: 'Weight',
        bodyFatTab: 'Body Fat',
        range30: '30D',
        range90: '90D',
        rangeAll: 'All',
        currentWeight: 'Current Weight',
        currentBodyFat: 'Body Fat %',
        leanMass: 'Lean Mass',
        fatMass: 'Fat Mass',
        entriesLabel: 'Check-ins',
        weightUnitLabel: 'Weight (kg)',
        bodyFatUnitLabel: 'Body Fat (%)',
        logBtn: 'Log Check-in',
        hideFormBtn: 'Hide Form',
        dateLabel: 'Date',
        weightLabel: 'Weight (kg)',
        bodyFatLabel: 'Body Fat (%)',
        noteLabel: 'Note (optional)',
        notePlaceholder: 'e.g. Fasted morning weigh-in',
        saveBtn: 'Save Check-in',
        recentEntriesTitle: 'Recent Check-ins',
        emptyState: 'No body composition check-ins logged for this timeframe yet.',
        deleteEntryAria: 'Delete check-in',
      },
    },
    messages: {
      title: 'Direct Messages',
      searchPlaceholder: 'Search users or email…',
      searchButton: 'Find User',
      conversations: 'Chats',
      contactsSection: 'Contacts — click to chat',
      noConversations: 'No chats yet.',
      startChatHint: 'Type a name, @username, or email above and click a person to start chatting immediately.',
      typeMessage: 'Write a message…',
      send: 'Send',
      unread: 'Unread',
      userNotFound: 'No active user found.',
      startConversation: 'Start Chat',
      noMessagesYet: 'No messages yet. Say hello!',
      backToChats: 'Back to chats',
      tapToOpenChat: 'Click to open chat',
      emptyCanvasTitle: 'Select a chat or search for any user on the left',
      attachPhoto: 'Photo',
      attachVideo: 'Video',
      attachPdf: 'PDF',
      attachAudio: 'Audio',
      recordAudio: 'Record voice message',
      stopRecording: 'Stop recording',
      cancelRecording: 'Discard recording',
      sendAudio: 'Send audio',
      recordingStatus: 'Recording…',
      micPermissionDenied: 'Microphone permission was denied. Please allow microphone access in your browser.',
      micNotSupported: 'Voice recording is not supported in this browser or context.',
      micNoDevice: 'No working microphone device was found.',
      recordingEmpty: 'The recording was empty. Please try again.',
      removeAttachment: 'Remove attachment',
      uploadingAttachment: 'Uploading…',
      loadingAttachment: 'Loading attachment…',
      retryAttachment: 'Retry loading',
      openFile: 'Open',
      downloadPdf: 'Open PDF',
      invalidFileType: 'Unsupported file type. Allowed: JPG/PNG/WebP, PDF, MP4/WebM/MOV, and audio.',
      fileTooLarge: 'File exceeds the 50 MB limit (Photo, PDF, Video & Audio).',
      emptyFileError: 'Selected file is empty.',
      unsafeFileNameError: 'Please rename the file using standard letters, numbers, dots, or dashes.',
      deleteMessage: 'Delete message',
      deleteConfirmTitle: 'Delete message?',
      deleteConfirmHint: 'Choose whether to remove this message just for you or for everyone in the chat.',
      deleteForEveryone: 'Delete for everyone',
      deleteForMe: 'Delete for me',
      deletedByMe: 'You deleted this message',
      deletedForEveryone: 'This message was deleted',
    },
    admin: {
      title: 'Platform Administration',
      subtitle: 'Account governance, role assignment, and platform telemetry',
      totalUsers: 'Total Accounts',
      trainers: 'Personal Trainers',
      athletes: 'Athletes',
      workoutsTotal: 'Workouts',
      logsTotal: 'Exercise Logs',
      blockedUsers: 'Blocked Accounts',
      usersTable: 'Registered Users',
      block: 'Block',
      unblock: 'Unblock',
      changeRole: 'Change Role',
    },
    library: {
      title: 'Exercise Library',
      subtitle: 'Structured strength and conditioning catalog with descriptions, execution cues, and demo videos.',
      searchPlaceholder: 'Search exercise, muscle group, or equipment…',
      allMuscles: 'All Muscle Groups',
      allEquipment: 'All Equipment',
      allLevels: 'All Levels',
      instructions: 'Execution Steps',
      watchVideo: 'Watch Demo Video',
      addToWorkout: 'Add to Workout',
      addToExistingWorkout: 'Append to existing workout',
      newWorkoutWithExercise: 'Start new workout with exercise',
      pickFromLibrary: 'Pick from Library',
      hideLibraryPicker: 'Hide Library',
      createCustomTitle: 'Create Custom Exercise',
      createCustomBtn: 'Add Custom Exercise',
      customStepsHint: 'Enter one step per line',
      showTechnique: 'Technique & Video',
      hideTechnique: 'Hide',
    },
    notifications: {
      title: 'Notifications',
      enablePush: 'Enable Push',
      pushEnabled: 'Browser Push Active',
      pushDenied: 'Push Blocked in Browser',
      pushUnsupported: 'Push Not Supported',
      markAllRead: 'Mark all read',
      empty: 'No notifications yet.',
      settingsTitle: 'Push Notifications',
      settingsDesc: 'Receive real-time alerts for newly assigned workouts, direct messages, and logged sessions.',
    },
    nutrition: {
      title: 'Nutrition & Macros',
      subtitle: 'Track daily calories and macronutrients aligned with training and recovery days.',
      dateLabel: 'Date',
      trainingDayBadge: 'Training Day',
      restDayBadge: 'Rest Day',
      trainingDayHint: 'Scheduled session detected — calorie and carbohydrate targets automatically boosted.',
      restDayHint: 'No session scheduled — baseline recovery target active.',
      caloriesLabel: 'Calories',
      proteinLabel: 'Protein',
      carbsLabel: 'Carbohydrates',
      fatLabel: 'Fat',
      remainingLabel: 'Remaining',
      overLabel: 'Over target',
      macroSplitTitle: 'Macro Energy Split',
      trendChartTitle: '7-Day Calorie Intake vs. Training Plan Target',
      actualCalories: 'Logged (kcal)',
      targetCaloriesLine: 'Daily Target (kcal)',
      addMealTitle: 'Log Meal',
      quickTemplatesLabel: 'Quick Templates',
      mealTypeLabel: 'Meal Type',
      foodNameLabel: 'Food / Meal Name',
      foodNamePlaceholder: 'e.g. Chicken breast, rice & broccoli',
      autoCalcKcal: 'Auto-calculate kcal from macros (4-4-9)',
      notesLabel: 'Notes (optional)',
      notesPlaceholder: 'e.g. 60 min pre-workout',
      addMealBtn: 'Save Meal',
      mealsLogTitle: 'Daily Log',
      emptyDay: 'No meals logged for this date yet.',
      targetsTitle: 'Daily Targets & Training-Day Alignment',
      editTargetsBtn: 'Edit Targets',
      baseCaloriesLabel: 'Baseline Calories (Rest Day)',
      trainingBonusLabel: 'Training-Day Bonus (kcal)',
      saveTargetsBtn: 'Save Targets',
      athleteSelectorLabel: 'Select Athlete',
      noAthleteSelected: 'Select an athlete to review their daily nutrition log.',
      statusLabels: {
        empty: 'No entries yet',
        under_target: 'Below target',
        on_track: 'On track',
        over_target: 'Above target',
      },
      mealTypes: {
        breakfast: 'Breakfast',
        lunch: 'Lunch',
        dinner: 'Dinner',
        snack: 'Snack',
        pre_post_workout: 'Pre / Post-Workout',
      },
      waterTargetLabel: 'Water Target (ml)',
      hydration: {
        title: 'Daily Hydration & Water Intake',
        subtitle: 'Track fluid intake with training-day adjustments and 7-day consistency.',
        dailyTargetLabel: 'Daily Goal',
        trainingBonusNote: '+500 ml training-day boost active',
        remainingLabel: 'Remaining',
        goalMetLabel: 'Daily goal met',
        customAmountLabel: 'Amount (ml)',
        customNotePlaceholder: 'Note (optional, e.g. electrolytes)',
        addBtn: 'Log Water',
        todayEntriesTitle: 'Entries for Date',
        emptyDay: 'No water entries logged for this date yet.',
        weeklySummaryTitle: '7-Day Weekly Summary',
        weeklyAverageLabel: 'Daily Avg',
        weeklyTotalLabel: 'Weekly Total',
        goalDaysLabel: 'Goal Days',
        daysUnit: 'days',
      },
    },
    calendar: {
      subtitle: 'Monthly overview of all scheduled and completed training sessions.',
      suggestFrequencyBtn: 'Suggest AI Frequency',
      analyzingBtn: 'Analyzing data…',
      athleteSelectorLabel: 'Athlete to analyze',
      noAthleteAvailable: 'No linked athlete available for analysis.',
      resultTitle: 'AI Training Frequency Recommendation',
      recommendedPerWeek: 'Recommended per week',
      perWeekShort: 'week',
      recommendedDaysLabel: 'Optimal training days',
      confidenceLabel: 'Confidence',
      confidenceLevels: {
        high: 'High',
        medium: 'Medium',
        low: 'Low',
      },
      observedFreqLabel: 'Observed frequency (28d)',
      completionRateLabel: 'Completion rate',
      loggedSessionsLabel: 'Logged days',
      volumeTrendLabel: 'Volume trend',
      recoveryLabel: 'Recovery guidance',
      focusLabel: 'Suggested weekly split',
      refreshBtn: 'Recalculate',
    },
  },
  pt: {
    brand: 'FormWerk',
    tagline: 'Plataforma SaaS de Precisão para Personal Trainers e Alunos',
    nav: {
      overview: 'Visão Geral',
      workouts: 'Treinos',
      templates: 'Modelos de Treino',
      library: 'Biblioteca de Exercícios',
      nutrition: 'Nutrição',
      calendar: 'Calendário',
      clients: 'Alunos',
      messages: 'Mensagens',
      admin: 'Administração',
      profile: 'Perfil',
      logout: 'Sair',
    },
    auth: {
      loginTitle: 'Entrar no FormWerk',
      registerTitle: 'Criar nova conta',
      resetTitle: 'Recuperar senha',
      email: 'E-mail',
      password: 'Senha',
      displayName: 'Nome completo',
      username: 'Nome de usuário',
      roleLabel: 'Tipo de conta',
      roleTrainer: 'Personal Trainer',
      roleAthlete: 'Aluno / Atleta',
      specialtyLabel: 'Especialidade (opcional)',
      goalLabel: 'Objetivo de treino (opcional)',
      loginAction: 'Entrar',
      registerAction: 'Cadastrar gratuitamente',
      resetAction: 'Enviar link de recuperação',
      googleAction: 'Continuar com Google',
      signingInStatus: 'Entrando na sua conta…',
      forgotLink: 'Esqueceu a senha?',
      backToLogin: 'Voltar ao login',
      switchToRegister: 'Ainda não tem conta? Cadastre-se',
      switchToLogin: 'Já possui conta? Entrar',
      noInviteHint: 'Acesso imediato sem código de convite para treinadores e alunos.',
      resetSent: 'Se a conta existir, enviamos um e-mail para redefinição de senha.',
      previewCta: 'Testar visualização interativa sem conta:',
      previewTrainer: 'Testar como Trainer',
      previewAthlete: 'Testar como Aluno',
      previewAdmin: 'Testar como Admin',
      heroHeadline: 'Coaching Estruturado. Evolução Mensurável.',
      heroSub:
        'Crie treinos personalizados, acompanhe cargas em tempo real e conecte-se com seus alunos de forma profissional.',
    },
    roles: {
      trainer: 'Personal Trainer',
      athlete: 'Aluno',
      admin: 'Administrador',
    },
    status: {
      active: 'Ativo',
      blocked: 'Bloqueado',
      paused: 'Pausado',
      planned: 'Planejado',
      in_progress: 'Em andamento',
      completed: 'Concluído',
    },
    common: {
      save: 'Salvar',
      cancel: 'Cancelar',
      delete: 'Excluir',
      edit: 'Editar',
      create: 'Criar',
      search: 'Buscar',
      loading: 'Carregando…',
      noData: 'Nenhum registro encontrado.',
      close: 'Fechar',
      confirmDelete: 'Excluir este registro permanentemente?',
      language: 'Idioma',
      previewBanner: 'Modo de visualização interativa — alterações simuladas localmente.',
      exitPreview: 'Sair da visualização',
      theme: {
        label: 'Tema',
        light: 'Claro',
        dark: 'Escuro',
        switchToDark: 'Ativar modo escuro',
        switchToLight: 'Ativar modo claro',
        appearanceTitle: 'Aparência',
        appearanceDesc: 'Escolha entre os modos claro e escuro para toda a plataforma.',
      },
    },
    trainer: {
      welcome: 'Painel do Treinador',
      activeAthletes: 'Alunos Ativos',
      plannedWorkouts: 'Treinos Abertos',
      completionRate: 'Taxa de Conclusão',
      weeklyVolume: 'Volume Registrado',
      volumeChartTitle: 'Volume dos últimos 7 dias (kg)',
      rosterTitle: 'Gerenciamento de Alunos',
      addClient: 'Adicionar Aluno',
      linkExistingUser: 'Vincular conta (usuário / e-mail)',
      activityTitle: 'Histórico de Atividades',
      createWorkout: 'Criar Novo Treino',
      editWorkout: 'Editar Treino',
      workoutTitle: 'Título do Treino',
      muscleGroup: 'Grupo Muscular / Foco',
      scheduledDate: 'Data Agendada',
      selectAthlete: 'Selecionar Aluno',
      description: 'Orientações do Treinador',
      exercises: 'Exercícios',
      addExercise: 'Adicionar Exercício',
      exerciseName: 'Nome do Exercício',
      sets: 'Séries',
      reps: 'Reps',
      loadKg: 'Carga (kg)',
      restSec: 'Descanso (s)',
      notes: 'Observação técnica',
      saveTraining: 'Salvar Treino',
      trainingSession: {
        sectionTitle: 'Sessões de Treino Salvas',
        newSessionBtn: 'Nova Sessão de Treino',
        hideBuilderBtn: 'Fechar Editor',
        savedToast: 'Sessão de treino salva na sua conta.',
        emptyState: 'Nenhuma sessão de treino salva ainda.',
        hint: 'Salva os campos atuais diretamente como uma sessão de treino para a sua conta.',
        totalVolumeLabel: 'Volume Total',
        exercisesCountLabel: 'Exercícios',
      },
      templates: {
        assignedTab: 'Treinos Atribuídos',
        templatesTab: 'Modelos de Treino',
        subtitle: 'Salve, edite e atribua rapidamente programas de treino reutilizáveis aos seus alunos.',
        createTemplate: 'Criar Novo Modelo',
        editTemplate: 'Editar Modelo',
        saveAsTemplate: 'Salvar como Modelo',
        savedAsTemplateToast: 'Treino salvo nos modelos reutilizáveis.',
        loadFromTemplate: 'Carregar de Modelo',
        hideTemplatePicker: 'Ocultar Modelos',
        quickAssign: 'Atribuir Rápido',
        assignTitle: 'Atribuir Modelo ao Aluno',
        assignSubmit: 'Atribuir Treino Agora',
        assignSuccess: 'Treino atribuído a partir do modelo.',
        customizeInBuilder: 'Personalizar no Editor',
        searchPlaceholder: 'Buscar por nome do modelo, grupo muscular ou exercício…',
        allLevels: 'Todos os Níveis',
        durationMin: 'Duração (min)',
        levelLabel: 'Nível',
        emptyTitle: 'Nenhum modelo de treino ainda',
        emptyDesc: 'Salve seus programas recorrentes como modelos para planejar treinos em segundos.',
        exercisesCount: 'Exercícios',
        setsTotal: 'Séries',
        useTemplate: 'Carregar',
        backToWorkouts: 'Voltar para Treinos',
        openTemplatesView: 'Gerenciar Modelos',
        totalTemplatesLabel: 'Modelos Salvos',
        totalExercisesLabel: 'Total de Exercícios',
        avgDurationLabel: 'Duração Média',
        assignedWorkoutsLabel: 'Treinos Atribuídos',
        clearSearch: 'Limpar busca',
        resetFilters: 'Limpar filtros',
        noSearchMatchesTitle: 'Nenhum modelo encontrado',
        noSearchMatchesDesc: 'Tente buscar por outro nome, tipo de exercício ou nível.',
        matchingCountLabel: 'Resultados',
      },
      warmup: {
        buttonLabel: 'Gerador de Aquecimento',
        hideButtonLabel: 'Ocultar Aquecimento',
        panelTitle: 'Gerador de Aquecimento (Alongamento Dinâmico e Mobilidade)',
        panelSubtitle: 'Adiciona exercícios de alongamento dinâmico e mobilidade no início do treino conforme o foco.',
        focusLabel: 'Foco do Treino',
        addToStartBtn: 'Adicionar Aquecimento ao Início',
        addedToast: '3 exercícios dinâmicos de aquecimento e mobilidade adicionados ao início do treino.',
        alreadyAddedToast: 'Estes exercícios de aquecimento já estão incluídos no treino.',
        badgeLabel: 'Aquecimento & Mobilidade',
        focuses: {
          upper_push: 'Superior Empurrar (Peito e Ombros)',
          upper_pull: 'Superior Puxar (Costas e Dorsais)',
          upper_body: 'Membros Superiores Geral',
          lower_body: 'Inferiores e Pernas',
          core: 'Core e Estabilidade',
          full_body: 'Corpo Inteiro e Atlético',
        },
      },
    },
    athlete: {
      welcome: 'Painel do Aluno',
      connectedTrainer: 'Personal Trainer Conectado',
      noTrainerYet: 'Nenhum treinador vinculado ainda',
      findTrainer: 'Buscar treinador por usuário ou e-mail',
      assignedWorkouts: 'Treinos Recebidos',
      completedCount: 'Treinos Concluídos',
      totalVolume: 'Volume Total',
      activeStreak: 'Exercícios Registrados',
      logExercise: 'Registrar Execução',
      markDone: 'Marcar Concluído',
      doneLabel: 'Concluído',
      completeWorkout: 'Finalizar Treino',
      actualLoad: 'Carga Real (kg)',
      actualReps: 'Reps Reais',
      historyTitle: 'Histórico de Treinos',
      progressTitle: 'Evolução de Volume e Força',
      messageTrainer: 'Enviar Mensagem',
      progression: {
        combinedTab: 'Volume & Carga',
        volumeTab: 'Volume',
        strengthTab: 'Força',
        allExercises: 'Todos os Exercícios',
        range14: '14D',
        range30: '30D',
        rangeAll: 'Tudo',
        peakLoad: 'Carga Máx.',
        est1Rm: '1RM Est.',
        sessionsLogged: 'Dias Treinados',
        volumeMetric: 'Volume',
        loadMetric: 'Carga Máx.',
        est1RmMetric: '1RM Est.',
        emptyFiltered: 'Nenhum registro encontrado para este período ou exercício.',
        logWorkoutBtn: 'Registrar Treino',
        hideLogFormBtn: 'Fechar',
        dateLabel: 'Data',
        sessionTitleLabel: 'Treino / Foco (opcional)',
        sessionTitlePlaceholder: 'Ex.: Treino de Força Livre',
        exerciseLabel: 'Exercício',
        exercisePlaceholder: 'Ex.: Agachamento, Supino…',
        setsLabel: 'Séries',
        repsLabel: 'Reps',
        loadLabel: 'Carga (kg)',
        notesLabel: 'Observação (opcional)',
        notesPlaceholder: 'Ex.: RPE 8, execução limpa',
        saveLogBtn: 'Salvar Registro',
        estimatedVolumeLabel: 'Volume Calculado',
        recentLogsTitle: 'Registros Recentes',
        deleteLogAria: 'Excluir registro',
        emptyCtaHint: 'Registre seu primeiro exercício aqui para começar a acompanhar volume e força.',
      },
      timer: {
        title: 'Timer de Descanso e Intervalos',
        restTab: 'Descanso',
        intervalTab: 'Intervalado',
        start: 'Iniciar',
        pause: 'Pausar',
        resume: 'Retomar',
        reset: 'Reiniciar',
        restCompleted: 'Descanso finalizado — próxima série!',
        intervalCompleted: 'Bloco intervalado concluído!',
        workPhase: 'Execução',
        restPhase: 'Descanso',
        roundLabel: 'Série/Round',
        workDuration: 'Execução (s)',
        restDuration: 'Descanso (s)',
        rounds: 'Rounds',
        autoStartLabel: 'Iniciar descanso ao concluir',
        soundLabel: 'Alerta sonoro',
        startRestPrefix: 'Descanso',
        activeExercise: 'Exercício ativo',
        customRestHint: 'Escolha um tempo ou inicie direto de qualquer exercício',
      },
      bodyMetrics: {
        title: 'Evolução de Peso e Percentual de Gordura',
        subtitle: 'Acompanhe peso corporal, percentual de gordura e massa magra estimada ao longo do tempo.',
        bothTab: 'Ambos',
        weightTab: 'Peso',
        bodyFatTab: 'Gordura %',
        range30: '30D',
        range90: '90D',
        rangeAll: 'Tudo',
        currentWeight: 'Peso Atual',
        currentBodyFat: 'Gordura Corporal',
        leanMass: 'Massa Magra',
        fatMass: 'Massa Gorda',
        entriesLabel: 'Registros',
        weightUnitLabel: 'Peso (kg)',
        bodyFatUnitLabel: 'Gordura (%)',
        logBtn: 'Registrar Medição',
        hideFormBtn: 'Ocultar Formulário',
        dateLabel: 'Data',
        weightLabel: 'Peso (kg)',
        bodyFatLabel: 'Gordura (%)',
        noteLabel: 'Observação (opcional)',
        notePlaceholder: 'ex.: Pesagem em jejum pela manhã',
        saveBtn: 'Salvar Medição',
        recentEntriesTitle: 'Medições Recentes',
        emptyState: 'Nenhuma medição corporal registrada para este período.',
        deleteEntryAria: 'Excluir medição',
      },
    },
    messages: {
      title: 'Mensagens Diretas',
      searchPlaceholder: 'Buscar usuário ou e-mail…',
      searchButton: 'Encontrar Usuário',
      conversations: 'Conversas',
      contactsSection: 'Contatos — clique para conversar',
      noConversations: 'Nenhuma conversa iniciada.',
      startChatHint: 'Digite um nome, @usuário ou e-mail acima e clique na pessoa para abrir o chat na hora.',
      typeMessage: 'Escreva sua mensagem…',
      send: 'Enviar',
      unread: 'Não lida',
      userNotFound: 'Nenhum usuário ativo encontrado.',
      startConversation: 'Iniciar Chat',
      noMessagesYet: 'Nenhuma mensagem ainda. Envie a primeira!',
      backToChats: 'Voltar às conversas',
      tapToOpenChat: 'Clique para abrir o chat',
      emptyCanvasTitle: 'Selecione uma conversa ou busque um usuário ao lado',
      attachPhoto: 'Foto',
      attachVideo: 'Vídeo',
      attachPdf: 'PDF',
      attachAudio: 'Áudio',
      recordAudio: 'Gravar mensagem de áudio',
      stopRecording: 'Parar gravação',
      cancelRecording: 'Cancelar gravação',
      sendAudio: 'Enviar áudio',
      recordingStatus: 'Gravando…',
      micPermissionDenied: 'Permissão do microfone negada. Libere o acesso ao microfone no navegador.',
      micNotSupported: 'A gravação de áudio não é suportada neste navegador ou dispositivo.',
      micNoDevice: 'Nenhum microfone disponível foi encontrado.',
      recordingEmpty: 'A gravação ficou vazia. Tente gravar novamente.',
      removeAttachment: 'Remover anexo',
      uploadingAttachment: 'Enviando arquivo…',
      loadingAttachment: 'Carregando anexo…',
      retryAttachment: 'Tentar carregar novamente',
      openFile: 'Abrir',
      downloadPdf: 'Abrir PDF',
      invalidFileType: 'Formato não suportado. Permitidos: JPG/PNG/WebP, PDF, vídeos MP4/WebM/MOV e áudio.',
      fileTooLarge: 'O arquivo excede o limite de 50 MB (Foto, PDF, Vídeo e Áudio).',
      emptyFileError: 'O arquivo selecionado está vazio.',
      unsafeFileNameError: 'Renomeie o arquivo usando apenas letras, números, pontos ou traços.',
      deleteMessage: 'Apagar mensagem',
      deleteConfirmTitle: 'Apagar mensagem?',
      deleteConfirmHint: 'Escolha se deseja apagar esta mensagem apenas para você ou para todos na conversa.',
      deleteForEveryone: 'Apagar para todos',
      deleteForMe: 'Apagar para mim',
      deletedByMe: 'Você apagou esta mensagem',
      deletedForEveryone: 'Esta mensagem foi apagada',
    },
    admin: {
      title: 'Administração da Plataforma',
      subtitle: 'Gerenciamento de contas, permissões e estatísticas gerais',
      totalUsers: 'Contas Totais',
      trainers: 'Personal Trainers',
      athletes: 'Alunos',
      workoutsTotal: 'Treinos Criados',
      logsTotal: 'Registros de Execução',
      blockedUsers: 'Contas Bloqueadas',
      usersTable: 'Usuários Cadastrados',
      block: 'Bloquear',
      unblock: 'Desbloquear',
      changeRole: 'Alterar Perfil',
    },
    library: {
      title: 'Biblioteca de Exercícios',
      subtitle: 'Catálogo completo com descrições claras, instruções de execução passo a passo e vídeos demonstrativos.',
      searchPlaceholder: 'Buscar exercício, grupo muscular ou equipamento…',
      allMuscles: 'Todos os Grupos Musculares',
      allEquipment: 'Todos os Equipamentos',
      allLevels: 'Todos os Níveis',
      instructions: 'Instruções de Execução',
      watchVideo: 'Ver Vídeo Demonstrativo',
      addToWorkout: 'Adicionar ao Treino',
      addToExistingWorkout: 'Adicionar a treino existente',
      newWorkoutWithExercise: 'Criar novo treino com exercício',
      pickFromLibrary: 'Escolher da Biblioteca',
      hideLibraryPicker: 'Ocultar Biblioteca',
      createCustomTitle: 'Cadastrar Exercício Personalizado',
      createCustomBtn: 'Novo Exercício',
      customStepsHint: 'Digite um passo por linha',
      showTechnique: 'Técnica e Vídeo',
      hideTechnique: 'Ocultar',
    },
    notifications: {
      title: 'Notificações',
      enablePush: 'Ativar Push',
      pushEnabled: 'Push Ativo no Navegador',
      pushDenied: 'Push Bloqueado no Navegador',
      pushUnsupported: 'Push Indisponível',
      markAllRead: 'Marcar todas como lidas',
      empty: 'Nenhuma notificação no momento.',
      settingsTitle: 'Notificações Push',
      settingsDesc: 'Receba alertas em tempo real sobre novos treinos atribuídos, mensagens e registros dos alunos.',
    },
    nutrition: {
      title: 'Nutrição e Macronutrientes',
      subtitle: 'Acompanhe calorias e macros diários alinhados aos seus dias de treino e descanso.',
      dateLabel: 'Data',
      trainingDayBadge: 'Dia de Treino',
      restDayBadge: 'Dia de Descanso',
      trainingDayHint: 'Treino agendado para hoje — meta calórica e de carboidratos ajustada automaticamente.',
      restDayHint: 'Sem treino agendado — meta base de recuperação ativa.',
      caloriesLabel: 'Calorias',
      proteinLabel: 'Proteína',
      carbsLabel: 'Carboidratos',
      fatLabel: 'Gordura',
      remainingLabel: 'Restante',
      overLabel: 'Acima da meta',
      macroSplitTitle: 'Distribuição Energética',
      trendChartTitle: '7 Dias: Ingestão Calórica vs. Meta do Plano',
      actualCalories: 'Registrado (kcal)',
      targetCaloriesLine: 'Meta Diária (kcal)',
      addMealTitle: 'Registrar Refeição',
      quickTemplatesLabel: 'Modelos Rápidos',
      mealTypeLabel: 'Refeição',
      foodNameLabel: 'Alimento / Prato',
      foodNamePlaceholder: 'ex.: Frango grelhado, arroz e brócolis',
      autoCalcKcal: 'Calcular kcal pelos macros (4-4-9)',
      notesLabel: 'Observação (opcional)',
      notesPlaceholder: 'ex.: 60 min antes do treino',
      addMealBtn: 'Salvar Refeição',
      mealsLogTitle: 'Diário Alimentar',
      emptyDay: 'Nenhuma refeição registrada para esta data ainda.',
      targetsTitle: 'Metas Diárias e Ajuste de Treino',
      editTargetsBtn: 'Ajustar Metas',
      baseCaloriesLabel: 'Calorias Base (Descanso)',
      trainingBonusLabel: 'Bônus Dia de Treino (kcal)',
      saveTargetsBtn: 'Salvar Metas',
      athleteSelectorLabel: 'Selecionar Aluno',
      noAthleteSelected: 'Selecione um aluno para acompanhar os registros nutricionais.',
      statusLabels: {
        empty: 'Sem registros',
        under_target: 'Abaixo da meta',
        on_track: 'Dentro da meta',
        over_target: 'Acima da meta',
      },
      mealTypes: {
        breakfast: 'Café da Manhã',
        lunch: 'Almoço',
        dinner: 'Jantar',
        snack: 'Lanche',
        pre_post_workout: 'Pré / Pós-Treino',
      },
      waterTargetLabel: 'Meta de Água (ml)',
      hydration: {
        title: 'Hidratação e Consumo de Água',
        subtitle: 'Controle diário de água com ajuste para dias de treino e resumo semanal.',
        dailyTargetLabel: 'Meta Diária',
        trainingBonusNote: '+500 ml bônus de dia de treino ativo',
        remainingLabel: 'Restante',
        goalMetLabel: 'Meta diária atingida',
        customAmountLabel: 'Quantidade (ml)',
        customNotePlaceholder: 'Obs. (opcional, ex.: eletrólitos)',
        addBtn: 'Registrar',
        todayEntriesTitle: 'Registros do Dia',
        emptyDay: 'Nenhum registro de água para esta data ainda.',
        weeklySummaryTitle: 'Resumo Semanal (7 Dias)',
        weeklyAverageLabel: 'Média / Dia',
        weeklyTotalLabel: 'Total Semanal',
        goalDaysLabel: 'Dias na Meta',
        daysUnit: 'dias',
      },
    },
    calendar: {
      subtitle: 'Visão mensal de todas as sessões de treino agendadas e concluídas.',
      suggestFrequencyBtn: 'Sugerir Frequência com IA',
      analyzingBtn: 'Analisando dados…',
      athleteSelectorLabel: 'Aluno para análise',
      noAthleteAvailable: 'Nenhum aluno vinculado disponível para análise.',
      resultTitle: 'Recomendação de Frequência por IA',
      recommendedPerWeek: 'Recomendado por semana',
      perWeekShort: 'semana',
      recommendedDaysLabel: 'Dias ideais de treino',
      confidenceLabel: 'Confiança',
      confidenceLevels: {
        high: 'Alta',
        medium: 'Média',
        low: 'Baixa',
      },
      observedFreqLabel: 'Frequência atual (28d)',
      completionRateLabel: 'Taxa de conclusão',
      loggedSessionsLabel: 'Dias registrados',
      volumeTrendLabel: 'Tendência de volume',
      recoveryLabel: 'Orientação de recuperação',
      focusLabel: 'Distribuição semanal sugerida',
      refreshBtn: 'Recalcular',
    },
  },
};
