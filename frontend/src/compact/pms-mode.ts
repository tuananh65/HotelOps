/**
 * Chế độ PMS Integrated: PMS bên ngoài (Booking Simulator) là nơi duy nhất đặt, hủy đặt,
 * nhận, trả và chuyển phòng; màn hình phòng chỉ ẩn các nút đó. API, quyền và kiểm tra ca
 * của backend không đổi. Mặc định tắt (HotelOps vận hành độc lập); đọc lúc chạy Vite/build.
 */
export const pmsIntegrated = import.meta.env?.VITE_PMS_INTEGRATED === "true";
