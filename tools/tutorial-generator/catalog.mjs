export const catalog = {
  A: {
    role: 'RECEPTION',
    flow: 'general',
    recordLogin: true,
    intro:
      'Chào bạn đến với Hotel Ops. Hãy cùng đăng nhập, kiểm tra thông báo và xem thời gian làm việc trên tài khoản lễ tân.',
    outro: 'Sau khi kiểm tra ca làm, hãy đăng xuất khi rời máy dùng chung.',
    name: 'Hướng dẫn sử dụng chung',
    chapters: ['Đăng nhập và bảo vệ tài khoản', 'Chi nhánh và thông báo', 'Lịch làm việc và chấm công'],
  },
  B: {
    role: 'SYS_ADMIN',
    flow: 'admin',
    intro:
      'Hãy cùng quản trị viên chuẩn bị cấu trúc khách sạn, tạo tài khoản và kiểm tra quyền trong Hotel Ops.',
    outro: 'Trước khi bàn giao tài khoản, hãy đối chiếu chi nhánh, bộ phận, vai trò và trạng thái kích hoạt.',
    name: 'Quản trị hệ thống',
    chapters: ['Cấu trúc khách sạn', 'Tài khoản và kích hoạt', 'Phân quyền', 'Danh mục và cấu hình'],
  },
  C: {
    role: 'OWNER',
    flow: 'owner',
    intro:
      'Với tài khoản chủ khách sạn, bạn có thể đi từ số liệu tổng hợp đến tình trạng từng phòng, rồi xuất báo cáo để đối chiếu.',
    outro:
      'Khi đối chiếu báo cáo, hãy kiểm tra chi nhánh và kỳ thống kê. Trạng thái hiện tại có thể thay đổi sau lúc xuất tệp.',
    name: 'Chủ khách sạn',
    chapters: ['Tổng quan chi nhánh', 'Giám sát vận hành', 'Báo cáo và tra cứu chứng từ'],
  },
  D: {
    role: 'OPERATION_MANAGER',
    flow: 'operations',
    intro:
      'Hãy cùng quản lý vận hành kiểm tra tình hình chi nhánh, xếp ca cho nhân viên và theo dõi công việc trong ngày.',
    outro: 'Cuối ngày, đối chiếu các việc còn mở và các yêu cầu đang chờ để chuẩn bị cho ca tiếp theo.',
    name: 'Quản lý vận hành',
    chapters: [
      'Tổng quan vận hành',
      'Nhân sự',
      'Cấu hình ba ca',
      'Phân ca và cặp tầng',
      'Phòng, vệ sinh và bảo trì',
      'Quản lý tài sản',
      'Yêu cầu nội bộ, vật tư và báo cáo',
    ],
  },
  E: {
    role: 'RECEPTION',
    flow: 'reception',
    intro:
      'Lễ tân sẽ tra cứu phòng, xử lý lượt lưu trú và chuyển thông tin đến bộ phận buồng phòng khi khách trả phòng.',
    outro: 'Trước khi bàn giao quầy, hãy đối chiếu tình trạng phòng và các yêu cầu còn cần xử lý.',
    name: 'Lễ tân',
    chapters: [
      'Tra cứu phòng',
      'Đặt, nhận và chuyển phòng',
      'Trả phòng và yêu cầu dọn',
      'Sự cố và yêu cầu nội bộ',
    ],
  },
  F: {
    mobile: true,
    name: 'Nhân viên buồng phòng',
    role: 'HK_STAFF',
    flow: 'housekeeping',
    intro:
      'Chào bạn đến với Hotel Ops. Hãy cùng theo dõi một ca làm việc của nhân viên buồng phòng, từ lúc nhận vật tư đến khi trả đồ về kho.',
    outro:
      'Bạn vừa hoàn thành một ca buồng phòng. Trước khi rời ca, hãy kiểm tra trạng thái kết ca và các phiếu trả đồ cho thủ kho. Cảm ơn bạn đã theo dõi.',
    chapters: [
      'Vào ca và yêu cầu vật tư',
      'Kiểm tra và bổ sung vật tư',
      'Nhận phòng theo tầng',
      'Hoàn thành dọn phòng',
      'Sự cố, dọn lại và lịch sử',
      'Bàn giao, trả đồ và kết ca',
    ],
  },
  G: {
    role: 'HOUSEKEEPING_SUPERVISOR',
    flow: 'supervisor',
    intro:
      'Chúng ta sẽ theo dõi ca trực của giám sát buồng phòng, điều phối nhân viên hỗ trợ và kiểm tra chất lượng sau khi dọn.',
    outro:
      'Hãy kiểm tra các phòng còn chờ nghiệm thu, các yêu cầu dọn lại và những việc đã bàn giao trước khi rời ca.',
    name: 'Giám sát buồng phòng',
    chapters: [
      'Theo dõi tiến độ',
      'Quá tải và hỗ trợ khác tầng',
      'Kiểm tra và yêu cầu dọn lại',
      'Bàn giao, sự cố và lịch sử',
    ],
  },
  H: {
    role: 'STOREKEEPER',
    flow: 'warehouse',
    intro:
      'Trong vai trò thủ kho, chúng ta sẽ kiểm tra tồn kho, xử lý yêu cầu vật tư và đối chiếu chứng từ nhập xuất.',
    outro:
      'Cuối ca, hãy đối chiếu các phiếu đã ghi nhận, hàng thực tế và phần vật tư đang được nhân viên giữ.',
    name: 'Thủ kho',
    chapters: [
      'Tồn kho và định mức',
      'Duyệt, từ chối và xuất vật tư',
      'Nhập, xuất và chuyển kho',
      'Kiểm kê và điều chỉnh',
      'Cấu hình và bàn giao vật tư, đồ vải',
    ],
  },
  I: {
    role: 'MAINTENANCE_SUPERVISOR',
    flow: 'leader',
    intro:
      'Hãy cùng trưởng đội bảo trì tiếp nhận công việc, chọn người phụ trách và xử lý trường hợp thiết bị cần thay thế.',
    outro: 'Hãy theo dõi kết quả xử lý và kiểm tra các đề nghị còn chờ trước khi bàn giao.',
    name: 'Trưởng đội bảo trì',
    chapters: ['Tiếp nhận, phân công và theo dõi', 'Đề nghị thay thế khi không thể sửa'],
  },
  J: {
    role: 'MAINTENANCE_STAFF',
    flow: 'technician',
    intro:
      'Trên máy tính, nhân viên bảo trì có thể xem công việc được giao, nhận việc và gửi báo cáo sửa chữa kèm ảnh.',
    outro: 'Sau khi gửi, hãy đối chiếu trạng thái công việc và theo dõi phản hồi từ trưởng đội bảo trì.',
    name: 'Nhân viên bảo trì',
    chapters: ['Nhận việc, bắt đầu và bàn giao', 'Báo cáo kết quả kèm ảnh'],
  },
};
