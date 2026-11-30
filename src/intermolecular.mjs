const SOURCE_AMPLITUDE = 0.56;
const TAU = 2 * Math.PI;

function finiteInRange(value, fallback, min, max) {
  return Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
}

// A dimensionless teaching model for two collinear dipoles with fixed positive centers.
// The signs describe electron-cloud displacement along their shared axis.
// The London phase, measured in cycles, presents correlated configurations with zero
// mean displacement. It has no physical time scale. The left polarizability is fixed.
export function sampleIntermolecularInteraction(
  { mode = 'induction', distance = 1, polarizability = 1, orientation = 1 } = {},
  phase = 0,
) {
  const separation = finiteInRange(distance, 1, 1, 2.5);
  const alpha = finiteInRange(polarizability, 1, 0, 2);
  const cycle = Number.isFinite(phase) ? phase % 1 : 0;
  const sourceDisplacement = SOURCE_AMPLITUDE *
    (mode === 'london' ? Math.sin(TAU * cycle) : orientation === -1 ? -1 : 1);

  // The collinear field at the neighboring center points along the source dipole.
  // The induced moment responds linearly to that dipole field, so its displacement scales as 1/r³.
  const inducedDisplacement = alpha === 0 ? 0 : alpha * sourceDisplacement / separation ** 3;
  // Report the magnitude of the leading attraction energy at fixed source species.
  // Its normalization is |U| = 1 for alpha = 1 and r = 1.
  const relativeEnergy = alpha / separation ** 6;
  return { sourceDisplacement, inducedDisplacement, relativeEnergy };
}
