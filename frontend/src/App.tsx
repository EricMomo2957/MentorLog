import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import { ConfirmProvider } from './components/ui/ConfirmDialog';
import { PwaInstallBanner } from './components/ui/PwaInstallBanner';
import { CookieConsentBanner } from './components/ui/CookieConsentBanner';
import { ScrollToTopButton } from './components/ui/ScrollToTopButton';
import { KeyboardShortcutsModal } from './components/ui/KeyboardShortcutsModal';
import { ThemeProvider } from './components/ui/ThemeToggle';
import { ToastProvider } from './components/ui/ToastProvider';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { ServerWakeBanner } from './components/ui/ServerWakeBanner';
import { trackPageView } from './utils/siteAnalytics';
import logoPhoto from './assets/mentorlogOption.png';

// Public Pages
const LandingPage = lazy(() => import('./pages/LandingPage'));
const Register = lazy(() => import('./pages/Register'));
const Login = lazy(() => import('./pages/Login'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const PortalSelection = lazy(() => import('./pages/PortalSelection'));
const SupervisorSignOff = lazy(() => import('./pages/SupervisorSignOff'));
const PrivacyPolicyPage = lazy(() => import('./pages/PrivacyPolicyPage'));
const TermsPage = lazy(() => import('./pages/TermsPage'));
const PublicAnnouncementsPage = lazy(() => import('./pages/PublicAnnouncementsPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

// Admin Pages
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const ManageAttendance = lazy(() => import('./pages/admin/ManageAttendance'));
const ManageStudents = lazy(() => import('./pages/admin/ManageStudents'));
const AdminSettings = lazy(() => import('./pages/admin/AdminSettings'));
const WeeklyReports = lazy(() => import('./pages/admin/WeeklyReports'));
const ManageTasks = lazy(() => import('./pages/admin/ManageTasks'));
const AdminProfile = lazy(() => import('./pages/admin/AdminProfile'));
const AdminCalendar = lazy(() => import('./pages/admin/AdminCalendar'));
const ManageRequest = lazy(() => import('./pages/admin/ManageRequest'));
const ManageFeedback = lazy(() => import('./pages/admin/ManageFeedback'));
const ManageAnnouncement = lazy(() => import('./pages/admin/ManageAnnouncement'));
const ManageForgotPassword = lazy(() => import('./pages/admin/ManageForgotPassword'));
const ManageAskQuestion = lazy(() => import('./pages/admin/ManageAskQuestion'));
const ManageSubmission = lazy(() => import('./pages/admin/ManageSubmission'));
const AdminCode = lazy(() => import('./pages/admin/AdminCode'));
const ManageAuditLog = lazy(() => import('./pages/admin/ManageAuditLog'));
const ManageEvaluations = lazy(() => import('./pages/admin/ManageEvaluations'));

// Student Pages
const StudentLayout = lazy(() => import('./pages/student/StudentLayout'));
const StudentDashboard = lazy(() => import('./pages/student/StudentDashboard'));
const MyTasks = lazy(() => import('./pages/student/MyTasks'));
const StudentProfile = lazy(() => import('./pages/student/StudentProfile'));
const StudentSettings = lazy(() => import('./pages/student/StudentSettings'));
const StudentCalendar = lazy(() => import('./pages/student/StudentCalendar'));
const StudentRequest = lazy(() => import('./pages/student/StudentRequest'));
const StudentFeedback = lazy(() => import('./pages/student/StudentFeedback'));
const StudentAnnouncements = lazy(() => import('./pages/student/StudentAnnouncements'));
const StudentAsk = lazy(() => import('./pages/student/StudentAskQuestion'));
const StudentSubmission = lazy(() => import('./pages/student/StudentSubmission'));
const MyEvaluations = lazy(() => import('./pages/student/MyEvaluations'));
const StudentWeeklyJournal = lazy(() => import('./pages/student/StudentWeeklyJournal'));

const ROUTE_TITLES: Record<string, string> = {
  '/': 'MentorLog — OJT Tracking & Internship Management Portal',
  '/portal': 'Select Portal — MentorLog',
  '/select-portal': 'Select Portal — MentorLog',
  '/portals': 'Select Portal — MentorLog',
  '/login': 'Sign In — MentorLog',
  '/register': 'Create Account — MentorLog',
  '/forgot-password': 'Recover Password — MentorLog',
  '/privacy': 'Privacy Policy — MentorLog',
  '/privacy-policy': 'Privacy Policy — MentorLog',
  '/terms': 'Terms & Conditions — MentorLog',
  '/terms-of-service': 'Terms & Conditions — MentorLog',
  '/public-announcements': 'Public Announcements & Advisories — MentorLog',
  '/news': 'Public Announcements & Advisories — MentorLog',
  '/admin-dashboard': 'Control Center — MentorLog Admin',
  '/manage-students': 'OJT Intern Directory — MentorLog Admin',
  '/manage-attendance': 'Attendance Ledger — MentorLog Admin',
  '/manage-requests': 'Service Requests — MentorLog Admin',
  '/admin-calendar': 'Admin Calendar — MentorLog Admin',
  '/manage-tasks': 'OJT Task Directives — MentorLog Admin',
  '/weekly-reports': 'Weekly Reports & Journals — MentorLog Admin',
  '/admin-profile': 'Admin Profile — MentorLog Admin',
  '/admin-settings': 'System Settings — MentorLog Admin',
  '/manage-feedback': 'Program Feedback — MentorLog Admin',
  '/manage-announcements': 'Office Bulletins — MentorLog Admin',
  '/manage-forgot-password': 'Password Resets — MentorLog Admin',
  '/admin/ask-question': 'Question Inbox — MentorLog Admin',
  '/manage-submissions': 'Document Submissions — MentorLog Admin',
  '/admin/manage-submissions': 'Document Submissions — MentorLog Admin',
  '/manage-audit-logs': 'Audit Logs — MentorLog Admin',
  '/manage-evaluations': 'Evaluations — MentorLog Admin',
  '/admin/manage-codes': 'Reference Codes — MentorLog Admin',
  '/student-dashboard': 'Student Dashboard — MentorLog',
  '/tasks': 'My Tasks — MentorLog',
  '/student-profile': 'My Profile — MentorLog',
  '/settings': 'Portal Settings — MentorLog',
  '/campus-events': 'Events & Schedule — MentorLog',
  '/student-request': 'Service Requests — MentorLog',
  '/submit-feedback': 'Student Feedback — MentorLog',
  '/announcements': 'Office Bulletins — MentorLog',
  '/StudentAsk': 'Ask a Question — MentorLog',
  '/submissions': 'Document Vault — MentorLog',
  '/my-evaluations': 'My Evaluations — MentorLog',
  '/weekly-journal': 'Weekly Journal — MentorLog',
};

const ROUTE_DESCRIPTIONS: Record<string, string> = {
  '/': 'MentorLog — Modern OJT & Internship Management Portal for daily attendance clock-in, Form 48 DTR exports, weekly narrative journals, and supervisor compliance tracking.',
  '/portal': 'Choose your designated MentorLog access portal for Student Interns or OJT Administrators.',
  '/login': 'Sign in securely to your MentorLog student intern or OJT coordinator workspace.',
  '/register': 'Create your MentorLog student intern or OJT administrator account with institutional verification.',
  '/forgot-password': 'Recover your MentorLog portal password securely using email OTP verification.',
  '/privacy': 'Learn how MentorLog protects student intern records, DTR logs, compliance files, and personal data.',
  '/terms': 'Read the MentorLog OJT Platform terms and conditions for interns, coordinators, and host supervisors.',
  '/public-announcements': 'Read official public OJT advisories, schedules, and announcements posted by MentorLog administrators.',
};

const RouteMetaSync = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = ROUTE_TITLES[pathname] || 'MentorLog — OJT Portal';

    const desc =
      ROUTE_DESCRIPTIONS[pathname] ||
      'MentorLog OJT & Internship Management Portal for attendance, weekly journals, and compliance tracking.';
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute('content', desc);

    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) {
      const cleanPath = pathname === '/' ? '' : pathname;
      canonical.setAttribute('href', `https://mentor-log-two.vercel.app${cleanPath}`);
    }

    trackPageView(pathname);
  }, [pathname]);

  useEffect(() => {
    const onConsent = (e: Event) => {
      const choice = (e as CustomEvent).detail;
      if (choice === 'all') trackPageView(pathname);
    };
    window.addEventListener('mentorlog-consent-updated', onConsent);
    return () => window.removeEventListener('mentorlog-consent-updated', onConsent);
  }, [pathname]);

  return null;
};

