import { Navigate, Route, Routes } from 'react-router-dom';
import { GuestOnly, Protected } from './components/RouteGuards.jsx';
import StudentLayout from './components/StudentLayout.jsx';
import AdminLayout from './components/AdminLayout.jsx';

import Landing from './pages/Landing.jsx';
import About from './pages/About.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import AdminLogin from './pages/AdminLogin.jsx';
import Dashboard from './pages/Dashboard.jsx';
import TakeTest from './pages/TakeTest.jsx';
import CBT from './pages/CBT.jsx';
import Result from './pages/Result.jsx';
import History from './pages/History.jsx';
import Theory from './pages/Theory.jsx';
import Exam from './pages/Exam.jsx';
import ExamRoom from './pages/ExamRoom.jsx';

import AdminDashboard from './pages/admin/AdminDashboard.jsx';
import AdminQuestions from './pages/admin/AdminQuestions.jsx';
import AdminCourses from './pages/admin/AdminCourses.jsx';
import AdminUsers from './pages/admin/AdminUsers.jsx';
import AdminTheory from './pages/admin/AdminTheory.jsx';

export default function App() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/" element={<Landing />} />
      <Route path="/about" element={<About />} />
      <Route path="/login" element={<GuestOnly><Login /></GuestOnly>} />
      <Route path="/register" element={<GuestOnly><Register /></GuestOnly>} />
      <Route path="/admin/login" element={<GuestOnly admin><AdminLogin /></GuestOnly>} />

      {/* Student (role = student) */}
      <Route element={<Protected role="student"><StudentLayout /></Protected>}>
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="take-test" element={<TakeTest />} />
        <Route path="exam" element={<Exam />} />
        <Route path="theory" element={<Theory />} />
        <Route path="history" element={<History />} />
        <Route path="result/:id" element={<Result />} />
      </Route>
      {/* The exam screen is full-screen with no navigation, so students stay focused */}
      <Route path="/test/:id" element={<Protected role="student"><CBT /></Protected>} />
      <Route path="/exam/:id" element={<Protected role="student"><ExamRoom /></Protected>} />

      {/* Admin (role = admin) */}
      <Route element={<Protected role="admin"><AdminLayout /></Protected>}>
        <Route path="admin" element={<AdminDashboard />} />
        <Route path="admin/questions" element={<AdminQuestions />} />
        <Route path="admin/theory" element={<AdminTheory />} />
        <Route path="admin/courses" element={<AdminCourses />} />
        <Route path="admin/users" element={<AdminUsers />} />
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
