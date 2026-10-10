import { serviceNames } from '../services/content.js';

const labels={firstName:'your first name',lastName:'your last name',email:'your email',phone:'your phone number',message:'a message'};
const limits={firstName:60,lastName:60,email:254,phone:26,company:100,location:100,message:2000};
const intents=new Set(['Ask a question','Request a quote','Arrange supply','Partner with us']);
const services=new Set(['',...serviceNames]);
export const normalizePhone=(phone,dialCode='')=>phone.trim().startsWith('+')?`+${phone.replace(/\D/g,'')}`:`${dialCode}${phone.replace(/\D/g,'')}`;

export function validateEnquiry(values){
 const errors={};
 const demo=values.requestDemo==='true';
 for(const [name,label] of Object.entries(labels))if(!(demo&&name==='message')&&!String(values[name]||'').trim())errors[name]=`Please enter ${label}.`;
 for(const [name,limit] of Object.entries(limits))if(String(values[name]||'').length>limit)errors[name]=`Please use ${limit} characters or fewer.`;
 if(!errors.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim()))errors.email='Please enter a valid email address.';
 if(!errors.phone){
  const raw=values.phone.trim(),full=normalizePhone(raw,values.dialCode||'');
  if(!/^\+?[\d\s().-]+$/.test(raw)||!/^\+\d{7,15}$/.test(full)||(!raw.startsWith('+')&&!/^\+\d{1,4}$/.test(values.dialCode||'')))errors.phone='Please enter a valid phone number with a country code.';
 }
 if(!intents.has(values.enquiryType))errors.enquiryType='Please select an enquiry type.';
 if(!services.has(values.service||''))errors.service='Please select an available service.';
 if(demo){
  if(!values.service)errors.service='Please select a service type.';
  if(!String(values.company||'').trim())errors.company='Please enter your company name.';
 }
 if(values.website)errors.website='Please leave the website field empty.';
 return errors;
}

export function enquiryBody(values){
 return [
  `Name: ${values.firstName.trim()} ${values.lastName.trim()}`,
  `Email: ${values.email.trim()}`,
  `Phone: ${normalizePhone(values.phone,values.dialCode)}`,
  `Enquiry: ${values.enquiryType}`,
  values.service&&`Service: ${values.service}`,
  values.company&&`Company: ${values.company.trim()}`,
  values.location&&`Location: ${values.location.trim()}`,
  '',String(values.message||'').trim(),
 ].filter(line=>line!==false&&line!==undefined).join('\n');
}

export async function deliverEnquiry(values,{endpoint='',email='',fetcher=fetch,signal}={}){
 if(Object.keys(validateEnquiry(values)).length)throw new Error('Invalid enquiry');
 if(endpoint){
  const body=new FormData();
  for(const [key,value] of Object.entries(values))if(key!=='website')body.set(key,String(value).trim());
  body.set('phone',normalizePhone(values.phone,values.dialCode));
  body.set('subject',`YEZ Fuel enquiry — ${values.enquiryType}`);
  const response=await fetcher(endpoint,{method:'POST',body,headers:{Accept:'application/json'},signal});
  if(!response.ok)throw new Error('Delivery not confirmed');
  if(response.headers?.get('content-type')?.includes('application/json')){
   const result=await response.json();
   if(result.success===false||result.ok===false||result.error||result.errors?.length)throw new Error('Delivery not confirmed');
  }
  return {kind:'sent'};
 }
 if(email)return {kind:'email',href:`mailto:${email}?subject=${encodeURIComponent(`YEZ Fuel enquiry — ${values.enquiryType}`)}&body=${encodeURIComponent(enquiryBody(values))}`};
 return {kind:'unavailable'};
}
