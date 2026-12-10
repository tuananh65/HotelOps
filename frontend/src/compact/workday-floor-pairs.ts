import type { FloorPair } from "./cleaning-dispatch";

export type FloorAssignment = {
  userId: number;
  workDate: string;
  firstFloorLocationId: number;
  secondFloorLocationId: number | null;
};

export function floorAssignments(
  users: number[],
  dates: string[],
  selections: Record<string, string>,
  pairs: FloorPair[],
): FloorAssignment[] | null {
  const result: FloorAssignment[] = [];
  const assignedPairs = new Set<string>();
  for (const userId of users)
    for (const workDate of dates) {
      const pair = pairs.find(
        (p) => p.key === selections[`${userId}:${workDate}`],
      );
      if (!pair) return null;
      const datePair = `${workDate}:${pair.key}`;
      if (assignedPairs.has(datePair)) return null;
      assignedPairs.add(datePair);
      result.push({
        userId,
        workDate,
        firstFloorLocationId: pair.firstFloorLocationId,
        secondFloorLocationId: pair.secondFloorLocationId,
      });
    }
  return result;
}

export function successorStart(endMinute: number) {
  return (((endMinute - 60) % 1440) + 1440) % 1440;
}
