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
                AND (SELECT COUNT(*) FROM sys.triggers WHERE parent_class=1)=44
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
                THEN 1 ELSE 0 END
                """;
            if(Convert.ToInt32(await command.ExecuteScalarAsync(ct))!=1)throw new InvalidOperationException("Compact V3 manual receipt, housekeeping dispatch and overnight cycle schema required; HTTP listener was not started. No schema changes were attempted.");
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
