"use client";

import { useState } from "react";
import type { Question, GuessResult } from "@/types/game";
import { formatQuestionNumber, unitLabel } from "@/lib/format";
import { getAverageAccuracy, getDailyScore } from "@/lib/scoring";
import { ShareButton } from "./ShareButton";

export function ResultsScreen({ dayNumber, questions, results, streak }: {
  dayNumber: number; questions: Question[]; results: GuessResult[]; streak: number;
}) {
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const score = getDailyScore(results);
  const averageAccuracy = getAverageAccuracy(results);
  const averageLabel = averageAccuracy.toFixed(2);
  const tiers = results.map((r) => r.tier).join("");

  const toggle = (questionId: string) => {
    setExpanded((previous) => {
      const next = new Set(previous);
      if (next.has(questionId)) next.delete(questionId);
      else next.add(questionId);
      return next;
    });
  };

  return (
    <section className="game-panel results-panel">
      <span className="eyebrow">DAY {String(dayNumber).padStart(2, "0")} COMPLETE</span>
      <div className="results-emoji">✳</div>
      <h1>That&apos;s today&apos;s five.</h1>
      <div className="big-score">{score}<span>/500</span></div>
      <p className="results-subtitle">You got {score} out of 500 points.</p>
      <div className="results-stats">
        <div><strong>{averageLabel}%</strong><span>average accuracy</span></div>
        <div><strong>🔥 {streak}</strong><span>day streak</span></div>
      </div>
      <div className="result-list">
        {questions.map((question, i) => {
          const result = results[i];
          const detailId = `result-detail-${question.id}`;
          const isOpen = expanded.has(question.id);
          const unit = unitLabel(question);

          return (
            <div className="result-item" key={question.id}>
              <button
                type="button"
                className={isOpen ? "result-row open" : "result-row"}
                onClick={() => toggle(question.id)}
                aria-expanded={isOpen}
                aria-controls={detailId}
                disabled={!result}
              >
                <span className="result-index">0{i + 1}</span>
                <span className="result-question">{question.prompt}</span>
                <span className="result-score">
                  {result ? `${result.tier} ${result.score}` : "—"}
                </span>
                <svg
                  className="result-chevron"
                  viewBox="0 0 12 12"
                  width="12"
                  height="12"
                  aria-hidden="true"
                  focusable="false"
                >
                  <path
                    d="M2.5 4.5 6 8l3.5-3.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
              {isOpen && result && (
                <div className="result-detail" id={detailId}>
                  <div>
                    <span className="eyebrow">YOUR ANSWER</span>
                    <strong>
                      {formatQuestionNumber(result.guess, question)}
                      {unit && <small> {unit}</small>}
                    </strong>
                  </div>
                  <div>
                    <span className="eyebrow">CORRECT ANSWER</span>
                    <strong>
                      {formatQuestionNumber(question.answer, question)}
                      {unit && <small> {unit}</small>}
                    </strong>
                  </div>

                  <div className="result-source">
                    <a
                        className="source-link"
                        href={question.source.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Source: {question.source.name} · {question.source.asOf} ↗
                      </a>        
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <ShareButton dayNumber={dayNumber} score={score} tiers={tiers} averageAccuracy={averageAccuracy} />
      <p className="come-back">Same time tomorrow?</p>
    </section>
  );
}
