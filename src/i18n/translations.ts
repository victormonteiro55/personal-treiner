import type { AppLanguage } from '../types/fitness';

export interface TranslationBundle {
  brand: string;
  tagline: string;
  nav: {
    overview: string;
    workouts: string;
    library: string;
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
  };
  messages: {
    title: string;
    searchPlaceholder: string;
    searchButton: string;
    conversations: string;
    noConversations: string;
    startChatHint: string;
    typeMessage: string;
    send: string;
    unread: string;
    userNotFound: string;
    startConversation: string;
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
}

export const TRANSLATIONS: Record<AppLanguage, TranslationBundle> = {
  de: {
    brand: 'FormWerk',
    tagline: 'Präzisions-Plattform für Personal Training & Athleten-Steuerung',
    nav: {
      overview: 'Übersicht',
      workouts: 'Trainingspläne',
      library: 'Übungsbibliothek',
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
      progressTitle: 'Volumen-Entwicklung (kg)',
      messageTrainer: 'Trainer schreiben',
    },
    messages: {
      title: 'Direktnachrichten',
      searchPlaceholder: 'Benutzername oder E-Mail-Adresse eingeben…',
      searchButton: 'Nutzer finden',
      conversations: 'Unterhaltungen',
      noConversations: 'Noch keine Unterhaltungen gestartet.',
      startChatHint: 'Suchen Sie oben nach einem Benutzernamen oder einer E-Mail-Adresse, um eine Verbindung zu starten.',
      typeMessage: 'Nachricht schreiben…',
      send: 'Senden',
      unread: 'Ungelesen',
      userNotFound: 'Kein aktives Profil unter diesem Benutzernamen oder dieser E-Mail gefunden.',
      startConversation: 'Chat starten',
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
  },
  en: {
    brand: 'FormWerk',
    tagline: 'Precision SaaS for Personal Trainers & Athletes',
    nav: {
      overview: 'Overview',
      workouts: 'Workouts',
      library: 'Exercise Library',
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
      progressTitle: 'Volume Progression (kg)',
      messageTrainer: 'Message Trainer',
    },
    messages: {
      title: 'Direct Messages',
      searchPlaceholder: 'Search by username or email…',
      searchButton: 'Find User',
      conversations: 'Conversations',
      noConversations: 'No conversations started yet.',
      startChatHint: 'Search by username or email above to start a private conversation.',
      typeMessage: 'Write a message…',
      send: 'Send',
      unread: 'Unread',
      userNotFound: 'No active user found for this username or email.',
      startConversation: 'Start Chat',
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
  },
  pt: {
    brand: 'FormWerk',
    tagline: 'Plataforma SaaS de Precisão para Personal Trainers e Alunos',
    nav: {
      overview: 'Visão Geral',
      workouts: 'Treinos',
      library: 'Biblioteca de Exercícios',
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
      progressTitle: 'Evolução de Volume (kg)',
      messageTrainer: 'Enviar Mensagem',
    },
    messages: {
      title: 'Mensagens Diretas',
      searchPlaceholder: 'Buscar por nome de usuário ou e-mail…',
      searchButton: 'Encontrar Usuário',
      conversations: 'Conversas',
      noConversations: 'Nenhuma conversa iniciada.',
      startChatHint: 'Busque acima pelo nome de usuário ou e-mail para iniciar uma conversa privada.',
      typeMessage: 'Escreva sua mensagem…',
      send: 'Enviar',
      unread: 'Não lida',
      userNotFound: 'Nenhum usuário ativo encontrado com esse nome ou e-mail.',
      startConversation: 'Iniciar Chat',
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
  },
};
