import type { SyllabusChapter } from '@/types/syllabus';
import { presetSubjectMatches, syllabusPresetPacks, type PresetPack } from './syllabusPresets';

type ChaptersByNumber = Record<number, string>;
type Textbook = readonly [subject: string, code: string, chapters: ChaptersByNumber];

// Keys are the file numbers listed by NCERT. Multiple checklist titles can share a unit PDF.
const textbooks: Record<string, Textbook[]> = {
  'Class 6': [
    ['Maths', 'fegp1', {
      1: 'Number patterns | Patterns in Mathematics', 2: 'Lines and angles', 3: 'Whole numbers and operations | Number Play',
      4: 'Data handling | Data Handling and Presentation', 5: 'Factors and multiples | Prime Time',
      6: 'Perimeter and area', 7: 'Fractions', 10: 'Integers | The Other Side of Zero',
    }],
    ['Science', 'fecu1', {
      2: 'Living diversity | Diversity in the Living World', 3: 'Nutrition and health | Mindful Eating: A Path to a Healthy Body',
      4: 'Magnets | Exploring Magnets', 5: 'Measurement and motion | Measurement of Length and Motion',
      6: 'Materials | Materials Around Us', 8: 'Water and its states | A Journey through States of Water',
      11: 'Natural resources | Nature’s Treasures', 12: 'Earth and space | Beyond Earth',
    }],
    ['Social Science', 'fees1', {
      1: 'Maps and locations', 2: 'Landforms and oceans', 3: 'Landforms and oceans',
      4: 'Sources of history', 6: 'Early societies', 11: 'Local government', 12: 'Local government', 13: 'Work and livelihoods', 14: 'Work and livelihoods',
    }],
    ['English', 'fepr1', {
      1: 'A Bottle of Dew | The Raven and the Fox | Rama to the Rescue',
      2: 'The Unlikely Best Friends | A Friend’s Prayer | The Chair',
      3: 'Neem Baba | What a Bird Thought | Spices that Heal Us',
      4: 'Change of Heart | The Winner | Yoga—A Way of Life',
      5: 'Hamara Bharat—Incredible India! | The Kites | Ila Sachani: Embroidering Dreams with her Feet | National War Memorial',
    }],
  ],
  'Class 7': [
    ['Maths', 'gegp1', {
      3: 'Fractions and decimals | A Peek Beyond the Point', 4: 'Algebraic expressions | Expressions using Letter-Numbers',
      5: 'Lines and angles | Parallel and Intersecting Lines', 7: 'Triangles | A Tale of Three Intersecting Lines',
      8: 'Fractions and decimals | Working with Fractions',
    }],
    ['Maths', 'gegp2', { 2: 'Integers | Operations with Integers', 7: 'Equations | Finding the Unknown' }],
    ['Science', 'gecu1', {
      2: 'Acids and bases | Exploring Substances: Acidic, Basic, and Neutral',
      3: 'Electricity and light | Electricity: Circuits and their Components',
      5: 'Physical and chemical changes | Changes Around Us: Physical and Chemical',
      7: 'Heat | Heat Transfer in Nature', 8: 'Motion | Measurement of Time and Motion',
      9: 'Plant and animal nutrition | Respiration and transport | Life Processes in Animals',
      10: 'Plant and animal nutrition | Respiration and transport | Life Processes in Plants',
      11: 'Electricity and light | Light: Shadows and Reflections',
    }],
    ['Social Science', 'gees1', { 2: 'The atmosphere and water | Understanding the Weather', 9: 'Equality and government', 12: 'Media and markets | Understanding Markets' }],
    ['Social Science', 'gees2', { 3: 'Medieval societies | Empires and Kingdoms: 6th to 10th Centuries', 4: 'Medieval societies | Turning Tides: 11th and 12th Centuries', 5: 'Regional cultures | India, a Home to Many' }],
    ['English', 'gepr1', {
      1: 'The Day the River Spoke | Try Again | Three Days to See',
      2: 'Animals, Birds, and Dr. Dolittle | A Funny Man | Say the Right Thing',
      3: 'My Brother’s Great Invention | Paper Boats | North, South, East, West',
      4: 'The Tunnel | Travel | Conquering the Summit',
      5: 'A Homage to Our Brave Soldiers | My Dear Soldiers | Rani Abbakka',
    }],
  ],
  'Class 8': [
    // These checklists also contain chapters from the earlier NCERT Mathematics and Science books.
    ['Maths', 'hemh1', {
      1: 'Rational numbers', 2: 'Linear equations | Linear Equations in One Variable',
      3: 'Quadrilaterals | Understanding Quadrilaterals', 4: 'Graphs and data | Data Handling',
      5: 'Squares and cubes | Squares and Square Roots', 6: 'Squares and cubes | Cubes and Cube Roots',
      7: 'Comparing quantities', 8: 'Algebra and factorisation | Algebraic Expressions and Identities', 9: 'Mensuration',
      12: 'Algebra and factorisation | Factorisation', 13: 'Graphs and data | Introduction to Graphs',
    }],
    ['Science', 'hesc1', {
      1: 'Agriculture | Crop Production and Management', 2: 'Microorganisms | Microorganisms: Friend and Foe',
      3: 'Fuels and combustion | Coal and Petroleum', 4: 'Fuels and combustion | Combustion and Flame',
      5: 'Conservation | Conservation of Plants and Animals', 6: 'Reproduction and adolescence | Reproduction in Animals',
      7: 'Reproduction and adolescence | Reaching the Age of Adolescence', 8: 'Force and friction | Force and Pressure',
      9: 'Force and friction | Friction', 10: 'Sound', 11: 'Electricity and light | Chemical Effects of Electric Current',
      13: 'Electricity and light | Light',
    }],
    ['Social Science', 'hees1', { 1: 'Resources and industries | Natural Resources and Their Use', 4: 'Colonial India | The Colonial Era in India', 6: 'Parliament and courts | The Parliamentary System: Legislature and Executive' }],
    ['Social Science', 'hees2', { 2: 'The freedom movement | India’s Long Road to Independence', 4: 'Parliament and courts | The Role of the Judiciary in Our Society' }],
    ['Social Science', 'hess2', { 5: 'Revolt and resistance | When People Rebel' }],
    ['Social Science', 'hess3', { 1: 'The Constitution | The Indian Constitution', 8: 'Social justice | Law and Social Justice' }],
    ['English', 'hepr1', {
      1: 'The Wit that Won Hearts | A Concrete Example | Wisdom Paves the Way',
      2: 'A Tale of Valour: Major Somnath Sharma and the Battle of Badgam | Somebody’s Mother | Verghese Kurien—I Too Had a Dream',
      3: 'The Case of the Fifth Word | The Magic Brush of Dreams | Spectacular Wonders',
      4: 'The Cherry Tree | Harvest Hymn | Waiting for the Rain',
      5: 'Feathered Friend | Magnifying Glass | Bibha Chowdhuri: The Beam of Light that Lit the Path for Women in Indian Science',
    }],
  ],
  'Class 9': [
    ['Maths', 'iemh1', {
      1: 'Coordinate Geometry | Orienting Yourself: The Use of Coordinates',
      2: 'Introduction to Polynomials | Introduction to Linear Polynomials',
      3: 'Number System | The World of Numbers', 4: 'Exploring Algebraic Identities',
      5: 'Circles | I’m Up and Down, and Round and Round',
      6: 'Area and Perimeter | Measuring Space: Perimeter and Area',
      7: 'Introduction to Probability | The Mathematics of Maybe: Introduction to Probability',
      8: 'Sequences and Progressions | Predicting What Comes Next: Exploring Sequences and Progressions',
    }],
    ['Maths', 'iemh2', {
      1: 'Triangle Congruence | Propositions and their Converses', 2: 'Statistics | How Quantities Combine: Understanding Data', 4: 'Quadrilaterals',
      5: 'Linear Equations in Two Variables | Two Variables, One Line', 6: 'Surface Area and Volume | Math of Space: Surface Area and Volume',
    }],
    ['Science', 'iesc1', {
      2: 'Cells | Cell: The Building Block of Life', 3: 'Tissues | Tissues in Action', 4: 'Motion | Describing Motion Around Us',
      5: 'Exploring Mixtures and Their Separation', 6: 'Force and Laws of Motion | How Forces Affect Motion',
      7: 'Work, Energy and Simple Machines | Work, Energy, and Simple Machines', 8: 'Structure of an Atom | Journey Inside the Atom',
      9: 'Atoms and Molecules | Atomic Foundations of Matter', 10: 'Sound | Sound Waves: Characteristics and Applications',
      11: 'Reproduction | Reproduction: How Life Continues', 12: 'Diversity | Patterns in Life: Diversity and Classification',
      13: 'Earth as a System | Earth as a System: Energy, Matter, and Life',
    }],
    ['Social Science', 'iest1', {
      1: 'Understanding Social Science', 2: 'Shaping of the Earth’s Surface', 3: 'Atmosphere and Climate',
      4: 'Early Humans and Beginning of Civilisation', 5: 'State and Society up to 1000 CE', 6: 'Democracy',
      7: 'Elections', 8: 'Building Blocks in Economics', 9: 'The Price Puzzle',
    }],
    ['Social Science', 'iest2', {
      1: 'Oceans and Life', 2: 'Life on Earth', 3: 'Resistance and Resilience from 1000 to 1700 CE | Resistance and Resilience (1000–1700 CE)',
      4: 'Authority | Governance and Public Policy', 5: 'Smart Ways to Manage Your Finances | Managing Your Personal Finances', 6: 'From Ideas to Startups',
    }],
    ['English', 'iebe1', {
      1: 'How I Taught My Grandmother to Read | Bharat Our Land', 2: 'The Pot Maker | Gifts of Grace: Honouring Our Vocations',
      3: 'Winds of Change | Canvas of Soil', 4: 'Vitamin-M | I Cannot Remember My Mother',
      5: 'The World of Limitless Possibilities | Nine Gold Medals', 6: 'Twin Melodies | A Friend Found in Music',
      7: 'Carrier of Words | Words', 8: 'Follow That Dream | Believe in Yourself',
    }],
  ],
  'Class 10': [
    ['Maths', 'jemh1', {
      1: 'Real Numbers', 2: 'Polynomials', 3: 'Pair of Linear Equations in Two Variables', 4: 'Quadratic Equations',
      5: 'Arithmetic Progressions', 6: 'Triangles', 7: 'Coordinate Geometry', 8: 'Introduction to Trigonometry',
      9: 'Some Applications of Trigonometry', 10: 'Circles', 11: 'Areas Related to Circles',
      12: 'Surface Areas and Volumes', 13: 'Statistics', 14: 'Probability',
    }],
    ['Science', 'jesc1', {
      1: 'Chemical Reactions and Equations', 2: 'Acids, Bases and Salts', 3: 'Metals and Non-metals', 4: 'Carbon and Its Compounds',
      5: 'Life Processes', 6: 'Control and Coordination', 7: 'How Do Organisms Reproduce?', 8: 'Heredity',
      9: 'Light – Reflection and Refraction', 10: 'The Human Eye and the Colourful World', 11: 'Electricity',
      12: 'Magnetic Effects of Electric Current', 13: 'Our Environment',
    }],
    ['Social Science', 'jess1', {
      1: 'Resources and Development', 2: 'Forest and Wildlife Resources', 3: 'Water Resources', 4: 'Agriculture',
      5: 'Minerals and Energy Resources', 6: 'Manufacturing Industries', 7: 'Lifelines of National Economy (map work) | Lifelines of National Economy',
    }],
    ['Social Science', 'jess2', { 1: 'Development', 2: 'Sectors of the Indian Economy', 3: 'Money and Credit', 4: 'Globalisation and the Indian Economy' }],
    ['Social Science', 'jess3', {
      1: 'The Rise of Nationalism in Europe', 2: 'Nationalism in India', 3: 'The Making of a Global World',
      4: 'The Age of Industrialisation (periodic assessment) | The Age of Industrialisation', 5: 'Print Culture and the Modern World',
    }],
    ['Social Science', 'jess4', { 1: 'Power Sharing', 2: 'Federalism', 3: 'Gender, Religion and Caste', 4: 'Political Parties', 5: 'Outcomes of Democracy' }],
    ['English', 'jeff1', {
      1: 'A Letter to God | Dust of Snow | Fire and Ice', 2: 'Nelson Mandela: Long Walk to Freedom | A Tiger in the Zoo',
      3: 'Two Stories about Flying | How to Tell Wild Animals | The Ball Poem', 4: 'From the Diary of Anne Frank | Amanda!',
      5: 'Glimpses of India | The Trees', 6: 'Mijbil the Otter | Fog', 7: 'Madam Rides the Bus | The Tale of Custard the Dragon',
      8: 'The Sermon at Benares | For Anne Gregory', 9: 'The Proposal',
    }],
    ['English', 'jefp1', {
      1: 'A Triumph of Surgery', 2: 'The Thief’s Story', 3: 'The Midnight Visitor', 4: 'A Question of Trust',
      5: 'Footprints Without Feet', 6: 'The Making of a Scientist', 7: 'The Necklace', 8: 'Bholi', 9: 'The Book That Saved the Earth',
    }],
    ['English', 'jewe2', {
      1: 'Workbook unit 1', 2: 'Workbook unit 2', 3: 'Workbook unit 3', 4: 'Workbook unit 4',
      7: 'Workbook unit 7', 8: 'Workbook unit 8', 9: 'Workbook unit 9',
    }],
    ['Hindi', 'jhsp1', {
      1: 'साखी', 2: 'पद', 3: 'मनुष्यता', 4: 'पर्वत प्रदेश में पावस', 5: 'तोप', 6: 'कर चले हम फ़िदा', 7: 'आत्मत्राण',
      8: 'बड़े भाई साहब', 9: 'डायरी का एक पन्ना', 10: 'तताँरा-वामीरो कथा', 11: 'तीसरी कसम के शिल्पकार शैलेंद्र',
      12: 'अब कहाँ दूसरे के दुख से दुखी होने वाले', 13: 'पतझर में टूटी पत्तियाँ', 14: 'कारतूस',
    }],
    ['Hindi', 'jhsy1', { 1: 'हरिहर काका', 2: 'सपनों के-से दिन', 3: 'टोपी शुक्ला' }],
    ['Hindi Course A', 'jhks1', {
      1: 'सूरदास के पद', 2: 'राम-लक्ष्मण-परशुराम संवाद', 3: 'आत्मकथ्य', 4: 'उत्साह और अट नहीं रही है',
      5: 'यह दंतुरित मुसकान और फसल', 6: 'संगतकार', 7: 'नेताजी का चश्मा', 8: 'बालगोबिन भगत',
      9: 'लखनवी अंदाज़', 10: 'एक कहानी यह भी', 11: 'नौबतखाने में इबादत', 12: 'संस्कृति',
    }],
    ['Hindi Course A', 'jhkr1', { 1: 'माता का आँचल', 2: 'साना-साना हाथ जोड़ि', 3: 'मैं क्यों लिखता हूँ' }],
  ],
  'Class 11': [
    ['English', 'kehb1', {
      1: 'The Portrait of a Lady | A Photograph',
      2: 'We’re Not Afraid to Die… if We Can Be Together | We’re Not Afraid to Die… if We Can All Be Together',
      3: 'Discovering Tut: The Saga Continues | The Laburnum Top | The Voice of the Rain',
      4: 'The Ailing Planet: the Green Movement’s Role | Childhood', 5: 'The Adventure', 6: 'Silk Road | Father to Son',
      11: 'Note-making | Note-making and summary', 12: 'Summarising', 13: 'Sub-titling', 14: 'Essay-writing',
      15: 'Letter-writing', 16: 'Creative Writing',
    }],
    ['English', 'kesp1', { 1: 'The Summer of the Beautiful White Horse', 2: 'The Address', 3: 'Mother’s Day', 4: 'Birth', 5: 'The Tale of Melon City' }],
  ],
  'Class 12': [
    ['English', 'lefl1', {
      1: 'The Last Lesson', 2: 'Lost Spring', 3: 'Deep Water', 4: 'The Rattrap', 5: 'Indigo', 6: 'Poets and Pancakes',
      7: 'The Interview', 8: 'Going Places', 11: 'My Mother at Sixty-Six', 12: 'Keeping Quiet',
      13: 'A Thing of Beauty', 14: 'A Roadside Stand', 15: 'Aunt Jennifer’s Tigers',
    }],
    ['English', 'levt1', { 1: 'The Third Level', 2: 'The Tiger King', 3: 'Journey to the End of the Earth', 4: 'The Enemy', 5: 'On the Face of It', 6: 'Memories of Childhood' }],
  ],
};