const PageLoader = () => (
  <div className="min-h-screen bg-[#F6F8FB] flex items-center justify-center">
    <div className="flex flex-col items-center gap-3.5 bg-white px-7 py-6 rounded-2xl border border-slate-200/80 shadow-sm">
      <div className="relative flex items-center justify-center">
        <div className="w-11 h-11 border-[3px] border-teal-100 border-t-[#0F766E] rounded-full animate-spin" />
        <img src={logoPhoto} alt="MentorLog" className="w-5 h-5 object-contain absolute" />
      </div>
      <span className="text-[11px] font-bold tracking-wider uppercase text-[#0F766E]">
        Loading MentorLog...
      </span>
    </div>
  </div>
);

function App() {
  return (
    <ErrorBoundary>
    <ThemeProvider>
    <ToastProvider>
    <ConfirmProvider>
      <ServerWakeBanner />
      <Router>
        <RouteMetaSync />
        <Suspense fallback={<PageLoader />}>
          <Routes>
            {/* --- Public Routes --- */}
            <Route path="/" element={<LandingPage />} /> 
            <Route path="/portal" element={<PortalSelection />} />
            <Route path="/select-portal" element={<PortalSelection />} />
            <Route path="/portals" element={<PortalSelection />} />
            
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/privacy" element={<PrivacyPolicyPage />} />
            <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/terms-of-service" element={<TermsPage />} />
            <Route path="/public-announcements" element={<PublicAnnouncementsPage />} />
            <Route path="/news" element={<PublicAnnouncementsPage />} />
            <Route path="/supervisor-signoff/:token" element={<SupervisorSignOff />} />

          {/* --- Admin Protected Routes --- */}
          {[
            { path: "/admin-dashboard", element: <AdminDashboard /> },
            { path: "/manage-students", element: <ManageStudents /> },
            { path: "/manage-attendance", element: <ManageAttendance /> },
            { path: "/manage-requests", element: <ManageRequest /> },
            { path: "/admin-calendar", element: <AdminCalendar /> }, 
            { path: "/manage-tasks", element: <ManageTasks /> },
            { path: "/weekly-reports", element: <WeeklyReports /> },
            { path: "/admin-profile", element: <AdminProfile /> }, 
            { path: "/admin-settings", element: <AdminSettings /> },
            { path: "/manage-feedback", element: <ManageFeedback /> },
            { path: "/manage-announcements", element: <ManageAnnouncement /> },
            { path: "/manage-forgot-password", element: <ManageForgotPassword /> },
            { path: "/admin/ask-question", element: <ManageAskQuestion /> },
            { path: "/manage-submissions", element: <ManageSubmission /> },
            { path: "/admin/manage-submissions", element: <ManageSubmission /> },
            { path: "/manage-audit-logs", element: <ManageAuditLog /> },
            { path: "/manage-evaluations", element: <ManageEvaluations /> },
            { path: "/admin/manage-codes", element: <AdminCode /> }
          ].map((route) => (
            <Route 
              key={route.path}
              path={route.path} 
              element={
                <ProtectedRoute requiredRole="admin">
                  <AdminLayout>
                    {route.element}
                  </AdminLayout>
                </ProtectedRoute>
              } 
            />
          ))}

          {/* --- Student Protected Routes --- */}
          {[
            { path: "/student-dashboard", element: <StudentDashboard /> },
            { path: "/tasks", element: <MyTasks /> },
            { path: "/student-profile", element: <StudentProfile /> },
            { path: "/settings", element: <StudentSettings /> },
            { path: "/campus-events", element: <StudentCalendar /> },
            { path: "/student-request", element: <StudentRequest /> },
            { path: "/submit-feedback", element: <StudentFeedback /> },
            { path: "/announcements", element: <StudentAnnouncements /> },
            { path: "/StudentAsk", element: <StudentAsk /> },
            { path: "/submissions", element: <StudentSubmission /> },
            { path: "/my-evaluations", element: <MyEvaluations /> },
            { path: "/weekly-journal", element: <StudentWeeklyJournal /> },
          ].map((route) => (
            <Route 
              key={route.path}
              path={route.path} 
              element={
                <ProtectedRoute requiredRole="student">
                  <StudentLayout>
                    {route.element}
                  </StudentLayout>
                </ProtectedRoute>
              } 
            />
          ))}
          
          {/* Fallback 404 */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
      <PwaInstallBanner />
      <CookieConsentBanner />
      <ScrollToTopButton />
      <KeyboardShortcutsModal />
    </Router>
    </ConfirmProvider>
    </ToastProvider>
    </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;