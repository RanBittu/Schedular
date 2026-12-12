import type { PresetSubject } from './syllabusPresets';

function syllabus(subject: string, units: Record<string, string[]>): PresetSubject & { topics: Record<string, string[]> } {
  return { subject, label: subject === 'Maths' ? 'Mathematics' : subject, chapters: Object.keys(units), topics: units };
}

const juniorPhysics = syllabus('Physics', {
  'Motion and forces': ['Motion graphs and acceleration', 'Circular motion', 'Newton’s laws and momentum'],
  'Gravitation and flotation': ['Free fall, mass and weight', 'Pressure, buoyancy and relative density'],
  'Work, energy and sound': ['Work, power and conservation of energy', 'Waves, echoes and ultrasound'],
  'Electricity and magnetism': ['Current, potential and resistance', 'Series and parallel circuits', 'Electric power and heating', 'Magnetic fields, motors and induction', 'Generators, AC and domestic circuits'],
  Light: ['Reflection and spherical mirrors', 'Refraction and lenses', 'The human eye and vision correction', 'Dispersion and scattering'],
});

const juniorChemistry = syllabus('Chemistry', {
  'Matter and mixtures': ['States and changes of state', 'Solutions, colloids and suspensions', 'Separating mixtures'],
  'Atoms and molecules': ['Conservation of mass and constant proportions', 'Atomic models and structure', 'Molar mass, valency and chemical formulae', 'Isotopes and isobars'],
  'Chemical reactions': ['Balancing equations', 'Reaction types and redox'],
  'Acids, bases and salts': ['pH and neutralisation', 'Preparation and uses of common salts'],
  'Metals and nonmetals': ['Reactivity and ionic compounds', 'Extraction and corrosion'],
  'Carbon compounds': ['Bonding, hydrocarbons and functional groups', 'Reactions of organic compounds', 'Ethanol, ethanoic acid, soaps and detergents'],
  'Periodic classification': ['Early classifications', 'Modern periodic table and trends'],
});

const juniorBiology = syllabus('Biology', {
  'Cells, tissues and diversity': ['Cells and organelles', 'Plant and animal tissues', 'Classification and major groups'],
  'Life processes': ['Nutrition and respiration', 'Transport and excretion'],
  'Control and coordination': ['Plant hormones and tropisms', 'Nervous and endocrine systems'],
  'Reproduction and heredity': ['Sexual and asexual reproduction', 'Reproductive health', 'Mendelian inheritance and sex determination'],
  'Food production': ['Breeding and crop improvement', 'Soil nutrients, plant protection and organic farming'],
});

const juniorMaths = syllabus('Maths', {
  'Number systems and algebra': ['Real numbers and exponents', 'Prime factorisation and irrationality', 'Polynomials and identities', 'Sequences and progressions', 'Linear and quadratic equations'],
  'Coordinate geometry and geometry': ['Distance and section formulae', 'Lines, angles and Euclidean reasoning', 'Triangles, quadrilaterals and circles', 'Congruence, similarity and tangents'],
  'Trigonometry and mensuration': ['Trig ratios and identities', 'Heights and distances', 'Plane areas', 'Volume and surface area'],
  'Statistics and probability': ['Tables, graphs and averages', 'Sample spaces and events'],
});

const seniorMaths = syllabus('Maths', {
  'Mathematical foundations': ['Functions and trigonometry', 'Vectors and coordinate geometry', 'Differential and integral calculus', 'Probability and data interpretation'],
});

const seniorPhysics = syllabus('Physics', {
  'Mechanics and fluids': ['Measurement and experimental uncertainty', 'Kinematics and Newton’s laws', 'Work, energy and momentum', 'Rotational motion and gravitation', 'Elasticity and fluid dynamics'],
  'Thermal physics and waves': ['Heat and thermodynamics', 'Kinetic theory', 'Oscillations and wave motion'],
  'Electricity and magnetism': ['Electrostatics and capacitance', 'Current electricity', 'Magnetic fields and forces', 'Induction, AC and electromagnetic waves'],
  'Optics and modern physics': ['Geometric and wave optics', 'Matter waves and the photoelectric effect', 'Atomic and nuclear physics', 'Semiconductors and experimental skills'],
});

const seniorChemistry = syllabus('Chemistry', {
  'Physical chemistry': ['Stoichiometry and atomic structure', 'Chemical bonding', 'States of matter and solutions', 'Thermodynamics and equilibrium', 'Redox and electrochemistry', 'Chemical kinetics and surface chemistry'],
  'Inorganic chemistry': ['Periodicity', 'Hydrogen and main-group elements', 'Transition elements and coordination compounds', 'Metallurgy'],
  'Organic chemistry': ['Organic principles and stereochemistry', 'Hydrocarbons and halo compounds', 'Alcohols, phenols and ethers', 'Carbonyls and carboxylic acids', 'Nitrogen compounds', 'Biomolecules and polymers'],
  'Applied and practical chemistry': ['Mixture separation and purification', 'Qualitative and quantitative analysis', 'Environmental chemistry and everyday applications'],
});

