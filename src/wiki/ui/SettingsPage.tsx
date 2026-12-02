import { useState, type FormEvent } from "react";
import {
  DEFAULT_UNIVERSE_SEED,
  isValidUniverseSeed,
  randomUniverseSeed,
} from "../settings";

interface SettingsPageProps {
  currentSeed: number;
  onApply: (seed: number) => void;
}

export function SettingsPage({ currentSeed, onApply }: SettingsPageProps) {
  const [seed, setSeed] = useState(String(currentSeed));
  const [error, setError] = useState<string | null>(null);

  function apply(value: string) {
    if (!isValidUniverseSeed(value)) {
      setError("Enter a whole number from 1 to 999999999.");
      return;
    }
    setError(null);
    onApply(Number(value));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    apply(seed);
  }

  return (
    <section className="settings-page">
      <p className="eyebrow">Preferences</p>
      <h1>Universe settings</h1>
      <p className="page-intro">Choose the seed that defines the worlds and articles in this encyclopedia.</p>
      <form className="settings-form" onSubmit={submit} noValidate>
        <label htmlFor="universe-seed">Universe seed</label>
        <p className="field-help">Use a whole number between 1 and 999999999.</p>
        <div className="seed-controls">
          <input
            id="universe-seed"
            type="number"
            inputMode="numeric"
            min="1"
            max="999999999"
            step="1"
            value={seed}
            onChange={(event) => setSeed(event.target.value)}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "seed-error" : "seed-help"}
          />
          <button className="button-primary" type="submit">Apply seed</button>
        </div>
        {error && <p id="seed-error" className="inline-error" role="alert">{error}</p>}
        {!error && <span id="seed-help" className="visually-hidden">Current seed: {currentSeed}</span>}
        <div className="settings-actions">
          <button className="button-secondary" type="button" onClick={() => apply(String(randomUniverseSeed()))}>
            Randomise
          </button>
          <button className="text-button" type="button" onClick={() => apply(String(DEFAULT_UNIVERSE_SEED))}>
            Reset to default
          </button>
        </div>
      </form>
    </section>
  );
}
