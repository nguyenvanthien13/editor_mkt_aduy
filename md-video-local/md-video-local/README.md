# MD Video Editing — chạy trên máy bạn (localhost)

1. Cài Node.js 18 trở lên: https://nodejs.org
2. Mở terminal trong thư mục này và chạy:
   npm install
   npm start
3. Website: http://localhost:3000
   Trang quản lý: http://localhost:3000/admin.html

Tài khoản admin mặc định: admin / Admin@12345
Đổi tên và mật khẩu bằng cách sửa file .env (ADMIN_USER, ADMIN_PASS) rồi chạy lại.

Dữ liệu khách gửi nằm trong thư mục data/ (leads.json và ảnh trong uploads/).
Server chỉ lắng nghe 127.0.0.1, nghĩa là chỉ máy bạn truy cập được.
