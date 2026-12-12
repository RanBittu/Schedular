import type { SyllabusPresetPreferences } from '@/types/scheduler';
import type { SyllabusChapter } from '@/types/syllabus';
import { examPresetTopics } from './examPresetTopics';
import { olympiadPresets } from './olympiadPresets';
import { ncertCurricula } from './ncertCurricula';
import { english10, english10Communicative, english12, hindi10, hindi10CourseA } from './cbseLanguagePresets';

export interface PresetSubject {
  subject: string;
  label: string;
  chapters: string[];
  language?: boolean;
  sections?: Record<string, string>;
  topics?: Record<string, string[]>;
  chapterSources?: Record<string, string>;
}

export interface PresetPack {
  id: string;
  label: string;
  group: 'School classes' | 'Entrance and competitive exams';
  profile?: string;
  subjects: PresetSubject[];
  source?: { label: string; url: string };
  combinationLabel?: string;
  combinations?: { id: string; label: string; subjects: string[] }[];
}

function bookPreset(subject: string, books: Record<string, string>): PresetSubject {
  const entries = Object.entries(books).flatMap(([book, titles]) => titles.split(' | ').map((title) => [title, book] as const));
  return { subject, label: subject, chapters: entries.map(([title]) => title), sections: Object.fromEntries(entries) };
}

export const class10Subjects: PresetSubject[] = [
  { subject: 'Maths', label: 'Mathematics', chapters: [
    'Real Numbers', 'Polynomials', 'Pair of Linear Equations in Two Variables', 'Quadratic Equations',
    'Arithmetic Progressions', 'Triangles', 'Coordinate Geometry', 'Introduction to Trigonometry',
    'Some Applications of Trigonometry', 'Circles', 'Areas Related to Circles', 'Surface Areas and Volumes',
    'Statistics', 'Probability',
  ] },
  { subject: 'Science', label: 'Science', chapters: [
    'Chemical Reactions and Equations', 'Acids, Bases and Salts', 'Metals and Non-metals', 'Carbon and Its Compounds',
    'Life Processes', 'Control and Coordination', 'How Do Organisms Reproduce?', 'Heredity',
    'Light – Reflection and Refraction', 'The Human Eye and the Colourful World', 'Electricity',
    'Magnetic Effects of Electric Current', 'Our Environment',
  ] },
  { ...bookPreset('Social Science', {
    'India and the Contemporary World II': 'The Rise of Nationalism in Europe | Nationalism in India | The Making of a Global World | The Age of Industrialisation (periodic assessment) | Print Culture and the Modern World',
    'Contemporary India II': 'Resources and Development | Forest and Wildlife Resources | Water Resources | Agriculture | Minerals and Energy Resources | Manufacturing Industries | Lifelines of National Economy (map work)',
    'Democratic Politics II': 'Power Sharing | Federalism | Gender, Religion and Caste | Political Parties | Outcomes of Democracy',
    'Understanding Economic Development': 'Development | Sectors of the Indian Economy | Money and Credit | Globalisation and the Indian Economy',
    'Project work': 'Social Science enrichment project',
  }), topics: {
    'The Making of a Global World': ['Early global contacts and trade (board exam, subtopics 1–1.3)', 'Later developments (interdisciplinary project)'],
    'Globalisation and the Indian Economy': ['Meaning of globalisation (board exam)', 'Factors enabling globalisation (board exam)', 'Trade and fair globalisation (interdisciplinary project)'],
    'Nationalism in India': ['Congress sessions and Satyagraha locations (map work)', 'Jallianwala Bagh and Dandi (map work)'],
    'Resources and Development': ['Identify major soil regions (map work)'],
    'Water Resources': ['Locate and label the prescribed dams (map work)'],
    Agriculture: ['Rice and wheat areas (map work)', 'Main crop-producing states (map work)'],
    'Minerals and Energy Resources': ['Iron ore and coal mines (map work)', 'Oil fields (map work)', 'Thermal and nuclear plants (map work)'],
    'Manufacturing Industries': ['Cotton textile centres (map work)', 'Iron and steel plants (map work)', 'Software technology parks (map work)'],
    'Lifelines of National Economy (map work)': ['Major seaports', 'International airports'],
    'Social Science enrichment project': ['Choose Consumer Rights, Social Issues or Sustainable Development'],
  } },
  english10,
  hindi10,
  { subject: 'IT-402', label: 'Information Technology (402)', chapters: [
    'Communication Skills', 'Self-Management Skills', 'ICT Skills', 'Entrepreneurial Skills', 'Green Skills',
    'Digital Documentation (Advanced)', 'Electronic Spreadsheet (Advanced)', 'Database Management System',
    'Maintain Healthy, Safe and Secure Working Environment',
  ] },
];

