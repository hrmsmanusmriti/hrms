import { useMemo, useState } from "react";
import {
  CircleAlert,
  FileSpreadsheet,
  Info,
  Plus,
  Save,
  Trash2,
} from "lucide-react";

import {
  createId,
  formatWeightage,
  roundWeightage,
  TARGET_WEIGHTAGE,
} from "../data/kraTemplates";
import buttonStyles from "./Buttons.module.css";
import Modal from "./Modal";
import styles from "./AppraisalTemplateFormModal.module.css";

function blankCompetency() {
  return {
    id: createId("comp"),
    competencyName: "",
    description: "",
    weightage: "",
  };
}

function blankQuestion() {
  return {
    id: createId("q"),
    questionText: "",
    targetRole: "BOTH",
    isMandatory: false,
  };
}

function AppraisalTemplateFormModal({
  template,
  ratingScales,
  onClose,
  onSave,
}) {
  const isEdit = Boolean(template);
  const [name, setName] = useState(template?.name || "");
  const [description, setDescription] = useState(template?.description || "");
  const [ratingScaleId, setRatingScaleId] = useState(
    template?.ratingScaleId
      ? String(template.ratingScaleId)
      : ratingScales[0]?.id
        ? String(ratingScales[0].id)
        : "",
  );
  const [kraWeightage, setKraWeightage] = useState(
    template ? String(template.kraWeightage) : "70",
  );
  const [competencyWeightage, setCompetencyWeightage] = useState(
    template ? String(template.competencyWeightage) : "30",
  );
  const [includeSelfReview, setIncludeSelfReview] = useState(
    template ? Boolean(template.includeSelfReview) : true,
  );
  const [includeManagerReview, setIncludeManagerReview] = useState(
    template ? Boolean(template.includeManagerReview) : true,
  );
  const [includeHrReview, setIncludeHrReview] = useState(
    template ? Boolean(template.includeHrReview) : true,
  );
  const [enablePeer360, setEnablePeer360] = useState(
    template ? Boolean(template.enablePeer360) : false,
  );
  const [competencies, setCompetencies] = useState(() =>
    template?.competencies?.length
      ? template.competencies.map((c) => ({
          ...c,
          weightage: String(c.weightage),
        }))
      : [blankCompetency()],
  );
  const [questions, setQuestions] = useState(() =>
    template?.questions?.length
      ? template.questions.map((q) => ({ ...q }))
      : [blankQuestion()],
  );
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const compTotal = useMemo(
    () =>
      roundWeightage(
        competencies.reduce((sum, c) => sum + (Number(c.weightage) || 0), 0),
      ),
    [competencies],
  );

  const kraPct = Number(kraWeightage) || 0;
  const compPct = Number(competencyWeightage) || 0;
  const splitBalanced = roundWeightage(kraPct + compPct) === TARGET_WEIGHTAGE;

  const pipelineLabels = [
    ...(includeSelfReview ? ["Self-Review"] : []),
    ...(includeManagerReview ? ["Manager Review"] : []),
    ...(includeHrReview ? ["HR Approval"] : []),
  ];
  // weightage Handling 
  const handleKraWeightChange = (val) => {
    setKraWeightage(val);
    const num = Number(val);
    if (Number.isFinite(num) && num >= 0 && num <= 100) {
      setCompetencyWeightage(String(roundWeightage(100 - num)));
    }
  };

  const handleCompWeightChange = (val) => {
    setCompetencyWeightage(val);
    const num = Number(val);
    if (Number.isFinite(num) && num >= 0 && num <= 100) {
      setKraWeightage(String(roundWeightage(100 - num)));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");

    const payload = {
      name: name.trim(),
      description: description.trim(),
      ratingScaleId: ratingScaleId ? Number(ratingScaleId) : undefined,
      kraWeightage: Number(kraWeightage),
      competencyWeightage: Number(competencyWeightage),
      includeSelfReview,
      includeManagerReview,
      includeHrReview,
      enablePeer360,
      competencies: competencies
        .filter((c) => c.competencyName.trim() || c.weightage !== "")
        .map((c) => ({
          competencyName: c.competencyName.trim(),
          description: (c.description || "").trim(),
          weightage: Number(c.weightage),
        })),
      questions: questions
        .filter((q) => q.questionText.trim())
        .map((q) => ({
          questionText: q.questionText.trim(),
          targetRole: q.targetRole,
          isMandatory: Boolean(q.isMandatory),
        })),
    };

    setSaving(true);
    try {
      await onSave(payload);
    } catch (err) {
      setFormError(err?.message || "Unable to save appraisal template.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={isEdit ? "Edit Appraisal Template" : "Create Appraisal Template"}
      subtitle="Set up how reviews are scored. Employee KRAs are pulled in dynamically when a cycle starts."
      icon={FileSpreadsheet}
      size="large"
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className={`${buttonStyles.button} ${buttonStyles.secondary}`}
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </button>
          <button
            type="submit"
            form="appraisal-template-form"
            className={`${buttonStyles.button} ${buttonStyles.primary}`}
            disabled={saving}
          >
            <Save size={15} />
            {saving ? "Saving..." : isEdit ? "Save Changes" : "Create Template"}
          </button>
        </>
      }
    >
      <form id="appraisal-template-form" onSubmit={handleSubmit}>
        <div className={styles.guideBanner}>
          <Info size={16} className={styles.guideIcon} />
          <span>
            Do not add individual employee KRAs here—this template only defines
            the <strong>scoring split</strong>,{" "}
            <strong>company-wide competencies</strong>, and{" "}
            <strong>open-ended questions</strong>.
          </span>
        </div>

        {formError ? (
          <div className={styles.errorNotice} role="alert">
            <CircleAlert size={16} />
            <span>{formError}</span>
          </div>
        ) : null}

        <div className={styles.stepSection}>
          <div className={styles.stepHeader}>
            <div className={styles.stepTitleRow}>
              <span className={styles.stepNumber}>1</span>
              <div>
                <h3 className={styles.stepTitle}>
                  General Rules & Score Weight Split
                </h3>
                <p className={styles.stepHint}>
                  Decide what percentage comes from KRA goals vs behavioral
                  competencies.
                </p>
              </div>
            </div>
            <span
              className={
                splitBalanced ? styles.weightBadgeOk : styles.weightBadgeWarn
              }
            >
              Split Total: {roundWeightage(kraPct + compPct)}% / 100%
            </span>
          </div>

          <div className={styles.formGrid}>
            <div className={styles.field}>
              <label htmlFor="atpl-name">Template Name *</label>
              <input
                id="atpl-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Annual Tech Appraisal 2026"
                maxLength={100}
                required
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="atpl-scale">Rating Scale *</label>
              <select
                id="atpl-scale"
                value={ratingScaleId}
                onChange={(e) => setRatingScaleId(e.target.value)}
              >
                {ratingScales.map((rs) => (
                  <option key={rs.id} value={rs.id}>
                    {rs.name} ({rs.minValue}–{rs.maxValue})
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.field}>
              <label htmlFor="atpl-kra-w">Employee KRAs Weight % *</label>
              <input
                id="atpl-kra-w"
                type="number"
                min="0"
                max="100"
                step="1"
                value={kraWeightage}
                onChange={(e) => handleKraWeightChange(e.target.value)}
                required
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="atpl-comp-w">Competencies Weight % *</label>
              <input
                id="atpl-comp-w"
                type="number"
                min="0"
                max="100"
                step="1"
                value={competencyWeightage}
                onChange={(e) => handleCompWeightChange(e.target.value)}
                required
              />
            </div>

            <div className={`${styles.field} ${styles.fullWidth}`}>
              <div className={styles.splitPreview}>
                <div className={styles.splitLabels}>
                  <span>Dynamic KRA Goals: {kraPct}%</span>
                  <span>Behavioral Competencies: {compPct}%</span>
                </div>
                <div className={styles.splitTrack}>
                  <span
                    className={styles.splitKra}
                    style={{ width: `${Math.min(Math.max(kraPct, 0), 100)}%` }}
                  />
                  <span
                    className={styles.splitComp}
                    style={{
                      width: `${Math.min(Math.max(compPct, 0), 100)}%`,
                    }}
                  />
                </div>
              </div>
            </div>

            <div className={`${styles.field} ${styles.fullWidth}`}>
              <label htmlFor="atpl-desc">Description (optional)</label>
              <textarea
                id="atpl-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Explain when HR should choose this template..."
                maxLength={300}
              />
            </div>

            <div className={`${styles.field} ${styles.fullWidth}`}>
              <label>
                Review Stages ({pipelineLabels.join(" → ") || "None selected"})
              </label>
              <div className={styles.checkboxRow}>
                <label className={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={includeSelfReview}
                    onChange={(e) => setIncludeSelfReview(e.target.checked)}
                  />
                  1. Employee Self-Review
                </label>
                <label className={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={includeManagerReview}
                    onChange={(e) => setIncludeManagerReview(e.target.checked)}
                  />
                  2. Manager Evaluation
                </label>
                <label className={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={includeHrReview}
                    onChange={(e) => setIncludeHrReview(e.target.checked)}
                  />
                  3. HR Approval
                </label>
                <label className={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={enablePeer360}
                    onChange={(e) => setEnablePeer360(e.target.checked)}
                  />
                  Enable 360° Peer Feedback
                </label>
              </div>
            </div>
          </div>
        </div>

        <div className={styles.stepSection}>
          <div className={styles.stepHeader}>
            <div className={styles.stepTitleRow}>
              <span className={styles.stepNumber}>2</span>
              <div>
                <h3 className={styles.stepTitle}>Behavioral Competencies</h3>
                <p className={styles.stepHint}>
                  Values/behaviors rated for everyone using this form. Weights
                  must total 100%.
                </p>
              </div>
            </div>
            <div className={styles.stepHeaderActions}>
              <span
                className={
                  compTotal === TARGET_WEIGHTAGE
                    ? styles.weightBadgeOk
                    : styles.weightBadgeWarn
                }
              >
                {formatWeightage(compTotal)} / 100%
              </span>
              <button
                type="button"
                className={`${buttonStyles.button} ${buttonStyles.secondary}`}
                onClick={() =>
                  setCompetencies((prev) => [...prev, blankCompetency()])
                }
              >
                <Plus size={14} />
                Add Competency
              </button>
            </div>
          </div>

          {competencies.map((comp) => (
            <div key={comp.id} className={styles.subRow}>
              <div className={styles.field}>
                <label>Competency Name *</label>
                <input
                  type="text"
                  value={comp.competencyName}
                  onChange={(e) =>
                    setCompetencies((prev) =>
                      prev.map((item) =>
                        item.id === comp.id
                          ? { ...item, competencyName: e.target.value }
                          : item,
                      ),
                    )
                  }
                  placeholder="e.g. Ownership & Accountability"
                  maxLength={100}
                />
              </div>

              <div className={styles.field}>
                <label>What Good Looks Like</label>
                <input
                  type="text"
                  value={comp.description}
                  onChange={(e) =>
                    setCompetencies((prev) =>
                      prev.map((item) =>
                        item.id === comp.id
                          ? { ...item, description: e.target.value }
                          : item,
                      ),
                    )
                  }
                  placeholder="e.g. Takes end-to-end responsibility..."
                  maxLength={240}
                />
              </div>

              <div className={styles.field}>
                <label>Weight %</label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  step="0.01"
                  value={comp.weightage}
                  onChange={(e) =>
                    setCompetencies((prev) =>
                      prev.map((item) =>
                        item.id === comp.id
                          ? { ...item, weightage: e.target.value }
                          : item,
                      ),
                    )
                  }
                />
              </div>

              <button
                type="button"
                className={`${buttonStyles.button} ${buttonStyles.danger} ${buttonStyles.iconOnly}`}
                disabled={competencies.length === 1}
                onClick={() =>
                  setCompetencies((prev) =>
                    prev.filter((item) => item.id !== comp.id),
                  )
                }
                aria-label="Remove competency"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>

        <div className={styles.stepSection}>
          <div className={styles.stepHeader}>
            <div className={styles.stepTitleRow}>
              <span className={styles.stepNumber}>3</span>
              <div>
                <h3 className={styles.stepTitle}>
                  Open-Ended Questions (Optional)
                </h3>
                <p className={styles.stepHint}>
                  Text questions for reflections, wins, and training needs.
                </p>
              </div>
            </div>
            <button
              type="button"
              className={`${buttonStyles.button} ${buttonStyles.secondary}`}
              onClick={() => setQuestions((prev) => [...prev, blankQuestion()])}
            >
              <Plus size={14} />
              Add Question
            </button>
          </div>

          {questions.map((q) => (
            <div key={q.id} className={styles.questionRow}>
              <div className={styles.field}>
                <label>Question</label>
                <input
                  type="text"
                  value={q.questionText}
                  onChange={(e) =>
                    setQuestions((prev) =>
                      prev.map((item) =>
                        item.id === q.id
                          ? { ...item, questionText: e.target.value }
                          : item,
                      ),
                    )
                  }
                  placeholder="e.g. What were your biggest achievements?"
                  maxLength={300}
                />
              </div>

              <div className={styles.field}>
                <label>Answered By</label>
                <select
                  value={q.targetRole}
                  onChange={(e) =>
                    setQuestions((prev) =>
                      prev.map((item) =>
                        item.id === q.id
                          ? { ...item, targetRole: e.target.value }
                          : item,
                      ),
                    )
                  }
                >
                  <option value="EMPLOYEE">Employee Only</option>
                  <option value="MANAGER">Manager Only</option>
                  <option value="BOTH">Both Employee & Manager</option>
                </select>
              </div>

              <label className={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={q.isMandatory}
                  onChange={(e) =>
                    setQuestions((prev) =>
                      prev.map((item) =>
                        item.id === q.id
                          ? { ...item, isMandatory: e.target.checked }
                          : item,
                      ),
                    )
                  }
                />
                Required
              </label>

              <button
                type="button"
                className={`${buttonStyles.button} ${buttonStyles.danger} ${buttonStyles.iconOnly}`}
                onClick={() =>
                  setQuestions((prev) =>
                    prev.filter((item) => item.id !== q.id),
                  )
                }
                aria-label="Remove question"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      </form>
    </Modal>
  );
}

export default AppraisalTemplateFormModal;
