import type { PresetSubject } from './syllabusPresets';
import { english6, english7, english8, english9, languagePreset } from './cbseLanguagePresets';

// Chapter titles come from the current English-medium NCERT textbook catalogue.
// Codes are NCERT's book IDs. The chapter PDFs are referenced at the publisher.
type Book = readonly [title: string, code: string, chapters: string];
const entries = (chapters: string) => chapters.split(' | ');

function textbooks(subject: string, ...books: Book[]): PresetSubject {
  const grouped = books.flatMap(([title, code, chapters]) => entries(chapters).map((chapter, index) => ({
    chapter, title, source: 'https://ncert.nic.in/textbook/pdf/' + code + String(index + 1).padStart(2, '0') + '.pdf',
  })));
  return {
    subject, label: subject === 'Maths' ? 'Mathematics' : subject,
    chapters: grouped.map(({ chapter }) => chapter),
    sections: Object.fromEntries(grouped.map(({ chapter, title }) => [chapter, title])),
    chapterSources: Object.fromEntries(grouped.map(({ chapter, source }) => [chapter, source])),
  };
}

const literatureOnly = (english: PresetSubject): PresetSubject => ({
  ...english, chapters: english.chapters.filter((chapter) => ['Poorvi', 'Kaveri'].includes(english.sections?.[chapter] ?? '')),
});

const englishCore11 = languagePreset('English', 'English Core', {
  'Hornbill · Prose': entries('The Portrait of a Lady | We’re Not Afraid to Die… if We Can All Be Together | Discovering Tut: the Saga Continues | The Ailing Planet: the Green Movement’s Role | The Adventure | Silk Road'),
  'Hornbill · Poetry': entries('A Photograph | The Laburnum Top | The Voice of the Rain | Childhood | Father to Son'),
  'Hornbill · Writing Skills': entries('Note-making | Summarising | Sub-titling | Essay-writing | Letter-writing | Creative Writing'),
  Snapshots: entries('The Summer of the Beautiful White Horse | The Address | Mother’s Day | Birth | The Tale of Melon City'),
});

const englishCore12 = languagePreset('English', 'English Core', {
  'Flamingo · Prose': entries('The Last Lesson | Lost Spring | Deep Water | The Rattrap | Indigo | Poets and Pancakes | The Interview | Going Places'),
  'Flamingo · Poetry': entries('My Mother at Sixty-six | Keeping Quiet | A Thing of Beauty | A Roadside Stand | Aunt Jennifer’s Tigers'),
  Vistas: entries('The Third Level | The Tiger King | Journey to the End of the Earth | The Enemy | On the Face of It | Memories of Childhood'),
}, {
  'Memories of Childhood': ['The Cutting of My Long Hair', 'We Too Are Human Beings'],
});

