// Client-supplied figures and wording from the approved metric screenshots.
export const facts = [
 {value:'100K',unit:'MT',label:'Delivered',description:'Reliable fuel supply across the UAE.',position:'left'},
 {value:'7',unit:'',label:'Emirates',description:'Fuel supply across the United Arab Emirates.',position:'right'},
 {value:'25',unit:'',label:'Fleet',description:'Efficient and timely fuel transportation.',position:'center'},
];

// Client-supplied UAE network labels, preserving their wording and order.
export const destinations = [
 'FUJAIRAH','Umm Al Quwain','Ras Al Khaimah','ABU DHABI','DUBAI','SHARJAH','AJMAN',
];

// Fixed endpoints keep the illustration stable on reload and reverse scroll.
export const routes = [
 [[25.2,55.3],[1.35,103.8]], [[25.2,55.3],[51.5,-.12]],
 [[25.2,55.3],[-33.9,18.4]], [[51.5,-.12],[40.7,-74]],
 [[1.35,103.8],[-33.9,151.2]], [[35.7,139.7],[37.6,127]],
 [[22.3,114.2],[34.1,-118.2]], [[48.9,2.35],[-23.6,-46.6]],
 [[40.7,-74],[25.8,-80.2]], [[31.2,121.5],[13.8,100.5]],
];
