/** Business errors shared by work, supply, shift and typed request screens. */
export const p0Errors: Record<string, string> = {
  BF04_SUPPLIER_REQUIRED: "Nhập nhà cung cấp hoặc nguồn hàng, tối đa 200 ký tự.",
  BF04_REQUIREMENT_KEY_REQUIRED: "Thiếu mã nhu cầu. Mở lại form sau khi kiểm tra lịch sử yêu cầu.",
  BF04_APPROVED_DEMAND_REQUIRED: "Chọn yêu cầu vật tư đã được duyệt, còn thiếu và thuộc đúng kho nhận.",
  BF04_DEMAND_QUANTITY_MISMATCH: "Vật tư hoặc lượng bổ sung không khớp nhu cầu đã duyệt còn thiếu.",
  BF04_REQUIREMENT_ALREADY_LINKED: "Nhu cầu này đã được liên kết. Kiểm tra yêu cầu hiện có trước khi tạo thêm.",
  BF04_SIMILAR_REQUEST_REVIEW_REQUIRED: "Có yêu cầu tương tự đang mở. Xem để liên kết hoặc ghi rõ lý do tạo nhu cầu độc lập.",
  BF04_LINK_INSUFFICIENT_REMAINDER: "Yêu cầu được chọn không còn đủ phần chờ giao để liên kết nhu cầu này.",
  BF04_LEGACY_LINK_UNSUPPORTED: "Yêu cầu lịch sử dùng quy trình duyệt cũ; không thể liên kết theo quy trình giao hàng mới.",
  BF04_PLAN_NOT_ALLOWED: "Yêu cầu không còn ở bước được cập nhật kế hoạch giao hàng.",
  BF04_PLAN_QUANTITY_MISMATCH: "Lượng dự kiến phải thuộc yêu cầu và không vượt phần còn chờ giao.",
  BF04_EXPECTED_DATE_REQUIRED: "Chọn ngày dự kiến giao hàng.",
  BF04_DELIVERY_REFERENCE_REQUIRED: "Nhập mã chuyến giao của nhà cung cấp, tối đa 100 ký tự.",
  BF04_DELIVERY_LINES_REQUIRED: "Ghi ít nhất một vật tư thực giao để xác nhận kiểm hàng.",
  BF04_USE_DELIVERY_LINES: "Cần ghi lượng giao, chấp nhận, từ chối và tình trạng theo form kiểm hàng mới.",
  BF04_DELIVERY_ALREADY_RECORDED: "Chuyến giao này đã được ghi nhận với nội dung khác. Kiểm tra lịch sử; không tạo mã mới để nhận trùng.",
  BF04_DELIVERY_PLAN_REQUIRED: "Lập kế hoạch giao hàng trước khi ghi nhận chuyến giao.",
  BF04_SUPPLIER_PLAN_MISMATCH: "Nguồn hàng không khớp kế hoạch hiện tại. Kiểm tra và cập nhật kế hoạch trước khi nhận.",
  BF04_DELIVERY_QUANTITY_MISMATCH: "Lượng giao phải bằng lượng chấp nhận cộng lượng từ chối; các lượng không được âm.",
  BF04_CONDITION_REQUIRED: "Chọn tình trạng vật tư thực tế sau khi kiểm hàng.",
  BF04_UNUSABLE_ACCEPTANCE_DENIED: "Không nhập hàng sai vật tư, hỏng, bẩn, hết hạn hoặc chưa xác minh. Ghi lượng từ chối và lý do.",
  BF04_EXCESS_DECISION_REQUIRED: "Xác nhận nhận dư và ghi lý do trước khi nhập lượng vượt phần còn chờ.",
  BF04_SOURCE_MISMATCH: "Nguồn yêu cầu bổ sung đã thay đổi hoặc không còn hợp lệ. Tải lại để kiểm tra.",
  BF04_DELIVERY_DECISION_REQUIRED: "Phiếu nhập cần quyết định kiểm hàng hợp lệ từ yêu cầu bổ sung.",
  BF04_DELIVERY_DECISION_MISMATCH: "Lượng trên phiếu nhập không khớp quyết định chấp nhận hàng.",
  BF04_TYPED_COMMAND_REQUIRED: "Dùng lập kế hoạch hoặc kiểm hàng cho yêu cầu bổ sung mới; yêu cầu này không có bước quản lý duyệt.",
  REUSABLE_RETURN_AWAITING_VERIFICATION:
    "Còn vật tư thiếu đang chờ xác minh. Liên hệ giám sát để đối soát trước khi kết ca.",
  RETURN_CONDITION_REQUIRES_REVIEW:
    "Còn đề nghị trả vật tư bẩn, hỏng hoặc hết hạn. Nhờ thủ kho xác nhận tình trạng trước khi kết ca.",
  ROOM_ISSUE_BROKEN_OBJECT_REQUIRED:
    "Chọn tài sản hoặc vật tư tái sử dụng thực tế trong phòng để báo hỏng.",
  INVALID_ROOM_SELECTION:
    "Chọn từ 1 đến 100 phòng khác nhau trong cùng chi nhánh.",
  REUSABLE_ITEM_REQUIRED:
    "Chọn vật tư được phân loại tái sử dụng để cấp vào phòng.",
  ROOM_ALLOCATION_PENDING:
    "Phòng còn yêu cầu cho vật tư này đang chờ xử lý. Kiểm tra yêu cầu hiện có trước khi bổ sung đến mục tiêu.",
  TARGET_QUANTITY_CHANGED:
    "Số lượng trong phòng đã thay đổi. Tải lại dữ liệu và lập yêu cầu cho phần còn thiếu.",
  DUPLICATE_ASSET_IDENTITY:
    "Mã tài sản bị trùng trong danh sách hoặc đã được đăng ký. Kiểm tra từng thiết bị thực tế.",
  DUPLICATE_ASSET_SERIAL:
    "Số serial bị trùng trong danh sách hoặc đã được đăng ký.",
  INVALID_ASSET_REGISTRATION:
    "Kiểm tra mã tài sản, serial, tình trạng và số lượng thiết bị đã nhập.",
  ASSET_TYPE_UNAVAILABLE:
    "Loại tài sản không còn khả dụng. Tải lại danh sách để chọn lại.",
  USE_APPROVED_MATERIAL_REQUEST:
    "Cấp vật tư ra khỏi kho cần yêu cầu được thủ kho duyệt và xác nhận xuất kho.",
  MAINTENANCE_ASSIGNEE_NOT_ON_SHIFT:
    "Nhân viên bảo trì không còn trong ca làm việc. Tải lại danh sách và chọn người đang trong ca.",
  MAINTENANCE_HANDOVER_BEFORE_ACCEPT_ONLY:
    "Chỉ được đề nghị bàn giao trước khi nhận việc. Công việc đã nhận hoặc bắt đầu không thể bàn giao.",
  HOUSEKEEPER_NOT_AVAILABLE: "Nhân viên này không còn trong ca dọn phòng. Chọn người khác trong danh sách.",
  ALREADY_ASSIGNED: "Nhân viên này đang được giao sự cố. Chọn người khác nếu cần đổi.",
  ROOM_ISSUE_HOUSEKEEPING_UNSUPPORTED: "Sự cố này cần bảo trì hoặc kho xử lý, không giao cho nhân viên dọn phòng.",
  ROOM_ISSUE_BATCH_SIZE_INVALID: "Chọn từ 1 đến 50 đồ vật để gửi báo cáo.",
  ROOM_ISSUE_DUPLICATE_OBJECT:
    "Mỗi đồ vật chỉ được xuất hiện một lần trong báo cáo.",
  MISSING_ASSET_STILL_ASSIGNED_TO_ROOM:
    "Tài sản bị thiếu vẫn được ghi nhận trong phòng. Cập nhật vị trí của tài sản cũ trước khi xác nhận đã bổ sung.",
  REPLACEMENT_ASSET_REQUIRED: "Chọn tài sản đã bổ sung thực tế vào phòng.",
  INVALID_REPLACEMENT_ASSET:
    "Tài sản thay thế phải đúng loại, thuộc cùng chi nhánh và phòng, còn hoạt động và đủ điều kiện sử dụng.",
  REPLACEMENT_ASSET_ALREADY_USED:
    "Tài sản này đã được ghi nhận thay thế cho một báo cáo khác.",
  REPLACEMENT_ASSET_HAS_OPEN_INCIDENT:
    "Tài sản thay thế còn sự cố chưa xử lý. Hãy chọn tài sản đủ điều kiện sử dụng.",
  REUSABLE_ROOM_DISCREPANCY:
    "Phòng còn báo thiếu hoặc hỏng đồ cũ chưa được ghi nhận xử lý đầy đủ. Liên hệ giám sát kiểm tra trước khi nhận công việc; vật tư chưa bị trừ.",
  PREVIOUS_MISSING_VERIFICATION_PENDING:
    "Đồ cũ của ca trước đang chờ giám sát xác minh báo thiếu. Cần xử lý và hoàn trả phần này trước khi cấp bộ ca mới.",
  MISSING_USED_CUSTODY_NOT_AVAILABLE:
    "Không còn đủ đồ cũ có nguồn gốc từ công việc này để ghi nhận thiếu. Đồ có thể đã được xử lý hoặc đã có báo cáo khác; liên hệ giám sát kiểm tra lịch sử.",
  MISSING_ASSET_ALREADY_REPORTED:
    "Tài sản này đã có báo cáo thiếu đang xử lý. Hãy theo dõi báo cáo hiện có.",
  MISSING_SOURCE_CLEANING_REQUIRED:
    "Báo thiếu đồ thay thế phải gắn với công việc dọn phòng đã thực hiện thay đồ.",
  MISSING_USED_VERIFICATION_PENDING:
    "Đồ cũ đang chờ giám sát xác minh báo cáo thiếu; chưa thể luân chuyển phần đang chờ xác minh.",
  PREVIOUS_SUPPLIES_RETURN_PENDING:
    "Vật tư ca trước chưa hoàn trả xong. Hệ thống tự hoàn trả sau 5 phút kể từ khi kết thúc ca; chưa thể cấp bộ vật tư ca tiếp theo.",
  SUPPLY_RETURN_PENDING:
    "Ca đã kết thúc. Liên hệ thủ kho để kiểm đếm và xác nhận vật tư trả trước khi nhận thêm hoặc sử dụng.",
  REFILL_ALREADY_ISSUED:
    "Yêu cầu này đã có cấp phát. Tải lại lịch sử; không thể cấp trùng hoặc cấp tiếp phần còn lại của yêu cầu cũ.",
  ROOM_ASSESSMENT_RETIRED:
    "Vật tư tự động được ghi nhận khi nhận hoặc bắt đầu nhận việc. Tải lại trang để dùng luồng mới.",
  CLEANING_SUPPLY_RECONCILIATION_RETIRED:
    "Nhận hoặc bắt đầu nhận phòng tự động ghi nhận tiêu hao. Hoàn thành không trừ thêm.",
  ROOM_SUPPLY_ASSESSMENT_REQUIRED:
    "Luồng kiểm đếm thủ công đã dừng. Tải lại công việc để xem định mức.",
  EXPIRY_BEFORE_RECEIPT:
    "Hạn sử dụng phải từ ngày nhận hàng trở đi. Kiểm tra lại ngày trên từng dòng vật tư.",
  BATCH_NOT_SAFE_TO_ISSUE:
    "Lô chưa đủ thông tin hạn dùng hoặc không còn đủ điều kiện cấp phát.",
  BATCH_AVAILABLE_INSUFFICIENT:
    "Không đủ vật tư thuộc các lô còn hạn và được phép cấp.",
  ISSUED_BATCH_IDENTITY_IMMUTABLE:
    "Lô đã có xuất kho; không được đổi mã lô, ngày nhập hoặc hạn dùng.",
  USE_REUSABLE_CUSTODY_WORKFLOW:
    "Vật tư này cần dùng luồng bàn giao hoặc luân chuyển tái sử dụng.",
  REUSABLE_AVAILABLE_INSUFFICIENT:
    "Không đủ số lượng tại vị trí nguồn; phần chờ ghi giảm đã được giữ lại.",
  PHYSICAL_RECONCILIATION_REQUIRED:
    "Cần đối soát số lượng thực tế tại đúng phòng trước khi xác nhận.",
  DURABLE_RECEIVING_ROOM_REQUIRED:
    "Chọn phòng nhận đồ dùng bền trước khi cấp phát.",
  INSPECTION_NOTE_REQUIRED:
    "Vui lòng ghi lý do không đạt (tối đa 2.000 ký tự).",
  CLEANING_RECONCILIATION_NOT_ALLOWED:
    "Chỉ đối soát công việc dọn phòng đã bắt đầu và còn đang thực hiện hoặc tạm dừng.",
  CLEANING_SUPPLIES_ALREADY_RECONCILED:
    "Công việc đã có vật tư giữ chỗ hoặc đã sử dụng. Tải lại để xem kết quả mới nhất.",
  LEGACY_SUPPLY_INITIALIZATION_NOT_ALLOWED:
    "Chỉ khởi tạo vật tư còn thiếu cho ca và công việc đã bắt đầu trước khi chuyển đổi hệ thống. Không thể cấp lại cho ca mới hoặc lượt cấp đã đóng.",
  STAFF_SUPPLIES_INSUFFICIENT:
    "Vật tư đang giữ chưa đủ cho công việc này. Hãy yêu cầu bổ sung và chờ kho cấp trước khi nhận phòng.",
  STAFF_SUPPLY_ALLOCATION_REQUIRED:
    "Chưa có hồ sơ vật tư cho ca đang làm. Kiểm tra ca làm việc trước khi nhận công việc.",
  SUPPLY_CONFIGURATION_REQUIRED:
    "Chi nhánh chưa cấu hình định mức vật tư cho phòng. Liên hệ quản lý vận hành.",
  CLEANING_SUPPLY_RESERVATION_REQUIRED:
    "Công việc chưa có vật tư giữ chỗ hợp lệ. Liên hệ giám sát để kiểm tra phân công.",
  SUPPLY_ALREADY_CONSUMED:
    "Vật tư của lượt dọn này đã được ghi nhận sử dụng; không thể cấp hoặc phân công lại lượt này.",
  SUPPLY_RESERVATIONS_OPEN:
    "Còn vật tư giữ chỗ cho công việc. Hoàn tất hoặc xử lý phân công trước khi kết thúc ca.",
  SUPPLY_BALANCE_INCONSISTENT:
    "Số dư vật tư cần được đối soát. Thao tác chưa được ghi nhận; liên hệ giám sát.",
  SUPPLY_ALLOCATION_CLOSED:
    "Lượt cấp vật tư đã đóng; không thể cấp thêm hoặc ghi nhận sử dụng.",
  SUPPLY_ITEM_NOT_IN_SHIFT_SNAPSHOT:
    "Vật tư không thuộc định mức đã lưu của lượt theo dõi vật tư này.",
  SUPPLY_OWNER_REQUIRED: "Bạn chỉ được thao tác vật tư của mình.",
  SHIFT_WORK_OPEN:
    "Còn công việc chưa hoàn tất. Hoàn tất công việc trước khi kết thúc ca.",
  CLEANING_WORK_OPEN:
    "Còn công việc dọn phòng hoặc làm lại chưa hoàn tất. Gửi hoàn thành trước khi kết thúc ca.",
  REFILL_REQUEST_OPEN:
    "Còn yêu cầu bổ sung vật tư đang xử lý. Giải quyết hoặc hủy yêu cầu trước khi kết thúc ca.",
  REFILL_REQUEST_ALREADY_OPEN:
    "Ca này đã có yêu cầu bổ sung đang xử lý. Mở yêu cầu hiện tại để theo dõi.",
  ACTIVE_SHIFT_REQUIRED:
    "Bạn cần được phân ca và đang trong giờ ca tại chi nhánh này để thực hiện thao tác.",
  MAINTENANCE_STAFF_EXECUTION_REQUIRED:
    "Chỉ nhân viên bảo trì được phân công và đang trong ca mới được thực hiện sửa chữa.",
  MAINTENANCE_STAFF_RESULT_REQUIRED:
    "Kết quả sửa chữa phải do nhân viên bảo trì được phân công gửi lên.",
  UNREPAIRABLE_ASSET_REQUIRED: "Chọn đồ vật không thể sửa.",
  UNREPAIRABLE_RESULT_REQUIRED:
    "Chỉ đề nghị thay thế sau khi nhân viên kết luận tài sản không thể sửa.",
  HOUSEKEEPING_SHIFT_REQUIRED: "Thao tác này yêu cầu ca buồng phòng hợp lệ.",
  STOCK_INSUFFICIENT:
    "Kho không đủ số lượng để cấp phát. Chưa có giao dịch xuất kho được ghi nhận.",
  INVALID_SUPPLY_QUANTITY:
    "Số lượng phải là số nguyên, không âm.",
  INVALID_SUPPLY_QUANTITIES:
    "Chọn ít nhất một vật tư với số lượng lớn hơn 0, không lặp mặt hàng.",
  INVALID_REQUEST_QUANTITIES:
    "Chọn ít nhất một vật tư với số lượng lớn hơn 0, không lặp mặt hàng.",
  ROOM_SUPPLY_CAPACITY_INVALID:
    "Hạng phòng chưa có sức chứa hợp lệ để tính vật tư dọn phòng.",
  ROOM_OBJECT_CLASSIFICATION_REQUIRED:
    "Đồ vật chưa được cấu hình đúng nhóm cho loại báo cáo này. Đồ thiếu dùng nhóm B; thiết bị hỏng dùng nhóm C. Liên hệ quản lý vận hành.",
  ROOM_REPORT_REQUIRES_ASSIGNED_WORK:
    "Chỉ báo sự cố từ công việc dọn phòng hoặc làm lại được giao cho bạn tại phòng này.",
  RECEPTION_DAMAGE_REPORT_ONLY: "Lễ tân chỉ báo đồ dùng phòng dự phòng, tài sản hỏng trong phòng hoặc sự cố khác.",
  ROOM_ISSUE_DETAILS_REQUIRED:
    "Nhập số lượng lớn hơn 0 và chọn mức ảnh hưởng của sự cố.",
  ROOM_ISSUE_WRONG_STAGE:
    "Sự cố đã chuyển sang bước khác. Tải lại trước khi xử lý.",
  REPAIR_COMPLETION_REQUIRED:
    "Cần hoàn tất công việc khắc phục được giao trước khi gửi kiểm tra.",
  REQUEST_READ_ONLY: "Bạn chỉ được theo dõi yêu cầu này.",
  REQUEST_ALREADY_CLAIMED:
    "Yêu cầu đã được người khác tiếp nhận. Tải lại để xem người đang xử lý.",
  REQUEST_HANDLER_REQUIRED:
    "Chỉ người đang nhận xử lý yêu cầu được thực hiện thao tác này.",
  REQUEST_QUEUE_ROLE_REQUIRED: "Yêu cầu đang chờ bộ phận khác xử lý.",
  REQUEST_NOT_ACTIONABLE:
    "Yêu cầu đã chuyển bước hoặc kết thúc. Tải lại để xem thao tác hiện tại.",
  REQUEST_NOT_APPROVABLE: "Yêu cầu không còn ở bước chờ xác nhận.",
  REQUEST_NOT_ISSUABLE:
    "Yêu cầu chưa đủ điều kiện cấp phát hoặc đã được xử lý.",
  OM_REQUEST_READ_ONLY:
    "Quản lý vận hành chỉ theo dõi yêu cầu liên bộ phận này.",
  DOMAIN_WORKFLOW_ACTION_REQUIRED:
    "Mở quy trình khắc phục và kiểm tra phòng để xử lý yêu cầu này.",
  USE_REQUEST_WORKFLOW: "Mở hộp yêu cầu nội bộ để xử lý đúng quy trình.",
  APPROVED_LINES_MISMATCH:
    "Số lượng xác nhận phải khớp các mặt hàng và không vượt số lượng đề nghị.",
  APPROVED_LINES_REQUIRED:
    "Yêu cầu chưa có số lượng được xác nhận để cấp phát.",
  APPROVED_REPLENISHMENT_REQUIRED:
    "Yêu cầu bổ sung kho phải được xác nhận trước khi nhận hàng thực tế.",
  APPROVED_REPLENISHMENT_CANNOT_REJECT:
    "Yêu cầu đã được xác nhận và đang chờ nhận hàng; không thể từ chối tại bước này.",
  IDEMPOTENCY_KEY_REUSED:
    "Nội dung lần gửi lại đã thay đổi. Đóng và mở lại biểu mẫu trước khi gửi.",
  SINGLE_BRANCH_WAREHOUSE_REQUIRED:
    "Chi nhánh phải có đúng một kho hoạt động. Liên hệ quản trị để kiểm tra cấu hình.",
  REUSABLE_SHELF_REVIEW_REQUIRED:
    "Vật tư đã quá hạn kiểm tra tồn kho nội bộ. Cần đối soát trước khi tiếp tục cấp hoặc đưa vào sử dụng.",
};
