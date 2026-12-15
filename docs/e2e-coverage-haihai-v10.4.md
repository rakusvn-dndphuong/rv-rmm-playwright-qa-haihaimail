# E2E coverage — 配配メール v10.4

Nguồn: Sheet `1bQx7Cb_jed5GZnZ23HK2PeAcgFit3cEVeL-4OBcA3Ug`, tab `Important function test 7th version`
(sheetId `824295084`). Chấm bằng skill `triage-testcase-e2e-rmm`.

**Workbook v10.4 chưa bị ghi một ô nào** — nó là nguồn đọc. Chỗ duy nhất đã ghi là cột `E2E` của
workbook **v9.2**, ngày 2026-08-19; xem mục cuối file.

Tenant: `haihaivmrv32.hdomain` / `TTAccount02`.

## Đơn vị đếm

Một case = một hàng có **Nội dung xác nhận** ở cột **F**. Cả tab có **776 case**, và chính Sheet
đồng ý: `I3` là `=countif(H3:H870,"ok")` trả về 776, đếm đúng cùng tập hàng đó — 776 hàng vừa có
kết quả mong đợi vừa được đánh OK, không hàng nào lệch bên nào. Toàn bộ đã chạy tay và pass, 0 NG.

Con số 650 mà `CLAUDE.md` và `tests/COVERAGE.md` đang ghi là đếm cột D (cột _bước_), không phải cột
case. Con số 736 team hay trích không khớp cái nào. Chi tiết bản đồ module ở `docs/next-modules-plan.md`.

## Trạng thái

Mới chấm **2 trên 19 module** — module 7 và 19, hai ứng viên implement kế tiếp. Bảng dưới lớn dần
theo từng lượt.

| Module               | Rows    | Cases |   O |   △ |   - | 要確認 | Ngày       |
| -------------------- | ------- | ----: | --: | --: | --: | -----: | ---------- |
| 7．A／B test mail    | 282-331 |    49 |   4 |   2 |  35 |      8 | 2026-08-19 |
| 19. Appointment form | 671-860 |   189 |  12 |   9 | 168 |      0 | 2026-08-18 |
| 17 module còn lại    | —       |   538 |   — |   — |   — |      — | chưa chấm  |

238 case đã chấm trên 776. Tỉ lệ automate-được trọn vẹn của hai module này: **16/238 = 6,7%**.

## Một câu hỏi đang chặn phần lớn module 19

141 trên 189 case của module 19 nằm sau **bước 20 — liên kết Google/Microsoft calendar cho user**.
Không có tài khoản calendar mà team VN điều khiển được thì cả khối đó đứng yên, kể cả những bước
thuần UI phía sau nó, vì form không lưu được khi chưa gán 担当者 đã liên kết.

Đây là câu đáng hỏi trước khi viết dòng page object nào cho module 19: một câu trả lời mở khoá 141
case, và không trả lời thì 9 bước đầu đã automate xong là hết phần làm được.

## Module 7 — A／B test mail (rows 282-331, 49 case)

Hai item cùng khuôn 16 bước; item 2 bỏ bớt vài dòng Coupon. Chấm giống nhau nên gộp.

Chấm lại 2026-08-19 sau khi probe live màn wizard. 10 case `要確認` của lượt đầu đã tách ra: 2 thành
`△`, 8 vẫn `要確認` nhưng giờ là **một câu hỏi duy nhất, cụ thể**, không còn là "chưa ai mở màn".

