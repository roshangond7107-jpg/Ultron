# Call and SMS handoff confirmation

The Communication workspace accepts a phone number entered by the user. **CALL** and **OPEN SMS COMPOSER** each show a native confirmation prompt before handing off to the device's `tel:` or `sms:` handler.

The SMS action opens a prefilled message composer; it does not send the message. The user must review and send it in their messaging app. The call action opens the phone handler/dialer; the user controls whether to place the call. No contact list is read, and phone numbers/message text are not saved by this feature. Only validated phone-number characters are accepted.
