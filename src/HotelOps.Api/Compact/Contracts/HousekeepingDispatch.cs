namespace HotelOps.Api.Compact.Contracts;

public sealed record CleaningDispatchCandidateDto(long UserId, string EmployeeCode, string FullName,
    long WorkdayAssignmentId, long ShiftId, string ShiftName, DateTime ShiftStartAt, DateTime ShiftEndAt,
    HousekeepingFloorPairDto FloorPair, bool IsBusy, long? CurrentWorkId, long? NextWorkId,
    DateTime? ExpectedStartAt, DateTime? ExpectedEndAt, double RemainingMinutes, bool IsSupport,
    string? UnavailableReason = null, int QueuedCount = 0);
public sealed record CleaningWorkloadDto(long AssigneeUserId, int QueuedCount, int RemainingMinutes,
    int AvailableMinutes, DateTime ExpectedEndAt, DateTime CutoffAt, bool OverCapacity, bool CanTransfer,
    bool EstimateUncertain = false);
public sealed record CleaningDispatchRejectionDto(string Code, string Message, int Count);
public sealed record ExcludedDispatchCandidateDto(long UserId, string EmployeeCode, string FullName, string Code, string Message);
public sealed record CleaningDispatchDto(CleaningDispatchCandidateDto[] Candidates,
    CleaningDispatchRejectionDto[] RejectionReasons, DateTime ServerNow, string TimeZone,
    bool OverlapActive, bool CanRequestAssistance, ExcludedDispatchCandidateDto[] ExcludedCandidates,
    int ReturnBufferMinutes = Services.HousekeepingDispatchEvaluator.ReturnBufferMinutes,
    int DurationMinutes = Services.HousekeepingDispatchEvaluator.DefaultDurationMinutes);
public sealed record CleaningDispatchRoomDto(long RoomId, string Code, string Name, long? WorkId,
    string Kind, DateTime QueueEnteredAt, int DurationMinutes, bool EstimatedDuration,
    bool OverCapacity, bool CanRequestAssistance, string? Reason, DateTime? ExpectedStartAt, DateTime? ExpectedEndAt,
    long? ParentWorkId = null);
public sealed record CleaningDispatchGroupDto(string Key, string Label, long FirstFloorLocationId,
    long? SecondFloorLocationId, CleaningDispatchCandidateDto[] Staff, CleaningDispatchRoomDto[] WaitingRooms,
    int OverloadedCount);
public sealed record CleaningDispatchBoardDto(CleaningDispatchGroupDto[] Groups, bool OverlapActive,
    DateTime ServerNow, string TimeZone, long? CurrentWorkId, long? NextWorkId, CleaningDispatchRoomDto[] UnmappedRooms,
    int ReturnBufferMinutes = Services.HousekeepingDispatchEvaluator.ReturnBufferMinutes);