function subjects(entries: Record<string, string>): PresetSubject[] {
  return Object.entries(entries).map(([subject, chapters]) => ({
    subject, label: subject === 'Maths' ? 'Mathematics' : subject, chapters: chapters.split(' | '),
  }));
}

const science12 = [
  bookPreset('Physics', {
    'Physics Part I': 'Electrostatics | Current electricity | Magnetic fields | Electromagnetic induction | Alternating current | Electromagnetic waves',
    'Physics Part II': 'Ray and wave optics | Quantum effects | Atoms and nuclei | Semiconductors',
  }),
  bookPreset('Chemistry', {
    'Chemistry Part I': 'Solutions | Electrochemistry | Reaction kinetics | Transition elements | Coordination chemistry',
    'Chemistry Part II': 'Organic halides | Alcohols and ethers | Carbonyl compounds and acids | Amines | Biomolecules',
  }),
  { ...bookPreset('Maths', {
    'Mathematics Part I': 'Relations and functions | Inverse trigonometry | Matrices and determinants | Continuity and differentiation | Applications of derivatives',
    'Mathematics Part II': 'Integration and its applications | Differential equations | Vectors and 3D geometry | Linear programming | Probability',
  }), label: 'Mathematics' },
  ...subjects({ Biology: 'Plant and human reproduction | Inheritance and molecular genetics | Evolution | Health and disease | Microbiology | Biotechnology | Ecology and conservation' }),
  english12,
];

const scienceDomains = [
  { id: 'mpc', label: 'MPC (Maths, Physics, Chemistry)', subjects: ['Maths', 'Physics', 'Chemistry', 'English'] },
  { id: 'bipc', label: 'BiPC (Biology, Physics, Chemistry)', subjects: ['Biology', 'Physics', 'Chemistry', 'English'] },
  { id: 'pcmb', label: 'PCMB (Physics, Chemistry, Maths, Biology)', subjects: ['Physics', 'Chemistry', 'Maths', 'Biology', 'English'] },
];

const schoolPack = (level: string, entries: PresetSubject[]): PresetPack => ({
  id: level, label: 'CBSE ' + level + ' (NCERT)', group: 'School classes', profile: level, subjects: entries,
  ...(level.endsWith('(Science)') ? { combinationLabel: 'Science domain', combinations: scienceDomains } : {}),
  ...(level === 'Class 10' ? {} : { source: { label: 'NCERT textbook catalogue', url: 'https://ncert.nic.in/textbook.php' } }),
});
const examPack = (id: string, label: string, entries: PresetSubject[], profile = label): PresetPack => ({
  id, label, group: 'Entrance and competitive exams', profile,
  subjects: entries.map((item) => {
    const topics = examPresetTopics[id]?.[item.subject];
    return topics ? { ...item, topics: { ...item.topics, ...topics } } : item;
  }),
});

const aptitude = 'Number properties | Ratios and percentages | Averages | Rates and work | Data interpretation';
const reasoning = 'Patterns and series | Arrangements | Syllogisms | Coding and decoding | Deductive reasoning';
const comprehension = 'Passage comprehension | Vocabulary in context | Sentence structure | Summaries';
const awareness = 'Current affairs | Indian polity and economy | Geography and history | General science';

