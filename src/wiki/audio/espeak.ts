interface PhonemeRule {
  ipa: string;
  mnemonic: string;
  kind: "vowel" | "diphthong" | "consonant";
  note?: string;
}

interface EspeakMapping {
  _meta: Record<string, unknown>;
  rules: PhonemeRule[];
}

interface EspeakDriver {
  init(options: {
    wasmURL: string;
    dataURL: string;
    mapping: EspeakMapping;
    voice: string;
  }): Promise<void>;
  playIPA(ipa: string): Promise<void>;
}

const AETHERIA_RULES: PhonemeRule[] = [
  { ipa: "ʃ", mnemonic: "s", kind: "consonant", note: "Aetheria sh" },
  { ipa: "ʒ", mnemonic: "z", kind: "consonant", note: "Aetheria zh" },
  { ipa: "θ", mnemonic: "t", kind: "consonant", note: "Aetheria th" },
  { ipa: "x", mnemonic: "k", kind: "consonant", note: "Aetheria kh and x" },
  { ipa: "ɾ", mnemonic: "R", kind: "consonant", note: "Aetheria r" },
  { ipa: "æ", mnemonic: "a", kind: "vowel", note: "Aetheria ae" },
  { ipa: "eɪ", mnemonic: "eI", kind: "diphthong", note: "Aetheria ei" },
  { ipa: "oʊ", mnemonic: "oU", kind: "diphthong", note: "Aetheria ou" },
  { ipa: "q", mnemonic: "k", kind: "consonant", note: "Aetheria q" },
  { ipa: "v", mnemonic: "w", kind: "consonant", note: "Aetheria v" },
];

let driverPromise: Promise<EspeakDriver> | null = null;

export function extendEspeakMapping(mapping: EspeakMapping): EspeakMapping {
  const mappedSymbols = new Set(mapping.rules.map((rule) => rule.ipa));
  const additionalRules = AETHERIA_RULES.filter((rule) => !mappedSymbols.has(rule.ipa));
  return {
    ...mapping,
    _meta: {
      ...mapping._meta,
      language: "aetheria",
      mappingVersion: "0.1.1-aetheria.1",
      status: "Draft Aetheria-to-Latin phoneme approximations",
    },
    rules: [...mapping.rules, ...additionalRules],
  };
}

export function normalizeEspeakInput(ipa: string): string {
  const transcription = ipa.startsWith("/") && ipa.endsWith("/")
    ? ipa.slice(1, -1)
    : ipa;
  return transcription
    .normalize("NFC")
    .replace(/[^\p{L}\p{M}\sˈˌ.]/gu, " ")
    .trim();
}

async function loadDriver(): Promise<EspeakDriver> {
  if (!driverPromise) {
    driverPromise = (async () => {
      const assets = new URL("/vendor/espeak-ng/", window.location.origin);
      const driverUrl = new URL("espeak-wasm-driver.js", assets).href;
      const { init, playIPA } = await import(/* @vite-ignore */ driverUrl) as EspeakDriver;
      const mappingResponse = await fetch(new URL("la.json", assets));
      if (!mappingResponse.ok) {
        throw new Error(`Could not load eSpeak mapping (${mappingResponse.status})`);
      }

      const baseMapping = await mappingResponse.json() as EspeakMapping;
      await init({
        wasmURL: new URL("espeak-ng.wasm", assets).href,
        dataURL: new URL("espeak-ng.data", assets).href,
        mapping: extendEspeakMapping(baseMapping),
        voice: "la",
      });

      return { init, playIPA };
    })().catch((error: unknown) => {
      driverPromise = null;
      throw error;
    });
  }
  return driverPromise;
}

export async function initializeEspeak(): Promise<void> {
  await loadDriver();
}

export async function playPronunciation(ipa: string): Promise<void> {
  const input = normalizeEspeakInput(ipa);
  if (!input) throw new Error("No pronounceable IPA was provided");
  const driver = await loadDriver();
  await driver.playIPA(input);
}
