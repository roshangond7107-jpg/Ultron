# OCR progress and quality feedback

The Study Hub reports Tesseract's processing stage and normalized progress percentage while OCR is running. A cancel action terminates the local worker.

After recognition, ORACLE displays a heuristic quality summary:

- Tesseract confidence, rounded to a 0–100 score when supplied.
- A label: High (85–100), Moderate (65–84), Low (0–64), or Unrated when confidence is unavailable.
- Character and word counts.
- Warnings for low-confidence or very short output.

This is a recognition-quality indicator, not a guarantee that the text is correct. Always compare important text with the original image or PDF. Confidence values are never invented when Tesseract does not provide one. Metrics are stored locally with the OCR result.
