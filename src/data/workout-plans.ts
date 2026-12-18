/**
 * Workout split defaults, exercise GIF map, date helpers, and mood/energy stage config
 * shared with the LifeTraker web app and Firestore `users/{uid}` document.
 */

export interface MuscleGroup {
  name: string;
  exercises: string[];
}

export interface WorkoutPlanDay {
  id?: number;
  label: string;
  muscles: MuscleGroup[];
}

export interface StageConfigItem {
  img: string;
  label: string;
  color: string;
}

export const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
export const DAYS_FULL = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export const DEFAULT_PLAN: Record<number, WorkoutPlanDay> = {
  1: {
    label: 'Chest & Triceps',
    muscles: [
      {
        name: 'Chest',
        exercises: [
          'Barbell Bench Press',
          'Incline Dumbbell Press',
          'Cable Chest Fly',
          'Decline Bench Press',
          'Dumbbell Pullover',
        ],
      },
      {
        name: 'Triceps',
        exercises: [
          'Tricep Pushdown',
          'Skull Crushers',
          'Overhead Tricep Extension',
          'Close Grip Bench Press',
          'Diamond Push-ups',
        ],
      },
    ],
  },
  2: {
    label: 'Back & Biceps',
    muscles: [
      {
        name: 'Back',
        exercises: [
          'Deadlift',
          'Lat Pulldown',
          'Bent Over Barbell Row',
          'Seated Cable Row',
          'Single Arm Dumbbell Row',
        ],
      },
      {
        name: 'Biceps',
        exercises: [
          'Barbell Curl',
          'Incline Dumbbell Curl',
          'Hammer Curl',
          'Concentration Curl',
          'Cable Curl',
        ],
      },
    ],
  },
  3: {
    label: 'Legs & Shoulders',
    muscles: [
      {
        name: 'Legs',
        exercises: [
          'Barbell Squat',
          'Romanian Deadlift',
          'Leg Press',
          'Leg Curl',
          'Calf Raises',
        ],
      },
      {
        name: 'Shoulders',
        exercises: [
          'Overhead Press',
          'Dumbbell Lateral Raise',
          'Front Raise',
          'Face Pulls',
          'Arnold Press',
        ],
      },
    ],
  },
  4: {
    label: 'Chest & Triceps',
    muscles: [
      {
        name: 'Chest',
        exercises: [
          'Barbell Bench Press',
          'Incline Dumbbell Press',
          'Cable Chest Fly',
          'Decline Bench Press',
          'Dumbbell Pullover',
        ],
      },
      {
        name: 'Triceps',
        exercises: [
          'Tricep Pushdown',
          'Skull Crushers',
          'Overhead Tricep Extension',
          'Close Grip Bench Press',
          'Diamond Push-ups',
        ],
      },
    ],
  },
  5: {
    label: 'Back & Biceps',
    muscles: [
      {
        name: 'Back',
        exercises: [
          'Deadlift',
          'Lat Pulldown',
          'Bent Over Barbell Row',
          'Seated Cable Row',
          'Single Arm Dumbbell Row',
        ],
      },
      {
        name: 'Biceps',
        exercises: [
          'Barbell Curl',
          'Incline Dumbbell Curl',
          'Hammer Curl',
          'Concentration Curl',
          'Cable Curl',
        ],
      },
    ],
  },
  6: {
    label: 'Legs & Shoulders',
    muscles: [
      {
        name: 'Legs',
        exercises: [
          'Barbell Squat',
          'Romanian Deadlift',
          'Leg Press',
          'Leg Curl',
          'Calf Raises',
        ],
      },
      {
        name: 'Shoulders',
        exercises: [
          'Overhead Press',
          'Dumbbell Lateral Raise',
          'Front Raise',
          'Face Pulls',
          'Arnold Press',
        ],
      },
    ],
  },
  0: { label: 'Rest Day', muscles: [] },
  7: {
    label: 'Full Body',
    muscles: [
      { name: 'Chest', exercises: ['Barbell Bench Press', 'Cable Chest Fly'] },
      { name: 'Back', exercises: ['Lat Pulldown', 'Bent Over Barbell Row'] },
      { name: 'Legs', exercises: ['Barbell Squat', 'Leg Press'] },
      { name: 'Shoulders', exercises: ['Overhead Press', 'Dumbbell Lateral Raise'] },
      { name: 'Biceps', exercises: ['Barbell Curl', 'Hammer Curl'] },
      { name: 'Triceps', exercises: ['Tricep Pushdown', 'Diamond Push-ups'] },
    ],
  },
};

