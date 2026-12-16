using System.Reflection;
using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Services;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed class LinenIntegrationPolicyTests
{
    private static readonly MethodInfo Validate=typeof(WorkService).GetMethod("ValidateMaterialAnswer",BindingFlags.Static|BindingFlags.NonPublic)!;
    private static void Check(decimal placed,decimal dirty,decimal damaged,string? action,decimal room=4,decimal recoverable=4,string? reason=null)
        =>Validate.Invoke(null,[new CleaningMaterialRow(1,"LIN-SHEET","Ga","Cái","LINEN",null,10,0,room,recoverable),new CleaningMaterialAnswer(1,placed,true,reason,dirty,damaged,action)]);

    [Fact]
    public void RoundYPayloadReplayAcceptsMissingNewOptionalFieldsButNotChangedContent()
    {
        var key=Guid.NewGuid();
        var request=new PersonalMaterialRequest(1,2,[new(3,4)],"Need linen",key,false);
        var old=JsonSerializer.Serialize(new{request.BranchId,request.WarehouseId,request.Items,request.Reason,request.OperationKey,request.Initial,request.KitVersion,request.RoomWorkId,request.LinenRecipientId});
        var match=typeof(RequestWorkflowService).GetMethod("PersonalMaterialPayloadMatches",BindingFlags.Static|BindingFlags.NonPublic)!;
        Assert.True((bool)match.Invoke(null,[old,request])!);
        Assert.False((bool)match.Invoke(null,[old,request with{LinenRequestTypeId=10}])!);
        var report=new CleaningMaterialSubmission("v1",[new(1,0,true,null)]);
        var snapshot=JsonSerializer.Serialize(new{attachmentIds=new long[]{1},materialSubmission=new{report.Version,Lines=new[]{new{ItemId=1,Actual=0,Checked=true,Reason=(string?)null}}}});
        var matches=typeof(WorkService).GetMethod("CleaningMaterialReportMatches",BindingFlags.Static|BindingFlags.NonPublic)!;
        Assert.True((bool)matches.Invoke(null,[snapshot,new long[]{1},report])!);
    }

    [Theory]
    [InlineData(0,0,0,null,0)]
    [InlineData(2,0,0,"FIRST",0)]
    [InlineData(2,1,1,"REPLACE",4)]
    [InlineData(1,1,0,"REPLACE",4)]
    [InlineData(0,2,1,"RECOVER",4)]
    public void ExplicitFirstPartialReplacementAndRecoveryAreAccepted(int placed,int dirty,int damaged,string? action,int room)
        =>Check(placed,dirty,damaged,action,room);

    [Theory]
    [InlineData(1,0,0,null,0,0)]
    [InlineData(1,0,0,"FIRST",1,1)]
    [InlineData(1,1,0,"REPLACE",0,0)]
    [InlineData(1,0,0,"REPLACE",4,4)]
    [InlineData(1,2,0,"REPLACE",4,1)]
    [InlineData(1,-1,0,"REPLACE",4,4)]
    [InlineData(1,0,0,"LEGACY",0,0)]
    public void MissingContextNonexistentRoomStockReservationsAndLegacyAreRejected(int placed,int dirty,int damaged,string? action,int room,int recoverable)
        =>Assert.Throws<TargetInvocationException>(()=>Check(placed,dirty,damaged,action,room,recoverable));

    [Fact]
    public void OversizedRecoveryReturnsValidationErrorBeforeDecimalAddition()
    {
        var error=Assert.Throws<TargetInvocationException>(()=>Check(0,decimal.MaxValue,decimal.MaxValue,"RECOVER"));
        var validation=Assert.IsType<ApiException>(error.InnerException);
        Assert.Equal(400,validation.Status);
        Assert.Equal("LINEN_RECOVERY_INVALID",validation.Code);
    }

    [Fact]
    public void AdditionalPlacementOrUnequalReplacementRequiresExplicitReason()
    {
        Assert.Throws<TargetInvocationException>(()=>Check(2,1,0,"REPLACE"));
        Assert.Throws<TargetInvocationException>(()=>Check(1,0,0,"ADD"));
        Check(2,1,0,"REPLACE",reason:"Bổ sung thêm một ga thực tế");
        Check(1,0,0,"ADD",reason:"Thêm ga theo nhu cầu thực tế");
    }

    [Fact]
    public void ConsumablesCannotCarryRecoveryOrLinenAction()
    {
        var row=new CleaningMaterialRow(1,"DEMO-ITEM-2","Dầu gội","Chai","CONSUMABLE",null,5,0);
        Assert.Throws<TargetInvocationException>(()=>Validate.Invoke(null,[row,new CleaningMaterialAnswer(1,1,true,null,1,0,"REPLACE")]));
    }

    [Theory]
    [InlineData(null,true,false)]
    [InlineData("{}",true,false)]
    [InlineData("{\"LinenSupply\":true}",true,true)]
    [InlineData("{\"LinenSupply\":true}",false,false)]
    public void OnlyExplicitActiveLinenConfigurationIsEligible(string? settings,bool active,bool expected)
    {
        var method=typeof(WorkService).GetMethod("IsLinenRequestType",BindingFlags.Static|BindingFlags.NonPublic)!;
        var row=new ReferenceValue{Name="Đồ vải — tên không cấp capability",Code="IR_TYPE_7_example",Kind="WORK_CATEGORY",IsActive=active,SettingsJson=settings};
        Assert.Equal(expected,method.Invoke(null,[row]));
    }

    [Fact]
    public void ReplayDistinguishesChangedRecoveryFromSamePlacement()
    {
        var method=typeof(WorkService).GetMethod("CleaningMaterialReportMatches",BindingFlags.Static|BindingFlags.NonPublic)!;
        var report=new CleaningMaterialSubmission("v1",[new(1,2,true,null,2,0,"REPLACE")]);
        var snapshot=JsonSerializer.Serialize(new{attachmentIds=new long[]{1},materialSubmission=report});
        Assert.True((bool)method.Invoke(null,[snapshot,new long[]{1},report])!);
        Assert.False((bool)method.Invoke(null,[snapshot,new long[]{1},report with{Lines=[new(1,2,true,null,1,1,"REPLACE")]}])!);
    }

    [Theory]
    [InlineData(2,false)]
    [InlineData(3,true)]
    public void HistoricalReportDoesNotInventZeroRecovery(int version,bool recorded)
    {
        var method=typeof(RoomService).GetMethod("ReadRoomMaterials",BindingFlags.Static|BindingFlags.NonPublic)!;
        var snapshot=JsonSerializer.Serialize(new{reportVersion=version,materials=new{
            preview=new CleaningMaterialPreview(1,2,3,4,"v1",[new(1,"LIN-SHEET","Ga","Cái","LINEN",null,5,0)],DateTime.UnixEpoch,5),
            answers=new[]{new CleaningMaterialAnswer(1,1,true,null,0,0,"FIRST")}}});
        var result=JsonSerializer.SerializeToElement(method.Invoke(null,[snapshot]));
        Assert.Equal(recorded?JsonValueKind.Number:JsonValueKind.Null,result.GetProperty("lines")[0].GetProperty("RecoveredDirty").ValueKind);
    }
}