export const syllabusPresetPacks = [
  ...Object.entries(ncertCurricula).flatMap(([level, entries]) =>
    level === 'Class 11 (Science)' ? [schoolPack('Class 10', class10Subjects), schoolPack(level, entries)]
      : [schoolPack(level, entries)]),
  examPack('jee', 'JEE Main & Advanced', subjects({
    Physics: 'Units and measurement | Kinematics | Forces and momentum | Work, energy and power | Rotation | Gravitation | Solids and fluids | Thermodynamics and kinetic theory | Oscillations and waves | Electrostatics | Current electricity | Magnetism and induction | Alternating current and electromagnetic waves | Optics | Modern physics | Electronic devices and experimental skills',
    Chemistry: 'Stoichiometry | Atomic structure | Chemical bonding | Thermodynamics | Solutions | Equilibrium | Redox and electrochemistry | Chemical kinetics | Periodicity | Main-group elements | Transition and inner-transition elements | Coordination chemistry | Organic principles and isomerism | Hydrocarbons | Organic halides | Oxygen-containing compounds | Nitrogen-containing compounds | Biomolecules | Practical chemistry',
    Maths: 'Sets, relations and functions | Complex numbers and quadratics | Matrices and determinants | Permutations and combinations | Binomial theorem | Sequences and series | Limits, continuity and differentiation | Applications of derivatives | Integral calculus | Differential equations | Coordinate geometry | Three-dimensional geometry | Vector algebra | Statistics and probability | Trigonometry',
  }), 'JEE (Main & Advanced)'),
  examPack('neet', 'NEET-UG', subjects({
    Physics: 'Measurement | Kinematics | Laws of motion | Work and energy | Rotational motion | Gravitation | Solids and fluids | Thermodynamics | Kinetic theory | Oscillations and waves | Electrostatics | Current electricity | Magnetism | Electromagnetic induction and AC | Electromagnetic waves | Optics | Matter and radiation | Atoms and nuclei | Electronic devices | Experimental skills',
    Chemistry: 'Chemical calculations | Atomic structure | Chemical bonds | Thermodynamics | Solutions | Equilibrium | Redox and electrochemistry | Kinetics | Periodic classification | Main-group chemistry | Transition and inner-transition elements | Coordination compounds | Organic laboratory methods | Foundations of organic chemistry | Hydrocarbons | Halogen derivatives | Oxygen-containing organics | Nitrogen-containing organics | Biomolecules | Practical chemistry',
    Biology: 'Biological diversity | Structure of plants and animals | Cell biology | Plant physiology | Human physiology | Reproduction | Genetics and evolution | Human welfare | Biotechnology | Ecology',
  })),
  { ...examPack('cuet', 'CUET-UG', [
    ...subjects({ English: comprehension, 'General Aptitude': aptitude + ' | ' + awareness + ' | Logical reasoning' }),
    ...science12.filter(({ subject }) => subject !== 'English'),
    ...subjects({
      Accountancy: 'Partnership accounts | Company accounts | Financial statements | Computerised accounting',
      'Business Studies': 'Principles of management | Financial management | Marketing | Consumer protection',
      Economics: 'Macroeconomic aggregates | Money and banking | Government budget | Indian economic development',
      History: 'Archaeology and sources | Ancient and medieval societies | Colonial India | Nationalism',
      'Political Science': 'Contemporary world politics | Independent India | Government and institutions',
      Geography: 'Human geography | Population and settlements | Resources | Transport and trade',
    }),
  ], 'CUET'), combinations: [
    { id: 'pcm', label: 'Science (PCM)', subjects: ['English', 'General Aptitude', 'Physics', 'Chemistry', 'Maths'] },
    { id: 'pcb', label: 'Science (PCB)', subjects: ['English', 'General Aptitude', 'Physics', 'Chemistry', 'Biology'] },
    { id: 'commerce', label: 'Commerce', subjects: ['English', 'General Aptitude', 'Accountancy', 'Business Studies', 'Economics'] },
    { id: 'humanities', label: 'Humanities (Arts)', subjects: ['English', 'General Aptitude', 'History', 'Political Science', 'Geography'] },
  ] },
  examPack('upsc', 'UPSC Civil Services', subjects({
    'General Studies': 'Current affairs | Indian history | Indian and world geography | Polity and governance | Economic and social development | Environment and ecology | General science',
    CSAT: 'Comprehension | Logical and analytical reasoning | Decision-making | Basic numeracy | Data interpretation',
    'Mains Writing': 'Essay planning | Society and international relations | Economy and technology | Ethics and case studies',
  }), 'UPSC / Civil Services'),
  examPack('gate-cs', 'GATE Computer Science (CS)', subjects({
    'General Aptitude': 'Verbal aptitude | Quantitative aptitude | Analytical reasoning | Spatial aptitude',
    'Engineering Mathematics': 'Discrete mathematics | Linear algebra | Calculus | Probability and statistics',
    'Computer Science': 'Digital logic | Computer architecture | Programming and data structures | Algorithms | Theory of computation | Compiler design | Operating systems | Databases | Computer networks',
  }), 'GATE'),
  examPack('gate-me', 'GATE Mechanical Engineering (ME)', subjects({
    'General Aptitude': 'Verbal aptitude | Quantitative aptitude | Analytical reasoning | Spatial aptitude',
    'Engineering Mathematics': 'Linear algebra | Calculus | Differential equations | Probability | Numerical methods',
    'Mechanical Engineering': 'Engineering mechanics | Mechanics of materials | Machine design | Dynamics and vibrations | Fluids | Thermodynamics | Heat transfer | Manufacturing | Industrial engineering',
  }), 'GATE'),
  examPack('cat', 'CAT / MBA', subjects({
    VARC: comprehension + ' | Paragraph ordering', DILR: 'Tables and charts | Caselets | Arrangements | Networks | Games and tournaments',
    'Quantitative Ability': aptitude + ' | Algebra | Geometry and mensuration | Counting',
  })),
  examPack('clat', 'CLAT-UG', subjects({
    English: comprehension, 'Current Affairs and GK': 'National and international affairs | Arts and culture | Historical events',
    'Legal Reasoning': 'Identifying rules | Applying principles to facts | Evaluating exceptions',
    'Logical Reasoning': 'Arguments and assumptions | Inference | Strengthening and weakening arguments',
    'Quantitative Techniques': 'Ratios and percentages | Basic algebra | Mensuration | Data interpretation',
  }), 'CLAT'),
  examPack('nda', 'NDA & NA', subjects({
    Maths: 'Algebra | Matrices and determinants | Trigonometry | Coordinate geometry | Calculus | Differential equations | Vectors | Statistics and probability',
    English: comprehension + ' | Grammar and usage',
    'General Knowledge': 'Physics and chemistry | General science | History and polity | Geography | Current events',
  }), 'NDA'),
  examPack('ca-foundation', 'CA Foundation', subjects({
    Accounting: 'Accounting concepts | Journal and ledger | Inventories | Depreciation | Final accounts | Partnership and company accounts',
    'Business Laws': 'Contract law | Sale of goods | Partnership and LLP | Company law | Negotiable instruments',
    'Quantitative Aptitude': aptitude + ' | Business mathematics | Logical reasoning | Statistics',
    'Business Economics': 'Demand and supply | Production and costs | Market structures | National income | Public finance | Money and trade',
  }), 'CA Foundation / Inter'),
  examPack('ca-inter', 'CA Intermediate', subjects({
    'Advanced Accounting': 'Accounting standards | Company accounts | Amalgamation | Consolidation',
    'Corporate and Other Laws': 'Company law | LLP law | Interpretation of statutes',
    Taxation: 'Income tax | Goods and services tax',
    'Cost and Management Accounting': 'Cost concepts | Costing methods | Budgeting | Standard costing',
    'Auditing and Ethics': 'Audit planning | Evidence | Reporting | Professional ethics',
    'Financial and Strategic Management': 'Financing decisions | Capital budgeting | Working capital | Strategy',
  }), 'CA Foundation / Inter'),
  examPack('ssc', 'SSC CGL', subjects({
    Reasoning: reasoning, 'General Awareness': awareness, 'Quantitative Aptitude': aptitude + ' | Algebra | Geometry and trigonometry',
    English: comprehension + ' | Error correction', 'Computer Knowledge': 'Computer basics | Office applications | Internet and networking',
  }), 'SSC / Banking'),
  examPack('banking', 'Banking (IBPS PO)', subjects({
    Reasoning: reasoning + ' | Seating puzzles', 'Quantitative Aptitude': aptitude + ' | Data sufficiency',
    English: comprehension + ' | Written communication', 'Banking Awareness': 'Banking and regulation | Financial services | Economic current affairs',
  }), 'SSC / Banking'),
  ...olympiadPresets.map(({ code, name, subjects: entries, source }) => ({
    ...examPack(code.toLowerCase(), code + ' · ' + name, entries, code), source,
  })),
  examPack('olympiad', 'School Olympiad skills', subjects({
    Maths: 'Number patterns | Algebraic thinking | Geometry | Combinatorics | Word problems',
    Science: 'Scientific reasoning | Observations and experiments | Interpreting graphs | Applying classroom concepts',
    'Logical Reasoning': reasoning,
  }), 'Olympiad / NTSE'),
] satisfies PresetPack[];

