export interface CommunityAdmin {
  id: string;
  fullName: string;
  email: string;
  mobile: string;
  religion: string;
  community: string;
  subCommunity: string;
  state: string;
  district: string;
  city: string;
  officeCode: string;
  officeName: string;
  username: string;
  status: "active" | "inactive";
  createdOn: string;
}

export const COMMUNITY_ADMINS: CommunityAdmin[] = [
  {
    id: "ca-1",
    fullName: "Rekha Sundaram",
    email: "rekha.sundaram@communitymatrimony.com",
    mobile: "+91 98400 11223",
    religion: "Hindu",
    community: "Brahmin",
    subCommunity: "Iyer",
    state: "Tamil Nadu",
    district: "Chennai",
    city: "Chennai",
    officeCode: "CHN001",
    officeName: "Chennai Central Office",
    username: "rekha.chn",
    status: "active",
    createdOn: "2026-02-11",
  },
  {
    id: "ca-2",
    fullName: "Mohammed Faisal",
    email: "faisal.m@communitymatrimony.com",
    mobile: "+91 98450 22334",
    religion: "Muslim",
    community: "Sunni",
    subCommunity: "Rowther",
    state: "Tamil Nadu",
    district: "Trichy",
    city: "Trichy",
    officeCode: "TRY004",
    officeName: "Trichy Regional Office",
    username: "faisal.try",
    status: "active",
    createdOn: "2026-03-02",
  },
  {
    id: "ca-3",
    fullName: "Anitha Correya",
    email: "anitha.c@communitymatrimony.com",
    mobile: "+91 90030 44556",
    religion: "Christian",
    community: "Roman Catholic",
    subCommunity: "Latin Catholic",
    state: "Kerala",
    district: "Ernakulam",
    city: "Kochi",
    officeCode: "ERD003",
    officeName: "Ernakulam Office",
    username: "anitha.erd",
    status: "inactive",
    createdOn: "2026-01-20",
  },
  {
    id: "ca-4",
    fullName: "Suresh Naidu",
    email: "suresh.naidu@communitymatrimony.com",
    mobile: "+91 91000 55667",
    religion: "Hindu",
    community: "Naidu",
    subCommunity: "Balija",
    state: "Karnataka",
    district: "Bengaluru",
    city: "Bengaluru",
    officeCode: "BLR005",
    officeName: "Bengaluru South Office",
    username: "suresh.blr",
    status: "active",
    createdOn: "2026-04-18",
  },
];

export interface CommunityAdminAuditEntry {
  id: string;
  adminName: string;
  officeCode: string;
  action: string;
  detail: string;
  timestamp: string;
}

export const COMMUNITY_ADMIN_AUDIT_LOG: CommunityAdminAuditEntry[] = [
  { id: "caa-1", adminName: "Rekha Sundaram", officeCode: "CHN001", action: "Profile Created", detail: "Created bride profile CMB10221", timestamp: "2026-08-01 09:20" },
  { id: "caa-2", adminName: "Mohammed Faisal", officeCode: "TRY004", action: "Document Verified", detail: "Approved Aadhaar for CMG10098", timestamp: "2026-08-01 08:55" },
  { id: "caa-3", adminName: "Suresh Naidu", officeCode: "BLR005", action: "Login", detail: "Signed in from 103.21.44.12", timestamp: "2026-07-31 19:10" },
  { id: "caa-4", adminName: "Rekha Sundaram", officeCode: "CHN001", action: "Profile Approval", detail: "Approved profile CMB10187", timestamp: "2026-07-31 17:42" },
  { id: "caa-5", adminName: "Anitha Correya", officeCode: "ERD003", action: "Payment Updated", detail: "Marked payment PAY-3391 as refunded", timestamp: "2026-07-30 14:05" },
];
