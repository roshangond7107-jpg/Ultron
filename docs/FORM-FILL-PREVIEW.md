# Preview-only form-fill helper

The Quick Tools tab accepts form field labels and a flat JSON object of proposed values. It produces a local mapping preview with matched fields, missing fields and unused values.

The helper never inspects other websites, types into a form, clicks submit, sends data or runs scripts. The user remains responsible for copying values into a destination form and reviewing them before submission. Credential and payment fields (passwords, one-time codes, card details, bank details, SSNs and PINs) are rejected.

Input is processed in memory in the current page only; it is not added to knowledge storage or sent to a provider. Preview limits are 100 fields, 120 characters per label and 5,000 characters per value.
