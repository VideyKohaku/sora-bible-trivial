import { describe, expect, it } from 'vitest';
import { validateQuestionBank } from '../validators/questionBank';
import { DEFAULT_CHRISTMAS_QUESTIONS } from './christmas';

// The upload screen will run the same validator on host files; the built-in bank must already pass it.
describe('default Christmas question bank', () => {
  it('passes the upload validator', () => {
    expect(validateQuestionBank(DEFAULT_CHRISTMAS_QUESTIONS).errors).toEqual([]);
  });
});
