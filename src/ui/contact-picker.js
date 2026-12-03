export const MOCK_CONTACTS=Object.freeze([
 Object.freeze({id:"sample-contact-a",displayName:"Sample Contact A"}),
 Object.freeze({id:"sample-contact-b",displayName:"Sample Contact B"})
]);
export function createContactConsentState(){return{scope:"mock-only",consented:false,grantedAt:null,selectedId:null};}
export function setContactConsent(state,consented,now=Date.now()){
 if(!state||state.scope!=="mock-only")throw new TypeError("A mock contact consent state is required.");
 const granted=Boolean(consented);
 return{scope:"mock-only",consented:granted,grantedAt:granted?Number(now):null,selectedId:granted?state.selectedId:null};
}
export function selectMockContact(state,contactId){
 if(!state?.consented||state.scope!=="mock-only")throw new Error("Consent is required before selecting a mock contact.");
 const contact=MOCK_CONTACTS.find(item=>item.id===String(contactId));
 if(!contact)throw new TypeError("Choose a valid sample contact.");
 return{...state,selectedId:contact.id};
}
export function getSelectedMockContact(state){
 if(!state?.consented||state.scope!=="mock-only"||!state.selectedId)return null;
 return MOCK_CONTACTS.find(item=>item.id===state.selectedId)||null;
}
