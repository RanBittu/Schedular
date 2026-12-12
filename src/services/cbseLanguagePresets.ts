import type { PresetSubject } from '@/services/syllabusPresets';

type Section = Record<string, string[]>;
export function languagePreset(subject: string, label: string, sections: Section, topics?: PresetSubject['topics']): PresetSubject {
  const entries = Object.entries(sections).flatMap(([section, titles]) => titles.map((title) => [title, section] as const));
  return { subject, label, language: true, chapters: entries.map(([title]) => title), sections: Object.fromEntries(entries), topics };
}

const reading = ['Unseen discursive passage', 'Unseen case-based passage and data interpretation'];
const listening = ['Listening comprehension', 'Speaking and discussion'];

export const english10 = languagePreset('English', 'English Language and Literature', {
  Reading: reading,
  Grammar: ['Determiners', 'Tenses', 'Modals', 'Subject–verb agreement', 'Reported speech', 'Grammar practice in context'],
  Writing: ['Formal letter', 'Analytical paragraph'],
  'First Flight · Prose and drama': [
    'A Letter to God', 'Nelson Mandela: Long Walk to Freedom', 'Two Stories about Flying', 'From the Diary of Anne Frank',
    'Glimpses of India', 'Mijbil the Otter', 'Madam Rides the Bus', 'The Sermon at Benares', 'The Proposal',
  ],
  'First Flight · Poetry': [
    'Dust of Snow', 'Fire and Ice', 'A Tiger in the Zoo', 'How to Tell Wild Animals', 'The Ball Poem',
    'Amanda!', 'The Trees', 'Fog', 'The Tale of Custard the Dragon', 'For Anne Gregory',
  ],
  'Footprints Without Feet': [
    'A Triumph of Surgery', 'The Thief’s Story', 'The Midnight Visitor', 'A Question of Trust', 'Footprints Without Feet',
    'The Making of a Scientist', 'The Necklace', 'Bholi', 'The Book That Saved the Earth',
  ],
  'Words and Expressions II · Workbook': [1, 2, 3, 4, 7, 8, 9, 10, 11].map((unit) => 'Workbook unit ' + unit),
  'Listening & Speaking': listening,
}, {
  'Two Stories about Flying': ['His First Flight', 'The Black Aeroplane'],
  'Glimpses of India': ['A Baker from Goa', 'Coorg', 'Tea from Assam'],
  'Reported speech': ['Statements', 'Commands and requests', 'Questions'],
  'Grammar practice in context': ['Gap filling', 'Editing', 'Sentence transformation'],
  'Formal letter': ['Format and audience', 'Writing practice'],
  'Analytical paragraph': ['Maps, charts and graphs', 'Paragraph practice'],
});

export const hindi10 = languagePreset('Hindi', 'Hindi Course B', {
  Reading: ['अपठित गद्यांश अभ्यास 1', 'अपठित गद्यांश अभ्यास 2'],
  Grammar: ['पदबंध', 'रचना के आधार पर वाक्य रूपांतरण', 'समास', 'मुहावरे'],
  Writing: ['अनुच्छेद लेखन', 'औपचारिक पत्र', 'सूचना लेखन', 'विज्ञापन लेखन', 'ई-मेल लेखन', 'लघुकथा लेखन'],
  'स्पर्श भाग 2 · गद्य': ['बड़े भाई साहब', 'डायरी का एक पन्ना', 'तताँरा-वामीरो कथा', 'तीसरी कसम के शिल्पकार शैलेंद्र',
    'अब कहाँ दूसरे के दुख से दुखी होने वाले', 'पतझर में टूटी पत्तियाँ', 'कारतूस'],
  'स्पर्श भाग 2 · पद्य': ['साखी', 'पद', 'मनुष्यता', 'पर्वत प्रदेश में पावस', 'तोप', 'कर चले हम फ़िदा', 'आत्मत्राण'],
  'संचयन भाग 2': ['हरिहर काका', 'सपनों के-से दिन', 'टोपी शुक्ला'],
  'Listening & Speaking': ['श्रवण अभ्यास', 'वाचन अभ्यास'],
}, { 'पतझर में टूटी पत्तियाँ': ['गिन्नी का सोना', 'झेन की देन'] });

