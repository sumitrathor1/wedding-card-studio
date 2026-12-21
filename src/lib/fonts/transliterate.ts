/**
 * Phonetic Hinglish/Roman-to-Devanagari Transliteration Engine
 * Converts Indian names typed in English (e.g. "Mohit Rathor", "Rahul Singh")
 * into accurate Hindi Devanagari script ("मोहित राठौर", "राहुल सिंह").
 */

const WORD_DICTIONARY: Record<string, string> = {
  // Titles & Honorifics
  mr: "श्री",
  "mr.": "श्री",
  shri: "श्री",
  sri: "श्री",
  mrs: "श्रीमती",
  "mrs.": "श्रीमती",
  shrimati: "श्रीमती",
  smt: "श्रीमती",
  "smt.": "श्रीमती",
  ms: "सुश्री",
  "ms.": "सुश्री",
  kumari: "कुमारी",
  km: "कु.",
  dr: "डॉ.",
  "dr.": "डॉ.",
  prof: "प्रो.",
  ji: "जी",
  and: "एवं",
  "&": "एवं",
  family: "परिवार",
  parivar: "परिवार",
  pariwar: "परिवार",

  // Common First & Last Names
  mohit: "मोहित",
  divya: "दिव्या",
  rathor: "राठौर",
  rathore: "राठौर",
  rahul: "राहुल",
  singh: "सिंह",
  amit: "अमित",
  sharma: "शर्मा",
  pooja: "पूजा",
  puja: "पूजा",
  priya: "प्रिया",
  rohit: "रोहित",
  jain: "जैन",
  neha: "नेहा",
  gupta: "गुप्ता",
  verma: "वर्मा",
  varma: "वर्मा",
  vikram: "विक्रम",
  mehta: "मेहता",
  anjali: "अंजलि",
  rajesh: "राजेश",
  patel: "पटेल",
  suresh: "सुरेश",
  ramesh: "रमेश",
  mahesh: "महेश",
  mukesh: "मुकेश",
  dinesh: "दिनेश",
  naresh: "नरेश",
  sumit: "सुमित",
  ankit: "अंकित",
  aman: "अमन",
  arjun: "अर्जुन",
  karan: "करण",
  deepak: "दीपक",
  pankaj: "पंकज",
  manish: "मनीष",
  ashish: "आशीष",
  sandeep: "संदीप",
  pradeep: "प्रदीप",
  vivek: "विवेक",
  nikhil: "निखिल",
  gaurav: "गौरव",
  saurabh: "सौरभ",
  sachin: "सचिन",
  rohan: "रोहन",
  aryan: "आर्यन",
  yash: "यश",
  harsh: "हर्ष",
  kunal: "कुणाल",
  vishal: "विशाल",
  akash: "आकाश",
  vikas: "विकास",
  vikash: "विकाश",
  ajay: "अजय",
  vijay: "विजय",
  sanjay: "संजय",
  manoj: "मनोज",
  vinod: "विनोद",
  pramod: "प्रमोद",
  ashok: "अशोक",
  anil: "अनील",
  sunil: "सुनील",
  kamal: "कमल",
  ravindra: "रविन्द्र",
  rajendra: "राजेन्द्र",
  mahendra: "महेन्द्र",
  jitendra: "जितेन्द्र",
  narendra: "नरेन्द्र",
  surendra: "सुरेन्द्र",
  devendra: "देवेन्द्र",
  hemant: "हेमंत",
  prashant: "प्रशांत",
  shivam: "शिवम",
  shubham: "शुभम",
  abhishek: "अभिषेक",
  kiran: "किरण",
  kavita: "कविता",
  sunita: "सुनीता",
  anita: "अनीता",
  rekha: "रेखा",
  meena: "मीना",
  seema: "सीमा",
  geeta: "गीता",
  sita: "सीता",
  radha: "राधा",
  kriti: "कृति",
  shruti: "श्रुति",
  sneha: "स्नेहा",
  swati: "स्वाति",
  preeti: "प्रीति",
  priti: "प्रीति",
  nidhi: "निधि",
  shweta: "श्वेता",
  nisha: "निशा",
  aarti: "आरती",
  arti: "आरती",
  jyoti: "ज्योति",
  komal: "कोमल",
  sonam: "सोनम",
  kajal: "काजल",
  payal: "पायल",
  sakshi: "साक्षी",
  muskan: "मुस्कान",
  khushi: "खुशी",
  agarwal: "अग्रवाल",
  agrawal: "अग्रवाल",
  bansal: "बंसल",
  mittal: "मित्तल",
  goyal: "गोयल",
  khandelwal: "खंडेलवाल",
  mishra: "मिश्रा",
  tiwari: "तिवारी",
  dubey: "दुबे",
  pandey: "पांडे",
  shukla: "शुक्ला",
  tripathi: "त्रिपाठी",
  joshi: "जोशी",
  kulkarni: "कुलकर्णी",
  deshmukh: "देशमुख",
  yadav: "यादव",
  chauhan: "चौहान",
  rajput: "राजपूत",
  thakur: "ठाकुर",
  tomar: "तोमर",
  sisodia: "सिसोदिया",
  solanki: "सोलांकी",
  parmar: "परमार",
  jadeja: "जडेजा",
  choudhary: "चौधरी",
  chaudhary: "चौधरी",
  kumar: "कुमार",
  kumari2: "कुमारी",
  devi: "देवी",
  lal: "लाल",
  prasad: "प्रसाद",
  bhatt: "भट्ट",
  saxena: "सक्सेना",
  srivastava: "श्रीवास्तव",
  shrivastava: "श्रीवास्तव",
  mathur: "माथुर",
  khanna: "खन्ना",
  kapoor: "कपूर",
  malhotra: "मल्होत्रा",
  chopra: "चोपड़ा",
  bhatia: "भाटिया",
  arora: "अरोड़ा",
  sethi: "सेठी",
  tandon: "टंडन",
  nair: "नायर",
  menon: "मेनन",
  iyer: "अय्यर",
  reddy: "रेड्डी",
  rao: "राव",
};

