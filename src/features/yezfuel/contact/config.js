import { serviceNames } from '../services/content.js';

// Public contact details and delivery destination. Never put secret API keys here.
export const contact = {
 email: import.meta.env.PUBLIC_CONTACT_EMAIL || 'trades@yezfuel.com',
 phone: import.meta.env.PUBLIC_CONTACT_PHONE || '+971 56 800 0530',
 endpoint: import.meta.env.PUBLIC_CONTACT_FORM_ENDPOINT || '',
 privacyHref: import.meta.env.PUBLIC_PRIVACY_POLICY_URL || '',
};

export const services = serviceNames;
