export const STANDARD_SUBJECTS = [
  'Maths',
  'Science',
  'Social Science',
  'English',
  'Hindi',
  'Physics',
  'Chemistry',
  'Biology',
  'Computer Science',
  'IT-402',
  'History',
  'Geography',
  'Economics',
  'Sanskrit',
  'General',
] as const;

const SUBJECT_COLOR_MAP: Record<string, { bg: string; text: string; dot: string }> = {
  Maths: { bg: 'bg-[#E9EDC9]', text: 'text-[#3A422E]', dot: '#6B8E4E' },
  Science: { bg: 'bg-[#CCD5AE]/55', text: 'text-[#2B2D26]', dot: '#5F6B4E' },
  'Social Science': { bg: 'bg-[#FAEDCD]', text: 'text-[#6B4E2E]', dot: '#D4A373' },
  English: { bg: 'bg-[#E9EDC9]/75', text: 'text-[#4A523B]', dot: '#8D9968' },
  Hindi: { bg: 'bg-[#F5DFCA]', text: 'text-[#7A4A2A]', dot: '#C88D55' },
  Physics: { bg: 'bg-[#DDE5C3]', text: 'text-[#2F3B24]', dot: '#536A3E' },
  Chemistry: { bg: 'bg-[#F3E3CE]', text: 'text-[#6F4C28]', dot: '#C0834A' },
  Biology: { bg: 'bg-[#D6E2C5]', text: 'text-[#2B3D24]', dot: '#4D7242' },
  'Computer Science': { bg: 'bg-[#E5E0CC]', text: 'text-[#3C3828]', dot: '#7C7250' },
  'IT-402': { bg: 'bg-[#E5E0CC]', text: 'text-[#3C3828]', dot: '#7C7250' },
  History: { bg: 'bg-[#F5DFCA]', text: 'text-[#7A4A2A]', dot: '#B97845' },
  Geography: { bg: 'bg-[#DCE6CE]', text: 'text-[#324228]', dot: '#617F4E' },
  Economics: { bg: 'bg-[#FAEDCD]', text: 'text-[#6B4E2E]', dot: '#C5935A' },
  Sanskrit: { bg: 'bg-[#F3E3CE]', text: 'text-[#6F4C28]', dot: '#B67B48' },
  General: { bg: 'bg-[#F3EFE0]', text: 'text-[#4A4E3F]', dot: '#6B705C' },
};

export function getSubjectBadgeStyle(subject: string, color?: string) {
  const style = Object.prototype.hasOwnProperty.call(SUBJECT_COLOR_MAP, subject) ? SUBJECT_COLOR_MAP[subject] : {
    bg: 'bg-[#FAEDCD]',
    text: 'text-[#2B2D26]',
    dot: '#D4A373',
  };
  return { ...style, dot: color ?? style.dot };
}

export const subjectColors = [
  { name: 'Sage', hex: '#6B8E4E' }, { name: 'Moss', hex: '#8D9968' },
  { name: 'Terracotta', hex: '#C0834A' }, { name: 'Sand', hex: '#D4A373' },
  { name: 'Olive', hex: '#7C7250' }, { name: 'Clay', hex: '#B97873' },
  { name: 'Slate', hex: '#718C98' }, { name: 'Lilac', hex: '#9585A5' },
];
