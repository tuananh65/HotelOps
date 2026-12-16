using System.Diagnostics;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Services;
using Microsoft.AspNetCore.Identity;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed class RoundAAHttpFactAttribute:FactAttribute
{
    public RoundAAHttpFactAttribute(){if(string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("HOTELOPS_AA_HTTP_TEST")))Skip="Requires authorized Round AA ApiTest202612150001 HTTP fixture; committed synthetic data.";}
}

public sealed partial class V3IntegrationTests
{
    private static async Task<(User User,string Password)> AAHttpUser(Fixture f,string role)
    {
        var source=await f.Login(role);var tag=Guid.NewGuid().ToString("N")[..16];
        var user=new User{Username="aa-http-"+tag,EmployeeCode="AAH-"+tag,FullName="Synthetic HTTP "+role,
            SecurityStamp=Guid.NewGuid(),AccountStatus="ACTIVE",EmploymentStatus="ACTIVE",CreatedAt=DateTime.UtcNow.AddDays(-1)};
        var password="Aa1!"+Convert.ToHexString(RandomNumberGenerator.GetBytes(20));user.PasswordHash=new PasswordHasher<User>().HashPassword(user,password);
        f.Db.Users.Add(user);await f.Db.SaveChangesAsync(Ct);
        f.Db.UserRoles.Add(new UserRole{UserId=user.UserId,RoleId=await f.Db.Roles.Where(r=>r.Code==role).Select(r=>r.RoleId).SingleAsync(Ct),
            BranchId=f.Branch,AssignedBy=source,AssignedAt=DateTime.UtcNow.AddDays(-1)});
        foreach(var m in await f.Db.Memberships.AsNoTracking().Where(m=>m.UserId==source&&m.BranchId==f.Branch&&m.ValidTo==null).ToArrayAsync(Ct))
            f.Db.Memberships.Add(new Membership{UserId=user.UserId,BranchId=f.Branch,DepartmentId=m.DepartmentId,Kind=m.Kind,
                AccessLevel=m.AccessLevel,IsPrimary=m.IsPrimary,ValidFrom=DateTime.UtcNow.AddDays(-1),RecordedBy=source,Provenance="Round AA synthetic HTTP"});
        await f.Db.SaveChangesAsync(Ct);f.PreferredUsers[role]=user.UserId;return(user,password);
    }

