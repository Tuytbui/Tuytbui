# Card Spending – Web App (Apps Script)

Trang web xem chi tiêu 3 thẻ tín dụng (MB, HSBC, Shinhan). **Đọc trực tiếp Sheet `ChiTieu_TheTinDung` mỗi lần mở**, không còn là ảnh chụp tĩnh.

| File | Vai trò |
|---|---|
| `WebApp.gs` | Phía máy chủ: `doGet` phục vụ trang, đọc các sheet `GiaoDich`, `TamTinh`, `NhatKyNhap`, `DanhMuc`, tính số liệu theo đúng công thức của sheet `Dashboard` |
| `WebApp.html` | Giao diện (tiếng Anh – Mỹ), tối ưu cho điện thoại, tự chuyển sáng/tối theo máy |
| `test/` | Kiểm thử logic tính toán (Node) và chụp giao diện với dữ liệu mẫu, không cần cho việc triển khai |

## 1. Nên đặt code ở đâu: project RIÊNG, không dán vào project đang gắn với Sheet

Code chạy được ở cả hai nơi, vì nó mở Sheet bằng ID. Nhưng nên tạo **project Apps Script độc lập**, vì 2 lý do:

1. **Bảo mật.** Web app để chế độ *Anyone* và *Execute as: Me* thì trang web gọi được **mọi hàm không có dấu `_` ở cuối tên** trong project qua `google.script.run`, và các hàm đó chạy bằng quyền của anh. Nếu dán vào project hiện có, các hàm đọc Gmail/ghi Sheet đang dùng cho trigger 15 phút sẽ bị lộ cho bất kỳ ai có link. Project riêng chỉ có 2 hàm gọi được là `doGet` và `wa_api`, và cả hai chỉ đọc.
2. **Không đụng web app đang có.** Nếu luồng Phím tắt iPhone (SOL) đang ghi vào Sheet qua một web app có `doGet`/`doPost`, thêm một `doGet` thứ hai vào cùng project thì Apps Script sẽ **lặng lẽ dùng một trong hai**, và luồng SOL có thể hỏng mà không báo lỗi.

## 2. Triển khai (khoảng 10 phút)

1. Vào <https://script.google.com>, bấm **New project**, đặt tên `Card Spending Web App`. Dùng **đúng tài khoản Google đang sở hữu Sheet**.
2. **Giữ nguyên tên `Code.gs`** (KHÔNG đổi thành `WebApp`, vì Apps Script không cho file script và file HTML trùng tên), xóa nội dung mặc định, dán toàn bộ `WebApp.gs`.
3. Bấm **＋ → HTML**, đặt tên **`WebApp`** (đúng tên này, không có đuôi), dán toàn bộ `WebApp.html`.
4. Mở **Project Settings ⚙**:
   - **Time zone**: `(GMT+07:00) Ho Chi Minh` (hoặc Bangkok/Jakarta).
   - **Script Properties → Add script property**: `DASHBOARD_KEY` = một chuỗi ngẫu nhiên dài (ví dụ `k7Qm2xV9pLr4`). **Nên đặt**, xem mục 4.
5. Quay lại Editor, chọn hàm **`wa_selfTest`** và bấm **Run**.
   - Lần đầu Google sẽ xin quyền. Vì đây là script cá nhân chưa được Google xác minh, bấm **Advanced → Go to Card Spending Web App (unsafe) → Allow**.
   - Xem **Execution log**. Kết quả đúng là dòng `✅ Everything matches the Dashboard for month …` (hàm này so từng chỉ tiêu với tháng đang chọn ở `Dashboard!B4`). Nếu có dòng `WRONG`, gửi lại log cho tôi.
6. Bấm **Deploy → New deployment → ⚙ Select type → Web app**:
   - *Execute as*: **Me**
   - *Who has access*: **Anyone**
   - Bấm **Deploy** và copy **Web app URL** (dạng `https://script.google.com/macros/s/…/exec`).
7. Link dùng hằng ngày: `URL/exec?k=DASHBOARD_KEY`. Ví dụ: `https://script.google.com/macros/s/AKfy…/exec?k=k7Qm2xV9pLr4`.
8. Đưa link ra màn hình chính:
   - **iPhone**: mở link bằng **Safari → nút Chia sẻ → Add to Home Screen**.
   - **Android**: mở bằng **Chrome → ⋮ → Add to Home screen**.

**Khi sửa code về sau:** vào **Deploy → Manage deployments → ✏️ → Version: New version → Deploy**. URL không đổi. Dữ liệu mới trong Sheet **không cần** deploy lại.

## 3. Độ mới của dữ liệu

