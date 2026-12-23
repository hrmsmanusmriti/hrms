import { getRatingScaleLabel } from "../utils/performanceLabels";
import styles from "./RatingScalePicker.module.css";

function RatingScalePicker({
  scale,
  value,
  onChange,
  disabled = false,
  emptyLabel = "Not rated yet",
}) {
  const min = Number(scale?.minValue ?? 1);
  const max = Number(scale?.maxValue ?? 5);
  const labelsMap = new Map(
    (scale?.labels || []).map((item) => [Number(item.value), item.label]),
  );

  if (disabled) {
    return (
      <div className={styles.readOnlyValue}>
        {value !== null && value !== undefined && value !== ""
          ? getRatingScaleLabel(scale, value)
          : emptyLabel}
      </div>
    );
  }

  const values = [];
  for (let v = min; v <= max; v += 1) {
    values.push(v);
  }

  const numericValue =
    value !== null && value !== undefined && value !== "" ? Number(value) : null;

  return (
    <div className={styles.wrapper}>
      <div className={styles.options} role="radiogroup">
        {values.map((v) => {
          const isSelected = numericValue === v;
          const labelText = labelsMap.get(v);
          return (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={isSelected}
              className={`${styles.optionBtn} ${isSelected ? styles.selected : ""}`}
              onClick={() => onChange(String(v))}
            >
              <span className={styles.optionNum}>{v}</span>
              {labelText ? (
                <span className={styles.optionText}>{labelText}</span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default RatingScalePicker;