const seniorBiology = syllabus('Biology', {
  'Diversity and organisation': ['Biological classification', 'Plant and animal diversity', 'Anatomy and tissues'],
  'Cells and physiology': ['Cell structure, biomolecules and cell division', 'Plant nutrition, transport and growth', 'Photosynthesis and respiration', 'Organ systems and homeostasis'],
  'Reproduction, genetics and evolution': ['Plant and animal reproduction', 'Inheritance and molecular genetics', 'Evolution and population genetics'],
  'Health, biotechnology and ecology': ['Health and immunity', 'Microbes and food production', 'Biotechnology principles and uses', 'Ecosystems, biodiversity and conservation'],
});

const hbcseSyllabus = { label: 'HBCSE Olympiad syllabus', url: 'https://olympiads.hbcse.tifr.res.in/syllabus/' };

export const olympiadPresets = [
  {
    code: 'IOQM', name: 'Indian Olympiad Qualifier in Mathematics', source: hbcseSyllabus,
    subjects: [syllabus('Maths', {
      Algebra: ['Polynomials and equations', 'Inequalities', 'Sequences and progressions', 'Binomial coefficients', 'Functional equations and complex numbers'],
      Geometry: ['Triangles, circles and quadrilaterals', 'Similarity and geometric constructions', 'Ceva’s and Menelaus’s theorems', 'Trigonometry and coordinate geometry'],
      Combinatorics: ['Counting techniques', 'Pigeonhole principle', 'Recurrences and elementary graph theory'],
      'Number theory': ['Divisibility and prime factorisation', 'Euclidean algorithm and greatest common divisors', 'Congruences and modular arithmetic', 'Fermat’s theorem and Euler’s function', 'Diophantine equations'],
    })],
  },
  {
    code: 'NSEJS', name: 'National Standard Examination in Junior Science', source: hbcseSyllabus,
    subjects: [
      { ...juniorPhysics, chapters: [...juniorPhysics.chapters, 'Energy resources'], topics: {
        ...juniorPhysics.topics, 'Energy resources': ['Renewable and non-renewable sources', 'Energy generation and conservation'],
      } },
      juniorChemistry,
      { ...juniorBiology, chapters: [...juniorBiology.chapters, 'Environment and natural resources'], topics: {
        ...juniorBiology.topics, 'Environment and natural resources': ['Air, water and soil', 'Pollution, ozone and waste', 'Natural cycles and ecosystems', 'Water, forest and wildlife conservation'],
      } },
      juniorMaths,
    ],
  },
  {
    code: 'SEHSS', name: 'Standard Examination in High School Science',
    source: { label: 'IAPT SEHSS syllabus', url: 'https://iapt.org.in/wp-content/uploads/Syllabus-for-SEHSS-26-Final.pdf' },
    subjects: [
      juniorPhysics, juniorChemistry,
      { ...juniorBiology, chapters: [...juniorBiology.chapters, 'Evolution'], topics: {
        ...juniorBiology.topics, Evolution: ['Origin of life', 'Evidence for evolution'],
      } },
      { ...juniorMaths, topics: {
        ...juniorMaths.topics,
        'Number systems and algebra': [...juniorMaths.topics['Number systems and algebra'], 'Recursive rules and fractals', 'The discriminant and quadratic applications'],
        'Trigonometry and mensuration': [...juniorMaths.topics['Trigonometry and mensuration'], 'Sectors, segments and Brahmagupta’s formula', 'Composite solids'],
        'Statistics and probability': [...juniorMaths.topics['Statistics and probability'], 'Grouped data and weighted averages', 'Empirical probability and tree diagrams'],
      } },
    ],
  },
  { code: 'NSEP', name: 'National Standard Examination in Physics', source: hbcseSyllabus, subjects: [seniorPhysics, seniorMaths] },
  { code: 'NSEC', name: 'National Standard Examination in Chemistry', source: hbcseSyllabus, subjects: [seniorChemistry, seniorMaths] },
  { code: 'NSEB', name: 'National Standard Examination in Biology', source: hbcseSyllabus, subjects: [seniorBiology, seniorMaths] },
  {
    code: 'NSEA', name: 'National Standard Examination in Astronomy', source: hbcseSyllabus,
    subjects: [syllabus('Astronomy', {
      'The sky and observations': ['Celestial sphere and coordinates', 'Time and seasons', 'Brightness and telescopes'],
      'The solar system': ['Planetary motion and Kepler’s laws', 'Earth, Moon, phases and eclipses', 'Planets and smaller bodies'],
      'Stars and galaxies': ['Distance and parallax', 'Stellar properties and evolution', 'The Milky Way and galaxies'],
    }), seniorPhysics, seniorMaths],
  },
];
