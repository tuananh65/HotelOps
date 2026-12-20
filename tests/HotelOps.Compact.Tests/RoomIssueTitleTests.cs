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
    public void LongDescriptionPreservesRoomAndCompleteUnicodeCharacters()
    {
        const string suffix = "… · Phòng 103";
        var prefix = new string('A', 250 - suffix.Length - 1);
        Assert.Equal(prefix + suffix, WorkService.GeneralIssueTitle(prefix + "💡 hỏng", "103"));
    }
}
