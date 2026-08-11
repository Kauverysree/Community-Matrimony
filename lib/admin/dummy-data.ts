export type Gender = "bride" | "groom";
export type VerificationStatus = "verified" | "pending" | "rejected";
export type ProfileStatus = "active" | "inactive" | "suspended" | "pending_approval";
export type SubscriptionTier = "Free" | "Silver" | "Gold" | "Diamond" | "VIP";

export interface Profile {
  id: string;
  profileId: string;
  gender: Gender;
  name: string;
  age: number;
  dob: string;
  height: string;
  maritalStatus: string;
  community: string;
  religion: string;
  caste: string;
  subCaste: string;
  motherTongue: string;
  state: string;
  district: string;
  city: string;
  education: string;
  occupation: string;
  company: string;
  income: string;
  subscription: SubscriptionTier;
  verification: VerificationStatus;
  status: ProfileStatus;
  profileCompletion: number;
  horoscopeUploaded: boolean;
  aadhaarPending: boolean;
  panPending: boolean;
  photo: string;
  registeredOn: string;
  phone: string;
  email: string;
}

const FIRST_NAMES_F = [
  "Ananya", "Priya", "Divya", "Sneha", "Kavya", "Meera", "Lakshmi", "Swathi", "Deepika", "Anitha",
  "Nithya", "Pooja", "Ramya", "Shalini", "Vidya", "Harini", "Keerthana", "Bhavya", "Roja", "Sowmya",
];
const FIRST_NAMES_M = [
  "Arjun", "Karthik", "Vijay", "Suresh", "Ganesh", "Prakash", "Ramesh", "Naveen", "Aravind", "Dinesh",
  "Vikram", "Santhosh", "Manoj", "Kiran", "Bala", "Gokul", "Hari", "Praveen", "Rahul", "Sathish",
];
const LAST_NAMES = ["Sharma", "Iyer", "Reddy", "Nair", "Menon", "Pillai", "Rao", "Chettiar", "Naidu", "Gowda"];
const COMMUNITIES = ["Iyer", "Iyengar", "Nadar", "Mudaliar", "Chettiar", "Gounder", "Reddy", "Naidu", "Vanniyar", "Gowda"];
const RELIGIONS = ["Hindu", "Christian", "Muslim", "Sikh", "Jain"];
const STATES: Record<string, string[]> = {
  "Tamil Nadu": ["Chennai", "Coimbatore", "Madurai", "Trichy", "Salem"],
  Karnataka: ["Bengaluru", "Mysuru", "Hubli", "Mangaluru"],
  Kerala: ["Kochi", "Trivandrum", "Kozhikode"],
  "Andhra Pradesh": ["Vijayawada", "Visakhapatnam", "Guntur"],
  Telangana: ["Hyderabad", "Warangal"],
  Maharashtra: ["Mumbai", "Pune", "Nagpur"],
};
const EDUCATION = ["B.E CSE", "B.Tech IT", "MBA Finance", "M.Sc Nursing", "MBBS", "B.Com", "CA", "LLB", "M.Tech", "PhD Physics"];
const OCCUPATIONS = ["Software Engineer", "Doctor", "Chartered Accountant", "Bank Manager", "Government Officer", "Business Owner", "Professor", "Lawyer", "Architect", "Data Scientist"];
const SUBSCRIPTIONS: SubscriptionTier[] = ["Free", "Silver", "Gold", "Diamond", "VIP"];
const VERIFICATIONS: VerificationStatus[] = ["verified", "pending", "rejected"];
const STATUSES: ProfileStatus[] = ["active", "active", "active", "inactive", "suspended", "pending_approval"];

function seededRandom(seed: number) {
  let value = seed;
  return () => {
    value = (value * 9301 + 49297) % 233280;
    return value / 233280;
  };
}

function pick<T>(arr: T[], rnd: () => number): T {
  return arr[Math.floor(rnd() * arr.length)];
}

