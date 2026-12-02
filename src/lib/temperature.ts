export function formatTemperature(kelvin: number): string {
  const celsius = Math.round(kelvin - 273.15);
  return `${Math.round(kelvin)} K (${celsius} °C)`;
}
