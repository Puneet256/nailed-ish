import type { CSSProperties } from "react";
import { formatQuestionNumber, unitLabel } from "@/lib/format";
import { fromSliderPosition, toSliderPosition } from "@/lib/slider";
import type { Question } from "@/types/game";

function sliderHint(question: Question): string {
  if (question.input.kind === "log") {
    return "The scale moves by magnitude, not equal steps.";
  }
  if (question.input.kind === "discrete") {
    return `Snaps in steps of ${formatQuestionNumber(question.input.step, question)}.`;
  }
  if (question.input.format === "year") {
    return "Move along the timeline.";
  }
  return "Move along the scale.";
}

export function EstimateSlider({
  question,
  value,
  onChange,
  disabled,
}: {
  question: Question;
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}) {
  const position = toSliderPosition(value, question.input);
  const display = formatQuestionNumber(value, question);
  const unit = unitLabel(question);
  const ariaLabel =
    question.input.format === "year"
      ? "Guess the year"
      : question.input.format === "percent"
        ? "Guess the percentage"
        : `Guess in ${question.input.unit}`;

  return (
    <div className="slider-wrap">
      <div className="guess-readout">
        <span className="eyebrow">YOUR GUESS</span>
        <div className="guess-value">
          {display}
          {unit && <span className="guess-unit"> {unit}</span>}
        </div>
      </div>
      <input
        className="guess-slider"
        type="range"
        min={0}
        max={1000}
        step={1}
        value={Math.round(position * 1000)}
        disabled={disabled}
        style={{ "--range-progress": `${position * 100}%` } as CSSProperties}
        onChange={(event) => {
          const next = fromSliderPosition(
            Number(event.target.value) / 1000,
            question.input,
          );
          onChange(next);
        }}
        aria-label={ariaLabel}
        aria-valuetext={unit ? `${display} ${unit}` : display}
      />
      <div className="slider-ends">
        <span>{formatQuestionNumber(question.input.min, question)}</span>
        <span>{formatQuestionNumber(question.input.max, question)}</span>
      </div>
      <p className="slider-hint">{sliderHint(question)}</p>
    </div>
  );
}
