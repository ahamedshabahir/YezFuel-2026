import { serviceNames } from '../services/content.js';

// Public contact details and delivery destination. Never put secret API keys here.
export const contact = {
 email: import.meta.env.PUBLIC_CONTACT_EMAIL || 'trades@yezfuel.com',
 phone: import.meta.env.PUBLIC_CONTACT_PHONE || '+971 56 800 0530',
 endpoint: import.meta.env.PUBLIC_CONTACT_FORM_ENDPOINT || '',
 privacyHref: import.meta.env.PUBLIC_PRIVACY_POLICY_URL || '',
};

export const enquiryTypes = ['Ask a question', 'Request a quote', 'Arrange supply', 'Partner with us'];
export const services = serviceNames;
export const dialCodes = [
 ['+971','United Arab Emirates'],['+966','Saudi Arabia'],['+968','Oman'],
 ['+974','Qatar'],['+973','Bahrain'],['+965','Kuwait'],['+91','India'],
 ['+92','Pakistan'],['+44','United Kingdom'],['+1','United States / Canada'],
 ['+65','Singapore'],['+60','Malaysia'],['+86','China'],['+49','Germany'],
 ['+31','Netherlands'],['+33','France'],['+39','Italy'],['+90','Türkiye'],
 ['+20','Egypt'],['+27','South Africa'],['+61','Australia'],['','Other / full international number'],
];
