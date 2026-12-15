export interface DemoSampleListing {
  id: "jacket" | "headphones";
  label: string;
  badge: string;
  initial: {
    title: string;
    category: string;
    condition: string;
    shortDescription: string;
    fullDescription: string;
    keyFeatures: string[];
    tags: string[];
    price: string;
    currency: "INR";
    pricingNote: string;
  };
  fixes: {
    title?: string;
    shortDescription?: string;
    fullDescription?: string;
    keyFeatures?: string[];
    tags?: string[];
    price?: string;
    pricingNote?: string;
  };
}

export const DEMO_SAMPLES: Record<"jacket" | "headphones", DemoSampleListing> = {
  jacket: {
    id: "jacket",
    label: "Sample 1 · Jacket",
    badge: "Score + price fix",
    initial: {
      title: "Nice jacket",
      category: "Clothing",
      condition: "Used - Like New",
      shortDescription: "A nice jacket for sale. Featuring Nice jacket.",
      fullDescription:
        "It is a jacket that you can wear. Key points: Nice jacket, Looks great. Colour: Black, Size: M, Clothing item.",
      keyFeatures: ["Nice jacket", "Looks great", "Colour: Black", "Size: M"],
      tags: [],
      price: "₹4,500",
      currency: "INR",
      pricingNote: "",
    },
    fixes: {
      title: "Men's Matte Black Tailored Casual Jacket (Size M, Like New)",
      shortDescription:
        "Clean matte-black casual jacket in Size M — minimal wear, crisp stitching, ready for everyday layering.",
      fullDescription:
        "Well-kept matte-black men's casual jacket in Size M. Lightly worn with clean seams, smooth zip closure, and zero stains or fading. Ideal for daily wear or evening layering.",
      keyFeatures: [
        "Size M regular tailored fit",
        "Matte black wrinkle-resistant outer shell",
        "Smooth full-front zipper & side pockets",
        "Like-new condition with zero stains or tears",
      ],
      tags: ["black jacket", "mens jacket", "size m", "casual outerwear", "winter wear"],
      price: "₹4,200 – ₹5,200",
      pricingNote:
        "Estimated resale range in INR based on condition and fabric finish.",
    },
  },

  headphones: {
    id: "headphones",
    label: "Sample 2 · Headphones",
    badge: "Live copy rewrite",
    initial: {
      title: "black headphones working",
      category: "Electronics",
      condition: "Used - Good",
      shortDescription: "Selling old headphones. Works fine.",
      fullDescription:
        "Good headphones for music. Battery works. Comes with wire.",
      keyFeatures: ["Black colour", "Works well"],
      tags: [],
      price: "₹9,500",
      currency: "INR",
      pricingNote: "",
    },
    fixes: {
      title:
        "Sony WH-1000XM4 Wireless Noise-Cancelling Headphones (Matte Black)",
      shortDescription:
        "Sony WH-1000XM4 ANC over-ear headphones in Matte Black — 30-hr battery, dual-device Bluetooth, carry case & USB-C cable included.",
      fullDescription:
        "Well-maintained Sony WH-1000XM4 wireless over-ear headphones in Matte Black. Features Active Noise Cancellation, plush memory-foam earcups, multipoint Bluetooth pairing, and up to 30 hours of battery life. Tested and working cleanly; includes original hard carry case, USB-C charging cable, and 3.5mm audio cable.",
      keyFeatures: [
        "Active Noise Cancellation (ANC) with Ambient Sound mode",
        "Up to 30-hour battery life with quick USB-C charging",
        "Multipoint Bluetooth pairing for laptop & phone",
        "Includes hard carry case, USB-C & 3.5mm cables",
      ],
      tags: [
        "sony wh-1000xm4",
        "wireless headphones",
        "anc headphones",
        "bluetooth over-ear",
        "noise cancelling",
        "matte black",
      ],
      price: "₹9,500 – ₹11,800",
      pricingNote:
        "Estimated for used Sony WH-1000XM4 in good condition with accessories; adjust based on earpad wear.",
    },
  },
};
