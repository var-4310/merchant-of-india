// Extracted from Codex_Merchant_of_India_V2_Preview.html

export interface PreviewProduct {
  id: string;
  title: string;
  category: string;
  kind: "Product" | "Service";
  price: string;
  unit: string;
  moq: string;
  city: string;
  rating: string;
  reviews: number;
  verified: boolean;
  supplier: string;
  sid: string;
  image: string;
  detail: string;
}

export interface PreviewSupplier {
  id: string;
  name: string;
  initials: string;
  area: string;
  type: string;
  rating: string;
  reviews: number;
  response: string;
  year: number;
  verified: boolean;
  description: string;
}

export interface PreviewCategory {
  name: string;
  icon: string;
  bg: string;
  fg: string;
}

export const PREVIEW_PRODUCTS: PreviewProduct[] = [
 {id:'cotton-tshirts',title:'Premium Cotton T-Shirts — Plain',category:'Textiles',kind:'Product',price:'₹110–₹140',unit:'piece',moq:'100 pieces',city:'Tiruppur, TN',rating:'4.6',reviews:212,verified:true,supplier:'Acme Textiles Pvt. Ltd.',sid:'acme-textiles',image:'textiles',detail:'Comfortable 180 GSM premium combed cotton t-shirts for bulk corporate orders, retail brands and institutional buyers.'},
 {id:'industrial-motor',title:'Industrial Electric Motors — 3 Phase',category:'Machinery',kind:'Product',price:'₹8,500–₹22,000',unit:'unit',moq:'2 units',city:'Coimbatore, TN',rating:'4.8',reviews:96,verified:true,supplier:'Southline Engineering',sid:'southline-engineering',image:'machinery',detail:'Energy-efficient industrial motors suitable for processing, workshops, pumps and manufacturing applications.'},
 {id:'smartphones',title:'Android Smartphones for Business',category:'Electronics',kind:'Product',price:'₹7,999–₹13,999',unit:'unit',moq:'20 units',city:'New Delhi, DL',rating:'4.5',reviews:78,verified:true,supplier:'Metro Electronics',sid:'metro-electronics',image:'electronics',detail:'Reliable Android smartphones available for enterprise deployment and distribution in bulk quantities.'},
 {id:'office-chairs',title:'Ergonomic Office Chairs',category:'Furniture',kind:'Product',price:'₹1,800–₹3,200',unit:'piece',moq:'10 pieces',city:'Jaipur, RJ',rating:'4.7',reviews:142,verified:true,supplier:'Rajasthan Furnishings',sid:'rajasthan-furnishings',image:'furniture',detail:'Durable comfortable seating for office workspaces, with multiple color and upholstery options.'},
 {id:'basmati-rice',title:'Premium Basmati Rice — Bulk Supply',category:'Agriculture',kind:'Product',price:'₹85–₹115',unit:'kg',moq:'500 kg',city:'Karnal, HR',rating:'4.8',reviews:189,verified:true,supplier:'Greenfield Agro Exports',sid:'greenfield-agro',image:'agriculture',detail:'Naturally aromatic basmati rice, sorted and packed for domestic wholesale and institutional supply.'},
 {id:'business-consulting',title:'Business Registration & Consulting',category:'Professional Services',kind:'Service',price:'Price on Request',unit:'project',moq:'Flexible scope',city:'Hyderabad, TS',rating:'4.9',reviews:61,verified:true,supplier:'ClearPath Consultants',sid:'clearpath-consultants',image:'services',detail:'Business registration, compliance guidance, accounting setup and advisory for growing Indian businesses.'},
 {id:'corrugated-boxes',title:'Corrugated Packaging Boxes',category:'Packaging',kind:'Product',price:'₹18–₹65',unit:'piece',moq:'500 pieces',city:'Ahmedabad, GJ',rating:'4.4',reviews:87,verified:false,supplier:'PrimePack Industries',sid:'primepack-industries',image:'packaging',detail:'Strong corrugated shipping boxes in custom dimensions, with single and double wall options.'},
 {id:'industrial-cleaners',title:'Industrial Cleaning Chemicals',category:'Chemicals',kind:'Product',price:'Price on Request',unit:'drum',moq:'5 drums',city:'Pune, MH',rating:'4.3',reviews:55,verified:true,supplier:'ChemSafe Solutions',sid:'chemsafe-solutions',image:'chemicals',detail:'Industrial-purpose cleaning solutions offered in wholesale drum packaging with safety documentation.'},
 {id:'digital-marketing',title:'Digital Marketing & Brand Services',category:'Professional Services',kind:'Service',price:'₹12,000+',unit:'month',moq:'1 month',city:'Bengaluru, KA',rating:'4.7',reviews:48,verified:true,supplier:'ClearPath Consultants',sid:'clearpath-consultants',image:'services',detail:'Creative, website, digital advertising and brand identity services for small and midsize businesses.'},
 {id:'accounting-services',title:'Accounting, GST & Tax Filing',category:'Professional Services',kind:'Service',price:'₹3,500+',unit:'month',moq:'Flexible scope',city:'Hyderabad, TS',rating:'4.8',reviews:74,verified:true,supplier:'ClearPath Consultants',sid:'clearpath-consultants',image:'services',detail:'Bookkeeping, taxation, GST returns and compliance support for growing Indian businesses.'},
 {id:'warehouse-logistics',title:'Warehouse & Logistics Solutions',category:'Professional Services',kind:'Service',price:'Price on Request',unit:'contract',moq:'Flexible scope',city:'Pune, MH',rating:'4.5',reviews:43,verified:true,supplier:'Southline Engineering',sid:'southline-engineering',image:'packaging',detail:'Storage, fulfilment and business logistics services for manufacturers and distributors.'}
];

