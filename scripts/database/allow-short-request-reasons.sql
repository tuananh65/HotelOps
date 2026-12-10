-- Apply only after an approved backup of the target database has been verified.
-- Preserve historical events; change only the reason constraint for review actions.
SET XACT_ABORT ON;
BEGIN TRY
    BEGIN TRANSACTION;

    IF NOT EXISTS (
        SELECT 1 FROM sys.check_constraints
        WHERE name = N'CK_request_event_rejection_reason'
          AND parent_object_id = OBJECT_ID(N'dbo.request_workflow_events')
    )
        THROW 51000, N'Không tìm thấy ràng buộc lý do yêu cầu cần cập nhật.', 1;

    ALTER TABLE dbo.request_workflow_events
        DROP CONSTRAINT CK_request_event_rejection_reason;

    ALTER TABLE dbo.request_workflow_events WITH CHECK
        ADD CONSTRAINT CK_request_event_rejection_reason
        CHECK (
            action NOT IN ('reject', 'rework', 'fail')
            OR LEN(LTRIM(RTRIM(ISNULL(reason, N'')))) >= 1
        );

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
