namespace HotelOps.Api.Compact.Contracts;

public sealed record CleaningMaterialSubmission(string Version,IReadOnlyList<CleaningMaterialAnswer> Lines);
public sealed record CleaningMaterialAnswer(long ItemId,[WholeNumber] decimal Actual,bool Checked,string? Reason,
    [WholeNumber] decimal RecoveredDirty=0,[WholeNumber] decimal RecoveredDamaged=0,string? LinenAction=null);
public sealed record CleaningMaterialRow(long ItemId,string Code,string Name,string Unit,string Purpose,
    decimal? Reference,decimal Available,decimal Recorded,decimal RoomQuantity=0,decimal Recoverable=0);
public sealed record CleaningMaterialPreview(long WorkId,long RoomId,long AssignmentId,long? DutyId,
    string Version,IReadOnlyList<CleaningMaterialRow> Lines,DateTime ExecutionStartedAt,long UserId);