function buildProfile(index: number, gender: Gender): Profile {
  const rnd = seededRandom(index * 7919 + (gender === "bride" ? 13 : 31));
  const first = gender === "bride" ? pick(FIRST_NAMES_F, rnd) : pick(FIRST_NAMES_M, rnd);
  const last = pick(LAST_NAMES, rnd);
  const state = pick(Object.keys(STATES), rnd);
  const city = pick(STATES[state], rnd);
  const age = gender === "bride" ? 21 + Math.floor(rnd() * 12) : 25 + Math.floor(rnd() * 14);
  const year = new Date().getFullYear() - age;
  const heightCm = gender === "bride" ? 150 + Math.floor(rnd() * 20) : 162 + Math.floor(rnd() * 22);
  const registeredDaysAgo = Math.floor(rnd() * 400);
  const registeredOn = new Date(Date.now() - registeredDaysAgo * 86400000).toISOString();

  return {
    id: `${gender}-${index}`,
    profileId: `${gender === "bride" ? "CMB" : "CMG"}${String(10000 + index)}`,
    gender,
    name: `${first} ${last}`,
    age,
    dob: `${year}-0${1 + Math.floor(rnd() * 8)}-1${Math.floor(rnd() * 8)}`,
    height: `${Math.floor(heightCm / 30.48)}'${Math.round((heightCm % 30.48) / 2.54)}" (${heightCm}cm)`,
    maritalStatus: rnd() > 0.85 ? "Divorced" : "Never Married",
    community: pick(COMMUNITIES, rnd),
    religion: pick(RELIGIONS, rnd),
    caste: pick(COMMUNITIES, rnd),
    subCaste: pick(["Vadama", "Vathima", "Brahacharanam", "Ashtasahasram", "General"], rnd),
    motherTongue: pick(["Tamil", "Telugu", "Kannada", "Malayalam", "Hindi"], rnd),
    state,
    district: city,
    city,
    education: pick(EDUCATION, rnd),
    occupation: pick(OCCUPATIONS, rnd),
    company: pick(["TCS", "Infosys", "Wipro", "HCL", "Self Employed", "Govt of India", "Apollo Hospitals", "Zoho"], rnd),
    income: `₹${(3 + Math.floor(rnd() * 25))} LPA`,
    subscription: pick(SUBSCRIPTIONS, rnd),
    verification: pick(VERIFICATIONS, rnd),
    status: pick(STATUSES, rnd),
    profileCompletion: 40 + Math.floor(rnd() * 60),
    horoscopeUploaded: rnd() > 0.35,
    aadhaarPending: rnd() > 0.7,
    panPending: rnd() > 0.75,
    photo: `https://i.pravatar.cc/150?img=${(index % 70) + 1}`,
    registeredOn,
    phone: `+91 9${Math.floor(100000000 + rnd() * 899999999)}`,
    email: `${first.toLowerCase()}.${last.toLowerCase()}@example.com`,
  };
}

export const BRIDE_PROFILES: Profile[] = Array.from({ length: 86 }, (_, i) => buildProfile(i + 1, "bride"));
export const GROOM_PROFILES: Profile[] = Array.from({ length: 79 }, (_, i) => buildProfile(i + 1, "groom"));
export const ALL_PROFILES: Profile[] = [...BRIDE_PROFILES, ...GROOM_PROFILES];

export const DASHBOARD_STATS = {
  totalBrides: BRIDE_PROFILES.length + 3120,
  totalGrooms: GROOM_PROFILES.length + 2870,
  verifiedUsers: 4890,
  pendingVerification: 312,
  activeSubscribers: 2140,
  premiumMembers: 986,
  newRegistrations: 428,
  todaysRegistrations: 37,
  monthlyRevenue: 1284500,
  totalPayments: 6210,
  pendingPayments: 84,
  profileCompletionAvg: 78,
  horoscopeUploaded: 3654,
  aadhaarPending: 219,
  panPending: 268,
};

