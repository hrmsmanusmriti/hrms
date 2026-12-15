import { Sparkles } from "lucide-react";

import PerformanceHeader from "./PerformanceHeader";
import styles from "./PlaceholderPage.module.css";

function PlaceholderPage({ icon: Icon, title, description, summary, planned = [] }) {
  return (
    <main className={styles.page}>
      <PerformanceHeader icon={Icon} title={title} description={description} />

      <section className={styles.panel}>
        <span className={styles.iconTile}>
          <Icon size={28} />
        </span>

        <span className={styles.badge}>
          <Sparkles size={13} />
          Coming soon
        </span>

        <h2 className={styles.title}>{title} is on the way</h2>

        <p className={styles.summary}>
          {summary ||
            "This part of the HR Performance module is being prepared. The page is ready and will be enabled in an upcoming release."}
        </p>

        {planned.length > 0 ? (
          <ul className={styles.plannedList}>
            {planned.map((item) => (
              <li key={item}>
                <span className={styles.bullet} aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        ) : null}

        <p className={styles.note}>
          No data is available yet. Use the navigation on the left to switch
          between performance pages.
        </p>
      </section>
    </main>
  );
}

export default PlaceholderPage;
