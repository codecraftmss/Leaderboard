import React, { useState, useEffect } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { 
  Settings, 
  Plus, 
  BookOpen, 
  Users, 
  CheckCircle, 
  XCircle, 
  Clock,
  Trophy,
  BarChart3,
  FileText
} from 'lucide-react';

const AdminPanel = () => {
  const [activeTab, setActiveTab] = useState('overview');
  const [projects, setProjects] = useState([]);
  const [quizzes, setQuizzes] = useState([]);
  const [showQuizForm, setShowQuizForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [quizFormData, setQuizFormData] = useState({
    title: '',
    description: '',
    questions: [{ text: '', choices: ['', '', '', ''], correct_choice_id: 0 }]
  });

  useEffect(() => {
    fetchAdminData();
  }, []);

  const fetchAdminData = async () => {
    try {
      const [projectsResponse, quizzesResponse] = await Promise.all([
        axios.get('/api/projects/all'),
        axios.get('/api/quizzes')
      ]);
      
      setProjects(projectsResponse.data.projects);
      setQuizzes(quizzesResponse.data.quizzes);
    } catch (error) {
      console.error('Error fetching admin data:', error);
      toast.error('Failed to load admin data');
    } finally {
      setLoading(false);
    }
  };

  const handleProjectStatusUpdate = async (projectId, status) => {
    try {
      await axios.put(`/api/projects/${projectId}/status`, { status });
      toast.success(`Project ${status} successfully`);
      fetchAdminData();
    } catch (error) {
      const message = error.response?.data?.error || 'Failed to update project status';
      toast.error(message);
    }
  };

  const handleQuizFormChange = (field, value, questionIndex = null) => {
    if (questionIndex !== null) {
      const newQuestions = [...quizFormData.questions];
      newQuestions[questionIndex][field] = value;
      setQuizFormData({ ...quizFormData, questions: newQuestions });
    } else {
      setQuizFormData({ ...quizFormData, [field]: value });
    }
  };

  const addQuestion = () => {
    setQuizFormData({
      ...quizFormData,
      questions: [...quizFormData.questions, { text: '', choices: ['', '', '', ''], correct_choice_id: 0 }]
    });
  };

  const removeQuestion = (index) => {
    const newQuestions = quizFormData.questions.filter((_, i) => i !== index);
    setQuizFormData({ ...quizFormData, questions: newQuestions });
  };

  const handleQuizSubmit = async (e) => {
    e.preventDefault();
    
    try {
      await axios.post('/api/quizzes', quizFormData);
      toast.success('Quiz created successfully!');
      setShowQuizForm(false);
      setQuizFormData({
        title: '',
        description: '',
        questions: [{ text: '', choices: ['', '', '', ''], correct_choice_id: 0 }]
      });
      fetchAdminData();
    } catch (error) {
      const message = error.response?.data?.error || 'Failed to create quiz';
      toast.error(message);
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'approved':
        return <CheckCircle className="h-5 w-5 text-green-600" />;
      case 'rejected':
        return <XCircle className="h-5 w-5 text-red-600" />;
      case 'pending':
        return <Clock className="h-5 w-5 text-yellow-600" />;
      default:
        return <Clock className="h-5 w-5 text-gray-600" />;
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'approved':
        return 'bg-green-100 text-green-800';
      case 'rejected':
        return 'bg-red-100 text-red-800';
      case 'pending':
        return 'bg-yellow-100 text-yellow-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  const tabs = [
    { id: 'overview', name: 'Overview', icon: BarChart3 },
    { id: 'projects', name: 'Projects', icon: FileText },
    { id: 'quizzes', name: 'Quizzes', icon: BookOpen },
    { id: 'users', name: 'Users', icon: Users }
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center">
        <Settings className="h-8 w-8 text-blue-600 mr-3" />
        <h1 className="text-2xl font-bold text-gray-900">Admin Panel</h1>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center py-2 px-1 border-b-2 font-medium text-sm ${
                  activeTab === tab.id
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <Icon className="h-5 w-5 mr-2" />
                {tab.name}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="card">
              <div className="flex items-center">
                <div className="p-3 rounded-lg bg-blue-100">
                  <FileText className="h-6 w-6 text-blue-600" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Pending Projects</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {projects.filter(p => p.status === 'pending').length}
                  </p>
                </div>
              </div>
            </div>
            
            <div className="card">
              <div className="flex items-center">
                <div className="p-3 rounded-lg bg-green-100">
                  <BookOpen className="h-6 w-6 text-green-600" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Total Quizzes</p>
                  <p className="text-2xl font-bold text-gray-900">{quizzes.length}</p>
                </div>
              </div>
            </div>
            
            <div className="card">
              <div className="flex items-center">
                <div className="p-3 rounded-lg bg-purple-100">
                  <Trophy className="h-6 w-6 text-purple-600" />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">Approved Projects</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {projects.filter(p => p.status === 'approved').length}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Projects Tab */}
      {activeTab === 'projects' && (
        <div className="space-y-4">
          {projects.length === 0 ? (
            <div className="card text-center py-12">
              <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No projects submitted</h3>
              <p className="text-gray-600">Projects will appear here when students submit them.</p>
            </div>
          ) : (
            projects.map((project) => (
              <div key={project.id} className="card">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center mb-2">
                      <h3 className="text-lg font-semibold text-gray-900">{project.title}</h3>
                      <span className={`ml-3 px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(project.status)}`}>
                        {project.status}
                      </span>
                    </div>
                    
                    <p className="text-gray-600 mb-2">by {project.student_name}</p>
                    
                    {project.description && (
                      <p className="text-gray-600 mb-3">{project.description}</p>
                    )}
                    
                    <p className="text-sm text-gray-500">
                      Submitted on {formatDate(project.submitted_at)}
                    </p>
                  </div>
                  
                  <div className="ml-4 flex items-center">
                    {getStatusIcon(project.status)}
                  </div>
                </div>
                
                {project.status === 'pending' && (
                  <div className="mt-4 flex gap-2">
                    <button
                      onClick={() => handleProjectStatusUpdate(project.id, 'approved')}
                      className="btn-success flex items-center"
                    >
                      <CheckCircle className="h-4 w-4 mr-2" />
                      Approve
                    </button>
                    <button
                      onClick={() => handleProjectStatusUpdate(project.id, 'rejected')}
                      className="btn-danger flex items-center"
                    >
                      <XCircle className="h-4 w-4 mr-2" />
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Quizzes Tab */}
      {activeTab === 'quizzes' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Manage Quizzes</h2>
            <button
              onClick={() => setShowQuizForm(true)}
              className="btn-primary flex items-center"
            >
              <Plus className="h-5 w-5 mr-2" />
              Create Quiz
            </button>
          </div>

          {/* Quiz Creation Form */}
          {showQuizForm && (
            <div className="card">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold">Create New Quiz</h3>
                <button
                  onClick={() => setShowQuizForm(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <XCircle className="h-6 w-6" />
                </button>
              </div>
              
              <form onSubmit={handleQuizSubmit} className="space-y-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Quiz Title
                  </label>
                  <input
                    type="text"
                    value={quizFormData.title}
                    onChange={(e) => handleQuizFormChange('title', e.target.value)}
                    required
                    className="input-field"
                    placeholder="Enter quiz title"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Description
                  </label>
                  <textarea
                    value={quizFormData.description}
                    onChange={(e) => handleQuizFormChange('description', e.target.value)}
                    rows={3}
                    className="input-field resize-none"
                    placeholder="Enter quiz description"
                  />
                </div>
                
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <label className="block text-sm font-medium text-gray-700">
                      Questions
                    </label>
                    <button
                      type="button"
                      onClick={addQuestion}
                      className="btn-secondary flex items-center"
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Add Question
                    </button>
                  </div>
                  
                  {quizFormData.questions.map((question, index) => (
                    <div key={index} className="border border-gray-200 rounded-lg p-4 mb-4">
                      <div className="flex items-center justify-between mb-3">
                        <h4 className="font-medium text-gray-900">Question {index + 1}</h4>
                        {quizFormData.questions.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeQuestion(index)}
                            className="text-red-600 hover:text-red-800"
                          >
                            <XCircle className="h-5 w-5" />
                          </button>
                        )}
                      </div>
                      
                      <div className="mb-4">
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Question Text
                        </label>
                        <input
                          type="text"
                          value={question.text}
                          onChange={(e) => handleQuizFormChange('text', e.target.value, index)}
                          required
                          className="input-field"
                          placeholder="Enter question text"
                        />
                      </div>
                      
                      <div className="mb-4">
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Answer Choices
                        </label>
                        {question.choices.map((choice, choiceIndex) => (
                          <div key={choiceIndex} className="flex items-center mb-2">
                            <input
                              type="radio"
                              name={`correct-${index}`}
                              checked={question.correct_choice_id === choiceIndex}
                              onChange={() => handleQuizFormChange('correct_choice_id', choiceIndex, index)}
                              className="mr-3"
                            />
                            <input
                              type="text"
                              value={choice}
                              onChange={(e) => {
                                const newChoices = [...question.choices];
                                newChoices[choiceIndex] = e.target.value;
                                handleQuizFormChange('choices', newChoices, index);
                              }}
                              required
                              className="input-field flex-1"
                              placeholder={`Choice ${choiceIndex + 1}`}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                
                <div className="flex gap-4">
                  <button
                    type="submit"
                    className="btn-success flex items-center"
                  >
                    <BookOpen className="h-4 w-4 mr-2" />
                    Create Quiz
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowQuizForm(false)}
                    className="btn-secondary"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Existing Quizzes */}
          {quizzes.length === 0 ? (
            <div className="card text-center py-12">
              <BookOpen className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No quizzes created yet</h3>
              <p className="text-gray-600 mb-6">Create your first quiz to get started!</p>
              <button
                onClick={() => setShowQuizForm(true)}
                className="btn-primary flex items-center mx-auto"
              >
                <Plus className="h-5 w-5 mr-2" />
                Create Your First Quiz
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {quizzes.map((quiz) => (
                <div key={quiz.id} className="card">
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
      )}

      {/* Users Tab */}
      {activeTab === 'users' && (
        <div className="card">
          <h2 className="text-lg font-semibold mb-4">User Management</h2>
          <div className="text-center py-8">
            <Users className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">User Management</h3>
            <p className="text-gray-600">User management features will be available in future updates.</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminPanel;