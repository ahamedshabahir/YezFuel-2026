import {validateEnquiry,deliverEnquiry} from './form.js';

export function mountContact(root){
 const form=root.querySelector('form'),button=root.querySelector('[data-contact-submit]'),buttonLabel=root.querySelector('[data-submit-label]');
 const status=root.querySelector('[data-contact-status]'),message=form.elements.namedItem('message');
 const abort=new AbortController(),options={signal:abort.signal};
 const idleLabel=buttonLabel.textContent;
 let sending=false,request,timeout=0,disposed=false;
 const values=()=>Object.fromEntries(new FormData(form));
 const announce=(text,error=false)=>{status.textContent=text;status.hidden=false;status.toggleAttribute('data-error',error)};
 const showError=(name,error)=>{
  const field=form.elements.namedItem(name);if(!field?.id)return;
  const note=root.querySelector(`#${field.id}-error`);if(note)note.textContent=error||'';
  if(error)field.setAttribute('aria-invalid','true');else field.removeAttribute('aria-invalid');
 };
 const resizeMessage=()=>{message.style.height='auto';message.style.height=`${Math.min(240,Math.max(innerWidth<768?76:44,message.scrollHeight))}px`};
 const refreshSelects=()=>{

  const selected=form.elements.namedItem('service');selected.toggleAttribute('data-selected',!!selected.value);
 };
 const requestedService=new URLSearchParams(location.search).get('service');
 const serviceField=form.elements.namedItem('service');
 if(requestedService&&[...serviceField.options].some(option=>option.value===requestedService))serviceField.value=requestedService;
 form.noValidate=true;button.disabled=false;
 form.addEventListener('focusout',event=>{
  const name=event.target.name;
  if(name&&event.target.required)showError(name,validateEnquiry(values())[name]);
 },options);
 form.addEventListener('input',event=>{
  if(event.target===message)resizeMessage();
  if(event.target.getAttribute('aria-invalid')==='true')showError(event.target.name,validateEnquiry(values())[event.target.name]);
  if(status.hasAttribute('data-error'))status.hidden=true;
 },options);
 form.addEventListener('change',()=>{
  refreshSelects();const phone=form.elements.namedItem('phone');
  if(phone.hasAttribute('aria-invalid'))showError('phone',validateEnquiry(values()).phone);
 },options);
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(sending)return;
  const data=values(),errors=validateEnquiry(data);
  for(const field of form.querySelectorAll('input,textarea,select'))showError(field.name,errors[field.name]);
  if(Object.keys(errors).length){
   announce('Please check the highlighted fields.',true);
   form.querySelector('[aria-invalid="true"]')?.focus();return;
  }
  sending=true;button.disabled=true;button.setAttribute('aria-busy','true');buttonLabel.textContent='Sending…';status.hidden=true;
  request=new AbortController();timeout=setTimeout(()=>request?.abort(),20000);
  try{
   const result=await deliverEnquiry(data,{endpoint:root.dataset.endpoint,email:root.dataset.email,signal:request.signal});
   if(disposed)return;
   if(result.kind==='sent'){
    form.reset();refreshSelects();resizeMessage();announce('Thank you. Your enquiry has been sent to our team.');
   }else if(result.kind==='email'){
    window.location.href=result.href;
    announce('Your email app is opening with your enquiry. Please send it there to contact our team.');
   }else announce('Online enquiries are currently unavailable. Your message has not been sent.',true);
  }catch(error){if(!disposed)announce('We couldn’t confirm delivery. Your details are still here, so you can try again.',true)}
  finally{
   clearTimeout(timeout);request=undefined;sending=false;
   if(!disposed){button.disabled=false;button.removeAttribute('aria-busy');buttonLabel.textContent=idleLabel}
  }
 },options);
 // Only opacity and focus blur; the complete form never shifts vertically.
 const observer=new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting){entry.target.setAttribute('data-visible','');observer.unobserve(entry.target)}
 },{threshold:.08});
 root.setAttribute('data-reveal-ready','');
 for(const element of root.querySelectorAll('[data-contact-reveal]'))observer.observe(element);
 root.addEventListener('focusin',event=>event.target.closest('[data-contact-reveal]')?.setAttribute('data-visible',''),options);
 window.addEventListener('resize',resizeMessage,options);refreshSelects();resizeMessage();
 return()=>{disposed=true;abort.abort();request?.abort();clearTimeout(timeout);observer.disconnect();root.removeAttribute('data-reveal-ready');button.disabled=true};
}
