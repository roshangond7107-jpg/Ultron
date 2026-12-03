# Export tables to CSV and XLSX

The Study Hub can export structured tables saved from CSV/XLSX extraction.

- **CSV:** choose one saved sheet and export it as UTF-8 CSV with a BOM and correctly escaped quotes, commas and line breaks.
- **XLSX:** export all saved sheets into a new workbook using the locally installed JSZip bundle.
- Sheet names are sanitized and made unique. Workbook cells are written as inline text to preserve displayed values and prevent formula execution/injection.
- Export limits: 100 sheets, 10,000 rows per sheet and 500 columns per table.

Exports create new files; original source files are never modified. No spreadsheet is uploaded.
