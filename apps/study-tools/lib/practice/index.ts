// Every practice generator. To add a subject: write a file like
// chemistry.ts that exports a Generator, then add it to this list.
import { integrationByParts, substitution } from "./calculus";
import { conversionGenerator, stoichiometryGenerator } from "./chemistry";
import type { Generator } from "./types";

export const GENERATORS: Generator[] = [integrationByParts, substitution, stoichiometryGenerator, conversionGenerator];

export function findGenerator(id: string): Generator | null {
  return GENERATORS.find((g) => g.id === id) ?? null;
}

export * from "./types";
