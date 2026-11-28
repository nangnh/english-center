---
inclusion: always
---
# Công nghệ
- Next.js App Router + TypeScript strict + Tailwind CSS, React; chọn các phiên bản stable tương thích tại lúc khởi tạo. Ghi chính xác phiên bản vào lockfile.
- Không backend: ngân hàng câu hỏi JSON cục bộ, localStorage versioned cho tiến bộ/lượt đang làm. Truy cập browser API chỉ trong client component sau mount; tránh hydration mismatch.
- Web Speech API speechSynthesis tiếng Anh, tốc độ chậm; phát sau thao tác người dùng. Phát hiện thiếu API/voice/lỗi; báo rõ và cho chuyển sang câu đọc tương đương, không phạt trẻ. Không hứa audio hoạt động offline hoặc trên mọi trình duyệt.
- SVG nguyên bản trong public, không hotlink. Không cài gói/CLI Higgsfield hoặc Remotion vì MVP không cần video.
- Vitest + Testing Library cho logic/UI; Playwright cho hành trình chính. npm scripts: dev, build, start, lint, typecheck, test, test:e2e.
- Chỉ chạy local localhost. Không đọc credential, không triển khai, không kết nối dịch vụ ngoài; hỏi trước nếu cần đổi phạm vi.
- Ngoại lệ đã được người dùng cho phép (15/11/2026): agent `ui-designer` của orchestrator dùng Google Stitch (MCP) để thiết kế UI/UX, tối thiểu 2 phương án để người dùng chọn. Chỉ dùng cho thiết kế; không gửi mã nguồn, dữ liệu người dùng hay thông tin trẻ em lên Stitch.
- Sau mỗi nhóm task: test phù hợp, cập nhật checkbox và báo ngắn tiếng Việt. Không đánh dấu xong khi chưa có bằng chứng kiểm thử.
- Ngoại lệ đã được người dùng cho phép (27/11/2026): thu thập dữ liệu tham khảo cho nội dung bài học (run `lessons-and-mock-exam`). Chỉ một task nghiên cứu riêng, do một sub-agent được conductor giao, mới được ra mạng; các agent khác vẫn không. Chỉ đọc (GET) trang công khai không cần đăng nhập, theo robots.txt, tốc độ chậm; không gửi mã nguồn, dữ liệu người dùng, thông tin trẻ em hay khóa API. Ưu tiên nguồn giáo dục/nguồn mở (từ điển học sinh, danh sách từ cho trẻ như Cambridge Young Learners, nguồn giấy phép mở). Mỗi nguồn ghi vào `artifacts/sources.md` (URL, ngày lấy, giấy phép). Chỉ lấy từ vựng, nhóm nghĩa, mẫu câu đơn giản, dạng bài; không chép nguyên đề, hình, âm thanh, logo hay thương hiệu (IOE, sách). Kết quả chỉ là đề xuất, không ghi vào `src/data` khi chưa qua kiểm duyệt và cổng duyệt nội dung.
- Ngoại lệ đã được người dùng cho phép (28/11/2026): đọc sách Tiếng Anh 2 Global Success tại `https://taphuan.nxbgd.vn/tap-huan/doc-sach/tieng-anh-2-global-success.4914084740` (do người dùng chỉ định) để lấy mẫu câu cho sentence builder, Unit 1–4. Cùng điều kiện như ngoại lệ 27/11/2026: chỉ một sub-agent nghiên cứu do conductor giao, chỉ GET trang công khai, theo robots.txt, chậm; chỉ ghi cấu trúc mẫu câu và từ vựng, không lưu ảnh trang, hình, âm thanh hay chép nguyên văn hội thoại; ghi nguồn vào `sources.md`; kết quả là đề xuất chờ cổng duyệt nội dung.
