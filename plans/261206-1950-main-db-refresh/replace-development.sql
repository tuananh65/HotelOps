USE [master];
SET NOCOUNT ON;
IF CONVERT(nvarchar(128),SERVERPROPERTY('MachineName'))<>CONVERT(nvarchar(128),HOST_NAME())
 THROW 51000,'Local server guard failed.',1;
IF DB_ID(N'HotelOpsCompactWorkdayTestLocalDev_20261126') IS NULL
 THROW 51000,'Expected application database does not exist.',1;
IF EXISTS(SELECT 1 FROM sys.dm_exec_sessions WHERE is_user_process=1 AND database_id=DB_ID(N'HotelOpsCompactWorkdayTestLocalDev_20261126'))
 THROW 51000,'Application database has active sessions; stop before replacement.',1;
RESTORE VERIFYONLY FROM DISK=N'C:\Program Files\Microsoft SQL Server\MSSQL16.MSSQLSERVER\MSSQL\Backup\HotelOpsLocalDev_before_FinalDB_20261206_1950.bak' WITH CHECKSUM;
RESTORE VERIFYONLY FROM DISK=N'C:\Program Files\Microsoft SQL Server\MSSQL16.MSSQLSERVER\MSSQL\Backup\HotelOps_FinalDB_clean_20261206_1950.bak' WITH CHECKSUM;
BEGIN TRY
 ALTER DATABASE [HotelOpsCompactWorkdayTestLocalDev_20261126] SET SINGLE_USER WITH NO_WAIT;
 RESTORE DATABASE [HotelOpsCompactWorkdayTestLocalDev_20261126]
 FROM DISK=N'C:\Program Files\Microsoft SQL Server\MSSQL16.MSSQLSERVER\MSSQL\Backup\HotelOps_FinalDB_clean_20261206_1950.bak'
 WITH REPLACE,CHECKSUM,
 MOVE N'HotelOpsCompactV3Test202612061950' TO N'C:\Program Files\Microsoft SQL Server\MSSQL16.MSSQLSERVER\MSSQL\DATA\HotelOpsCompactWorkdayTestLocalDev_20261126.mdf',
 MOVE N'HotelOpsCompactV3Test202612061950_log' TO N'C:\Program Files\Microsoft SQL Server\MSSQL16.MSSQLSERVER\MSSQL\DATA\HotelOpsCompactWorkdayTestLocalDev_20261126_log.ldf';
 ALTER DATABASE [HotelOpsCompactWorkdayTestLocalDev_20261126] SET MULTI_USER;
END TRY
BEGIN CATCH
 ALTER DATABASE [HotelOpsCompactWorkdayTestLocalDev_20261126] SET MULTI_USER;
 THROW;
END CATCH;
GO
USE [HotelOpsCompactWorkdayTestLocalDev_20261126];
DBCC CHECKDB WITH NO_INFOMSGS;
DBCC CHECKCONSTRAINTS WITH ALL_CONSTRAINTS;
IF (SELECT COUNT(*) FROM sys.tables WHERE is_ms_shipped=0)<>57
 OR (SELECT COUNT(*) FROM sys.foreign_keys)<>234
 OR (SELECT COUNT(*) FROM sys.check_constraints)<>117
 OR (SELECT COUNT(*) FROM sys.triggers WHERE parent_class=1)<>41
 OR OBJECT_ID(N'dbo.TR_supply_manual_receipt',N'TR') IS NULL
 OR NOT EXISTS(SELECT 1 FROM sys.columns WHERE object_id=OBJECT_ID(N'dbo.staff_supply_balances') AND name='configuration_id' AND is_nullable=1)
 OR EXISTS(SELECT 1 FROM sys.foreign_keys WHERE is_disabled=1 OR is_not_trusted=1)
 OR EXISTS(SELECT 1 FROM sys.check_constraints WHERE is_disabled=1 OR is_not_trusted=1)
 OR EXISTS(SELECT 1 FROM sys.triggers WHERE is_disabled=1)
 THROW 51000,'V3 contract validation failed after restore.',1;
SELECT DB_NAME() AS restored_database,(SELECT COUNT(*) FROM dbo.assets) AS assets,
 (SELECT COUNT(*) FROM dbo.inventory_items WHERE is_active=1) AS active_items,
 (SELECT SUM(warehouse_quantity) FROM dbo.stock_batches) AS warehouse_batches,
 (SELECT SUM(quantity) FROM dbo.reusable_positions) AS reusable_positions;
PRINT 'FINALDB_RESTORE_AND_V3_INTEGRITY_VERIFIED';