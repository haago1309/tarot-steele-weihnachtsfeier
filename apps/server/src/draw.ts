import { randomInt } from "node:crypto";
import type { Rng } from "@tarot/shared";

export const cryptoRng: Rng = (max) => randomInt(max);
