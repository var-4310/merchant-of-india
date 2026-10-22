// PIN code helper mapping prefix or major Indian PIN codes to State and City/District
export interface PincodeLookupResult {
  city: string;
  state: string;
  district?: string;
}

// Prefix to State/District mapping for common ranges across India
export const PINCODE_PREFIX_MAP: Record<string, { city: string; state: string }> = {
  // Delhi
  "110001": { city: "Connaught Place, New Delhi", state: "Delhi" },
  "110020": { city: "Okhla Industrial Area, New Delhi", state: "Delhi" },
  "110028": { city: "Naraina, New Delhi", state: "Delhi" },
  "110092": { city: "Laxmi Nagar, East Delhi", state: "Delhi" },

  // Punjab / Haryana / Chandigarh
  "141001": { city: "Ludhiana", state: "Punjab" },
  "141003": { city: "Ludhiana Industrial Area", state: "Punjab" },
  "143001": { city: "Amritsar", state: "Punjab" },
  "144001": { city: "Jalandhar", state: "Punjab" },
  "160017": { city: "Chandigarh", state: "Punjab" },
  "122001": { city: "Gurugram", state: "Haryana" },
  "121001": { city: "Faridabad", state: "Haryana" },
  "132001": { city: "Karnal", state: "Haryana" },

  // Uttar Pradesh
  "201301": { city: "Noida", state: "Uttar Pradesh" },
  "201001": { city: "Ghaziabad", state: "Uttar Pradesh" },
  "208001": { city: "Kanpur", state: "Uttar Pradesh" },
  "226001": { city: "Lucknow", state: "Uttar Pradesh" },
  "282001": { city: "Agra", state: "Uttar Pradesh" },
  "221001": { city: "Varanasi", state: "Uttar Pradesh" },

  // Rajasthan
  "302001": { city: "Jaipur", state: "Rajasthan" },
  "342001": { city: "Jodhpur", state: "Rajasthan" },
  "313001": { city: "Udaipur", state: "Rajasthan" },

  // Gujarat
  "380001": { city: "Ahmedabad", state: "Gujarat" },
  "380015": { city: "Ahmedabad West", state: "Gujarat" },
  "395001": { city: "Surat", state: "Gujarat" },
  "390001": { city: "Vadodara", state: "Gujarat" },
  "360001": { city: "Rajkot", state: "Gujarat" },

  // Maharashtra
  "400001": { city: "Mumbai South", state: "Maharashtra" },
  "400051": { city: "Bandra Kurla Complex, Mumbai", state: "Maharashtra" },
  "400069": { city: "Andheri, Mumbai", state: "Maharashtra" },
  "411001": { city: "Pune", state: "Maharashtra" },
  "440001": { city: "Nagpur", state: "Maharashtra" },
  "422001": { city: "Nashik", state: "Maharashtra" },

  // Andhra Pradesh & Telangana
  "500001": { city: "Hyderabad", state: "Telangana" },
  "500037": { city: "Balanagar, Hyderabad", state: "Telangana" },
  "500081": { city: "HITEC City, Hyderabad", state: "Telangana" },
  "506001": { city: "Warangal", state: "Telangana" },
  "530001": { city: "Visakhapatnam", state: "Andhra Pradesh" },
  "520001": { city: "Vijayawada", state: "Andhra Pradesh" },
  "517501": { city: "Tirupati", state: "Andhra Pradesh" },

  // Karnataka
  "560001": { city: "Bengaluru Urban", state: "Karnataka" },
  "560066": { city: "Whitefield, Bengaluru", state: "Karnataka" },
  "560100": { city: "Electronic City, Bengaluru", state: "Karnataka" },
  "570001": { city: "Mysuru", state: "Karnataka" },
  "575001": { city: "Mangaluru", state: "Karnataka" },

  // Tamil Nadu
  "600001": { city: "Chennai", state: "Tamil Nadu" },
  "641001": { city: "Coimbatore", state: "Tamil Nadu" },
  "641601": { city: "Tiruppur", state: "Tamil Nadu" },
  "625001": { city: "Madurai", state: "Tamil Nadu" },
  "636001": { city: "Salem", state: "Tamil Nadu" },

  // West Bengal
  "700001": { city: "Kolkata", state: "West Bengal" },
  "711101": { city: "Howrah", state: "West Bengal" },
  "713201": { city: "Durgapur", state: "West Bengal" },
  "734001": { city: "Siliguri", state: "West Bengal" },
};

/**
 * 2-digit PIN code circle prefix to default State
 */
