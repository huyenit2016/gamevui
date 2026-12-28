# Máy chủ Ma Sói (miễn phí trên Cloudflare)

Máy chủ làm quản trò: giữ vai của mọi người, chạy luật, bot, đồng hồ. Trình duyệt chỉ nhận phần công khai và phần riêng của chính người đó,
nên **chủ phòng cũng không xem được vai người khác**. Mỗi phòng là một Durable Object riêng; luật dùng chung tệp `js/masoi-rules.js`.

## Triển khai bằng trình duyệt (không cần cài gì)
1. Tạo tài khoản tại <https://dash.cloudflare.com/sign-up> (gói Free).
2. Vào **Workers & Pages → Create → Import a repository**, nối GitHub và chọn kho này.
3. Đặt **Project name** = `masoi`, **Root directory** (Path) = `server/masoi`, **Deploy command** = `npx wrangler deploy`, ô Build command để trống. Bấm Deploy.
4. Chép địa chỉ dạng `https://masoi.<tên>.workers.dev`. Mở `<địa chỉ>/health`, thấy `{"ok":true,...}` là được.
5. Điền địa chỉ đó vào `js/server-config.js`: `window.GV_MASOI_SERVER = 'https://masoi.<tên>.workers.dev';` rồi commit.

Tên nút trên trang Cloudflare có thể thay đổi theo thời gian. Từ đó mỗi lần đẩy lên `main`, Cloudflare tự triển khai lại.

## Triển khai bằng dòng lệnh
```
cd server/masoi
npm install
npx wrangler login
npx wrangler deploy
```

## Cấu hình
- `ORIGINS` trong `wrangler.jsonc`: các trang được phép nối vào. Đổi tên miền web thì thêm vào đây.
- Để trống `GV_MASOI_SERVER`, hoặc khi máy chủ không trả lời: game tự chơi qua Firebase như cũ.

## Hạn mức gói Free (theo tài liệu Cloudflare, xem lại vì có thể đổi)
- 100.000 yêu cầu/ngày; 20 tin WebSocket gửi lên tính là 1 yêu cầu.
- 13.000 GB-giây/ngày, tương đương khoảng 28 giờ phòng **đang chơi** mỗi ngày (cộng mọi phòng). Phòng chờ gần như không tốn vì được cho "ngủ".
- 100.000 lượt ghi/ngày. Hết hạn mức thì máy chủ ngừng nhận tới 0:00 UTC (7 giờ sáng Việt Nam).

## Chạy thử trên máy
`npm install`, rồi `npx wrangler dev --var ORIGINS:http://localhost:8080`. Kiểm tra tự động: `NODE_PATH=$(npm root -g) node tools/tests/masoi-server.test.js` (chạy ở gốc kho).

## Giới hạn
- Người chơi được nhận ra bằng mã bí mật lưu trong trình duyệt; xoá dữ liệu trang là thành người mới.
- Voice chat vẫn nối thẳng giữa các máy (WebRTC), máy chủ chỉ chuyển tín hiệu bắt tay.
- Chưa có bảng xếp hạng. Không còn ai trong phòng thì ván tạm dừng, sau 10 phút phòng bị xoá.
