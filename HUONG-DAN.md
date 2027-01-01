# Vậy Là... nhận đơn qua mã QR

- `/` trang khách: xem menu, đặt món, theo dõi đơn. Mỗi lần bấm Order là một đơn riêng.
- `/quan` trang quán: nhân viên xử lý đơn; chủ quán xem thêm Doanh thu (có sổ Món huỷ) và Cài đặt.
- Sửa menu, giá, địa chỉ quán: `public/menu.js`, phần CHỦ QUÁN SỬA Ở ĐÂY.

## Đưa lên Cloudflare (làm một lần)

1. **Tạo D1:** Cloudflare, mục Storage & Databases, chọn D1, tạo database tên `vay-la`. Chép **Database ID**, thay dãy số 0 trong `wrangler.jsonc`. Các bảng tự tạo khi web chạy lần đầu.
2. **Đưa code lên.** Lệnh deploy là `npx wrangler deploy`.
3. **Đặt mã cài đặt:** Workers & Pages, chọn `vay-la`, Settings, Variables and Secrets, thêm một **Secret** tên `MA_CAI_DAT`, giá trị là một chuỗi dài tự nghĩ. Không gửi mã này cho ai, không ghi vào kho code. Làm sau khi đưa code lên, vì web chỉ có hình và chữ thì Cloudflare chưa cho đặt mã.
4. **Tạo tài khoản chủ quán ngay:** mở `/quan`, nhập mã cài đặt, đặt tên và mật khẩu. Làm một lần, sau đó mã cài đặt hết tác dụng.
5. Trong Cài đặt: thêm nhân viên, chọn hình mã QR ngân hàng để hiện lúc khách chuyển khoản (hình nằm trong kho dữ liệu, không nằm trong kho code), in mã QR dán ở từng bàn, mã không ghi số bàn thì dán ở xe nước. Số bàn chỉnh ở `SO_BAN` trong `public/menu.js`.
6. Thông báo đẩy: mỗi máy mở `/quan` từ icon màn hình chính (iPhone, iOS 16.4 trở lên) hoặc bằng Chrome (Android), bấm **Bật thông báo** một lần. Khoá ký tự tạo và nằm trong kho dữ liệu.

## Khi trang quán báo sắp đầy

Từ 90%, tài khoản chủ quán thấy dòng báo trên đầu trang `/quan`. Có hai cách:

- Nâng lên gói Workers Paid, rồi đổi `GIOI_HAN_MB` trong `wrangler.jsonc` thành `10000`.
- Ở lại gói miễn phí thì tải dữ liệu về giữ (`npx wrangler d1 export vay-la --remote --output so-cu.sql`), rồi xoá đơn và nhật ký của những năm cũ. Đừng để tệp này trong kho code.

## Chạy thử trên máy

    npm install
    npx wrangler dev --port 8799 --var MA_CAI_DAT:ma-thu --persist-to .wrangler/thu
    node test/api.mjs http://127.0.0.1:8799

Bài kiểm tra cần kho dữ liệu trống: đổi tên thư mục sau `--persist-to` mỗi lần chạy.
