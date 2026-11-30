const queueNames: Record<string, string> = {
  HOUSEKEEPING_SUPERVISOR: "giám sát buồng phòng",
  MAINTENANCE_SUPERVISOR: "trưởng đội bảo trì",
  STOREKEEPER: "thủ kho",
  OPERATION_MANAGER: "quản lý vận hành",
};

export function roomIssueActionStatus(
  reason: string,
  queueRole?: string,
  handlerName?: string,
) {
  const queue = queueRole ? queueNames[queueRole] : undefined;
  switch (reason) {
    case "ACTIVE_SHIFT_REQUIRED":
      return "Bạn cần được phân ca và đang trong giờ ca tại chi nhánh này để tiếp nhận hoặc xử lý sự cố. Liên hệ quản lý vận hành nếu cần kiểm tra phân ca.";
    case "REQUEST_ALREADY_CLAIMED":
      return handlerName
        ? `${handlerName} đang xử lý yêu cầu này.`
        : "Yêu cầu đang được nhân viên khác xử lý.";
    case "ROLE_PERMISSION_PATH_REQUIRED":
    case "REQUEST_ACTOR_ROLE_REQUIRED":
    case "REQUEST_QUEUE_ROLE_REQUIRED":
    case "PERMISSION_DENIED":
      return queue
        ? `Yêu cầu đang chờ ${queue} xử lý. Bạn vẫn có thể theo dõi chi tiết và lịch sử sự cố.`
        : "Bạn có thể theo dõi sự cố nhưng chưa có quyền xử lý bước hiện tại.";
    case "USE_PARENT_REQUEST_WORKFLOW":
      return "Thao tác tiếp nhận được thực hiện tại yêu cầu sự cố gốc.";
    case "OM_REQUEST_READ_ONLY":
      return "Bạn có thể theo dõi sự cố; bộ phận được phân công sẽ thực hiện bước xử lý tiếp theo.";
    case "REQUEST_NOT_ACTIONABLE":
      return queue
        ? `Yêu cầu đang ở bước do ${queue} phụ trách; chưa có thao tác tiếp nhận tại đây.`
        : "Yêu cầu chưa có thao tác tiếp nhận ở trạng thái hiện tại.";
    default:
      return "Chưa thể tiếp nhận hoặc xử lý sự cố. Kiểm tra lại trạng thái yêu cầu hoặc liên hệ quản lý vận hành.";
  }
}
