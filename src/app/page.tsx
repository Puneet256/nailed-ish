"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GameHeader } from "@/components/GameHeader";
import { QuestionCard } from "@/components/QuestionCard";
import { AnswerReveal } from "@/components/AnswerReveal";
import { DebugPanel } from "@/components/DebugPanel";
import { ResultsScreen } from "@/components/ResultsScreen";
import { getQuestionsForDate } from "@/data/questions";
import {
  initAnalytics,
  trackAppOpened,
  trackGameCompleted,
  trackGameStarted,
  trackQuestionAnswered,
} from "@/lib/analytics";
import { getDayNumberForDateKey, localDateKey } from "@/lib/dates";
import { useLocalDate } from "@/hooks/useLocalDate";
import { QUESTION_SECONDS } from "@/lib/config";
import { defaultGuess, scoreGuess } from "@/lib/scoring";
import { readGame, readStreak, writeGame, writeStreak } from "@/lib/storage";
import type { GuessResult, SavedGame } from "@/types/game";

type Screen = "intro" | "question" | "reveal" | "results";

export default function Home() {
  const today = useLocalDate();
  const opened = useRef(false);

  useEffect(() => {
    if (!today || opened.current) return;
    opened.current = true;
    initAnalytics();
    trackAppOpened(getDayNumberForDateKey(today));
  }, [today]);

  if (!today) {
    return <LoadingScreen />;
  }

  // Remounting on the date key guarantees that timers, guesses and the
  // in-progress question reset cleanly at local midnight.
  return <GameSession key={today} today={today} />;
}

function LoadingScreen() {
  return (
    <main className="page-shell">
      <div className="loading-card">Getting today&apos;s guesses ready...</div>
    </main>
  );
}