export const english11 = languagePreset('English', 'English Core', {
  Reading: ['Unseen passage', 'Case-based passage', 'Note-making and summary'],
  Grammar: ['Tenses', 'Clauses', 'Sentence reordering and transformation'],
  Writing: ['Classified advertisement', 'Poster', 'Speech', 'Debate'],
  'Hornbill · Prose': ['The Portrait of a Lady', 'We’re Not Afraid to Die… if We Can Be Together', 'Discovering Tut: The Saga Continues', 'The Adventure', 'Silk Road'],
  'Hornbill · Poetry': ['A Photograph', 'The Laburnum Top', 'The Voice of the Rain', 'Childhood', 'Father to Son'],
  Snapshots: ['The Summer of the Beautiful White Horse', 'The Address', 'Mother’s Day', 'Birth', 'The Tale of Melon City'],
  'Listening & Speaking': listening,
});

export const english12 = languagePreset('English', 'English Core', {
  Reading: ['Unseen factual, descriptive or literary passage', 'Unseen case-based factual passage'],
  Writing: ['Notice', 'Invitations and replies', 'Job application and résumé', 'Letter to the editor', 'Article', 'Report'],
  'Flamingo · Prose': ['The Last Lesson', 'Lost Spring', 'Deep Water', 'The Rattrap', 'Indigo', 'Poets and Pancakes', 'The Interview', 'Going Places'],
  'Flamingo · Poetry': ['My Mother at Sixty-Six', 'Keeping Quiet', 'A Thing of Beauty', 'A Roadside Stand', 'Aunt Jennifer’s Tigers'],
  Vistas: ['The Third Level', 'The Tiger King', 'Journey to the End of the Earth', 'The Enemy', 'On the Face of It', 'Memories of Childhood'],
  'Listening & Speaking': listening,
}, {
  'Memories of Childhood': ['The Cutting of My Long Hair', 'We Too Are Human Beings'],
});

const juniorEnglish = (book: string, chapters: string[]) => languagePreset('English', 'English', {
  Reading: ['Extracts and comprehension', 'Vocabulary in context'],
  Grammar: ['Word classes', 'Tenses and agreement', 'Punctuation and sentence structure'],
  Writing: ['Description and narrative', 'Paragraph and letter practice'],
  [book]: chapters,
});

export const english6 = juniorEnglish('Poorvi', [
  'A Bottle of Dew', 'The Raven and the Fox', 'Rama to the Rescue', 'The Unlikely Best Friends', 'A Friend’s Prayer',
  'The Chair', 'Neem Baba', 'What a Bird Thought', 'Spices that Heal Us', 'Change of Heart', 'The Winner', 'Yoga—A Way of Life',
  'Hamara Bharat—Incredible India!', 'The Kites', 'Ila Sachani: Embroidering Dreams with her Feet', 'National War Memorial',
]);

export const english7 = juniorEnglish('Poorvi', [
  'The Day the River Spoke', 'Try Again', 'Three Days to See', 'Animals, Birds, and Dr. Dolittle', 'A Funny Man',
  'Say the Right Thing', 'My Brother’s Great Invention', 'Paper Boats', 'North, South, East, West', 'The Tunnel', 'Travel',
  'Conquering the Summit', 'A Homage to Our Brave Soldiers', 'My Dear Soldiers', 'Rani Abbakka',
]);

export const english8 = juniorEnglish('Poorvi', [
  'The Wit that Won Hearts', 'A Concrete Example', 'Wisdom Paves the Way',
  'A Tale of Valour: Major Somnath Sharma and the Battle of Badgam', 'Somebody’s Mother', 'Verghese Kurien—I Too Had a Dream',
  'The Case of the Fifth Word', 'The Magic Brush of Dreams', 'Spectacular Wonders', 'The Cherry Tree', 'Harvest Hymn',
  'Waiting for the Rain', 'Feathered Friend', 'Magnifying Glass',
  'Bibha Chowdhuri: The Beam of Light that Lit the Path for Women in Indian Science',
]);

export const english9 = languagePreset('English', 'English', {
  Reading: ['Unseen discursive passage', 'Case-based factual passage'],
  Grammar: ['Sequence of tenses', 'Modal auxiliaries', 'Reported speech', 'Type 1 conditionals', 'Subject–verb agreement',
    'Determiners', 'Noun and relative clauses', 'Editing or paragraph completion', 'Sentence reordering', 'Sentence transformation'],
  Writing: ['Notice', 'Informal invitation', 'Poster', 'Letter to the editor', 'Formal email', 'Factual description', 'Magazine article',
    'Descriptive essay', 'Narrative essay', 'Speech'],
  Kaveri: ['How I Taught My Grandmother to Read', 'Bharat Our Land', 'The Pot Maker', 'Gifts of Grace: Honouring Our Vocations',
    'Winds of Change', 'Canvas of Soil', 'Vitamin-M', 'I Cannot Remember My Mother', 'The World of Limitless Possibilities',
    'Nine Gold Medals', 'Twin Melodies', 'A Friend Found in Music', 'Carrier of Words', 'Words', 'Follow That Dream', 'Believe in Yourself'],
  'Listening & Speaking': listening,
});

