# Missing asset review fix contract

Implementation pending backend ownership handoff.

- `RoomIssueActionRequest` adds trailing optional `replacementAssetId` (number).
- OM `approve-purchase` / `reject-purchase` unchanged. Approved stage allows OM `record-delivery` with `replacementAssetId`, note, rowVersion, roomRowVersion and operationKey.
- Replacement must be an active, nonretired, usable registered asset of the same type, branch and room, distinct from the missing asset. Missing asset must already have been removed from that room using existing asset management. No fabricated receipt or automatic asset creation.
- Delivery stage: `ROOM_ISSUE_ASSET_DELIVERED`. Independent HK supervisor uses `inspection-pass` / `inspection-fail` with note, rowVersion, roomRowVersion and operationKey. Pass revalidates replacement and closes/release blocker (existing SAFETY retention applies); fail goes to `ROOM_ISSUE_ASSET_DELIVERY_REJECTED`, allowing OM to record corrected actual delivery again.
- Detail adds `canRecordMissingAssetDelivery`, `canInspectMissingAssetDelivery`, `replacementAssetId`, and `replacementAssets: [{assetId,name}]`. `canVerifyMissingAsset` also includes purchase rejected stage. Existing purchase decision flag unchanged.
- Missing asset purchase queue adds `createdBy`, `updatedAt`; latest stage remains `status`.
- Legacy reusable discrepancies block automatic placement explicitly; they never become fictional DIRTY inventory.
