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

/**
 * Run 2026-12-01-listen-and-spell (T-3, 01/12/2026): câu thay thế trong vòng bài học đã
 * được người dùng duyệt. Dạng: roundId -> { idCâuMới: idCâuCũBịThay }.
 * Test hồi quy dùng `revertApprovedSwaps` để đưa vòng HIỆN TẠI về vòng BASE rồi so hash,
 * nên mọi thay đổi vòng KHÁC (thêm/bớt/đổi thứ tự câu ngoài bảng này) vẫn bị bắt.
 * Ban đầu rỗng. CHỈ task T-13 được thêm mục, đúng theo `content-decisions.md` đã duyệt.
 *
 * T-13 (01/12/2026): 32 cặp theo C-5a, C-5b (Cổng A "duyệt hết") và "Đợt duyệt B" 01/12/2026,
 * đúng bảng `listen-spell-proposals.md` (= bảng mục 4 `content-decisions-proposal.md`):
 * mỗi vòng lesson-NN thay listening-choice ô 1.3 bằng `ls-uNN-01`, choice ô 2.1 bằng `ls-uNN-02`.
 */
export const APPROVED_ROUND_SWAPS: Record<string, Record<string, string>> = {
  "lesson-01": { "ls-u01-01": "g-009", "ls-u01-02": "g-002" },
  "lesson-02": { "ls-u02-01": "g-030", "ls-u02-02": "g-023" },
  "lesson-03": { "ls-u03-01": "g-051", "ls-u03-02": "g-044" },
  "lesson-04": { "ls-u04-01": "g-072", "ls-u04-02": "g-065" },
  "lesson-05": { "ls-u05-01": "g-093", "ls-u05-02": "g-086" },
  "lesson-06": { "ls-u06-01": "g-114", "ls-u06-02": "g-107" },
  "lesson-07": { "ls-u07-01": "g-135", "ls-u07-02": "g-128" },
  "lesson-08": { "ls-u08-01": "g-156", "ls-u08-02": "g-149" },
  "lesson-09": { "ls-u09-01": "g-177", "ls-u09-02": "g-170" },
  "lesson-10": { "ls-u10-01": "g-198", "ls-u10-02": "g-191" },
  "lesson-11": { "ls-u11-01": "g-219", "ls-u11-02": "g-212" },
  "lesson-12": { "ls-u12-01": "g-241", "ls-u12-02": "g-234" },
  "lesson-13": { "ls-u13-01": "g-264", "ls-u13-02": "g-255" },
  "lesson-14": { "ls-u14-01": "g-289", "ls-u14-02": "g-282" },
  "lesson-15": { "ls-u15-01": "g-310", "ls-u15-02": "g-303" },
  "lesson-16": { "ls-u16-01": "g-331", "ls-u16-02": "g-324" },
};

/**
 * Trả bản sao vòng với mỗi id câu mới đã duyệt (trong APPROVED_ROUND_SWAPS[round.id])
 * được thay lại bằng id câu cũ, giữ nguyên vị trí và thứ tự khóa. Vòng không có mục
 * thay thế trả về nguyên đối tượng.
 */
export function revertApprovedSwaps<T extends { id: string; questionIds: string[] }>(round: T): T {
  const swaps = APPROVED_ROUND_SWAPS[round.id];
  if (!swaps) return round;
  return { ...round, questionIds: round.questionIds.map((id) => swaps[id] ?? id) } as T;
}
