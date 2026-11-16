export const ABCC_GEOMETRY_ASSETS = [
  { id: "flower-of-life", label: "Flower of Life", url: "/manus-storage/sacred_geometry_flower_of_life_7dae3c71.png" },
  { id: "metatron-cube", label: "Metatron’s Cube", url: "/manus-storage/sacred_geometry_metatron_cube_ef817c9a.png" },
  { id: "vesica-piscis", label: "Vesica Piscis", url: "/manus-storage/sacred_geometry_vesica_piscis_1439b575.png" },
  { id: "star-tetrahedron", label: "Star Tetrahedron", url: "/manus-storage/sacred_geometry_star_tetrahedron_cba00ca0.png" },
  { id: "fibonacci-spiral", label: "Fibonacci Spiral", url: "/manus-storage/sacred_geometry_fibonacci_spiral_df286059.png" },
  { id: "harmonic-series", label: "Harmonic Series", url: "/manus-storage/sacred_geometry_harmonic_series_6c7c2439.png" },
  { id: "circle-of-fifths", label: "Circle of Fifths", url: "/manus-storage/sacred_geometry_circle_of_fifths_0324d1e3.png" },
  { id: "cymatics", label: "Cymatics", url: "/manus-storage/sacred_geometry_cymatics_c3166b83.png" },
  { id: "frequency-waveform", label: "Frequency Waveform", url: "/manus-storage/sacred_geometry_frequency_waveform_e1c60c9b.png" },
  { id: "chakra-frequencies", label: "Chakra Frequencies", url: "/manus-storage/sacred_geometry_chakra_frequencies_0de794ff.png" },
  { id: "chakra-wheel", label: "Chakra Wheel", url: "/manus-storage/sacred_geometry_chakra_wheel_35eaf115.png" },
  { id: "golden-ratio", label: "Golden Ratio", url: "/manus-storage/sacred_geometry_golden_ratio_c32cd4f7.png" },
  { id: "hexagon", label: "Sacred Hexagon", url: "/manus-storage/sacred_geometry_hexagon_bdb680e6.png" },
  { id: "mandala", label: "Mandala", url: "/manus-storage/sacred_geometry_mandala_2ebd9445.png" },
  { id: "platonic-solids", label: "Platonic Solids", url: "/manus-storage/sacred_geometry_platonic_solids_e271f032.png" },
  { id: "sri-yantra", label: "Sri Yantra", url: "/manus-storage/sacred_geometry_sri_yantra_e91e4249.png" },
  { id: "torus", label: "Torus", url: "/manus-storage/sacred_geometry_torus_2efa4d92.png" },
  { id: "tree-of-life", label: "Tree of Life", url: "/manus-storage/sacred_geometry_tree_of_life_9fef3423.png" },
] as const;

export function geometryAssetFor(id: string) {
  return ABCC_GEOMETRY_ASSETS.find((asset) => asset.id === id);
}