export const FULL_BODY_MUSCLES: MuscleGroup[] = [
  { name: 'Chest', exercises: ['Barbell Bench Press', 'Cable Chest Fly'] },
  { name: 'Back', exercises: ['Lat Pulldown', 'Bent Over Barbell Row'] },
  { name: 'Legs', exercises: ['Barbell Squat', 'Leg Press'] },
  { name: 'Shoulders', exercises: ['Overhead Press', 'Dumbbell Lateral Raise'] },
  { name: 'Biceps', exercises: ['Barbell Curl', 'Hammer Curl'] },
  { name: 'Triceps', exercises: ['Tricep Pushdown', 'Diamond Push-ups'] },
];

export const ABS_MUSCLE: MuscleGroup = {
  name: 'Abs',
  exercises: ['Crunches', 'Leg Raises', 'Plank'],
};

export const PROGRESSIVE_MUSCLE: MuscleGroup = {
  name: 'Progressive',
  exercises: [
    'Back Squat (Heavy)',
    'Deadlift (Heavy)',
    'Overhead Press (Heavy)',
    'Weighted Pull-ups',
    'Barbell Row (Heavy)',
  ],
};

export const EXERCISE_GIFS: Record<string, string> = {
  'barbell bench press': 'https://fitnessprogramer.com/wp-content/uploads/2015/11/Barbell-Bench-Press.gif',
  'incline dumbbell press': 'https://fitnessprogramer.com/wp-content/uploads/2021/02/Incline-Dumbbell-Press.gif',
  'cable chest fly': 'https://fitnessprogramer.com/wp-content/uploads/2021/02/Cable-Crossover.gif',
  'decline bench press': 'https://fitnessprogramer.com/wp-content/uploads/2021/01/Decline-Barbell-Bench-Press.gif',
  'dumbbell pullover': 'https://fitnessprogramer.com/wp-content/uploads/2021/02/Dumbbell-Pullover.gif',
  'tricep pushdown': 'https://fitnessprogramer.com/wp-content/uploads/2021/02/Triceps-Pushdown.gif',
  'skull crushers': 'https://fitnessprogramer.com/wp-content/uploads/2021/02/Lying-Triceps-Extension.gif',
  'overhead tricep extension': 'https://fitnessprogramer.com/wp-content/uploads/2021/02/Dumbbell-Overhead-Triceps-Extension.gif',
  'close grip bench press': 'https://fitnessprogramer.com/wp-content/uploads/2021/02/Close-Grip-Bench-Press.gif',
  'diamond push-ups': 'https://fitnessprogramer.com/wp-content/uploads/2021/02/Diamond-Push-up.gif',
  deadlift: 'https://fitnessprogramer.com/wp-content/uploads/2021/02/Barbell-Deadlift.gif',
  'lat pulldown': 'https://fitnessprogramer.com/wp-content/uploads/2021/02/Lat-Pulldown.gif',
  'bent over barbell row': 'https://fitnessprogramer.com/wp-content/uploads/2021/02/Barbell-Bent-Over-Row.gif',
  'seated cable row': 'https://fitnessprogramer.com/wp-content/uploads/2021/02/Seated-Cable-Row.gif',
  'single arm dumbbell row': 'https://fitnessprogramer.com/wp-content/uploads/2021/02/Dumbbell-Row.gif',
  'barbell curl': 'https://fitnessprogramer.com/wp-content/uploads/2021/02/Barbell-Curl.gif',
  'incline dumbbell curl': 'https://fitnessprogramer.com/wp-content/uploads/2021/02/Incline-Dumbbell-Curl.gif',
  'hammer curl': 'https://fitnessprogramer.com/wp-content/uploads/2021/02/Dumbbell-Hammer-Curl.gif',
  'concentration curl': 'https://fitnessprogramer.com/wp-content/uploads/2015/11/Concentration-Curl.gif',
  'cable curl': 'https://fitnessprogramer.com/wp-content/uploads/2021/02/Cable-Curl.gif',
  'barbell squat': 'https://fitnessprogramer.com/wp-content/uploads/2021/01/Barbell-Squat.gif',
  'back squat': 'https://fitnessprogramer.com/wp-content/uploads/2021/01/Barbell-Squat.gif',
  'romanian deadlift': 'https://fitnessprogramer.com/wp-content/uploads/2021/02/Barbell-Romanian-Deadlift.gif',
  'leg press': 'https://fitnessprogramer.com/wp-content/uploads/2015/11/Leg-Press.gif',
  'leg curl': 'https://fitnessprogramer.com/wp-content/uploads/2021/02/Seated-Leg-Curl.gif',
  'calf raises': 'https://fitnessprogramer.com/wp-content/uploads/2021/02/Standing-Calf-Raise.gif',
  'overhead press': 'https://fitnessprogramer.com/wp-content/uploads/2021/02/Barbell-Overhead-Press.gif',
  'dumbbell lateral raise': 'https://fitnessprogramer.com/wp-content/uploads/2021/02/Dumbbell-Lateral-Raise.gif',
  'front raise': 'https://fitnessprogramer.com/wp-content/uploads/2021/02/Dumbbell-Front-Raise.gif',
  'face pulls': 'https://fitnessprogramer.com/wp-content/uploads/2021/02/Face-Pull.gif',
  'arnold press': 'https://fitnessprogramer.com/wp-content/uploads/2021/02/Arnold-Press.gif',
  crunches: 'https://fitnessprogramer.com/wp-content/uploads/2015/11/Crunch.gif',
  'leg raises': 'https://fitnessprogramer.com/wp-content/uploads/2021/02/Lying-Leg-Raise.gif',
  plank: 'https://fitnessprogramer.com/wp-content/uploads/2021/01/Plank.gif',
  'weighted pull-ups': 'https://fitnessprogramer.com/wp-content/uploads/2021/02/Pull-up.gif',
  'barbell row': 'https://fitnessprogramer.com/wp-content/uploads/2021/02/Barbell-Bent-Over-Row.gif',
};

