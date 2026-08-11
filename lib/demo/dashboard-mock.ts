/**
 * Dev/test-only mock data for the logged-in dashboard. None of the matching,
 * messaging, visitor, or horoscope-compatibility APIs exist on the backend yet,
 * so these fixed arrays stand in until a real API is wired up.
 */

export interface MatchProfile {
  id: string;
  name: string;
  age: number;
  height: string;
  education: string;
  profession: string;
  salary: string;
  location: string;
  religion: string;
  community: string;
  subCaste: string;
  star: string;
  rasi: string;
  compatibility: number;
  verified: boolean;
  premium: boolean;
  online: boolean;
  mutualInterest?: boolean;
  recentlyJoined?: boolean;
  addedOn: "Today" | "Yesterday" | "This Week";
}

const NAMES = [
  "Meena Sundaram",
  "Divya Krishnan",
  "Anitha Raj",
  "Sowmya Balaji",
  "Kavya Chandran",
  "Revathi Narayanan",
  "Lakshmi Prabhu",
  "Nithya Ramesh",
  "Priya Venkatesh",
  "Deepa Rajan",
  "Swathi Manoharan",
  "Gayathri Sekar",
];

const LOCATIONS = ["Chennai, TN", "Madurai, TN", "Coimbatore, TN", "Salem, TN", "Trichy, TN"];
const PROFESSIONS = ["Doctor", "Software Engineer", "Bank Manager", "Architect", "Professor"];

export const MOCK_MATCHES: MatchProfile[] = NAMES.map((name, i) => ({
  id: `match-${i + 1}`,
  name,
  age: 24 + (i % 6),
  height: `5' ${2 + (i % 4)}"`,
  education: ["B.E CSE", "M.B.B.S", "M.Com", "B.Arch", "M.A"][i % 5],
  profession: PROFESSIONS[i % PROFESSIONS.length],
  salary: `₹${6 + (i % 5)}L - ${9 + (i % 5)}L`,
  location: LOCATIONS[i % LOCATIONS.length],
  religion: "Hindu",
  community: ["Vanniyar", "Mudaliar", "Chettiar", "Naidu", "Gounder"][i % 5],
  subCaste: "—",
  star: ["Pooram", "Rohini", "Ashwini", "Bharani", "Uthiram"][i % 5],
  rasi: ["Simha", "Mesha", "Kanni", "Thulam", "Kataka"][i % 5],
  compatibility: 72 + ((i * 7) % 26),
  verified: i % 3 !== 0,
  premium: i % 2 === 0,
  online: i % 4 === 0,
  mutualInterest: i % 3 === 0,
  recentlyJoined: i % 4 === 1,
  addedOn: (["Today", "Yesterday", "This Week"] as const)[i % 3],
}));

export interface VisitorEntry {
  id: string;
  name: string;
  location: string;
  timeAgo: string;
}

export const MOCK_VISITORS: VisitorEntry[] = [
  { id: "v1", name: "Karthik Subramanian", location: "Chennai, TN", timeAgo: "12 minutes ago" },
  { id: "v2", name: "Vignesh Iyer", location: "Bengaluru, KA", timeAgo: "2 hours ago" },
  { id: "v3", name: "Arun Prasad", location: "Madurai, TN", timeAgo: "Yesterday" },
  { id: "v4", name: "Senthil Kumar", location: "Coimbatore, TN", timeAgo: "2 days ago" },
];

export type NotificationType =
  | "Interest Received"
  | "Interest Accepted"
  | "Profile Viewed"
  | "Photo Request"
  | "Horoscope Match"
  | "Subscription Reminder"
  | "System";

export interface NotificationEntry {
  id: string;
  type: NotificationType;
  message: string;
  timeAgo: string;
  unread: boolean;
}

export const MOCK_NOTIFICATIONS: NotificationEntry[] = [
  { id: "n1", type: "Interest Received", message: "Karthik Subramanian expressed interest in your profile", timeAgo: "10m ago", unread: true },
  { id: "n2", type: "Interest Accepted", message: "Vignesh Iyer accepted your interest", timeAgo: "1h ago", unread: true },
  { id: "n3", type: "Profile Viewed", message: "3 new profile views today", timeAgo: "3h ago", unread: true },
  { id: "n4", type: "Photo Request", message: "Arun Prasad requested access to your private photos", timeAgo: "Yesterday", unread: false },
  { id: "n5", type: "Horoscope Match", message: "New 8/10 horoscope match found", timeAgo: "Yesterday", unread: false },
  { id: "n6", type: "Subscription Reminder", message: "Your Gold membership renews in 12 days", timeAgo: "2 days ago", unread: false },
  { id: "n7", type: "System", message: "Profile verification documents approved", timeAgo: "3 days ago", unread: false },
];

export interface MessageEntry {
  id: string;
  name: string;
  snippet: string;
  timeAgo: string;
  unread: number;
  online: boolean;
}

export const MOCK_MESSAGES: MessageEntry[] = [
  { id: "m1", name: "Karthik Subramanian", snippet: "Hi, I really liked your profile...", timeAgo: "5m", unread: 2, online: true },
  { id: "m2", name: "Vignesh Iyer", snippet: "Thank you for accepting my interest!", timeAgo: "1h", unread: 0, online: false },
  { id: "m3", name: "Arun Prasad", snippet: "Could we schedule a call this weekend?", timeAgo: "Yesterday", unread: 0, online: true },
];

export const HOROSCOPE_MOCK = {
  today: "A favorable day for new connections — Venus transits your 7th house, boosting relationship prospects.",
  luckyColor: "Rose Pink",
  luckyNumber: 7,
  marriagePrediction: "Strong marriage yoga indicated between 2026–2027 as per current Dasa period.",
  planetaryTransit: "Jupiter transiting Rasi — favorable for partnership decisions.",
  currentDasa: "Venus Mahadasa / Mercury Bhukti",
  marriageTiming: "Likely within the next 8–14 months",
};
