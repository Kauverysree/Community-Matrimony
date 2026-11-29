"use client";

import * as React from "react";
import { Loader2, ShieldAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { VerifyContactDialog } from "@/components/dashboard/profile/VerifyContactDialog";
import { EditProfileDialog } from "@/components/dashboard/profile/EditProfileDialog";
import { PhotoManagerDialog, selfieStatusLabel } from "@/components/dashboard/profile/PhotoManagerDialog";
import { ProfileCompletenessCard, ProfileHero, VERIFICATION_ICONS, type VerificationItem } from "@/components/dashboard/profile/ProfileHero";
import {
  AboutMeCard,
  EducationCareerCard,
  FamilyDetailsCard,
  PartnerPreferenceCard,
  PersonalSnapshotCard,
  ProfileActivityCard,
  QuickActionsCard,
  VerificationTiles,
} from "@/components/dashboard/profile/ProfileCards";
import { RecommendedMatchesCard } from "@/components/dashboard/profile/RecommendedMatchesCard";
import type { ProfileSectionKey } from "@/components/dashboard/profile/profile-fields";
import { getCurrentUser, type VerificationPurpose } from "@/lib/api/auth";
import { extractApiErrorMessage } from "@/lib/api/client";
import { getDashboardStats, type DashboardStats } from "@/lib/api/discovery";
import { getMyProfile, type ApiProfile } from "@/lib/api/profiles";
import { useAuthStore, type AuthUser } from "@/lib/stores/auth-store";
import { selectUnreadTotal, useChatStore } from "@/lib/stores/chat-store";

/**
 * The member's own profile. Every value on this page is read from the API:
 * the profile itself (GET /profiles/me), the account's verification flags
 * (GET /auth/me), activity counts (GET /profiles/me/dashboard-stats) and
 * recommendations (GET /profiles/discovery/recommendations). A field the
 * member has not filled shows "Not provided"; nothing is a sample value.
 */
export default function MyProfilePage() {
  const [profile, setProfile] = React.useState<ApiProfile | null>(null);
  const [authUser, setAuthUser] = React.useState<AuthUser | null>(null);
  const [stats, setStats] = React.useState<DashboardStats | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [reloadToken, setReloadToken] = React.useState(0);
  // The section stays set while the dialog closes, so its form does not
  // switch under the closing animation.
  const [editSection, setEditSection] = React.useState<ProfileSectionKey>("personal");
  const [editOpen, setEditOpen] = React.useState(false);
  const [photoDialogOpen, setPhotoDialogOpen] = React.useState(false);
  const [verifyPurpose, setVerifyPurpose] = React.useState<VerificationPurpose | null>(null);
  const setStoreProfile = useAuthStore((state) => state.setProfile);
  const unreadMessages = useChatStore(selectUnreadTotal);

  // Keep the shared auth-store copy (top bar avatar, dashboard cover) in step
  // with every edit made here.
  const applyProfile = React.useCallback(
    (next: ApiProfile) => {
      setProfile(next);
      setStoreProfile(next);
    },
    [setStoreProfile],
  );

  const openEdit = React.useCallback((section: ProfileSectionKey) => {
    setEditSection(section);
    setEditOpen(true);
  }, []);

  const refreshAuthUser = React.useCallback(() => {
    getCurrentUser().then(setAuthUser).catch(() => undefined);
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    Promise.all([getMyProfile(), getCurrentUser()])
      .then(([p, u]) => {
        if (cancelled) return;
        setProfile(p);
        setStoreProfile(p);
        setAuthUser(u);
        setLoadError(null);
      })
      .catch((error) => {
        if (!cancelled) setLoadError(extractApiErrorMessage(error, "Could not load your profile"));
      });
    // Activity counts are secondary: if they fail the rows stay on "…".
    getDashboardStats()
      .then((s) => {
        if (!cancelled) setStats(s);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [reloadToken, setStoreProfile]);

  if (loadError) {
    return (
      <div className="member-card flex flex-col items-center gap-3 p-10 text-center">
        <ShieldAlert className="h-6 w-6 text-member-muted" />
        <p className="text-sm text-member-muted">{loadError}</p>
        <Button variant="outline" onClick={() => setReloadToken((n) => n + 1)}>
          Retry
        </Button>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="flex flex-1 items-center justify-center py-24">
        <Loader2 className="h-5 w-5 animate-spin text-member-muted" />
      </div>
    );
  }

  const openPhoto = () => setPhotoDialogOpen(true);
  const emailVerified = !!authUser?.is_email_verified;
  const phoneVerified = !!authUser?.is_phone_verified;
  const hasPhone = !!authUser?.phone;

  const verifications: VerificationItem[] = [
    {
      key: "email",
      label: "Email",
      icon: VERIFICATION_ICONS.email,
      verified: emailVerified,
      status: emailVerified ? "Verified" : "Not verified",
      action: authUser ? { label: "Verify now", onClick: () => setVerifyPurpose("email_verification") } : undefined,
    },
    {
      key: "phone",
      label: "Phone",
      icon: VERIFICATION_ICONS.phone,
      verified: phoneVerified,
      status: phoneVerified ? "Verified" : hasPhone ? "Not verified" : "Not added",
      action: !authUser
        ? undefined
        : hasPhone
          ? { label: "Verify now", onClick: () => setVerifyPurpose("phone_verification") }
          : { label: "Add number", onClick: () => openEdit("contact") },
    },
    {
      key: "selfie",
      label: "Selfie",
      icon: VERIFICATION_ICONS.selfie,
      verified: profile.is_selfie_verified,
      status: selfieStatusLabel(profile),
      action: { label: profile.selfie_url ? "View photo" : "Capture now", onClick: openPhoto },
    },
  ];

  return (
    <div id="print-area" className="flex flex-col gap-3.5">
      {/* Row 1: who I am + how complete the profile is */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <ProfileHero profile={profile} verifications={verifications} onEditProfile={() => openEdit("personal")} onEditPhoto={openPhoto} />
        <ProfileCompletenessCard profile={profile} onOpenSection={openEdit} />
      </div>

      {/* Row 2: verification + shortcuts */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <VerificationTiles items={verifications} />
        <QuickActionsCard profile={profile} onEditProfile={() => openEdit("personal")} />
      </div>

      {/* Row 3 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,0.9fr)]">
        <PersonalSnapshotCard profile={profile} onEdit={openEdit} />
        <AboutMeCard profile={profile} onEdit={openEdit} />
        <div className="lg:col-span-2 xl:col-span-1">
          <ProfileActivityCard stats={stats} unreadMessages={unreadMessages} />
        </div>
      </div>

      {/* Row 4 */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 min-[87.5rem]:grid-cols-4">
        <EducationCareerCard profile={profile} onEdit={openEdit} />
        <FamilyDetailsCard profile={profile} onEdit={openEdit} />
        <PartnerPreferenceCard profile={profile} onEdit={openEdit} />
        <RecommendedMatchesCard />
      </div>

      <EditProfileDialog
        open={editOpen}
        section={editSection}
        profile={profile}
        onSectionChange={setEditSection}
        onClose={() => setEditOpen(false)}
        onSaved={applyProfile}
      />

      <PhotoManagerDialog open={photoDialogOpen} profile={profile} onClose={() => setPhotoDialogOpen(false)} onSaved={applyProfile} />

      {authUser && verifyPurpose && (
        <VerifyContactDialog
          open
          onOpenChange={(open) => !open && setVerifyPurpose(null)}
          userId={authUser.id}
          purpose={verifyPurpose}
          destination={verifyPurpose === "email_verification" ? authUser.email : authUser.phone}
          onVerified={refreshAuthUser}
        />
      )}
    </div>
  );
}
