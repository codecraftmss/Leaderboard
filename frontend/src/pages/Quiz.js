import React, { useState, useEffect } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { BookOpen, CheckCircle, XCircle, ArrowLeft, ArrowRight } from 'lucide-react';

const Quiz = () => {
  const [quizzes, setQuizzes] = useState([]);
  const [selectedQuiz, setSelectedQuiz] = useState(null);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [quizCompleted, setQuizCompleted] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    fetchQuizzes();
  }, []);

  const fetchQuizzes = async () => {
    try {
      const response = await axios.get('/api/quizzes');
      setQuizzes(response.data.quizzes);
    } catch (error) {
      console.error('Error fetching quizzes:', error);
      toast.error('Failed to load quizzes');
    } finally {
      setLoading(false);
    }
  };

  const startQuiz = async (quizId) => {
    try {
      const response = await axios.get(`/api/quizzes/${quizId}`);
      const quiz = response.data.quiz;
      
      // Parse choices from JSON string to array for each question
      if (quiz.questions) {
        quiz.questions = quiz.questions.map(question => ({
          ...question,
          choices: typeof question.choices === 'string' ? JSON.parse(question.choices) : question.choices
        }));
      }
      
      setSelectedQuiz(quiz);
      setCurrentQuestion(0);
      setAnswers({});
      setQuizCompleted(false);
      setResult(null);
    } catch (error) {
      console.error('Error starting quiz:', error);
      toast.error('Failed to load quiz');
    }
  };

  const handleAnswerSelect = (questionId, choiceId) => {
    setAnswers({
      ...answers,
      [questionId]: choiceId
    });
  };

  const nextQuestion = () => {
    if (currentQuestion < selectedQuiz.questions.length - 1) {
      setCurrentQuestion(currentQuestion + 1);
    }
  };

  const prevQuestion = () => {
    if (currentQuestion > 0) {
      setCurrentQuestion(currentQuestion - 1);
    }
  };

  const submitQuiz = async () => {
    if (Object.keys(answers).length !== selectedQuiz.questions.length) {
      toast.error('Please answer all questions before submitting');
      return;
    }

    setSubmitting(true);
    try {
      const answersArray = Object.entries(answers).map(([questionId, choiceId]) => ({
        question_id: parseInt(questionId),
        choice_id: choiceId
      }));

      const response = await axios.post(`/api/quizzes/${selectedQuiz.id}/attempt`, {
        answers: answersArray
      });

      setResult(response.data);
      setQuizCompleted(true);
      toast.success('Quiz submitted successfully!');
    } catch (error) {
      const message = error.response?.data?.error || 'Failed to submit quiz';
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const resetQuiz = () => {
    setSelectedQuiz(null);
    setCurrentQuestion(0);
    setAnswers({});
    setQuizCompleted(false);
    setResult(null);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (quizCompleted && result) {
    return (
      <div className="max-w-2xl mx-auto">
        <div className="card text-center">
          <div className="mb-6">
            <CheckCircle className="h-16 w-16 text-green-500 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Quiz Completed!</h2>
            <p className="text-gray-600">Great job on completing the quiz</p>
          </div>

          <div className="bg-gray-50 rounded-lg p-6 mb-6">
            <div className="grid grid-cols-3 gap-4 text-center">
              <div>
                <p className="text-2xl font-bold text-blue-600">{result.score}%</p>
                <p className="text-sm text-gray-600">Score</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-green-600">{result.correctCount}</p>
                <p className="text-sm text-gray-600">Correct</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-600">{result.totalQuestions}</p>
                <p className="text-sm text-gray-600">Total</p>
              </div>
            </div>
          </div>

          <div className="flex gap-4 justify-center">
            <button onClick={resetQuiz} className="btn-primary">
              Take Another Quiz
            </button>
            <button 
              onClick={() => window.location.href = '/leaderboard'} 
              className="btn-secondary"
            >
              View Leaderboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!selectedQuiz) {
    return (
      <div className="space-y-6">
        <div className="flex items-center">
          <BookOpen className="h-8 w-8 text-blue-600 mr-3" />
          <h1 className="text-2xl font-bold text-gray-900">Available Quizzes</h1>
        </div>

        {quizzes.length === 0 ? (
          <div className="card text-center py-12">
            <BookOpen className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No quizzes available</h3>
            <p className="text-gray-600">Check back later for new quizzes!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {quizzes.map((quiz) => (
              <div key={quiz.id} className="card hover:shadow-lg transition-shadow cursor-pointer" onClick={() => startQuiz(quiz.id)}>
                <div className="flex items-start justify-between mb-4">
                  <BookOpen className="h-8 w-8 text-blue-600" />
                  <span className="text-sm text-gray-500">{quiz.question_count} questions</span>
                </div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">{quiz.title}</h3>
                <p className="text-gray-600 text-sm mb-4">{quiz.description}</p>
                <div className="flex items-center text-sm text-gray-500">
                  <span>Created by {quiz.created_by_name}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  const question = selectedQuiz.questions[currentQuestion];
  const progress = ((currentQuestion + 1) / selectedQuiz.questions.length) * 100;

  return (
    <div className="max-w-4xl mx-auto">
      {/* Quiz Header */}
      <div className="card mb-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-xl font-bold text-gray-900">{selectedQuiz.title}</h1>
            <p className="text-gray-600">{selectedQuiz.description}</p>
          </div>
          <button onClick={resetQuiz} className="btn-secondary">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Quizzes
          </button>
        </div>
        
        {/* Progress Bar */}
        <div className="w-full bg-gray-200 rounded-full h-2 mb-2">
          <div 
            className="bg-blue-600 h-2 rounded-full transition-all duration-300"
            style={{ width: `${progress}%` }}
          ></div>
        </div>
        <div className="flex justify-between text-sm text-gray-600">
          <span>Question {currentQuestion + 1} of {selectedQuiz.questions.length}</span>
          <span>{Math.round(progress)}% Complete</span>
        </div>
      </div>

      {/* Question */}
      <div className="card">
        <h2 className="text-lg font-semibold text-gray-900 mb-6">
          {question.text}
        </h2>

        <div className="space-y-3">
          {question.choices.map((choice, index) => (
            <label
              key={index}
              className={`flex items-center p-4 border rounded-lg cursor-pointer transition-colors ${
                answers[question.id] === index
                  ? 'border-blue-500 bg-blue-50'
                  : 'border-gray-300 hover:border-gray-400'
              }`}
            >
              <input
                type="radio"
                name={`question-${question.id}`}
                value={index}
                checked={answers[question.id] === index}
                onChange={() => handleAnswerSelect(question.id, index)}
                className="sr-only"
              />
              <div className={`w-4 h-4 rounded-full border-2 mr-3 flex items-center justify-center ${
                answers[question.id] === index
                  ? 'border-blue-500 bg-blue-500'
                  : 'border-gray-300'
              }`}>
                {answers[question.id] === index && (
                  <div className="w-2 h-2 rounded-full bg-white"></div>
                )}
              </div>
              <span className="text-gray-900">{choice}</span>
            </label>
          ))}
        </div>

        {/* Navigation */}
        <div className="flex justify-between mt-8">
          <button
            onClick={prevQuestion}
            disabled={currentQuestion === 0}
            className="btn-secondary disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Previous
          </button>

          {currentQuestion === selectedQuiz.questions.length - 1 ? (
            <button
              onClick={submitQuiz}
              disabled={submitting || Object.keys(answers).length !== selectedQuiz.questions.length}
              className="btn-success disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitting ? (
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
              ) : (
                <CheckCircle className="h-4 w-4 mr-2" />
              )}
              Submit Quiz
            </button>
          ) : (
            <button
              onClick={nextQuestion}
              disabled={!answers[question.id]}
              className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Next
              <ArrowRight className="h-4 w-4 ml-2" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default Quiz;