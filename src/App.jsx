import React, { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { rememberPage } from './utils/callReturn'
import { Toaster } from 'react-hot-toast'
import { useStore } from './store'
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/layout/Layout';
import ErrorBoundary from './components/common/ErrorBoundary';
import PresenceHandler from './components/common/PresenceHandler';
// Note: Settings route moved to the routes section below with proper ProtectedRoute wrapper

// ⚡ Code-split every page — loads only what user visits
const Home          = React.lazy(() => import('./pages/Home'))
const Login         = React.lazy(() => import('./pages/Login'))
const Register      = React.lazy(() => import('./pages/Register'))
const Dashboard     = React.lazy(() => import('./pages/Dashboard'))
const Projects      = React.lazy(() => import('./pages/Projects'))
const WorkspaceDetail = React.lazy(() => import('./pages/WorkspaceDetail'))
const Tasks         = React.lazy(() => import('./pages/Tasks'))
const Workspaces    = React.lazy(() => import('./pages/Workspaces'))
const Team          = React.lazy(() => import('./pages/Team'))
const Invitations   = React.lazy(() => import('./pages/Invitations'))
const Activity      = React.lazy(() => import('./pages/Activity'))
const Chat          = React.lazy(() => import('./pages/Chat'))
const Calendar      = React.lazy(() => import('./pages/Calendar'))
const HR            = React.lazy(() => import('./pages/HR'))
const Files         = React.lazy(() => import('./pages/Files'))
const AIAssistant   = React.lazy(() => import('./pages/AIAssistant'))
const Automations   = React.lazy(() => import('./pages/Automations'))
const Wiki          = React.lazy(() => import('./pages/Wiki'))
const Analytics     = React.lazy(() => import('./pages/Analytics'))
const Search        = React.lazy(() => import('./pages/Search'))
const Integrations  = React.lazy(() => import('./pages/Integrations'))
const Settings      = React.lazy(() => import('./pages/Settings'))
const Notifications = React.lazy(() => import('./pages/Notifications'))
const About         = React.lazy(() => import('./pages/About'))
const Onboarding    = React.lazy(() => import('./pages/Onboarding'))
const VideoCall     = React.lazy(() => import('./pages/VideoCall'))
const ForgotPassword  = React.lazy(() => import('./pages/ForgotPassword'))
const ResetPassword   = React.lazy(() => import('./pages/ResetPassword'))
const JoinWorkspace   = React.lazy(() => import('./pages/JoinWorkspace'))
const Recruitment     = React.lazy(() => import('./pages/Recruitment'))
const RecruitmentVacancy   = React.lazy(() => import('./pages/RecruitmentVacancy'))
const RecruitmentCandidate = React.lazy(() => import('./pages/RecruitmentCandidate'))
const ApplyJob        = React.lazy(() => import('./pages/ApplyJob'))
const Schedule        = React.lazy(() => import('./pages/Schedule'))
const OKR             = React.lazy(() => import('./pages/OKR'))
const Whiteboard      = React.lazy(() => import('./pages/Whiteboard'))
const Polls           = React.lazy(() => import('./pages/Polls'))
const TimeTracker     = React.lazy(() => import('./pages/TimeTracker'))
const Notepad         = React.lazy(() => import('./pages/Notepad'))
const GameRoom        = React.lazy(() => import('./pages/GameRoom'))
const KnowledgeBase   = React.lazy(() => import('./pages/KnowledgeBase'))
const Roadmap         = React.lazy(() => import('./pages/Roadmap'))
const Surveys         = React.lazy(() => import('./pages/Surveys'))
const Changelog       = React.lazy(() => import('./pages/Changelog'))
const Expenses        = React.lazy(() => import('./pages/Expenses'))
const MeetingNotes    = React.lazy(() => import('./pages/MeetingNotes'))
const DailyPlanner    = React.lazy(() => import('./pages/DailyPlanner'))
const Bookmarks       = React.lazy(() => import('./pages/Bookmarks'))
const Incidents       = React.lazy(() => import('./pages/Incidents'))
const Goals           = React.lazy(() => import('./pages/Goals'))
const StatusPage      = React.lazy(() => import('./pages/StatusPage'))
const LearningPaths   = React.lazy(() => import('./pages/LearningPaths'))
const Snippets        = React.lazy(() => import('./pages/Snippets'))
const DecisionLog     = React.lazy(() => import('./pages/DecisionLog'))
const RiskRegister    = React.lazy(() => import('./pages/RiskRegister'))
const SOPs            = React.lazy(() => import('./pages/SOPs'))
const SprintPlanning  = React.lazy(() => import('./pages/SprintPlanning'))
const TeamHealth      = React.lazy(() => import('./pages/TeamHealth'))
const Invoices        = React.lazy(() => import('./pages/Invoices'))
const MoodBoard       = React.lazy(() => import('./pages/MoodBoard'))
const Contracts       = React.lazy(() => import('./pages/Contracts'))
const Runbooks        = React.lazy(() => import('./pages/Runbooks'))
const CompetitiveAnalysis = React.lazy(() => import('./pages/CompetitiveAnalysis'))
const AssetInventory  = React.lazy(() => import('./pages/AssetInventory'))
const LeaveTracker    = React.lazy(() => import('./pages/LeaveTracker'))
const Feedback360     = React.lazy(() => import('./pages/Feedback360'))
const OrgChart        = React.lazy(() => import('./pages/OrgChart'))
const Trash           = React.lazy(() => import('./pages/Trash'))
const BrandKit        = React.lazy(() => import('./pages/BrandKit'))
const TeamDirectory   = React.lazy(() => import('./pages/TeamDirectory'))
const TravelPlanner   = React.lazy(() => import('./pages/TravelPlanner'))
const Payroll         = React.lazy(() => import('./pages/Payroll'))
const ApiPlayground   = React.lazy(() => import('./pages/ApiPlayground'))
const KnowledgeGraph  = React.lazy(() => import('./pages/KnowledgeGraph'))
const DataExport      = React.lazy(() => import('./pages/DataExport'))
const ClientPortal    = React.lazy(() => import('./pages/ClientPortal'))
const CapacityPlanner = React.lazy(() => import('./pages/CapacityPlanner'))
const VendorManagement = React.lazy(() => import('./pages/VendorManagement'))
const DocTemplates    = React.lazy(() => import('./pages/DocTemplates'))
const Templates       = React.lazy(() => import('./pages/Templates'))
const ProposalBuilder = React.lazy(() => import('./pages/ProposalBuilder'))
const SLAMonitor      = React.lazy(() => import('./pages/SLAMonitor'))
const FormBuilder     = React.lazy(() => import('./pages/FormBuilder'))
const ServiceDesk     = React.lazy(() => import('./pages/ServiceDesk'))
const BenefitsDashboard = React.lazy(() => import('./pages/BenefitsDashboard'))
const RoomBooking     = React.lazy(() => import('./pages/RoomBooking'))
const WorkflowBuilder = React.lazy(() => import('./pages/WorkflowBuilder'))
const SuperAdmin    = React.lazy(() => import('./pages/SuperAdmin'))
const VideoLobby    = React.lazy(() => import('./pages/VideoLobby'))

const FeaturePreview = React.lazy(() => import('./pages/FeaturePreview'))
const Help            = React.lazy(() => import('./pages/Help'))
const Pricing         = React.lazy(() => import('./pages/Pricing'))
const Docs            = React.lazy(() => import('./pages/Docs'))
const InfoPages       = React.lazy(() => import('./pages/InfoPages'))
const Legal           = React.lazy(() => import('./pages/Legal'))

const PageLoader = () => (
  <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:'60vh', flexDirection:'column', gap:16 }}>
    <div className="spinner" style={{ width:40, height:40, border:'3px solid var(--border)', borderTop:'3px solid var(--brand)', borderRadius:'50%', animation:'spin 0.8s linear infinite' }} />
    <span style={{ color:'var(--text2)', fontSize:13 }}>Loading...</span>
  </div>
)

