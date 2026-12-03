# Export extracted tables to CSV and XLSX

Select a saved document in the Study Hub's document library, then use the table export controls.

- CSV export creates one UTF-8 CSV file per extracted table, with a UTF-8 BOM for spreadsheet compatibility.
- CSV cells beginning with formula-triggering characters are prefixed with an apostrophe to reduce spreadsheet formula-injection risk.
- XLSX export creates one workbook with one worksheet per extracted table. Values are written as inline strings so text beginning with \`=\` is not emitted as a formula.
- Worksheet names are sanitized and made unique.
- Export is bounded to 25 tables, 50,000 rows per table and 256 columns per table to protect memory on lower-powered devices.
- Export reads saved table data from IndexedDB and never modifies the source document or saved records.