export const PREVIEW_SUPPLIERS: PreviewSupplier[] = [
 {id:'acme-textiles',name:'Acme Textiles Pvt. Ltd.',initials:'AT',area:'Tiruppur, Tamil Nadu',type:'Manufacturer',rating:'4.6',reviews:212,response:'95%',year:2014,verified:true,description:'Quality-focused Indian textile manufacturer offering customized cotton fabrics, t-shirts and apparel manufacturing services.'},
 {id:'southline-engineering',name:'Southline Engineering',initials:'SE',area:'Coimbatore, Tamil Nadu',type:'Manufacturer',rating:'4.8',reviews:96,response:'97%',year:2011,verified:true,description:'Industrial machinery and electrical component supplier with pan-India dispatch capability.'},
 {id:'greenfield-agro',name:'Greenfield Agro Exports',initials:'GA',area:'Karnal, Haryana',type:'Exporter',rating:'4.8',reviews:189,response:'92%',year:2016,verified:true,description:'Bulk agriculture products, quality grains and sourcing support for procurement teams.'},
 {id:'clearpath-consultants',name:'ClearPath Consultants',initials:'CC',area:'Hyderabad, Telangana',type:'Service Provider',rating:'4.9',reviews:61,response:'98%',year:2018,verified:true,description:'Practical business advisory, compliance assistance and professional support.'},
 {id:'metro-electronics',name:'Metro Electronics',initials:'ME',area:'New Delhi, Delhi',type:'Wholesaler',rating:'4.5',reviews:78,response:'91%',year:2017,verified:true,description:'Smart devices and electronics for business and distribution.'},
 {id:'rajasthan-furnishings',name:'Rajasthan Furnishings',initials:'RF',area:'Jaipur, Rajasthan',type:'Manufacturer',rating:'4.7',reviews:142,response:'89%',year:2013,verified:true,description:'Workspace furniture for offices and commercial interiors.'}
];

export const PREVIEW_CATEGORIES: PreviewCategory[] = [
  { name: "Textiles", icon: "shirt", bg: "#fff0e8", fg: "#a9551c" },
  { name: "Electronics", icon: "smartphone", bg: "#e9f1ff", fg: "#356cb0" },
  { name: "Machinery", icon: "settings", bg: "#e8f5ef", fg: "#258359" },
  { name: "Furniture", icon: "home", bg: "#f8eae2", fg: "#b87850" },
  { name: "Agriculture", icon: "leaf", bg: "#edf7e7", fg: "#548742" },
  { name: "Professional Services", icon: "briefcase", bg: "#eeefff", fg: "#6861af" },
  { name: "More Categories", icon: "grid", bg: "#f0f2f5", fg: "#64748b" }
];
