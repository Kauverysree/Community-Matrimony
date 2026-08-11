export interface Plan {
  id: string;
  name: string;
  price: number;
  duration: string;
  contactLimit: string;
  chatLimit: string;
  profileVisibility: string;
  featuredListing: boolean;
  features: string[];
  enabled: boolean;
  subscribers: number;
}

export const PLANS: Plan[] = [
  {
    id: "free",
    name: "Free",
    price: 0,
    duration: "Lifetime",
    contactLimit: "0 contacts",
    chatLimit: "No chat access",
    profileVisibility: "Basic search only",
    featuredListing: false,
    features: ["Create profile", "Browse matches", "Limited search filters"],
    enabled: true,
    subscribers: 4210,
  },
  {
    id: "silver",
    name: "Silver",
    price: 1499,
    duration: "3 Months",
    contactLimit: "25 contacts",
    chatLimit: "50 chats / month",
    profileVisibility: "Standard visibility",
    featuredListing: false,
    features: ["Everything in Free", "View contact numbers", "Advanced filters", "Email support"],
    enabled: true,
    subscribers: 1240,
  },
  {
    id: "gold",
    name: "Gold",
    price: 4999,
    duration: "6 Months",
    contactLimit: "100 contacts",
    chatLimit: "Unlimited chats",
    profileVisibility: "Priority visibility",
    featuredListing: true,
    features: ["Everything in Silver", "Featured in search", "Horoscope matching", "Priority support"],
    enabled: true,
    subscribers: 780,
  },
  {
    id: "diamond",
    name: "Diamond",
    price: 9999,
    duration: "12 Months",
    contactLimit: "Unlimited contacts",
    chatLimit: "Unlimited chats",
    profileVisibility: "Top visibility",
    featuredListing: true,
    features: ["Everything in Gold", "Relationship manager", "Verified badge priority", "Profile boost x3"],
    enabled: true,
    subscribers: 340,
  },
  {
    id: "vip",
    name: "VIP",
    price: 19999,
    duration: "12 Months",
    contactLimit: "Unlimited contacts",
    chatLimit: "Unlimited chats",
    profileVisibility: "Homepage spotlight",
    featuredListing: true,
    features: ["Everything in Diamond", "Dedicated matchmaker", "Personal consultation", "Event invitations"],
    enabled: false,
    subscribers: 118,
  },
];
