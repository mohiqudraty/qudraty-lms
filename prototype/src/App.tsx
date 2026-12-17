import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { PrototypeProvider } from './context/PrototypeContext';
import { AppShell } from './components/AppShell';
import { DesignSystemShowcase } from './pages/DesignSystemShowcase';
import {
  AcademyProfilePage,
  AuthPage,
  CourseDetailsPage,
  CourseDiscoveryPage,
  InstructorProfilePage,
  LandingPage,
} from './pages/PublicPages';
import {
  CourseLearningPage,
  EnrolledCoursesPage,
  StudentAssignmentsPage,
  StudentDashboardPage,
  StudentProgressPage,
  StudentSchedulePage,
} from './pages/StudentPages';
import {
  CreateCoursePage,
  CurriculumBuilderPage,
  InstructorCourseListPage,
  InstructorDashboardPage,
  InstructorSchedulingPage,
  InstructorStudentsPage,
  OfferingCreationPage,
} from './pages/InstructorPages';
import {
  AcademyCoursesPage,
  AcademyDashboardPage,
  AcademyInstructorsPage,
  AcademyReportsPage,
  AcademyTeamPage,
} from './pages/AcademyPages';
import {
  AdminCourseModerationPage,
  AdminDashboardPage,
  AdminInstructorReviewPage,
  AdminPaymentsPage,
} from './pages/AdminPages';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export function App() {
  return (
    <PrototypeProvider>
      <BrowserRouter>
        <ScrollToTop />
        <Routes>
          {/* Isolated Phase 05 High-Fidelity Design System Showcase */}
          <Route path="/design-system" element={<DesignSystemShowcase />} />

          {/* Phase 03 Low-Fidelity Prototype Routes */}
          <Route
            path="*"
            element={
              <AppShell>
                <Routes>
                  {/* Public Website */}
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/discover" element={<CourseDiscoveryPage />} />
                  <Route path="/courses/:courseId" element={<CourseDetailsPage />} />
                  <Route path="/instructors/:instructorId" element={<InstructorProfilePage />} />
                  <Route path="/academies/:academyId" element={<AcademyProfilePage />} />
                  <Route path="/auth/login" element={<AuthPage mode="login" />} />
                  <Route path="/auth/register" element={<AuthPage mode="register" />} />

                  {/* Student Portal */}
                  <Route path="/student" element={<StudentDashboardPage />} />
                  <Route path="/student/courses" element={<EnrolledCoursesPage />} />
                  <Route path="/student/learn/:courseId" element={<CourseLearningPage />} />
                  <Route path="/student/schedule" element={<StudentSchedulePage />} />
                  <Route path="/student/assignments" element={<StudentAssignmentsPage />} />
                  <Route path="/student/progress" element={<StudentProgressPage />} />

                  {/* Instructor Portal */}
                  <Route path="/instructor" element={<InstructorDashboardPage />} />
                  <Route path="/instructor/courses" element={<InstructorCourseListPage />} />
                  <Route path="/instructor/courses/new" element={<CreateCoursePage />} />
                  <Route path="/instructor/courses/:courseId/curriculum" element={<CurriculumBuilderPage />} />
                  <Route path="/instructor/courses/:courseId/offerings" element={<OfferingCreationPage />} />
                  <Route path="/instructor/scheduling" element={<InstructorSchedulingPage />} />
                  <Route path="/instructor/students" element={<InstructorStudentsPage />} />

                  {/* Academy Portal */}
                  <Route path="/academy" element={<AcademyDashboardPage />} />
                  <Route path="/academy/team" element={<AcademyTeamPage />} />
                  <Route path="/academy/instructors" element={<AcademyInstructorsPage />} />
                  <Route path="/academy/courses" element={<AcademyCoursesPage />} />
                  <Route path="/academy/reports" element={<AcademyReportsPage />} />

                  {/* Admin Portal */}
                  <Route path="/admin" element={<AdminDashboardPage />} />
                  <Route path="/admin/instructors" element={<AdminInstructorReviewPage />} />
                  <Route path="/admin/moderation" element={<AdminCourseModerationPage />} />
                  <Route path="/admin/payments" element={<AdminPaymentsPage />} />

                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </AppShell>
            }
          />
        </Routes>
      </BrowserRouter>
    </PrototypeProvider>
  );
}

export default App;
