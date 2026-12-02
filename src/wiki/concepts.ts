import { encodePath, slugify, type ConceptId, type ConceptKind } from "./ids";

export interface ConceptDefinition {
  id: ConceptId;
  title: string;
  description: string;
  related: ConceptId[];
}

const VALUES_BY_KIND: Partial<Record<ConceptKind, readonly string[]>> = {
  morphology: ["Spiral", "Barred Spiral", "Elliptical", "Irregular"],
  "spectral-class": ["O", "B", "A", "F", "G", "K", "M"],
  "planet-type": [
    "Asteroid Belt", "Terrestrial", "Continental Cradle", "Gas Giant", "Ice Giant", "Cryo-Dwarf",
    "Temperate Terran", "Pelagic Ocean World", "Arid Steppe World", "Volcanic Scoria",
    "Super-Earth Silicate", "Barren Iron-Rock",
  ],
  "atmosphere-gas": ["H₂", "He", "CH₄", "N₂", "O₂", "CO₂", "Ar", "SO₂", "Trace Exosphere"],
  "biome-kind": [
    "Atmospheric Band", "Vortex Zone", "Polar Vortex", "Primary Biosphere", "Deep Ocean", "Alpine Ridge",
    "Coastal Wetland", "Basaltic Basin", "Tectonic Rift", "Polar Frost", "Smelting Scar",
    "Boreal Cryo-Steppe",
  ],
  "rock-class": ["Igneous", "Metamorphic", "Sedimentary"],
  "crystal-system": ["Cubic", "Orthorhombic", "Monoclinic", "Tetragonal", "Hexagonal", "Trigonal"],
  luster: ["Metallic", "Sub-Metallic", "Vitreous", "Adamantine", "Pearly", "Resinous"],
  "cluster-type": ["Globular Cluster", "Open H-II Nebula Cluster"],
  "crust-regime": [
    "Supercritical Metallic Hydrogen Core", "Silicate-Basaltic Crust", "Carbonaceous-Carbide Lithosphere",
    "Ferro-Sulfurous Mantle", "Cryo-Silicate Shell",
  ],
  "tectonic-state": [
    "Deep Convective Dynamo", "Active Subduction & Plate Tectonics", "Stagnant-Lid Plume Volcanism",
    "Tidally Flexed Faulting", "Geologically Quiescent",
  ],
  "ecology-status": [
    "Abiotic", "Pristine Equilibrium", "Trophic Cascade (Herbivore Release)", "Ecosystem Collapse",
  ],
  government: [
    "Clan Confederation", "Bureaucratic Star-Hegemony", "Mercantile Void-Guild",
    "Eusocial Consensus Hive", "Monastic Archive Technocracy", "Matriarchal Archonate",
  ],
  ethos: ["Extractive", "Symbiotic", "Agrarian-Transformative", "Techno-Ascetic"],
  "body-plan": [
    "Hexapodal Carapace", "Bilateral Avian-Saurian", "Radial Cephalopoid", "Quadrupedal Centauroid",
    "Bipedal Litho-Derm", "Serpentine Finned",
  ],
  symmetry: ["Bilateral", "Trilateral", "Pentameral", "Biradial"],
  respiration: ["Oxygen-Hemocyanin", "Oxygen-Hemoglobin", "Methane-Sulfur", "Chlorine-Silane"],
  sense: [
    "Tetrachromatic Vision & Electroreception", "Echolocation & Infrared Pits",
    "Chemoreceptive Antennae & Magnetoreception", "Polarized UV Vision & Seismic Lateral Line",
  ],
  "vocal-tract": [
    "Syrinx & Resonant Air Sacs", "Dual Glottal Folds & Labial Velum",
    "Chitinous Stridulator & Spiracles", "Tympanic Mantle Membrane",
  ],
  "word-order": ["SOV", "SVO", "VSO", "OSV"],
  "plural-strategy": ["Suffix (-ak)", "Suffix (-ith)", "Prefix (za-)", "Prefix (mor-)", "Reduplication"],
  "settlement-role": [
    "Provincial Capital", "Deep-Core Strip Mine", "Bio-Dome Arcology", "Industrial Hub", "Ore-Basin City",
    "Smelting Outpost", "Canopy Commune", "Bio-Canal Haven", "Ecological Preserve", "Agricultural Basin",
    "Terrace City", "Seed Archive", "Subsurface Enclave", "Research Vault", "Pressure-Habitat Node",
  ],
  "urban-plan": [
    "Concentric Garden Rings", "Hexagonal Subterranean Arcology", "Industrial Foundry Grid",
    "Radial Spire Citadel", "Radial Smelting Campus", "Rail-Spoke Refinery District",
    "Deep-Core Terrace Network", "Organic Bio-Canal Terraces", "Canopy Commons", "Habitat Weave",
    "Watershed Garden Courts", "Terraced Foodways", "Irrigation Lattice", "Orchard-Circle Districts",
    "Buried Linear Habitats", "Cavern Vault Network", "Compact Pressure Cells",
  ],
  "building-role": [
    "Governance Citadel", "Orbital Starport", "Primary Habitat Arcology", "Xenobiology & Flora Station",
    "Linguistic & Cultural Archive", "Geothermal & Core Tap", "Currency Exchange Hall",
    "Transit and Civic Forum",
  ],
  "building-shape": ["spire", "pad", "foundry", "dome", "bio", "forum", "reactor"],
  "industry-type": ["Extraction", "Refining", "Agriculture", "Manufacturing", "Research", "Trade", "Mining", "Terraforming"],
};

