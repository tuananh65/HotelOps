using HotelOps.Api.Compact.Data;
using Microsoft.EntityFrameworkCore;
namespace HotelOps.Api.Compact.Infrastructure;
public static class SchemaGate
{
    public static async Task Validate(HotelOpsCompactDbContext db,CancellationToken ct)
    {
        await db.Database.OpenConnectionAsync(ct);
        try {
            await using var command=db.Database.GetDbConnection().CreateCommand();
            command.CommandText="""
                SELECT CASE WHEN DB_NAME() LIKE 'HotelOpsCompact%'
                AND EXISTS(SELECT 1 FROM sys.extended_properties WHERE class=0 AND name='HotelOpsCompactSchema' AND CONVERT(nvarchar(20),value)='3.0.0')
                AND (SELECT COUNT(*) FROM sys.tables WHERE is_ms_shipped=0 AND object_id<>COALESCE(OBJECT_ID(N'dbo.sysdiagrams'),-1))=57
                AND (SELECT COUNT(*) FROM sys.foreign_keys)=237
                AND (SELECT COUNT(*) FROM sys.check_constraints)=119
                AND (SELECT COUNT(*) FROM sys.triggers WHERE parent_class=1)=45
                AND EXISTS(SELECT 1 FROM sys.extended_properties WHERE class=0 AND name='HotelOpsHousekeepingDispatch' AND CONVERT(nvarchar(20),value)='1.0.0')
                AND EXISTS(SELECT 1 FROM sys.extended_properties WHERE class=0 AND name='HotelOpsHousekeepingCycle' AND CONVERT(nvarchar(20),value)='1.0.0')
                AND EXISTS(SELECT 1 FROM sys.check_constraints WHERE name=N'CK_workday_shift_time' AND parent_object_id=OBJECT_ID(N'dbo.workday_shifts')
                    AND REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(definition,N' ',N''),N'[',N''),N']',N''),N'(',N''),N')',N''),NCHAR(13),N''),NCHAR(10),N'') COLLATE Latin1_General_100_BIN2=N'start_minute>=0ANDstart_minute<1440ANDend_minute>start_minuteANDend_minute<=start_minute+1440')
                AND OBJECT_ID(N'dbo.TR_workday_floor_scope',N'TR') IS NOT NULL
                AND OBJECT_ID(N'dbo.TR_workday_shift_definition',N'TR') IS NOT NULL
                AND OBJECT_ID(N'dbo.TR_work_assignment_dispatch_scope',N'TR') IS NOT NULL
                AND EXISTS(SELECT 1 FROM sys.columns WHERE object_id=OBJECT_ID(N'dbo.staff_supply_balances') AND name='configuration_id' AND is_nullable=1)
                AND OBJECT_ID(N'dbo.TR_supply_manual_receipt',N'TR') IS NOT NULL
                AND EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID(N'dbo.staff_supply_ledger') AND name='UX_supply_ledger_stock_once' AND is_unique=1 AND has_filter=1)
                AND NOT EXISTS(SELECT 1 FROM sys.foreign_keys WHERE is_disabled=1 OR is_not_trusted=1)
                AND NOT EXISTS(SELECT 1 FROM sys.check_constraints WHERE is_disabled=1 OR is_not_trusted=1)
                AND NOT EXISTS(SELECT 1 FROM sys.triggers WHERE parent_class=1 AND is_disabled=1)
                AND CONVERT(varchar(64),HASHBYTES('SHA2_256',LTRIM(RTRIM(REPLACE(OBJECT_DEFINITION(OBJECT_ID(N'dbo.CK_request_workflow_status')),CHAR(13),'')))),2)='D905E87FFA0046067FCDB0511E7BD0DF6B4E75E10E0355628ECFD4141961B8B9'
                AND CONVERT(varchar(64),HASHBYTES('SHA2_256',LTRIM(RTRIM(REPLACE(OBJECT_DEFINITION(OBJECT_ID(N'dbo.TR_request_workflow_provenance')),CHAR(13),'')))),2) IN ('B250EFF5A0251DC889C47C7AB96ADFFAF721DE8DAEDED9F658DC42A1A60D7762','1AFA9BB8498AD689E913983D3579AFCC8CF452421442389F39E081A7BDA92E90')
                AND CONVERT(varchar(64),HASHBYTES('SHA2_256',LTRIM(RTRIM(REPLACE(OBJECT_DEFINITION(OBJECT_ID(N'dbo.TR_inventory_lines_posted')),CHAR(13),'')))),2) IN ('CF27EC483D1180D1328CF07314ECAC04FE2F449DF271CA188EB3FB9F93AD8E1D','B924C73D0930C341DC9A99D9E8D56295D3CC7FC2DF2C9A16C518CF84DE7AC62D')
                AND CONVERT(varchar(64),HASHBYTES('SHA2_256',LTRIM(RTRIM(REPLACE(OBJECT_DEFINITION(OBJECT_ID(N'dbo.TR_request_receipt_approved')),CHAR(13),'')))),2) IN ('A66369D7DDBC43A5D979C2A9F3263ADC786C16856A08D8A0E5B601A1E5D29E95','3CB9878A0884F8BEEA4B98BD9253E978D64E23D8A7417F950F4B0BBB1A74DE74')
                AND CONVERT(varchar(64),HASHBYTES('SHA2_256',LTRIM(RTRIM(REPLACE(OBJECT_DEFINITION(OBJECT_ID(N'dbo.TR_bf04_document_events')),CHAR(13),'')))),2) IN ('E5C72958B8F100186A5B9171872601400C3726A3B9D1EDCD49A9B08A5F6C949D','32320C35FD8D46FD7A4F80B32B9056C079BFDEDC6AD636C24C4A4F85B2B3F72D')
                AND EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID(N'dbo.document_events') AND name='UX_bf04_delivery_identity' AND is_unique=1 AND is_disabled=0)
                AND EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID(N'dbo.document_events') AND name='UX_bf04_requirement_identity' AND is_unique=1 AND is_disabled=0)
                THEN 1 ELSE 0 END
                """;
            if(Convert.ToInt32(await command.ExecuteScalarAsync(ct))!=1)throw new InvalidOperationException("Compact V3, housekeeping dispatch, overnight cycle and BF04/1 SQL contract required; HTTP listener was not started. No schema changes were attempted.");
            // Compile an empty query for every scalar mapping, including all six views.
            foreach(var entity in db.Model.GetEntityTypes())
            {
                var isView=entity.GetViewName()!=null;
                var table=isView?entity.GetViewName()!:entity.GetTableName()!;
                var schema=(isView?entity.GetViewSchema():entity.GetSchema())??"dbo";
                var store=isView?Microsoft.EntityFrameworkCore.Metadata.StoreObjectIdentifier.View(table,entity.GetViewSchema()):Microsoft.EntityFrameworkCore.Metadata.StoreObjectIdentifier.Table(table,entity.GetSchema());
                var columns=entity.GetProperties().Select(p=>"["+p.GetColumnName(store)+"]");
                command.CommandText=$"SELECT TOP (0) {string.Join(',',columns)} FROM [{schema}].[{table}]";
                await using var reader=await command.ExecuteReaderAsync(ct);
            }
        } finally{await db.Database.CloseConnectionAsync();}
    }
}