- Trang đọc Sheet trực tiếp vào các lúc sau: khi mở, khi bấm ↻, khi quay lại app sau hơn 60 giây, và tự động mỗi 5 phút nếu app đang mở trên màn hình. Không có bộ đệm (cache).
- Giao dịch email MB/HSBC được trigger 15 phút ghi vào `TamTinh`, nên **độ trễ tối đa ≈ 15 phút cộng với lúc anh mở app**. Giao dịch SOL thì hiện ngay khi Phím tắt đã ghi vào Sheet.
- Cuối trang có 2 mốc: *Read live from Google Sheet at…* (giờ đọc) và *Latest bank alert recorded…* (giá trị lớn nhất của cột `Thời điểm ghi` trong `TamTinh`). Mốc thứ hai **không** cho biết trigger còn chạy hay không, chỉ cho biết lần gần nhất có giao dịch mới được ghi.

## 4. Bảo mật: nói thẳng

- *Anyone* nghĩa là **ai có link đều xem được toàn bộ giao dịch, dư nợ, hạn thanh toán**, kể cả họ tên chủ thẻ (có trong cột ghi chú nguyên văn của SOL). Họ không cần đăng nhập.
- Link `/exec` dài và không đoán được, nhưng vẫn lộ được qua lịch sử trình duyệt, khi chia sẻ màn hình hoặc khi gửi nhầm. Vì vậy:
  - Có `DASHBOARD_KEY`: thiếu `?k=…` hoặc sai key thì trang hiện 🔒 và không trả dữ liệu. Server cũng kiểm tra key khi bấm ↻.
  - Lộ link thì **đổi giá trị `DASHBOARD_KEY`**, link cũ hết hiệu lực ngay. Sau đó cập nhật lại icon trên điện thoại.
- Đây chỉ là lớp bảo vệ bằng "link bí mật", không phải đăng nhập thật. Muốn chặt hơn thì đổi *Who has access* sang **Only myself**. Khi đó điện thoại phải đăng nhập đúng tài khoản Google, và icon ở màn hình chính đôi khi bị chuyển sang trang đăng nhập.
- Trang **chỉ đọc**, không ghi gì vào Sheet.

## 5. Hạn chế đã biết

- **Banner của Google** ("This application was created by a Google Apps Script user") hiện ở đầu trang khi người xem không phải chủ sở hữu hoặc chưa đăng nhập tài khoản đó. Google tự chèn banner này, không tắt được.
- **Icon trên màn hình chính:** Apps Script không cho đặt `apple-touch-icon`, nên iOS thường dùng icon mặc định hoặc ảnh chụp trang. Có thể đặt Script Property `FAVICON_URL` (link ảnh PNG công khai) để đổi favicon trên trình duyệt. Tôi **không chắc** iOS sẽ dùng ảnh đó cho icon màn hình chính.
- **Tốc độ:** mỗi lần mở mất vài giây, vì Apps Script phải khởi động rồi đọc 4 sheet.
- **Nhóm chi tiêu mới** thêm vào `DanhMuc` sẽ tự hiện trên trang, nhưng hiển thị tên tiếng Việt cho tới khi bổ sung bản dịch vào bảng `CAT1`/`CAT2` ở đầu phần `<script>` của `WebApp.html`.
- **Trạng thái tháng** (Closed/Provisional) được tính lại theo đúng logic dòng 54 của `BC_ThangGD`, nhưng không bị giới hạn ở 12 cột tháng như sheet. Với tháng nằm ngoài 12 cột đó, Dashboard ghi "Ngoài phạm vi báo cáo" còn web app vẫn tính được trạng thái.
- Phần Budget và Saving goals tạm bỏ theo yêu cầu.

## 6. Ánh xạ chỉ tiêu: web app ↔ Dashboard

| Trên web app | Dashboard | Công thức |
|---|---|---|
| Spent this month · up to date | B5 | B + tạm tính chưa có sao kê |
| Posted on statements | B8 | `GiaoDich`: Tháng GD = tháng, Tính vào chi tiêu = Có |
| Pending alerts | E25 | `TamTinh`: Tháng GD = tháng, Chưa có sao kê, Tính = Có |
| Statement total (A) | B6 | `GiaoDich`: Kỳ sao kê = tháng, Tính = Có |
| Card rewards | B10 | −Σ Loại GD = "Ưu đãi thẻ" của kỳ A |
| Needs review | B11, B12 | Cần xác nhận = Có của kỳ A |
| Cards: Spent this cycle / Statement balance / Payment due | B28:D30 | theo kỳ đang chọn |
| Cards: New since statement / Last alert | C49:D51 | toàn bộ `TamTinh` theo thẻ |
| By category: *Purchase date* | C15:C24 + E15:E24 | B + tạm tính |
| By category: *Statement* | B15:B24 | A |
| Monthly trend | A33:C44 | A, B và tạm tính |
