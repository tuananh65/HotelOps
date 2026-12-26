import type { FloorPair } from "./cleaning-dispatch";

export type FloorAssignment = {
  userId: number;
  workDate: string;
  firstFloorLocationId: number;
  secondFloorLocationId: number | null;
};

export type EmployeeSchedule = {
  userId: number;
  skippedDates?: string[] | null;
  floorPairs?: FloorPair[] | null;
};

export function floorAssignments(
  users: number[],
  dates: string[],
  selections: Record<number, string>,
  pairs: FloorPair[],
  schedules: EmployeeSchedule[] = [],
): FloorAssignment[] | null {
  const result: FloorAssignment[] = [];
  const assignedPairs = new Set<string>();
  for (const userId of users) {
    const schedule = schedules.find((user) => user.userId === userId);
    const options = schedule?.floorPairs ?? pairs;
    const pair = options.find((p) => p.key === selections[userId]);
    if (!pair) return null;
    for (const workDate of dates) {
      if (schedule?.skippedDates?.includes(workDate)) continue;
      const booking = `${workDate}:${pair.key}`;
      if (assignedPairs.has(booking)) return null;
      assignedPairs.add(booking);
      result.push({
        userId,
        workDate,
        firstFloorLocationId: pair.firstFloorLocationId,
        secondFloorLocationId: pair.secondFloorLocationId,
      });
    }
  }
  return result;
}
