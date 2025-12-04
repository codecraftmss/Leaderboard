import React, { useState, useEffect } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { 
  Trophy, 
  BookOpen, 
  Calendar, 
  Target, 
  TrendingUp,
  CheckCircle,
  Clock,
  Award
} from 'lucide-react';

const Dashboard = () => {
  const [stats, setStats] = useState({
    totalPoints: 0,
    rank: 0,
    mcqPoints: 0,
    attendancePoints: 0,
    projectPoints: 0,
    streakPoints: 0,
    streakCount: 0,
    attendancePercentage: 0,
    projectsCompleted: 0,
    motivationalMessage: ''
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const [leaderboardResponse, attendanceResponse, projectsResponse, streaksResponse] = await Promise.all([
        axios.get('/api/leaderboard/me'),
        axios.get('/api/attendance/stats'),
        axios.get('/api/projects/stats'),
        axios.get('/api/streaks/my')
      ]);

      // Add proper fallbacks for all data objects
      const leaderboardData = leaderboardResponse?.data?.user || {};
      const attendanceData = attendanceResponse?.data?.stats || {};
      const projectsData = projectsResponse?.data?.stats || {};
      const streaksData = streaksResponse?.data || {};
      
      // Add proper fallbacks for nested properties
      const breakdown = leaderboardData.breakdown || {};
      const projectStats = projectsData.stats || {};

      setStats({
        totalPoints: leaderboardData.totalPoints || 0,
        rank: leaderboardData.rank || 0,
        mcqPoints: breakdown.mcqPoints || 0,
        attendancePoints: breakdown.attendancePoints || 0,
        projectPoints: breakdown.projectPoints || 0,
        streakPoints: breakdown.streakPoints || 0,
        streakCount: streaksData.streakCount || 0,
        attendancePercentage: attendanceData.attendancePercentage || 0,
        projectsCompleted: projectStats.approvedProjects || 0,
        motivationalMessage: leaderboardData.motivationalMessage || 'Keep up the good work!'
      });
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
      toast.error('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const handleCheckIn = async () => {
    try {
      await axios.post('/api/attendance/checkin');
      toast.success('Check-in successful!');
      fetchDashboardData(); // Refresh data
    } catch (error) {
      const message = error.response?.data?.error || 'Check-in failed';
      toast.error(message);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  const statCards = [
    {
      title: 'Total Points',
      value: stats.totalPoints,
      icon: Trophy,
      color: 'text-yellow-600',
      bgColor: 'bg-yellow-100'
    },
    {
      title: 'Current Rank',
      value: `#${stats.rank}`,
      icon: TrendingUp,
      color: 'text-blue-600',
      bgColor: 'bg-blue-100'
    },
    {
      title: 'Streak Days',
      value: stats.streakCount,
      icon: Target,
      color: 'text-green-600',
      bgColor: 'bg-green-100'
    },
    {
      title: 'Attendance %',
      value: `${stats.attendancePercentage}%`,
      icon: Calendar,
      color: 'text-purple-600',
      bgColor: 'bg-purple-100'
    }
  ];

  const breakdownCards = [
    {
      title: 'MCQ Points',
      value: stats.mcqPoints,
      icon: BookOpen,
      description: 'Correct answers × 1'
    },
    {
      title: 'Attendance Points',
      value: stats.attendancePoints,
      icon: Calendar,
      description: 'Percentage × 0.5'
    },
    {
      title: 'Project Points',
      value: stats.projectPoints,
      icon: Award,
      description: 'Completed × 20'
    },
    {
      title: 'Streak Points',
      value: stats.streakPoints,
      icon: Target,
      description: 'Days × 5'
    }
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-lg p-6 text-white">
        <h1 className="text-2xl font-bold mb-2">Welcome back!</h1>
        <p className="text-blue-100">{stats.motivationalMessage}</p>
      </div>

      {/* Quick Actions */}
      <div className="card">
        <h2 className="text-lg font-semibold mb-4">Quick Actions</h2>
        <div className="flex flex-wrap gap-4">
          <button
            onClick={handleCheckIn}
            className="btn-success flex items-center"
          >
            <CheckCircle className="mr-2 h-5 w-5" />
            Daily Check-in
          </button>
          <button
            onClick={() => window.location.href = '/quiz'}
            className="btn-primary flex items-center"
          >
            <BookOpen className="mr-2 h-5 w-5" />
            Take Quiz
          </button>
          <button
            onClick={() => window.location.href = '/projects'}
            className="btn-secondary flex items-center"
          >
            <Award className="mr-2 h-5 w-5" />
            Submit Project
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((card, index) => {
          const Icon = card.icon;
          return (
            <div key={index} className="card">
              <div className="flex items-center">
                <div className={`p-3 rounded-lg ${card.bgColor}`}>
                  <Icon className={`h-6 w-6 ${card.color}`} />
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-600">{card.title}</p>
                  <p className="text-2xl font-bold text-gray-900">{card.value}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Points Breakdown */}
      <div className="card">
        <h2 className="text-lg font-semibold mb-4">Points Breakdown</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {breakdownCards.map((card, index) => {
            const Icon = card.icon;
            return (
              <div key={index} className="bg-gray-50 rounded-lg p-4">
                <div className="flex items-center mb-2">
                  <Icon className="h-5 w-5 text-gray-600 mr-2" />
                  <span className="text-sm font-medium text-gray-700">{card.title}</span>
                </div>
                <p className="text-2xl font-bold text-gray-900">{card.value}</p>
                <p className="text-xs text-gray-500 mt-1">{card.description}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h2 className="text-lg font-semibold mb-4">Recent Activity</h2>
          <div className="space-y-3">
            <div className="flex items-center text-sm">
              <Clock className="h-4 w-4 text-gray-400 mr-2" />
              <span className="text-gray-600">Last check-in: Today</span>
            </div>
            <div className="flex items-center text-sm">
              <BookOpen className="h-4 w-4 text-gray-400 mr-2" />
              <span className="text-gray-600">Quiz attempts: {Math.floor(stats.mcqPoints / 2)}</span>
            </div>
            <div className="flex items-center text-sm">
              <Award className="h-4 w-4 text-gray-400 mr-2" />
              <span className="text-gray-600">Projects completed: {stats.projectsCompleted}</span>
            </div>
          </div>
        </div>

        <div className="card">
          <h2 className="text-lg font-semibold mb-4">Progress to Next Rank</h2>
          <div className="space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Current Rank</span>
              <span className="font-medium">#{stats.rank}</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div 
                className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                style={{ width: '75%' }}
              ></div>
            </div>
            <p className="text-sm text-gray-500">
              Keep up the great work! Complete more quizzes and projects to climb higher.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;