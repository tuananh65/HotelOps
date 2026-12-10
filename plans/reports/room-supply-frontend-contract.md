Frontend contract proposal for backend worker (controller owns frontend):
- RoomIssueObjects supplies `supplyRequestItems`: [{itemId,name,code,unitName}] from branch eligible inventory; no maxReportableQuantity from dirty custody.
- RoomIssueBatchRequest accepts optional `supplyRequest` bool default false; selected multi-item lines unchanged.
- Detail info.supplyRequest true distinguishes ordinary loss. Prefer separate canIssueSupplyRequest + issue-supply action if needed for durable; tell controller final contract.
- Form defaults MISSING to supply category, retains reusable loss + asset tabs.

Backend implementation uses supplyItems and canConfirmSupply. Frontend updated to supplyItems; tests should use final contract.
