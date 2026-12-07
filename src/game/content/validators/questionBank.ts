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

  raw.forEach((item, index) => {
    const prefix = `Câu #${index + 1}`;
    if (!item || typeof item !== 'object') {
      errors.push(`${prefix}: không phải object hợp lệ.`);
      return;
    }
    const raw = item as Record<string, unknown>;
    const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : `upload-${index + 1}`;
    if (seenIds.has(id)) {
      errors.push(`${prefix}: trùng id "${id}".`);
    }
    seenIds.add(id);

    if (typeof raw.prompt !== 'string' || !raw.prompt.trim()) {
      errors.push(`${prefix}: thiếu "prompt" (nội dung câu hỏi).`);
    }
    if (!Array.isArray(raw.options) || raw.options.length !== 4 || raw.options.some((option) => typeof option !== 'string' || !option.trim())) {
      errors.push(`${prefix}: "options" phải là mảng đúng 4 đáp án chữ.`);
    }
    if (typeof raw.answer !== 'number' || !Number.isInteger(raw.answer) || raw.answer < 0 || raw.answer > 3) {
      errors.push(`${prefix}: "answer" phải là số nguyên 0..3.`);
    }
    if (raw.difficulty !== 'easy' && raw.difficulty !== 'medium' && raw.difficulty !== 'hard') {
      errors.push(`${prefix}: "difficulty" phải là "easy", "medium", hoặc "hard".`);
    }
    if (typeof raw.source !== 'string' || !raw.source.trim()) {
      errors.push(`${prefix}: thiếu "source" (nguồn Kinh Thánh / tài liệu).`);
    }

    if (errors.length === 0) {
      questions.push({
        id,
        type: 'multiple_choice',
        prompt: String(raw.prompt).trim(),
        options: [
          String((raw.options as string[])[0]).trim(),
          String((raw.options as string[])[1]).trim(),
          String((raw.options as string[])[2]).trim(),
          String((raw.options as string[])[3]).trim(),
        ],
        answer: raw.answer as number,
        difficulty: raw.difficulty as Question['difficulty'],
        points: typeof raw.points === 'number' && raw.points >= 0 ? raw.points : undefined,
        timeLimitSec: typeof raw.timeLimitSec === 'number' && raw.timeLimitSec >= 5 ? raw.timeLimitSec : undefined,
        source: String(raw.source).trim(),
        explanation: typeof raw.explanation === 'string' ? raw.explanation.trim() : undefined,
        tags: Array.isArray(raw.tags) ? raw.tags.filter((tag): tag is string => typeof tag === 'string') : undefined,
        isFinal: Boolean(raw.isFinal),
      });
    }
  });

  return {
    valid: errors.length === 0,
    questions: errors.length === 0 ? questions : [],
    errors,
  };
}
