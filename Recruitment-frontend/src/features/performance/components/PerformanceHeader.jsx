import styles from "./PerformanceHeader.module.css";

function PerformanceHeader({ icon: Icon, title, description, actions }) {
  return (
    <header className={styles.heading}>
      <div className={styles.titleBlock}>
        <div className={styles.titleRow}>
          {Icon ? (
            <span className={styles.icon}>
              <Icon size={21} />
            </span>
          ) : null}

          <h1>{title}</h1>
        </div>

        {description ? <p className={styles.description}>{description}</p> : null}
      </div>

      {actions ? <div className={styles.actions}>{actions}</div> : null}
    </header>
  );
}

export default PerformanceHeader;
