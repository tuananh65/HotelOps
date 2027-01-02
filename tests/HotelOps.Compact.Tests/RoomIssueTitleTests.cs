using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Services;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed class RoomIssueTitleTests
{
    [Fact]
    public void DescriptionAndRoomIdentifyTheIssue()
    {
        Assert.Equal("Rèm không kéo được · Phòng 102",
            WorkService.GeneralIssueTitle("  Rèm\n không kéo được  ", "102"));
    }

    [Fact]
    public void OnlyBrokenAssetsAndRoomSparesShareATicket()
    {
        RoomIssueBatchLine[] lines = [new(null, 1), new(5, null, 2), new(null, 2), new(7, null, 1, true), new(6, null), new(8, null, 3, true)];
        long?[][] Ids(bool broken) => WorkService.GroupIssueLines(lines, broken)
            .Select(group => group.Select(line => line.AssetId ?? line.ItemId).ToArray()).ToArray();
        Assert.Equal<long?[]>([[1, 2], [5], [7, 8], [6]], Ids(broken: true));
        // Each missing asset is verified and purchased on its own.
        Assert.Equal<long?[]>([[1], [5], [2], [7, 8], [6]], Ids(broken: false));
    }

    [Fact]
    public void LongDescriptionPreservesRoomAndCompleteUnicodeCharacters()
    {
        const string suffix = "… · Phòng 103";
        var prefix = new string('A', 250 - suffix.Length - 1);
        Assert.Equal(prefix + suffix, WorkService.GeneralIssueTitle(prefix + "💡 hỏng", "103"));
    }
}
