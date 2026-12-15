import { Trash2 } from "lucide-react";

import buttonStyles from "./Buttons.module.css";
import Modal from "./Modal";
import styles from "./ConfirmDialog.module.css";

function ConfirmDialog({
  title,
  message,
  confirmLabel = "Delete",
  onCancel,
  onConfirm,
}) {
  return (
    <Modal
      title={title}
      icon={Trash2}
      size="small"
      onClose={onCancel}
      footer={
        <>
          <button
            type="button"
            className={`${buttonStyles.button} ${buttonStyles.secondary}`}
            onClick={onCancel}
          >
            Cancel
          </button>

          <button
            type="button"
            className={`${buttonStyles.button} ${buttonStyles.danger}`}
            onClick={onConfirm}
          >
            <Trash2 size={15} />
            {confirmLabel}
          </button>
        </>
      }
    >
      <p className={styles.message}>{message}</p>
    </Modal>
  );
}

export default ConfirmDialog;
