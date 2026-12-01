function initial(): {
  highlighted: boolean;
  inCard: boolean;
  width: number;
  faded: boolean;
} {
  return { highlighted: false, inCard: false, width: 100, faded: false };
}

export const styled = $state(initial());

export function resetStyled(): void {
  Object.assign(styled, initial());
}
