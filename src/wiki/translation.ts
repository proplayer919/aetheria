import type { AlienLanguage } from "../xenology/AlienLanguage";

const IPA_SYMBOLS: Record<string, string> = {
  sh: "ʃ",
  zh: "ʒ",
  kh: "x",
  th: "θ",
  aa: "aː",
  ei: "eɪ",
  ou: "oʊ",
  ae: "æ",
  ia: "i.a",
  uu: "uː",
  y: "j",
  r: "ɾ",
};

function translateToEnglish(text: string, language: AlienLanguage): string {
  const reverseLexicon = new Map<string, string>();
  for (const [english, alien] of Object.entries(language.lexicon)) {
    reverseLexicon.set(alien.toLowerCase(), english);
    reverseLexicon.set(language.pluralize(alien).toLowerCase(), `${english}s`);
  }
  const tokens = text.match(/[\p{L}\p{M}]+(?:[-'][\p{L}\p{M}]+)*|[^\p{L}\p{M}]+/gu) ?? [];
  return tokens
    .map((token) => reverseLexicon.get(token.toLowerCase()) ?? token)
    .join("");
}

export function translateBetweenLanguages(
  text: string,
  source: AlienLanguage | null,
  target: AlienLanguage | null,
): string {
  if (!text.trim()) return "";
  const english = source ? translateToEnglish(text, source) : text;
  return target ? target.translateSentence(english).translated : english;
}

function transcribeWord(word: string, language: AlienLanguage): string {
  const phonemes = [...new Set([...language.consonants, ...language.vowels])]
    .sort((left, right) => right.length - left.length);
  let output = "";
  for (let index = 0; index < word.length;) {
    const remaining = word.slice(index).toLowerCase();
    const phoneme = phonemes.find((candidate) => remaining.startsWith(candidate.toLowerCase()));
    if (!phoneme) {
      output += word[index];
      index += 1;
      continue;
    }
    output += IPA_SYMBOLS[phoneme.toLowerCase()] ?? phoneme;
    index += phoneme.length;
  }
  return output;
}

export function ipaTranscription(text: string, language: AlienLanguage): string {
  const tokens = text.match(/[\p{L}\p{M}]+|[^\p{L}\p{M}]+/gu) ?? [];
  const transcription = tokens
    .map((token) => /^[\p{L}\p{M}]+$/u.test(token) ? transcribeWord(token, language) : token)
    .join("")
    .trim();
  return transcription ? `/${transcription}/` : "";
}
