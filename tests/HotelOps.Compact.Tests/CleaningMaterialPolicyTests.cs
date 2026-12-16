using System.Reflection;
using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Services;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed class CleaningMaterialPolicyTests
{
    private static readonly MethodInfo Validate=typeof(WorkService).GetMethod("ValidateMaterialAnswer",BindingFlags.NonPublic|BindingFlags.Static)!;
    private static readonly MethodInfo Replay=typeof(WorkService).GetMethod("CleaningMaterialReportMatches",BindingFlags.NonPublic|BindingFlags.Static)!;
    private static readonly MethodInfo Read=typeof(RoomService).GetMethod("ReadRoomMaterials",BindingFlags.NonPublic|BindingFlags.Static)!;
    private static CleaningMaterialRow Row(decimal available=5,decimal recorded=0)=>new(1,"TEST","Vật tư","Cái","CONSUMABLE",null,available,recorded);

    [Fact]
    public void InitialKitPreservesNineTargetsAndAddsOnlyFiveLinenCombos()
    {
        var kit=((string Code,string Lifecycle,string Unit,decimal Target,string Section)[])typeof(RequestWorkflowService)
            .GetField("WorkingKit",BindingFlags.Static|BindingFlags.NonPublic)!.GetValue(null)!;
        var expected=new Dictionary<string,decimal>{["CL-MOP"]=1,["CL-CLOTH"]=3,["DEMO-ITEM-5"]=4,
            ["DEMO-ITEM-2"]=10,["P0-FILL-BODYWASH"]=10,["P0-FILL-TOOTHBRUSH"]=10,
            ["P0-FILL-TOOTHPASTE"]=10,["DEMO-ITEM-4"]=10,["P0-FILL-TOILETPAPER"]=5,
            ["LIN-SHEET"]=5,["LIN-PILLOWCASE"]=10,["DEMO-ITEM-3"]=10};
        Assert.Equal(expected.Count,kit.Length);
        foreach(var item in kit)Assert.Equal(expected[item.Code],item.Target);
        var linen=kit.Where(i=>i.Section=="LINEN").ToArray();
        Assert.Equal(3,linen.Length);
        Assert.All(linen,i=>{Assert.Equal("REUSABLE",i.Lifecycle);Assert.Equal("P0-EACH",i.Unit);});
    }

    [Theory]
    [InlineData(0)]
    [InlineData(1)]
    [InlineData(5)]
    public void CheckedActualUsesNoInventedReferenceOrRequiredReason(decimal quantity)=>Validate.Invoke(null,[Row(),new CleaningMaterialAnswer(1,quantity,true,null)]);

    [Theory]
    [InlineData(-1,true)]
    [InlineData(0.5,true)]
    [InlineData(6,true)]
    [InlineData(0,false)]
    public void InvalidOrUncheckedAnswerCannotCommit(decimal quantity,bool check)=>Assert.Throws<TargetInvocationException>(()=>Validate.Invoke(null,[Row(),new CleaningMaterialAnswer(1,quantity,check,null)]));

    [Fact]
    public void PriorManualUseIsNotSubtractedOrReattributed()
    {
        Validate.Invoke(null,[Row(recorded:2),new CleaningMaterialAnswer(1,0,true,null)]);
        Assert.Throws<TargetInvocationException>(()=>Validate.Invoke(null,[Row(recorded:2),new CleaningMaterialAnswer(1,2,true,null)]));
    }

    [Fact]
    public void RetryRequiresBothPhotoSetAndExactMaterialSubmission()
    {
        var report=new CleaningMaterialSubmission("v1",[new(1,0,true,null)]);
        var snapshot=JsonSerializer.Serialize(new{attachmentIds=new[]{10,20},materialSubmission=report});
        Assert.True((bool)Replay.Invoke(null,[snapshot,new long[]{20,10},report])!);
        Assert.False((bool)Replay.Invoke(null,[snapshot,new long[]{10,20},report with{Lines=[new(1,1,true,null)]}])!);
        Assert.False((bool)Replay.Invoke(null,[snapshot,new long[]{10},report])!);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("not-json")]
    [InlineData("{\"attachmentIds\":[1]}")]
    public void LegacyOrInvalidSnapshotsDoNotFabricateMaterialRows(string? snapshot)=>Assert.Null(Read.Invoke(null,[snapshot]));

    [Fact]
    public void RoomProjectionReturnsOnlyApprovedMaterialFields()
    {
        var preview=new CleaningMaterialPreview(1,2,3,4,"version",[Row()],new DateTime(2026,12,15),5);
        var snapshot=JsonSerializer.Serialize(new{secret="do-not-expose",materials=new{preview,answers=new[]{new CleaningMaterialAnswer(1,0,true,null)},secret="private"}});
        var result=JsonSerializer.Serialize(Read.Invoke(null,[snapshot]));
        Assert.Contains("Actual",result);Assert.DoesNotContain("secret",result);Assert.DoesNotContain("do-not-expose",result);
    }
}
