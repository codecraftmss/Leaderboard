import React, { useState, useEffect } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { Trophy, Medal, TrendingUp, Target, Award, Calendar, BookOpen } from 'lucide-react';

const Leaderboard = () => {
  const [leaderboard, setLeaderboard] = useState([]);
  const [userRank, setUserRank] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchLeaderboardData();
  }, []);

  const fetchLeaderboardData = async () => {
    try {
      const [leaderboardResponse, userRankResponse] = await Promise.all([
        axios.get('/api/leaderboard'),
        axios.get('/api/leaderboard/me')
      ]);

      setLeaderboard(leaderboardResponse.data.leaderboard);
      setUserRank(userRankResponse.data.user);
    } catch (error) {
      console.error('Error fetching leaderboard data:', error);
      toast.error('Failed to load leaderboard data');
    } finally {
      setLoading(false);
    }
  };

  const getMedalIcon = (rank) => {
    if (rank === 1) return '🥇';
    if (rank === 2) return '🥈';
    if (rank === 3) return '🥉';
    return null;
  };

  const getMedalColor = (rank) => {
    if (rank === 1) return 'text-yellow-500';
    if (rank === 2) return 'text-gray-400';
    if (rank === 3) return 'text-orange-600';
    return 'text-gray-600';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center">
        <Trophy className="h-8 w-8 text-yellow-500 mr-3" />
        <h1 className="text-2xl font-bold text-gray-900">Leaderboard</h1>
      </div>

      {/* User's Rank Card */}
      {userRank && (
        <div className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-lg p-6 text-white">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold mb-2">Your Performance</h2>
              <p className="text-blue-100 mb-4">{userRank.motivationalMessage}</p>
              
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white bg-opacity-20 rounded-lg p-3">
                  <p className="text-sm text-blue-100">Rank</p>
                  <p className="text-2xl font-bold">#{userRank.rank}</p>
                </div>
                <div className="bg-white bg-opacity-20 rounded-lg p-3">
                  <p className="text-sm text-blue-100">Total Points</p>
                  <p className="text-2xl font-bold">{userRank.totalPoints}</p>
                </div>
                <div className="bg-white bg-opacity-20 rounded-lg p-3">
                  <p className="text-sm text-blue-100">MCQ Points</p>
                  <p className="text-lg font-semibold">{userRank.breakdown.mcqPoints}</p>
                </div>
                <div className="bg-white bg-opacity-20 rounded-lg p-3">
                  <p className="text-sm text-blue-100">Streak Points</p>
                  <p className="text-lg font-semibold">{userRank.breakdown.streakPoints}</p>
                </div>
              </div>
            </div>
            <div className="text-right">
              <div className="text-6xl font-bold opacity-20">#{userRank.rank}</div>
            </div>
          </div>

          {/* Progress to Next Rank */}
          {userRank.progress.pointsToNextRank > 0 && (
            <div className="mt-6">
              <div className="flex justify-between text-sm mb-2">
                <span className="text-blue-100">Progress to next rank</span>
                <span className="text-blue-100">{userRank.progress.pointsToNextRank} points needed</span>
              </div>
              <div className="w-full bg-white bg-opacity-20 rounded-full h-2">
                <div 
                  className="bg-white h-2 rounded-full transition-all duration-300"
                  style={{ width: `${userRank.progress.progressPercentage}%` }}
                ></div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Points Breakdown */}
      {userRank && (
        <div className="card">
          <h3 className="text-lg font-semibold mb-4">Your Points Breakdown</h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-blue-50 rounded-lg p-4">
              <div className="flex items-center mb-2">
                <BookOpen className="h-5 w-5 text-blue-600 mr-2" />
                <span className="text-sm font-medium text-gray-700">MCQ Points</span>
              </div>
              <p className="text-2xl font-bold text-gray-900">{userRank.breakdown.mcqPoints}</p>
              <p className="text-xs text-gray-500">Correct answers × 1</p>
            </div>
            <div className="bg-green-50 rounded-lg p-4">
              <div className="flex items-center mb-2">
                <Calendar className="h-5 w-5 text-green-600 mr-2" />
                <span className="text-sm font-medium text-gray-700">Attendance Points</span>
              </div>
              <p className="text-2xl font-bold text-gray-900">{userRank.breakdown.attendancePoints}</p>
              <p className="text-xs text-gray-500">Percentage × 0.5</p>
            </div>
            <div className="bg-purple-50 rounded-lg p-4">
              <div className="flex items-center mb-2">
                <Award className="h-5 w-5 text-purple-600 mr-2" />
                <span className="text-sm font-medium text-gray-700">Project Points</span>
              </div>
              <p className="text-2xl font-bold text-gray-900">{userRank.breakdown.projectPoints}</p>
              <p className="text-xs text-gray-500">Completed × 20</p>
            </div>
            <div className="bg-orange-50 rounded-lg p-4">
              <div className="flex items-center mb-2">
                <Target className="h-5 w-5 text-orange-600 mr-2" />
                <span className="text-sm font-medium text-gray-700">Streak Points</span>
              </div>
              <p className="text-2xl font-bold text-gray-900">{userRank.breakdown.streakPoints}</p>
              <p className="text-xs text-gray-500">Days × 5</p>
            </div>
          </div>
        </div>
      )}

      {/* Top Performers */}
      <div className="card">
        <div className="flex items-center mb-6">
          <Trophy className="h-6 w-6 text-yellow-500 mr-2" />
          <h3 className="text-lg font-semibold">Top Performers</h3>
        </div>

        {leaderboard.length === 0 ? (
          <div className="text-center py-8">
            <Trophy className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600">No data available yet</p>
          </div>
        ) : (
          <div className="space-y-4">
            {leaderboard.map((user, index) => {
              const medal = getMedalIcon(user.rank);
              const medalColor = getMedalColor(user.rank);
              
              return (
                <div
                  key={user.email}
                  className={`flex items-center justify-between p-4 rounded-lg border ${
                    user.rank <= 3 ? 'bg-gradient-to-r from-yellow-50 to-orange-50 border-yellow-200' : 'bg-gray-50 border-gray-200'
                  }`}
                >
                  <div className="flex items-center">
                    <div className="flex items-center justify-center w-12 h-12 rounded-full bg-white border-2 border-gray-200 mr-4">
                      {medal ? (
                        <span className="text-2xl">{medal}</span>
                      ) : (
                        <span className={`text-lg font-bold ${medalColor}`}>#{user.rank}</span>
                      )}
                    </div>
                    <div>
                      <h4 className="font-semibold text-gray-900">{user.name}</h4>
                      <p className="text-sm text-gray-600">{user.email}</p>
                    </div>
                  </div>
                  
                  <div className="text-right">
                    <p className="text-2xl font-bold text-gray-900">{user.total_points}</p>
                    <p className="text-sm text-gray-600">points</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Scoring Information */}
      <div className="card">
        <h3 className="text-lg font-semibold mb-4">How Points Are Calculated</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h4 className="font-medium text-gray-900 mb-2">Scoring Formula</h4>
            <div className="bg-gray-50 rounded-lg p-4 font-mono text-sm">
              <p>total_points = (mcq_correct × 1)</p>
              <p className="ml-4">+ (attendance_percentage × 0.5)</p>
              <p className="ml-4">+ (projects_completed × 20)</p>
              <p className="ml-4">+ (streak_days × 5)</p>
            </div>
          </div>
          <div>
            <h4 className="font-medium text-gray-900 mb-2">Tips to Improve Your Rank</h4>
            <ul className="space-y-2 text-sm text-gray-600">
              <li className="flex items-center">
                <BookOpen className="h-4 w-4 text-blue-600 mr-2" />
                Take quizzes regularly
              </li>
              <li className="flex items-center">
                <Calendar className="h-4 w-4 text-green-600 mr-2" />
                Maintain daily check-ins
              </li>
              <li className="flex items-center">
                <Award className="h-4 w-4 text-purple-600 mr-2" />
                Submit quality projects
              </li>
              <li className="flex items-center">
                <Target className="h-4 w-4 text-orange-600 mr-2" />
                Build consistent streaks
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Leaderboard;