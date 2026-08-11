/**
 * Dev/test-only mock data backing the dashboard module pages (membership,
 * interests, search, profile activity, wedding services, etc). None of these
 * domains have real backend services yet — see docs/MICROSERVICES_ARCHITECTURE.md.
 * Mirrors the style of dashboard-mock.ts until real APIs land.
 */

import { MOCK_MATCHES, type MatchProfile } from "./dashboard-mock";

// ---------------------------------------------------------------------------
// Membership
// ---------------------------------------------------------------------------

export interface MembershipPlan {
  id: string;
  name: "Silver" | "Gold" | "Diamond" | "Rose Gold";
  price: string;
  duration: string;
  contacts: string;
  highlight?: boolean;
  features: string[];
}

export const MEMBERSHIP_PLANS: MembershipPlan[] = [
  { id: "silver", name: "Silver", price: "₹2,999", duration: "3 months", contacts: "30 contacts", features: ["View contact details", "Send interests", "Basic search filters"] },
  { id: "gold", name: "Gold", price: "₹6,999", duration: "6 months", contacts: "75 contacts", highlight: true, features: ["Everything in Silver", "Priority profile visibility", "Advanced search filters", "Chat support"] },
  { id: "diamond", name: "Diamond", price: "₹12,999", duration: "12 months", contacts: "150 contacts", features: ["Everything in Gold", "Dedicated relationship manager", "Horoscope matching", "Unlimited messaging"] },
  { id: "rose-gold", name: "Rose Gold", price: "₹24,999", duration: "12 months", contacts: "Unlimited contacts", features: ["Everything in Diamond", "Elite matchmaking assistance", "Profile spotlight", "Verified premium badge"] },
];

export const MEMBERSHIP_BENEFITS = [
  "Unlimited interests & messages",
  "Priority profile visibility in search results",
  "Advanced horoscope compatibility matching",
  "Verified contact details access",
  "Ad-free browsing experience",
  "Dedicated customer support",
];

export interface PaymentRecord {
  id: string;
  date: string;
  plan: string;
  amount: string;
  status: "Paid" | "Refunded" | "Failed";
  invoiceId: string;
}

export const PAYMENT_HISTORY: PaymentRecord[] = [
  { id: "p1", date: "12 Jan 2026", plan: "Gold — 6 months", amount: "₹6,999", status: "Paid", invoiceId: "INV-20260112" },
  { id: "p2", date: "18 Jul 2025", plan: "Silver — 3 months", amount: "₹2,999", status: "Paid", invoiceId: "INV-20250718" },
  { id: "p3", date: "02 Apr 2025", plan: "Add-on: Horoscope Report", amount: "₹499", status: "Paid", invoiceId: "INV-20250402" },
];

// ---------------------------------------------------------------------------
// Interests
// ---------------------------------------------------------------------------

export interface InterestEntry {
  id: string;
  profile: MatchProfile;
  status: "Pending" | "Accepted" | "Declined";
  direction: "received" | "sent";
  sentOn: string;
}

function buildInterests(direction: "received" | "sent", offset: number): InterestEntry[] {
  const statuses: InterestEntry["status"][] = ["Pending", "Accepted", "Declined"];
  return MOCK_MATCHES.slice(offset, offset + 5).map((profile, i) => ({
    id: `${direction}-${profile.id}`,
    profile,
    status: statuses[i % statuses.length],
    direction,
    sentOn: ["Today", "Yesterday", "2 days ago", "Last week", "3 weeks ago"][i % 5],
  }));
}

export const RECEIVED_INTERESTS = buildInterests("received", 0);
export const SENT_INTERESTS = buildInterests("sent", 2);
export const ALL_INTERESTS = [...RECEIVED_INTERESTS, ...SENT_INTERESTS];

// ---------------------------------------------------------------------------
// Messages
// ---------------------------------------------------------------------------

export interface ArchivedMessage {
  id: string;
  name: string;
  snippet: string;
  archivedOn: string;
}

export const ARCHIVED_MESSAGES: ArchivedMessage[] = [
  { id: "a1", name: "Suresh Kumar", snippet: "All the best for your search!", archivedOn: "3 weeks ago" },
  { id: "a2", name: "Priya Venkatesh", snippet: "Nice speaking with you, take care.", archivedOn: "1 month ago" },
];