function GameSession({ today }: { today: string }) {
  const dayNumber = useMemo(() => getDayNumberForDateKey(today), [today]);
  const questions = useMemo(
    () => getQuestionsForDate(today, dayNumber),
    [today, dayNumber],
  );
  const questionIds = useMemo(() => questions.map((question) => question.id), [questions]);
  const [screen, setScreen] = useState<Screen>("intro");
  const [index, setIndex] = useState(0);
  const [guess, setGuess] = useState(() => (questions[0] ? defaultGuess(questions[0]) : 0));
  const [seconds, setSeconds] = useState(QUESTION_SECONDS);
  const [paused, setPaused] = useState(false);
  const [results, setResults] = useState<GuessResult[]>([]);
  const [streak, setStreak] = useState(0);
  const [hydrated, setHydrated] = useState(false);

  const currentQuestion = questions[index];
  const deadlineRef = useRef(0);

  const persist = useCallback((nextResults: GuessResult[], completed = false, active?: { index: number; deadline?: number; paused?: boolean; remaining?: number } | null) => {
    const game: SavedGame = {
      dayNumber,
      date: today,
      questionIds,
      guesses: nextResults,
      completed,
      ...(active ? {
        activeIndex: active.index,
        ...(active.deadline !== undefined ? { deadline: active.deadline } : {}),
        ...(active.paused ? { paused: true, remaining: active.remaining } : {}),
      } : {}),
    };
    writeGame(game);
  }, [dayNumber, today, questionIds]);

  const startTimer = useCallback((questionIndex: number, nextResults: GuessResult[]) => {
    const deadline = Date.now() + QUESTION_SECONDS * 1000;
    deadlineRef.current = deadline;
    setSeconds(QUESTION_SECONDS);
    setPaused(false);
    persist(nextResults, false, { index: questionIndex, deadline });
  }, [persist]);

  useEffect(() => {
    const saved = readGame();
    const savedStreak = readStreak();
    setStreak(savedStreak.current);
    if (saved?.date !== today || saved.dayNumber !== dayNumber) {
      setHydrated(true);
      return;
    }
    // Content can change between deployments. If today's set no longer matches
    // the saved guesses, start the day fresh instead of pairing mismatched
    // questions and scores.
    if (
      saved.questionIds &&
      saved.questionIds.join("|") !== questionIds.join("|")
    ) {
      setHydrated(true);
      return;
    }
    // Re-score saved guesses against the current questions so a scoring change
    // (or an older saved schema) can never show stale accuracy.
    const restored = saved.guesses
      .slice(0, questions.length)
      .map((savedGuess, i) => scoreGuess(questions[i], savedGuess.guess));
    setResults(restored);
    if (saved.completed) {
      setScreen("results");
    } else if (
      saved.paused &&
      saved.activeIndex === restored.length &&
      questions[saved.activeIndex]
    ) {
      // Resume a paused question with its frozen remaining time.
      const questionIndex = saved.activeIndex;
      setIndex(questionIndex);
      setGuess(defaultGuess(questions[questionIndex]));
      setPaused(true);
      setSeconds(saved.remaining ?? QUESTION_SECONDS);
      setScreen("question");
    } else if (
      typeof saved.deadline === "number" &&
      saved.activeIndex === restored.length &&
      questions[saved.activeIndex]
    ) {
      // Resume the question that was in progress, keeping the elapsed time.
      const questionIndex = saved.activeIndex;
      setIndex(questionIndex);
      setGuess(defaultGuess(questions[questionIndex]));
      const remaining = Math.ceil((saved.deadline - Date.now()) / 1000);
      if (remaining > 0) {
        deadlineRef.current = saved.deadline;
        setSeconds(remaining);
        setScreen("question");
      } else {
        // Time ran out while away; start fresh instead of auto-locking a
        // guess the player never actually set.
        startTimer(questionIndex, restored);
        setScreen("question");
      }
    } else if (restored.length > 0) {
      const questionIndex = restored.length;
      if (questions[questionIndex]) {
        setIndex(questionIndex);
        setGuess(defaultGuess(questions[questionIndex]));
        startTimer(questionIndex, restored);
        setScreen("question");
      } else {
        setScreen("results");
      }
    }
    setHydrated(true);
  }, [today, dayNumber, questions, questionIds, startTimer]);

  const start = () => {
    if (results.length >= questions.length) { setScreen("results"); return; }
    const nextIndex = results.length;
    setIndex(nextIndex);
    setGuess(defaultGuess(questions[nextIndex]));
    startTimer(nextIndex, results);
    setScreen("question");
    trackGameStarted(dayNumber);
  };

  const lockAnswer = useCallback(() => {
    if (screen !== "question" || !currentQuestion) return;
    const result = scoreGuess(currentQuestion, guess);
    const next = [...results.slice(0, index), result];
    setResults(next);
    setPaused(false);
    persist(next);
    setScreen("reveal");
    trackQuestionAnswered(dayNumber, currentQuestion, result);
  }, [screen, currentQuestion, guess, results, index, persist, dayNumber]);

  const togglePause = useCallback(() => {
    if (screen !== "question") return;
    if (paused) {
      const deadline = Date.now() + seconds * 1000;
      deadlineRef.current = deadline;
      setPaused(false);
      persist(results, false, { index, deadline });
    } else {
      const remaining = Math.max(0, Math.ceil((deadlineRef.current - Date.now()) / 1000));
      setSeconds(remaining);
      setPaused(true);
      persist(results, false, { index, paused: true, remaining });
    }
  }, [screen, paused, seconds, results, index, persist]);

  const lockAnswerRef = useRef(lockAnswer);
  useEffect(() => { lockAnswerRef.current = lockAnswer; }, [lockAnswer]);

  useEffect(() => {
    if (screen !== "question" || paused) return;
    let fired = false;
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((deadlineRef.current - Date.now()) / 1000));
      setSeconds(remaining);
      if (remaining <= 0 && !fired) {
        fired = true;
        lockAnswerRef.current();
      }
    };
    tick();
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [screen, index, paused]);

  const nextQuestion = () => {
    if (index === questions.length - 1) {
      const savedStreak = readStreak();
      const previous = savedStreak.lastPlayedDate;
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayKey = localDateKey(yesterday);
      const nextStreak = previous === today ? savedStreak.current : previous === yesterdayKey ? savedStreak.current + 1 : 1;
      writeStreak({ current: nextStreak, lastPlayedDate: today });
      setStreak(nextStreak);
      persist(results, true);
      setScreen("results");
      trackGameCompleted(dayNumber, results);
    } else {
      const nextIndex = index + 1;
      setIndex(nextIndex);
      setGuess(defaultGuess(questions[nextIndex]));
      startTimer(nextIndex, results);
      setScreen("question");
    }
  };

  if (!hydrated || !currentQuestion) {
    return <LoadingScreen />;
  }

  return (
    <main className="page-shell">
      <GameHeader dayNumber={dayNumber} streak={streak} />
      <div className="main-content">
        {screen === "intro" && (
          <section className="game-panel intro-panel">
            <span className="eyebrow">THE DAILY ESTIMATION GAME</span>
            <div className="intro-mark"><span className="intro-mark-symbol">≈</span></div>
            <h1>nailed<span>...</span>ish</h1>
            <p className="tagline">How close can you get?</p>
            <div className="intro-details"><span>5 QUESTIONS</span><i>·</i><span>DAILY</span><i>·</i><span>20 SECONDS EACH</span></div>
            <button className="primary-button" onClick={start}>Play today&apos;s game <span>→</span></button>
            <p className="intro-footnote">No sign-up. No pressure. Just a good guess.</p>
          </section>
        )}
        {screen === "question" && currentQuestion && (
          <QuestionCard question={currentQuestion} index={index} total={questions.length} seconds={seconds} guess={guess} onGuess={setGuess} onLock={lockAnswer} locked={false} />
        )}
        {screen === "reveal" && currentQuestion && results[index] && (
          <AnswerReveal question={currentQuestion} result={results[index]} onNext={nextQuestion} isLast={index === questions.length - 1} />
        )}
        {screen === "results" && <ResultsScreen dayNumber={dayNumber} questions={questions} results={results} streak={streak} />}
      </div>
      <footer className="site-footer"><span>nailed...ish</span><span>Five questions. Daily. How close can you get?</span></footer>
      <DebugPanel paused={paused} canPause={screen === "question"} onTogglePause={togglePause} />
    </main>
  );
}
