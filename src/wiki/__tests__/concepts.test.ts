import { describe, expect, it } from "vitest";
import { generateGalaxyDetail } from "../../galaxy/generateGalaxy";
import { getSystemCatalog } from "../../galaxy/systemCatalog";
import { getUniverseSector } from "../../universe/sectors";
import {
  CONCEPTS,
  biomeKindLabel,
  conceptForValue,
  conceptLinksForValue,
  getConcept,
} from "../concepts";
import type { ConceptKind } from "../ids";

describe("concepts", () => {
  it("resolves registered concepts and links", () => {
    expect(getConcept({ kind: "planet-type", slug: "gas-giant" })?.title).toBe("Gas Giant");
    expect(getConcept({ kind: "morphology", slug: "barred-spiral" })?.title).toBe("Barred Spiral");
    const gasId = conceptForValue("atmosphere-gas", "H₂");
    expect(getConcept(gasId)?.title).toBe("Molecular Hydrogen");
    expect(conceptLinksForValue("atmosphere-gas", "H₂")).toEqual({
      title: "Molecular Hydrogen",
      path: "concept/atmosphere-gas/molecular-hydrogen",
    });
  });

  it("normalizes the known hex biome kinds without changing other values", () => {
    expect(biomeKindLabel("#b45309")).toBe("Smelting Scar");
    expect(biomeKindLabel("#cbd5e1")).toBe("Boreal Cryo-Steppe");
    expect(biomeKindLabel("Polar Frost")).toBe("Polar Frost");
  });

  it("registers unknown values instead of returning null", () => {
    const id = conceptForValue("government", "Test Assembly");
    const concept = getConcept(id);
    expect(concept?.title).toBe("Test Assembly");
    expect(concept?.description).toContain("political authority and decision making");
    expect(CONCEPTS).toContain(concept);
  });

  it("explains scientific concepts with subject-specific definitions", () => {
    const carbonDioxide = getConcept(conceptForValue("atmosphere-gas", "CO₂"));
    const vocalTract = getConcept(conceptForValue("vocal-tract", "Syrinx & Resonant Air Sacs"));

    expect(carbonDioxide?.description).toContain("one carbon atom and two oxygen atoms");
    expect(carbonDioxide?.description).toContain("greenhouse warming");
    expect(vocalTract?.description).toContain("syrinx generates sound");
    expect(vocalTract?.description).toContain("resonant air sacs");
    expect(CONCEPTS.every((concept) => !concept.description.startsWith("A classified"))).toBe(true);
  });

  it("has unique IDs", () => {
    const ids = CONCEPTS.map((concept) => `${concept.id.kind}:${concept.id.slug}`);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("pre-registers the declared concept vocabulary", () => {
    const values: Array<[ConceptKind, string]> = [
      ["morphology", "Spiral"], ["morphology", "Barred Spiral"], ["morphology", "Elliptical"], ["morphology", "Irregular"],
      ...["O", "B", "A", "F", "G", "K", "M"].map((value): [ConceptKind, string] => ["spectral-class", value]),
      ...[
        "Asteroid Belt", "Terrestrial", "Continental Cradle", "Gas Giant", "Ice Giant", "Cryo-Dwarf",
        "Temperate Terran", "Pelagic Ocean World", "Arid Steppe World", "Volcanic Scoria",
        "Super-Earth Silicate", "Barren Iron-Rock",
      ].map((value): [ConceptKind, string] => ["planet-type", value]),
      ...[
        "Atmospheric Band", "Vortex Zone", "Polar Vortex", "Primary Biosphere", "Deep Ocean", "Alpine Ridge",
        "Coastal Wetland", "Basaltic Basin", "Tectonic Rift", "Polar Frost", "Smelting Scar", "Boreal Cryo-Steppe",
      ].map((value): [ConceptKind, string] => ["biome-kind", value]),
      ...["Igneous", "Metamorphic", "Sedimentary"].map((value): [ConceptKind, string] => ["rock-class", value]),
      ...["Cubic", "Orthorhombic", "Monoclinic", "Tetragonal", "Hexagonal", "Trigonal"].map((value): [ConceptKind, string] => ["crystal-system", value]),
      ...["Metallic", "Sub-Metallic", "Vitreous", "Adamantine", "Pearly"].map((value): [ConceptKind, string] => ["luster", value]),
      ["cluster-type", "Globular Cluster"], ["cluster-type", "Open H-II Nebula Cluster"],
      ...[
        "Silicate-Basaltic Crust", "Carbonaceous-Carbide Lithosphere",
        "Ferro-Sulfurous Mantle", "Cryo-Silicate Shell",
      ].map((value): [ConceptKind, string] => ["crust-regime", value]),
      ...[
        "Active Subduction & Plate Tectonics", "Stagnant-Lid Plume Volcanism",
        "Tidally Flexed Faulting", "Geologically Quiescent",
      ].map((value): [ConceptKind, string] => ["tectonic-state", value]),
      ...["Abiotic", "Pristine Equilibrium", "Trophic Cascade (Herbivore Release)", "Ecosystem Collapse"].map((value): [ConceptKind, string] => ["ecology-status", value]),
      ...[
        "Clan Confederation", "Bureaucratic Star-Hegemony", "Mercantile Void-Guild", "Eusocial Consensus Hive",
        "Monastic Archive Technocracy", "Matriarchal Archonate",
      ].map((value): [ConceptKind, string] => ["government", value]),
      ...["Extractive", "Symbiotic", "Agrarian-Transformative", "Techno-Ascetic"].map((value): [ConceptKind, string] => ["ethos", value]),
      ...[
        "Hexapodal Carapace", "Bilateral Avian-Saurian", "Radial Cephalopoid", "Quadrupedal Centauroid",
        "Bipedal Litho-Derm", "Serpentine Finned",
      ].map((value): [ConceptKind, string] => ["body-plan", value]),
      ...["Bilateral", "Trilateral", "Pentameral", "Biradial"].map((value): [ConceptKind, string] => ["symmetry", value]),
      ...["Oxygen-Hemocyanin", "Oxygen-Hemoglobin", "Methane-Sulfur", "Chlorine-Silane"].map((value): [ConceptKind, string] => ["respiration", value]),
      ...[
        "Tetrachromatic Vision & Electroreception", "Echolocation & Infrared Pits",
        "Chemoreceptive Antennae & Magnetoreception", "Polarized UV Vision & Seismic Lateral Line",
      ].map((value): [ConceptKind, string] => ["sense", value]),
      ...[
        "Syrinx & Resonant Air Sacs", "Dual Glottal Folds & Labial Velum",
        "Chitinous Stridulator & Spiracles", "Tympanic Mantle Membrane",
      ].map((value): [ConceptKind, string] => ["vocal-tract", value]),
      ...["SOV", "SVO", "VSO", "OSV"].map((value): [ConceptKind, string] => ["word-order", value]),
      ...["Suffix (-ak)", "Suffix (-ith)", "Prefix (za-)", "Prefix (mor-)", "Reduplication"].map((value): [ConceptKind, string] => ["plural-strategy", value]),
      ...["Provincial Capital", "Deep-Core Strip Mine", "Bio-Dome Arcology"].map((value): [ConceptKind, string] => ["settlement-role", value]),
      ...[
        "Concentric Garden Rings", "Hexagonal Subterranean Arcology", "Industrial Foundry Grid", "Radial Spire Citadel",
      ].map((value): [ConceptKind, string] => ["urban-plan", value]),
      ...[
        "Governance Citadel", "Orbital Starport", "Primary Habitat Arcology", "Xenobiology & Flora Station",
        "Linguistic & Cultural Archive", "Geothermal & Core Tap",
      ].map((value): [ConceptKind, string] => ["building-role", value]),
      ...["spire", "pad", "foundry", "dome", "bio", "forum", "reactor"].map((value): [ConceptKind, string] => ["building-shape", value]),
      ...[
        ["H₂", "Molecular Hydrogen"], ["He", "Helium"], ["CH₄", "Methane"], ["N₂", "Diatomic Nitrogen"],
        ["O₂", "Diatomic Oxygen"], ["CO₂", "Carbon Dioxide"], ["Ar", "Argon"], ["SO₂", "Sulfur Dioxide"],
        ["Trace Exosphere", "Trace Exosphere"],
      ].map(([value]): [ConceptKind, string] => ["atmosphere-gas", value]),
      ...["Extraction", "Refining", "Agriculture", "Manufacturing", "Research", "Trade", "Mining", "Terraforming"].map((value): [ConceptKind, string] => ["industry-type", value]),
    ];

    const registeredIds = new Set(CONCEPTS.map((concept) => `${concept.id.kind}:${concept.id.slug}`));
    for (const [kind, value] of values) {
      const id = conceptForValue(kind, value);
      expect(registeredIds.has(`${id.kind}:${id.slug}`), `${kind}: ${value}`).toBe(true);
    }
    expect(getConcept(conceptForValue("atmosphere-gas", "H₂"))?.title).toBe("Molecular Hydrogen");
  });

  it("covers every concept string emitted by a sample galaxy", () => {
    const meta = getUniverseSector(0, 0, 42077).galaxies[0];
    const galaxy = generateGalaxyDetail(meta);
    const registeredIds = new Set(CONCEPTS.map((concept) => `${concept.id.kind}:${concept.id.slug}`));
    const values: Array<[ConceptKind, string]> = [["morphology", meta.morphology]];
    for (const cluster of galaxy.clusters) values.push(["cluster-type", cluster.type]);
    for (const race of galaxy.races) {
      values.push(["body-plan", race.physiology.bodyPlan]);
      values.push(["symmetry", race.physiology.symmetry]);
      values.push(["respiration", race.physiology.respiration]);
      values.push(["sense", race.physiology.senses]);
      values.push(["vocal-tract", race.physiology.vocalTract]);
    }
    for (const culture of galaxy.cultures) {
      values.push(["government", culture.government]);
      values.push(["ethos", culture.ethos.name]);
      values.push(["word-order", culture.language.wordOrder]);
      values.push(["plural-strategy", culture.language.pluralRule]);
    }
    const catalog = getSystemCatalog(galaxy);
    for (const systemId of catalog.sample(128)) {
      const system = catalog.resolveSystem(systemId);
      if (!system) continue;
      for (const star of system.stars) {
        if (star.objectClass === "main-sequence" && star.spectral) {
          values.push(["spectral-class", star.spectral]);
        }
      }
      for (const planet of system.planets) {
        if (planet.isBelt) continue;
        values.push(["planet-type", planet.type]);
        if (!planet.type.includes("Giant")) {
          values.push(["crust-regime", planet.geology.crustRegime]);
          values.push(["tectonic-state", planet.geology.tectonics]);
        }
        values.push(["ecology-status", planet.ecology.status]);
        for (const gas of planet.atmosphere) values.push(["atmosphere-gas", gas.gas]);
        for (const biome of planet.cartography.biomes) values.push(["biome-kind", biome.kind]);
        for (const rock of planet.geology.rocks) values.push(["rock-class", rock.class]);
        for (const mineral of planet.geology.minerals) {
          values.push(["crystal-system", mineral.crystalSystem]);
          values.push(["luster", mineral.luster]);
        }
        for (const settlement of planet.cartography.settlements) {
          values.push(["settlement-role", settlement.role]);
          values.push(["urban-plan", settlement.urbanPlan]);
          for (const building of settlement.buildings) {
            values.push(["building-role", building.role]);
            values.push(["building-shape", building.shape]);
          }
        }
      }
    }
    for (const [kind, value] of values) {
      const id = conceptForValue(kind, value);
      const context = `${kind}: ${value}`;
      if (kind === "building-role" && value.endsWith(" Refinery")) {
        expect(getConcept(id)?.title, context).toBe(value);
      } else {
        expect(registeredIds.has(`${id.kind}:${id.slug}`), context).toBe(true);
      }
    }
  });
});
