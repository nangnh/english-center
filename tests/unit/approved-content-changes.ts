// Thay đổi nội dung đã được người dùng duyệt sau các BASE cố định của test hồi quy.
// Test hồi quy áp các thay đổi này lên dữ liệu BASE rồi so khớp, nên mọi thay đổi
// KHÁC vẫn bị bắt. Thêm mục mới chỉ khi người dùng đã duyệt ở cổng nội dung.

/** TD-03 (CT-1), duyệt 29/11/2026: nhận thêm dạng Mỹ thân mật ở câu điền gia đình. */
export const APPROVED_ACCEPTED_ANSWERS: Record<string, string[]> = {
  "f-160": ["mother", "mom"],
  "f-161": ["father", "dad"],
  "f-165": ["grandmother", "grandma"],
};

/** Trả bản sao câu BASE với `acceptedAnswers` đã duyệt (nếu có), giữ thứ tự khóa. */
export function withApprovedAnswers<T extends { id: string }>(q: T): T {
  const approved = APPROVED_ACCEPTED_ANSWERS[q.id];
  return approved ? ({ ...q, acceptedAnswers: [...approved] } as T) : q;
}
