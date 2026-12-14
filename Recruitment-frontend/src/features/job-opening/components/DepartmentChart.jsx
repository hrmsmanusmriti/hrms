
import styles from "../components/DepartmentChart.module.css";

const departments = [
  { name: "IT", value: 15 },
  { name: "HR", value: 8 },
  { name: "Finance", value: 6 },
  { name: "Operations", value: 5 },
  { name: "Marketing", value: 4 },
];

function DepartmentChart() {
  return (
    <section className={styles.panel}>
      <h3>Openings by Department</h3>

      <div className={styles.barChart}>
        {departments.map((department) => (
          <div className={styles.barColumn} key={department.name}>
            <strong>{department.value}</strong>

            <div className={styles.barTrack}>
              <div
                className={styles.bar}
                style={{
                  height: `${(department.value / 16) * 100}%`,
                }}
              />
            </div>

            <span>{department.name}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

export default DepartmentChart;
