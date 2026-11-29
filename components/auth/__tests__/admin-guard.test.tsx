import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";

import { AdminGuard } from "@/components/auth/admin-guard";
import { getAdminRoleLabel } from "@/lib/admin/role-labels";
import { useAuthStore, type AuthUser } from "@/lib/stores/auth-store";
import { useUIStore } from "@/lib/stores/ui-store";

// Covers the 1.3 remediation: AdminGuard's BYPASS_FOR_PREVIEW must default
// to off (real gating) so an unauthenticated visitor or an authenticated
// non-admin cannot reach admin content, while a real authenticated admin
// still can. Assumes NEXT_PUBLIC_ENABLE_DEMO_LOGIN is unset in the test
// environment, matching production/default builds.

const replace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
}));

function makeUser(roles: string[]): AuthUser {
  return {
    id: "user-1",
    email: "person@example.com",
    phone: null,
    is_active: true,
    is_email_verified: true,
    is_phone_verified: true,
    roles,
  };
}

function resetStores() {
  useAuthStore.setState({ user: null, accessToken: null, refreshToken: null, isInitialized: false });
  useUIStore.setState({ isLoginModalOpen: false });
}

describe("AdminGuard", () => {
  beforeEach(() => {
    replace.mockClear();
    resetStores();
  });

  it("blocks an unauthenticated visitor and redirects home", async () => {
    render(
      <AdminGuard>
        <div>Admin content</div>
      </AdminGuard>,
    );

    expect(screen.queryByText("Admin content")).not.toBeInTheDocument();
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));
    // The landing page is the sign-in screen; the guard must not pop the modal.
    expect(useUIStore.getState().isLoginModalOpen).toBe(false);
  });

  it("blocks an authenticated non-admin and redirects to /dashboard", async () => {
    useAuthStore.setState({ user: makeUser(["user"]), refreshToken: "some-refresh-token" });

    render(
      <AdminGuard>
        <div>Admin content</div>
      </AdminGuard>,
    );

    expect(screen.queryByText("Admin content")).not.toBeInTheDocument();
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/dashboard"));
  });

  it("allows a real authenticated admin through with no redirect", () => {
    useAuthStore.setState({ user: makeUser(["admin"]), refreshToken: "some-refresh-token" });

    render(
      <AdminGuard>
        <div>Admin content</div>
      </AdminGuard>,
    );

    expect(screen.getByText("Admin content")).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it("labels a super admin account as Super Admin and plain admin as Admin", () => {
    expect(getAdminRoleLabel(["super_admin"])).toBe("Super Admin");
    expect(getAdminRoleLabel(["admin"])).toBe("Admin");
    expect(getAdminRoleLabel([])).toBe("Admin");
  });
});
