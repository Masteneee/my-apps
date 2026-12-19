import { describe, expect, it } from 'vitest';
import { quizFeedback, quizMarks, quizProblem, type Quiz } from './quiz';

const quiz: Quiz = { question: 'Q?', choices: ['1%', '9%', '50%'], answer: 1, why: 'Because.' };

describe('quizProblem', () => {
  it('accepts a good quiz', () => {
    expect(quizProblem(quiz)).toBeNull();
  });

  it('catches the usual typos', () => {
    expect(quizProblem({ ...quiz, answer: 3 })).toMatch(/from 0 to 2/);
    expect(quizProblem({ ...quiz, answer: 1.5 })).toMatch(/position/);
    expect(quizProblem({ ...quiz, choices: ['only one'] })).toMatch(/2 to 4/);
    expect(quizProblem({ ...quiz, choices: ['A', 'a ', 'B'] })).toBe('Two choices are the same.');
  });
});

describe('quizFeedback', () => {
  it('says right or gives the right answer', () => {
    expect(quizFeedback(quiz, 1)).toEqual({ right: true, text: 'Right. Because.' });
    expect(quizFeedback(quiz, 0)).toEqual({ right: false, text: 'Not quite: it\'s "9%". Because.' });
  });
});

describe('quizProblem blank choices', () => {
  it('rejects a choice that is only spaces (it would show as an empty button)', () => {
    const quiz = { question: 'Q?', choices: ['Yes', '   '], answer: 0, why: 'Because.' };
    expect(quizProblem(quiz)).not.toBeNull();
  });
});

describe('quizMarks (accessibility pass 2)', () => {
  it('marks the right choice and the wrong pick in words', () => {
    expect(quizMarks(quiz, 0)).toEqual(['✗ your answer', '✓ right answer', '']);
  });
  it('says when your pick was the right one', () => {
    expect(quizMarks(quiz, 1)).toEqual(['', '✓ your answer, right', '']);
  });
});
