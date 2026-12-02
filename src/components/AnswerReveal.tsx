import type { Question, GuessResult } from "@/types/game";
import {
  formatFold,
  formatNumber,
  formatQuestionNumber,
  unitLabel,
} from "@/lib/format";

function accuracyLabel(question: Question, result: GuessResult, difference: number) {
  const direction =
    result.guess > question.answer
      ? "too high"
      : result.guess < question.answer
        ? "too low"
        : "exactly right";

  if (question.answerType === "percent") {
    return `${formatNumber(difference)} percentage points ${direction}`;
  }
  if (question.answerType === "year") {
    return `${formatNumber(difference)} years ${direction}`;
  }
  if (question.input.kind !== "log") {
    return `${formatNumber(difference)} ${question.input.unit} ${direction}`;
  }
  return `${formatFold(result.foldError)} off`;
}

export function AnswerReveal({
  question,
  result,
  onNext,
  isLast,
}: {
  question: Question;
  result: GuessResult;
  onNext: () => void;
  isLast: boolean;
}) {
  const difference = Math.abs(result.guess - question.answer);
  const close =
    question.answerType === "percent" || question.input.kind !== "log"
      ? result.score >= 60
      : result.foldError <= 2;
  const title =
    result.score === 100 ? "Nailed it!" : close ? "Pretty close." : "Well... ish.";
  const unit = unitLabel(question);

  return (
    <section className="game-panel reveal-panel">
      <span className="eyebrow">THE REVEAL</span>
      <div className="reveal-tier">{result.tier}</div>
      <h1>{title}</h1>
      <div className="answer-comparison">
        <div>
          <span className="eyebrow">YOUR GUESS</span>
          <strong>
            {formatQuestionNumber(result.guess, question)}
            {unit && <small> {unit}</small>}
          </strong>
        </div>
        <div>
          <span className="eyebrow">THE ANSWER</span>
          <strong>
            {formatQuestionNumber(question.answer, question)}
            {unit && <small> {unit}</small>}
          </strong>
        </div>
      </div>
      <div className="score-strip">
        <div>
          <span className="eyebrow">QUESTION SCORE</span>
          <strong>
            {result.score}
            <small>/100</small>
          </strong>
        </div>
        <div>
          <span className="eyebrow">ACCURACY</span>
          <strong>{accuracyLabel(question, result, difference)}</strong>
        </div>
      </div>
      <p className="fun-fact">{question.fact}</p>
      <a
        className="source-link"
        href={question.source.url}
        target="_blank"
        rel="noreferrer"
      >
        Source: {question.source.name} · {question.source.asOf} ↗
      </a>
      <button className="primary-button" onClick={onNext}>
        {isLast ? "See my results" : "Next question"} <span>→</span>
      </button>
    </section>
  );
}
