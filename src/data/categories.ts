export interface CategoryNode {
  id: string;
  name: string;
  slug: string;
  type: "PRODUCT" | "SERVICE" | "BOTH";
  description: string;
  subcategories: {
    id: string;
    name: string;
    slug: string;
  }[];
}

export const SEED_CATEGORIES: CategoryNode[] = [
  {
    id: "cat-machinery",
    name: "Industrial Machinery & Tools",
    slug: "industrial-machinery-tools",
    type: "PRODUCT",
    description: "Heavy machinery, CNC equipment, lathes, and workshop supplies.",
    subcategories: [
      { id: "sub-cnc", name: "CNC & VMC Machines", slug: "cnc-vmc-machines" },
      { id: "sub-fasteners", name: "Industrial Fasteners & Bolts", slug: "industrial-fasteners-bolts" },
      { id: "sub-hydraulic", name: "Hydraulic Pumps & Valves", slug: "hydraulic-pumps-valves" },
    ],
  },
  {
    id: "cat-electrical",
    name: "Electrical & Electronics",
    slug: "electrical-electronics",
    type: "PRODUCT",
    description: "Industrial transformers, cables, switchgears, and power backup.",
    subcategories: [
      { id: "sub-cables", name: "Copper Cables & Wires", slug: "copper-cables-wires" },
      { id: "sub-switchgear", name: "Switchgears & Relays", slug: "switchgears-relays" },
      { id: "sub-solar", name: "Solar Panels & Inverters", slug: "solar-panels-inverters" },
    ],
  },
  {
    id: "cat-services",
    name: "Commercial & Industrial Services",
    slug: "commercial-industrial-services",
    type: "SERVICE",
    description: "Certified electricians, civil maintenance, solar EPC, and commercial cleaning.",
    subcategories: [
      { id: "sub-solar-epc", name: "Solar Rooftop EPC & Installation", slug: "solar-rooftop-epc" },
      { id: "sub-fabrication", name: "Industrial Metal Fabrication", slug: "industrial-metal-fabrication" },
      { id: "sub-hvac", name: "Commercial HVAC Maintenance", slug: "commercial-hvac-maintenance" },
    ],
  },
  {
    id: "cat-textiles",
    name: "Textiles, Fabrics & Apparel",
    slug: "textiles-fabrics-apparel",
    type: "PRODUCT",
    description: "Cotton yarns, technical fabrics, uniforms, and garment manufacturing.",
    subcategories: [
      { id: "sub-cotton", name: "Raw Cotton & Yarns", slug: "raw-cotton-yarns" },
      { id: "sub-uniforms", name: "Corporate & Industrial Uniforms", slug: "corporate-industrial-uniforms" },
    ],
  },
];