| Rows             | Case                                                      | E2E    | Lý do                                                                                                                  |
| ---------------- | --------------------------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------- |
| 283-284, 309-310 | Mở group 【A/Bテスト】重要機能テストグループ１ → 新規作成 | O      | **Đã automate** — `group/AbTestWizard.flow.spec.ts`. `action=ABTestList` rồi `action=StartEditABTest`                  |
| 285, 311         | STEP1 nhập テスト名/比率/期間/判定基準 → sang STEP2       | △      | **Hình dạng form đã automate.** Dừng trước 「次へ」 vì nút đó POST `EditABTestExe` và lưu bản ghi vào group dùng chung |
| 286-287, 312-313 | STEP2 dựng body Mail A và Mail B                          | 要確認 | Chỉ tới được sau khi 次へ đã lưu. Xem câu hỏi dưới bảng                                                                |
| 288, 314         | STEP3 checkbox easy click URL hiển thị và tick được       | 要確認 | Cùng chuỗi phụ thuộc                                                                                                   |
| 289-290, 315-316 | Send test mail và nhận được                               | -      | Nhóm 1 — cần hộp thư test đọc được                                                                                     |
| 291, 317         | STEP4 検索 trích xuất 7 address                           | 要確認 | Cùng chuỗi phụ thuộc                                                                                                   |
| 292, 318         | STEP4 「確定」 với 予約配信                               | -      | Nhóm 4 — commit một lần gửi thật vào group dùng chung, không có đường hoàn nguyên                                      |
| 293-295, 319-321 | 件数確認, đổi dummy2 sang 配信停止, đếm lại               | -      | Nhóm 4 — ghi 配信停止 vào group dùng chung, và phụ thuộc bước 8 đã gửi                                                 |
| 296-308, 322-331 | Nhận mail A/B/Win, đo click・開封・coupon, phân tích lỗi  | -      | Nhóm 1 (mail đến) + nhóm 2 (Sheet tự ghi trễ 10 phút, riêng phân tích lỗi trễ 2 giờ)                                   |

### Một câu hỏi giữ 8 case

**Xóa một Ａ/Ｂテスト đã lưu bằng cách nào?**

Cả ba nút của STEP1 đều ghi: 「次へ」 POST `EditABTestExe`, 「一時保存して閉じる」 POST
`TempstoreABTest`, chỉ 「キャンセル」 là không. Nên mọi bước từ STEP2 trở đi đều đòi một bản ghi có
thật trên `【A/Bテスト】重要機能テストグループ１` — group mà manual run đang dùng.

Rubric nói rõ nhóm 4 không tự động thành `-`: có đường hoàn nguyên thì là `△`, không có thì là `-`,
và phân biệt hai cái đó phải mở màn ra xem chứ không đoán. Màn 一覧 có tab 一時保存, nhưng đường xóa
thì chưa verify — nên 8 case này là `要確認`, không phải `-`.

Trả lời được câu đó thì 8 case chuyển thành `△` có teardown, và module 7 có thêm một spec đi tới
STEP3. Không trả lời được thì chúng là `-` nhóm 4, và phần automate của module 7 dừng ở đúng chỗ
hiện tại.

### Đo được từ live DOM, 2026-08-19

| Mục          | Thật                                                                              |
| ------------ | --------------------------------------------------------------------------------- |
| Action 一覧  | `ABTestList` (param `gid`)                                                        |
| Action STEP1 | `StartEditABTest` (param `gid`) — `EditABTest` trần trả 404                       |
| テスト名     | `#ab_name`                                                                        |
| テスト比率   | `#ab_rate_slider` (jQuery UI slider) + hidden `#ab_rate` + số hiện `#ab_rate_num` |
| テスト期間   | `#measure_time`                                                                   |
| 判定基準     | `input[name="measure_type"]` — `value=1` 開封率 (mặc định), `value=2` クリック率  |
| Ba nút       | `#btn_next` · `#btn_tempstore` · `#btn_cancel`                                    |

Bản ghi A/B trên gid=3 lúc đo: **0**. Bảng 一覧 không render `<thead>` khi danh sách rỗng, nên không
chấm được tên cột — đó là lý do spec không assert cột nào.

## Module 19 — Appointment form (rows 671-860, 189 case)

| Rows    | Case                                                             | E2E | Lý do                                                                                                        |
| ------- | ---------------------------------------------------------------- | --- | ------------------------------------------------------------------------------------------------------------ |
| 672-680 | 日程調整の共通設定: xem, sửa, lưu, đọc lại (bước 1-9)            | O   | **Đã automate** — `appointment/AppointmentCommonSetting.flow.spec.ts`                                        |
| 681-686 | Tạo ノーマルユーザー2/3/4 qua ユーザ管理 (bước 10-13)            | △   | Drive được; dừng ở chỗ chưa xác nhận xoá user được hay không (nhóm 4). Ba user này manual run cũng đang dùng |
| 687-689 | Sửa customer rakusdev@yahoo.co.jp, gỡ khỏi group và plan (14-16) | △   | Nhóm 4 — ghi vào customer và group dùng chung. Hoàn nguyên được nếu spec ghi lại trạng thái cũ trước         |
| 690-692 | 日程調整 一覧 → tab 一時保存フォーム一覧 → ＋新規登録 (17-19)    | O   | Điều hướng thuần. **Phần lớn đã phủ** — xem ghi chú dưới bảng                                                |
| 693-833 | Từ bước 20 tới hết item 1                                        | -   | Nhóm 3 — liên kết Google/Outlook calendar + Web会議 cho admin và 3 normal user. Kéo theo nhóm 1 và nhóm 2    |
| 834-860 | Item 2: 非公開, 回答一覧, CSV出力, 予約取消                      | -   | Phụ thuộc đơn đặt hẹn do item 1 tạo ra, nên chặn cùng nhóm 3                                                 |

