import type { AppLanguage, WorkoutExercise } from '../types/fitness';
import { BLUEPRINT_LIMITS } from './validators';

export type WarmupFocusKey =
  | 'upper_push'
  | 'upper_pull'
  | 'upper_body'
  | 'lower_body'
  | 'core'
  | 'full_body';

interface LocalizedText {
  de: string;
  en: string;
  pt: string;
}

interface WarmupBlueprint {
  key: string;
  name: LocalizedText;
  description: LocalizedText;
  instructions: {
    de: string[];
    en: string[];
    pt: string[];
  };
  sets: number;
  reps: LocalizedText;
  restSec: number;
  notes: LocalizedText;
}

export const WARMUP_FOCUS_KEYS: WarmupFocusKey[] = [
  'upper_push',
  'upper_pull',
  'upper_body',
  'lower_body',
  'core',
  'full_body',
];

const WARMUP_BLUEPRINTS: Record<WarmupFocusKey, WarmupBlueprint[]> = {
  upper_push: [
    {
      key: 'wu_thoracic_opener',
      name: {
        de: 'Thorakale Rotation im Vierfüßlerstand',
        en: 'Quadruped Thoracic Rotations',
        pt: 'Rotação Torácica em Quatro Apoios',
      },
      description: {
        de: 'Dynamische Öffnung der Brustwirbelsäule und Aktivierung der Schulterblattführung vor Druckübungen.',
        en: 'Dynamic thoracic spine mobility drill to prep posture and scapular mechanics before pressing.',
        pt: 'Mobilidade dinâmica da coluna torácica para preparar postura e escápulas antes do treino de empurrar.',
      },
      instructions: {
        de: [
          'Im stabilen Vierfüßlerstand eine Hand locker an den Hinterkopf legen.',
          'Ellenbogen dynamisch zur gegenüberliegenden Hand eindrehen und anschließend weit zur Decke öffnen.',
          'Pro Seite flüssig und ohne Schwung im unteren Rücken rotieren.',
        ],
        en: [
          'Start in a stable tabletop position with one hand behind your head.',
          'Rotate your elbow toward the opposite wrist, then open smoothly toward the ceiling.',
          'Keep your lower back steady and move fluidly through each rep.',
        ],
        pt: [
          'Em quatro apoios, apoie uma mão atrás da cabeça.',
          'Gire o cotovelo em direção ao punho oposto e depois abra o tronco para o teto.',
          'Mantenha a lombar estável e execute com ritmo contínuo.',
        ],
      },
      sets: 2,
      reps: { de: '10 / Seite', en: '10 / side', pt: '10 / lado' },
      restSec: 20,
      notes: {
        de: 'Dynamische Mobilität · Brustwirbelsäule kontrolliert öffnen',
        en: 'Dynamic mobility · Open thoracic spine smoothly',
        pt: 'Mobilidade dinâmica · Abrir coluna torácica com controle',
      },
    },
    {
      key: 'wu_arm_circles_wall_slides',
      name: {
        de: 'Schulterkreisen & Dynamische Wall Slides',
        en: 'Dynamic Shoulder Circles & Wall Slides',
        pt: 'Círculos de Ombro e Wall Slides Dinâmicos',
      },
      description: {
        de: 'Fördert die Gelenkschmiere im Schultergelenk und aktiviert die untere Trapezmuskulatur.',
        en: 'Warms up the glenohumeral joint and activates the lower traps and serratus anterior.',
        pt: 'Aquece a articulação do ombro e ativa serrátil e trapézio inferior.',
      },
      instructions: {
        de: [
          'Mit großen, kontrollierten Armkreisen vorwärts und rückwärts starten.',
          'Anschließend Unterarme an einer Wand oder frei nach oben führen, Schulterblätter tief halten.',
        ],
        en: [
          'Begin with large, controlled forward and backward arm circles.',
          'Transition into overhead wall slides while keeping shoulder blades down and ribs tucked.',
        ],
        pt: [
          'Inicie com círculos amplos e controlados para frente e para trás.',
          'Depois deslize os antebraços para cima mantendo as escápulas baixas.',
        ],
      },
      sets: 2,
      reps: { de: '12', en: '12', pt: '12' },
      restSec: 20,
      notes: {
        de: 'Dynamisches Aufwärmen · Kein Hohlkreuz',
        en: 'Dynamic warm-up · Keep ribs down',
        pt: 'Aquecimento dinâmico · Evite hiperextensão lombar',
      },
    },
    {
      key: 'wu_scapular_pushups',
      name: {
        de: 'Skapula-Liegestütze & Brustöffnung',
        en: 'Scapular Push-Ups & Dynamic Chest Opener',
        pt: 'Flexão Escapular e Abertura Dinâmica de Peitoral',
      },
      description: {
        de: 'Aktiviert den Serratus anterior und dehnt die Brustmuskulatur dynamisch.',
        en: 'Activates scapular protraction/retraction while dynamically opening the pecs.',
        pt: 'Ativa a musculatura escapular enquanto alonga dinamicamente o peitoral.',
      },
      instructions: {
        de: [
          'In der hohen Plank-Position Schulterblätter kontrolliert zusammenziehen und wieder auseinanderdrücken.',
          'Zwischen den Sätzen Arme dynamisch auf Brusthöhe nach hinten öffnen.',
        ],
        en: [
          'From a high plank, pinch shoulder blades together then press the floor away with straight arms.',
          'Follow with controlled dynamic chest swings at shoulder height.',
        ],
        pt: [
          'Na prancha alta, aproxime e afaste as escápulas mantendo os cotovelos estendidos.',
          'Alterne com aberturas dinâmicas de peitoral na linha dos ombros.',
        ],
      },
      sets: 2,
      reps: { de: '12', en: '12', pt: '12' },
      restSec: 30,
      notes: {
        de: 'Aktivierung vor Bank- und Schulterdrücken',
        en: 'Activation before bench & overhead pressing',
        pt: 'Ativação antes de supino e desenvolvimento',
      },
    },
  ],
  upper_pull: [
    {
      key: 'wu_cat_cow_thoracic',
      name: {
        de: 'Cat-Cow & Dynamische Brustwirbel-Mobilisation',
        en: 'Cat-Cow & Dynamic Thoracic Reach',
        pt: 'Gato-Vaca e Alcance Torácico Dinâmico',
      },
      description: {
        de: 'Mobilisiert die gesamte Wirbelsäule und bereitet den Rücken auf Zugbelastungen vor.',
        en: 'Mobilizes spinal flexion/extension and primes upper-back control before pulling.',
        pt: 'Mobiliza a coluna e prepara as costas para exercícios de puxada.',
      },
      instructions: {
        de: [
          'Im Vierfüßlerstand im Atemrhythmus zwischen Rundrücken und sanfter Streckung wechseln.',
          'Danach jeweils einen Arm diagonal unter dem Körper durchschieben und weit öffnen.',
        ],
        en: [
          'Alternate smoothly between spinal flexion and extension in sync with your breathing.',
          'Thread one arm gently underneath your torso and reach upward to finish each rep.',
        ],
        pt: [
          'Alterne suavemente entre flexão e extensão da coluna no ritmo da respiração.',
          'Depois passe um braço por baixo do tronco e abra o peito para o alto.',
        ],
      },
      sets: 2,
      reps: { de: '10', en: '10', pt: '10' },
      restSec: 20,
      notes: {
        de: 'Flüssiger Bewegungsfluss im Atemrhythmus',
        en: 'Smooth cadence synced with breathing',
        pt: 'Ritmo fluido sincronizado com a respiração',
      },
    },
    {
      key: 'wu_band_pull_aparts_mobility',
      name: {
        de: 'Dynamisches Schulter-Retraktions- & Lat-Stretching',
        en: 'Dynamic Lat Sweep & Scapular Retractions',
        pt: 'Alongamento Dinâmico de Dorsal e Retração Escapular',
      },
      description: {
        de: 'Löst Spannung im Latissimus und aktiviert Rhomboiden sowie hintere Schulter.',
        en: 'Opens tight lats dynamically while priming rhomboids and rear delts.',
        pt: 'Alonga dinamicamente o latíssimo e ativa romboides e deltoide posterior.',
      },
      instructions: {
        de: [
          'Arme über Kopf dynamisch zur Seite neigen, um den Latissimus in die Länge zu ziehen.',
          'Danach Schulterblätter im Stand kräftig nach hinten-unten ziehen und 1 Sekunde halten.',
        ],
        en: [
          'Reach overhead and laterally flex dynamically to lengthen each lat.',
          'Follow with crisp scapular retractions pulling shoulders down and back.',
        ],
        pt: [
          'Eleve os braços acima da cabeça e incline dinamicamente para alongar o dorsal.',
          'Em seguida faça retrações escapulares firmes puxando os ombros para baixo e para trás.',
        ],
      },
      sets: 2,
      reps: { de: '12', en: '12', pt: '12' },
      restSec: 20,
      notes: {
        de: 'Vorbereitung für Latzug, Rudern & Klimmzüge',
        en: 'Prepares lats and upper back for rows & pulldowns',
        pt: 'Prepara dorsais para puxadas e remadas',
      },
    },
    {
      key: 'wu_ytw_swimmers',
      name: {
        de: 'Dynamische Y-T-W Schulter-Aktivierung',
        en: 'Dynamic Y-T-W Shoulder Activation',
        pt: 'Ativação Dinâmica de Ombros em Y-T-W',
      },
      description: {
        de: 'Kräftigt die Rotatorenmanschette und stabilisiert die Schulterblätter.',
        en: 'Activates the rotator cuff and mid-back stabilizers through full range of motion.',
        pt: 'Ativa manguito rotador e estabilizadores da escápula.',
      },
      instructions: {
        de: [
          'Leicht nach vorne neigen, Rücken neutral halten.',
          'Arme kontrolliert in Y-, T- und W-Position anheben, Daumen zeigen nach oben.',
        ],
        en: [
          'Hinge forward slightly with a neutral spine.',
          'Raise arms dynamically through Y, T, and W shapes with thumbs pointing up.',
        ],
        pt: [
          'Incline o tronco levemente à frente com coluna neutra.',
          'Eleve os braços formando Y, T e W com os polegares apontando para cima.',
        ],
      },
      sets: 2,
      reps: { de: '8 / Form', en: '8 / shape', pt: '8 / posição' },
      restSec: 30,
      notes: {
        de: 'Saubere Schulterblattkontrolle ohne Schwung',
        en: 'Controlled scapular movement without momentum',
        pt: 'Controle escapular sem impulso',
      },
    },
  ],
  upper_body: [
    {
      key: 'wu_thoracic_opener_ub',
      name: {
        de: 'Thorakale Rotation im Vierfüßlerstand',
        en: 'Quadruped Thoracic Rotations',
        pt: 'Rotação Torácica em Quatro Apoios',
      },
      description: {
        de: 'Verbessert die Rotation der Brustwirbelsäule für sichere Druck- und Zugübungen.',
        en: 'Unlocks thoracic rotation to support both upper-body pushing and pulling.',
        pt: 'Melhora a mobilidade torácica para empurrar e puxar com segurança.',
      },
      instructions: {
        de: [
          'Hand an den Hinterkopf legen und Ellenbogen kontrolliert ein- und ausrotieren.',
          'Blick folgt der Bewegung zur Decke.',
        ],
        en: [
          'Place one hand behind your head and rotate elbow inward then upward.',
          'Follow the elbow smoothly with your gaze.',
        ],
        pt: [
          'Apoie uma mão atrás da cabeça e gire o cotovelo para dentro e para cima.',
          'Acompanhe o movimento com o olhar.',
        ],
      },
      sets: 2,
      reps: { de: '10 / Seite', en: '10 / side', pt: '10 / lado' },
      restSec: 20,
      notes: {
        de: 'Dynamische Wirbelsäulen-Mobilität',
        en: 'Dynamic thoracic spine mobility',
        pt: 'Mobilidade dinâmica torácica',
      },
    },
    {
      key: 'wu_dynamic_shoulder_cars',
      name: {
        de: 'Kontrollierte Schulter-Gelenkkreise (CARs)',
        en: 'Controlled Shoulder Articular Rotations (CARs)',
        pt: 'Rotações Articulares Controladas de Ombro (CARs)',
      },
      description: {
        de: 'Führt das Schultergelenk durch seinen vollen schmerzfreien Bewegungsradius.',
        en: 'Takes both shoulders through a full pain-free range of motion.',
        pt: 'Percorre toda a amplitude articular do ombro com controle.',
      },
      instructions: {
        de: [
          'Aufrecht stehen, Rumpf leicht anspannen.',
          'Einen Arm gestreckt vor dem Körper nach oben und im großen Bogen nach hinten führen.',
        ],
        en: [
          'Stand tall with core braced.',
          'Sweep one straight arm overhead and slowly back through your full shoulder circle.',
        ],
        pt: [
          'Em pé com abdômen firme, eleve o braço estendido à frente e gire para trás em arco amplo.',
          'Mantenha o tronco imóvel durante todo o círculo.',
        ],
      },
      sets: 2,
      reps: { de: '6 / Seite', en: '6 / side', pt: '6 / lado' },
      restSec: 20,
      notes: {
        de: 'Voller Bewegungsradius ohne Ausweichen im Rumpf',
        en: 'Full range of motion without torso twist',
        pt: 'Amplitude máxima sem girar o tronco',
      },
    },
    {
      key: 'wu_inchworm_push_prep',
      name: {
        de: 'Inchworm mit Brustöffnung & Plank-Tap',
        en: 'Dynamic Inchworm & Scapular Plank Prep',
        pt: 'Minhoca Dinâmica com Prancha Escapular',
      },
      description: {
        de: 'Erhöht die Körpertemperatur und aktiviert Schultergürtel sowie Rumpf.',
        en: 'Raises body temperature while activating the shoulder girdle and core.',
        pt: 'Eleva a temperatura corporal e ativa cintura escapular e core.',
      },
      instructions: {
        de: [
          'Aus dem Stand mit den Händen nach vorne in eine stabile Plank wandern.',
          'Schulterblätter zweimal aktiv durchdrücken und Hände wieder zu den Füßen zurückführen.',
        ],
        en: [
          'Walk hands forward from standing into a solid high plank.',
          'Perform two controlled scapular presses, then walk back to standing.',
        ],
        pt: [
          'Caminhe com as mãos até a prancha alta estável.',
          'Faça duas ativações escapulares e retorne caminhando até os pés.',
        ],
      },
      sets: 2,
      reps: { de: '8', en: '8', pt: '8' },
      restSec: 30,
      notes: {
        de: 'Ganzheitliche Oberkörper-Aktivierung',
        en: 'Complete upper-body warm-up primer',
        pt: 'Ativação completa de membros superiores',
      },
    },
  ],
  lower_body: [
    {
      key: 'wu_worlds_greatest_stretch',
      name: {
        de: 'Ausfallschritt mit Rumpfrotation (World’s Greatest Stretch)',
        en: 'World’s Greatest Stretch (Dynamic Lunge & Twist)',
        pt: 'Maior Alongamento do Mundo (Avanço com Rotação)',
      },
      description: {
        de: 'Dynamische Ganzkörper-Mobilität für Hüftbeuger, Adduktoren, Beinrückseite und Brustwirbelsäule.',
        en: 'Dynamic mobility flow opening hip flexors, hamstrings, groin, and thoracic spine.',
        pt: 'Fluxo dinâmico para flexores do quadril, posteriores, adutores e coluna torácica.',
      },
      instructions: {
        de: [
          'Großen Ausfallschritt nach vorne setzen, hinteres Bein gestreckt lassen.',
          'Inneren Ellenbogen Richtung Sprunggelenk senken und anschließend Arm weit nach oben aufdrehen.',
          'Bein im Wechsel zurücksetzen und kurz in die Beinrückseite dehnen.',
        ],
        en: [
          'Step into a long lunge keeping the back knee lifted and leg extended.',
          'Drop inside elbow toward the front ankle, then rotate and reach upward.',
          'Rock hips back briefly for a dynamic hamstring stretch before switching sides.',
        ],
        pt: [
          'Dê um passo longo à frente mantendo a perna de trás estendida.',
          'Aproxime o cotovelo interno do tornozelo e depois gire o braço abrindo o peito para o alto.',
          'Estenda levemente a perna da frente para alongar o posterior antes de trocar o lado.',
        ],
      },
      sets: 2,
      reps: { de: '6 / Seite', en: '6 / side', pt: '6 / lado' },
      restSec: 30,
      notes: {
        de: 'Flüssiger Wechsel links/rechts · Hüfte tief führen',
        en: 'Flow smoothly alternating left & right',
        pt: 'Alterne os lados de forma fluida',
      },
    },
    {
      key: 'wu_dynamic_leg_swings',
      name: {
        de: 'Dynamische Beinschwünge (Vor/Zurück & Seitlich)',
        en: 'Dynamic Leg Swings (Front-to-Back & Lateral)',
        pt: 'Balanços Dinâmicos de Perna (Frontal e Lateral)',
      },
      description: {
        de: 'Fördert die dynamische Dehnfähigkeit von Hüftbeugern, Beinbeugern und Adduktoren.',
        en: 'Dynamically stretches hip flexors, hamstrings, and adductors for squats and deadlifts.',
        pt: 'Alonga dinamicamente flexores, posteriores e adutores antes de agachamentos e terras.',
      },
      instructions: {
        de: [
          'Seitlich an einer Wand oder einem Rack leicht abstützen.',
          'Bein kontrolliert vor- und zurückschwingen, anschließend quer vor dem Körper pendeln.',
        ],
        en: [
          'Lightly steady yourself against a rack or wall.',
          'Swing each leg smoothly forward/backward, then across your body side-to-side.',
        ],
        pt: [
          'Apoie levemente uma mão na parede ou rack.',
          'Balance a perna para frente e para trás e depois lateralmente cruzando à frente.',
        ],
      },
      sets: 2,
      reps: { de: '12 / Seite', en: '12 / side', pt: '12 / lado' },
      restSec: 20,
      notes: {
        de: 'Amplitude schrittweise steigern, Rumpf stabil',
        en: 'Build range gradually while keeping torso tall',
        pt: 'Aumente a amplitude aos poucos mantendo o tronco firme',
      },
    },
    {
      key: 'wu_prying_goblet_ankle',
      name: {
        de: 'Tiefe Squat-Mobilisation & Sprunggelenk-Prep',
        en: 'Deep Squat Pry & Ankle Dorsiflexion Prep',
        pt: 'Agachamento Profundo de Mobilidade e Tornozelo',
      },
      description: {
        de: 'Bereitet Sprunggelenke, Knie und Hüfte optimal auf tiefe Kniebeugen vor.',
        en: 'Opens ankles, knees, and hips for clean bottom-position squat mechanics.',
        pt: 'Prepara tornozelos, joelhos e quadril para agachamentos profundos.',
      },
      instructions: {
        de: [
          'In eine tiefe Kniebeuge ohne Gewicht sinken und Knie mit den Ellenbogen sanft nach außen drücken.',
          'Knie abwechselnd leicht über die Zehenspitzen schieben, Fersen bleiben am Boden.',
        ],
        en: [
          'Sink into a deep bodyweight squat and gently pry knees open with your elbows.',
          'Shift weight slightly side-to-side over each ankle while keeping heels grounded.',
        ],
        pt: [
          'Desça em um agachamento profundo sem carga e empurre os joelhos suavemente para fora com os cotovelos.',
          'Transfira o peso entre os pés mantendo os calcanhares no chão.',
        ],
      },
      sets: 2,
      reps: { de: '8', en: '8', pt: '8' },
      restSec: 30,
      notes: {
        de: 'Fersen fest am Boden, aufrechte Brust',
        en: 'Keep heels planted and chest tall',
        pt: 'Calcanhares firmes no chão e peito aberto',
      },
    },
  ],
  core: [
    {
      key: 'wu_cat_cow_core',
      name: {
        de: 'Cat-Cow Wirbelsäulen-Mobilisation',
        en: 'Dynamic Cat-Cow Spine Mobility',
        pt: 'Mobilidade Dinâmica de Coluna (Gato-Vaca)',
      },
      description: {
        de: 'Mobilisiert Lenden- und Brustwirbelsäule vor Rumpfübungen.',
        en: 'Gently mobilizes lumbar and thoracic segments before core training.',
        pt: 'Mobiliza lombar e torácica antes do trabalho de core.',
      },
      instructions: {
        de: [
          'Im Vierfüßlerstand beim Ausatmen Wirbelsäule rund machen, beim Einatmen sanft strecken.',
        ],
        en: [
          'From tabletop, round your spine smoothly on exhale and gently extend on inhale.',
        ],
        pt: [
          'Em quatro apoios, arredonde a coluna na expiração e estenda suavemente na inspiração.',
        ],
      },
      sets: 2,
      reps: { de: '10', en: '10', pt: '10' },
      restSec: 20,
      notes: {
        de: 'Ruhige Atmung & Beckenkontrolle',
        en: 'Controlled pelvic tilt & steady breathing',
        pt: 'Controle pélvico e respiração fluida',
      },
    },
    {
      key: 'wu_dead_bug_primer',
      name: {
        de: 'Dynamischer Dead Bug (Core-Aktivierung)',
        en: 'Dynamic Dead Bug Core Primer',
        pt: 'Dead Bug Dinâmico (Ativação de Core)',
      },
      description: {
        de: 'Aktiviert die tiefe Bauchmuskulatur (Transversus) bei neutraler Lendenwirbelsäule.',
        en: 'Activates deep anterior core stabilizers while maintaining neutral pelvic alignment.',
        pt: 'Ativa estabilizadores profundos do abdômen com lombar neutra.',
      },
      instructions: {
        de: [
          'In Rückenlage Lendenwirbelsäule sanft Richtung Matte drücken.',
          'Gegenüberliegenden Arm und Bein kontrolliert strecken und dynamisch zurückführen.',
        ],
        en: [
          'Lie supine and gently press your lower back toward the floor.',
          'Extend opposite arm and leg slowly without letting your lower back arch.',
        ],
        pt: [
          'Deitado de costas, mantenha a lombar apoiada no colchonete.',
          'Estenda braço e perna opostos alternadamente sem arquear a lombar.',
        ],
      },
      sets: 2,
      reps: { de: '8 / Seite', en: '8 / side', pt: '8 / lado' },
      restSec: 20,
      notes: {
        de: 'Lendenwirbelsäule bleibt durchgehend stabil',
        en: 'Keep lower back anchored throughout',
        pt: 'Mantenha a lombar estável durante toda a série',
      },
    },
    {
      key: 'wu_bird_dog_rotation',
      name: {
        de: 'Bird-Dog & Hüftstreckung im Wechsel',
        en: 'Dynamic Bird-Dog & Hip Extension',
        pt: 'Perdigueiro Dinâmico (Bird-Dog)',
      },
      description: {
        de: 'Aktiviert Rückenstrecker, Gesäß und diagonale Rumpfspannung.',
        en: 'Primes posterior chain coordination and anti-rotation trunk stability.',
        pt: 'Ativa cadeia posterior e estabilidade antirrotacional do tronco.',
      },
      instructions: {
        de: [
          'Gegenüberliegenden Arm und Bein weit in die Länge strecken, Becken parallel zum Boden halten.',
        ],
        en: [
          'Reach opposite arm and leg long while keeping hips square to the floor.',
        ],
        pt: [
          'Estenda braço e perna opostos mantendo o quadril alinhado ao chão.',
        ],
      },
      sets: 2,
      reps: { de: '8 / Seite', en: '8 / side', pt: '8 / lado' },
      restSec: 20,
      notes: {
        de: 'Becken ruhig halten, kein Verdrehen',
        en: 'Keep pelvis square without twisting',
        pt: 'Mantenha a pelve estável sem girar',
      },
    },
  ],
  full_body: [
    {
      key: 'wu_jumping_jacks_pulse',
      name: {
        de: 'Jumping Jacks & Dynamisches Armschwingen',
        en: 'Jumping Jacks & Dynamic Arm Swings',
        pt: 'Polichinelos e Balanço Dinâmico de Braços',
      },
      description: {
        de: 'Bringt den Kreislauf in Schwung und erwärmt Schultern sowie Sprunggelenke.',
        en: 'Elevates heart rate while dynamically warming shoulders, hips, and calves.',
        pt: 'Eleva a frequência cardíaca aquecendo ombros, quadril e panturrilhas.',
      },
      instructions: {
        de: [
          'Lockere Jumping Jacks im gleichmäßigen Rhythmus ausführen.',
          'Weich auf den Fußballen landen, Schultern entspannt lassen.',
        ],
        en: [
          'Perform light jumping jacks at a crisp, steady rhythm.',
          'Land softly on the balls of your feet with relaxed shoulders.',
        ],
        pt: [
          'Execute polichinelos leves em ritmo constante.',
          'Aterrisse suavemente na ponta dos pés mantendo os ombros soltos.',
        ],
      },
      sets: 2,
      reps: { de: '20', en: '20', pt: '20' },
      restSec: 20,
      notes: {
        de: 'Puls sanft aufwärmen · Leichte Landung',
        en: 'Raise core temperature · Soft landings',
        pt: 'Elevar temperatura corporal · Pouso suave',
      },
    },
    {
      key: 'wu_worlds_greatest_fb',
      name: {
        de: 'World’s Greatest Stretch (Ausfallschritt + Rotation)',
        en: 'World’s Greatest Stretch (Lunge & Thoracic Twist)',
        pt: 'Maior Alongamento do Mundo (Avanço + Rotação)',
      },
      description: {
        de: 'Mobilisiert Hüfte, Beinrückseite und Brustwirbelsäule in einer fließenden Bewegung.',
        en: 'Simultaneously opens hips, hamstrings, and thoracic spine in one dynamic flow.',
        pt: 'Mobiliza quadril, posteriores e coluna torácica em um fluxo único.',
      },
      instructions: {
        de: [
          'Ausfallschritt setzen, Ellenbogen zum Boden senken und anschließend zur Decke aufdrehen.',
          'Flüssig zwischen rechter und linker Seite wechseln.',
        ],
        en: [
          'Lunge forward, drop inside elbow toward your ankle, then rotate open overhead.',
          'Alternate smoothly between left and right sides.',
        ],
        pt: [
          'Avance em passada longa, desça o cotovelo interno e gire abrindo o braço ao alto.',
          'Alterne os lados de forma contínua.',
        ],
      },
      sets: 2,
      reps: { de: '6 / Seite', en: '6 / side', pt: '6 / lado' },
      restSec: 25,
      notes: {
        de: 'Dynamische Ganzkörper-Mobilität',
        en: 'Dynamic full-body mobility sequence',
        pt: 'Sequência dinâmica de mobilidade global',
      },
    },
    {
      key: 'wu_inchworm_squat_flow',
      name: {
        de: 'Inchworm zu tiefer Squat-Mobilisation',
        en: 'Inchworm to Deep Squat Flow',
        pt: 'Minhoca com Agachamento Profundo',
      },
      description: {
        de: 'Kombiniert hintere Kette, Schulterstabilität und Hüftöffnung für Ganzkörper-Einheiten.',
        en: 'Links hamstring lengthening, shoulder stability, and squat mobility in one flow.',
        pt: 'Combina alongamento posterior, estabilidade de ombro e mobilidade de agachamento.',
      },
      instructions: {
        de: [
          'Mit den Händen aus dem Stand in die Plank wandern, kurz stabilisieren.',
          'Zurück zu den Füßen wandern und eine tiefe Bodyweight-Kniebeuge mit aufrechter Brust setzen.',
        ],
        en: [
          'Walk hands out to a plank, pause briefly with braced core, then walk back.',
          'Drop smoothly into a deep bodyweight squat before standing tall.',
        ],
        pt: [
          'Caminhe com as mãos até a prancha, estabilize o core e volte até os pés.',
          'Desça em um agachamento profundo com postura ereta antes de levantar.',
        ],
      },
      sets: 2,
      reps: { de: '6', en: '6', pt: '6' },
      restSec: 30,
      notes: {
        de: 'Perfekte Vorbereitung vor Verbundübungen',
        en: 'Prime movement flow before compound lifts',
        pt: 'Preparação ideal antes dos exercícios compostos',
      },
    },
  ],
};

