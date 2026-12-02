import { useState } from "react";
import { Link } from "react-router-dom";
import type { GalaxyDetail } from "../../types";
import { convertReckoningYear, reckoningArticleLink } from "../reckoning";
import type { GalaxyAddress } from "../reckoning";

interface ReckoningConverterProps {
  galaxy: GalaxyDetail;
  address: GalaxyAddress;
  currentReckoningId: number;
}

export function ReckoningConverter({
  galaxy,
  address,
  currentReckoningId,
}: ReckoningConverterProps) {
  const [yearText, setYearText] = useState("2173");
  const [sourceId, setSourceId] = useState(String(currentReckoningId));
  const [targetId, setTargetId] = useState(
    String(galaxy.reckonings.find((reckoning) => reckoning.id !== currentReckoningId)?.id ?? ""),
  );
  const source = galaxy.reckonings.find((reckoning) => reckoning.id === Number(sourceId));
  const target = galaxy.reckonings.find((reckoning) => reckoning.id === Number(targetId));
  const year = yearText.trim() === "" ? Number.NaN : Number(yearText);
  const convertedYear = source && target
    ? convertReckoningYear(year, source, target)
    : null;
  const targetPage = target ? reckoningArticleLink(address, target) : null;

  return (
    <section className="reckoning-converter" aria-labelledby="reckoning-converter-heading">
      <h2 id="reckoning-converter-heading">Reckoning converter</h2>
      <p>Convert a year using each reckoning’s mean cycle length and epoch offset.</p>
      <div className="reckoning-converter-fields">
        <label>
          Year
          <input
            aria-label="Year in source reckoning"
            type="number"
            step="any"
            value={yearText}
            onChange={(event) => setYearText(event.target.value)}
          />
        </label>
        <label>
          From reckoning
          <select
            aria-label="Source reckoning"
            value={sourceId}
            onChange={(event) => setSourceId(event.target.value)}
          >
            {galaxy.reckonings.map((reckoning) => (
              <option key={reckoning.id} value={reckoning.id}>{reckoning.name}</option>
            ))}
          </select>
        </label>
        <label>
          To reckoning
          <select
            aria-label="Target reckoning"
            value={targetId}
            onChange={(event) => setTargetId(event.target.value)}
          >
            {galaxy.reckonings.map((reckoning) => (
              <option key={reckoning.id} value={reckoning.id}>{reckoning.name}</option>
            ))}
          </select>
        </label>
      </div>
      {convertedYear !== null && target && targetPage ? (
        <p className="reckoning-converter-result" aria-live="polite">
          Equivalent year: <output>{convertedYear.toFixed(2)}</output>{" "}
          <Link to={`/wiki/${targetPage.path}`}>{target.name}</Link>
        </p>
      ) : (
        <p className="field-help" role="status">
          Enter a valid year and choose both reckonings to see the conversion.
        </p>
      )}
    </section>
  );
}

