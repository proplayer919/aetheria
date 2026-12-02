import { describe, expect, it } from "vitest";
import { extendEspeakMapping, normalizeEspeakInput } from "../audio/espeak";

describe("eSpeak integration", () => {
  it("extends the upstream mapping for generated Aetheria phonemes", () => {
    const mapping = extendEspeakMapping({
      _meta: { mappingVersion: "upstream" },
      rules: [{ ipa: "a", mnemonic: "a", kind: "vowel" }],
    });

    expect(mapping._meta.mappingVersion).toBe("0.1.1-aetheria.1");
    expect(mapping.rules.map((rule) => rule.ipa)).toEqual(expect.arrayContaining([
      "a", "ʃ", "ʒ", "θ", "x", "ɾ", "æ", "eɪ", "oʊ", "q", "v",
    ]));
  });

  it("strips IPA display delimiters and treats punctuation as word breaks", () => {
    expect(normalizeEspeakInput("/ˈʃaɾx-oʊ/")).toBe("ˈʃaɾx oʊ");
  });
});
