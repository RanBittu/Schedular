export const examPresetTopics: Record<string, Record<string, Record<string, string[]>>> = {
  upsc: {
    'General Studies': {
      'Current affairs': ['National issues', 'International developments', 'Government policies and programmes'],
      'Indian history': ['Ancient and medieval India', 'Modern India', 'Freedom movement', 'Art and culture'],
      'Indian and world geography': ['Physical geography', 'Resources', 'Population and settlements', 'Map practice'],
      'Polity and governance': ['Constitution and rights', 'Parliament and executive', 'Judiciary', 'Federalism and local government', 'Public policy'],
      'Economic and social development': ['Growth and employment', 'Inclusion and poverty', 'Demographics', 'Sustainable development'],
      'Environment and ecology': ['Ecosystems and biodiversity', 'Conservation', 'Climate change', 'Environmental institutions'],
      'General science': ['Science in everyday life', 'Health', 'Space and emerging technology'],
    },
    CSAT: {
      Comprehension: ['Main idea', 'Inference', 'Passage practice'],
      'Logical and analytical reasoning': ['Assumptions and conclusions', 'Arrangements and patterns'],
      'Decision-making': ['Situational judgement', 'Problem-solving exercises'],
      'Basic numeracy': ['Numbers and orders of magnitude', 'Percentages and ratios', 'Time, speed and work'],
      'Data interpretation': ['Tables', 'Charts and graphs', 'Data sufficiency'],
    },
    'Mains Writing': {
      'Essay planning': ['Outline and thesis', 'Evidence and examples', 'Timed essays'],
      'Society and international relations': ['Indian society and social justice', 'Governance', 'Bilateral and multilateral relations'],
      'Economy and technology': ['Growth and budgeting', 'Agriculture and infrastructure', 'Science and technology', 'Environment, disasters and security'],
      'Ethics and case studies': ['Ethical concepts and values', 'Integrity and probity', 'Case-study practice'],
    },
  },
  jee: {
    Physics: {
      Kinematics: ['Vectors and relative motion', 'Position, velocity and acceleration graphs', 'Projectile motion', 'Circular motion'],
      Rotation: ['Centre of mass', 'Torque and angular momentum', 'Moment of inertia', 'Rigid-body dynamics'],
      Optics: ['Mirrors and lenses', 'Prisms and optical instruments', 'Interference', 'Diffraction and polarisation'],
    },
    Chemistry: {
      Equilibrium: ['Chemical equilibrium', 'Acids and bases', 'Buffer solutions', 'Solubility equilibria'],
      'Organic principles and isomerism': ['Nomenclature', 'Stereochemistry', 'Electronic effects', 'Reaction intermediates'],
    },
    Maths: {
      'Integral calculus': ['Indefinite integrals', 'Definite integrals', 'Area under curves'],
      'Coordinate geometry': ['Straight lines', 'Circles', 'Parabolas', 'Ellipses and hyperbolas'],
    },
  },
  neet: {
    Physics: {
      Kinematics: ['Motion graphs', 'Vectors and relative velocity', 'Projectile motion', 'Circular motion'],
      Optics: ['Mirrors and lenses', 'Optical instruments', 'Interference', 'Diffraction and polarisation'],
    },
    Chemistry: {
      'Chemical bonds': ['Ionic and covalent bonds', 'Molecular shape and hybridisation', 'Molecular orbital theory', 'Hydrogen bonding'],
      'Redox and electrochemistry': ['Oxidation numbers and balancing', 'Electrochemical cells', 'Nernst equation', 'Conductance'],
    },
    Biology: {
      'Biological diversity': ['Classification and taxonomy', 'Plant groups', 'Animal groups'],
      'Human physiology': ['Breathing', 'Circulation', 'Excretion', 'Movement', 'Neural control', 'Hormonal control'],
      'Genetics and evolution': ['Mendelian inheritance', 'Molecular inheritance', 'Evolution and population genetics'],
      Ecology: ['Organisms and populations', 'Ecosystems', 'Biodiversity and conservation'],
    },
  },
  clat: {
    'Legal Reasoning': {
      'Applying principles to facts': ['Identify applicable facts', 'Apply the rule', 'Check exceptions'],
    },
    'Logical Reasoning': {
      'Arguments and assumptions': ['Premises and conclusions', 'Implicit assumptions', 'Counterarguments'],
    },
  },
  nda: {
    'General Knowledge': {
      'Physics and chemistry': ['Motion and energy', 'Electricity and light', 'Matter and chemical changes'],
      'History and polity': ['Freedom movement', 'Constitution', 'Government and citizenship'],
    },
  },
  ssc: {
    'Quantitative Aptitude': {
      'Geometry and trigonometry': ['Lines and triangles', 'Circles and mensuration', 'Ratios and identities', 'Heights and distances'],
    },
    'Computer Knowledge': {
      'Office applications': ['Word processing', 'Spreadsheets', 'Presentations'],
    },
  },
  banking: {
    Reasoning: { 'Seating puzzles': ['Linear arrangements', 'Circular arrangements', 'Floor and scheduling puzzles'] },
    'Banking Awareness': { 'Banking and regulation': ['Role of the central bank', 'Banking products', 'Payments systems'] },
  },
};
