import Work from "./work";
import HousekeepingHistory from "./housekeeping-history";
import AssignedIssues from "./assigned-issues";
export default function CleaningPersonal({
  historyPage = false,
}: {
  historyPage?: boolean;
}) {
  const params = new URLSearchParams(location.hash.split("?")[1]);
  const history = historyPage || params.get("section") === "history";
  const completing = !history && params.get("action") === "complete";
  return (
    <>
      {!completing && (
        <nav
          className="tabs housekeeping-tabs"
          aria-label="Công việc dọn phòng"
        >
          <a
            className="button-link"
            aria-current={!history ? "page" : undefined}
            href="#cleaning"
          >
            Công việc hiện tại
          </a>
          <a
            className="button-link"
            aria-current={history ? "page" : undefined}
            href="#cleaning?section=history"
          >
            Lịch sử vệ sinh
          </a>
        </nav>
      )}
      {history ? (
        <HousekeepingHistory personal />
      ) : (
        <>
        {!completing && <AssignedIssues />}
        <Work
          personal
          cleaningCurrent
          hideKindTabs
          allowedKinds={["CLEANING", "REWORK"]}
          title="Công việc dọn phòng"
        />
        </>
      )}
    </>
  );
}
