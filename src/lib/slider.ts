import type { QuestionInput } from "@/types/content";

export type SliderInput = Pick<QuestionInput, "min" | "max" | "step" | "kind">;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** Number of decimal places needed to represent a step exactly. */
export function stepDecimals(step: number): number {
  if (Number.isInteger(step)) return 0;
  const text = step.toFixed(10).replace(/0+$/, "");
  const dot = text.indexOf(".");
  return dot === -1 ? 0 : text.length - dot - 1;
}

export function snapToStep(
  value: number,
  input: Pick<QuestionInput, "min" | "max" | "step">,
): number {
  const steps = Math.round((value - input.min) / input.step);
  const snapped = input.min + steps * input.step;
  const rounded = Number(snapped.toFixed(stepDecimals(input.step)));
  return clamp(rounded, input.min, input.max);
}

export function toSliderPosition(
  value: number,
  input: Pick<QuestionInput, "min" | "max" | "kind">,
): number {
  const clamped = clamp(value, input.min, input.max);
  if (input.kind === "log") {
    return (
      (Math.log(clamped) - Math.log(input.min)) /
      (Math.log(input.max) - Math.log(input.min))
    );
  }
  return (clamped - input.min) / (input.max - input.min);
}

export function fromSliderPosition(position: number, input: SliderInput): number {
  const progress = clamp(position, 0, 1);
  const raw =
    input.kind === "log"
      ? Math.exp(
          Math.log(input.min) +
            progress * (Math.log(input.max) - Math.log(input.min)),
        )
      : input.min + progress * (input.max - input.min);
  return snapToStep(raw, input);
}