const GAS_TITLES: Record<string, string> = {
  "H₂": "Molecular Hydrogen",
  He: "Helium",
  "CH₄": "Methane",
  "N₂": "Diatomic Nitrogen",
  "O₂": "Diatomic Oxygen",
  "CO₂": "Carbon Dioxide",
  Ar: "Argon",
  "SO₂": "Sulfur Dioxide",
  "Trace Exosphere": "Trace Exosphere",
};

const GAS_DESCRIPTIONS: Record<string, string> = {
  "H₂": "Molecular hydrogen is the lightest diatomic molecule. In planetary atmospheres it is a major component of gas giants and can also occur in smaller amounts on rocky worlds.",
  He: "Helium is a light, chemically inert noble gas. Its abundance can reveal atmospheric escape, stellar processing, and the history of a planet's volatile inventory.",
  "CH₄": "Methane is a carbon-bearing gas that can be produced by geological or biological processes. It absorbs infrared radiation and can influence atmospheric climate.",
  "N₂": "Diatomic nitrogen is a stable molecule that commonly forms the bulk of a terrestrial atmosphere. It moderates atmospheric pressure and participates in biological nitrogen cycles.",
  "O₂": "Diatomic oxygen is a reactive gas used in aerobic respiration. Persistent atmospheric oxygen can be evidence of active chemistry or life, though it is not proof by itself.",
  "CO₂": "Carbon dioxide is a molecule made of one carbon atom and two oxygen atoms. It absorbs infrared radiation, contributes to planetary greenhouse warming, and is used by photosynthetic organisms as a carbon source.",
  Ar: "Argon is a chemically inert noble gas. Because it reacts very little, its atmospheric abundance can preserve clues about planetary formation and volatile loss.",
  "SO₂": "Sulfur dioxide is a reactive sulfur-bearing gas often associated with volcanism. It can form aerosols and influence atmospheric chemistry and climate.",
  "Trace Exosphere": "A trace exosphere is the extremely sparse outer envelope of a body, where particles rarely collide. Its composition is shaped by surface release, radiation, and escape to space.",
};