export function resolveWarmupFocus(muscleGroupInput: string): WarmupFocusKey {
  const normalized = muscleGroupInput.trim().toLowerCase();
  if (!normalized) return 'full_body';

  const hasLower =
    /(bein|unterkörper|gesäß|po|quad|hamstring|kniebeuge|leg|glute|squat|calf|calves|perna|inferior|coxa)/.test(
      normalized
    );
  const hasPush =
    /(brust|schulter|trizeps|push|chest|shoulder|tricep|pec|press|peito|ombro|tríceps)/.test(
      normalized
    );
  const hasPull =
    /(rücken|lat|bizeps|pull|back|row|bicep|costas|dorsal|bíceps|puxar)/.test(normalized);
  const hasUpperGeneral = /(oberkörper|arme|upper|arms|superior|braço)/.test(normalized);
  const hasCore = /(core|rumpf|bauch|abs|abdom|plank)/.test(normalized);
  const hasFullBody = /(ganzkörper|athletik|full\s*body|total|kondition|corpo\s*inteiro)/.test(
    normalized
  );

  if (hasFullBody || (hasLower && (hasPush || hasPull || hasUpperGeneral))) {
    return 'full_body';
  }
  if (hasLower) return 'lower_body';
  if (hasPush && hasPull) return 'upper_body';
  if (hasPush) return 'upper_push';
  if (hasPull) return 'upper_pull';
  if (hasUpperGeneral) return 'upper_body';
  if (hasCore) return 'core';
  return 'full_body';
}

