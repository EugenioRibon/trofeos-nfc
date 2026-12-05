import { t } from "@/lib/i18n";
import { logoUrl, sponsorLogoUrl } from "@/lib/media/urls";
import styles from "./Brand.module.css";

export interface BrandProps {
  organization: { id: string; name: string; logoKey: string | null };
  sponsors: { id: string; name: string; logoKey: string | null }[];
}

/** Marca del organizador y patrocinadores, discretos, al final de la página. */
export function Brand({ organization, sponsors }: BrandProps) {
  const labels = t.public.award;
  return (
    <footer className={styles.brand}>
      <div className={styles.organizer}>
        <p className="caps">{labels.organizedBy}</p>
        <div className={styles.orgRow}>
          {organization.logoKey ? (
            <img
              src={logoUrl(organization.id)}
              alt=""
              width={40}
              height={40}
              className={styles.orgLogo}
            />
          ) : null}
          <span className={styles.orgName}>{organization.name}</span>
        </div>
      </div>
      {sponsors.length > 0 ? (
        <div className={styles.sponsors}>
          <p className="caps">{labels.sponsorsLabel}</p>
          <ul className={styles.sponsorList}>
            {sponsors.map((s) => (
              <li key={s.id} className={styles.sponsor}>
                {s.logoKey ? (
                  <img
                    src={sponsorLogoUrl(s.id)}
                    alt={s.name}
                    height={28}
                    className={styles.sponsorLogo}
                  />
                ) : (
                  <span>{s.name}</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </footer>
  );
}
