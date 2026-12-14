using System.Reflection;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Services;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed class PersonalKitPolicyTests
{
    private static T Call<T>(string method,params object[] args)=>(T)typeof(RequestWorkflowService)
        .GetMethod(method,BindingFlags.Static|BindingFlags.NonPublic)!.Invoke(null,args)!;

    [Theory]
    [InlineData(4,0,0,4)] [InlineData(4,2,1,1)] [InlineData(4,4,0,0)] [InlineData(4,2,7,0)]
    public void TargetIsReducedByUsableHoldingsAndPipelineWithoutNegativeDemand(int target,int held,int pipeline,int expected)
        =>Assert.Equal(expected,Call<decimal>("KitShortage",(decimal)target,(decimal)held,(decimal)pipeline));

    [Theory]
    [InlineData("PENDING_APPROVAL",false,6,0,0,6)]
    [InlineData("APPROVED",false,6,4,0,4)]
    [InlineData("PARTIALLY_ISSUED",false,6,4,3,1)]
    [InlineData("FULLY_ISSUED",false,6,4,4,0)]
    [InlineData("REJECTED",false,6,4,0,0)]
    [InlineData("CANCELLED",false,6,4,0,0)]
    [InlineData("EXPIRED",false,6,4,0,0)]
    [InlineData("APPROVED",true,6,4,0,0)]
    public void RequestedAndApprovedQuantitiesAreNotAddedTogether(string status,bool closed,int requested,int approved,int issued,int expected)
        =>Assert.Equal(expected,Call<decimal>("UnissuedDemand",status,closed,(decimal)requested,(decimal)approved,(decimal)issued));

    [Fact]
    public void MultipleWarehousesRequireAnAuthoritativeConfiguration()
    {
        Assert.Equal(7,Call<long>("ResolvePersonalWarehouse",new long[]{7},Array.Empty<long>()));
        Assert.Equal(8,Call<long>("ResolvePersonalWarehouse",new long[]{7,8},new long[]{8}));
        foreach(var configured in new[]{Array.Empty<long>(),new long[]{7,8},new long[]{9}}){
            var e=Assert.Throws<TargetInvocationException>(()=>Call<long>("ResolvePersonalWarehouse",new long[]{7,8},configured));
            Assert.Equal("PERSONAL_WAREHOUSE_AMBIGUOUS",Assert.IsType<ApiException>(e.InnerException).Code);
        }
    }

    [Theory]
    [InlineData("CL-MOP","CLEANING","REUSABLE",true)]
    [InlineData("CL-CLOTH","CLEANING","REUSABLE",true)]
    [InlineData("DEMO-ITEM-5","CLEANING","CONSUMABLE",true)]
    [InlineData("DEMO-ITEM-5","CLEANING","REUSABLE",false)]
    [InlineData("OTHER","CLEANING","ASSET",false)]
    [InlineData("MT-AA","MAINTENANCE","CONSUMABLE",false)]
    [InlineData("RM-SLIPPER","ROOM_SPARE","CONSUMABLE",true)]
    [InlineData("LIN-SHEET","LINEN","REUSABLE",false)]
    [InlineData("TEST-DURABLE-KETTLE","ROOM_SPARE","REUSABLE",false)]
    public void CatalogNavigationDoesNotGrantPersonalCustody(string code,string category,string lifecycle,bool allowed)
    {
        var item=new PersonalMaterialOption(1,"Không suy từ tên",2,"Đơn vị",3,"Kho",lifecycle,code,"UOM",4,category,"Nhóm");
        Assert.Equal(allowed,Call<bool>("PersonalEligible",item));
    }

    [Theory]
    [InlineData("LIN-SHEET","LINEN","REUSABLE","LINEN")]
    [InlineData("LIN-SHEET","LINEN","CONSUMABLE",null)]
    [InlineData("TEST-DURABLE-KETTLE","ROOM_SPARE","REUSABLE","ROOM")]
    [InlineData("RM-SLIPPER","ROOM_SPARE","CONSUMABLE","PERSONAL")]
    [InlineData("MT-REMOTE","MAINTENANCE","REUSABLE",null)]
    [InlineData("MT-AA","MAINTENANCE","CONSUMABLE",null)]
    public void ActualLifecycleSeparatesCoordinationFromPersonalCustody(string code,string category,string lifecycle,string? expected)
    {
        var item=new PersonalMaterialOption(1,"Display name",2,"Unit",3,"Warehouse",lifecycle,code,"UOM",4,category,"Category");
        Assert.Equal(expected,Call<string?>("MaterialPurpose",item));
    }
}
