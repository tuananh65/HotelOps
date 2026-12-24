import type { Row } from "./api";

export function canViewDetailHistory(roles: Row[], branch: number, readScope = branch) {
  return roles.some(
    (role) =>
      role.code === "OPERATION_MANAGER" &&
      (role.branchId === null || (role.branchId === branch && readScope === branch)),
  );
}