export const hindiSkills = languagePreset('Hindi', 'Hindi', {
  Reading: ['अपठित गद्यांश', 'काव्य बोध'],
  Grammar: ['शब्द और वाक्य', 'वर्तनी और विराम-चिह्न'],
  Writing: ['अनुच्छेद लेखन', 'पत्र लेखन', 'रचनात्मक लेखन'],
});

export const hindi10CourseA = languagePreset('Hindi Course A', 'Hindi Course A', {
  Reading: ['अपठित गद्यांश', 'अपठित काव्यांश'],
  Grammar: ['रचना के आधार पर वाक्य भेद', 'वाच्य', 'पद परिचय', 'अलंकार'],
  Writing: ['अनुच्छेद लेखन', 'पत्र लेखन', 'स्ववृत्त लेखन', 'ई-मेल लेखन', 'विज्ञापन लेखन', 'संदेश लेखन'],
  'क्षितिज भाग 2 · गद्य': ['नेताजी का चश्मा', 'बालगोबिन भगत', 'लखनवी अंदाज़', 'एक कहानी यह भी', 'नौबतखाने में इबादत', 'संस्कृति'],
  'क्षितिज भाग 2 · पद्य': ['सूरदास के पद', 'राम-लक्ष्मण-परशुराम संवाद', 'आत्मकथ्य', 'उत्साह और अट नहीं रही है',
    'यह दंतुरित मुसकान और फसल', 'संगतकार'],
  'कृतिका भाग 2': ['माता का आँचल', 'साना-साना हाथ जोड़ि', 'मैं क्यों लिखता हूँ'],
  'Listening & Speaking': ['श्रवण अभ्यास', 'वाचन अभ्यास'],
});

export const english10Communicative = languagePreset('English Communicative', 'English Communicative', {
  Reading: ['Continuous unseen text', 'Non-continuous unseen text', 'Inference and vocabulary in context'],
  Grammar: ['Tenses', 'Modals', 'Subject–verb agreement', 'Reported speech', 'Clauses', 'Determiners'],
  Writing: ['Short application', 'Factual description', 'Formal letter', 'Article'],
  'Main Course Book': ['Health and Medicine', 'Education', 'Science', 'Environment', 'Travel and Tourism', 'National Integration'],
  'Literature Reader · Fiction': ['Two Gentlemen of Verona', 'Mrs. Packletide’s Tiger', 'The Letter', 'A Shady Plot', 'Patol Babu, Film Star', 'Virtually True'],
  'Literature Reader · Poetry': ['The Frog and the Nightingale', 'Not Marble, nor the Gilded Monuments', 'Ozymandias', 'The Rime of the Ancient Mariner', 'Snake'],
  'Literature Reader · Drama': ['The Dear Departed', 'Julius Caesar'],
  Workbook: Array.from({ length: 9 }, (_, index) => 'Integrated grammar practice ' + (index + 1)),
  'Listening & Speaking': listening,
}, {
  'Reported speech': ['Commands and requests', 'Statements', 'Questions'],
  Clauses: ['Noun clauses', 'Adverb clauses', 'Relative clauses'],
  'Health and Medicine': ['Do Indians Get Enough Sleep?', 'Laughter — The Best Medicine', 'Whopping Walter Hudson', 'The World of Sports', 'Nature’s Medicines'],
  Education: ['My Struggle for an Education', 'Educating the Girl Child', 'Inclusive Education', 'Vocational Education'],
  Science: ['Promise for the Future: Renewable Energy', 'Plugging into Future', 'Space Travel', 'Letters from the Planet Aurigae II'],
  Environment: ['Treading the Green Path', 'Heroes of the Environment', 'Let’s Clean Up', 'A Tale of Three Villages', 'Geological Heritage'],
  'Travel and Tourism': ['Land of All Seasons', 'Eco Tourism', 'The Emerald Islands', 'Promoting Tourism'],
  'National Integration': ['Unity in Diversity', 'Challenges to National Integration', 'Spirit of Unity', 'Mile Sur Mera Tumhara'],
});