    private static async Task<WorkdayAssignment> AAHttpDuty(Fixture f,string role)
    {
        var user=await f.Login(role);var now=DateTime.UtcNow;var zone=await f.Db.Branches.Where(b=>b.BranchId==f.Branch).Select(b=>b.Timezone).SingleAsync(Ct);
        var today=DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(now,TimeZoneInfo.FindSystemTimeZoneById(zone)));
        var shifts=await (from s in f.Db.WorkdayShifts join r in f.Db.Roles on s.RoleId equals r.RoleId
            where s.BranchId==f.Branch&&s.IsActive&&r.Code==role&&f.Db.Memberships.Any(m=>m.UserId==user&&m.DepartmentId==s.DepartmentId&&m.Kind=="EMPLOYMENT"&&m.ValidTo==null)
            select s).ToArrayAsync(Ct);
        var selected=(from date in new[]{today,today.AddDays(-1)} from shift in shifts
            where ShiftExpiryService.Boundary(date,shift.StartMinute,zone)<=now&&ShiftExpiryService.Boundary(date,shift.EndMinute,zone)>now select(date,shift)).First();
        var day=new WorkdayAssignment{UserId=user,ShiftId=selected.shift.ShiftId,WorkDate=selected.date,Status="WORKING",StartedAt=now,CreatedAt=now,CreatedBy=user};
        f.Db.WorkdayAssignments.Add(await DispatchRegressionFixture.WithFloorDuty(f.Db,day,Ct));await f.Db.SaveChangesAsync(Ct);return day;
    }

    [RoundAAHttpFact]
    public async Task RoundAAHttpLoginRequestIssuePhotoCompletionAndScopedRoomDetail()
    {
        var connection=Environment.GetEnvironmentVariable("HOTELOPS_AA_HTTP_TEST")!;var parsed=new SqlConnectionStringBuilder(connection);
        Assert.Equal("HotelOpsCompactApiTest202612150001",parsed.InitialCatalog);Assert.Equal("KienPC\\SQL2022",parsed.DataSource,ignoreCase:true);Assert.True(parsed.IntegratedSecurity);
        await using var db=new HotelOpsCompactDbContext(new DbContextOptionsBuilder<HotelOpsCompactDbContext>().UseSqlServer(connection).Options);
        Assert.Equal("KienPC\\SQL2022",await db.Database.SqlQueryRaw<string>("SELECT CONVERT(nvarchar(128),SERVERPROPERTY('ServerName')) AS Value").SingleAsync(Ct),ignoreCase:true);
        await SchemaGate.Validate(db,Ct);
        var f=new Fixture(db,null){Branch=await db.Branches.Where(b=>b.IsActive&&db.Warehouses.Any(w=>w.BranchId==b.BranchId)).MinAsync(b=>b.BranchId,Ct)};
        f.Warehouse=await db.Warehouses.Where(w=>w.BranchId==f.Branch&&w.IsActive).Select(w=>w.WarehouseId).SingleAsync(Ct);
        (User User,string Password) hk,keeper,head,supervisor;WorkdayAssignment hkDay;WorkItem work;
        var soap=await db.InventoryItems.SingleAsync(i=>i.Code=="DEMO-ITEM-2",Ct);
        await using(var setup=await db.Database.BeginTransactionAsync(Ct)){
            // AB-D01 supersedes AA's synthetic positive Department Head actor.
            // Retire the fixture role previously activated in AA; preserve historical rows/grants.
            (await db.Roles.SingleAsync(r=>r.Code=="DEPT_MANAGER",Ct)).IsActive=false;
            await db.SaveChangesAsync(Ct);
            hk=await AAHttpUser(f,"HK_STAFF");keeper=await AAHttpUser(f,"STOREKEEPER");head=await AAHttpUser(f,"OPERATION_MANAGER");supervisor=await AAHttpUser(f,"HOUSEKEEPING_SUPERVISOR");
            hkDay=await AAHttpDuty(f,"HK_STAFF");await AAHttpDuty(f,"STOREKEEPER");await AAHttpDuty(f,"HOUSEKEEPING_SUPERVISOR");
            await RoundAAEmptyWarehouse(f);await RoundAAReceiveOpening(f,soap,100);await f.Login("HK_STAFF");
            var templateRoom=await db.Rooms.Where(r=>r.BranchId==f.Branch&&r.IsActive).OrderBy(r=>r.RoomId).FirstAsync(Ct);
            var room=new Room{BranchId=f.Branch,LocationId=templateRoom.LocationId,RoomTypeId=templateRoom.RoomTypeId,
                DepartmentId=templateRoom.DepartmentId,Code="AAH-"+Guid.NewGuid().ToString("N")[..16],OperationalStatus="DIRTY",TurnoverNo=1,IsActive=true,CreatedAt=DateTime.UtcNow};
            db.Rooms.Add(room);await db.SaveChangesAsync(Ct);
            work=new WorkItem{BranchId=f.Branch,RoomId=room.RoomId,TurnoverNo=room.TurnoverNo,Kind="CLEANING",Status="ASSIGNED",
                WorkNo="AAHTTP-"+Guid.NewGuid().ToString("N"),Title="Synthetic HTTP cleaning",CreatedBy=supervisor.User.UserId,CreatedAt=DateTime.UtcNow};
            db.WorkItems.Add(work);await db.SaveChangesAsync(Ct);
            db.WorkAssignments.Add(await DispatchRegressionFixture.WithCleaningProvenance(db,new WorkAssignment{BranchId=f.Branch,WorkId=work.WorkId,
                AssigneeUserId=hk.User.UserId,AssignedBy=supervisor.User.UserId,AssignmentStatus="ACTIVE",AssignedAt=DateTime.UtcNow},Ct));
            room.CurrentCleaningWorkId=work.WorkId;await db.SaveChangesAsync(Ct);await setup.CommitAsync(Ct);
        }
        var root=Path.Combine(Path.GetTempPath(),"hotelops-round-aa","http-auth-"+Guid.NewGuid().ToString("N"));Directory.CreateDirectory(root);
        var portProbe=new TcpListener(IPAddress.Loopback,0);portProbe.Start();var port=((IPEndPoint)portProbe.LocalEndpoint).Port;portProbe.Stop();
        var repository=Path.GetFullPath(Path.Combine(AppContext.BaseDirectory,"../../../../../"));
        var dll=Path.Combine(repository,"src/HotelOps.Api/bin/Debug/net10.0/HotelOps.Api.dll");Assert.True(File.Exists(dll));
        var start=new ProcessStartInfo("dotnet"){UseShellExecute=false,CreateNoWindow=true,WorkingDirectory=root,RedirectStandardOutput=true,RedirectStandardError=true};
        start.ArgumentList.Add(dll);start.ArgumentList.Add("--contentRoot");start.ArgumentList.Add(root);
        var variables=new Dictionary<string,string>{["ConnectionStrings__HotelOpsDb"]=connection,["ASPNETCORE_ENVIRONMENT"]="Development",["ASPNETCORE_URLS"]=$"http://127.0.0.1:{port}",
            ["Compact__WorkerEnabled"]="false",["Compact__CleaningOverdueEnabled"]="false",["Compact__AutoEndShiftsEnabled"]="false",["Compact__EvidenceDirectory"]=Path.Combine(root,"evidence"),
            ["Email__Enabled"]="false",["Email__AllowLiveDelivery"]="false",["Email__DataProtectionKeysPath"]=Path.Combine(root,"keys"),["PasswordResetEmail__Host"]="127.0.0.1",["PasswordResetEmail__Port"]="1",
            ["PasswordResetEmail__Username"]="disabled",["PasswordResetEmail__Password"]="disabled",["PmsIntegration__ApiKey"]=Guid.NewGuid().ToString("N"),["Compact__Bootstrap__Username"]="",["Compact__Bootstrap__Password"]=""};
        foreach(var entry in variables)start.Environment[entry.Key]=entry.Value;
        using var process=Process.Start(start)!;var output=process.StandardOutput.ReadToEndAsync();var errors=process.StandardError.ReadToEndAsync();
        using var client=new HttpClient{BaseAddress=new Uri($"http://127.0.0.1:{port}"),Timeout=TimeSpan.FromSeconds(30)};
        var checks=new List<object>();
        async Task<JsonElement> Send(string method,string path,object? body=null,int expected=200){
            using var request=new HttpRequestMessage(new HttpMethod(method),path);if(body!=null)request.Content=JsonContent.Create(body);
            using var response=await client.SendAsync(request,Ct);var text=await response.Content.ReadAsStringAsync(Ct);
            checks.Add(new{method,path,expected,actual=(int)response.StatusCode});
            Assert.True((int)response.StatusCode==expected,$"{method} {path}: expected {expected}, actual {(int)response.StatusCode}: {text}");
            return string.IsNullOrWhiteSpace(text)?default:JsonDocument.Parse(text).RootElement.Clone();
        }
        async Task Login((User User,string Password) person){
            client.DefaultRequestHeaders.Authorization=null;
            var response=await Send("POST","/api/v2/auth/login",new LoginRequest(person.User.Username,person.Password));
            client.DefaultRequestHeaders.Authorization=new AuthenticationHeaderValue("Bearer",response.GetProperty("accessToken").GetString());
        }
        try{
            var ready=false;
            for(var n=0;n<100;n++){
                Assert.False(process.HasExited,"Isolated HTTP host exited");
                try{using var response=await client.GetAsync("/health",Ct);if(response.IsSuccessStatusCode){ready=true;break;}}catch(HttpRequestException){}
                await Task.Delay(200,Ct);
            }
            Assert.True(ready);
            await Send("GET",$"/api/v2/rooms/{work.RoomId}/operational-detail",expected:401);
            await Login(hk);var options=await Send("GET",$"/api/v2/requests/refill-options?branchId={f.Branch}");
            Assert.Equal(24,options.GetProperty("items").GetArrayLength());
            var requestInput=new PersonalMaterialRequest(f.Branch,f.Warehouse,[new(soap.ItemId,10)],"Actual HTTP materials",Guid.NewGuid(),false);
            var requestResult=await Send("POST","/api/v2/requests/materials",requestInput);var mr=requestResult.GetProperty("documentId").GetInt64();
            Assert.Equal(mr,(await Send("POST","/api/v2/requests/materials",requestInput)).GetProperty("documentId").GetInt64());
            Assert.Equal(100,await db.StockMovements.Where(m=>m.WarehouseId==f.Warehouse&&m.ItemId==soap.ItemId).SumAsync(m=>m.SignedBaseQty,Ct));
            await Login(keeper);
            async Task<string> DocumentVersion()=>Convert.ToBase64String(await db.InventoryDocuments.AsNoTracking().Where(d=>d.DocumentId==mr).Select(d=>d.RowVersion).SingleAsync(Ct));
            await Send("POST",$"/api/v2/documents/{mr}/actions/approve",new ActionRequest(await DocumentVersion(),Guid.NewGuid()));
            await Send("POST",$"/api/v2/documents/{mr}/actions/confirm-issue",new ActionRequest(await DocumentVersion(),Guid.NewGuid()));
            Assert.Equal(90,await db.StockMovements.Where(m=>m.WarehouseId==f.Warehouse&&m.ItemId==soap.ItemId).SumAsync(m=>m.SignedBaseQty,Ct));
            await Login(hk);
            async Task<string> WorkVersion()=>Convert.ToBase64String(await db.WorkItems.AsNoTracking().Where(w=>w.WorkId==work.WorkId).Select(w=>w.RowVersion).SingleAsync(Ct));
            await Send("POST",$"/api/v2/work/{work.WorkId}/actions/accept",new ActionRequest(await WorkVersion(),Guid.NewGuid()));
            await Send("POST",$"/api/v2/work/{work.WorkId}/actions/start",new ActionRequest(await WorkVersion(),Guid.NewGuid()));
            await Login(keeper);
            await Send("GET",$"/api/v2/work/{work.WorkId}/material-checklist",expected:403);
            await Send("POST",$"/api/v2/work/{work.WorkId}/actions/complete",new ActionRequest(await WorkVersion(),Guid.NewGuid()),expected:403);
            await Login(hk);
            var preview=(await Send("GET",$"/api/v2/work/{work.WorkId}/material-checklist")).Deserialize<CleaningMaterialPreview>(new JsonSerializerOptions(JsonSerializerDefaults.Web))!;
            var report=new CleaningMaterialSubmission(preview.Version,preview.Lines.Select(l=>new CleaningMaterialAnswer(l.ItemId,l.ItemId==soap.ItemId?2:0,true,null)).ToArray());
            await Send("POST",$"/api/v2/work/{work.WorkId}/actions/complete",new ActionRequest(await WorkVersion(),Guid.NewGuid(),MaterialReport:report),expected:400);
            using var form=new MultipartFormDataContent();form.Add(new StringContent(f.Branch.ToString()),"branchId");form.Add(new StringContent(work.WorkId.ToString()),"workId");
            var bytes=Convert.FromBase64String("iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAAQSURBVChTY/jPwPCfYRQAAAobAf8DJmCxAAAAAElFTkSuQmCC");
            var file=new ByteArrayContent(bytes);file.Headers.ContentType=new MediaTypeHeaderValue("image/png");form.Add(file,"file","synthetic.png");
            using var upload=await client.PostAsync("/api/v2/evidence",form,Ct);Assert.Equal(HttpStatusCode.OK,upload.StatusCode);
            var photo=JsonDocument.Parse(await upload.Content.ReadAsStringAsync(Ct)).RootElement.GetProperty("fields").GetProperty("attachmentId").GetInt64();
            var complete=new ActionRequest(await WorkVersion(),Guid.NewGuid(),AttachmentIds:[photo],MaterialReport:report);
            await Send("POST",$"/api/v2/work/{work.WorkId}/actions/complete",complete);
            await Send("POST",$"/api/v2/work/{work.WorkId}/actions/complete",complete);
            Assert.Equal(2,await db.StaffSupplyLedgers.Where(l=>l.WorkId==work.WorkId&&l.Kind=="USE").SumAsync(l=>l.Quantity,Ct));
            await Login(supervisor);await Send("GET",$"/api/v2/rooms/{work.RoomId}/operational-detail",expected:403);
            var inspectionDetail=await Send("GET",$"/api/v2/work/{work.WorkId}");
            Assert.Contains("materialSubmission",inspectionDetail.GetRawText());
            var completedState=await AAState(db);
            await Send("POST",$"/api/v2/work/{work.WorkId}/actions/complete",complete with{OperationKey=Guid.NewGuid()},expected:403);
            Assert.Equal(completedState,await AAState(db));
            await Send("POST",$"/api/v2/work/{work.WorkId}/inspection-result",new PaperInspectionRequest(await WorkVersion(),Guid.NewGuid(),"PASS","HTTP independent inspection"));
            var otherRoom=await db.Rooms.AsNoTracking().FirstAsync(r=>r.BranchId!=f.Branch&&r.IsActive,Ct);
            var unrelated=new WorkItem{BranchId=otherRoom.BranchId,RoomId=otherRoom.RoomId,TurnoverNo=otherRoom.TurnoverNo,
                Kind="CLEANING",Status="PENDING_ASSIGNMENT",WorkNo="AB-FOREIGN-"+Guid.NewGuid().ToString("N"),
                Title="Synthetic foreign inspection scope",CreatedBy=supervisor.User.UserId,CreatedAt=DateTime.UtcNow};
            db.WorkItems.Add(unrelated);await db.SaveChangesAsync(Ct);
            await Send("GET",$"/api/v2/work/{unrelated.WorkId}",expected:403);
            var supervisorRole=await db.UserRoles.SingleAsync(r=>r.UserId==supervisor.User.UserId&&r.RevokedAt==null,Ct);
            supervisorRole.ExpiresAt=DateTime.UtcNow.AddSeconds(-1);await db.SaveChangesAsync(Ct);
            await Send("GET",$"/api/v2/work/{work.WorkId}",expected:403);
            await Login(head);Assert.False(await db.WorkAssignments.AnyAsync(a=>a.AssigneeUserId==head.User.UserId,Ct));
            await Send("GET",$"/api/v2/rooms/{work.RoomId}/operational-detail");
            var foreign=await db.Rooms.Where(r=>r.BranchId!=f.Branch&&r.IsActive).Select(r=>r.RoomId).FirstAsync(Ct);
            await Send("GET",$"/api/v2/rooms/{foreign}/operational-detail",expected:403);
            await Send("GET",$"/api/v2/assets?branchId={f.Branch}");
            await Login(hk);var end=new ActionRequest(Convert.ToBase64String(await db.WorkdayAssignments.AsNoTracking().Where(d=>d.AssignmentId==hkDay.AssignmentId).Select(d=>d.RowVersion).SingleAsync(Ct)),Guid.NewGuid());
            await Send("POST",$"/api/v2/workday/assignments/{hkDay.AssignmentId}/end",end);
            await Send("POST",$"/api/v2/workday/assignments/{hkDay.AssignmentId}/end",end);
            Assert.Equal(98,await db.StockMovements.Where(m=>m.WarehouseId==f.Warehouse&&m.ItemId==soap.ItemId).SumAsync(m=>m.SignedBaseQty,Ct));
            // Isolated PMS protocol client; no external Booking Simulator is contacted.
            client.DefaultRequestHeaders.Authorization=null;
            await Send("GET","/api/v2/pms/rooms",expected:401);
            client.DefaultRequestHeaders.Add("X-Pms-Api-Key",variables["PmsIntegration__ApiKey"]);
            var pmsRooms=await Send("GET","/api/v2/pms/rooms");
            Assert.Contains(pmsRooms.EnumerateArray(),r=>r.GetProperty("roomId").GetInt64()==work.RoomId);
            await Send("GET",$"/api/v2/rooms/{work.RoomId}/operational-detail",expected:401);
            var originalTurnover=await db.Rooms.AsNoTracking().Where(r=>r.RoomId==work.RoomId).Select(r=>r.TurnoverNo).SingleAsync(Ct);
            var inventory=await AssetInventorySnapshot(f);
            foreach(var action in new[]{"reserve","cancel-reservation","reserve","check-in","check-out"}){
                var rv=Convert.ToBase64String(await db.Rooms.AsNoTracking().Where(r=>r.RoomId==work.RoomId).Select(r=>r.RowVersion).SingleAsync(Ct));
                await Send("POST",$"/api/v2/pms/rooms/{work.RoomId}/actions/{action}",new RoomActionRequest(rv,Guid.NewGuid(),"Synthetic isolated PMS protocol"));
            }
            var departed=await db.Rooms.AsNoTracking().SingleAsync(r=>r.RoomId==work.RoomId,Ct);
            Assert.Equal("DIRTY",departed.OperationalStatus);Assert.Equal(originalTurnover+1,departed.TurnoverNo);
            Assert.Equal(inventory,await AssetInventorySnapshot(f));
            Assert.Equal(5,await db.AuditLogs.CountAsync(a=>a.EntityType=="Room"&&a.EntityKey==work.RoomId.ToString()&&a.ActorUserId==null,Ct));
            client.DefaultRequestHeaders.Remove("X-Pms-Api-Key");
            Console.WriteLine($"HTTP_AUTHENTICATED_CHECKS={checks.Count}; evidence={root}");
        }finally{
            if(!process.HasExited){process.Kill(entireProcessTree:true);await process.WaitForExitAsync(Ct);}
            await File.WriteAllTextAsync(Path.Combine(root,"api.log"),await output,Ct);await File.WriteAllTextAsync(Path.Combine(root,"api-error.log"),await errors,Ct);
            await File.WriteAllTextAsync(Path.Combine(root,"checks.json"),JsonSerializer.Serialize(checks,new JsonSerializerOptions{WriteIndented=true}),Ct);
        }
    }
}
