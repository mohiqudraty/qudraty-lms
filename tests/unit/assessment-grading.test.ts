import { describe, expect, it } from 'vitest';
import {
  evaluateQuizAnswers,
  selectQuizQuestions,
  stripCorrectAnswers,
  type EvaluatableQuestion,
} from '@/modules/assessment/grading';

describe('Assessment Grading & Answer Security Engine', () => {
  const pool: EvaluatableQuestion[] = [
    {
      id: 'q1',
      type: 'MCQ_SINGLE',
      prompt: 'Which DB guarantees ACID?',
      optionsJson: ['PostgreSQL', 'CSV'],
      correctAnswer: 'PostgreSQL',
      points: 2,
    },
    {
      id: 'q2',
      type: 'MCQ_MULTI',
      prompt: 'Select delivery modes',
      optionsJson: ['SELF_PACED', 'COHORT', 'FAX'],
      correctAnswer: ['SELF_PACED', 'COHORT'],
      points: 2,
    },
    {
      id: 'q3',
      type: 'TRUE_FALSE',
      prompt: 'Timestamps are stored in UTC.',
      optionsJson: ['true', 'false'],
      correctAnswer: true,
      points: 1,
    },
    {
      id: 'q4',
      type: 'SHORT_ANSWER',
      prompt: 'Explain Course vs Offering.',
      optionsJson: null,
      correctAnswer: 'Course is curriculum; Offering is delivery launch.',
      points: 5,
    },
  ];

  it('strips correctAnswer before exposing questions to learners', () => {
    const safe = stripCorrectAnswers(pool);
    expect(safe).toHaveLength(4);
    expect('correctAnswer' in safe[0]!).toBe(false);
  });

  it('evaluates MCQ_SINGLE, MCQ_MULTI, TRUE_FALSE objectively and flags SHORT_ANSWER for manual grading', () => {
    const objOnly = evaluateQuizAnswers(pool.slice(0, 3), {
      q1: 'postgresql',
      q2: ['COHORT', 'SELF_PACED'],
      q3: true,
    });
    expect(objOnly).toEqual({
      earnedPoints: 5,
      totalPoints: 5,
      scorePct: 100,
      needsManualGrading: false,
    });

    const withShort = evaluateQuizAnswers(pool, {
      q1: 'PostgreSQL',
      q2: ['SELF_PACED'], // incomplete multi-select -> 0
      q3: false, // wrong -> 0
      q4: 'My written answer',
    });
    expect(withShort.earnedPoints).toBe(2);
    expect(withShort.totalPoints).toBe(10);
    expect(withShort.scorePct).toBe(20);
    expect(withShort.needsManualGrading).toBe(true);
  });

  it('supports randomized question bank sampling', () => {
    const sampled = selectQuizQuestions(pool, true, 2);
    expect(sampled).toHaveLength(2);
  });
});
