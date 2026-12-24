/** Chaque merveille vit dans son fichier ; l'ordre est celui du parcours (plan.ts). */
import type { Merveille } from '../types';

const modules = import.meta.glob<{ default: Merveille }>('./*.ts', { eager: true });
export const MERVEILLES: Merveille[] = Object.entries(modules).filter(([k]) => !k.endsWith('index.ts')).map(([, m]) => m.default);
