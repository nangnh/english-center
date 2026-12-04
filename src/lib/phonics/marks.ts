// Tô chữ đích trong từ (Luyện âm). Logic thuần, không phụ thuộc React.
// Vị trí tô (marks) và bảng chữ viết (graphemes) là dữ liệu đã duyệt ở
// GATE-CONTENT (C-2, C-3); file này không viết cứng nội dung.

import type { PhonicsMark, PhonicsSoundPosition } from "@/types/phonics";

export interface WordSegment {
  text: string;
  marked: boolean;
}

function isValidMark(word: string, m: PhonicsMark): boolean {
  return (
    Number.isInteger(m.start) &&
    Number.isInteger(m.end) &&
    m.start >= 0 &&
    m.end <= word.length &&
    m.start < m.end
  );
}

/**
 * Cắt từ thành các đoạn thường/tô. Vd segmentWord("tent", [{0,1},{3,4}])
 * -> t(tô) en t(tô). Đoạn tô lỗi (ngoài biên, rỗng, chồng nhau) bị bỏ qua để
 * UI không vỡ; validateMarks báo lỗi đó ở bước kiểm dữ liệu.
 */
export function segmentWord(word: string, marks: readonly PhonicsMark[]): WordSegment[] {
  const sorted = [...marks]
    .filter((m) => isValidMark(word, m))
    .sort((a, b) => a.start - b.start);
  const segments: WordSegment[] = [];
  let cursor = 0;
  for (const m of sorted) {
    if (m.start < cursor) continue; // chồng đoạn trước
    if (m.start > cursor) {
      segments.push({ text: word.slice(cursor, m.start), marked: false });
    }
    segments.push({ text: word.slice(m.start, m.end), marked: true });
    cursor = m.end;
  }
  if (cursor < word.length) {
    segments.push({ text: word.slice(cursor), marked: false });
  }
  return segments;
}

/**
 * Kiểm marks của một từ: ít nhất một đoạn, trong biên, sắp tăng, không chồng,
 * mỗi đoạn tô khớp (không phân biệt hoa/thường) một chữ viết trong `graphemes`.
 * Trả danh sách lỗi (rỗng = hợp lệ).
 */
export function validateMarks(
  word: string,
  marks: readonly PhonicsMark[],
  graphemes: readonly string[]
): string[] {
  const errors: string[] = [];
  const allowed = new Set(graphemes.map((g) => g.toLowerCase()));
  if (marks.length === 0) {
    errors.push(`"${word}": cần ít nhất một đoạn tô`);
    return errors;
  }
  let prevEnd = 0;
  marks.forEach((m, i) => {
    if (!isValidMark(word, m)) {
      errors.push(`"${word}": đoạn tô ${i} ngoài biên hoặc rỗng (${m.start}-${m.end})`);
      return;
    }
    if (m.start < prevEnd) {
      errors.push(`"${word}": đoạn tô ${i} chồng hoặc không sắp tăng`);
    }
    prevEnd = Math.max(prevEnd, m.end);
    const text = word.slice(m.start, m.end).toLowerCase();
    if (!allowed.has(text)) {
      errors.push(`"${word}": đoạn tô ${i} "${text}" không thuộc chữ viết cho phép`);
    }
  });
  return errors;
}

/**
 * Marks có khớp vị trí đã khai không: "start" cần một đoạn bắt đầu ở 0,
 * "end" cần một đoạn kết thúc ở cuối từ, "start-end" cần cả hai,
 * "middle" cần một đoạn không chạm đầu và cuối.
 */
export function marksMatchPosition(
  word: string,
  marks: readonly PhonicsMark[],
  position: PhonicsSoundPosition
): boolean {
  const atStart = marks.some((m) => m.start === 0);
  const atEnd = marks.some((m) => m.end === word.length);
  const inMiddle = marks.some((m) => m.start > 0 && m.end < word.length);
  switch (position) {
    case "start":
      return atStart;
    case "end":
      return atEnd;
    case "start-end":
      return atStart && atEnd;
    case "middle":
      return inMiddle;
  }
}
