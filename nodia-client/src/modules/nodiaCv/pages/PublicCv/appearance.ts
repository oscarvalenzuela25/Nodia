export const publicCvBackgrounds = ["sage", "sand", "mist"] as const;
export type PublicCvBackground = (typeof publicCvBackgrounds)[number];

export const publicCvTextSize = { min: 90, max: 150, step: 10, initial: 100 } as const;

export function readPublicCvBackground(value: string | null): PublicCvBackground {
  return publicCvBackgrounds.find(background => background === value) ?? "sage";
}

export function readPublicCvTextSize(value: string | null): number {
  const size = Number(value);
  const { min, max, step, initial } = publicCvTextSize;
  return size >= min && size <= max && (size - min) % step === 0 ? size : initial;
}
