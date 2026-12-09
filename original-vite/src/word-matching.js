// Gameplay equivalents, kept separate from the image encoder's candidate labels.
import aliases from './word-aliases.json' with {type:'json'};
export const wordAliases=aliases;
export const normalizeWord=value=>value.trim().toLowerCase().replace(/\s+/g,' ');
export function canonicalWord(value){const normalized=normalizeWord(value);return wordAliases[normalized]||normalized;}
