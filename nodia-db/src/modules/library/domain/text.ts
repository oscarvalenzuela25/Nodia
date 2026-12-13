export function isControlCharacter(character: string): boolean {
  return character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127;
}