const Protected = ({ children }) => {
  const { isAuth } = useStore()
  return isAuth ? children : <FeaturePreview />
}
const Public = ({ children }) => {
  const { isAuth } = useStore()
  return !isAuth ? children : <Navigate to="/dashboard" replace />
}

// Remembers the page you're on, so ending a call takes you back to it.
function RouteMemory() {
  const location = useLocation()
  React.useEffect(() => { rememberPage(location) }, [location])
  return null
}

// RouterContent lives inside BrowserRouter so useNavigate is available
// Quick search (Ctrl+K) lives in Layout, so it's only there when signed in.
function RouterContent() {
  return (
    <>
      <RouteMemory />
      <React.Suspense fallback={<div className="min-h-screen bg-[#060b18] flex items-center justify-center"><div className="w-12 h-12 border-4 border-brand border-t-transparent rounded-full animate-spin" /></div>}>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Public><Login /></Public>} />
            <Route path="/register" element={<Public><Register /></Public>} />
            <Route path="/forgot-password" element={<Public><ForgotPassword /></Public>} />
            {/* Opened from the reset email; works signed in or out. */}
            <Route path="/reset-password/:uid/:token" element={<ResetPassword />} />
            <Route path="/about" element={<About />} />
            <Route path="/help" element={<Help />} />
            <Route path="/pricing" element={<Pricing />} />
            <Route path="/docs" element={<Docs />} />
            <Route path="/privacy" element={<Legal />} />
            <Route path="/terms" element={<Legal />} />
            <Route path="/cookies" element={<Legal />} />
            <Route path="/blog" element={<InfoPages />} />
            <Route path="/engineering-blog" element={<InfoPages />} />
            <Route path="/design-blog" element={<InfoPages />} />
            <Route path="/community" element={<InfoPages />} />
            <Route path="/customer-stories" element={<InfoPages />} />
            <Route path="/partner-program" element={<InfoPages />} />
            <Route path="/news" element={<InfoPages />} />
            <Route path="/media-kit" element={<InfoPages />} />
            <Route path="/brand" element={<InfoPages />} />
            <Route path="/careers" element={<InfoPages />} />
            <Route path="/contact" element={<InfoPages />} />
            <Route path="/security-info" element={<InfoPages />} />
            <Route path="/accessibility-info" element={<InfoPages />} />
            <Route path="/solutions" element={<InfoPages />} />
            <Route path="/onboarding" element={<Protected><Onboarding /></Protected>} />
            <Route path="/dashboard" element={<Protected><Dashboard /></Protected>} />
            <Route path="/workspaces" element={<Protected><Workspaces /></Protected>} />
            <Route path="/workspaces/:id" element={<Protected><WorkspaceDetail /></Protected>} />
            <Route path="/projects" element={<Protected><Projects /></Protected>} />
            <Route path="/tasks" element={<Protected><Tasks /></Protected>} />
            <Route path="/team" element={<Protected><Team /></Protected>} />
            <Route path="/invitations" element={<Protected><Invitations /></Protected>} />
            <Route path="/activity" element={<Protected><Activity /></Protected>} />
            <Route path="/chat" element={<Protected><Chat /></Protected>} />
            <Route path="/calendar" element={<Protected><Calendar /></Protected>} />
            <Route path="/schedule" element={<Protected><Schedule /></Protected>} />
            <Route path="/hr" element={<Protected><HR /></Protected>} />
            <Route path="/jobs" element={<Protected><HR /></Protected>} />
            <Route path="/files" element={<Protected><Files /></Protected>} />
            <Route path="/trash" element={<Protected><Trash /></Protected>} />
            <Route path="/ai" element={<Protected><AIAssistant /></Protected>} />
            <Route path="/automations" element={<Protected><Automations /></Protected>} />
            <Route path="/wiki" element={<Protected><Wiki /></Protected>} />
            <Route path="/okr" element={<Protected><OKR /></Protected>} />
            <Route path="/whiteboard" element={<Protected><Whiteboard /></Protected>} />
            <Route path="/polls" element={<Protected><Polls /></Protected>} />
            <Route path="/time-tracker" element={<Protected><TimeTracker /></Protected>} />
            <Route path="/notepad" element={<Protected><Notepad /></Protected>} />
            <Route path="/games" element={<Protected><GameRoom /></Protected>} />
            <Route path="/knowledge" element={<Protected><KnowledgeBase /></Protected>} />
            <Route path="/roadmap" element={<Protected><Roadmap /></Protected>} />
            <Route path="/surveys" element={<Protected><Surveys /></Protected>} />
            <Route path="/changelog" element={<Protected><Changelog /></Protected>} />
            <Route path="/expenses" element={<Protected><Expenses /></Protected>} />
            <Route path="/meetings" element={<Protected><MeetingNotes /></Protected>} />
            <Route path="/planner" element={<Protected><DailyPlanner /></Protected>} />
            <Route path="/bookmarks" element={<Protected><Bookmarks /></Protected>} />
            <Route path="/incidents" element={<Protected><Incidents /></Protected>} />
            <Route path="/goals" element={<Protected><Goals /></Protected>} />
            <Route path="/status" element={<Protected><StatusPage /></Protected>} />
            <Route path="/learning" element={<Protected><LearningPaths /></Protected>} />
            <Route path="/snippets" element={<Protected><Snippets /></Protected>} />
            <Route path="/decisions" element={<Protected><DecisionLog /></Protected>} />
            <Route path="/risks" element={<Protected><RiskRegister /></Protected>} />
            <Route path="/sops" element={<Protected><SOPs /></Protected>} />
            <Route path="/sprints" element={<Protected><SprintPlanning /></Protected>} />
            <Route path="/team-health" element={<Protected><TeamHealth /></Protected>} />
            <Route path="/invoices" element={<Protected><Invoices /></Protected>} />
            <Route path="/mood-board" element={<Protected><MoodBoard /></Protected>} />
            <Route path="/contracts" element={<Protected><Contracts /></Protected>} />
            <Route path="/runbooks" element={<Protected><Runbooks /></Protected>} />
            <Route path="/competitors" element={<Protected><CompetitiveAnalysis /></Protected>} />
            <Route path="/assets" element={<Protected><AssetInventory /></Protected>} />
            <Route path="/leaves" element={<Protected><LeaveTracker /></Protected>} />
            <Route path="/feedback-360" element={<Protected><Feedback360 /></Protected>} />
            <Route path="/org-chart" element={<Protected><OrgChart /></Protected>} />
            <Route path="/brand-kit" element={<Protected><BrandKit /></Protected>} />
            <Route path="/directory" element={<Protected><TeamDirectory /></Protected>} />
            <Route path="/travel" element={<Protected><TravelPlanner /></Protected>} />
            <Route path="/payroll" element={<Protected><Payroll /></Protected>} />
            <Route path="/api-playground" element={<Protected><ApiPlayground /></Protected>} />
            <Route path="/knowledge-graph" element={<Protected><KnowledgeGraph /></Protected>} />
            <Route path="/data-export" element={<Protected><DataExport /></Protected>} />
            <Route path="/clients" element={<Protected><ClientPortal /></Protected>} />
            <Route path="/capacity" element={<Protected><CapacityPlanner /></Protected>} />
            <Route path="/vendors" element={<Protected><VendorManagement /></Protected>} />
            <Route path="/templates" element={<Protected><Templates /></Protected>} />
            <Route path="/doc-templates" element={<Protected><DocTemplates /></Protected>} />
            <Route path="/proposals" element={<Protected><ProposalBuilder /></Protected>} />
            <Route path="/sla" element={<Protected><SLAMonitor /></Protected>} />
            {/* The old Candidates page: interviews now live in AI Candidate Screening. */}
            <Route path="/interviews" element={<Navigate to="/recruitment" replace />} />
            <Route path="/recruitment" element={<Protected><Recruitment /></Protected>} />
            <Route path="/recruitment/vacancies/:id" element={<Protected><RecruitmentVacancy /></Protected>} />
            <Route path="/recruitment/candidates/:id" element={<Protected><RecruitmentCandidate /></Protected>} />
            <Route path="/form-builder" element={<Protected><FormBuilder /></Protected>} />
            <Route path="/service-desk" element={<Protected><ServiceDesk /></Protected>} />
            <Route path="/benefits" element={<Protected><BenefitsDashboard /></Protected>} />
            <Route path="/room-booking" element={<Protected><RoomBooking /></Protected>} />
            <Route path="/workflow-builder" element={<Protected><WorkflowBuilder /></Protected>} />
            <Route path="/super-admin" element={<ProtectedRoute requiredRoles={['super_admin']}><SuperAdmin /></ProtectedRoute>} />
            <Route path="/analytics" element={<Protected><Analytics /></Protected>} />
            <Route path="/search" element={<Protected><Search /></Protected>} />
            <Route path="/integrations" element={<Protected><Integrations /></Protected>} />
            <Route path="/notifications" element={<Protected><Notifications /></Protected>} />
            <Route path="/settings" element={<Protected><Settings /></Protected>} />
            <Route path="/profile" element={<Protected><Settings /></Protected>} />
            <Route path="/call" element={<Protected><VideoLobby /></Protected>} />
          </Route>
          <Route path="/call/:roomId" element={<Protected><VideoCall /></Protected>} />
          <Route path="/join/:token" element={<JoinWorkspace />} />
          <Route path="/apply/:token" element={<ApplyJob />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </React.Suspense>
    </>
  )
}

export default function App() {
  const { theme } = useStore()
  return (
    <div className={theme}>
      <ErrorBoundary>
        <PresenceHandler>
          <BrowserRouter>
            <RouterContent />
          </BrowserRouter>
        </PresenceHandler>
      </ErrorBoundary>
      <Toaster position="top-right" toastOptions={{ style:{ borderRadius:10, fontSize:13, fontFamily:'Plus Jakarta Sans, sans-serif' }, duration:3000 }} />
    </div>
  )
}
