import type { GalaxyDetail, Reckoning } from "../types";
import type { ArticleLink } from "./content/types";

export interface GalaxyAddress {
  universeSeed: number;
  sx: number;
  sy: number;
  index: number;
}

export function referenceReckoning(galaxy: GalaxyDetail | null): Reckoning | null {
  if (!galaxy || galaxy.reckonings.length === 0) return null;
  return [...galaxy.reckonings].sort(
    (left, right) => right.cultureIds.length - left.cultureIds.length || left.id - right.id,
  )[0] ?? null;
}

export function reckoningArticleLink(
  address: GalaxyAddress,
  reckoning: Reckoning,
): ArticleLink {
  return {
    title: reckoning.name,
    path: `${address.universeSeed}/g/${address.sx}/${address.sy}/${address.index}/reck/${reckoning.id}`,
  };
}

export function formatReckonedYear(year: number, reckoning: Reckoning): string {
  return `${year} ${reckoning.name}`;
}

export function convertReckoningYear(
  year: number,
  source: Pick<Reckoning, "daysPerYear" | "epochOffsetDays">,
  target: Pick<Reckoning, "daysPerYear" | "epochOffsetDays">,
): number | null {
  if (
    !Number.isFinite(year) ||
    !Number.isFinite(source.daysPerYear) ||
    source.daysPerYear <= 0 ||
    !Number.isFinite(target.daysPerYear) ||
    target.daysPerYear <= 0 ||
    !Number.isFinite(source.epochOffsetDays) ||
    !Number.isFinite(target.epochOffsetDays)
  ) {
    return null;
  }
  const sharedEpochDay = year * source.daysPerYear + source.epochOffsetDays;
  return (sharedEpochDay - target.epochOffsetDays) / target.daysPerYear;
}
