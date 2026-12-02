import { hashSeed, pick, pickMany, randFloat, randInt } from "../lib/prng";
import type { GlossItem, Physiology, TranslationResult } from "../types";

const ALL_CONSONANTS = [
  "k", "t", "p", "g", "d", "b", "s", "z", "sh", "zh",
  "kh", "th", "v", "f", "r", "l", "n", "m", "q", "x", "h", "y", "w",
] as const;

const ALL_VOWELS = ["a", "e", "i", "o", "u", "aa", "ei", "ou", "ae", "ia", "uu"] as const;
const SYLLABLE_TEMPLATES = ["CV", "CVC", "VC", "CVN", "CCV"] as const;
const WORD_ORDERS = ["SOV", "SVO", "VSO", "OSV"] as const;
const PLURAL_STRATEGIES = [
  "Suffix (-ak)",
  "Suffix (-ith)",
  "Prefix (za-)",
  "Prefix (mor-)",
  "Reduplication",
] as const;

export class AlienLanguage {
  seed: number;
  dialectSeed: number;
  isDialect: boolean;
  consonants: string[];
  vowels: string[];
  nasals: string[];
  templates: string[];
  wordOrder: string;
  pluralRule: string;
  genitiveParticle: string;
  shiftMap: Record<string, string>;
  lexicon: Record<string, string>;
  synonyms: Record<string, string>;
  name: string;

  constructor(langSeed: number, physiology: Physiology, dialectSeed = 0, parentLang: AlienLanguage | null = null) {
    this.seed = langSeed;
    this.dialectSeed = dialectSeed;
    this.isDialect = Boolean(dialectSeed && parentLang);

    const allowedConsonants = ALL_CONSONANTS.filter((c) => {
      if (!physiology.hasLips && ["p", "b", "m", "f", "v", "w"].includes(c)) return false;
      if (physiology.vocalTract === "Chitinous Stridulator" && ["h", "w", "y"].includes(c)) return false;
      return true;
    });

    if (this.isDialect && parentLang) {
      this.consonants = [...parentLang.consonants];
      this.vowels = [...parentLang.vowels];
      this.nasals = [...parentLang.nasals];
      this.templates = [...parentLang.templates];
      this.wordOrder = parentLang.wordOrder;
      this.pluralRule = parentLang.pluralRule;
      this.genitiveParticle = parentLang.genitiveParticle;
      this.shiftMap = {};

      const srcC1 = pick(this.consonants, dialectSeed, 11);
      const dstC1 = pick(allowedConsonants, dialectSeed, 12);
      if (srcC1 !== dstC1) this.shiftMap[srcC1] = dstC1;

      const srcV1 = pick(this.vowels, dialectSeed, 13);
      const dstV1 = pick(ALL_VOWELS, dialectSeed, 14);
      if (srcV1 !== dstV1) this.shiftMap[srcV1] = dstV1;
    } else {
      this.consonants = pickMany(allowedConsonants, randInt(langSeed, 1, 7, 11), langSeed, 2);
      if (this.consonants.length === 0) this.consonants = ["k", "t", "s", "r", "n", "l"];
      this.vowels = pickMany(ALL_VOWELS, randInt(langSeed, 3, 4, 6), langSeed, 4);
      this.nasals = this.consonants.filter((c) => ["n", "m", "r", "l", "z", "sh"].includes(c));
      if (this.nasals.length === 0) this.nasals = [this.consonants[0]];
      this.templates = pickMany(SYLLABLE_TEMPLATES, 3, langSeed, 5);
      this.wordOrder = pick(WORD_ORDERS, langSeed, 6);
      this.pluralRule = pick(PLURAL_STRATEGIES, langSeed, 7);
      this.genitiveParticle = this._genSyllable(hashSeed(langSeed, 8));
      this.shiftMap = {};
    }

    const baseConcepts = [
      "star", "sun", "galaxy", "world", "planet", "moon", "sky", "void", "cosmos",
      "stone", "rock", "crystal", "metal", "iron", "gold", "dust", "ash", "core",
      "fire", "flame", "water", "ocean", "ice", "wind", "storm", "light", "dark",
      "life", "beast", "creature", "prey", "hunter", "predator", "blood", "bone", "shell",
      "tree", "forest", "flora", "spore", "seed", "root",
      "home", "clan", "empire", "guild", "city", "ship", "song", "mind", "god", "ancestor",
      "eat", "hunt", "mine", "build", "burn", "die", "grow", "seek", "guard", "rule",
      "we", "us", "they", "you", "i", "this", "all",
      "great", "ancient", "deep", "bright", "red", "blue", "green", "toxic", "broken", "sacred", "new",
    ];

    this.lexicon = {};
    baseConcepts.forEach((word, idx) => {
      const baseSeed = this.isDialect && parentLang ? parentLang.seed : this.seed;
      const root = this._genWordFromSeed(hashSeed(baseSeed, 500 + idx), idx % 4 === 0 ? 2 : 1);
      this.lexicon[word] = this._applyShifts(root);
    });

    this.synonyms = {
      stars: "star", suns: "sun", worlds: "world", planets: "planet", moons: "moon",
      stones: "stone", rocks: "rock", crystals: "crystal", metals: "metal",
      beasts: "beast", creatures: "creature", hunters: "hunter", predators: "predator",
      trees: "tree", forests: "forest", homes: "home", clans: "clan", empires: "empire",
      cities: "city", ships: "ship", ancestors: "ancestor",
      hunts: "hunt", hunting: "hunt", hunted: "hunt",
      mines: "mine", mining: "mine", mined: "mine",
      builds: "build", building: "build", built: "build",
      burns: "burn", burning: "burn", burned: "burn",
      dies: "die", dying: "die", dead: "die",
      grows: "grow", growing: "grow",
      seeks: "seek", seeking: "seek",
      guards: "guard", guarding: "guard",
      rules: "rule", ruling: "rule",
      our: "we", their: "they", my: "i", your: "you",
      big: "great", old: "ancient", starlight: "light", darkness: "dark",
      poison: "toxic", ruin: "broken", ruined: "broken", holy: "sacred",
    };

    this.name = this.compound("song", "ancestor", 99);
  }