const chapterKey = (title: string) => title.normalize('NFC').trim().toLowerCase()
  .replace(/[‘’]/g, "'").replace(/…/g, '...').replace(/[–—]/g, '-').replace(/\s+/g, ' ');

function linksForPack(pack: PresetPack) {
  const books = textbooks[pack.id.replace(/ \(.+\)$/, '')] ?? [];
  const lookup = new Map<string, Map<string, string[]>>();
  for (const [subject, code, chapters] of books) {
    const titles = lookup.get(subject) ?? new Map<string, string[]>();
    lookup.set(subject, titles);
    for (const [number, names] of Object.entries(chapters)) {
      const url = 'https://ncert.nic.in/textbook/pdf/' + code + number.padStart(2, '0') + '.pdf';
      for (const name of names.split(' | ')) {
        const key = chapterKey(name);
        titles.set(key, [...(titles.get(key) ?? []), url]);
      }
    }
  }
  for (const item of pack.subjects) {
    if (!item.chapterSources) continue;
    const titles = lookup.get(item.subject) ?? new Map<string, string[]>();
    lookup.set(item.subject, titles);
    for (const [title, source] of Object.entries(item.chapterSources)) {
      const key = chapterKey(title);
      titles.set(key, [source]);
    }
  }
  return ({ subject, title }: Pick<SyllabusChapter, 'subject' | 'title'>) => {
    const match = [...lookup].find(([name]) => presetSubjectMatches(subject, { subject: name, label: name }));
    return match?.[1].get(chapterKey(title)) ?? [];
  };
}

export function ncertChapterLinks(profilePack?: PresetPack, activePresetId?: string) {
  if (profilePack?.group !== 'School classes') return () => [];
  const resolvers = new Map<string, ReturnType<typeof linksForPack>>();
  return (chapter: Pick<SyllabusChapter, 'subject' | 'title' | 'presetId'>) => {
    const id = chapter.presetId ?? activePresetId;
    const importedPack = syllabusPresetPacks.find((preset) => preset.id === id);
    if (importedPack?.group === 'Entrance and competitive exams') return [];
    const pack = importedPack ?? profilePack;
    let resolve = resolvers.get(pack.id);
    if (!resolve) {
      resolve = linksForPack(pack);
      resolvers.set(pack.id, resolve);
    }
    return resolve(chapter);
  };
}
