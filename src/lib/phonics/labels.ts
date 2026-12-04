// Nhãn âm hiển thị của từng bài (C-2, C-14): chữ thường, không gạch chéo.
// Bảng nhỏ để trang /lessons/ không phải nạp phonics.json (CR-03).
// Phải khớp titleEn "Sound {x}" của src/data/phonics.json (sinh từ
// scripts/content/phonics-source.ts, trường `display`); canh bởi
// tests/unit/phonics-labels.test.ts. U5 là "qu" dù Lesson.phonics = "q".

/** lessonId → nhãn âm, chỉ các bài có bộ Luyện âm. */
export const PHONICS_LABELS: Readonly<Record<string, string>> = {
  "lesson-01": "p",
  "lesson-02": "k",
  "lesson-03": "s",
  "lesson-04": "r",
  "lesson-05": "qu",
  "lesson-06": "x",
  "lesson-07": "j",
  "lesson-08": "v",
  "lesson-09": "y",
  "lesson-10": "z",
  "lesson-11": "i",
  "lesson-12": "a",
  "lesson-13": "n",
  "lesson-14": "er",
  "lesson-15": "sh",
  "lesson-16": "t",
};

/** Bài có bộ Luyện âm hay không (không cần nạp dữ liệu câu). */
export function hasPhonicsSet(lessonId: string): boolean {
  return Object.prototype.hasOwnProperty.call(PHONICS_LABELS, lessonId);
}

/**
 * Nhãn âm của bài: theo bảng nếu có bộ Luyện âm, ngược lại Lesson.phonics
 * (chữ thường, bỏ khoảng trắng). Không có âm thì "".
 */
export function phonicsLabel(lesson: { id: string; phonics?: string }): string {
  const fromTable = hasPhonicsSet(lesson.id) ? PHONICS_LABELS[lesson.id] : undefined;
  return (fromTable ?? lesson.phonics ?? "").trim().toLowerCase();
}