export const DEFAULT_MOOD_STAGES: StageConfigItem[] = [
  { img: '/cats/cat1.jpg', label: 'I cannot even...', color: '#888888' },
  { img: '/cats/cat2.jpg', label: 'Dying inside lol', color: '#aaaaaa' },
  { img: '/cats/cat3.jpg', label: 'Do not talk to me', color: '#c8c8cc' },
  { img: '/cats/cat4.jpg', label: 'Too cool for this', color: '#c8f135' },
  { img: '/cats/cat5.jpg', label: "ABSOLUTE LEGEND — DON'T CARE", color: '#ff6b35' },
];

export const DEFAULT_ENERGY_STAGES: StageConfigItem[] = [
  { img: '/power/power1.png', label: 'Send a medic NOW', color: '#888888' },
  { img: '/power/power2.jpg', label: 'Running on nothing...', color: '#aaaaaa' },
  { img: '/power/power3.jpg', label: "Let's gooo!", color: '#c8c8cc' },
  { img: '/power/power4.jpg', label: 'ZORO MODE — Nothing can stop me', color: '#c8f135' },
  { img: '/power/power5.jpg', label: 'GEAR 5 — I AM INEVITABLE', color: '#ff6b35' },
];

export interface ExerciseSetEntry {
  s?: number;
  r?: number;
  w?: number;
  done?: boolean | null;
  customName?: string;
}

export function dateKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatFullDate(d: Date = new Date()): string {
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function getDayVol(dayMap?: Record<string, ExerciseSetEntry>): number {
  if (!dayMap) return 0;
  return Math.round(
    Object.keys(dayMap)
      .filter((k) => !['meta', 'customName', 'done'].includes(k))
      .reduce((sum, k) => {
        const v = dayMap[k];
        if (!v || typeof v !== 'object') return sum;
        return sum + (v.s || 0) * (v.r || 0) * (v.w || 0);
      }, 0)
  );
}

export function getExerciseGif(name: string): string {
  const clean = name
    .toLowerCase()
    .replace(/\(heavy\)/g, '')
    .replace(/\(light\)/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim();

  if (EXERCISE_GIFS[clean]) return EXERCISE_GIFS[clean];

  const hyphenated = clean.replace(/\s+/g, '-');
  return `https://fitnessprogramer.com/wp-content/uploads/2021/02/${hyphenated}.gif`;
}

export function resolveStageImageUrl(
  imgPath: string | undefined,
  websiteBaseUrl: string
): string | null {
  if (!imgPath) return null;
  if (
    imgPath.startsWith('http://') ||
    imgPath.startsWith('https://') ||
    imgPath.startsWith('data:')
  ) {
    return imgPath;
  }
  const base = websiteBaseUrl.replace(/\/+$/, '');
  const rel = imgPath.startsWith('/') ? imgPath : `/${imgPath}`;
  return `${base}${rel}`;
}

export function getStageIdx(value: number): number {
  if (value <= 20) return 0;
  if (value <= 40) return 1;
  if (value <= 60) return 2;
  if (value <= 80) return 3;
  return 4;
}

export function getHeroBgImage(planLabel?: string): string {
  const focusName = (planLabel || '').toLowerCase();
  if (focusName.includes('chest') || focusName.includes('push')) {
    return 'https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?q=80&w=600&auto=format&fit=crop';
  }
  if (focusName.includes('back') || focusName.includes('pull')) {
    return 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?q=80&w=600&auto=format&fit=crop';
  }
  if (focusName.includes('leg') || focusName.includes('squat')) {
    return 'https://images.unsplash.com/photo-1434596994896-0bae009710f4?q=80&w=600&auto=format&fit=crop';
  }
  return 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?q=80&w=600&auto=format&fit=crop';
}
