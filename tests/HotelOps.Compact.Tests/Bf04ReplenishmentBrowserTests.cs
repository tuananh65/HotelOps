using System.Diagnostics;
using System.Net;
using System.Net.Sockets;
using System.Text.Json;
using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Entities;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed partial class V3IntegrationTests
{
    [RoundAAHttpFact]
    public async Task Bf04RealBrowserAndHttpSupplierDeliveryLifecycle()
    {
        var connection=Environment.GetEnvironmentVariable("HOTELOPS_AA_HTTP_TEST")!;
        Assert.Equal("HotelOpsCompactApiTest202612150001",IsolatedFixtureTarget.ValidateConfiguration(connection,"C").InitialCatalog);
        await using var db=new HotelOpsCompactDbContext(new DbContextOptionsBuilder<HotelOpsCompactDbContext>().UseSqlServer(connection).Options);
        await IsolatedFixtureTarget.Verify(db,"C",Ct);
        var f=new Fixture(db,null){Branch=await db.Branches.Where(b=>b.IsActive&&db.Warehouses.Any(w=>w.BranchId==b.BranchId)).MinAsync(b=>b.BranchId,Ct)};
        f.Warehouse=await db.Warehouses.Where(w=>w.BranchId==f.Branch&&w.IsActive).Select(w=>w.WarehouseId).SingleAsync(Ct);
        var root=Path.Combine(Path.GetTempPath(),"hotelops-round-ac","browser-"+Guid.NewGuid().ToString("N"));Directory.CreateDirectory(root);
        var repository=Path.GetFullPath(Path.Combine(AppContext.BaseDirectory,"../../../../../"));
        var people=new Dictionary<string,object>();
        await using(var setup=await db.Database.BeginTransactionAsync(Ct)){
            foreach(var role in new[]{"HK_STAFF","STOREKEEPER","OPERATION_MANAGER"}){
                var person=await AAHttpUser(f,role);people[role]=new{person.User.UserId,person.User.Username,person.Password};
                if(role!="OPERATION_MANAGER")await AAHttpDuty(f,role);
            }
            await setup.CommitAsync(Ct);
        }
        var item=await db.InventoryItems.SingleAsync(i=>i.Code=="DEMO-ITEM-5",Ct);
        var before=await db.StockMovements.Where(m=>m.WarehouseId==f.Warehouse&&m.ItemId==item.ItemId).SumAsync(m=>m.SignedBaseQty,Ct);
        var assetsBefore=await db.Assets.CountAsync(Ct);
        var probe=new TcpListener(IPAddress.Loopback,0);probe.Start();var port=((IPEndPoint)probe.LocalEndpoint).Port;probe.Stop();
        var url=$"http://127.0.0.1:{port}";
        var start=new ProcessStartInfo("dotnet"){UseShellExecute=false,CreateNoWindow=true,WorkingDirectory=root,RedirectStandardOutput=true,RedirectStandardError=true};
        foreach(var arg in new[]{Path.Combine(repository,"src/HotelOps.Api/bin/Debug/net10.0/HotelOps.Api.dll"),"--contentRoot",root,"--webroot",Path.Combine(repository,"frontend/dist")})start.ArgumentList.Add(arg);
        foreach(var pair in new Dictionary<string,string>{["ConnectionStrings__HotelOpsDb"]=connection,["ASPNETCORE_ENVIRONMENT"]="Development",["ASPNETCORE_URLS"]=url,
            ["Compact__WorkerEnabled"]="false",["Compact__CleaningOverdueEnabled"]="false",["Compact__AutoEndShiftsEnabled"]="false",["Compact__EvidenceDirectory"]=Path.Combine(root,"evidence"),
            ["Email__Enabled"]="false",["Email__AllowLiveDelivery"]="false",["Email__DataProtectionKeysPath"]=Path.Combine(root,"keys"),["PasswordResetEmail__Host"]="127.0.0.1",["PasswordResetEmail__Port"]="1",
            ["PasswordResetEmail__Username"]="disabled",["PasswordResetEmail__Password"]="disabled",["PmsIntegration__ApiKey"]=Guid.NewGuid().ToString("N"),["Compact__Bootstrap__Username"]="",["Compact__Bootstrap__Password"]=""})start.Environment[pair.Key]=pair.Value;
        var settings=Path.Combine(root,"synthetic-session.json");
        await File.WriteAllTextAsync(settings,JsonSerializer.Serialize(new{url,root,people,branch=f.Branch,warehouse=f.Warehouse,itemId=item.ItemId,itemName=item.Name},new JsonSerializerOptions(JsonSerializerDefaults.Web)),Ct);
        using var host=Process.Start(start)!;var stdout=host.StandardOutput.ReadToEndAsync();var stderr=host.StandardError.ReadToEndAsync();
        try{
            using var client=new HttpClient();var ready=false;
            for(var i=0;i<100;i++){Assert.False(host.HasExited);try{if((await client.GetAsync(url+"/health",Ct)).IsSuccessStatusCode){ready=true;break;}}catch(HttpRequestException){}await Task.Delay(200,Ct);}
            Assert.True(ready);
            var node=new ProcessStartInfo("node"){UseShellExecute=false,CreateNoWindow=true,WorkingDirectory=Path.Combine(repository,"frontend"),RedirectStandardOutput=true,RedirectStandardError=true,
                StandardOutputEncoding=System.Text.Encoding.UTF8,StandardErrorEncoding=System.Text.Encoding.UTF8};
            node.ArgumentList.Add("tests/round-ac-browser.mjs");node.ArgumentList.Add(settings);
            using var browser=Process.Start(node)!;var browserOut=browser.StandardOutput.ReadToEndAsync();var browserError=browser.StandardError.ReadToEndAsync();
            using var timeout=new CancellationTokenSource(TimeSpan.FromMinutes(8));
            try{await browser.WaitForExitAsync(timeout.Token);}finally{if(!browser.HasExited)browser.Kill(true);}
            await File.WriteAllTextAsync(Path.Combine(root,"browser.log"),await browserOut+"\n"+await browserError,Ct);
            Assert.True(browser.ExitCode==0,$"Browser exited {browser.ExitCode}; evidence {root}");
            using var results=JsonDocument.Parse(await File.ReadAllTextAsync(Path.Combine(root,"results.json"),Ct));
            var workId=results.RootElement.GetProperty("requestId").GetInt64();
            var flow=await db.RequestWorkflows.SingleAsync(r=>r.WorkId==workId,Ct);Assert.Equal("FULFILLED",flow.Status);
            Assert.Equal(before+10,await db.StockMovements.Where(m=>m.WarehouseId==f.Warehouse&&m.ItemId==item.ItemId).SumAsync(m=>m.SignedBaseQty,Ct));
            Assert.Equal(3,await db.InventoryDocuments.CountAsync(d=>d.SourceDocumentId==flow.DocumentId&&d.Kind=="RECEIPT"&&d.Status=="POSTED",Ct));
            Assert.Equal(4,await db.DocumentEvents.CountAsync(e=>e.DocumentId==flow.DocumentId&&e.EventType=="BF04_DELIVERY",Ct));
            Assert.Equal(assetsBefore,await db.Assets.CountAsync(Ct));
            Console.WriteLine("REAL_BROWSER_EVIDENCE="+root);
        }finally{
            if(!host.HasExited){host.Kill(true);await host.WaitForExitAsync(Ct);}
            await File.WriteAllTextAsync(Path.Combine(root,"api.log"),await stdout,Ct);await File.WriteAllTextAsync(Path.Combine(root,"api-error.log"),await stderr,Ct);
            File.Delete(settings); // Only this run's local synthetic credentials; evidence is retained.
        }
    }
}
