import { AdminGuard } from "@/components/auth/admin-guard";
import { CreateMemberForm } from "@/components/auth/CreateMemberForm";
import { SiteHeader } from "@/components/layout/SiteHeader";
import styles from "./login.module.css";

export default function CreateMemberPage() {
  return (
    <AdminGuard>
      <main className={styles.page}>
        <SiteHeader tagline="Community office admin tools" />

        {/* Hero */}
        <section className={styles.hero}>
          <div className={styles.heroGrid}>
            {/* Left */}
            <div className={styles.left}>
              <h1 className={styles.heading}>
                The biggest and most trusted
                <br />
                Community Matrimony service
              </h1>

              <p className={styles.subtext}>
                Meet verified brides and grooms from trusted families. Find your perfect life partner based on
                interests, profession and family values.
              </p>
            </div>

            {/* Right */}
            <div className={styles.right}>
              <div className={styles.card}>
                <div className={styles.cardHeader}>
                  <h2 className={styles.cardHeaderTitle}>Create Member Profile</h2>
                </div>

                <div className={styles.cardBody}>
                  <h3 className={styles.cardTitle}>Add a new community member</h3>

                  <CreateMemberForm />

                  <p className={styles.termsText}>
                    New members can sign in immediately with the email and temporary password set above.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
    </AdminGuard>
  );
}
