import { useEffect, useId, useMemo, useState } from "react";
import { getSystemCatalog } from "../../galaxy/systemCatalog";
import type { GalaxyDetail } from "../../types";
import type { AlienLanguage } from "../../xenology/AlienLanguage";
import { initializeEspeak, playPronunciation } from "../audio/espeak";
import { ipaTranscription, translateBetweenLanguages } from "../translation";

interface LanguageOption {
  id: string;
  label: string;
  language: AlienLanguage | null;
}

interface LanguageTranslatorProps {
  galaxy: GalaxyDetail;
  articleLanguageId: number;
}

export function LanguageTranslator({ galaxy, articleLanguageId }: LanguageTranslatorProps) {
  const sourceListId = useId();
  const targetListId = useId();
  const options = useMemo<LanguageOption[]>(() => {
    const catalog = getSystemCatalog(galaxy);
    return [
      { id: "english", label: "English", language: null },
      ...galaxy.cultures.map((culture) => {
        const systems = culture.sampleSystemIds
          .slice(0, 4)
          .map((systemId) => catalog.resolveSystem(systemId)?.name)
          .filter((name): name is string => name !== undefined);
        const location = systems.length > 0
          ? systems.slice(0, 3).join(", ") + (culture.systemCount > 3 ? `, +${culture.systemCount - 3} more` : "")
          : "No mapped system";
        return {
          id: `language-${culture.id}`,
          label: `${culture.language.name} — ${culture.name} (${location})`,
          language: culture.language,
        };
      }),
    ];
  }, [galaxy]);
  const articleOption = options.find((option) => option.id === `language-${articleLanguageId}`)
    ?? options[0];
  const [sourceLabel, setSourceLabel] = useState("English");
  const [targetLabel, setTargetLabel] = useState(articleOption.label);
  const [sourceText, setSourceText] = useState("");
  const [voiceReady, setVoiceReady] = useState(false);
  const [voiceLoading, setVoiceLoading] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    setSourceLabel("English");
    setTargetLabel(articleOption.label);
  }, [articleOption.label]);

  const source = options.find((option) => option.label === sourceLabel);
  const target = options.find((option) => option.label === targetLabel);
  const translated = useMemo(
    () => source && target
      ? translateBetweenLanguages(sourceText, source.language, target.language)
      : "",
    [source, sourceText, target],
  );
  const ipa = target?.language ? ipaTranscription(translated, target.language) : "";

  useEffect(() => {
    if (!ipa || voiceReady) return;
    let active = true;
    setVoiceLoading(true);
    setVoiceError("");
    initializeEspeak()
      .then(() => {
        if (active) setVoiceReady(true);
      })
      .catch((error: unknown) => {
        if (active) setVoiceError(error instanceof Error ? error.message : String(error));
      })
      .finally(() => {
        if (active) setVoiceLoading(false);
      });
    return () => {
      active = false;
    };
  }, [ipa, voiceReady]);

  function playAudio() {
    setSpeaking(true);
    setVoiceError("");
    void playPronunciation(ipa)
      .catch((error: unknown) => {
        setVoiceError(error instanceof Error ? error.message : String(error));
      })
      .finally(() => setSpeaking(false));
  }

  return (
    <section className="language-translator" aria-labelledby="translator-heading">
      <h2 id="translator-heading">Translator</h2>
      <p>Translate through the generated lexicons of cultures in this galaxy.</p>
      <div className="language-translator-languages">
        <label>
          From
          <input
            aria-label="Source language"
            list={sourceListId}
            value={sourceLabel}
            onChange={(event) => setSourceLabel(event.target.value)}
          />
        </label>
        <datalist id={sourceListId}>
          {options.map((option) => <option key={option.id} value={option.label} />)}
        </datalist>
        <label>
          To
          <input
            aria-label="Target language"
            list={targetListId}
            value={targetLabel}
            onChange={(event) => setTargetLabel(event.target.value)}
          />
        </label>
        <datalist id={targetListId}>
          {options.map((option) => <option key={option.id} value={option.label} />)}
        </datalist>
      </div>
      <label className="language-translator-text">
        Text
        <textarea
          value={sourceText}
          onChange={(event) => setSourceText(event.target.value)}
          rows={3}
        />
      </label>
      <label className="language-translator-text">
        Translation
        <textarea value={translated} readOnly rows={3} />
      </label>
      {ipa && (
        <div className="language-translator-pronunciation">
          <p className="language-translator-ipa">IPA: <span>{ipa}</span></p>
          <button type="button" disabled={!voiceReady || voiceLoading || speaking} onClick={playAudio}>
            {speaking ? "Playing…" : voiceLoading ? "Loading voice…" : "Play pronunciation"}
          </button>
        </div>
      )}
      {voiceError && <p className="language-translator-error" role="alert">{voiceError}</p>}
      {sourceText && (!source || !target) && (
        <p className="field-help">Choose a language from the search suggestions.</p>
      )}
    </section>
  );
}
