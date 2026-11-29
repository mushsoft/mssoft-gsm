import { describe, expect, it } from 'vitest';
import { parseFeedbackInput } from './validateFeedback';

const ok = { name: '  Jane   Doe ', email: ' Jane@Example.com ', message: 'Fast delivery, thank you!' };

describe('parseFeedbackInput', () => {
  it('tidies a valid message', () => {
    expect(parseFeedbackInput(ok).value).toEqual({ name: 'Jane Doe', email: 'jane@example.com', rating: null, message: 'Fast delivery, thank you!' });
    expect(parseFeedbackInput({ ...ok, rating: 4 }).value?.rating).toBe(4);
    expect(parseFeedbackInput({ ...ok, rating: '' }).value?.rating).toBeNull();
  });
  it('rejects bad input', () => {
    expect(parseFeedbackInput(null).error).toBeTruthy();
    expect(parseFeedbackInput({ ...ok, name: '' }).error).toBeTruthy();
    expect(parseFeedbackInput({ ...ok, email: 'not-an-email' }).error).toBeTruthy();
    expect(parseFeedbackInput({ ...ok, message: 'hi' }).error).toBeTruthy();
    expect(parseFeedbackInput({ ...ok, message: 'x'.repeat(2001) }).error).toBeTruthy();
    expect(parseFeedbackInput({ ...ok, rating: 6 }).error).toBeTruthy();
    expect(parseFeedbackInput({ ...ok, rating: 2.5 }).error).toBeTruthy();
  });
});