### Rows 690-692 phủ tới đâu rồi

`tests/smoke/ModuleStructure.smoke.spec.ts` đã verify `AppointmentFormList` với 10 cột và 3 tab
(`日程調整フォーム一覧` · `一時保存フォーム一覧` · `日程調整の共通設定`), lấy verbatim từ live DOM,
cộng link `＋新規登録`. Nên bước 17 coi như xong, và bước 19 xong phần "nút tồn tại".

Còn đúng hai khe hở, đều nhỏ:

- **Bước 18 chưa ai bấm tab `一時保存フォーム一覧`.** Smoke chỉ khẳng định link _hiển thị_, không
  click. Muốn viết assertion cho màn đích thì phải biết nó có cột gì — chưa probe.
- **Bước 19 không assert được tên màn đích.** Sheet gọi nó bằng hai tên khác nhau:
  「アポ調整フォームの新規登録」 ở row 692, 「日程調整フォームの新規登録」 ở rows 704, 769, 803.
  Một trong hai sai, và chỉ live UI mới phân xử được. Viết assertion lúc này là chọn bừa một nửa.

Cả hai đều rơi vào cùng chỗ: cần một lượt `explore-ui-rmm`, không cần thêm suy luận.

### Ba thứ nằm trong khối 141 case nhưng không phải lỗi của calendar

Đáng tách ra vì nếu có ngày gỡ được nhóm 3 thì chúng vẫn chặn tiếp:

- **755-756, 844-845** — 「日程調整フォーム表示回数」 và 「回答数（回答率）」. Cùng họ counter batched
  với フォーム表示回数 của module 17 và リアクション数 của module 18. Nhóm 2.
- **741, 748-750, 799-800, 828-829** — mail cảm ơn và mail thông báo nội bộ. Nhóm 1.
- **751-752, 763-767, 801-802, 830-833** — mở calendar Google/Outlook thật, tải file `.ics`, mở
  Web会議 URL. Nhóm 3 lần nữa, ở đầu bên kia.

### Một chỗ Sheet tự mâu thuẫn

Bước 14 của item 1 (`704`) ghi 「Click button「編集」」 dẫn tới màn 「日程調整フォームの新規登録」 —
nút _sửa_ mở màn _đăng ký mới_. Có thể app dùng chung một màn cho cả hai, có thể Sheet chép nhầm tên
màn. Chưa mở UI thì không kết luận được, và đây là loại chỗ mà đoán sẽ sinh ra một page object sai
tên. Ghi lại, hỏi khi có session.

## Cái gì mở khoá được bao nhiêu

| Gỡ được cái này              | Mở khoá                                                                         |
| ---------------------------- | ------------------------------------------------------------------------------- |
| Tài khoản calendar Google/MS | 141 case module 19, cộng phần đuôi item 2 — lớn nhất trong hai module đã chấm   |
| Hộp thư test poll được       | 22 case module 7 (mail A/B/Win), 8 case module 19, và 9 mảng khác đã ghi ở repo |
| Một lượt probe wizard A/B    | 10 case `要確認` module 7 chuyển thành phán quyết thật                          |
| Chu kỳ aggregation counter   | 4 case module 19, cộng module 17 và 18 đã chặn sẵn                              |

## v9.2 → v10.4: thêm một module, cắt bốn module

Đo cùng cách trên workbook v9.2 (`1TURLbo4zuDDzKLTO2tgOH-3gyKEsMpoV6u29b0zqHBU`, tab
`Important function test 7th version`, 788 hàng): **680 case, 18 module — không có module 19**.