// ---------------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------------

export interface SavedSearch {
  id: string;
  name: string;
  criteria: string;
  newMatches: number;
}

export const SAVED_SEARCHES: SavedSearch[] = [
  { id: "s1", name: "Chennai Software Professionals", criteria: "Age 26-32 • Chennai • B.E/B.Tech • Hindu", newMatches: 6 },
  { id: "s2", name: "Doctors — Tamil Nadu", criteria: "Age 27-33 • Tamil Nadu • M.B.B.S/M.D", newMatches: 2 },
  { id: "s3", name: "Same Star / Rasi Match", criteria: "Rohini/Bharani • Mesha/Simha", newMatches: 4 },
];

export const RECENTLY_SEARCHED_PROFILES = MOCK_MATCHES.slice(0, 6);

// ---------------------------------------------------------------------------
// Profile activity
// ---------------------------------------------------------------------------

export const PROFILE_VIEWERS = MOCK_MATCHES.slice(1, 7);
export const SHORTLISTED_ME = MOCK_MATCHES.slice(2, 6);
export const MY_SHORTLIST = MOCK_MATCHES.slice(0, 5);
export const PROFILES_I_VIEWED = MOCK_MATCHES.slice(3, 8);
export const RECENTLY_VISITED = MOCK_MATCHES.slice(0, 4);

// ---------------------------------------------------------------------------
// Photo & horoscope
// ---------------------------------------------------------------------------

export interface AccessRequest {
  id: string;
  name: string;
  requestedOn: string;
  status: "Pending" | "Approved" | "Declined";
}

export const PHOTO_REQUESTS: AccessRequest[] = [
  { id: "pr1", name: "Karthik Subramanian", requestedOn: "2 hours ago", status: "Pending" },
  { id: "pr2", name: "Vignesh Iyer", requestedOn: "Yesterday", status: "Approved" },
  { id: "pr3", name: "Arun Prasad", requestedOn: "3 days ago", status: "Declined" },
];

export const HOROSCOPE_REQUESTS: AccessRequest[] = [
  { id: "hr1", name: "Senthil Kumar", requestedOn: "1 hour ago", status: "Pending" },
  { id: "hr2", name: "Ramesh Babu", requestedOn: "2 days ago", status: "Approved" },
];

// ---------------------------------------------------------------------------
// My profile
// ---------------------------------------------------------------------------

export interface ProfileSection {
  id: string;
  title: string;
  description: string;
  complete: boolean;
  progress: number;
}

export const PROFILE_SECTIONS: ProfileSection[] = [
  { id: "basic", title: "Basic Details", description: "Name, age, height, marital status", complete: true, progress: 100 },
  { id: "photos", title: "Manage Photos", description: "4 of 8 photos uploaded", complete: false, progress: 50 },
  { id: "horoscope", title: "Horoscope Details", description: "Star, Rasi, birth time & place", complete: true, progress: 100 },
  { id: "education", title: "Education", description: "Highest qualification & institution", complete: true, progress: 100 },
  { id: "career", title: "Career", description: "Profession, employer, income", complete: false, progress: 70 },
  { id: "family", title: "Family Details", description: "Parents, siblings, family type & values", complete: false, progress: 60 },
  { id: "lifestyle", title: "Lifestyle", description: "Diet, habits, hobbies & interests", complete: false, progress: 40 },
  { id: "preferences", title: "Partner Preferences", description: "Age, location, education criteria", complete: true, progress: 100 },
];

// ---------------------------------------------------------------------------
// Success stories
// ---------------------------------------------------------------------------

export interface SuccessStory {
  id: string;
  couple: string;
  location: string;
  marriedOn: string;
  quote: string;
  featured?: boolean;
}

