interface MeasuredFood {
  name: string;
  quantity: number;
  unit: string;
}
export function kitchenNumber(
  quantity: number,
  unit: string,
  aloud?: boolean,
): string;
export function measure(
  item: MeasuredFood,
  multiplier?: number,
  aloud?: boolean,
): string;
export function formatItem(item: MeasuredFood, aloud?: boolean): string;
