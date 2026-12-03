# Local XLSX and CSV reader

ORACLE reads `.xlsx` and `.csv` files locally. XLSX workbooks are opened with the locally vendored JSZip bundle; workbook relationships, shared strings, inline strings, booleans and worksheet cell values are extracted into structured tables. CSV files are parsed with quoted fields, escaped quotes and multiline cells.

- Run `npm install` once to prepare local JSZip assets.
- Select an XLSX or CSV file in the Study Hub reader. Tables are saved in IndexedDB and the extracted tabular text is loaded into the shared text area for review, search and read-aloud.
- Limits: 25 MB compressed file, 100 worksheets, 10,000 rows per sheet and 500 columns. XML parts are limited to 20 MB.
- Numeric Excel cells are retained as stored values; date formatting/styles are not interpreted yet.
- Formulas are not recalculated. Macro-enabled workbooks, external links and embedded content are not executed.

The original spreadsheet is never modified or uploaded. The reader is offline-first after the local assets are installed.
