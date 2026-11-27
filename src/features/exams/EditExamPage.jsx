import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import ExamForm from './components/ExamForm';
import ExamEditorLayout from './components/ExamEditorLayout';
import { emptyExamState } from './lib/examState';
import { isExamCodeTaken } from './lib/examCodes';
import { getExamStatus } from './lib/examStatus';

export default function EditExamPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [examState, setExamState] = useState(null);
  const [sourceExam, setSourceExam] = useState(null);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [serverError, setServerError] = useState('');
  const [saveWarningOpen, setSaveWarningOpen] = useState(false);
  const [pendingSave, setPendingSave] = useState(null);

  function handleChange(nextState) {
    setServerError('');
    setExamState(nextState);
  }

  useEffect(() => {
    getDoc(doc(db, 'exams', id)).then((snap) => {
      if (snap.exists()) {
        const data = snap.data();
        setSourceExam(data);
        setExamState(emptyExamState(data));
      }
      setFetching(false);
    });
  }, [id]);

  async function persist(data) {
    setServerError('');
    setLoading(true);
    try {
      if (await isExamCodeTaken(data.examCode, { excludeId: id })) {
        setServerError(
          `Exam code "${data.examCode}" is already used by another exam — generate a new one and try again.`,
        );
        setLoading(false);
        return;
      }
      await updateDoc(doc(db, 'exams', id), data);
      navigate(`/exams/${id}`);
    } catch (err) {
      console.error(err);
      setServerError('Failed to update exam. Please try again.');
    }
    setLoading(false);
  }

  async function handleSubmit(data) {
    if (sourceExam && getExamStatus(sourceExam).label === 'ACTIVE') {
      setPendingSave(data);
      setSaveWarningOpen(true);
      return;
    }
    await persist(data);
  }

  if (fetching) {
    return <div style={{ textAlign: 'center', padding: '80px 0', color: '#6b7280', fontSize: 14 }}>Loading...</div>;
  }

  if (!examState) {
    return (
      <div style={{ textAlign: 'center', padding: '80px 0', color: '#6b7280', fontSize: 14 }}>
        Exam not found.
      </div>
    );
  }

  return (
    <ExamEditorLayout
      title="Edit Exam"
      backLabel="Back to Exam"
      onBack={() => navigate(`/exams/${id}`)}
      examState={examState}
      onChangeExamState={handleChange}
    >
      <ExamForm
        value={examState}
        onChange={handleChange}
        onSubmit={handleSubmit}
        submitLabel="Save Changes"
        loading={loading}
        serverError={serverError}
      />
      <ConfirmDialog
        open={saveWarningOpen}
        title="Save changes to active exam?"
        message="Students taking this exam may see changed questions or time limits. Changing the exam code can also separate existing results from this exam."
        confirmLabel="Save anyway"
        onConfirm={() => {
          setSaveWarningOpen(false);
          const data = pendingSave;
          setPendingSave(null);
          if (data) persist(data);
        }}
        onCancel={() => {
          setSaveWarningOpen(false);
          setPendingSave(null);
        }}
      />
    </ExamEditorLayout>
  );
}
