export interface IndianState {
  code: string;
  name: string;
  type: "STATE" | "UT";
  districts: string[];
}

export const INDIAN_STATES_AND_UTS: IndianState[] = [
  {
    code: "AP",
    name: "Andhra Pradesh",
    type: "STATE",
    districts: ["Visakhapatnam", "Vijayawada", "Guntur", "Tirupati", "Kurnool", "Nellore"],
  },
  {
    code: "DL",
    name: "Delhi",
    type: "UT",
    districts: ["Central Delhi", "East Delhi", "New Delhi", "North Delhi", "South Delhi", "West Delhi"],
  },
  {
    code: "GJ",
    name: "Gujarat",
    type: "STATE",
    districts: ["Ahmedabad", "Surat", "Vadodara", "Rajkot", "Bhavnagar", "Jamnagar", "Gandhinagar"],
  },
  {
    code: "KA",
    name: "Karnataka",
    type: "STATE",
    districts: ["Bengaluru Urban", "Mysuru", "Hubballi-Dharwad", "Mangaluru", "Belagavi"],
  },
  {
    code: "MH",
    name: "Maharashtra",
    type: "STATE",
    districts: ["Mumbai", "Pune", "Nagpur", "Thane", "Nashik", "Aurangabad", "Solapur"],
  },
  {
    code: "PB",
    name: "Punjab",
    type: "STATE",
    districts: ["Ludhiana", "Amritsar", "Jalandhar", "Patiala", "Bathinda", "Mohali"],
  },
  {
    code: "TN",
    name: "Tamil Nadu",
    type: "STATE",
    districts: ["Chennai", "Coimbatore", "Madurai", "Tiruchirappalli", "Salem", "Tiruppur"],
  },
  {
    code: "TS",
    name: "Telangana",
    type: "STATE",
    districts: ["Hyderabad", "Warangal", "Nizamabad", "Karimnagar", "Khammam", "Rangareddy"],
  },
  {
    code: "UP",
    name: "Uttar Pradesh",
    type: "STATE",
    districts: ["Kanpur", "Lucknow", "Noida", "Agra", "Varanasi", "Ghaziabad", "Meerut"],
  },
  {
    code: "WB",
    name: "West Bengal",
    type: "STATE",
    districts: ["Kolkata", "Howrah", "Durgapur", "Asansol", "Siliguri"],
  },
];
