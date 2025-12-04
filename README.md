# EduLeaderboard

A full-stack educational platform with leaderboards, quizzes, attendance tracking, and project management.

## Project Overview

EduLeaderboard is a comprehensive educational platform designed to enhance student engagement and track progress through gamification elements. The application features leaderboards, quiz management, attendance tracking, and project management capabilities.

## Features

- **Leaderboards**: Track student progress and encourage healthy competition
- **Quizzes**: Create, manage, and take quizzes to assess knowledge
- **Attendance Tracking**: Monitor student attendance and participation
- **Project Management**: Organize and track educational projects
- **User Authentication**: Secure login and registration system

## Tech Stack

### Backend

- Node.js with Express
- PostgreSQL/SQLite database
- JWT authentication
- RESTful API architecture

### Frontend

- React
- Tailwind CSS
- Axios for API requests
- React Router for navigation

## Installation & Setup

### Prerequisites

- Node.js (v14 or higher)
- npm or yarn

### Backend Setup

1. Navigate to the backend directory:

   ```
   cd backend
   ```

2. Install dependencies:

   ```
   npm install
   ```

3. Create a `.env` file based on the example:

   ```
   cp env.example .env
   ```

4. Start the development server:
   ```
   npm run dev
   ```
   The backend server will run on port 5001 by default.

### Frontend Setup

1. Navigate to the frontend directory:

   ```
   cd frontend
   ```

2. Install dependencies:

   ```
   npm install
   ```

3. Start the development server:
   ```
   npm start
   ```
   The frontend application will run on port 3001 by default.

## API Endpoints

### Authentication

- `POST /api/auth/register` - Register a new user
- `POST /api/auth/login` - Login and receive JWT token

### Leaderboards

- `GET /api/leaderboard` - Get leaderboard data
- `GET /api/leaderboard/:userId` - Get specific user's ranking

### Quizzes

- `GET /api/quizzes` - Get all quizzes
- `GET /api/quizzes/:id` - Get specific quiz
- `POST /api/quizzes` - Create a new quiz

### Attendance

- `GET /api/attendance` - Get attendance records
- `POST /api/attendance` - Record new attendance

### Projects

- `GET /api/projects` - Get all projects
- `GET /api/projects/:id` - Get specific project
- `POST /api/projects` - Create a new project

## Development

The project uses nodemon for hot-reloading during development. Any changes to the code will automatically restart the server.

## License

MIT