export const ncertCurricula: Record<string, PresetSubject[]> = {
  'Class 6': [
    textbooks('Maths', ['Ganita Prakash', 'fegp1', 'Patterns in Mathematics | Lines and Angles | Number Play | Data Handling and Presentation | Prime Time | Perimeter and Area | Fractions | Playing with Constructions | Symmetry | The Other Side of Zero']),
    textbooks('Science', ['Curiosity', 'fecu1', 'The Wonderful World of Science | Diversity in the Living World | Mindful Eating: A Path to a Healthy Body | Exploring Magnets | Measurement of Length and Motion | Materials Around Us | Temperature and its Measurement | A Journey through States of Water | Methods of Separation in Everyday Life | Living Creatures: Exploring their Characteristics | Nature’s Treasures | Beyond Earth']),
    textbooks('Social Science', ['Exploring Society: India and Beyond', 'fees1', 'Locating Places on the Earth | Oceans and Continents | Landforms and Life | Timeline and Sources of History | India, That Is Bharat | The Beginnings of Indian Civilisation | India’s Cultural Roots | Unity in Diversity, or “Many in the One” | Family and Community | Grassroots Democracy — Part 1: Governance | Grassroots Democracy — Part 2: Local Government in Rural Areas | Grassroots Democracy — Part 3: Local Government in Urban Areas | The Value of Work | Economic Activities Around Us']),
    literatureOnly(english6),
    { ...textbooks('Hindi', ['मल्हार', 'fhml1', 'मातृभूमि | गोल | पहली बूँद | हार की जीत | रहीम के दोहे | मेरी माँ | जलाते चलो | सत्रिया और बिहू नृत्य | मैया मैं नहिं माखन खायो | परीक्षा | चेतक की वीरता | हिंद महासागर में छोटा-सा हिंदुस्तान | पेड़ की बात']), language: true },
  ],
  'Class 7': [
    textbooks('Maths',
      ['Ganita Prakash Part I', 'gegp1', 'Large Numbers Around Us | Arithmetic Expressions | A Peek Beyond the Point | Expressions using Letter-Numbers | Parallel and Intersecting Lines | Number Play | A Tale of Three Intersecting Lines | Working with Fractions'],
      ['Ganita Prakash Part II', 'gegp2', 'Geometric Twins | Operations with Integers | Finding Common Ground | Another Peek Beyond the Point | Connecting the Dots… | Constructions and Tilings | Finding the Unknown']),
    textbooks('Science', ['Curiosity', 'gecu1', 'The Ever-Evolving World of Science | Exploring Substances: Acidic, Basic, and Neutral | Electricity: Circuits and their Components | The World of Metals and Non-metals | Changes Around Us: Physical and Chemical | Adolescence: A Stage of Growth and Change | Heat Transfer in Nature | Measurement of Time and Motion | Life Processes in Animals | Life Processes in Plants | Light: Shadows and Reflections | Earth, Moon, and the Sun']),
    textbooks('Social Science',
      ['Exploring Society: India and Beyond Part I', 'gees1', 'Geographical Diversity of India | Understanding the Weather | Climates of India | New Beginnings: Cities and States | The Rise of Empires | The Age of Reorganisation | The Gupta Era: An Age of Tireless Creativity | How the Land Becomes Sacred | From the Rulers to the Ruled: Types of Governments | The Constitution of India — An Introduction | From Barter to Money | Understanding Markets'],
      ['Exploring Society: India and Beyond Part II', 'gees2', 'The Story of Indian Farming | India and Her Neighbours | Empires and Kingdoms: 6th to 10th Centuries | Turning Tides: 11th and 12th Centuries | India, a Home to Many | The State, the Government, and You | Infrastructure: Engine of India’s Development | Banks and the Magic of Finance']),
    literatureOnly(english7),
    { ...textbooks('Hindi', ['मल्हार', 'ghml1', 'माँ, कह एक कहानी | तीन बुद्धिमान | फूल और काँटा | पानी रे पानी | नहीं होना बीमार | गिरिधर कविराय की कुंडलियाँ | वर्षा-बहार | बिरजू महाराज से साक्षात्कार | चिड़िया | मीरा के पद']), language: true },
  ],
  'Class 8': [
    textbooks('Maths',
      ['Ganita Prakash Part I', 'hegp1', 'A Square and A Cube | Power Play | A Story of Numbers | Quadrilaterals | Number Play | We Distribute, Yet Things Multiply | Proportional Reasoning-1'],
      ['Ganita Prakash Part II', 'hegp2', 'Fractions in Disguise | The Baudhayana-Pythagoras Theorem | Proportional Reasoning-2 | Exploring Some Geometric Themes | Tales by Dots and Lines | Algebra Play | Area']),
    textbooks('Science', ['Curiosity', 'hecu1', 'Exploring the Investigative World of Science | The Invisible Living World: Beyond Our Naked Eye | Health: The Ultimate Treasure | Electricity: Magnetic and Heating Effects | Exploring Forces | Pressure, Winds, Storms, and Cyclones | Particulate Nature of Matter | Nature of Matter: Elements, Compounds, and Mixtures | The Amazing World of Solutes, Solvents, and Solutions | Light: Mirrors and Lenses | Keeping Time with the Skies | How Nature Works in Harmony | Our Home: Earth, a Unique Life Sustaining Planet']),
    textbooks('Social Science',
      ['Exploring Society: India and Beyond Part I', 'hees1', 'Natural Resources and Their Use | Reshaping India’s Political Map | The Rise of the Marathas | The Colonial Era in India | Universal Franchise and India’s Electoral System | The Parliamentary System: Legislature and Executive | Factors of Production'],
      ['Exploring Society: India and Beyond Part II', 'hees2', 'World Geography: Some Glimpses | India’s Long Road to Independence | A Journey Through Indian Architecture | The Role of the Judiciary in Our Society | Citizenship: Rights and Duties | Dynamics of Population | India’s Urban Landscape | Cultural Currents: 13th to 17th Centuries']),
    literatureOnly(english8),
    { ...textbooks('Hindi', ['मल्हार', 'hhml1', 'स्वदेश | दो गौरैया | एक आशीर्वाद | हरिद्वार | कबीर के दोहे | एक टोकरी भर मिट्टी | मत बाँधो | नए मेहमान | आदमी का अनुपात | तरुण के स्वप्न']), language: true },
  ],
  'Class 9': [
    textbooks('Maths',
      ['Ganita Manjari Part I', 'iemh1', 'Orienting Yourself: The Use of Coordinates | Introduction to Linear Polynomials | The World of Numbers | Exploring Algebraic Identities | I’m Up and Down, and Round and Round | Measuring Space: Perimeter and Area | The Mathematics of Maybe: Introduction to Probability | Predicting What Comes Next: Exploring Sequences and Progressions'],
      ['Ganita Manjari Part II', 'iemh2', 'Propositions and their Converses | How Quantities Combine: Understanding Data | The World of Algorithms | Quadrilaterals | Two Variables, One Line | Math of Space: Surface Area and Volume']),
    textbooks('Science', ['Exploration', 'iesc1', 'Exploration: Entering the World of Secondary Science | Cell: The Building Block of Life | Tissues in Action | Describing Motion Around Us | Exploring Mixtures and their Separation | How Forces Affect Motion | Work, Energy, and Simple Machines | Journey Inside the Atom | Atomic Foundations of Matter | Sound Waves: Characteristics and Applications | Reproduction: How Life Continues | Patterns in Life: Diversity and Classification | Earth as a System: Energy, Matter, and Life']),
    textbooks('Social Science',
      ['Understanding Society: India and Beyond Part I', 'iest1', 'Understanding Social Science | Shaping of the Earth’s Surface | Atmosphere and Climate | Early Humans and Beginning of Civilisation | State and Society up to 1000 CE | Democracy | Elections | Building Blocks in Economics: The Problem of Choice | The Price Puzzle: What Drives the Market'],
      ['Understanding Society: India and Beyond Part II', 'iest2', 'Oceans and Life | Life on Earth | Resistance and Resilience (1000–1700 CE) | Governance and Public Policy | Managing Your Personal Finances | From Ideas to Startups']),
    literatureOnly(english9),
    { ...textbooks('Hindi', ['गंगा', 'ihga1', 'दो बैलों की कथा | क्या लिखूँ? | संवादहीन | ऐसी भी बातें होती हैं | आखिरी चट्टान तक | रीढ़ की हड्डी | मैं और मेरा देश | पद | राम-लक्ष्मण-परशुराम संवाद | भारति, जय, विजय करे! | झाँसी की रानी | घर की याद']), language: true },
  ],
  'Class 11 (Science)': [
    textbooks('Physics',
      ['Physics Part I', 'keph1', 'Units and Measurements | Motion in a Straight Line | Motion in a Plane | Laws of Motion | Work, Energy and Power | System of Particles and Rotational Motion | Gravitation'],
      ['Physics Part II', 'keph2', 'Mechanical Properties of Solids | Mechanical Properties of Fluids | Thermal Properties of Matter | Thermodynamics | Kinetic Theory | Oscillations | Waves']),
    textbooks('Chemistry',
      ['Chemistry Part I', 'kech1', 'Some Basic Concepts of Chemistry | Structure of Atom | Classification of Elements and Periodicity in Properties | Chemical Bonding and Molecular Structure | Thermodynamics | Equilibrium'],
      ['Chemistry Part II', 'kech2', 'Redox Reactions | Organic Chemistry — Some Basic Principles and Techniques | Hydrocarbons']),
    textbooks('Maths', ['Mathematics', 'kemh1', 'Sets | Relations and Functions | Trigonometric Functions | Complex Numbers and Quadratic Equations | Linear Inequalities | Permutations and Combinations | Binomial Theorem | Sequences and Series | Straight Lines | Conic Sections | Introduction to Three Dimensional Geometry | Limits and Derivatives | Statistics | Probability']),
    textbooks('Biology', ['Biology', 'kebo1', 'The Living World | Biological Classification | Plant Kingdom | Animal Kingdom | Morphology of Flowering Plants | Anatomy of Flowering Plants | Structural Organisation in Animals | Cell: The Unit of Life | Biomolecules | Cell Cycle and Cell Division | Photosynthesis in Higher Plants | Respiration in Plants | Plant Growth and Development | Breathing and Exchange of Gases | Body Fluids and Circulation | Excretory Products and their Elimination | Locomotion and Movement | Neural Control and Coordination | Chemical Coordination and Integration']),
    englishCore11,
  ],
  'Class 11 (Commerce)': [
    textbooks('Accountancy',
      ['Financial Accounting Part I', 'keac1', 'Introduction to Accounting | Theory Base of Accounting | Recording of Transactions I | Recording of Transactions II | Bank Reconciliation Statement | Trial Balance and Rectification of Errors | Depreciation, Provisions and Reserves'],
      ['Financial Accounting Part II', 'keac2', 'Financial Statements I | Financial Statements II']),
    textbooks('Business Studies', ['Business Studies', 'kebs1', 'Business, Trade and Commerce | Forms of Business Organisation | Private, Public and Global Enterprises | Business Services | Emerging Modes of Business | Social Responsibilities of Business and Business Ethics | Formation of a Company | Sources of Business Finance | MSME and Business Entrepreneurship | Internal Trade | International Business']),
    textbooks('Economics',
      ['Statistics for Economics', 'kest1', 'Introduction | Collection of Data | Organisation of Data | Presentation of Data | Measures of Central Tendency | Correlation | Index Numbers | Use of Statistical Tools'],
      ['Indian Economic Development', 'keec1', 'Indian Economy on the Eve of Independence | Indian Economy 1950–1990 | Liberalisation, Privatisation and Globalisation: An Appraisal | Human Capital Formation in India | Rural Development | Employment: Growth, Informalisation and Other Issues | Environment and Sustainable Development | Comparative Development Experiences of India and Its Neighbours']),
    englishCore11,
  ],
  'Class 11 (Arts)': [
    textbooks('History', ['Themes in World History', 'kehs1', 'Writing and City Life | An Empire Across Three Continents | Nomadic Empires | The Three Orders | Changing Cultural Traditions | Displacing Indigenous Peoples | Paths to Modernisation']),
    textbooks('Political Science',
      ['Indian Constitution at Work', 'keps2', 'Constitution: Why and How? | Rights in the Indian Constitution | Election and Representation | Executive | Legislature | Judiciary | Federalism | Local Governments | Constitution as a Living Document | The Philosophy of the Constitution'],
      ['Political Theory', 'keps1', 'Political Theory: An Introduction | Freedom | Equality | Social Justice | Rights | Citizenship | Nationalism | Secularism']),
    textbooks('Geography',
      ['Fundamentals of Physical Geography', 'kegy2', 'Geography as a Discipline | The Origin and Evolution of the Earth | Interior of the Earth | Distribution of Oceans and Continents | Geomorphic Processes | Landforms and their Evolution | Composition and Structure of Atmosphere | Solar Radiation, Heat Balance and Temperature | Atmospheric Circulation and Weather Systems | Water in the Atmosphere | World Climate and Climate Change | Water (Oceans) | Movements of Ocean Water | Biodiversity and Conservation'],
      ['India: Physical Environment', 'kegy1', 'India — Location | Structure and Physiography | Drainage System | Climate | Natural Vegetation | Natural Hazards and Disasters'],
      ['Practical Work in Geography Part I', 'kegy3', 'Introduction to Maps | Map Scale | Latitude, Longitude and Time | Map Projections | Topographical Maps | Introduction to Remote Sensing']),
    textbooks('Sociology',
      ['Introducing Sociology', 'kesy1', 'Sociology and Society | Terms, Concepts and Their Use in Sociology | Understanding Social Institutions | Culture and Socialisation | Doing Sociology: Research Methods'],
      ['Understanding Society', 'kesy2', 'Social Structure, Stratification and Social Processes in Society | Social Change and Social Order in Rural and Urban Society | Environment and Society | Introducing Western Sociologists | Indian Sociologists']),
    englishCore11,
  ],
  'Class 12 (Science)': [
    textbooks('Physics',
      ['Physics Part I', 'leph1', 'Electric Charges and Fields | Electrostatic Potential and Capacitance | Current Electricity | Moving Charges and Magnetism | Magnetism and Matter | Electromagnetic Induction | Alternating Current | Electromagnetic Waves'],
      ['Physics Part II', 'leph2', 'Ray Optics and Optical Instruments | Wave Optics | Dual Nature of Radiation and Matter | Atoms | Nuclei | Semiconductor Electronics: Materials, Devices and Simple Circuits']),
    textbooks('Chemistry',
      ['Chemistry Part I', 'lech1', 'Solutions | Electrochemistry | Chemical Kinetics | The d- and f-Block Elements | Coordination Compounds'],
      ['Chemistry Part II', 'lech2', 'Haloalkanes and Haloarenes | Alcohols, Phenols and Ethers | Aldehydes, Ketones and Carboxylic Acids | Amines | Biomolecules']),
    textbooks('Maths',
      ['Mathematics Part I', 'lemh1', 'Relations and Functions | Inverse Trigonometric Functions | Matrices | Determinants | Continuity and Differentiability | Application of Derivatives'],
      ['Mathematics Part II', 'lemh2', 'Integrals | Application of Integrals | Differential Equations | Vector Algebra | Three Dimensional Geometry | Linear Programming | Probability']),
    textbooks('Biology', ['Biology', 'lebo1', 'Sexual Reproduction in Flowering Plants | Human Reproduction | Reproductive Health | Principles of Inheritance and Variation | Molecular Basis of Inheritance | Evolution | Human Health and Disease | Microbes in Human Welfare | Biotechnology: Principles and Processes | Biotechnology and its Applications | Organisms and Populations | Ecosystem | Biodiversity and Conservation']),
    englishCore12,
  ],
  'Class 12 (Commerce)': [
    textbooks('Accountancy',
      ['Accountancy Part I', 'leac1', 'Accounting for Partnership: Basic Concepts | Reconstitution of a Partnership Firm — Admission | Reconstitution of a Partnership Firm — Retirement or Death of a Partner | Dissolution of Partnership Firm'],
      ['Accountancy Part II', 'leac2', 'Accounting for Share Capital | Issue and Redemption of Debentures | Financial Statements of a Company | Analysis of Financial Statements | Accounting Ratios | Cash Flow Statement']),
    textbooks('Business Studies',
      ['Principles and Functions of Management', 'lebs1', 'Nature and Significance of Management | Principles of Management | Business Environment | Planning | Organising | Staffing | Directing | Controlling'],
      ['Business Finance and Marketing', 'lebs2', 'Financial Management | Marketing | Consumer Protection']),
    textbooks('Economics',
      ['Introductory Microeconomics', 'leec2', 'Introduction to Microeconomics | Theory of Consumer Behaviour | Production and Costs | The Theory of the Firm Under Perfect Competition | Market Equilibrium'],
      ['Introductory Macroeconomics', 'leec1', 'Introduction to Macroeconomics | National Income Accounting | Money and Banking | Determination of Income and Employment | Government Budget and the Economy | Open Economy Macroeconomics']),
    englishCore12,
  ],
  'Class 12 (Arts)': [
    textbooks('History',
      ['Themes in Indian History Part I', 'lehs1', 'Bricks, Beads and Bones | Kings, Farmers and Towns | Kinship, Caste and Class | Thinkers, Beliefs and Buildings'],
      ['Themes in Indian History Part II', 'lehs2', 'Through the Eyes of Travellers | Bhakti-Sufi Traditions | An Imperial Capital: Vijayanagara | Peasants, Zamindars and the State'],
      ['Themes in Indian History Part III', 'lehs3', 'Colonialism and the Countryside | Rebels and the Raj | Mahatma Gandhi and the Nationalist Movement | Framing the Constitution']),
    textbooks('Political Science',
      ['Contemporary World Politics', 'leps1', 'The End of Bipolarity | Contemporary Centres of Power | Contemporary South Asia | International Organisations | Security in the Contemporary World | Environment and Natural Resources | Globalisation'],
      ['Politics in India Since Independence', 'leps2', 'Challenges of Nation Building | Era of One-Party Dominance | Politics of Planned Development | India’s External Relations | Challenges to and Restoration of the Congress System | The Crisis of Democratic Order | Regional Aspirations | Recent Developments in Indian Politics']),
    textbooks('Geography',
      ['Fundamentals of Human Geography', 'legy1', 'Human Geography: Nature and Scope | The World Population: Distribution, Density and Growth | Human Development | Primary Activities | Secondary Activities | Tertiary and Quaternary Activities | Transport and Communication (Human Geography) | International Trade (Human Geography)'],
      ['India: People and Economy', 'legy2', 'Population: Distribution, Density, Growth and Composition | Human Settlements | Land Resources and Agriculture | Water Resources | Mineral and Energy Resources | Planning and Sustainable Development in Indian Context | Transport and Communication (India) | International Trade (India) | Geographical Perspective on Selected Issues and Problems'],
      ['Practical Work in Geography Part II', 'legy3', 'Data — Its Source and Compilation | Data Processing | Graphical Representation of Data | Spatial Information Technology']),
    textbooks('Sociology',
      ['Indian Society', 'lesy1', 'Introducing Indian Society | The Demographic Structure of the Indian Society | Social Institutions: Continuity and Change | The Market as a Social Institution | Patterns of Social Inequality and Exclusion | The Challenges of Cultural Diversity | Suggestions for Project Work'],
      ['Social Change and Development in India', 'lesy2', 'Structural Change | Cultural Change | The Constitution and Social Change | Change and Development in Rural Society | Change and Development in Industrial Society | Globalisation and Social Change | Mass Media and Communications | Social Movements']),
    englishCore12,
  ],
};