| Module            |      v9.2 |     v10.4 |    Δ |
| ----------------- | --------: | --------: | ---: |
| 2                 |       171 |       154 |  −17 |
| 16                |        33 |        24 |   −9 |
| 17                |        79 |        47 |  −32 |
| 18                |       107 |        72 |  −35 |
| 19                |         — |       189 | +189 |
| 13 module còn lại | không đổi | không đổi |    0 |

680 − 17 − 9 − 32 − 35 + 189 = 776. Cộng khớp.

Suite thủ công phình thêm 96 case, nhưng toàn bộ phần phình là **một module mới** (19, đặt lịch hẹn),
trong khi bốn module cũ bị cắt tổng 93 case.

**Chỗ này chạm vào repo.** Module 17 và 18 là hai module suite này đã automate, và cả hai đều mất
hơn một phần ba số case giữa hai version. Chưa biết là **xoá** case hay **gộp** case lại — dải hàng
xê dịch nên phải diff từng hàng mới phán được, và lượt này chưa làm. Nhưng nghĩa là vài dòng
`[Sheet:重要機能テスト第7版 rowNNN]` trong `tests/` có thể đang trỏ tới case đã không còn tồn tại ở
dạng cũ. Đáng kiểm khi nào chạm lại hai module đó.

## Cột E2E trên workbook v9.2 — đã đánh dấu 2026-08-19

Team theo dõi E2E ở **cột I của workbook v9.2** (`1TURLbo4zuDDzKLTO2tgOH-3gyKEsMpoV6u29b0zqHBU`),
header ghi `E2E`. Workbook v10.4 dùng cột I làm `Remark`, không có cột E2E — nên hai file phục vụ hai
việc khác nhau: v10.4 là nguồn cite của repo, v9.2 là bảng theo dõi.

Đánh `O` cho **109 case**, cộng 1 ô có sẵn (row 4, Login) là **110/680 = 16,2%**. Chuẩn áp dụng: có
spec chạy thật và verify đúng kết quả sheet mong đợi thì đánh `O`, kể cả khi spec chạy trên dữ liệu
tự dựng thay vì fixture dùng chung mà sheet chỉ định.

Lượt 2026-08-19 (chiều) thêm **20 case**, sau khi gửi/đọc mail thật chạy được:

| Module | Hàng v9.2                                | Spec                                        |
| ------ | ---------------------------------------- | ------------------------------------------- |
| 1      | 30-31                                    | `KaraMailRegistration`                      |
| 2      | 50, 84-85                                | `GroupMailSend` · `GroupMailSchedule`       |
| 2      | 168, 173-174                             | `GroupMailBanTime`                          |
| 16     | 545-546, 549-551, 555-559, 563-564       | `CustomerCsvExport` · `GroupMailAttachment` |

Bốn chỗ cố tình **không** đánh, dù spec chạy gần đó:

- **Row 182** — 予約配信 trong khung cấm phải trả error message. Spec chỉ test nhánh 即時配信.
- **Row 565** — 「Truy cập url… Tải file đính kèm thành công」. Spec assert *hình dạng* URL, không tải
  file. Đánh `O` ở đây là nói mình đã kiểm một thứ chưa kiểm.
- **Rows 567-578** — bản HTML của cùng luồng module 16; spec dùng text mail.
- **Rows 547-548** — xoá đồng loạt toàn bộ customer record của tenant. Không spec nào nên làm việc đó.

| Module | Hàng v9.2                            | Spec                                                                   |
| ------ | ------------------------------------ | ---------------------------------------------------------------------- |
| 0      | 5-10, 20                             | `CustomerCsvExport` · `CustomerCsv` · `BasicSetting`                   |
| 1      | 25-29, 32-39                         | `CustomerCsv` · `InquiryFormRegistration` · `GroupDeliveryList`        |
| 2      | 42-45, 78-80                         | `GroupMailDraft`                                                       |
| 4      | 241-242                              | `StepMailPlanLifecycle`                                                |
| 5      | 279-281, 290, 292-293                | `DeliveryStatus`                                                       |
| 7      | 302-303                              | `AbTestWizard`                                                         |
| 8      | 352-355, 356-363                     | `VisitTagLifecycle` · `CustomerStatusLifecycle` · `TriggerSettingList` |
| 13     | 489                                  | `TenantApi`                                                            |
| 15     | 508, 510, 512-513, 515-516, 519, 540 | `TenantApi`                                                            |
| 17     | 580-583, 589, 594-596, 604, 607      | `InquiryFormLifecycle`                                                 |
| 17     | 608-614, 622, 625                    | `InquiryFormUpdate`                                                    |
| 12     | 443-445                              | `GroupMailFormats` · `GroupMailDraft`                                  |
| 18     | 666-669, 674, 681, 685-686, 690      | `PopupLifecycle` · `PopupDisplay`                                      |

