/**
 * CẤU HÌNH ĐƯỜNG DẪN API TỪ GOOGLE APPS SCRIPT (GOOGLE SHEETS)
 *
 * Admin dán URL Web App triển khai từ Apps Script (dạng https://script.google.com/macros/s/.../exec)
 * vào biến APPS_SCRIPT_API_URL bên dưới (hoặc cấu hình biến môi trường APPS_SCRIPT_API_URL khi deploy).
 */
export const APPS_SCRIPT_API_URL =
  'https://script.google.com/macros/s/AKfycbzJstQD88HVATWrgtU78EhgzvYIokeo3TcEo7y6y4bxtoY5AoNT_FYJTRVt7qb0KyYvVA/exec';

/** Chu kỳ tự động kiểm tra cập nhật dữ liệu mới từ API (mili-giây) */
export const EXCEL_POLL_INTERVAL_MS = 15_000;
