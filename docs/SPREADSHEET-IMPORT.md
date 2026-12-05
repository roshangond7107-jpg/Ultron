# Local XLSX workbook import

Study Hub imports .xlsx workbooks locally using the pinned JSZip bundle already vendored with the app. The workbook is not uploaded to a server.

## Supported content

- Reads worksheet order, names, shared strings, rich-text shared strings, inline strings, booleans, numeric/string cached values and blank row positions.
- Formula cells are not calculated or executed. If Excel stored a cached result, that literal value is imported; otherwise the cell is blank.
- Macros, embedded objects, external relationships and external links are not executed or fetched.
- Imported sheets are stored as separate local document tables and can be exported as CSV or a new literal-text XLSX workbook.

## Safety limits

- 25 MB compressed input file.
- 10,000 ZIP archive entries and 100 worksheets.
- 10,000 rows and 256 columns per worksheet.
- 500,000 cells across the workbook.
- 20 MB per XML part and 50 MB aggregate uncompressed XML.
- 5 MB extracted text.

Worksheet relationships must resolve to XML files inside xl/worksheets/; external URLs, path traversal, backslashes and non-worksheet targets are rejected. XML parsing rejects DTD/entity declarations. The local server serves generated vendor assets only from the contained vendor/ subtree.

## Scope

This is a text/table reader, not a full Excel calculation engine. It does not preserve formatting, charts, images, macros, formulas or external data connections.