Bốn nhóm bị bỏ ra có lý do, không phải quên:

- **Hàng chỉ kiểm màu nút và khung** (590-593, 670-673, 677-680) — spec assert trạng thái 公開 chứ
  không assert màu.
- **Hàng cần mail đến** — 通知設定/サンクスメール của module 17, test mail của module 2 và 7.
- **Hàng lan sang state dùng chung** — 282-284 và 294-296 verify 配信状態 trên hai plan mà manual run
  đang dùng.
- **Row 687** — sheet kỳ vọng ảnh popup mở thẳng `rakus.com.vn` ở tab mới. Đo được (finding 15) là ảnh
  trỏ về **tenant** rồi mới 302. Đánh `O` ở đó là xác nhận một kỳ vọng sai.

v9.2 không có module 19, nên `AppointmentCommonSetting` (9 bước đã automate) không có chỗ để đánh.

## Hai quyết định đã chốt, 2026-08-19

Đây là hai chỗ duy nhất còn mở được bằng một quyết định thay vì bằng code. dhtanh đã chốt cả hai, nên
đừng hỏi lại — muốn đổi thì đổi ở đây.

**Module 13 item 2-3 (~15 case) — KHÔNG tạo 8 customer database item.** Sheet yêu cầu có sẵn
テキストボックス · セレクトボックス1/2 · ラジオボタン · チェックボックス · 整数 · 少数 · 日付 trước khi
chạy. Tạo chúng là đổi schema toàn tenant, mà bản chạy tay dùng chung. Giữ nguyên `-`.

**Module 5 item 1 (6 case) — KHÔNG bật 配信状態の自動同期.** Bật lên là lan 配信停止 sang mọi group và
step-mail plan của tenant, có tính hồi tố, tắt lại không gỡ. Nó còn phá luôn trạng thái lệch mà chính
module này cần để chạy lần sau. Giữ nguyên `-`.

Hai quyết định đó vẫn đứng. Nhưng câu 「90/680 là trần」 viết ở đây sáng 2026-08-19 đã sai ngay chiều
cùng ngày: **một hộp thư test đọc được** là thứ đầu tiên trong danh sách "phải đổi môi trường", và nó
hoá ra không cần đổi gì cả — `rvtest04@wbmail01.tk.domain` vẫn luôn ở đó, chỉ là chưa ai thử gửi vào.
Con số lên 110 trong một buổi chiều.

Bốn thứ còn lại trong danh sách vẫn là môi trường thật: tài khoản Google/Microsoft calendar, cách ép
chu kỳ aggregation của counter, bốn trình duyệt thật, và một tenant mà suite sở hữu trọn. Bài học thì
rẻ hơn: trước khi ghi một con số là "trần", thử cái rẻ nhất trong danh sách chặn đã.

## Ghi chú phương pháp

- Cột kết quả mong đợi của workbook này tên là **Nội dung xác nhận** (cột F), không phải `想定結果`.
  `assets/probe-layout.sh` của skill tìm chuỗi `想定結果` nên báo cả 17 tab đều "không theo khuôn test
  case" — false negative, đã ghi vào `learnings/log.md` của skill.
- Hàng 861-872 rỗng. Grid tới 872, case cuối ở 860.
- Tab không có hàng ẩn, cột ẩn hay comment; có **237 merge** (5 ở cột A, gộp các bước của một item)
  và **133 hyperlink nằm trong `textFormatRuns`**, không ô nào có `cell.hyperlink`. Và có **12 ô chứa chữ gạch ngang** mà đường đọc
  thường trả về như chữ sống — xem `docs/manual-suite-findings.md`, mục "What a plain values-read of
  the sheet gets wrong". Ô `E540` là ô đắt nhất: đọc thường sẽ dẫn người viết spec vào 旧エディタ,
  trong khi Sheet đã gạch nó đi.
