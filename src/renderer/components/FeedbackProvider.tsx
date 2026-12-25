/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: FeedbackProvider.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Snackbar,
} from '@mui/material';
import React from 'react';
import { sendCommand } from 'renderer/api';
import {
  type ConfirmOptions,
  type Feedback,
  FeedbackContext,
} from 'renderer/hooks/useFeedback';

interface Question extends ConfirmOptions {
  answer: (accepted: boolean) => void;
}

function getMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

/** Shows the questions and errors of `useFeedback`. There is one in each window. */
export default function FeedbackProvider(props: { children: React.ReactNode }) {
  // Several can be asked at the same time. Only shows the first one.
  const [questions, setQuestions] = React.useState<Question[]>([]);
  const [error, setError] = React.useState('');
  const [showsError, setShowsError] = React.useState(false);

  const feedback = React.useMemo<Feedback>(() => {
    const showError = (reason: unknown) => {
      setError(getMessage(reason));
      setShowsError(true);
    };
    return {
      showError,
      confirm: (options) =>
        new Promise((answer) => {
          setQuestions((current) => [...current, { ...options, answer }]);
        }),
      send: async (command, { showFailure = false } = {}) => {
        try {
          const result = await sendCommand(command);
          if (result.error) showError(result.error);
          else if (!result.succeeded && showFailure) {
            showError(`"${command}" failed. The reason is in the log.`);
          }
          return result.succeeded;
        } catch (reason) {
          showError(reason);
          return false;
        }
      },
    };
  }, []);

  const question = questions.at(0);
  // Keep the text while the dialog closes.
  const [lastQuestion, setLastQuestion] = React.useState(question);
  if (question && question !== lastQuestion) setLastQuestion(question);
  const shown = question ?? lastQuestion;

  const handleAnswer = (accepted: boolean) => {
    question?.answer(accepted);
    setQuestions((current) => current.filter((item) => item !== question));
  };

  return (
    <FeedbackContext value={feedback}>
      {props.children}
      <Dialog open={question !== undefined} onClose={() => handleAnswer(false)}>
        <DialogTitle data-tauri-drag-region='deep'>{shown?.title}</DialogTitle>
        <DialogContent>
          <DialogContentText variant='body1' component='div'>
            {shown?.message}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => handleAnswer(false)}>
            {shown?.cancel ?? 'Cancel'}
          </Button>
          <Button
            // Otherwise it would keep the focus, and could answer the next question.
            key={questions.length}
            variant='contained'
            onClick={() => handleAnswer(true)}
          >
            {shown?.accept ?? 'OK'}
          </Button>
        </DialogActions>
      </Dialog>
      <Snackbar
        open={showsError}
        autoHideDuration={8000}
        onClose={(_, reason) => {
          if (reason !== 'clickaway') setShowsError(false);
        }}
      >
        <Alert severity='error' onClose={() => setShowsError(false)}>
          {error}
        </Alert>
      </Snackbar>
    </FeedbackContext>
  );
}
