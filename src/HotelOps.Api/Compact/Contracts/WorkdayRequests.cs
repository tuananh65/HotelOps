namespace HotelOps.Api.Compact.Contracts;

public sealed record AssignShiftsRequest(long ShiftId, long[] UserIds, DateOnly[] WorkDates,
    string RowVersion, Guid OperationKey, bool HolidaysAcknowledged = false,
    Dictionary<long, string>? HoursAcknowledgements = null, WorkdayFloorAssignmentDto[]? FloorAssignments = null,
    Dictionary<long, DateOnly[]>? ExpectedSkippedDates = null);
public sealed record WorkdayAssignmentVersion(long AssignmentId, string RowVersion);
public sealed record CancelAssignmentsRequest(long BranchId, string Reason, Guid OperationKey, WorkdayAssignmentVersion[] Assignments);
public sealed record CancelAssignmentsResponse(int Count);
public sealed record SaveWorkdayShiftRequest(long BranchId, long DepartmentId, long RoleId,
    string Name, int StartMinute, int EndMinute, int Capacity, bool IsActive,
    string? RowVersion, Guid OperationKey, long? PreviousShiftId = null);
public sealed record HousekeepingCycleShiftRequest(string Name, int StartMinute, int EndMinute, int Capacity);
public sealed record WorkdayShiftVersion(long ShiftId, string RowVersion);
public sealed record SaveHousekeepingCycleRequest(long BranchId, long DepartmentId, long RoleId,
    HousekeepingCycleShiftRequest[] Shifts, WorkdayShiftVersion[] ExistingShifts, Guid OperationKey);
public sealed record WorkdayFloorAssignmentDto(long UserId, DateOnly WorkDate, long FirstFloorLocationId, long? SecondFloorLocationId = null);
public sealed record HousekeepingFloorDto(long LocationId, string Name, int? FloorNumber);
public sealed record HousekeepingFloorPairDto(string Key, string Label, long FirstFloorLocationId, long? SecondFloorLocationId, HousekeepingFloorDto[] Floors);
public sealed record WorkdayCandidateDto(long UserId, string EmployeeCode, string FullName,
    WorkdayHourWarning[]? HourWarnings = null, string? HoursToken = null,
    DateOnly[]? SkippedDates = null, HousekeepingFloorPairDto[]? FloorPairs = null);
public sealed record WorkdayHourWarning(string Period, DateOnly From, DateOnly To,
    int ExistingMinutes, int AddedMinutes, int LimitMinutes)
{
    public int TotalMinutes => ExistingMinutes + AddedMinutes;
}
public sealed record WorkdayHoursReview(WorkdayHourWarning[] Warnings, string Token);
public sealed record WorkdaySlotDto(DateOnly WorkDate, int Remaining);
public sealed record WorkdayCandidatesDto(WorkdayCandidateDto[] Users, WorkdaySlotDto[] Slots,
    HousekeepingFloorPairDto[]? FloorPairs = null, WorkdayConflictDto[]? Conflicts = null);
public sealed record WorkdayConflictDto(string FullName, DateOnly RequestedDate,
    DateOnly? WorkDate, string? ShiftName, int? StartMinute, int? EndMinute);
public sealed record WorkdayCalendarMarker(DateOnly Date, string Name, string Kind, string Source);
