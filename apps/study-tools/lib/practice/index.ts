// Every practice generator. To add a subject: write a file like
// chemistry.ts that exports a Generator, then add it to this list.
import { movementGenerator, positionGenerator } from "./anatomy";
import { integrationByParts, substitution } from "./calculus";
import { conversionGenerator, stoichiometryGenerator } from "./chemistry";
import { definiteIntegral } from "./definite-integral";
import { partialFractions } from "./partial-fractions";
import { phGenerator } from "./ph";
import type { Generator } from "./types";

export const GENERATORS: Generator[] = [
  integrationByParts,
  substitution,
  partialFractions,
  definiteIntegral,
  stoichiometryGenerator,
  conversionGenerator,
  phGenerator,
  positionGenerator,
  movementGenerator,
];

export function findGenerator(id: string): Generator | null {
  return GENERATORS.find((g) => g.id === id) ?? null;
}

export * from "./types";