export function presetForProfile(grade: string, targetExam?: string) {
  const findPreset = (value: string) => {
    const key = value.trim().toLowerCase().replace(/\s+\(ncert\)$/, '').replace(/^cbse\s+|\s+cbse$/g, '');
    const name = key === 'nsjes' ? 'nsejs' : key;
    return syllabusPresetPacks.find((pack) => [pack.id, pack.label, pack.profile].some((item) => item?.toLowerCase() === name))
      ?? syllabusPresetPacks.find((pack) => /^(jee|neet)\b/.test(key) && key.startsWith(pack.id));
  };
  return (targetExam && findPreset(targetExam)) || findPreset(grade);
}

export function schoolPresetForProfile(grade: string, targetExam?: string) {
  const pack = presetForProfile(grade, targetExam);
  return pack?.group === 'School classes' ? pack : undefined;
}

export function subjectsForPreset(pack: PresetPack, preferences: SyllabusPresetPreferences = {}) {
  if (pack.group === 'Entrance and competitive exams' || pack.combinations) {
    const saved = preferences.presetSubjectSelections?.[pack.id];
    const selected = Array.isArray(saved) ? pack.subjects.filter(({ subject }) => saved.includes(subject)) : [];
    return selected.length ? selected : pack.subjects;
  }
  if (pack.id !== 'Class 10') return pack.subjects;
  return pack.subjects.map((subject) => {
    if (subject === hindi10 && preferences.class10HindiCourse === 'a') return hindi10CourseA;
    if (subject === english10 && preferences.class10EnglishCourse === 'communicative') return english10Communicative;
    return subject;
  });
}