export const SUCCESS_STORIES: SuccessStory[] = [
  { id: "ss1", couple: "Arjun & Meena", location: "Chennai", marriedOn: "Feb 2026", quote: "We found each other through the AI match suggestions — grateful doesn't cover it!", featured: true },
  { id: "ss2", couple: "Vignesh & Divya", location: "Coimbatore", marriedOn: "Dec 2025", quote: "The horoscope matching feature gave both families confidence from day one.", featured: true },
  { id: "ss3", couple: "Karthik & Anitha", location: "Madurai", marriedOn: "Oct 2025", quote: "Verified profiles made it easy to trust the process. Highly recommended.", featured: false },
  { id: "ss4", couple: "Prakash & Sowmya", location: "Salem", marriedOn: "Aug 2025", quote: "The relationship manager helped us stay focused on the right matches.", featured: false },
];

export const TESTIMONIALS = [
  { id: "t1", name: "Lakshmi R.", text: "Best matrimony experience — genuine profiles and great support team." },
  { id: "t2", name: "Ganesh M.", text: "Found my life partner within 4 months of joining. Truly grateful." },
  { id: "t3", name: "Revathi N.", text: "The privacy controls made me feel safe sharing my details." },
];

export const SUCCESS_STATS = [
  { label: "Marriages facilitated", value: "48,500+" },
  { label: "Verified profiles", value: "2.1M+" },
  { label: "Avg. days to match", value: "97" },
  { label: "Cities covered", value: "620+" },
];

// ---------------------------------------------------------------------------
// Wedding services
// ---------------------------------------------------------------------------

export interface Vendor {
  id: string;
  name: string;
  category: string;
  location: string;
  rating: number;
  priceRange: string;
}

function makeVendors(category: string, names: string[]): Vendor[] {
  const locations = ["Chennai", "Coimbatore", "Madurai", "Trichy", "Salem"];
  return names.map((name, i) => ({
    id: `${category.toLowerCase().replace(/\s+/g, "-")}-${i}`,
    name,
    category,
    location: locations[i % locations.length],
    rating: 4.2 + ((i * 3) % 8) / 10,
    priceRange: ["₹", "₹₹", "₹₹₹"][i % 3],
  }));
}

export const WEDDING_VENDORS: Record<string, Vendor[]> = {
  "Marriage Halls": makeVendors("Marriage Halls", ["Grand Sabha Mahal", "Sri Lakshmi Kalyana Mandapam", "The Royal Thirumana Nilayam"]),
  "Banquet Halls": makeVendors("Banquet Halls", ["Golden Palm Banquets", "Orchid Grand Banquet", "The Celebration Court"]),
  Photographers: makeVendors("Photographers", ["Frame & Story Studios", "Candid Moments Photography", "ShutterTales Weddings"]),
  Decorators: makeVendors("Decorators", ["Blossom Decor Co.", "Regal Events & Décor", "FloralCraft Weddings"]),
  "Makeup Artists": makeVendors("Makeup Artists", ["Glow Bridal Studio", "Timeless Beauty Makeovers", "Radiance Makeup Artistry"]),
  Caterers: makeVendors("Caterers", ["Tanjore Feast Caterers", "Royal Spice Catering", "Annapoorna Wedding Caterers"]),
  "Invitation Services": makeVendors("Invitation Services", ["Elegant Invites Studio", "Paperie & Co.", "Digital Kalyanam Cards"]),
};

export const MUHURTHAM_DATES = [
  { id: "m1", date: "14 Feb 2026", tithi: "Panchami", nakshatra: "Rohini", rating: "Excellent" },
  { id: "m2", date: "22 Feb 2026", tithi: "Trayodashi", nakshatra: "Uthiram", rating: "Good" },
  { id: "m3", date: "05 Mar 2026", tithi: "Dashami", nakshatra: "Hastam", rating: "Excellent" },
  { id: "m4", date: "19 Apr 2026", tithi: "Saptami", nakshatra: "Anusham", rating: "Good" },
];

// ---------------------------------------------------------------------------
// Additional services
// ---------------------------------------------------------------------------

