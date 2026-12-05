import { Question } from '../../types';

export interface QuestionValidationResult {
  valid: boolean;
  questions: Question[];
  errors: string[];
}

export function validateQuestionBank(raw: unknown): QuestionValidationResult {
  const errors: string[] = [];
  if (!Array.isArray(raw)) {
    return { valid: false, questions: [], errors: ['File JSON phải là một mảng (array) các câu hỏi.'] };
  }
  if (raw.length === 0) {
    return { valid: false, questions: [], errors: ['Bộ câu hỏi không được rỗng.'] };
  }

  const questions: Question[] = [];
  const seenIds = new Set<string>();

  raw.forEach((item, idx) => {
    const prefix = `Câu #${idx + 1}`;
    if (!item || typeof item !== 'object') {
      errors.push(`${prefix}: không phải object hợp lệ.`);
      return;
    }
    const q = item as Record<string, unknown>;
    const id = typeof q.id === 'string' && q.id.trim() ? q.id.trim() : `upload-${idx + 1}`;
    if (seenIds.has(id)) {
      errors.push(`${prefix}: trùng id "${id}".`);
    }
    seenIds.add(id);

    if (typeof q.prompt !== 'string' || !q.prompt.trim()) {
      errors.push(`${prefix}: thiếu "prompt" (nội dung câu hỏi).`);
    }
    if (!Array.isArray(q.options) || q.options.length !== 4 || q.options.some((o) => typeof o !== 'string' || !o.trim())) {
      errors.push(`${prefix}: "options" phải là mảng đúng 4 đáp án chữ.`);
    }
    if (typeof q.answer !== 'number' || !Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) {
      errors.push(`${prefix}: "answer" phải là số nguyên 0..3.`);
    }
    if (q.difficulty !== 'easy' && q.difficulty !== 'medium' && q.difficulty !== 'hard') {
      errors.push(`${prefix}: "difficulty" phải là "easy", "medium", hoặc "hard".`);
    }
    if (typeof q.source !== 'string' || !q.source.trim()) {
      errors.push(`${prefix}: thiếu "source" (nguồn Kinh Thánh / tài liệu).`);
    }

    if (errors.length === 0) {
      questions.push({
        id,
        type: 'multiple_choice',
        prompt: String(q.prompt).trim(),
        options: [
          String((q.options as string[])[0]).trim(),
          String((q.options as string[])[1]).trim(),
          String((q.options as string[])[2]).trim(),
          String((q.options as string[])[3]).trim(),
        ],
        answer: q.answer as number,
        difficulty: q.difficulty as Question['difficulty'],
        points: typeof q.points === 'number' && q.points >= 0 ? q.points : undefined,
        timeLimitSec: typeof q.timeLimitSec === 'number' && q.timeLimitSec >= 5 ? q.timeLimitSec : undefined,
        source: String(q.source).trim(),
        explanation: typeof q.explanation === 'string' ? q.explanation.trim() : undefined,
        tags: Array.isArray(q.tags) ? q.tags.filter((t): t is string => typeof t === 'string') : undefined,
        isFinal: Boolean(q.isFinal),
      });
    }
  });

  return {
    valid: errors.length === 0,
    questions: errors.length === 0 ? questions : [],
    errors,
  };
}
