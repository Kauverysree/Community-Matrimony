"use client";

import { useUIStore } from "@/lib/stores/ui-store";

interface OpenLoginModalButtonProps {
  className?: string;
  children: React.ReactNode;
}

export function OpenLoginModalButton({ className, children }: OpenLoginModalButtonProps) {
  const openLoginModal = useUIStore((state) => state.openLoginModal);

  return (
    <button type="button" onClick={openLoginModal} className={className}>
      {children}
    </button>
  );
}
