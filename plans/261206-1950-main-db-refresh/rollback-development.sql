USE [master];
SET NOCOUNT ON;
-- Manual rollback only. Back up the current database before restoring the pre-refresh copy.
IF DB_ID(N'HotelOpsCompactWorkdayTestLocalDev_20261126') IS NULL THROW 51000,'Unexpected target.',1;
IF EXISTS(SELECT 1 FROM sys.dm_exec_sessions WHERE is_user_process=1 AND database_id=DB_ID(N'HotelOpsCompactWorkdayTestLocalDev_20261126')) THROW 51000,'Stop application first.',1;
DECLARE @backup nvarchar(4000)=CONVERT(nvarchar(3000),SERVERPROPERTY('InstanceDefaultBackupPath'))+N'\HotelOpsLocalDev_before_rollback_'+CONVERT(char(8),GETDATE(),112)+N'_'+REPLACE(CONVERT(char(8),GETDATE(),108),':','')+N'.bak';
BACKUP DATABASE [HotelOpsCompactWorkdayTestLocalDev_20261126] TO DISK=@backup WITH COPY_ONLY,CHECKSUM,NOINIT;
RESTORE VERIFYONLY FROM DISK=@backup WITH CHECKSUM;
RESTORE VERIFYONLY FROM DISK=N'C:\Program Files\Microsoft SQL Server\MSSQL16.MSSQLSERVER\MSSQL\Backup\HotelOpsLocalDev_before_FinalDB_20261206_1950.bak' WITH CHECKSUM;
BEGIN TRY
 ALTER DATABASE [HotelOpsCompactWorkdayTestLocalDev_20261126] SET SINGLE_USER WITH NO_WAIT;
 RESTORE DATABASE [HotelOpsCompactWorkdayTestLocalDev_20261126] FROM DISK=N'C:\Program Files\Microsoft SQL Server\MSSQL16.MSSQLSERVER\MSSQL\Backup\HotelOpsLocalDev_before_FinalDB_20261206_1950.bak'
 WITH REPLACE,CHECKSUM,
 MOVE N'HotelOpsCompactDB' TO N'C:\Program Files\Microsoft SQL Server\MSSQL16.MSSQLSERVER\MSSQL\DATA\HotelOpsCompactWorkdayTestLocalDev_20261126.mdf',
 MOVE N'HotelOpsCompactDB_log' TO N'C:\Program Files\Microsoft SQL Server\MSSQL16.MSSQLSERVER\MSSQL\DATA\HotelOpsCompactWorkdayTestLocalDev_20261126_log.ldf';
 ALTER DATABASE [HotelOpsCompactWorkdayTestLocalDev_20261126] SET MULTI_USER;
END TRY
BEGIN CATCH
 ALTER DATABASE [HotelOpsCompactWorkdayTestLocalDev_20261126] SET MULTI_USER;
 THROW;
END CATCH;
GO
USE [HotelOpsCompactWorkdayTestLocalDev_20261126];
DBCC CHECKDB WITH NO_INFOMSGS;