export const ADDITIONAL_SERVICES = [
  { id: "astro", title: "Astrology Consultation", description: "1-on-1 session with certified astrologers for horoscope matching & muhurtham selection.", price: "From ₹999/session" },
  { id: "elite", title: "Elite Matrimony", description: "Curated matches for HNI & professionally distinguished members, fully confidential.", price: "Custom pricing" },
  { id: "assisted", title: "Assisted Matrimony", description: "A dedicated relationship manager sources, screens, and coordinates matches for you.", price: "From ₹19,999" },
  { id: "counselling", title: "Relationship Counselling", description: "Pre-marital counselling with licensed therapists to build a strong foundation.", price: "From ₹1,499/session" },
  { id: "premium-match", title: "Premium Matchmaking", description: "High-touch matchmaking combining AI recommendations with human expert review.", price: "From ₹9,999" },
];

// ---------------------------------------------------------------------------
// Safety & trust
// ---------------------------------------------------------------------------

export const SAFETY_STATUS = {
  mobileVerified: true,
  idVerified: false,
  emailVerified: true,
};

export const BLOCKED_USERS = [
  { id: "b1", name: "Unknown Profile #4521", blockedOn: "2 weeks ago" },
];

export const SAFE_MATRIMONY_GUIDELINES = [
  "Never share bank details, OTPs, or passwords with any match.",
  "Meet in public places for the first few in-person meetings.",
  "Report profiles requesting money or unusually personal information early.",
  "Verify education/career claims through mutual conversation before committing.",
  "Use in-app chat until you're comfortable sharing personal contact details.",
];

// ---------------------------------------------------------------------------
// Help & support
// ---------------------------------------------------------------------------

export const SUPPORT_FAQS = [
  { id: "f1", q: "How do I upgrade my membership?", a: "Go to Membership → Upgrade Membership and choose a plan that fits your needs." },
  { id: "f2", q: "How is my profile verified?", a: "Upload a government ID under Safety & Trust → ID Verification; our team reviews it within 24 hours." },
  { id: "f3", q: "Can I hide my profile from specific members?", a: "Yes, use Privacy Controls under My Profile → Privacy Settings to block visibility by community or location." },
  { id: "f4", q: "How do I cancel auto-renewal?", a: "Go to Membership → Membership Status and toggle off auto-renewal." },
];

export const SUPPORT_TICKETS = [
  { id: "tk1", subject: "Payment not reflected", status: "Open", updatedOn: "Today" },
  { id: "tk2", subject: "Unable to upload horoscope PDF", status: "Resolved", updatedOn: "5 days ago" },
];

// ---------------------------------------------------------------------------
// Company / Legal / Community
// ---------------------------------------------------------------------------

export const COMPANY_LINKS = [
  { id: "about", title: "About Us", description: "Our mission to bring families together with trust and care since 2010." },
  { id: "awards", title: "Awards", description: "Recognized as India's Most Trusted Matrimony Platform, 2023 & 2025." },
  { id: "careers", title: "Careers", description: "Join our team — 40+ open roles across engineering, product, and support." },
  { id: "media", title: "Media", description: "Press coverage, brand assets, and media contact information." },
  { id: "blog", title: "Blog", description: "Wedding planning tips, relationship advice, and community stories." },
  { id: "news", title: "News", description: "Latest company announcements and platform updates." },
];

export const LEGAL_DOCS = [
  { id: "terms", title: "Terms & Conditions", updated: "1 Jan 2026" },
  { id: "privacy", title: "Privacy Policy", updated: "1 Jan 2026" },
  { id: "refund", title: "Refund Policy", updated: "15 Nov 2025" },
  { id: "cookies", title: "Cookie Policy", updated: "15 Nov 2025" },
];

export const COMMUNITY_POSTS = [
  { id: "cp1", type: "Marriage Tip", title: "5 Questions to Ask Before Meeting a Match", timeAgo: "2 days ago" },
  { id: "cp2", type: "Relationship Article", title: "Building Trust in the First Few Months", timeAgo: "1 week ago" },
  { id: "cp3", type: "Blog", title: "How Horoscope Matching Actually Works", timeAgo: "2 weeks ago" },
  { id: "cp4", type: "Community Event", title: "Chennai Meetup — Verified Members Mixer", timeAgo: "3 weeks ago" },
];

export const SOCIAL_LINKS = [
  { id: "instagram", label: "Instagram" },
  { id: "facebook", label: "Facebook" },
  { id: "youtube", label: "YouTube" },
  { id: "linkedin", label: "LinkedIn" },
];
