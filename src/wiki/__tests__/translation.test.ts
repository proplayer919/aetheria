import { describe, expect, it } from "vitest";
import { parsePath } from "../ids";
import { resolveEntity } from "../resolve";
import { ipaTranscription, translateBetweenLanguages } from "../translation";

function galaxy() {
  const id = parsePath("42077/g/0/0/0");
  if (!id || !("universeSeed" in id)) throw new Error("not an entity id");
  const entity = resolveEntity(id);
  if (!entity?.galaxy || entity.galaxy.cultures.length < 2) throw new Error("expected multiple cultures");
  return entity.galaxy;
}

describe("language translation", () => {
  it("translates English to an article language by default", () => {
    const target = galaxy().cultures[0].language;
    expect(translateBetweenLanguages("star", null, target))
      .toBe(target.translateSentence("star").translated);
  });

  it("translates between two generated languages through their shared lexicon", () => {
    const [sourceCulture, targetCulture] = galaxy().cultures;
    const alienText = sourceCulture.language.translateSentence("star").translated;
    expect(translateBetweenLanguages(alienText, sourceCulture.language, targetCulture.language))
      .toBe(targetCulture.language.translateSentence("star").translated);
  });

  it("creates an IPA transcription from the target language's phoneme inventory", () => {
    const language = galaxy().cultures[0].language;
    const text = language.translateSentence("star").translated;
    expect(ipaTranscription(text, language)).toMatch(/^\/.+\/$/);
  });
});
