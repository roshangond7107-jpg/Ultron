# Call and SMS handoff confirmation

The Communication tab accepts an international phone number and can prepare a `tel:` or `sms:` link after the user reviews a preview. A separate confirmation checkbox reveals the final link; the user must click it to open the device dialer or messaging app.

ORACLE does not place calls, send SMS messages, use a contacts provider, or persist the phone number. For SMS, the text comes from the current draft editor and is prefilled only; the user must review and press Send in their messaging app. Browser/device support for `tel:` and `sms:` links varies.

Numbers must use international format (+ followed by 7–15 digits). SMS text is limited to 1,600 characters. No communication action occurs automatically.
