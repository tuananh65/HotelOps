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
  selections: Record<number, string>,
  pairs: FloorPair[],
): FloorAssignment[] | null {
  const result: FloorAssignment[] = [];
  const assignedPairs = new Set<string>();
  for (const userId of users) {
    const pair = pairs.find((p) => p.key === selections[userId]);
    if (!pair || assignedPairs.has(pair.key)) return null;
    assignedPairs.add(pair.key);
    for (const workDate of dates) {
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