export function generateWarmupExercises(
  focusOrMuscleGroup: string | WarmupFocusKey,
  language: AppLanguage = 'de'
): { focus: WarmupFocusKey; exercises: WorkoutExercise[] } {
  const focus: WarmupFocusKey = (WARMUP_FOCUS_KEYS as string[]).includes(focusOrMuscleGroup)
    ? (focusOrMuscleGroup as WarmupFocusKey)
    : resolveWarmupFocus(focusOrMuscleGroup);

  const blueprints = WARMUP_BLUEPRINTS[focus];
  const stamp = Date.now().toString(36);

  const exercises: WorkoutExercise[] = blueprints.map((bp, idx) => ({
    id: `wu_${focus}_${idx + 1}_${stamp}`,
    libraryExerciseId: bp.key,
    name: bp.name[language],
    muscleGroup: 'Warm-up & Mobility',
    equipment: language === 'de' ? 'Körpergewicht' : language === 'pt' ? 'Peso corporal' : 'Bodyweight',
    description: bp.description[language],
    instructions: [...bp.instructions[language]],
    sets: bp.sets,
    reps: bp.reps[language],
    loadKg: 0,
    restSec: bp.restSec,
    notes: bp.notes[language],
    completed: false,
  }));

  return { focus, exercises };
}

export function isWarmupExercise(ex: Pick<WorkoutExercise, 'libraryExerciseId' | 'muscleGroup'>): boolean {
  return (
    ex.muscleGroup === 'Warm-up & Mobility' ||
    Boolean(ex.libraryExerciseId && ex.libraryExerciseId.startsWith('wu_'))
  );
}

export function prependWarmupToExercises(
  existing: WorkoutExercise[],
  warmupExercises: WorkoutExercise[]
): WorkoutExercise[] {
  const nonEmptyExisting = existing.filter((ex) => ex.name.trim().length > 0);
  const existingKeys = new Set(
    nonEmptyExisting.map((ex) => (ex.libraryExerciseId || ex.name.trim().toLowerCase()))
  );

  const uniqueWarmups = warmupExercises.filter((wu) => {
    const key = wu.libraryExerciseId || wu.name.trim().toLowerCase();
    return !existingKeys.has(key);
  });

  const merged = [...uniqueWarmups, ...nonEmptyExisting];
  return merged.slice(0, BLUEPRINT_LIMITS.MAX_EXERCISES);
}
