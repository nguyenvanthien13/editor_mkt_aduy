# MD Video / Quản lý khách hàng

Ứng dụng Node.js + Express. Giao diện tiếp nhận thông tin ở `/`, trang quản trị ở `/admin.html`.

## Chạy local

1. Cài Node.js 18 trở lên.
2. Trong thư mục dự án:
   `npm install`
3. Sao chép `.env.example` thành `.env`, sau đó đặt mật khẩu quản trị riêng.
4. Chạy `npm start`.
5. Mở `http://localhost:3000` hoặc `http://localhost:3000/admin.html`.

## Triển khai Render

Repository đã có `render.yaml` ở thư mục gốc. Trong Render, chọn **New > Blueprint**, kết nối repository này và chọn triển khai Blueprint. Render sẽ tạo web service Node và ổ đĩa bền vững để lưu hồ sơ/ảnh.

Khi Render yêu cầu, nhập `ADMIN_USER` và `ADMIN_PASS` đủ mạnh. Không dùng thông tin mặc định. Gói cấu hình dùng ổ đĩa persistent (Starter); dữ liệu không được lưu bền vững nếu bỏ ổ đĩa.

## Lưu ý

- GitHub Pages không chạy được Node.js/Express. Ứng dụng này phải chạy trên Render hoặc máy chủ Node tương đương.
- Dữ liệu được lưu trong `DATA_DIR` (mặc định là thư mục `data`).
- Không commit file `.env`, mật khẩu, dữ liệu khách hàng hoặc `node_modules`.
