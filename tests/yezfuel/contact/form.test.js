import test from 'node:test';
import assert from 'node:assert/strict';
import {validateEnquiry,normalizePhone,deliverEnquiry} from '../../../src/features/yezfuel/contact/form.js';
const valid={firstName:'Amina',lastName:'Khan',email:'amina@example.com',dialCode:'+971',phone:'50 123 4567',enquiryType:'Request a quote',service:'Bunkering',company:'Example Marine',location:'Fujairah',message:'Please advise on fuel availability.',website:''};

test('required fields, email, international phone and field limits are validated',()=>{
 assert.deepEqual(validateEnquiry(valid),{});
 const empty=validateEnquiry({...valid,firstName:' ',lastName:'',email:'',phone:'',message:''});
 assert.deepEqual(Object.keys(empty),['firstName','lastName','email','phone','message']);
 for(const phone of ['123','1234567890123456','50 call me','++971 50 123 4567','971+501234567'])assert.ok(validateEnquiry({...valid,phone}).phone);
 assert.ok(validateEnquiry({...valid,email:'amina@'}).email);
 assert.ok(validateEnquiry({...valid,message:'x'.repeat(2001)}).message);
 assert.ok(validateEnquiry({...valid,dialCode:'',phone:'501234567'}).phone);
 assert.deepEqual(validateEnquiry({...valid,dialCode:'',phone:'+44 7700 900123'}),{});
 assert.ok(validateEnquiry({...valid,enquiryType:'Not a real option'}).enquiryType);
 assert.ok(validateEnquiry({...valid,service:'Not a real service'}).service);
});

test('international numbers are not prefixed twice',()=>{
 assert.equal(normalizePhone('50 123 4567','+971'),'+971501234567');
 assert.equal(normalizePhone('+44 (7700) 900-123','+971'),'+447700900123');
});

test('an unconfigured form neither sends data nor claims success',async()=>{
 let calls=0;
 assert.deepEqual(await deliverEnquiry(valid,{fetcher:()=>{calls++}}),{kind:'unavailable'});
 assert.equal(calls,0);
});

test('confirmed endpoint delivery serializes only enquiry data',async()=>{
 const result=await deliverEnquiry(valid,{endpoint:'/api/enquiries',fetcher:async(url,options)=>{
  assert.equal(url,'/api/enquiries');assert.equal(options.method,'POST');
  assert.equal(options.body.get('phone'),'+971501234567');
  assert.equal(options.body.get('message'),valid.message);
  assert.equal(options.body.has('website'),false);
  return {ok:true,headers:new Headers({'content-type':'application/json'}),json:async()=>({ok:true})};
 }});
 assert.deepEqual(result,{kind:'sent'});
});

test('invalid data and failed responses never report delivery',async()=>{
 await assert.rejects(()=>deliverEnquiry({...valid,message:''},{endpoint:'/api/enquiries',fetcher:()=>assert.fail('Must not send')}));
 await assert.rejects(()=>deliverEnquiry({...valid,website:'spam.example'},{endpoint:'/api/enquiries',fetcher:()=>assert.fail('Must not send')}));
 for(const response of [{ok:false},{ok:true,headers:new Headers({'content-type':'application/json'}),json:async()=>({success:false})}]){
  await assert.rejects(()=>deliverEnquiry(valid,{endpoint:'/api/enquiries',fetcher:async()=>response}));
 }
 await assert.rejects(()=>deliverEnquiry(valid,{endpoint:'/api/enquiries',fetcher:async()=>{throw new Error('Network unavailable')}}));
});

test('an email-only destination opens a draft, without claiming it was sent',async()=>{
 const result=await deliverEnquiry(valid,{email:'enquiries@example.com',fetcher:()=>assert.fail('No network submission')});
 assert.equal(result.kind,'email');
 assert.ok(result.href.startsWith('mailto:enquiries@example.com?'));
 assert.ok(decodeURIComponent(result.href).includes('Phone: +971501234567'));
 assert.ok(decodeURIComponent(result.href).includes(valid.message));
});

test('demo requests require a company and service, with no removed fields or comment',()=>{
 const demo={...valid,requestDemo:'true',phone:'+971 50 123 4567',dialCode:undefined,message:''};
 assert.deepEqual(validateEnquiry(demo),{});
 const errors=validateEnquiry({...demo,company:' ',service:''});
 assert.deepEqual(Object.keys(errors),['service','company']);
});

test('simplified phone and service are preserved in email drafts',async()=>{
 const result=await deliverEnquiry({...valid,requestDemo:'true',phone:'+44 7700 900123',dialCode:undefined,service:'Retail Sales',message:''},{email:'team@example.com'});
 assert.match(decodeURIComponent(result.href),/Phone: \+447700900123/);
 assert.match(decodeURIComponent(result.href),/Service: Retail Sales/);
});