const KIND_EXPLANATIONS: Record<ConceptKind, (title: string) => string> = {
  morphology: (title) => `${title} describes the large-scale arrangement of a galaxy's stars, central bulge, and disk. Astronomers use morphology to compare galactic structure and infer how a galaxy has evolved.`,
  "spectral-class": (title) => `${title} is a stellar spectral class based on the pattern of light emitted by a star. The class indicates its approximate surface temperature and helps distinguish stars with different physical properties.`,
  "planet-type": (title) => `${title} is a planetary classification describing a world's broad physical character, such as its composition, volatile content, or surface environment. It provides a concise guide to the conditions expected on that body.`,
  "atmosphere-gas": (title) => `${title} is a constituent recorded in a planetary atmosphere. Its abundance and chemical behavior help determine atmospheric pressure, climate, and the reactions available to the planet.`,
  "biome-kind": (title) => `${title} identifies a recurring habitat type shaped by local climate, terrain, and available energy. A biome groups environments that support related ecological conditions.`,
  "rock-class": (title) => `${title} is a broad rock category distinguished by how the material formed. Geologists use the category to interpret the processes that shaped a planet's crust.`,
  "crystal-system": (title) => `${title} is a crystal system: a classification of the symmetry and geometry of a mineral's repeating atomic structure. This structure affects the mineral's physical properties and how it forms.`,
  luster: (title) => `${title} describes how a mineral's surface reflects light. Luster is a visible diagnostic property used alongside composition, hardness, and crystal form to identify a mineral.`,
  "cluster-type": (title) => `${title} is a stellar grouping classified by its structure and origin. Cluster membership helps astronomers compare the ages and formation histories of nearby stars.`,
  "crust-regime": (title) => `${title} describes a broad compositional or structural regime within a world's outer solid layers. It summarizes the materials and conditions that shape the planet's crust and mantle.`,
  "tectonic-state": (title) => `${title} describes the dominant style of geological activity in a world. It distinguishes how heat and stress move through the interior and how they reshape the surface.`,
  "ecology-status": (title) => `${title} characterizes the recorded condition of an ecosystem, including whether it is stable, changing, or under severe stress. The label summarizes ecological evidence rather than naming a species.`,
  government: (title) => `${title} describes an arrangement of political authority and decision making. It identifies how a society selects leaders, distributes power, and coordinates public rules.`,
  ethos: (title) => `${title} is a named social ethos: a shared set of priorities that influences how a culture balances production, community, and its environment.`,
  "body-plan": (title) => `${title} describes the overall arrangement of an organism's body and limbs. Comparative biologists use body plans to distinguish anatomical patterns without implying that different species are closely related.`,
  symmetry: (title) => `${title} describes how an organism's body is arranged around one or more axes or planes. Symmetry is a basic feature of body organization and can relate to how an organism moves and senses its surroundings.`,
  respiration: (title) => `${title} identifies a respiratory chemistry: the substances an organism uses to exchange gases and support metabolism. It links physiology to the chemical conditions in the organism's habitat.`,
  sense: (title) => `${title} names a combination of sensory capabilities. It describes what kinds of signals an organism can detect and how those signals help it navigate and respond to its environment.`,
  "vocal-tract": (title) => `${title} describes the anatomy and mechanism an organism uses to produce or shape sound. A syrinx generates sound at the airway, while resonant air sacs modify and amplify its calls.`,
  "word-order": (title) => `${title} is a grammatical label for the default order of subject, object, and verb in a clause. In ${title}, the letters indicate which of those elements comes first, second, and last.`,
  "plural-strategy": (title) => `${title} describes a language's grammatical method for marking more than one entity. A language may signal plurality through an affix or by repeating part of a word.`,
  "settlement-role": (title) => `${title} describes the principal function a settlement serves within its region, such as administration, extraction, research, or habitation.`,
  "urban-plan": (title) => `${title} describes the spatial pattern used to arrange streets, services, and buildings in a settlement. The plan reflects how residents move through the city and how it responds to local terrain and needs.`,
  "building-role": (title) => `${title} identifies the main civic, residential, industrial, or scientific purpose of a building. Its role explains how the structure contributes to the settlement around it.`,
  "building-shape": (title) => `${title} is a building form used to group structures by their visible shape and construction pattern. The form provides a compact description of how the building is organized.`,
  "industry-type": (title) => `${title} is an economic activity that organizes work around a particular kind of production or service. It describes the role an industry plays in a settlement's economy.`,
};

function describeConcept(kind: ConceptKind, value: string, title: string): string {
  if (kind === "atmosphere-gas" && GAS_DESCRIPTIONS[value]) return GAS_DESCRIPTIONS[value];
  return KIND_EXPLANATIONS[kind](title);
}

const conceptsByKey = new Map<string, ConceptDefinition>();

function conceptKey(id: ConceptId): string {
  return `${id.kind}:${id.slug}`;
}

function makeSlug(value: string): string {
  const slug = slugify(value);
  if (slug) return slug;
  return `value-${Array.from(value, (character) => (character.codePointAt(0) ?? 0).toString(16)).join("-")}`;
}

function register(kind: ConceptKind, value: string): ConceptDefinition {
  const title = kind === "atmosphere-gas" ? GAS_TITLES[value] ?? value : value;
  const id = { kind, slug: makeSlug(title) };
  const definition: ConceptDefinition = {
    id,
    title,
    description: describeConcept(kind, value, title),
    related: [],
  };
  conceptsByKey.set(conceptKey(id), definition);
  return definition;
}

export const CONCEPTS: ConceptDefinition[] = Object.entries(VALUES_BY_KIND).flatMap(([kind, values]) =>
  (values ?? []).map((value) => register(kind as ConceptKind, value)),
);

export function getConcept(id: ConceptId): ConceptDefinition | null {
  return conceptsByKey.get(conceptKey(id)) ?? null;
}

export function biomeKindLabel(kind: string): string {
  if (kind === "#b45309") return "Smelting Scar";
  if (kind === "#cbd5e1") return "Boreal Cryo-Steppe";
  return kind;
}

export function conceptForValue(kind: ConceptKind, value: string): ConceptId {
  const normalized = (kind === "biome-kind" ? biomeKindLabel(value) : value).trim();
  if (!normalized) throw new Error("Concept value must not be empty");

  const title = kind === "atmosphere-gas" ? GAS_TITLES[normalized] ?? normalized : normalized;
  const id = { kind, slug: makeSlug(title) };
  if (!conceptsByKey.has(conceptKey(id))) {
    const definition: ConceptDefinition = {
      id,
      title,
      description: describeConcept(kind, normalized, title),
      related: [],
    };
    conceptsByKey.set(conceptKey(id), definition);
    CONCEPTS.push(definition);
  }
  return id;
}

export function conceptLinksForValue(
  kind: ConceptKind,
  value: string,
): { title: string; path: string } | null {
  const id = conceptForValue(kind, value);
  const concept = getConcept(id);
  return concept ? { title: concept.title, path: encodePath(id) } : null;
}
