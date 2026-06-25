import React, { useState, useEffect } from 'react';
import { X, ThumbsUp, ThumbsDown, Loader2 } from 'lucide-react';
import { Button } from '../../components/button';

interface FeedbackDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (feedback: { type: 'like' | 'dislike'; comment: string }) => void;
  feedbackType: 'like' | 'dislike';
  newsTitle?: string;
  isSubmitting?: boolean;
}

const FeedbackDialog: React.FC<FeedbackDialogProps> = ({
  isOpen,
  onClose,
  onSubmit,
  feedbackType,
  newsTitle = '',
  isSubmitting = false,
}) => {
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');

  // Reset state when dialog opens/closes
  useEffect(() => {
    if (isOpen) {
      setComment('');
      setError('');
    }
  }, [isOpen]);

  // Close on ESC key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validation
    if (!comment.trim()) {
      setError('Please provide your feedback');
      return;
    }

    if (comment.trim().length < 5) {
      setError('Feedback must be at least 5 characters');
      return;
    }

    // Submit feedback
    onSubmit({
      type: feedbackType,
      comment: comment.trim(),
    });
  };

  const handleClose = () => {
    if (!isSubmitting) {
      onClose();
    }
  };

  if (!isOpen) return null;

  const isLike = feedbackType === 'like';
  const icon = isLike ? ThumbsUp : ThumbsDown;
  const IconComponent = icon;
  const title = isLike ? 'Share Your Positive Feedback' : 'Share Your Concerns';
  const iconColor = isLike ? 'text-green-600' : 'text-red-600';
  const iconBgColor = isLike ? 'bg-green-50' : 'bg-red-50';
  const buttonColor = isLike
    ? 'bg-green-600 hover:bg-green-700'
    : 'bg-red-600 hover:bg-red-700';

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 z-50 animate-in fade-in duration-200"
        onClick={handleClose}
      />

      {/* Dialog */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div
          className="bg-white rounded-lg shadow-xl w-full max-w-md animate-in zoom-in-95 duration-200"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-full ${iconBgColor}`}>
                <IconComponent className={`h-5 w-5 ${iconColor}`} />
              </div>
              <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
            </div>
            <button
              onClick={handleClose}
              disabled={isSubmitting}
              className="text-gray-400 hover:text-gray-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Content */}
          <form onSubmit={handleSubmit}>
            <div className="p-4 space-y-4">
              {/* News Title Preview */}
              {newsTitle && (
                <div className="bg-gray-50 rounded-md p-3 border border-gray-200">
                  <p className="text-xs text-gray-500 mb-1">News Article:</p>
                  <p className="text-sm text-gray-700 line-clamp-2">{newsTitle}</p>
                </div>
              )}

              {/* Comment Textarea */}
              <div>
                <label
                  htmlFor="feedback-comment"
                  className="block text-sm font-medium text-gray-700 mb-2"
                >
                  Your Feedback {isLike ? '✨' : '⚠️'}
                </label>
                <textarea
                  id="feedback-comment"
                  value={comment}
                  onChange={(e) => {
                    setComment(e.target.value);
                    setError('');
                  }}
                  disabled={isSubmitting}
                  placeholder={
                    isLike
                      ? 'What did you like about this news? (e.g., relevant, timely, actionable...)'
                      : 'What concerns do you have? (e.g., inaccurate, misleading, not relevant...)'
                  }
                  className="w-full min-h-[120px] px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none disabled:bg-gray-50 disabled:cursor-not-allowed"
                  maxLength={500}
                />
                <div className="flex items-center justify-between mt-1">
                  <p className="text-xs text-gray-500">Minimum 5 characters</p>
                  <p
                    className={`text-xs ${
                      comment.length > 450 ? 'text-orange-600' : 'text-gray-500'
                    }`}
                  >
                    {comment.length}/500
                  </p>
                </div>
                {error && (
                  <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
                    <span>⚠️</span>
                    {error}
                  </p>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end gap-3 p-4 border-t bg-gray-50">
              <Button
                type="button"
                onClick={handleClose}
                disabled={isSubmitting}
                variant="outline"
                className="text-sm"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting || !comment.trim()}
                className={`text-sm ${buttonColor} text-white disabled:opacity-50 disabled:cursor-not-allowed`}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    Submitting...
                  </>
                ) : (
                  <>
                    <IconComponent className="h-4 w-4 mr-2" />
                    Submit Feedback
                  </>
                )}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </>
  );
};

export default FeedbackDialog;