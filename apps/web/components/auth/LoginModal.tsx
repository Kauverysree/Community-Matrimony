"use client";

import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";

import { LoginCard } from "@/components/auth/LoginCard";
import { useUIStore } from "@/lib/stores/ui-store";

/**
 * Sign-in dialog used from pages that still show the site header (register,
 * forgot-password, …). The landing page renders the same LoginCard inline.
 * The card is inside `{isOpen && …}` so it mounts fresh on every open, which
 * is what clears the form, errors and OTP step between uses.
 */
export function LoginModal() {
  const isOpen = useUIStore((state) => state.isLoginModalOpen);
  const closeLoginModal = useUIStore((state) => state.closeLoginModal);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") closeLoginModal();
    }
    if (isOpen) document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, closeLoginModal]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="login-modal-title"
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-wed-mulberry/45 px-4 py-6 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={(event) => {
            if (event.target === event.currentTarget) closeLoginModal();
          }}
        >
          <motion.div
            className="flex w-full justify-center"
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
          >
            <LoginCard onClose={closeLoginModal} onSignedIn={closeLoginModal} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
