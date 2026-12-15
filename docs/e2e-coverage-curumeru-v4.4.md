# E2E coverage — クルメル v4.4

Nguồn: Sheet `1xpd-lwPc-m4L9m7KceMavx1_60HUnn1zKe_F_Wrqn0Y` (`[クルメル]v4.4_全機能テスト仕様書_VN`), do Doan Nguyen Duy Phuong gửi trên Slack ngày 2026-08-12.

Chấm bằng skill `triage-testcase-e2e-rmm`, mode `propose` — **Sheet chưa bị đụng vào**.

## Trạng thái

Mới triage **1 trên 12 tab test case**. Bảng dưới lớn dần theo từng lượt.

| Tab | sheetId | Case | O | △ | - | 要確認 | Ngày |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `6.admin` | 1822839017 | 18 | 13 | 3 | 1 | 1 | 2026-08-12 |
| 11 tab còn lại | — | chưa đọc | — | — | — | — | — |

## Một câu hỏi đang chặn cả tab

18 case của `6.admin` đều thao tác trên **màn hình quản trị** — `配信ボックスの管理`, `アクセスログの検索` — chứ không phải màn hình tenant. Hai URL Phương gửi (`/e2e_curu_db/index.php` và `/e2e_curu_dbless/index.php`) là đường vào tenant.

**Chưa biết admin console nằm ở đâu và account nào vào được.** Mọi phán quyết `O` dưới đây là "automate được **khi** đã có đường vào" — hình dạng thao tác thì rõ ràng làm được, đường vào thì chưa xác nhận.

Đây là câu đáng hỏi trước khi viết dòng page object nào: một câu trả lời mở khoá 13 case, và không trả lời thì cả tab đứng yên.

## Chi tiết

| Row | Case | E2E | Lý do |
| --- | --- | --- | --- |
| 6 | Tạo 配信ボックス: nhập hợp lệ → 「登録」 → chuyển sang 「配信ボックス情報の閲覧」 | △ | Drive và verify đều được. Dừng ở chỗ **chưa biết xoá 配信ボックス bằng cách nào** — tạo mà không dọn được thì mỗi lần chạy để lại một bản ghi |
| 7 | Tạo xong thì user đăng ký thành công | △ | Cùng case với row 6, cùng vướng dọn dẹp |
| 8 | 「E-mail connection to the customer is created」 | 要確認 | Không rõ verify ở đâu: một bản ghi trên màn hình, hay một mail thật gửi đi. Nếu là mail thì thuộc nhóm chặn "cần hộp thư test" |
| 9 | Đổi mật khẩu | - | Nhóm 4 — ghi vào state dùng chung, không hoàn nguyên an toàn. Account chạy test mà tự đổi mật khẩu là tự khoá mình ra ngoài, và app khoá tài khoản tới 24 giờ |
| 12 | Hiển thị toàn bộ 配信ボックス | O | Đọc thuần, verify bằng DOM |
| 14 | Click tên cột → sắp xếp theo cột đó | O | Verify bằng thứ tự hàng đọc từ DOM |
| 18 | Tìm kiếm (ô trên) có kết quả | O | |
| 21 | Tìm kiếm (ô trên) không kết quả → 「配信ボックスはありません。」 | O | Message JP verify verbatim được — nhớ lấy nguyên văn từ live DOM, không gõ lại từ Sheet |
| 24 | Tìm kiếm (ô dưới) có kết quả | O | |
| 26 | Tìm kiếm (ô dưới) không kết quả → 「配信ボックスはありません。」 | O | |
| 29 | Click 「契約社名」 → chuyển màn 閲覧 | O | |
| 31 | Click 「配信ボックスの新規作成」 → chuyển màn tạo mới | O | Chỉ kiểm điều hướng, không submit |
| 36 | Màn 「アクセスログの検索」 hiện phần tìm kiếm | O | |
| 37 | Toàn bộ checkbox ở trạng thái đã tick | O | |
| 40 | Tìm access log có kết quả | O | |
| 41 | 「Not paging」 | △ | Đây là **assertion phủ định** — "không có phân trang" pass cả khi danh sách rỗng vì lý do khác. Muốn thành `O` thì phải khẳng định thêm rằng danh sách vẫn có bản ghi |
| 43 | Tìm access log không kết quả → 「検索結果はありません。」 | O | |
| 45 | Click 「表示切り換え」 → đổi cách hiển thị | O | |

## Câu cần hỏi người gửi file

1. **Admin console của クルメル ở URL nào, account nào vào được?** Chặn 13 case ở trên.
2. **Cột E2E để ai thêm và thêm vào đâu?** Yêu cầu trong Slack là đánh `O` vào cột E2E, nhưng không tab nào trong 18 tab có cột đó.
3. **Tab nào chạy trên tenant nào?** `e2e_curu_db` và `e2e_curu_dbless` là hai tenant riêng. Tab `11. メールテンプレート` có ô ghi `CuruDBLess` nên chắc có quy ước — chỉ là chưa ai nói ra.
4. **Ba tab `7.API(DBレス)` — chấm bản nào?** `_ver1`, bản không hậu tố, và `_ver2` là ba `sheetId` khác nhau. Tương tự `9.MailRelay` với `9.MailRelay_bk`.
5. **Xoá một 配信ボックス bằng cách nào?** Quyết định row 6-7 là `O` hay dừng ở `△`.

## Ghi chú phương pháp

- Vị trí cột không đồng nhất giữa các tab — `想定結果` nằm ở L, N, hoặc G tuỳ tab. Dò bằng `assets/probe-layout.sh` của skill, không đọc bằng mắt.
- Năm tab không theo khuôn test case (`No.01`, `10.Cron`, `Viewpoint`, `feedback`, `feedback_VN`) — không có `想定結果`, không chấm.
- クルメル là bản OEM của 配配メール, chung codebase. Phán quyết bên `重要機能テスト第7版` dùng làm giả thuyết được, nhưng chép thẳng sang thì sai — OEM ẩn được chức năng.