export const PINCODE_REGION_MAP: Record<string, { city: string; state: string }> = {
  "11": { city: "New Delhi", state: "Delhi" },
  "12": { city: "Gurugram / Faridabad", state: "Haryana" },
  "13": { city: "Ambala / Karnal", state: "Haryana" },
  "14": { city: "Ludhiana / Jalandhar", state: "Punjab" },
  "15": { city: "Bathinda", state: "Punjab" },
  "16": { city: "Chandigarh", state: "Punjab" },
  "17": { city: "Shimla", state: "Himachal Pradesh" },
  "18": { city: "Jammu", state: "Jammu & Kashmir" },
  "19": { city: "Srinagar", state: "Jammu & Kashmir" },
  "20": { city: "Noida / Ghaziabad", state: "Uttar Pradesh" },
  "21": { city: "Prayagraj", state: "Uttar Pradesh" },
  "22": { city: "Lucknow", state: "Uttar Pradesh" },
  "23": { city: "Varanasi", state: "Uttar Pradesh" },
  "24": { city: "Dehradun / Meerut", state: "Uttarakhand" },
  "25": { city: "Meerut", state: "Uttar Pradesh" },
  "26": { city: "Bareilly", state: "Uttar Pradesh" },
  "27": { city: "Gorakhpur", state: "Uttar Pradesh" },
  "28": { city: "Agra", state: "Uttar Pradesh" },
  "30": { city: "Jaipur", state: "Rajasthan" },
  "31": { city: "Udaipur", state: "Rajasthan" },
  "32": { city: "Kota", state: "Rajasthan" },
  "33": { city: "Bikaner", state: "Rajasthan" },
  "34": { city: "Jodhpur", state: "Rajasthan" },
  "36": { city: "Rajkot", state: "Gujarat" },
  "37": { city: "Kutch", state: "Gujarat" },
  "38": { city: "Ahmedabad", state: "Gujarat" },
  "39": { city: "Surat / Vadodara", state: "Gujarat" },
  "40": { city: "Mumbai / Thane", state: "Maharashtra" },
  "41": { city: "Pune", state: "Maharashtra" },
  "42": { city: "Nashik", state: "Maharashtra" },
  "43": { city: "Chhatrapati Sambhajinagar", state: "Maharashtra" },
  "44": { city: "Nagpur", state: "Maharashtra" },
  "45": { city: "Indore", state: "Madhya Pradesh" },
  "46": { city: "Bhopal", state: "Madhya Pradesh" },
  "47": { city: "Gwalior", state: "Madhya Pradesh" },
  "48": { city: "Jabalpur", state: "Madhya Pradesh" },
  "49": { city: "Raipur", state: "Chhattisgarh" },
  "50": { city: "Hyderabad", state: "Telangana" },
  "51": { city: "Tirupati / Kurnool", state: "Andhra Pradesh" },
  "52": { city: "Vijayawada / Guntur", state: "Andhra Pradesh" },
  "53": { city: "Visakhapatnam", state: "Andhra Pradesh" },
  "56": { city: "Bengaluru Urban", state: "Karnataka" },
  "57": { city: "Mangaluru / Mysuru", state: "Karnataka" },
  "58": { city: "Hubballi / Belagavi", state: "Karnataka" },
  "60": { city: "Chennai", state: "Tamil Nadu" },
  "61": { city: "Tiruchirappalli", state: "Tamil Nadu" },
  "62": { city: "Madurai", state: "Tamil Nadu" },
  "63": { city: "Salem / Vellore", state: "Tamil Nadu" },
  "64": { city: "Coimbatore / Tiruppur", state: "Tamil Nadu" },
  "67": { city: "Kozhikode", state: "Kerala" },
  "68": { city: "Kochi", state: "Kerala" },
  "69": { city: "Thiruvananthapuram", state: "Kerala" },
  "70": { city: "Kolkata", state: "West Bengal" },
  "71": { city: "Howrah", state: "West Bengal" },
  "72": { city: "Midnapore", state: "West Bengal" },
  "73": { city: "Siliguri", state: "West Bengal" },
  "74": { city: "North 24 Parganas", state: "West Bengal" },
  "75": { city: "Bhubaneswar", state: "Odisha" },
  "78": { city: "Guwahati", state: "Assam" },
  "80": { city: "Patna", state: "Bihar" },
  "81": { city: "Bhagalpur", state: "Bihar" },
  "82": { city: "Gaya", state: "Bihar" },
  "83": { city: "Ranchi", state: "Jharkhand" },
};

export function lookupPincode(pincode: string): PincodeLookupResult | null {
  const clean = pincode.trim().replace(/\D/g, "");
  if (clean.length !== 6) return null;

  // Exact match
  if (PINCODE_PREFIX_MAP[clean]) {
    return PINCODE_PREFIX_MAP[clean];
  }

  // Fallback to 2-digit circle region
  const prefix2 = clean.slice(0, 2);
  if (PINCODE_REGION_MAP[prefix2]) {
    return PINCODE_REGION_MAP[prefix2];
  }

  return null;
}
