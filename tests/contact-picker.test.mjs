import test from "node:test";
import assert from "node:assert/strict";
import { createContactConsentState, getSelectedMockContact, MOCK_CONTACTS, selectMockContact, setContactConsent } from "../src/ui/contact-picker.js";

test("does not allow mock contact selection before explicit consent",()=>{
 const state=createContactConsentState();
 assert.equal(state.consented,false);
 assert.throws(()=>selectMockContact(state,"sample-contact-a"),/Consent is required/);
});
test("records an ephemeral consent flag and selected sample contact",()=>{
 const consent=setContactConsent(createContactConsentState(),true,1234);
 const selected=selectMockContact(consent,"sample-contact-b");
 assert.equal(selected.grantedAt,1234);
 assert.equal(getSelectedMockContact(selected).displayName,"Sample Contact B");
 assert.equal(selected.scope,"mock-only");
});
test("withdrawing consent clears the selected contact",()=>{
 const selected=selectMockContact(setContactConsent(createContactConsentState(),true,1234),"sample-contact-a");
 const withdrawn=setContactConsent(selected,false,2000);
 assert.equal(withdrawn.consented,false);assert.equal(withdrawn.selectedId,null);assert.equal(getSelectedMockContact(withdrawn),null);
});
test("sample fixtures contain labels only, not personal contact details",()=>{
 assert.deepEqual(MOCK_CONTACTS.map(item=>Object.keys(item)),[["id","displayName"],["id","displayName"]]);
});
