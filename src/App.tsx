import { HashRouter, Route, Routes } from 'react-router';
import { Shell } from './components/Shell';
import CompaniesPage from './pages/CompaniesPage';
import CompanyPage from './pages/CompanyPage';
import Dashboard from './pages/Dashboard';
import NotFound from './pages/NotFound';
import PracticePage from './pages/PracticePage';
import ProblemPage from './pages/ProblemPage';
import SavedPage from './pages/SavedPage';
import SubjectPage from './pages/SubjectPage';
import TopicPage from './pages/TopicPage';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<Dashboard />} />
        <Route path="subject/:id" element={<SubjectPage />} />
        <Route path="topic/:id" element={<TopicPage />} />
        <Route path="practice" element={<PracticePage />} />
        <Route path="practice/:id" element={<ProblemPage />} />
        <Route path="companies" element={<CompaniesPage />} />
        <Route path="company/:id/:page?" element={<CompanyPage />} />
        <Route path="saved" element={<SavedPage />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return <HashRouter><AppRoutes /></HashRouter>;
}