export function presetSubjectMatches(name: string, preset: Pick<PresetSubject, 'subject' | 'label'>) {
  const normalized = name.trim().toLowerCase();
  return normalized === preset.subject.toLowerCase() || normalized === preset.label.toLowerCase()
    || (['maths', 'mathematics'].includes(normalized) && ['maths', 'mathematics'].includes(preset.subject.toLowerCase()));
}

export function defaultLanguageSubject(name: string) {
  return /^(english|hindi|sanskrit|french|german|spanish|urdu|bengali|tamil|telugu|marathi|punjabi|gujarati|kannada|malayalam)(?:\b|$)/i.test(name.trim())
    || /^(अंग्रेज़ी|हिन्दी|हिंदी|संस्कृत)$/.test(name.trim());
}

// Older checklists can use current book labels without adding or replacing saved chapters.
export function chaptersWithPresetSections(chapters: SyllabusChapter[], grade: string, targetExam?: string): SyllabusChapter[] {
  const pack = presetForProfile(grade, targetExam);
  if (!pack) return chapters;
  const sections = pack.subjects.flatMap((subject) => subject.sections
    ? [{ subject, byTitle: new Map(Object.entries(subject.sections).map(([title, section]) => [title.trim().toLowerCase(), section])) }]
    : []);
  if (!sections.length) return chapters;
  return chapters.map((chapter) => {
    if (chapter.section !== undefined) return chapter;
    const match = sections.find(({ subject }) => presetSubjectMatches(chapter.subject, subject));
    const section = match?.byTitle.get(chapter.title.trim().toLowerCase());
    return section ? { ...chapter, section } : chapter;
  });
}