const CONSONANTS: Array<[string, string]> = [
  ["ksh", "क्ष"],
  ["gya", "ज्ञ"],
  ["shr", "श्र"],
  ["chh", "छ"],
  ["kh", "ख"],
  ["gh", "घ"],
  ["ch", "च"],
  ["jh", "झ"],
  ["th", "थ"],
  ["dh", "ध"],
  ["ph", "फ"],
  ["bh", "भ"],
  ["sh", "श"],
  ["k", "क"],
  ["g", "ग"],
  ["j", "ज"],
  ["t", "त"],
  ["d", "द"],
  ["n", "न"],
  ["p", "प"],
  ["f", "फ"],
  ["b", "ब"],
  ["m", "म"],
  ["y", "य"],
  ["r", "र"],
  ["l", "ल"],
  ["v", "व"],
  ["w", "व"],
  ["s", "स"],
  ["h", "ह"],
  ["z", "ज़"],
  ["q", "क"],
  ["c", "क"],
  ["x", "क्स"],
];

const VOWELS_INDEPENDENT: Array<[string, string]> = [
  ["aa", "आ"],
  ["ee", "ई"],
  ["oo", "ऊ"],
  ["ai", "ऐ"],
  ["au", "औ"],
  ["ou", "औ"],
  ["ri", "ऋ"],
  ["a", "अ"],
  ["i", "इ"],
  ["u", "उ"],
  ["e", "ए"],
  ["o", "ओ"],
];

const VOWELS_MATRA: Array<[string, string]> = [
  ["aa", "ा"],
  ["ee", "ी"],
  ["oo", "ू"],
  ["ai", "ै"],
  ["au", "ौ"],
  ["ou", "ौ"],
  ["a", ""],
  ["i", "ि"],
  ["u", "ु"],
  ["e", "े"],
  ["o", "ो"],
];

function transliterateWordPhonetic(word: string): string {
  const lower = word.toLowerCase();
  if (WORD_DICTIONARY[lower]) {
    return WORD_DICTIONARY[lower];
  }

  // Already contains Devanagari? Return as-is
  if (/[\u0900-\u097F]/.test(word)) {
    return word;
  }

  let i = 0;
  let result = "";
  let prevWasConsonant = false;

  while (i < lower.length) {
    const rest = lower.slice(i);

    // Check independent vowel at start or after vowel
    if (!prevWasConsonant) {
      const vMatch = VOWELS_INDEPENDENT.find(([rom]) => rest.startsWith(rom));
      if (vMatch) {
        result += vMatch[1];
        i += vMatch[0].length;
        prevWasConsonant = false;
        continue;
      }
    } else {
      // Check matra after consonant
      const mMatch = VOWELS_MATRA.find(([rom]) => rest.startsWith(rom));
      if (mMatch) {
        // At end of word, single 'a' often becomes 'ा' in names like "Shukla", "Verma"
        if (mMatch[0] === "a" && i + 1 === lower.length && result.length >= 2) {
          result += "ा";
        } else {
          result += mMatch[1];
        }
        i += mMatch[0].length;
        prevWasConsonant = false;
        continue;
      }
    }

    // Check consonant
    const cMatch = CONSONANTS.find(([rom]) => rest.startsWith(rom));
    if (cMatch) {
      if (prevWasConsonant) {
        // Halant for conjunct unless 'n' before consonant (anusvara)
        result += "्";
      }
      result += cMatch[1];
      i += cMatch[0].length;
      prevWasConsonant = true;
      continue;
    }

    // Non-alphabetic character
    result += word[i];
    i += 1;
    prevWasConsonant = false;
  }

  return result;
}

export function transliterateEnglishToHindi(input: string): string {
  if (!input.trim()) return "";
  return input
    .split(/(\s+)/)
    .map((token) => (/^\s+$/.test(token) ? token : transliterateWordPhonetic(token)))
    .join("");
}