export const MONTHLY_REGISTRATIONS = [
  { month: "Jan", brides: 210, grooms: 190 },
  { month: "Feb", brides: 240, grooms: 205 },
  { month: "Mar", brides: 280, grooms: 250 },
  { month: "Apr", brides: 260, grooms: 230 },
  { month: "May", brides: 300, grooms: 275 },
  { month: "Jun", brides: 340, grooms: 300 },
  { month: "Jul", brides: 390, grooms: 330 },
  { month: "Aug", brides: 360, grooms: 320 },
  { month: "Sep", brides: 410, grooms: 355 },
  { month: "Oct", brides: 450, grooms: 390 },
  { month: "Nov", brides: 420, grooms: 370 },
  { month: "Dec", brides: 470, grooms: 410 },
];

export const REVENUE_TREND = [
  { month: "Jan", revenue: 820000 },
  { month: "Feb", revenue: 910000 },
  { month: "Mar", revenue: 875000 },
  { month: "Apr", revenue: 960000 },
  { month: "May", revenue: 1020000 },
  { month: "Jun", revenue: 1105000 },
  { month: "Jul", revenue: 1180000 },
  { month: "Aug", revenue: 1140000 },
  { month: "Sep", revenue: 1225000 },
  { month: "Oct", revenue: 1260000 },
  { month: "Nov", revenue: 1230000 },
  { month: "Dec", revenue: 1284500 },
];

export const GENDER_RATIO = [
  { name: "Brides", value: BRIDE_PROFILES.length + 3120 },
  { name: "Grooms", value: GROOM_PROFILES.length + 2870 },
];

export const SUBSCRIPTION_SALES = [
  { name: "Free", value: 4210 },
  { name: "Silver", value: 1240 },
  { name: "Gold", value: 780 },
  { name: "Diamond", value: 340 },
  { name: "VIP", value: 118 },
];

export const AGE_DISTRIBUTION = [
  { range: "18-24", count: 1120 },
  { range: "25-29", count: 2340 },
  { range: "30-34", count: 1680 },
  { range: "35-39", count: 860 },
  { range: "40-45", count: 410 },
  { range: "45+", count: 190 },
];

export const COMMUNITY_DISTRIBUTION = COMMUNITIES.slice(0, 7).map((c, i) => ({
  name: c,
  value: 900 - i * 95 + Math.round(Math.sin(i) * 40),
}));

export const STATE_DISTRIBUTION = Object.keys(STATES).map((s, i) => ({
  name: s,
  value: 1400 - i * 160,
}));

export interface ActivityItem {
  id: string;
  type: "registration" | "payment" | "approval" | "verification" | "premium";
  title: string;
  description: string;
  time: string;
  avatar: string;
}

export const RECENT_ACTIVITIES: ActivityItem[] = [
  { id: "1", type: "registration", title: "New Registration", description: "Ananya Sharma created a bride profile", time: "2 minutes ago", avatar: "https://i.pravatar.cc/100?img=5" },
  { id: "2", type: "payment", title: "Payment Received", description: "Karthik Iyer purchased Gold plan — ₹4,999", time: "18 minutes ago", avatar: "https://i.pravatar.cc/100?img=12" },
  { id: "3", type: "approval", title: "Profile Approved", description: "Divya Nair's profile approved by Admin Rekha", time: "42 minutes ago", avatar: "https://i.pravatar.cc/100?img=25" },
  { id: "4", type: "verification", title: "Verification Pending", description: "Vijay Reddy submitted Aadhaar for review", time: "1 hour ago", avatar: "https://i.pravatar.cc/100?img=33" },
  { id: "5", type: "premium", title: "New Premium User", description: "Sneha Menon upgraded to Diamond membership", time: "2 hours ago", avatar: "https://i.pravatar.cc/100?img=44" },
  { id: "6", type: "registration", title: "New Registration", description: "Prakash Rao created a groom profile", time: "3 hours ago", avatar: "https://i.pravatar.cc/100?img=51" },
  { id: "7", type: "payment", title: "Payment Received", description: "Meera Pillai renewed Silver plan — ₹1,499", time: "5 hours ago", avatar: "https://i.pravatar.cc/100?img=60" },
];

export function getProfilesByGender(gender: Gender): Profile[] {
  return gender === "bride" ? BRIDE_PROFILES : GROOM_PROFILES;
}

export function getProfileById(id: string): Profile | undefined {
  return ALL_PROFILES.find((p) => p.id === id);
}