  _genSyllable(sSeed: number): string {
    const tpl = pick(this.templates, sSeed, 1);
    let out = "";
    for (let i = 0; i < tpl.length; i++) {
      const ch = tpl[i];
      if (ch === "C") out += pick(this.consonants, sSeed, 10 + i);
      else if (ch === "V") out += pick(this.vowels, sSeed, 20 + i);
      else if (ch === "N") out += pick(this.nasals, sSeed, 30 + i);
    }
    return out || "ka";
  }

  _genWordFromSeed(wSeed: number, syllables = 2): string {
    let word = "";
    for (let i = 0; i < syllables; i++) {
      word += this._genSyllable(hashSeed(wSeed, i * 17));
    }
    return word || "kel";
  }

  _applyShifts(str: string): string {
    if (!this.shiftMap || Object.keys(this.shiftMap).length === 0) return str;
    let res = str;
    for (const [src, dst] of Object.entries(this.shiftMap)) {
      res = res.split(src).join(dst);
    }
    return res;
  }

  compound(conceptA: string, conceptB: string, salt = 0): string {
    const a = this.lexicon[conceptA] || this._genSyllable(hashSeed(this.seed, salt));
    const b = this.lexicon[conceptB] || this._genSyllable(hashSeed(this.seed, salt + 1));
    const sep = randFloat(this.seed, salt + 2) > 0.62 ? "-" : "";
    const raw = `${a}${sep}${b}`;
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  }

  pluralize(alienWord: string): string {
    if (this.pluralRule.startsWith("Suffix (-ak)")) return alienWord + "ak";
    if (this.pluralRule.startsWith("Suffix (-ith)")) return alienWord + "ith";
    if (this.pluralRule.startsWith("Prefix (za-)")) return "za-" + alienWord;
    if (this.pluralRule.startsWith("Prefix (mor-)")) return "mor-" + alienWord;
    return alienWord + "-" + alienWord.slice(0, Math.min(3, alienWord.length));
  }

  translateSentence(englishText: string): TranslationResult {
    const cleaned = (englishText || "").trim();
    if (!cleaned) return { translated: "", gloss: [], notes: "" };

    const rawTokens = cleaned.replace(/[^\w\s'-]/g, "").split(/\s+/).filter(Boolean);
    const stopWords = new Set(["the", "a", "an", "to", "in", "on", "at", "is", "are", "was", "were", "and", "with"]);

    const glossItems: GlossItem[] = [];
    for (const raw of rawTokens) {
      const lower = raw.toLowerCase();
      if (lower === "of") {
        glossItems.push({ en: raw, alien: this.genitiveParticle, role: "GEN" });
        continue;
      }
      if (stopWords.has(lower)) continue;

      let stem = lower;
      let isPlural = false;
      if (this.synonyms[lower]) {
        stem = this.synonyms[lower];
        if (lower.endsWith("s") && !["cosmos", "us", "this", "is", "was"].includes(lower)) {
          isPlural = true;
        }
      } else if (lower.endsWith("s") && lower.length > 3 && this.lexicon[lower.slice(0, -1)]) {
        stem = lower.slice(0, -1);
        isPlural = true;
      }

      let alienBase = this.lexicon[stem];
      let sourceTag = "ROOT";
      if (!alienBase) {
        let strHash = 0;
        for (let c = 0; c < stem.length; c++) {
          strHash = (Math.imul(31, strHash) + stem.charCodeAt(c)) | 0;
        }
        const sylCount = stem.length > 6 ? 2 : 1;
        alienBase = this._applyShifts(this._genWordFromSeed(hashSeed(this.seed, strHash), sylCount));
        sourceTag = "DERIVED";
      }

      const finalWord = isPlural ? this.pluralize(alienBase) : alienBase;
      const isVerb = ["eat", "hunt", "mine", "build", "burn", "die", "grow", "seek", "guard", "rule"].includes(stem);
      glossItems.push({
        en: raw,
        alien: finalWord,
        role: isVerb ? "VERB" : isPlural ? "NOUN.PL" : sourceTag,
      });
    }

    let ordered = [...glossItems];
    const grammarNote = `Word Order: ${this.wordOrder} | Plural: ${this.pluralRule}`;
    if (ordered.length === 3 && ordered[1].role === "VERB") {
      const [S, V, O] = ordered;
      if (this.wordOrder === "SOV") ordered = [S, O, V];
      else if (this.wordOrder === "VSO") ordered = [V, S, O];
      else if (this.wordOrder === "OSV") ordered = [O, S, V];
    }

    const sentence = ordered
      .map((g, idx) => {
        if (idx === 0) return g.alien.charAt(0).toUpperCase() + g.alien.slice(1);
        return g.alien;
      })
      .join(" ");

    return {
      translated: sentence ? sentence + "." : "",
      gloss: ordered,
      notes: grammarNote,
    };
  }
}
